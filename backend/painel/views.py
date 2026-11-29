"""Endpoint do painel gerencial, com período e filtros por suíte e canal."""

from datetime import timedelta

from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.datas import data_da_query
from core.permissoes import ModuloPermission
from hospedagem.models import Reserva
from painel.indicadores import calcular_painel

PERIODO_PADRAO_ANTES = 3
PERIODO_PADRAO_DEPOIS = 3


class PainelView(APIView):
    """Indicadores do painel. Sem período informado, mostra uma semana em torno de hoje."""

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "painel"

    def get(self, request):
        """Calcula os indicadores do período e aplica os filtros pedidos."""
        hoje = timezone.localdate()
        inicio = data_da_query(request.query_params.get("inicio")) if request.query_params.get(
            "inicio"
        ) else hoje - timedelta(days=PERIODO_PADRAO_ANTES)
        fim = data_da_query(request.query_params.get("fim")) if request.query_params.get(
            "fim"
        ) else hoje + timedelta(days=PERIODO_PADRAO_DEPOIS)
        if fim < inicio:
            raise ValidationError({"fim": "A data final precisa ser igual ou posterior à inicial."})

        suite_id = request.query_params.get("suite") or None
        canal = request.query_params.get("canal") or None
        if canal and canal not in dict(Reserva.ORIGEM_CHOICES):
            raise ValidationError({"canal": "Canal de venda desconhecido."})

        dados = calcular_painel(inicio, fim, request.user, suite_id=suite_id, canal=canal)
        return Response(dados)
