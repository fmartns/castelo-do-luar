"""Exceções de regra de negócio que o frontend exibe como mensagem ao usuário.

Separar erro de validação de conflito permite que a interface destaque
sobreposição de reservas e bloqueios de check-in de forma diferente de
um simples campo inválido.
"""

from rest_framework import status
from rest_framework.exceptions import APIException


class ErroDeNegocio(APIException):
    """Operação recusada por uma regra do negócio, como check-in sem limpeza."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "A operação não pode ser realizada."
    default_code = "erro_de_negocio"


class ConflitoDeNegocio(APIException):
    """Operação recusada porque conflita com um registro existente (ex.: overbooking)."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "Existe um conflito com outro registro."
    default_code = "conflito_de_negocio"
