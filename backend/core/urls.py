"""Rotas de infraestrutura e de configurações somente leitura."""

from django.urls import path

from core.views import matriz_permissoes, saude

urlpatterns = [
    path("saude/", saude, name="saude"),
    path("configuracoes/permissoes/", matriz_permissoes, name="matriz-permissoes"),
]
