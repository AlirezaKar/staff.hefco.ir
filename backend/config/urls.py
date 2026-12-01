
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
urlpatterns=[
 path("admin/",admin.site.urls),
 path("api/auth/",include("apps.accounts.urls_auth")),
 path("api/accounts/",include("apps.accounts.urls")),
 path("api/teams/",include("apps.teams.urls")),
 path("api/tasks/",include("apps.tasks.urls")),
 path("api/chat/",include("apps.chat.urls")),
 path("api/meetings/",include("apps.meetings.urls")),
 path("api/notifications/",include("apps.notifications.urls")),
 path("api/policies/",include("apps.policies.urls")),
 path("api/search/",include("apps.accounts.urls_search")),
 path("api/reports/",include("apps.tasks.urls_reports")),
 path("api/health/",include("apps.accounts.urls_health")),
]
if settings.DEBUG:
    urlpatterns+=static(settings.MEDIA_URL,document_root=settings.MEDIA_ROOT)
