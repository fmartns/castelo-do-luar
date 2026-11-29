"""Fábricas de dados compartilhadas pelos testes automatizados.

Centraliza a criação de usuários, suítes e hóspedes para que cada teste mostre
apenas o cenário que está verificando.
"""

from datetime import timedelta
from decimal import Decimal

import pyotp
from django.utils import timezone

from accounts.models import Usuario
from hospedagem.models import Hospede, Suite

SENHA_TESTE = "SenhaForte!2026"


def criar_usuario(perfil="gestor", email=None, com_2fa=True):
    """Cria um usuário do perfil informado, com 2FA confirmado por padrão."""
    email = email or f"{perfil}@teste.com.br"
    usuario = Usuario(
        username=email,
        email=email,
        nome=f"Usuário {perfil}",
        perfil=perfil,
        totp_secret=pyotp.random_base32(),
        totp_ativo=com_2fa,
    )
    usuario.set_password(SENHA_TESTE)
    usuario.save()
    return usuario


def codigo_atual(usuario):
    """Gera o código TOTP válido agora para o usuário informado."""
    return pyotp.TOTP(usuario.totp_secret).now()


def criar_suite(codigo="01", nome="Aurora", capacidade=2, tarifa="280.00"):
    """Cria uma suíte com limpeza e manutenção em estado normal."""
    return Suite.objects.create(
        codigo=codigo,
        nome=nome,
        capacidade=capacidade,
        tarifa_base=Decimal(tarifa),
    )


def criar_hospede(nome="Ana Ribeiro"):
    """Cria um hóspede fictício."""
    return Hospede.objects.create(nome=nome, telefone="(47) 90000-0000")


def dias(n):
    """Retorna a data de hoje deslocada em n dias, no fuso da pousada."""
    return timezone.localdate() + timedelta(days=n)
