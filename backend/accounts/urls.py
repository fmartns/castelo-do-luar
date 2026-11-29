"""Rotas de autenticação e gestão de usuários da API."""

from django.urls import path
from rest_framework.routers import DefaultRouter

from accounts.views import (
    LoginView,
    LogoutView,
    SessaoView,
    UsuarioViewSet,
    VerificarDoisFatoresView,
)

router = DefaultRouter(trailing_slash=True)
router.register("configuracoes/usuarios", UsuarioViewSet, basename="usuario")

urlpatterns = [
    path("auth/sessao/", SessaoView.as_view(), name="auth-sessao"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/verificar-2fa/", VerificarDoisFatoresView.as_view(), name="auth-2fa"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
] + router.urls
