"""Cadastro de suítes, hóspedes e reservas no admin do Django, para suporte técnico."""

from django.contrib import admin

from hospedagem.models import Hospede, Reserva, Suite


@admin.register(Suite)
class SuiteAdmin(admin.ModelAdmin):
    """Exibe suítes com capacidade, tarifa e estados operacionais."""

    list_display = ["codigo", "nome", "capacidade", "tarifa_base", "limpeza", "manutencao"]
    list_filter = ["limpeza", "manutencao"]
    search_fields = ["nome", "codigo"]


@admin.register(Hospede)
class HospedeAdmin(admin.ModelAdmin):
    """Lista hóspedes com busca por nome e documento."""

    list_display = ["codigo", "nome", "documento", "telefone"]
    search_fields = ["nome", "documento", "telefone"]


@admin.register(Reserva)
class ReservaAdmin(admin.ModelAdmin):
    """Lista reservas com status, período e suíte."""

    list_display = ["codigo", "hospede", "suite", "entrada", "saida", "status", "origem"]
    list_filter = ["status", "origem"]
    search_fields = ["hospede__nome", "suite__nome"]
    date_hierarchy = "entrada"
