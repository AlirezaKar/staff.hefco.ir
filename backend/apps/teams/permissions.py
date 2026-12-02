"""Membership-scoped DRF permission classes (spec 11.3).

Every view that exposes team data is scoped to the requester's active
memberships; global staff roles (HR / CEO) are the only exemptions, and HR still
has no access to private task field values (D4) - that redaction happens in
``apps.tasks.serializers.TaskSerializer.to_representation``.
"""
from rest_framework.permissions import BasePermission, SAFE_METHODS

from .models import Membership, PermissionGrant, has_permission


class IsTeamMember(BasePermission):
    """Object must belong to a team the user is an active member of."""

    message = "You are not an active member of this team."

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.position in ("ceo", "hr") or user.is_superuser:
            return True
        team = getattr(obj, "team", None) or obj
        return Membership.objects.filter(user=user, team=team, is_active=True).exists()


class IsTeamLeader(BasePermission):
    message = "Only Team Leaders and above can do that."

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        if user.position in ("ceo", "leader") or user.is_superuser:
            return True
        team = getattr(obj, "team", None) or obj
        return Membership.objects.filter(user=user, team=team, role="leader", is_active=True).exists()


class HasPermission(BasePermission):
    """Checks a permission code declared as ``required_permission`` on the view."""

    def has_permission(self, request, view):
        code = getattr(view, "required_permission", None)
        if not code:
            return True
        if request.method in SAFE_METHODS and getattr(view, "permission_read_safe", True):
            return True
        return has_permission(request.user, code)
