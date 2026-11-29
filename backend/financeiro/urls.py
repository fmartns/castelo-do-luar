"""Rotas da API de lançamentos financeiros."""

from django.urls import path
from rest_framework.routers import DefaultRouter

from financeiro.views import LancamentoViewSet, OpcoesLancamentoView

router = DefaultRouter(trailing_slash=True)
router.register("financeiro/lancamentos", LancamentoViewSet, basename="lancamento")

urlpatterns = [
    path("financeiro/opcoes/", OpcoesLancamentoView.as_view(), name="financeiro-opcoes"),
] + router.urls
