"""Configuração do app hospedagem."""

from django.apps import AppConfig


class HospedagemConfig(AppConfig):
    """Registra o app de hospedagem."""

    name = "hospedagem"
    verbose_name = "Hospedagem"
    default_auto_field = "django.db.models.BigAutoField"
