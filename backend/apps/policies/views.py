from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied
from .models import CompanyPolicy
from .serializers import CompanyPolicySerializer

class CanManagePolicies(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and (request.method in permissions.SAFE_METHODS or user.is_superuser or user.position in ("ceo", "hr")))

class CompanyPolicyViewSet(viewsets.ModelViewSet):
    serializer_class = CompanyPolicySerializer
    permission_classes = [CanManagePolicies]
    search_fields = ["title", "category", "summary", "content"]
    ordering_fields = ["title", "category", "updated_at"]
    def get_queryset(self):
        qs = CompanyPolicy.objects.all()
        if not (self.request.user.is_superuser or self.request.user.position in ("ceo", "hr")):
            qs = qs.filter(is_published=True)
        return qs
    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, updated_by=self.request.user)
    def perform_update(self, serializer):
        serializer.save(version=serializer.instance.version + 1, updated_by=self.request.user)
