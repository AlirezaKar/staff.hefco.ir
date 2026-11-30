from rest_framework import serializers
from .models import ChatRoom, ChatMessage


class ChatRoomSerializer(serializers.ModelSerializer):
    team_name = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()


    class Meta:
        model = ChatRoom
        fields = ["id", "team", "team_name", "kind", "name", "admins", "is_archived", "permissions", "created_at", "message_count"]
        read_only_fields = ["created_at"]

    def get_team_name(self, obj):
        return obj.team.name if obj.team else ""

    def get_message_count(self, obj):
        return obj.messages.filter(is_deleted=False).count()


class ChatMessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = ChatMessage
        fields = ["id", "room", "author", "author_name", "body", "mentions", "is_edited", "edited_at", "is_deleted", "created_at"]
        read_only_fields = ["author", "mentions", "is_edited", "edited_at", "is_deleted", "created_at"]

    def get_author_name(self, obj):
        return obj.author.get_full_name() or obj.author.username
