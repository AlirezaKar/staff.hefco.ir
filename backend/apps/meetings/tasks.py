from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import Meeting
from apps.notifications.models import Notification, NotificationPreference


@shared_task(name="meetings.tasks.send_meeting_reminders")
def send_meeting_reminders():
    """Remind invitees + organizer 15 minutes before a scheduled meeting.

    Non-urgent, batched by design: one reminder per meeting, not one per edit
    (§9.2). Celery Beat runs this every 5 minutes.
    """
    window_start = timezone.now()
    window_end = window_start + timedelta(minutes=15)
    sent = 0
    for meeting in Meeting.objects.filter(scheduled_at__gte=window_start, scheduled_at__lte=window_end, is_instant=False):
        recipients = list(meeting.invitees.all()) + [meeting.organizer]
        for person in recipients:
            pref, _ = NotificationPreference.objects.get_or_create(user=person)
            if not pref.in_app:
                continue
            Notification.objects.create(
                user=person,
                kind="meeting",
                title="Meeting starts soon",
                body=f"{meeting.title} · {meeting.scheduled_at:%H:%M} UTC",
                link=f"/meetings/{meeting.id}/room",
            )
            sent += 1
    return sent
