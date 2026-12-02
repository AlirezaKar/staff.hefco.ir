
import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # JWT auth via query string ?token=... (WebSocket cannot set headers reliably); reject unauthenticated
        token=self.scope["query_string"].decode().split("token=")[-1].split("&")[0] if b"token=" in self.scope["query_string"] else None
        if not token:
            await self.close(code=4401); return
        try:
            payload=AccessToken(token); user_id=payload["user_id"]
        except (InvalidToken,TokenError):
            await self.close(code=4401); return
        User=get_user_model()
        try: self.user=await database_sync_to_async(User.objects.get)(pk=user_id)
        except User.DoesNotExist: await self.close(code=4401); return
        if not self.user.is_active: await self.close(code=4401); return
        self.room_id=self.scope["url_route"]["kwargs"]["room_id"]
        # membership check
        from apps.chat.models import ChatRoom
        try:
            room=await database_sync_to_async(ChatRoom.objects.get)(pk=self.room_id)
            is_member=await database_sync_to_async(lambda: room.team.memberships.filter(user=self.user,is_active=True).exists() or self.user.position in ("ceo","hr"))()
            if not is_member: await self.close(code=4403); return
        except ChatRoom.DoesNotExist: await self.close(code=4404); return
        self.room_group=f"chat_{self.room_id}"
        await self.channel_layer.group_add(self.room_group,self.channel_name)
        await self.accept()
    async def disconnect(self,code):
        if hasattr(self,"room_group"): await self.channel_layer.group_discard(self.room_group,self.channel_name)
    async def receive(self,text_data=None,**kwargs):
        data=json.loads(text_data); body=data.get("body","").strip()
        if not body: return
        from apps.chat.models import ChatMessage, ChatRoom
        room=await database_sync_to_async(ChatRoom.objects.get)(pk=self.room_id)
        msg=await database_sync_to_async(ChatMessage.objects.create)(room=room,author=self.user,body=body)
        await self.channel_layer.group_send(self.room_group,{"type":"chat.message","id":msg.id,"author":self.user.username,"body":body,"created_at":str(msg.created_at)})
    async def chat_message(self,event):
        await self.send(text_data=json.dumps(event))
