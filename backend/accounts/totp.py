"""Funções de apoio ao segundo fator (TOTP) compatível com Google Authenticator e similares.

O intervalo de tolerância de uma janela (30 segundos) absorve pequenas diferenças
de relógio entre o celular e o servidor.
"""

import pyotp

from core.permissoes import PERFIS

NOME_EMISSOR = "Castelo do Luar"


def gerar_segredo():
    """Gera um segredo base32 novo para um usuário."""
    return pyotp.random_base32()


def uri_provisionamento(usuario):
    """Monta a URI otpauth que o aplicativo autenticador lê via QR code."""
    return pyotp.TOTP(usuario.totp_secret).provisioning_uri(
        name=usuario.email,
        issuer_name=NOME_EMISSOR,
    )


def codigo_valido(usuario, codigo):
    """Confere o código de 6 dígitos informado com a janela de tolerância padrão."""
    if not usuario.totp_secret or not codigo:
        return False
    return pyotp.TOTP(usuario.totp_secret).verify(codigo, valid_window=1)


def perfil_valido(perfil):
    """Confirma se o perfil informado existe na matriz de permissões."""
    return perfil in PERFIS
