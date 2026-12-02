from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserViewSet, CompanyInfoViewSet, org_chart_view
from .hr_password_reset import get_hr_password_reset_request, perform_hr_password_reset
router=DefaultRouter(); router.register('company-info',CompanyInfoViewSet,basename='company-info'); router.register('',UserViewSet,basename='user')
urlpatterns=[
    path('org-chart/',org_chart_view),
    path('password-reset-requests/<int:request_id>/',get_hr_password_reset_request),
    path('password-reset-requests/<int:request_id>/reset/',perform_hr_password_reset),
    path('',include(router.urls)),
]
