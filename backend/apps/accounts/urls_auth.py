from django.urls import path

from .oauth import oauth_callback, oauth_start
from .passkeys import (
    authentication_options,
    authentication_verify,
    delete_passkey,
    list_passkeys,
    registration_options,
    registration_verify,
)
from .password_recovery import (
    finish_password_reset,
    request_recovery_code,
    resend_password_reset_link,
    verify_recovery_code,
    verify_recovery_profile,
)
from .views import login_view, logout_view, me_view, refresh_view
from .hr_password_reset import request_hr_password_reset

urlpatterns = [
    path('login/', login_view),
    path('refresh/', refresh_view),
    path('logout/', logout_view),
    path('me/', me_view),
    path('password-reset/request/', request_recovery_code),
    path('password-reset/hr-request/', request_hr_password_reset),
    path('password-reset/verify-code/', verify_recovery_code),
    path('password-reset/verify-profile/', verify_recovery_profile),
    path('password-reset/resend-link/', resend_password_reset_link),
    path('password-reset/finish/', finish_password_reset),
    path('oauth/<str:provider>/start/', oauth_start),
    path('oauth/<str:provider>/callback/', oauth_callback, name='oauth-callback'),
    path('passkeys/', list_passkeys),
    path('passkeys/registration/options/', registration_options),
    path('passkeys/registration/verify/', registration_verify),
    path('passkeys/authentication/options/', authentication_options),
    path('passkeys/authentication/verify/', authentication_verify),
    path('passkeys/<int:passkey_id>/', delete_passkey),
]
