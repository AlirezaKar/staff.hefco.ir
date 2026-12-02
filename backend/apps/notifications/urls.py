from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import NotificationViewSet, PreferenceViewSet
router=DefaultRouter(); router.register('',NotificationViewSet,basename='notif'); router.register('preferences',PreferenceViewSet,basename='pref')
urlpatterns=[path('',include(router.urls))]
