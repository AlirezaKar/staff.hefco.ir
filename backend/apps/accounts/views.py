
from django.conf import settings
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import Q
from .models import User, CompanyInfo
from .serializers import UserSerializer, LoginSerializer, CompanyInfoSerializer
from apps.teams.permissions import has_permission
from apps.teams.models import Membership

def _set_refresh_cookie(response, refresh):
    response.set_cookie("refresh_token", str(refresh), httponly=True, samesite="Lax", secure=settings.SECURE_COOKIES, max_age=7*24*3600, path="/api/auth/")
    return response

@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    s=LoginSerializer(data=request.data); s.is_valid(raise_exception=True)
    user=authenticate(username=s.validated_data["username"], password=s.validated_data["password"])
    if not user: return Response({"detail":"Invalid credentials"},status=401)
    refresh=RefreshToken.for_user(user)
    resp=Response({"access":str(refresh.access_token),"user":UserSerializer(user).data})
    return _set_refresh_cookie(resp, refresh)

@api_view(["POST"])
@permission_classes([AllowAny])
def refresh_view(request):
    token=request.COOKIES.get("refresh_token") or request.data.get("refresh")
    if not token: return Response({"detail":"No refresh token"},status=401, headers={"WWW-Authenticate":"Bearer"})
    try:
        refresh=RefreshToken(token)
        user=User.objects.get(pk=refresh.payload["user_id"])
        if not user.is_active: return Response({"detail":"Inactive user"},status=401)
        # rotate refresh token and keep it in the httpOnly cookie
        new_refresh=RefreshToken.for_user(user)
        resp=Response({"access":str(refresh.access_token)})
        return _set_refresh_cookie(resp, new_refresh)
    except Exception:
        return Response({"detail":"Invalid refresh token"},status=401)

@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    resp=Response({"detail":"Logged out"}); resp.delete_cookie("refresh_token",path="/api/auth/"); return resp

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request): return Response(UserSerializer(request.user).data)

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def health_view(request): return Response({"status":"ok"})

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def search_view(request):
    q=request.query_params.get("q","").strip()
    if not q: return Response({"tasks":[],"people":[],"teams":[]})
    from apps.tasks.models import Task; from apps.tasks.serializers import TaskSerializer
    from apps.teams.models import Team; from apps.teams.serializers import TeamSerializer
    tasks=Task.objects.filter(Q(title__icontains=q)|Q(description__icontains=q)).exclude(is_draft=True)[:20]
    people=User.objects.filter(Q(username__icontains=q)|Q(first_name__icontains=q)|Q(last_name__icontains=q)|Q(email__icontains=q))[:20]
    teams=Team.objects.filter(Q(name__icontains=q)|Q(description__icontains=q))[:20]
    return Response({"tasks":TaskSerializer(tasks,many=True,context={"request":request}).data,"people":UserSerializer(people,many=True).data,"teams":TeamSerializer(teams,many=True).data})

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def org_chart_view(request):
    # CEO root, then HR/leaders, then members grouped
    users=User.objects.all().order_by("position","username")
    return Response(UserSerializer(users,many=True).data)

class UserViewSet(viewsets.ModelViewSet):
    queryset=User.objects.all(); serializer_class=UserSerializer
    filterset_fields=["position"]; search_fields=["username","first_name","last_name","email"]
    def get_permissions(self):
        if self.action in ("list","retrieve"): return [IsAuthenticated()]
        return [IsAuthenticated()]
    def perform_create(self, serializer):
        # Only CEO/HR/superuser can create users (invite)
        if not (self.request.user.position in ("ceo","hr") or self.request.user.is_superuser):
            from rest_framework.exceptions import PermissionDenied; raise PermissionDenied("Only CEO/HR can invite people")
        serializer.save()
    def perform_update(self, serializer):
        u=self.request.user
        if not (u.position in ("ceo","hr") or u.is_superuser or serializer.instance==u):
            from rest_framework.exceptions import PermissionDenied; raise PermissionDenied("Cannot edit other users")
        serializer.save()

class CompanyInfoViewSet(viewsets.ModelViewSet):
    serializer_class = CompanyInfoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CompanyInfo.objects.filter(pk=1)

    def get_object(self):
        return CompanyInfo.get()

    def _guard(self):
        u = self.request.user
        if not (u.position in ("ceo", "hr") or u.is_superuser):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Only CEO/HR can edit company info")

    def perform_update(self, serializer):
        self._guard()
        serializer.save()

    def perform_create(self, serializer):
        self._guard()
        serializer.save(pk=1)

    def perform_destroy(self, instance):
        self._guard()
        instance.delete()
