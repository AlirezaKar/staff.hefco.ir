
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR=Path(__file__).resolve().parent.parent.parent
# Load backend/.env for local settings; the repository-root .env is reserved for Docker.
load_dotenv(BASE_DIR / ".env", override=False)
SECRET_KEY=os.environ.get("DJANGO_SECRET_KEY","dev-insecure-change-me")
DEBUG=os.environ.get("DJANGO_DEBUG","True")=="True"
ALLOWED_HOSTS=os.environ.get("ALLOWED_HOSTS","*").split(",")
INSTALLED_APPS=[
 "django.contrib.admin","django.contrib.auth","django.contrib.contenttypes",
 "django.contrib.sessions","django.contrib.messages","django.contrib.staticfiles",
 "rest_framework","corsheaders","channels","django_filters",
 "apps.accounts","apps.teams","apps.tasks","apps.chat","apps.meetings","apps.notifications","apps.leave","apps.policies",
]
MIDDLEWARE=[
 "corsheaders.middleware.CorsMiddleware",
 "django.middleware.security.SecurityMiddleware",
 "django.contrib.sessions.middleware.SessionMiddleware",
 "django.middleware.common.CommonMiddleware",
 "django.middleware.csrf.CsrfViewMiddleware",
 "django.contrib.auth.middleware.AuthenticationMiddleware",
 "django.contrib.messages.middleware.MessageMiddleware",
]
ROOT_URLCONF="config.urls"
TEMPLATES=[{"BACKEND":"django.template.backends.django.DjangoTemplates","DIRS":[],"APP_DIRS":True,"OPTIONS":{"context_processors":["django.template.context_processors.request","django.contrib.auth.context_processors.auth","django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION="config.wsgi.application"
ASGI_APPLICATION="config.asgi.application"
# DB: MySQL when MYSQL_* / DATABASE_URL set, else SQLite (local dev / tests)
import pymysql
pymysql.install_as_MySQLdb()
if os.environ.get("DATABASE_URL","").startswith("mysql") or os.environ.get("MYSQL_HOST"):
    DATABASES={"default":{"ENGINE":"django.db.backends.mysql","NAME":os.environ.get("MYSQL_DATABASE","hr_platform"),"USER":os.environ.get("MYSQL_USER","hr"),"PASSWORD":os.environ.get("MYSQL_PASSWORD","hrpass"),"HOST":os.environ.get("MYSQL_HOST","mysql"),"PORT":os.environ.get("MYSQL_PORT","3306"),"OPTIONS":{"charset":"utf8mb4"}}}
else:
    DATABASES={"default":{"ENGINE":"django.db.backends.sqlite3","NAME":BASE_DIR/"db.sqlite3"}}
AUTH_USER_MODEL="accounts.User"
AUTH_PASSWORD_VALIDATORS=[]
LANGUAGE_CODE="en-us"; TIME_ZONE="UTC"; USE_I18N=True; USE_TZ=True
STATIC_URL="/static/"; STATIC_ROOT=BASE_DIR/"staticfiles"
MEDIA_URL="/media/"; MEDIA_ROOT=BASE_DIR/"media"
DEFAULT_AUTO_FIELD="django.db.models.BigAutoField"
REST_FRAMEWORK={"DEFAULT_AUTHENTICATION_CLASSES":["rest_framework_simplejwt.authentication.JWTAuthentication"],"DEFAULT_PERMISSION_CLASSES":["rest_framework.permissions.IsAuthenticated"],"DEFAULT_FILTER_BACKENDS":["django_filters.rest_framework.DjangoFilterBackend","rest_framework.filters.SearchFilter","rest_framework.filters.OrderingFilter"],"PAGE_SIZE":50,"DEFAULT_PAGINATION_CLASS":"rest_framework.pagination.PageNumberPagination"}
SIMPLE_JWT={"ACCESS_TOKEN_LIFETIME":__import__("datetime").timedelta(minutes=60),"REFRESH_TOKEN_LIFETIME":__import__("datetime").timedelta(days=7),"ROTATE_REFRESH_TOKENS":True,"BLACKLIST_AFTER_ROTATION":False}
CORS_ALLOWED_ORIGINS=os.environ.get("CORS_ALLOWED_ORIGINS","http://localhost:5173,http://127.0.0.1:5173").split(",")
CORS_ALLOW_CREDENTIALS=True
# Channels: Redis if REDIS_URL set else in-memory (dev/test)
if os.environ.get("REDIS_URL"):
    CHANNEL_LAYERS={"default":{"BACKEND":"channels_redis.core.RedisChannelLayer","CONFIG":{"hosts":[os.environ["REDIS_URL"]]}}}
else:
    CHANNEL_LAYERS={"default":{"BACKEND":"channels.layers.InMemoryChannelLayer"}}
CACHES={"default":{"BACKEND":"django.core.cache.backends.locmem.LocMemCache"}}
CELERY_BROKER_URL=os.environ.get("CELERY_BROKER_URL", os.environ.get("REDIS_URL","redis://localhost:6379/0"))
CELERY_RESULT_BACKEND=os.environ.get("CELERY_RESULT_BACKEND", CELERY_BROKER_URL)
CELERY_BEAT_SCHEDULE={
 "daily-digest":{"task":"notifications.tasks.send_daily_digest","schedule":86400.0},
 "weekly-digest":{"task":"notifications.tasks.send_weekly_digest","schedule":604800.0},
 "meeting-reminders":{"task":"meetings.tasks.send_meeting_reminders","schedule":300.0},
}
# Database wait helper for container start-up ordering
DB_WAIT_RETRIES=int(os.environ.get("DB_WAIT_RETRIES","30"))
JITSI_DOMAIN=os.environ.get("JITSI_DOMAIN","meet.example.com")
JITSI_APP_ID=os.environ.get("JITSI_APP_ID","hr-platform")
JITSI_SECRET=os.environ.get("JITSI_SECRET","")
JITSI_PUBLIC_URL=os.environ.get("JITSI_PUBLIC_URL","https://meet.example.com")
# Recovery emails use the console in local development unless SMTP is configured.
EMAIL_BACKEND=os.environ.get("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
EMAIL_HOST=os.environ.get("EMAIL_HOST", "")
EMAIL_PORT=int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_USE_TLS=os.environ.get("EMAIL_USE_TLS", "True").lower() == "true"
EMAIL_USE_SSL=os.environ.get("EMAIL_USE_SSL", "False").lower() == "true"
EMAIL_HOST_USER=os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD=os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL=os.environ.get("DEFAULT_FROM_EMAIL", "Orbito HR <no-reply@localhost>")

from urllib.parse import urlsplit
FRONTEND_BASE_URL=os.environ.get("FRONTEND_BASE_URL", "http://localhost:5173").rstrip("/")
OAUTH_CALLBACK_BASE_URL=os.environ.get("OAUTH_CALLBACK_BASE_URL", "").rstrip("/")
WEBAUTHN_RP_NAME=os.environ.get("WEBAUTHN_RP_NAME", "Orbito HR")
_frontend_url=urlsplit(FRONTEND_BASE_URL)
PASSKEY_RP_ID=os.environ.get("PASSKEY_RP_ID", _frontend_url.hostname or "localhost")
PASSKEY_ORIGIN=os.environ.get("PASSKEY_ORIGIN", f"{_frontend_url.scheme or 'http'}://{_frontend_url.netloc or 'localhost:5173'}")
FACEBOOK_OAUTH_VERSION=os.environ.get("FACEBOOK_OAUTH_VERSION", "v21.0")
SECURE_COOKIES=os.environ.get("SECURE_COOKIES", "False").lower() == "true"

OAUTH_CLIENTS={provider: {
    "client_id": os.environ.get(f"OAUTH_{provider.upper()}_CLIENT_ID", ""),
    "client_secret": os.environ.get(f"OAUTH_{provider.upper()}_CLIENT_SECRET", ""),
} for provider in ("github", "google", "slack", "facebook", "gitlab")}
