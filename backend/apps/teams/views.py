
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from .models import Team, Membership, PermissionGrant, has_permission
from .serializers import TeamSerializer, MembershipSerializer, PermissionGrantSerializer
class TeamViewSet(viewsets.ModelViewSet):
    serializer_class=TeamSerializer; permission_classes=[IsAuthenticated]
    def get_queryset(self):
        u=self.request.user
        if u.position in ("ceo","hr") or u.is_superuser: return Team.objects.all()
        return Team.objects.filter(memberships__user=u,memberships__is_active=True)
    def perform_create(self, serializer):
        if not has_permission(self.request.user,"team.create"):
            raise PermissionDenied("Only HR/CEO can create teams")
        team=serializer.save(created_by=self.request.user)
        Membership.objects.get_or_create(user=self.request.user,team=team,defaults={"role":"leader" if self.request.user.position!="ceo" else "ceo"})
        if team.lead: Membership.objects.get_or_create(user=team.lead,team=team,defaults={"role":"leader"})
        # auto-create group+channel chats
        from apps.chat.models import ChatRoom
        ChatRoom.objects.get_or_create(team=team,kind="group",defaults={"name":f"{team.name} group"})
        ChatRoom.objects.get_or_create(team=team,kind="channel",defaults={"name":f"{team.name} announcements"})
    def perform_update(self, serializer):
        t=serializer.instance; u=self.request.user
        if not (has_permission(u,"team.manage",t) or t.lead==u or u.position in ("ceo","hr")):
            raise PermissionDenied("Cannot manage this team")
        serializer.save()
class MembershipViewSet(viewsets.ModelViewSet):
    serializer_class=MembershipSerializer; permission_classes=[IsAuthenticated]
    filterset_fields=["team","user","role","is_active"]
    def get_queryset(self):
        u=self.request.user
        if u.position in ("ceo","hr") or u.is_superuser: return Membership.objects.all()
        return Membership.objects.filter(team__memberships__user=u,team__memberships__is_active=True)
    def perform_create(self, serializer):
        u=self.request.user; team=serializer.validated_data.get("team")
        if not (u.position in ("ceo","hr") or (team and team.lead==u)):
            raise PermissionDenied("Only HR/CEO/team lead can add members")
        serializer.save()
class PermissionGrantViewSet(viewsets.ModelViewSet):
    serializer_class=PermissionGrantSerializer; permission_classes=[IsAuthenticated]
    def get_queryset(self):
        u=self.request.user
        if u.position in ("ceo","hr") or u.is_superuser: return PermissionGrant.objects.all()
        return PermissionGrant.objects.filter(user=u)
    def perform_create(self, serializer):
        if not (self.request.user.position in ("ceo","hr") or self.request.user.is_superuser):
            raise PermissionDenied("Only CEO/HR can grant permissions")
        serializer.save()
