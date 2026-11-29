"""Rota dos canais de venda."""

from django.urls import path

from canais.views import CanaisView

urlpatterns = [
    path("configuracoes/canais/", CanaisView.as_view(), name="canais"),
]
