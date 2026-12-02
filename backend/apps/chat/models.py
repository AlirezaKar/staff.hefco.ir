
from django.db import models
from django.conf import settings
class ChatRoom(models.Model):
    KIND=[("group","Group"),("channel","Channel")]
    team=models.ForeignKey("teams.Team",on_delete=models.CASCADE,related_name="chat_rooms")
    kind=models.CharField(max_length=10,choices=KIND,default="group"); name=models.CharField(max_length=120)
    admins=models.ManyToManyField(settings.AUTH_USER_MODEL,blank=True,related_name="admin_rooms")
    is_archived=models.BooleanField(default=False); created_at=models.DateTimeField(auto_now_add=True)
    # Telegram-style per-chat permissions (JSON): {"can_send":true,"can_edit":true,"can_add_members":true,"can_pin":true}
    permissions=models.JSONField(default=dict,blank=True)
    class Meta: unique_together=[("team","kind")]; ordering=["name"]
    def __str__(self): return self.name
class ChatMessage(models.Model):
    room=models.ForeignKey(ChatRoom,on_delete=models.CASCADE,related_name="messages")
    author=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="chat_messages")
    body=models.TextField(); mentions=models.ManyToManyField(settings.AUTH_USER_MODEL,blank=True,related_name="mentions")
    is_edited=models.BooleanField(default=False); edited_at=models.DateTimeField(null=True,blank=True); is_deleted=models.BooleanField(default=False)
    created_at=models.DateTimeField(auto_now_add=True)
    class Meta: ordering=["created_at"]
