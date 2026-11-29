"""Utilitários de data usados nos filtros da API."""

from datetime import date

from django.utils import timezone
from rest_framework.exceptions import ValidationError


def data_da_query(valor):
    """Converte um parâmetro AAAA-MM-DD em date, ou usa a data de hoje quando ausente.

    Levanta ValidationError com mensagem em português quando o formato é inválido,
    para que a API responda 400 em vez de quebrar com erro interno.
    """
    if not valor:
        return timezone.localdate()
    try:
        return date.fromisoformat(valor)
    except ValueError as erro:
        raise ValidationError({"data": "Informe a data no formato AAAA-MM-DD."}) from erro
