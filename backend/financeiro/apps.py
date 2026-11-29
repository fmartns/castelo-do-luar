"""Configuração do app financeiro."""

from django.apps import AppConfig


class FinanceiroConfig(AppConfig):
    """Registra o app de lançamentos financeiros."""

    name = "financeiro"
    verbose_name = "Financeiro"
    default_auto_field = "django.db.models.BigAutoField"
