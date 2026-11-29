"""Endpoints de suítes, hóspedes, reservas, check-in/check-out e calendário.

Cada viewset declara a área da matriz de permissões. As ações de check-in e
check-out ficam em um viewset próprio, separado da reserva, como no Figma.
As exceções de negócio (ErroDeNegocio e ConflitoDeNegocio) sobem até o DRF,
que devolve 400 ou 409 com a mensagem para a interface.
"""

from django.db.models import Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.datas import data_da_query
from core.excecoes import ErroDeNegocio
from core.permissoes import COMPLETO, ESTADOS, ModuloPermission
from hospedagem import consultas, servicos
from hospedagem.models import Hospede, Reserva, Suite
from hospedagem.serializers import (
    DisponibilidadeQuerySerializer,
    HospedeSerializer,
    ReservaAlteracaoSerializer,
    ReservaSerializer,
    SuiteEstadoSerializer,
    SuiteSerializer,
)


class SuiteViewSet(viewsets.ModelViewSet):
    """Inventário de suítes. Cadastro e edição são do gestor; a operação só muda estados."""

    serializer_class = SuiteSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "suites"
    niveis_por_acao = {"estado": (COMPLETO, ESTADOS)}
    queryset = Suite.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    @action(detail=True, methods=["post"], url_path="estado")
    def estado(self, request, pk=None):
        """Atualiza limpeza e/ou manutenção da suíte sem mexer na ocupação."""
        suite = self.get_object()
        entrada = SuiteEstadoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        dados = entrada.validated_data
        if not dados:
            raise ValidationError({"detail": "Informe limpeza ou manutenção."})

        if dados.get("limpeza") == Suite.LIMPEZA_LIMPA and suite.reservas.filter(
            status=Reserva.STATUS_EM_HOSPEDAGEM
        ).exists():
            raise ErroDeNegocio(
                "Não é possível marcar a suíte como limpa enquanto há uma estadia ocupando-a."
            )
        if "limpeza" in dados:
            suite.limpeza = dados["limpeza"]
        if "manutencao" in dados:
            suite.manutencao = dados["manutencao"]
        suite.save()
        return Response(SuiteSerializer(suite).data)


class HospedeViewSet(viewsets.ModelViewSet):
    """Cadastro de hóspedes com busca por nome, documento ou telefone."""

    serializer_class = HospedeSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "hospedes"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        """Filtra por termo de busca quando o parâmetro q for informado."""
        consulta = Hospede.objects.all()
        termo = (self.request.query_params.get("q") or "").strip()
        if termo:
            consulta = consulta.filter(
                Q(nome__icontains=termo)
                | Q(documento__icontains=termo)
                | Q(telefone__icontains=termo)
            )
        return consulta

    @action(detail=True, methods=["get"], url_path="estadias")
    def estadias(self, request, pk=None):
        """Devolve os dados do hóspede e o histórico das estadias dele."""
        hospede = self.get_object()
        return Response(
            {"hospede": HospedeSerializer(hospede).data, **consultas.historico_do_hospede(hospede)}
        )


class ReservaViewSet(viewsets.ModelViewSet):
    """Reservas da pousada, com filtros por status, origem, período e busca textual."""

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "reservas"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_serializer_class(self):
        """Usa o serializer de alteração em PATCH, que delega ao serviço de reservas."""
        if self.action in ("update", "partial_update"):
            return ReservaAlteracaoSerializer
        return ReservaSerializer

    def get_queryset(self):
        """Aplica os filtros da listagem sobre as reservas."""
        consulta = Reserva.objects.select_related("hospede", "suite")
        parametros = self.request.query_params

        termo = (parametros.get("q") or "").strip()
        if termo:
            consulta = consulta.filter(
                Q(hospede__nome__icontains=termo)
                | Q(suite__nome__icontains=termo)
                | Q(suite__codigo__icontains=termo)
            )
        for campo in ("status", "origem", "suite"):
            valor = parametros.get(campo)
            if valor:
                consulta = consulta.filter(**{campo: valor})
        if parametros.get("inicio"):
            consulta = consulta.filter(saida__gt=data_da_query(parametros.get("inicio")))
        if parametros.get("fim"):
            consulta = consulta.filter(entrada__lte=data_da_query(parametros.get("fim")))
        return consulta

    def perform_create(self, serializer):
        """Cria a reserva pelo serviço, que checa conflito dentro de transação."""
        serializer.instance = servicos.criar_reserva(
            dict(serializer.validated_data), usuario=self.request.user
        )

    @action(detail=True, methods=["post"], url_path="cancelar")
    def cancelar(self, request, pk=None):
        """Cancela uma reserva confirmada."""
        reserva = servicos.cancelar_reserva(self.get_object())
        return Response(ReservaSerializer(reserva).data)

    @action(detail=False, methods=["get"], url_path="disponibilidade")
    def disponibilidade(self, request):
        """Informa se a suíte está livre no período e qual reserva causa o conflito."""
        consulta = DisponibilidadeQuerySerializer(data=request.query_params)
        consulta.is_valid(raise_exception=True)
        dados = consulta.validated_data
        resposta = servicos.verificar_disponibilidade(
            suite=dados["suite"],
            entrada=dados["entrada"],
            saida=dados["saida"],
            pessoas=dados.get("pessoas"),
            ignorar_pk=dados.get("excluir"),
        )
        return Response(resposta)


class CheckinViewSet(viewsets.ViewSet):
    """Quadro de chegadas e saídas do dia, com as ações de check-in e check-out."""

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "checkin"

    def list(self, request):
        """Lista chegadas, saídas e hóspedes em casa na data informada (padrão: hoje)."""
        data = data_da_query(request.query_params.get("data"))
        reservas = list(consultas.reservas_que_tocam_o_dia(data))

        chegadas = [
            r
            for r in reservas
            if r.entrada == data
            and r.status in (Reserva.STATUS_CONFIRMADA, Reserva.STATUS_EM_HOSPEDAGEM)
        ]
        saidas = [
            r
            for r in reservas
            if r.saida == data
            and r.status in (Reserva.STATUS_EM_HOSPEDAGEM, Reserva.STATUS_FINALIZADA)
        ]
        hospedados = [
            r
            for r in reservas
            if r.status == Reserva.STATUS_EM_HOSPEDAGEM and r.entrada <= data < r.saida
        ]

        return Response(
            {
                "data": data,
                "chegadas": [_item_checkin(r) for r in chegadas],
                "saidas": [_item_checkin(r) for r in saidas],
                "hospedados": [_item_checkin(r) for r in hospedados],
                "resumo": {
                    "chegadas": len(chegadas),
                    "saidas": len(saidas),
                    "saidas_concluidas": sum(
                        1 for r in saidas if r.status == Reserva.STATUS_FINALIZADA
                    ),
                },
            }
        )

    @action(detail=True, methods=["post"], url_path="entrada")
    def entrada(self, request, pk=None):
        """Registra o check-in da reserva se a suíte estiver liberada."""
        reserva = _reserva_ou_404(pk)
        servicos.fazer_check_in(reserva)
        return Response(_item_checkin(reserva))

    @action(detail=True, methods=["post"], url_path="saida")
    def saida(self, request, pk=None):
        """Registra o check-out da reserva e abre a limpeza da suíte."""
        reserva = _reserva_ou_404(pk)
        servicos.fazer_check_out(reserva)
        return Response(_item_checkin(reserva))


def _reserva_ou_404(pk):
    """Busca a reserva pelo id ou devolve 404 com mensagem em português."""
    try:
        return Reserva.objects.select_related("hospede", "suite").get(pk=pk)
    except Reserva.DoesNotExist as erro:
        raise NotFound("Reserva não encontrada.") from erro


def _item_checkin(reserva):
    """Formata uma reserva para o quadro de check-in e check-out."""
    return {
        "id": reserva.pk,
        "codigo": reserva.codigo,
        "hospede_nome": reserva.hospede.nome,
        "suite_id": reserva.suite_id,
        "suite_codigo": reserva.suite.codigo,
        "suite_nome": reserva.suite.nome,
        "suite_limpeza": reserva.suite.limpeza,
        "suite_manutencao": reserva.suite.manutencao,
        "pessoas": reserva.pessoas,
        "entrada": reserva.entrada,
        "saida": reserva.saida,
        "status": reserva.status,
        "status_nome": reserva.get_status_display(),
        "checkin_em": reserva.checkin_em,
        "checkout_em": reserva.checkout_em,
    }


DIAS_MAXIMOS_DA_GRADE = 31


class CalendarioView(APIView):
    """Agenda do dia por suíte, mostrando reservas e estados operacionais."""

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "calendario"

    def get(self, request):
        """Retorna as suítes com as reservas que tocam a data pedida (padrão: hoje)."""
        data = data_da_query(request.query_params.get("data"))
        resposta = {"data": data, "suites": consultas.quadro_do_dia_por_suite(data)}
        dias = request.query_params.get("dias")
        if dias:
            if not dias.isdigit() or not 1 <= int(dias) <= DIAS_MAXIMOS_DA_GRADE:
                raise ValidationError(
                    {"dias": f"Informe de 1 a {DIAS_MAXIMOS_DA_GRADE} dias para a grade."}
                )
            resposta["periodo"] = consultas.grade_de_disponibilidade(data, int(dias))
        return Response(resposta)
