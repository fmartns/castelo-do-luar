"""Tarefas de limpeza e manutenção no admin do Django."""

from django.contrib import admin

from operacao.models import Tarefa


@admin.register(Tarefa)
class TarefaAdmin(admin.ModelAdmin):
    """Lista tarefas com tipo, suíte, situação e responsável."""

    list_display = ["tipo", "suite", "descricao", "status", "responsavel", "criada_em"]
    list_filter = ["tipo", "status"]
    search_fields = ["descricao", "suite__nome"]
