"""Configuração do app accounts."""

from django.apps import AppConfig


class AccountsConfig(AppConfig):
    """Registra o app de contas de usuário."""

    name = "accounts"
    verbose_name = "Contas e acesso"
    default_auto_field = "django.db.models.BigAutoField"
