from rest_framework import serializers
from .models import Notification, NotificationPreference
class NotificationSerializer(serializers.ModelSerializer):
 class Meta: model=Notification; fields=['id','user','kind','title','body','link','is_read','is_urgent','created_at']
class PreferenceSerializer(serializers.ModelSerializer):
 class Meta: model=NotificationPreference; fields=['id','user','in_app','email_digest','mentions','minor_edits','digest_cadence']
