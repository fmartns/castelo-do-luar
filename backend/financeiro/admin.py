"""Lançamentos financeiros no admin do Django."""

from django.contrib import admin

from financeiro.models import Lancamento


@admin.register(Lancamento)
class LancamentoAdmin(admin.ModelAdmin):
    """Lista receitas e despesas por data, situação e tipo."""

    list_display = ["data", "tipo", "descricao", "valor", "situacao", "suite", "reserva"]
    list_filter = ["tipo", "situacao"]
    search_fields = ["descricao"]
    date_hierarchy = "data"
