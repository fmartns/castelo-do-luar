"""Configuração do app crm."""

from django.apps import AppConfig


class CrmConfig(AppConfig):
    """Registra o app de leads."""

    name = "crm"
    verbose_name = "CRM"
    default_auto_field = "django.db.models.BigAutoField"
