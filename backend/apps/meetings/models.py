
from django.db import models
from django.conf import settings
import uuid
def _room(): return f"hr-{uuid.uuid4().hex[:8]}"
class Meeting(models.Model):
    title=models.CharField(max_length=200); team=models.ForeignKey("teams.Team",null=True,blank=True,on_delete=models.CASCADE,related_name="meetings")
    organizer=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="organized_meetings")
    invitees=models.ManyToManyField(settings.AUTH_USER_MODEL,blank=True,related_name="meetings")
    scheduled_at=models.DateTimeField(null=True,blank=True); duration_minutes=models.PositiveIntegerField(default=30)
    jitsi_room=models.CharField(max_length=120,default=_room)
    is_instant=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=["scheduled_at"]
