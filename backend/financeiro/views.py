"""Endpoints de lançamentos financeiros com filtros por período, tipo e situação."""

from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.datas import data_da_query
from core.permissoes import ModuloPermission
from financeiro.models import Lancamento
from financeiro.serializers import LancamentoSerializer
from hospedagem.models import Reserva, Suite


class LancamentoViewSet(viewsets.ModelViewSet):
    """Caixa da pousada: receitas e despesas, realizadas ou previstas."""

    serializer_class = LancamentoSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "financeiro"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        """Filtra os lançamentos pelo período, tipo, situação e texto informados."""
        consulta = Lancamento.objects.select_related("reserva", "suite")
        parametros = self.request.query_params

        if parametros.get("inicio"):
            consulta = consulta.filter(data__gte=data_da_query(parametros.get("inicio")))
        if parametros.get("fim"):
            consulta = consulta.filter(data__lte=data_da_query(parametros.get("fim")))
        for campo in ("tipo", "situacao"):
            valor = parametros.get(campo)
            if valor:
                consulta = consulta.filter(**{campo: valor})
        termo = (parametros.get("q") or "").strip()
        if termo:
            consulta = consulta.filter(
                Q(descricao__icontains=termo) | Q(reserva__suite__nome__icontains=termo)
            )
        return consulta


class OpcoesLancamentoView(APIView):
    """Listas enxutas de reservas e suítes para vincular lançamentos.

    O perfil financeiro não acessa reservas nem suítes, mas precisa associar receitas
    a reservas (UC05). Por isso esta rota devolve só código, suíte e datas, sem dados
    pessoais do hóspede.
    """

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "financeiro"

    def get(self, request):
        """Retorna reservas recentes ou futuras e todas as suítes para os seletores."""
        limite = timezone.localdate() - timedelta(days=60)
        reservas = (
            Reserva.objects.select_related("suite")
            .filter(status__in=Reserva.STATUS_OCUPACAO, saida__gte=limite)
            .order_by("-entrada")[:200]
        )
        suites = Suite.objects.order_by("codigo")
        return Response(
            {
                "reservas": [
                    {
                        "id": r.pk,
                        "codigo": r.codigo,
                        "suite_codigo": r.suite.codigo,
                        "suite_nome": r.suite.nome,
                        "entrada": r.entrada,
                        "saida": r.saida,
                    }
                    for r in reservas
                ],
                "suites": [{"id": s.pk, "codigo": s.codigo, "nome": s.nome} for s in suites],
            }
        )
