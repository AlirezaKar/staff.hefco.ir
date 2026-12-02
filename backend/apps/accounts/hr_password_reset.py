from datetime import timedelta

from django.contrib.auth.password_validation import (
    CommonPasswordValidator,
    MinimumLengthValidator,
    NumericPasswordValidator,
    UserAttributeSimilarityValidator,
    validate_password,
)
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import AuditLog, PasswordResetChallenge, PasswordResetRequest, User
from apps.accounts.password_recovery import write_password_reset_audit
from apps.notifications.models import Notification
from apps.teams.models import Membership

HR_REQUEST_MESSAGE = "If an active account matches, HR will be notified."
MAX_REQUESTS_PER_USER_PER_HOUR = 3
MAX_REQUESTS_PER_IP_PER_HOUR = 10


class HRRecoveryRequestSerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=254, trim_whitespace=True, allow_blank=False)


class HRPasswordResetSerializer(serializers.Serializer):
    new_password = serializers.CharField(max_length=256, trim_whitespace=False)
    confirm_password = serializers.CharField(max_length=256, trim_whitespace=False)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        if len(attrs["new_password"]) < 10:
            raise serializers.ValidationError({"new_password": "Use at least 10 characters."})
        return attrs


def _client_ip(request):
    # Do not trust arbitrary X-Forwarded-For values for rate limiting.
    return request.META.get("REMOTE_ADDR") or None


def _can_manage_password_resets(user):
    return bool(user and user.is_authenticated and (user.is_superuser or user.position in ("hr", "ceo")))


def _require_password_reset_manager(request):
    if not _can_manage_password_resets(request.user):
        raise PermissionDenied("Only HR or CEO can review or reset employee passwords.")


@api_view(["POST"])
@permission_classes([AllowAny])
def request_hr_password_reset(request):
    """Create a privacy-preserving HR request from a public recovery page."""
    serializer = HRRecoveryRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    identifier = serializer.validated_data["identifier"].strip()
    ip = _client_ip(request)
    now = timezone.now()
    window_start = now - timedelta(hours=1)

    matches = list(
        User.objects.filter(is_active=True)
        .filter(Q(username__iexact=identifier) | Q(email__iexact=identifier))
        .order_by("pk")[:2]
    )
    if len(matches) == 1:
        user = matches[0]
        recent_user_requests = PasswordResetRequest.objects.filter(user=user, created_at__gte=window_start).count()
        recent_ip_requests = (
            PasswordResetRequest.objects.filter(request_ip=ip, created_at__gte=window_start).count()
            if ip
            else 0
        )
        if recent_user_requests < MAX_REQUESTS_PER_USER_PER_HOUR and recent_ip_requests < MAX_REQUESTS_PER_IP_PER_HOUR:
            with transaction.atomic():
                # Serialize requests per account and only alert HR once while a
                # request is already waiting for review.
                locked_user = User.objects.select_for_update().filter(pk=user.pk, is_active=True).first()
                if locked_user and not PasswordResetRequest.objects.filter(
                    user=locked_user,
                    status=PasswordResetRequest.Status.PENDING,
                ).exists():
                    reset_request = PasswordResetRequest.objects.create(
                        user=locked_user,
                        target_username=locked_user.username,
                        target_full_name=locked_user.get_full_name() or locked_user.username,
                        target_email=locked_user.email,
                        request_ip=ip,
                    )
                    recipients = User.objects.filter(is_active=True).filter(
                        Q(position__in=("hr", "ceo")) | Q(is_superuser=True)
                    )
                    display_name = locked_user.get_full_name() or locked_user.username
                    Notification.objects.bulk_create([
                        Notification(
                            user=recipient,
                            kind="password_reset",
                            title="Password reset requested",
                            body=f"{display_name} requested a password reset.",
                            link=f"/hr/password-reset-requests/{reset_request.pk}",
                            is_urgent=True,
                        )
                        for recipient in recipients
                    ])

    # Keep this response identical for unknown, ambiguous, throttled and valid
    # identifiers so the public endpoint does not disclose account existence.
    return Response({"detail": HR_REQUEST_MESSAGE}, status=status.HTTP_202_ACCEPTED)


def _audit_history_for(reset_request):
    if reset_request.user_id:
        return AuditLog.objects.filter(target_user_id=reset_request.user_id)
    return AuditLog.objects.filter(
        target_user__isnull=True,
        target_username=reset_request.target_username,
        target_email=reset_request.target_email,
    )


def _serialize_reset_request(reset_request):
    user = reset_request.user
    if user:
        memberships = Membership.objects.filter(
            user=user,
            is_active=True,
            team__is_archived=False,
        ).select_related("team").order_by("team__name")
        profile = {
            "id": user.pk,
            "full_name": user.get_full_name() or user.username,
            "username": user.username,
            "email": user.email,
            "phone": user.phone,
            "position": user.position,
            "manager": (user.manager.get_full_name() or user.manager.username) if user.manager_id else "",
            "teams": [membership.team.name for membership in memberships],
            "date_joined": user.date_joined,
        }
    else:
        profile = {
            "id": None,
            "full_name": reset_request.target_full_name or reset_request.target_username,
            "username": reset_request.target_username,
            "email": reset_request.target_email,
            "phone": "",
            "position": "",
            "manager": "",
            "teams": [],
            "date_joined": None,
        }

    audit_entries = _audit_history_for(reset_request)
    history = []
    for entry in audit_entries.select_related("actor").order_by("-created_at", "-id")[:30]:
        actor_name = entry.actor.get_full_name() or entry.actor.username if entry.actor_id else entry.actor_full_name
        history.append({
            "id": entry.pk,
            "action": entry.action,
            "actor_name": actor_name or "",
            "target_name": entry.target_full_name or entry.target_username,
            "reset_number": entry.reset_number,
            "created_at": entry.created_at,
        })

    resolved_by = reset_request.resolved_by
    return {
        "id": reset_request.pk,
        "status": reset_request.status,
        "created_at": reset_request.created_at,
        "resolved_at": reset_request.resolved_at,
        "resolved_by": (
            {"id": resolved_by.pk, "full_name": resolved_by.get_full_name() or resolved_by.username}
            if resolved_by
            else None
        ),
        "requester": profile,
        "reset_count": audit_entries.count(),
        "audit_history": history,
    }


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_hr_password_reset_request(request, request_id):
    _require_password_reset_manager(request)
    reset_request = (
        PasswordResetRequest.objects.select_related("user", "user__manager", "resolved_by")
        .filter(pk=request_id)
        .first()
    )
    if not reset_request:
        return Response({"detail": "Password reset request not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(_serialize_reset_request(reset_request))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def perform_hr_password_reset(request, request_id):
    _require_password_reset_manager(request)
    serializer = HRPasswordResetSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    target_id = PasswordResetRequest.objects.filter(pk=request_id).values_list("user_id", flat=True).first()
    if not target_id:
        return Response({"detail": "Password reset request not found."}, status=status.HTTP_404_NOT_FOUND)

    with transaction.atomic():
        target = User.objects.select_for_update().filter(pk=target_id).first()
        reset_request = PasswordResetRequest.objects.select_for_update().filter(pk=request_id).first()
        if not target or not reset_request or reset_request.user_id != target.pk:
            return Response({"detail": "Password reset request not found."}, status=status.HTTP_404_NOT_FOUND)
        if reset_request.status != PasswordResetRequest.Status.PENDING or not target.is_active:
            return Response({"detail": "This password reset request has already been resolved."}, status=status.HTTP_409_CONFLICT)

        password_validators = [
            UserAttributeSimilarityValidator(),
            MinimumLengthValidator(min_length=10),
            CommonPasswordValidator(),
            NumericPasswordValidator(),
        ]
        try:
            validate_password(data["new_password"], target, password_validators)
        except DjangoValidationError as exc:
            return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        target.set_password(data["new_password"])
        target.save(update_fields=["password"])
        now = timezone.now()
        audit_entry = write_password_reset_audit(
            actor=request.user,
            target=target,
            action=AuditLog.Action.PASSWORD_RESET_HR,
            reset_request=reset_request,
        )
        PasswordResetChallenge.objects.filter(user=target, consumed_at__isnull=True).update(consumed_at=now)
        PasswordResetRequest.objects.filter(
            user=target,
            status=PasswordResetRequest.Status.PENDING,
        ).update(
            status=PasswordResetRequest.Status.COMPLETED,
            resolved_at=now,
            resolved_by=request.user,
        )

    return Response({"detail": "Password reset completed.", "reset_count": audit_entry.reset_number})
