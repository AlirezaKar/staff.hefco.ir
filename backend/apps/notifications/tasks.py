
from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
from .models import Notification, NotificationPreference
@shared_task(name="notifications.tasks.send_daily_digest")
def send_daily_digest():
    return _digest("daily")
@shared_task(name="notifications.tasks.send_weekly_digest")
def send_weekly_digest():
    return _digest("weekly")
def _digest(cadence):
    count=0
    for pref in NotificationPreference.objects.filter(digest_cadence=cadence, email_digest=True):
        unread=Notification.objects.filter(user=pref.user,is_read=False).count()
        if unread:
            send_mail(f"HR Platform {cadence} digest", f"You have {unread} unread notifications.", settings.DEFAULT_FROM_EMAIL if hasattr(settings,"DEFAULT_FROM_EMAIL") else "digest@hr.local", [pref.user.email], fail_silently=True)
            count+=1
    return count
