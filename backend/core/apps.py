"""Configuração do app core."""

from django.apps import AppConfig


class CoreConfig(AppConfig):
    """Registra o app core e seus comandos de gerenciamento."""

    name = "core"
    verbose_name = "Núcleo"
    default_auto_field = "django.db.models.BigAutoField"
