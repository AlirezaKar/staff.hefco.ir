import json
import logging
import secrets
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from django.core import signing
from django.http import HttpResponseRedirect
from django.urls import reverse
from django.utils.http import urlencode as django_urlencode
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User
from .views import _set_refresh_cookie

logger = logging.getLogger(__name__)
STATE_SALT = "orbito-oauth-state-v1"

PROVIDERS = {"github", "google", "slack", "facebook", "gitlab"}


def _callback_uri(request, provider):
    path = reverse("oauth-callback", kwargs={"provider": provider})
    if settings.OAUTH_CALLBACK_BASE_URL:
        return f"{settings.OAUTH_CALLBACK_BASE_URL.rstrip('/')}{path}"
    return request.build_absolute_uri(path)


def _provider_config(provider):
    credentials = settings.OAUTH_CLIENTS.get(provider, {})
    client_id = credentials.get("client_id")
    client_secret = credentials.get("client_secret")
    if not client_id or not client_secret:
        return None

    if provider == "github":
        return {
            **credentials,
            "authorize_url": "https://github.com/login/oauth/authorize",
            "token_url": "https://github.com/login/oauth/access_token",
            "scope": "read:user user:email",
        }
    if provider == "google":
        return {
            **credentials,
            "authorize_url": "https://accounts.google.com/o/oauth2/v2/auth",
            "token_url": "https://oauth2.googleapis.com/token",
            "scope": "openid email profile",
        }
    if provider == "slack":
        return {
            **credentials,
            "authorize_url": "https://slack.com/openid/connect/authorize",
            "token_url": "https://slack.com/api/openid.connect.token",
            "scope": "openid email profile",
        }
    if provider == "facebook":
        version = settings.FACEBOOK_OAUTH_VERSION
        return {
            **credentials,
            "authorize_url": f"https://www.facebook.com/{version}/dialog/oauth",
            "token_url": f"https://graph.facebook.com/{version}/oauth/access_token",
            "scope": "email public_profile",
        }
    if provider == "gitlab":
        return {
            **credentials,
            "authorize_url": "https://gitlab.com/oauth/authorize",
            "token_url": "https://gitlab.com/oauth/token",
            "scope": "read_user email",
        }
    return None


def _json_request(url, *, data=None, headers=None, method=None):
    request = Request(
        url,
        data=urlencode(data).encode("utf-8") if data is not None else None,
        headers={"Accept": "application/json", **(headers or {})},
        method=method,
    )
    with urlopen(request, timeout=12) as response:
        payload = response.read(1_000_000)
    result = json.loads(payload.decode("utf-8"))
    if not isinstance(result, (dict, list)):
        raise ValueError("Provider response had an unexpected format")
    return result


def _exchange_code(provider, config, code, callback_uri):
    token = _json_request(
        config["token_url"],
        data={
            "grant_type": "authorization_code",
            "client_id": config["client_id"],
            "client_secret": config["client_secret"],
            "code": code,
            "redirect_uri": callback_uri,
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    access_token = token.get("access_token")
    if not access_token:
        raise ValueError("Provider did not return an access token")

    bearer = {"Authorization": f"Bearer {access_token}"}
    if provider == "github":
        profile = _json_request("https://api.github.com/user", headers={**bearer, "User-Agent": "Orbito-HR"})
        emails = _json_request("https://api.github.com/user/emails", headers={**bearer, "User-Agent": "Orbito-HR"})
        # GitHub returns an array for this endpoint; _json_request is object-only.
        if not isinstance(emails, list):
            raise ValueError("GitHub email response was invalid")
        primary = next((item for item in emails if item.get("primary") and item.get("verified")), None)
        if not primary:
            primary = next((item for item in emails if item.get("verified")), None)
        if not primary:
            raise ValueError("No verified GitHub email address")
        return primary["email"], True

    if provider == "google":
        profile = _json_request("https://openidconnect.googleapis.com/v1/userinfo", headers=bearer)
        return profile.get("email"), profile.get("email_verified") is True

    if provider == "slack":
        profile = _json_request("https://slack.com/api/openid.connect.userInfo", headers=bearer)
        if profile.get("ok") is False:
            raise ValueError("Slack userinfo request failed")
        return profile.get("email"), profile.get("email_verified") is True

    if provider == "facebook":
        profile = _json_request(
            f"https://graph.facebook.com/{settings.FACEBOOK_OAUTH_VERSION}/me?"
            + urlencode({"fields": "id,name,email", "access_token": access_token})
        )
        return profile.get("email"), bool(profile.get("email"))

    if provider == "gitlab":
        profile = _json_request("https://gitlab.com/api/v4/user", headers=bearer)
        email = profile.get("email") or profile.get("public_email")
        return email, bool(email and profile.get("confirmed_at"))

    raise ValueError("Unsupported provider")


def _state_cookie_name(provider):
    return f"orbito_oauth_state_{provider}"


def _callback_path(provider):
    return reverse("oauth-callback", kwargs={"provider": provider})


def _frontend_redirect(provider=None, **params):
    query = django_urlencode(params)
    response = HttpResponseRedirect(f"{settings.FRONTEND_BASE_URL.rstrip('/')}/login?{query}")
    if provider in PROVIDERS:
        response.delete_cookie(_state_cookie_name(provider), path=_callback_path(provider), samesite="Lax")
    return response


@api_view(["POST"])
@permission_classes([AllowAny])
def oauth_start(request, provider):
    provider = provider.lower()
    config = _provider_config(provider) if provider in PROVIDERS else None
    if not config:
        return Response({"detail": "This sign-in provider has not been configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    callback_uri = _callback_uri(request, provider)
    state = signing.dumps({"provider": provider, "nonce": secrets.token_urlsafe(20)}, salt=STATE_SALT)
    params = {
        "client_id": config["client_id"],
        "redirect_uri": callback_uri,
        "response_type": "code",
        "scope": config["scope"],
        "state": state,
    }
    if provider == "google":
        params["prompt"] = "select_account"
    if provider == "slack":
        params["response_type"] = "code"
    response = Response({"authorize_url": f"{config['authorize_url']}?{urlencode(params)}"})
    response.set_cookie(
        _state_cookie_name(provider),
        state,
        max_age=600,
        httponly=True,
        secure=settings.SECURE_COOKIES,
        samesite="Lax",
        path=_callback_path(provider),
    )
    return response


@api_view(["GET"])
@permission_classes([AllowAny])
def oauth_callback(request, provider):
    provider = provider.lower()
    if provider not in PROVIDERS:
        return _frontend_redirect(provider, oauth_error="failed")

    state = request.query_params.get("state", "")
    code = request.query_params.get("code", "")
    browser_state = request.COOKIES.get(_state_cookie_name(provider), "")
    if not state or not browser_state or not secrets.compare_digest(state, browser_state):
        return _frontend_redirect(provider, oauth_error="failed")
    if request.query_params.get("error") == "access_denied":
        return _frontend_redirect(provider, oauth_error="cancelled")
    if not code:
        return _frontend_redirect(provider, oauth_error="failed")

    try:
        payload = signing.loads(state, salt=STATE_SALT, max_age=600)
    except signing.BadSignature:
        return _frontend_redirect(provider, oauth_error="failed")
    if payload.get("provider") != provider or not payload.get("nonce"):
        return _frontend_redirect(provider, oauth_error="failed")

    config = _provider_config(provider)
    if not config:
        return _frontend_redirect(provider, oauth_error="not-configured")

    try:
        callback_uri = _callback_uri(request, provider)
        email, verified = _exchange_code(provider, config, code, callback_uri)
        if not email or not verified:
            return _frontend_redirect(provider, oauth_error="email-unverified")
        user = User.objects.get(email__iexact=email.strip(), is_active=True)
    except User.DoesNotExist:
        return _frontend_redirect(provider, oauth_error="account-not-found")
    except User.MultipleObjectsReturned:
        logger.warning("OAuth email maps to multiple active accounts for provider %s", provider)
        return _frontend_redirect(provider, oauth_error="account-not-found")
    except (HTTPError, URLError, TimeoutError, ValueError, KeyError, json.JSONDecodeError):
        logger.exception("OAuth sign-in failed for provider %s", provider)
        return _frontend_redirect(provider, oauth_error="failed")
    except Exception:
        logger.exception("Unexpected OAuth error for provider %s", provider)
        return _frontend_redirect(provider, oauth_error="failed")

    if not user.is_active:
        return _frontend_redirect(provider, oauth_error="account-not-found")
    refresh = RefreshToken.for_user(user)
    response = _frontend_redirect(provider, oauth="success")
    return _set_refresh_cookie(response, refresh)
