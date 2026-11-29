"""Leads no admin do Django."""

from django.contrib import admin

from crm.models import Lead


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    """Lista leads com origem, situação e próximo contato."""

    list_display = ["nome", "contato", "origem", "situacao", "proximo_contato"]
    list_filter = ["situacao", "origem"]
    search_fields = ["nome", "contato"]
