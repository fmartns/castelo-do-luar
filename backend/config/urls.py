"""Rotas principais do projeto.

A API fica sob /api/ e o restante das rotas cai no index do React, o que
permite que o roteamento do lado do cliente funcione ao atualizar a página.
"""

from django.contrib import admin
from django.urls import include, path, re_path

from core.views import spa_index

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/", include("accounts.urls")),
    path("api/", include("hospedagem.urls")),
    path("api/", include("operacao.urls")),
    path("api/", include("crm.urls")),
    path("api/", include("financeiro.urls")),
    path("api/", include("painel.urls")),
    path("api/", include("canais.urls")),
    re_path(r"^(?!api/|static/|admin/).*$", spa_index),
]
