"""Registro das sincronizações de canal no admin, para conferência técnica."""

from django.contrib import admin

from canais.models import SincronizacaoCanal


@admin.register(SincronizacaoCanal)
class SincronizacaoCanalAdmin(admin.ModelAdmin):
    """Lista as sincronizações com canal e quem as solicitou."""

    list_display = ["canal", "simulada", "solicitada_por", "criada_em"]
    list_filter = ["canal", "simulada"]
    readonly_fields = ["criada_em"]
