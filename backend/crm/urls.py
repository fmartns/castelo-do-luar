"""Rotas da API de leads."""

from rest_framework.routers import DefaultRouter

from crm.views import LeadViewSet

router = DefaultRouter(trailing_slash=True)
router.register("leads", LeadViewSet, basename="lead")

urlpatterns = router.urls
