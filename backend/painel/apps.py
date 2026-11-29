"""Configuração do app painel."""

from django.apps import AppConfig


class PainelConfig(AppConfig):
    """Registra o app do painel gerencial."""

    name = "painel"
    verbose_name = "Painel"
    default_auto_field = "django.db.models.BigAutoField"
