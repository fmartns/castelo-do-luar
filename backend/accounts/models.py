"""Modelo de usuário da equipe, com perfil de acesso e segredo do segundo fator.

O login é feito pelo e-mail, que também é usado como username interno para
reaproveitar o backend padrão do Django. O segredo TOTP fica no próprio usuário
porque cada colaborador usa seu aplicativo autenticador.
"""

from django.contrib.auth.models import AbstractUser
from django.db import models

from core.permissoes import PERFIS


class Usuario(AbstractUser):
    """Membro da equipe da pousada com um perfil que define o que ele pode acessar."""

    nome = models.CharField("nome", max_length=120)
    email = models.EmailField("e-mail", unique=True)
    perfil = models.CharField("perfil", max_length=20, choices=list(PERFIS.items()))
    totp_secret = models.CharField("segredo do segundo fator", max_length=64, blank=True)
    totp_ativo = models.BooleanField("segundo fator confirmado", default=False)

    REQUIRED_FIELDS = ["nome", "email"]

    class Meta:
        verbose_name = "usuário"
        verbose_name_plural = "usuários"
        ordering = ["nome"]

    def __str__(self):
        """Mostra o nome do usuário no admin e nos logs."""
        return self.nome or self.email
