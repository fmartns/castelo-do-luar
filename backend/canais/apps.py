"""Configuração do app canais."""

from django.apps import AppConfig


class CanaisConfig(AppConfig):
    """Registra o app de canais externos."""

    name = "canais"
    verbose_name = "Canais de venda"
    default_auto_field = "django.db.models.BigAutoField"
