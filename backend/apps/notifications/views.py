
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import api_view, action
from rest_framework.response import Response
from .models import Notification, NotificationPreference
from .serializers import NotificationSerializer, PreferenceSerializer
class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class=NotificationSerializer; permission_classes=[IsAuthenticated]; filterset_fields=["kind","is_read","is_urgent"]
    def get_queryset(self): return Notification.objects.filter(user=self.request.user)
    @action(detail=False, methods=["post"])
    def mark_all_read(self, request): self.get_queryset().update(is_read=True); return Response({"detail":"ok"})
class PreferenceViewSet(viewsets.ModelViewSet):
    serializer_class=PreferenceSerializer; permission_classes=[IsAuthenticated]
    def get_queryset(self): return NotificationPreference.objects.filter(user=self.request.user)
    def get_or_create_pref(self):
        p,_=NotificationPreference.objects.get_or_create(user=self.request.user); return p
    @action(detail=False, methods=["get"])
    def mine(self, request): return Response(PreferenceSerializer(self.get_or_create_pref()).data)
    @action(detail=False, methods=["put"])
    def update_mine(self, request):
        p=self.get_or_create_pref(); s=PreferenceSerializer(p,data=request.data,partial=True); s.is_valid(raise_exception=True); s.save(user=request.user); return Response(s.data)
