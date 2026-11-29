"""Configuração do app operacao."""

from django.apps import AppConfig


class OperacaoConfig(AppConfig):
    """Registra o app de tarefas operacionais."""

    name = "operacao"
    verbose_name = "Operação"
    default_auto_field = "django.db.models.BigAutoField"
