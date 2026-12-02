import logging
import secrets
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import (
    CommonPasswordValidator,
    MinimumLengthValidator,
    NumericPasswordValidator,
    UserAttributeSimilarityValidator,
    validate_password,
)
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.models import AuditLog, PasswordResetChallenge, PasswordResetRequest, User
from apps.teams.models import Membership


def write_password_reset_audit(*, actor, target, action, reset_request=None):
    """Append a password-change event. The caller must hold a lock on target."""
    reset_number = AuditLog.objects.filter(target_user=target).count() + 1
    return AuditLog.objects.create(
        action=action,
        actor=actor,
        actor_username=actor.username if actor else "",
        actor_full_name=(actor.get_full_name() or actor.username) if actor else "",
        target_user=target,
        target_username=target.username,
        target_full_name=target.get_full_name() or target.username,
        target_email=target.email,
        reset_number=reset_number,
        password_reset_request=reset_request,
    )

logger = logging.getLogger(__name__)

OTP_TTL = timedelta(minutes=10)
IDENTITY_TTL = timedelta(minutes=15)
RESET_LINK_TTL = timedelta(minutes=15)
MAX_CODE_ATTEMPTS = 5
MAX_PROFILE_ATTEMPTS = 5
MAX_RESET_ATTEMPTS = 5
MAX_RESET_LINK_RESENDS = 3
RECOVERY_RESEND_COOLDOWN = timedelta(seconds=60)

GENERIC_REQUEST_MESSAGE = "If an active account uses that email, a verification code has been sent."


class RecoveryRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class ChallengeCodeSerializer(serializers.Serializer):
    challenge_id = serializers.UUIDField()
    code = serializers.RegexField(r"^\d{6}$", max_length=6, min_length=6)


class RecoveryProfileSerializer(serializers.Serializer):
    challenge_id = serializers.UUIDField()
    identity_token = serializers.CharField(max_length=128)
    email = serializers.EmailField(max_length=254)
    role = serializers.ChoiceField(choices=("member", "leader", "hr", "ceo"))
    team_id = serializers.IntegerField(allow_null=True, required=False)


class FinishResetSerializer(serializers.Serializer):
    challenge_id = serializers.UUIDField()
    token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(max_length=256, trim_whitespace=False)
    confirm_password = serializers.CharField(max_length=256, trim_whitespace=False)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        if len(attrs["new_password"]) < 10:
            raise serializers.ValidationError({"new_password": "Use at least 10 characters."})
        return attrs


class ResendResetLinkSerializer(serializers.Serializer):
    challenge_id = serializers.UUIDField()
    identity_token = serializers.CharField(max_length=128)


def _client_ip(request):
    # REMOTE_ADDR is intentionally used instead of trusting arbitrary X-Forwarded-For.
    return request.META.get("REMOTE_ADDR") or None


def _get_challenge(challenge_id):
    return PasswordResetChallenge.objects.select_related("user").filter(pk=challenge_id).first()


def _valid_challenge(challenge):
    return bool(
        challenge
        and challenge.consumed_at is None
        and challenge.expires_at > timezone.now()
        and challenge.user_id
        and challenge.user.is_active
    )


def _recovery_link(challenge, token):
    query = urlencode({"challenge": str(challenge.pk), "token": token})
    return f"{settings.FRONTEND_BASE_URL.rstrip('/')}/reset-password?{query}"


def _send_recovery_code(challenge, code):
    send_mail(
        subject="Your Orbito verification code",
        message=(
            f"Your Orbito password recovery code is {code}.\n\n"
            "Enter this six-digit code in the password recovery page. It expires in 10 minutes. "
            "If you did not request a password reset, ignore this email."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[challenge.email],
        fail_silently=False,
    )


def _send_reset_link(challenge, token):
    reset_url = _recovery_link(challenge, token)
    send_mail(
        subject="Reset your Orbito password",
        message=(
            "Your identity was verified. Open this one-time link to set a new password:\n\n"
            f"{reset_url}\n\nThis link expires in 15 minutes and can only be used once. "
            "If you did not request this, ignore this email."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[challenge.email],
        fail_silently=False,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def request_recovery_code(request):
    serializer = RecoveryRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data["email"].strip().lower()
    ip = _client_ip(request)
    now = timezone.now()
    one_hour_ago = now - timedelta(hours=1)

    # Apply the resend cooldown to all addresses, including unknown ones, so
    # the response does not reveal whether an account exists.
    latest_challenge_at = PasswordResetChallenge.objects.filter(
        email=email,
        created_at__gte=now - RECOVERY_RESEND_COOLDOWN,
    ).order_by("-created_at").values_list("created_at", flat=True).first()
    if latest_challenge_at:
        wait_remaining = RECOVERY_RESEND_COOLDOWN - (now - latest_challenge_at)
        if wait_remaining.total_seconds() > 0:
            response = Response(
                {"detail": "Please wait before requesting another code."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
            response["Retry-After"] = str(max(1, int(wait_remaining.total_seconds())))
            return response

    # Uniform response for unknown emails; limits also apply to unknown addresses.
    if PasswordResetChallenge.objects.filter(request_ip=ip, created_at__gte=one_hour_ago).count() >= 10:
        return Response({"detail": "Please wait before requesting another code."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    if PasswordResetChallenge.objects.filter(email=email, created_at__gte=one_hour_ago).count() >= 3:
        return Response({"detail": "Please wait before requesting another code."}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    PasswordResetChallenge.objects.filter(expires_at__lt=now - timedelta(days=1)).delete()
    matches = list(User.objects.filter(email__iexact=email, is_active=True).only("id", "email")[:2])
    user = matches[0] if len(matches) == 1 and matches[0].email else None
    # A newly issued code supersedes previous codes and reset links for this email.
    PasswordResetChallenge.objects.filter(email=email, consumed_at__isnull=True).update(consumed_at=now)
    code = f"{secrets.randbelow(1_000_000):06d}"
    challenge = PasswordResetChallenge.objects.create(
        user=user,
        email=email,
        request_ip=ip,
        code_hash=make_password(code),
        expires_at=now + OTP_TTL,
    )
    if user:
        try:
            _send_recovery_code(challenge, code)
        except Exception:
            # Do not disclose account existence or mail transport errors in the response.
            logger.exception("Unable to deliver a password recovery code")

    return Response(
        {"challenge_id": str(challenge.pk), "detail": GENERIC_REQUEST_MESSAGE},
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_recovery_code(request):
    serializer = ChallengeCodeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    challenge_id = serializer.validated_data["challenge_id"]
    code = serializer.validated_data["code"]

    with transaction.atomic():
        challenge = PasswordResetChallenge.objects.select_for_update().select_related("user").filter(pk=challenge_id).first()
        if (
            not _valid_challenge(challenge)
            or challenge.code_attempts >= MAX_CODE_ATTEMPTS
            or challenge.code_verified_at is not None
        ):
            return Response({"detail": "The code is invalid or expired. Request a new code."}, status=status.HTTP_400_BAD_REQUEST)
        if not check_password(code, challenge.code_hash):
            challenge.code_attempts += 1
            if challenge.code_attempts >= MAX_CODE_ATTEMPTS:
                challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["code_attempts", "consumed_at"])
            return Response({"detail": "The code is invalid or expired. Request a new code."}, status=status.HTTP_400_BAD_REQUEST)

        identity_token = secrets.token_urlsafe(32)
        now = timezone.now()
        challenge.code_hash = make_password(secrets.token_urlsafe(32))
        challenge.code_verified_at = now
        challenge.identity_token_hash = make_password(identity_token)
        challenge.expires_at = now + IDENTITY_TTL
        challenge.save(update_fields=["code_hash", "code_verified_at", "identity_token_hash", "expires_at"])
        memberships = Membership.objects.filter(user=challenge.user, is_active=True, team__is_archived=False).select_related("team")
        teams = [{"id": membership.team_id, "name": membership.team.name} for membership in memberships]

    return Response({"identity_token": identity_token, "teams": teams})


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_recovery_profile(request):
    serializer = RecoveryProfileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    with transaction.atomic():
        challenge = PasswordResetChallenge.objects.select_for_update().select_related("user").filter(pk=data["challenge_id"]).first()
        if (
            not _valid_challenge(challenge)
            or challenge.code_verified_at is None
            or not challenge.identity_token_hash
            or challenge.profile_verified_at
            or challenge.profile_attempts >= MAX_PROFILE_ATTEMPTS
            or not check_password(data["identity_token"], challenge.identity_token_hash)
        ):
            return Response({"detail": "The provided details could not be verified. Start recovery again."}, status=status.HTTP_400_BAD_REQUEST)

        memberships = Membership.objects.filter(user=challenge.user, is_active=True, team__is_archived=False)
        team_id = data.get("team_id")
        has_memberships = memberships.exists()
        profile_matches = (
            challenge.user.email.casefold() == data["email"].strip().casefold()
            and challenge.email.casefold() == data["email"].strip().casefold()
            and challenge.user.position == data["role"]
            and ((has_memberships and team_id is not None and memberships.filter(team_id=team_id).exists())
                 or (not has_memberships and team_id is None))
        )
        if not profile_matches:
            challenge.profile_attempts += 1
            if challenge.profile_attempts >= MAX_PROFILE_ATTEMPTS:
                challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["profile_attempts", "consumed_at"])
            return Response({"detail": "The provided details could not be verified."}, status=status.HTTP_400_BAD_REQUEST)

        reset_token = secrets.token_urlsafe(32)
        sent_at = timezone.now()
        challenge.reset_token_hash = make_password(reset_token)
        challenge.profile_verified_at = sent_at
        challenge.expires_at = sent_at + RESET_LINK_TTL
        challenge.reset_link_sent_at = sent_at
        challenge.reset_link_resends = 0
        challenge.save(update_fields=[
            "reset_token_hash",
            "profile_verified_at",
            "expires_at",
            "reset_link_sent_at",
            "reset_link_resends",
        ])
        try:
            _send_reset_link(challenge, reset_token)
        except Exception:
            challenge.reset_token_hash = ""
            challenge.profile_verified_at = None
            challenge.reset_link_sent_at = None
            challenge.reset_link_resends = 0
            challenge.save(update_fields=[
                "reset_token_hash",
                "profile_verified_at",
                "reset_link_sent_at",
                "reset_link_resends",
            ])
            logger.exception("Unable to deliver a password reset link")
            return Response({"detail": "We could not send the reset link. Please try again later."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    return Response({"detail": "A one-time reset link has been sent to your profile email."}, status=status.HTTP_202_ACCEPTED)


@api_view(["POST"])
@permission_classes([AllowAny])
def resend_password_reset_link(request):
    serializer = ResendResetLinkSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    with transaction.atomic():
        challenge = PasswordResetChallenge.objects.select_for_update().select_related("user").filter(
            pk=data["challenge_id"],
        ).first()
        if (
            not _valid_challenge(challenge)
            or not challenge.code_verified_at
            or not challenge.profile_verified_at
            or not challenge.identity_token_hash
            or not challenge.reset_token_hash
            or not challenge.reset_link_sent_at
            or not check_password(data["identity_token"], challenge.identity_token_hash)
        ):
            return Response({"detail": "This reset request is invalid or expired. Start recovery again."}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        if challenge.reset_link_resends >= MAX_RESET_LINK_RESENDS:
            return Response({"detail": "The resend limit has been reached. Start recovery again."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        wait_remaining = RECOVERY_RESEND_COOLDOWN - (now - challenge.reset_link_sent_at)
        if wait_remaining.total_seconds() > 0:
            response = Response(
                {"detail": "Please wait before resending the reset link."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
            response["Retry-After"] = str(max(1, int(wait_remaining.total_seconds())))
            return response

        reset_token = secrets.token_urlsafe(32)
        try:
            _send_reset_link(challenge, reset_token)
        except Exception:
            logger.exception("Unable to resend a password reset link")
            return Response({"detail": "We could not send the reset link. Please try again later."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        challenge.reset_token_hash = make_password(reset_token)
        challenge.reset_attempts = 0
        challenge.reset_link_sent_at = now
        challenge.reset_link_resends += 1
        challenge.expires_at = now + RESET_LINK_TTL
        challenge.save(update_fields=[
            "reset_token_hash",
            "reset_attempts",
            "reset_link_sent_at",
            "reset_link_resends",
            "expires_at",
        ])

    return Response({"detail": "A new reset link has been sent to your verified email."}, status=status.HTTP_202_ACCEPTED)


@api_view(["POST"])
@permission_classes([AllowAny])
def finish_password_reset(request):
    serializer = FinishResetSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    target_user_id = PasswordResetChallenge.objects.filter(pk=data["challenge_id"]).values_list("user_id", flat=True).first()
    if not target_user_id:
        return Response({"detail": "This reset link is invalid or expired. Start recovery again."}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        # Lock the account before its challenge so HR resets and emailed resets
        # cannot race or produce duplicate audit sequence numbers.
        user = User.objects.select_for_update().filter(pk=target_user_id).first()
        challenge = PasswordResetChallenge.objects.select_for_update().select_related("user").filter(pk=data["challenge_id"]).first()
        if (
            not user
            or not _valid_challenge(challenge)
            or challenge.user_id != user.pk
            or not challenge.profile_verified_at
            or not challenge.reset_token_hash
            or challenge.reset_attempts >= MAX_RESET_ATTEMPTS
        ):
            return Response({"detail": "This reset link is invalid or expired. Start recovery again."}, status=status.HTTP_400_BAD_REQUEST)
        if not check_password(data["token"], challenge.reset_token_hash):
            challenge.reset_attempts += 1
            if challenge.reset_attempts >= MAX_RESET_ATTEMPTS:
                challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["reset_attempts", "consumed_at"])
            return Response({"detail": "This reset link is invalid or expired. Start recovery again."}, status=status.HTTP_400_BAD_REQUEST)

        password_validators = [
            UserAttributeSimilarityValidator(),
            MinimumLengthValidator(min_length=10),
            CommonPasswordValidator(),
            NumericPasswordValidator(),
        ]
        try:
            validate_password(data["new_password"], user, password_validators)
        except DjangoValidationError as exc:
            return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        now = timezone.now()
        challenge.consumed_at = now
        challenge.identity_token_hash = ""
        challenge.reset_token_hash = ""
        challenge.save(update_fields=["consumed_at", "identity_token_hash", "reset_token_hash"])
        PasswordResetChallenge.objects.filter(user=user, consumed_at__isnull=True).exclude(pk=challenge.pk).update(consumed_at=now)
        PasswordResetRequest.objects.filter(
            user=user,
            status=PasswordResetRequest.Status.PENDING,
        ).update(
            status=PasswordResetRequest.Status.COMPLETED,
            resolved_at=now,
            resolved_by=user,
        )
        write_password_reset_audit(
            actor=user,
            target=user,
            action=AuditLog.Action.PASSWORD_RESET_SELF_SERVICE,
        )

    return Response({"detail": "Your password has been reset. Sign in with your new password."})
