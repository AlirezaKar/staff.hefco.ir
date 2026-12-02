from rest_framework import serializers
from .models import ChatRoom, ChatMessage


class ChatRoomSerializer(serializers.ModelSerializer):
    team_name = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()
    last_message_body = serializers.SerializerMethodField()
    last_message_author = serializers.SerializerMethodField()
    last_message_at = serializers.SerializerMethodField()

    class Meta:
        model = ChatRoom
        fields = ["id", "team", "team_name", "kind", "name", "admins", "is_archived", "permissions", "created_at", "message_count", "last_message_body", "last_message_author", "last_message_at"]
        read_only_fields = ["created_at"]

    def get_team_name(self, obj):
        return obj.team.name if obj.team else ""

    def get_message_count(self, obj):
        return obj.messages.filter(is_deleted=False).count()

    def _last_message(self, obj):
        if not hasattr(obj, "_chat_last_message_cache"):
            obj._chat_last_message_cache = (
                obj.messages.filter(is_deleted=False)
                .select_related("author")
                .order_by("-created_at")
                .first()
            )
        return obj._chat_last_message_cache

    def get_last_message_body(self, obj):
        msg = self._last_message(obj)
        return msg.body if msg else ""

    def get_last_message_author(self, obj):
        msg = self._last_message(obj)
        return (msg.author.get_full_name() or msg.author.username) if msg else ""

    def get_last_message_at(self, obj):
        msg = self._last_message(obj)
        return msg.created_at if msg else None


class ChatMessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = ChatMessage
        fields = ["id", "room", "author", "author_name", "body", "mentions", "is_edited", "edited_at", "is_deleted", "created_at"]
        read_only_fields = ["author", "mentions", "is_edited", "edited_at", "is_deleted", "created_at"]

    def get_author_name(self, obj):
        return obj.author.get_full_name() or obj.author.username
