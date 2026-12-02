
from django.db import models
from django.conf import settings
class Notification(models.Model):
    KIND=[("mention","Mention"),("task","Task"),("approval","Approval"),("meeting","Meeting"),("digest","Digest"),("password_reset","Password reset"),("system","System")]
    user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="notifications")
    kind=models.CharField(max_length=20,choices=KIND,default="system"); title=models.CharField(max_length=200); body=models.TextField(blank=True); link=models.CharField(max_length=300,blank=True)
    is_read=models.BooleanField(default=False); is_urgent=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=["-created_at"]
class NotificationPreference(models.Model):
    CADENCE=[("off","Off"),("daily","Daily"),("weekly","Weekly")]
    user=models.OneToOneField(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="notification_preference")
    in_app=models.BooleanField(default=True); email_digest=models.BooleanField(default=True); mentions=models.BooleanField(default=True); minor_edits=models.BooleanField(default=False)
    digest_cadence=models.CharField(max_length=10,choices=CADENCE,default="daily")
