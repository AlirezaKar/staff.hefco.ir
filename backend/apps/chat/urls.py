from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ChatRoomViewSet, ChatMessageViewSet, chat_search, archive_room
router=DefaultRouter(); router.register("rooms",ChatRoomViewSet,basename="room"); router.register("messages",ChatMessageViewSet,basename="msg")
urlpatterns=[path("search/",chat_search),path("rooms/<int:pk>/archive/",archive_room),path("",include(router.urls))]
