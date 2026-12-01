from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserViewSet, CompanyInfoViewSet, org_chart_view
router=DefaultRouter(); router.register('company-info',CompanyInfoViewSet,basename='company-info'); router.register('',UserViewSet,basename='user')
urlpatterns=[path('org-chart/',org_chart_view),path('',include(router.urls))]
