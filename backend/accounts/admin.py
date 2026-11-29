"""Cadastro de usuários no admin do Django, usado para suporte técnico."""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from accounts.models import Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    """Exibe perfil e estado do segundo fator junto aos campos padrão do Django."""

    list_display = ["nome", "email", "perfil", "is_active", "totp_ativo"]
    list_filter = ["perfil", "is_active", "totp_ativo"]
    search_fields = ["nome", "email"]
    fieldsets = UserAdmin.fieldsets + (
        ("Pousada", {"fields": ("nome", "perfil", "totp_ativo")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Pousada", {"fields": ("nome", "email", "perfil")}),
    )
    ordering = ["nome"]
