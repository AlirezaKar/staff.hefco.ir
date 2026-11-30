
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.utils import timezone
from .models import ChatRoom, ChatMessage
from .serializers import ChatRoomSerializer, ChatMessageSerializer
from apps.teams.models import Membership, has_permission
from apps.notifications.models import Notification
import re
def _can_write(user, room):
    """Channel: leaders/admins only (7.1). Group: everyone, unless the room's
    Telegram-style permissions switch writing off (7.2)."""
    if room.kind=="channel":
        return user.position in ("ceo","leader") or room.admins.filter(pk=user.pk).exists() or room.team.lead_id==user.pk or has_permission(user,"chat.admin",room.team)
    return bool(room.permissions.get("can_send", True))

def _is_room_admin(user, room):
    return (room.admins.filter(pk=user.pk).exists()
            or user.position in ("ceo","leader")
            or getattr(room.team, "lead_id", None)==user.pk)
class ChatRoomViewSet(viewsets.ModelViewSet):
    serializer_class=ChatRoomSerializer; permission_classes=[IsAuthenticated]; filterset_fields=["team","kind","is_archived"]
    def get_queryset(self):
        u=self.request.user
        qs=ChatRoom.objects.all()
        if not (u.position in ("ceo","hr") or u.is_superuser):
            qs=qs.filter(team__memberships__user=u,team__memberships__is_active=True)
        kind=self.request.query_params.get("kind")
        if kind: qs=qs.filter(kind=kind)
        return qs
    def perform_create(self, serializer):
        if not has_permission(self.request.user,"team.manage",serializer.validated_data.get("team")):
            raise PermissionDenied("Only team leaders and HR can create chats")
        serializer.save()
    def perform_update(self, serializer):
        # per-chat permission switches + archiving are admin-level changes (7.2/7.4)
        room=serializer.instance
        if not _is_room_admin(self.request.user, room):
            raise PermissionDenied("Only chat admins can change chat settings")
        serializer.save()
class ChatMessageViewSet(viewsets.ModelViewSet):
    serializer_class=ChatMessageSerializer; permission_classes=[IsAuthenticated]; filterset_fields=["room","author"]
    def get_queryset(self):
        u=self.request.user; qs=ChatMessage.objects.filter(is_deleted=False)
        if u.position in ("ceo","hr") or u.is_superuser: return qs
        return qs.filter(room__team__memberships__user=u,room__team__memberships__is_active=True)
    def perform_create(self, serializer):
        room=serializer.validated_data.get("room"); u=self.request.user
        if room and not _can_write(u,room): raise PermissionDenied("Read-only channel")
        msg=serializer.save(author=u)
        # mentions: @username in body
        for m in re.findall(r"@(\w+)", msg.body):
            from django.contrib.auth import get_user_model
            mentioned=get_user_model().objects.filter(username__iexact=m).first()
            if mentioned:
                msg.mentions.add(mentioned)
                Notification.objects.create(user=mentioned,kind="mention",title=f"@{u.username} mentioned you",body=msg.body[:120],link=f"/messages?room={room.id}",is_urgent=True)
    def perform_update(self, serializer):
        # D6: authors can always edit own messages; edited messages carry a marker
        msg=serializer.instance
        if msg.author!=self.request.user: raise PermissionDenied("Only the author can edit a message")
        if not msg.room.permissions.get("can_edit", True) and not _is_room_admin(self.request.user, msg.room):
            raise PermissionDenied("Editing is disabled in this chat")
        serializer.save(is_edited=True, edited_at=timezone.now())
    def perform_destroy(self, instance):
        # D6 / 7.2: deletion is admin-only, for everyone including the author
        if not _is_room_admin(self.request.user, instance.room):
            raise PermissionDenied("Only chat admins can delete a message")
        instance.is_deleted=True; instance.save(update_fields=["is_deleted"])
@api_view(["GET"])
def chat_search(request):
    from django.db.models import Q
    q=request.query_params.get("q",""); room=request.query_params.get("room")
    u=request.user
    qs=ChatMessage.objects.filter(body__icontains=q,is_deleted=False).select_related("author","room")
    if room:
        qs=qs.filter(room_id=room)
    if not (u.position in ("ceo","hr") or u.is_superuser):
        qs=qs.filter(room__team__memberships__user=u,room__team__memberships__is_active=True)
    return Response(ChatMessageSerializer(qs.distinct()[:50],many=True).data)

@api_view(["POST"])
def archive_room(request, pk):
    """Permanent retention (7.4): messages are never purged, chats can be archived."""
    from django.shortcuts import get_object_or_404
    room=get_object_or_404(ChatRoom,pk=pk)
    if not _is_room_admin(request.user, room):
        return Response({"detail":"Only chat admins can archive this chat"},status=403)
    room.is_archived=bool(request.data.get("is_archived", True)); room.save(update_fields=["is_archived"])
    return Response(ChatRoomSerializer(room).data)
