from rest_framework import serializers
from .models import Meeting


class MeetingSerializer(serializers.ModelSerializer):
    organizer_name = serializers.SerializerMethodField()

    class Meta:
        model = Meeting
        fields = ["id", "title", "team", "organizer", "organizer_name", "invitees", "scheduled_at",
                  "duration_minutes", "jitsi_room", "is_instant", "created_at"]
        read_only_fields = ["organizer", "jitsi_room", "created_at"]

    def get_organizer_name(self, obj):
        return obj.organizer.get_full_name() or obj.organizer.username
