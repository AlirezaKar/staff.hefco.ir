from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TeamViewSet, MembershipViewSet, PermissionGrantViewSet
router=DefaultRouter(); router.register('teams',TeamViewSet,basename='team'); router.register('memberships',MembershipViewSet,basename='membership'); router.register('permissions',PermissionGrantViewSet,basename='perm')
urlpatterns=[path('',include(router.urls))]
