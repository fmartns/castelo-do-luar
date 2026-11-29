"""Rotas da API de hospedagem: suítes, hóspedes, reservas, check-in e calendário."""

from django.urls import path
from rest_framework.routers import DefaultRouter

from hospedagem.views import (
    CalendarioView,
    CheckinViewSet,
    HospedeViewSet,
    ReservaViewSet,
    SuiteViewSet,
)

router = DefaultRouter(trailing_slash=True)
router.register("suites", SuiteViewSet, basename="suite")
router.register("hospedes", HospedeViewSet, basename="hospede")
router.register("reservas", ReservaViewSet, basename="reserva")
router.register("checkin", CheckinViewSet, basename="checkin")

urlpatterns = [
    path("calendario/", CalendarioView.as_view(), name="calendario"),
] + router.urls
