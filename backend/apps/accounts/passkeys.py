import json
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from .models import PasskeyChallenge, PasskeyCredential, User
from .serializers import UserSerializer
from .views import _set_refresh_cookie

logger = logging.getLogger(__name__)
CHALLENGE_TTL = timedelta(minutes=5)


class ChallengeIdSerializer(serializers.Serializer):
    challenge_id = serializers.UUIDField()


class RegisterVerifySerializer(ChallengeIdSerializer):
    credential = serializers.JSONField()
    name = serializers.CharField(max_length=80, required=False, allow_blank=True)


class LoginVerifySerializer(ChallengeIdSerializer):
    credential = serializers.JSONField()


def _challenge_is_active(challenge, purpose, user=None):
    return bool(
        challenge
        and challenge.purpose == purpose
        and challenge.consumed_at is None
        and challenge.expires_at > timezone.now()
        and (user is None or challenge.user_id == user.id)
    )


def _create_challenge(purpose, challenge, user=None):
    now = timezone.now()
    return PasskeyChallenge.objects.create(
        user=user,
        purpose=purpose,
        challenge=bytes_to_base64url(challenge),
        expires_at=now + CHALLENGE_TTL,
    )


def _options_response(challenge, options):
    return Response({"challenge_id": str(challenge.pk), "public_key": json.loads(options_to_json(options))})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def list_passkeys(request):
    return Response([
        {
            "id": item.id,
            "name": item.name,
            "created_at": item.created_at,
            "last_used_at": item.last_used_at,
        }
        for item in request.user.passkeys.all()
    ])


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def registration_options(request):
    user = request.user
    credentials = [
        PublicKeyCredentialDescriptor(id=base64url_to_bytes(item.credential_id))
        for item in user.passkeys.all()
    ]
    options = generate_registration_options(
        rp_id=settings.PASSKEY_RP_ID,
        rp_name=settings.WEBAUTHN_RP_NAME,
        user_id=str(user.pk).encode("utf-8"),
        user_name=user.username,
        user_display_name=user.get_full_name() or user.username,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=credentials,
    )
    challenge = _create_challenge(PasskeyChallenge.Purpose.REGISTRATION, options.challenge, user)
    return _options_response(challenge, options)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def registration_verify(request):
    serializer = RegisterVerifySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        with transaction.atomic():
            challenge = PasskeyChallenge.objects.select_for_update().filter(pk=data["challenge_id"]).first()
            if not _challenge_is_active(challenge, PasskeyChallenge.Purpose.REGISTRATION, request.user):
                return Response({"detail": "The passkey registration has expired. Try again."}, status=status.HTTP_400_BAD_REQUEST)
            verified = verify_registration_response(
                credential=data["credential"],
                expected_challenge=base64url_to_bytes(challenge.challenge),
                expected_rp_id=settings.PASSKEY_RP_ID,
                expected_origin=settings.PASSKEY_ORIGIN,
                require_user_verification=True,
            )
            raw_transports = data["credential"].get("response", {}).get("transports", [])
            transports = [str(value) for value in raw_transports if value in {"internal", "hybrid", "usb", "nfc", "ble"}]
            default_name = f"Passkey {request.user.passkeys.count() + 1}"
            PasskeyCredential.objects.create(
                user=request.user,
                credential_id=bytes_to_base64url(verified.credential_id),
                public_key=verified.credential_public_key,
                sign_count=verified.sign_count,
                name=(data.get("name") or default_name).strip()[:80] or default_name,
                transports=transports,
            )
            challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["consumed_at"])
    except IntegrityError:
        return Response({"detail": "This passkey is already registered."}, status=status.HTTP_400_BAD_REQUEST)
    except Exception:
        logger.exception("Passkey registration verification failed")
        return Response({"detail": "The passkey could not be verified. Try again."}, status=status.HTTP_400_BAD_REQUEST)
    return Response({"detail": "Passkey added."}, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_passkey(request, passkey_id):
    deleted, _ = PasskeyCredential.objects.filter(pk=passkey_id, user=request.user).delete()
    if not deleted:
        return Response(status=status.HTTP_404_NOT_FOUND)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([AllowAny])
def authentication_options(request):
    options = generate_authentication_options(
        rp_id=settings.PASSKEY_RP_ID,
        allow_credentials=[],  # discoverable credentials let the person choose a passkey without a username
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    challenge = _create_challenge(PasskeyChallenge.Purpose.LOGIN, options.challenge)
    return _options_response(challenge, options)


@api_view(["POST"])
@permission_classes([AllowAny])
def authentication_verify(request):
    serializer = LoginVerifySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    credential_data = data["credential"]
    raw_id = credential_data.get("rawId") or credential_data.get("id")
    if not isinstance(raw_id, str):
        return Response({"detail": "The passkey could not be verified."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        credential_id = bytes_to_base64url(base64url_to_bytes(raw_id))
        stored = PasskeyCredential.objects.select_related("user").get(credential_id=credential_id)
    except (PasskeyCredential.DoesNotExist, ValueError):
        return Response({"detail": "No matching passkey was found."}, status=status.HTTP_401_UNAUTHORIZED)

    try:
        with transaction.atomic():
            challenge = PasskeyChallenge.objects.select_for_update().filter(pk=data["challenge_id"]).first()
            if not _challenge_is_active(challenge, PasskeyChallenge.Purpose.LOGIN):
                return Response({"detail": "The passkey sign-in challenge expired. Try again."}, status=status.HTTP_400_BAD_REQUEST)
            verified = verify_authentication_response(
                credential=credential_data,
                expected_challenge=base64url_to_bytes(challenge.challenge),
                expected_rp_id=settings.PASSKEY_RP_ID,
                expected_origin=settings.PASSKEY_ORIGIN,
                credential_public_key=bytes(stored.public_key),
                credential_current_sign_count=stored.sign_count,
                require_user_verification=True,
            )
            if bytes_to_base64url(verified.credential_id) != stored.credential_id or not stored.user.is_active:
                return Response({"detail": "No matching active account was found."}, status=status.HTTP_401_UNAUTHORIZED)
            stored.sign_count = verified.new_sign_count
            stored.last_used_at = timezone.now()
            stored.save(update_fields=["sign_count", "last_used_at"])
            challenge.consumed_at = timezone.now()
            challenge.save(update_fields=["consumed_at"])
    except Exception:
        logger.exception("Passkey authentication failed")
        return Response({"detail": "The passkey could not be verified. Try again."}, status=status.HTTP_401_UNAUTHORIZED)

    refresh = RefreshToken.for_user(stored.user)
    response = Response({"access": str(refresh.access_token), "user": UserSerializer(stored.user).data})
    return _set_refresh_cookie(response, refresh)
