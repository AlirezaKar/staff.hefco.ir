
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import api_view, action
from rest_framework.response import Response
from .models import Meeting
from .serializers import MeetingSerializer
from .jitsi import create_jitsi_token, jitsi_url
from apps.notifications.models import Notification
class MeetingViewSet(viewsets.ModelViewSet):
    serializer_class=MeetingSerializer; permission_classes=[IsAuthenticated]; filterset_fields=["team","is_instant"]
    def get_queryset(self):
        u=self.request.user
        if u.position in ("ceo","hr") or u.is_superuser: return Meeting.objects.all()
        from django.db.models import Q
        return Meeting.objects.filter(Q(organizer=u)|Q(invitees=u)|Q(team__memberships__user=u,team__memberships__is_active=True))
    def perform_create(self, serializer):
        m=serializer.save(organizer=self.request.user)
        for inv in m.invitees.all():
            Notification.objects.create(user=inv,kind="meeting",title="Meeting invite",body=m.title,link=f"/meetings/{m.id}")
    @action(detail=True, methods=["get"])
    def join(self, request, pk=None):
        m=self.get_object(); token=create_jitsi_token(request.user,m.jitsi_room, is_moderator=(m.organizer==request.user))
        return Response({"room":m.jitsi_room,"url":jitsi_url(m.jitsi_room),"token":token,"title":m.title})
