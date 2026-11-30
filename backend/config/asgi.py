
import os
from django.core.asgi import get_asgi_application
os.environ.setdefault("DJANGO_SETTINGS_MODULE","config.settings.dev")
django_app=get_asgi_application()
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from django.urls import path
from apps.chat.consumers import ChatConsumer
application=ProtocolTypeRouter({"http":django_app,"websocket":URLRouter([path("ws/chat/<int:room_id>/",ChatConsumer.as_asgi())])})
