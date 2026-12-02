from rest_framework.routers import DefaultRouter
from .views import CompanyPolicyViewSet

router = DefaultRouter()
router.register("", CompanyPolicyViewSet, basename="company-policy")
urlpatterns = router.urls
