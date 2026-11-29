"""Endpoints das tarefas de limpeza e manutenção.

A operação pode iniciar e concluir tarefas, mas só o gestor cria ou edita. Por
isso as ações de transição têm níveis aceitos próprios na matriz de permissões.
"""

from django.db.models import Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.permissoes import COMPLETO, INICIAR, ModuloPermission
from operacao import servicos
from operacao.models import Tarefa
from operacao.serializers import TarefaSerializer


class TarefaViewSet(viewsets.ModelViewSet):
    """Lista e gerencia tarefas, com filtros por situação, tipo, suíte e busca textual."""

    serializer_class = TarefaSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "tarefas"
    niveis_por_acao = {
        "iniciar": (COMPLETO, INICIAR),
        "concluir": (COMPLETO, INICIAR),
    }
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        """Aplica os filtros de situação, tipo, suíte e busca sobre as tarefas."""
        consulta = Tarefa.objects.select_related("suite", "responsavel")
        parametros = self.request.query_params
        for campo in ("status", "tipo", "suite"):
            valor = parametros.get(campo)
            if valor:
                consulta = consulta.filter(**{campo: valor})
        termo = (parametros.get("q") or "").strip()
        if termo:
            consulta = consulta.filter(
                Q(suite__nome__icontains=termo)
                | Q(suite__codigo__icontains=termo)
                | Q(descricao__icontains=termo)
            )
        return consulta

    @action(detail=True, methods=["post"], url_path="iniciar")
    def iniciar(self, request, pk=None):
        """Coloca a tarefa em andamento e registra quem assumiu o trabalho."""
        tarefa = servicos.iniciar_tarefa(self.get_object(), request.user)
        return Response(TarefaSerializer(tarefa).data)

    @action(detail=True, methods=["post"], url_path="concluir")
    def concluir(self, request, pk=None):
        """Conclui a tarefa e atualiza o estado da suíte conforme o tipo."""
        tarefa = servicos.concluir_tarefa(self.get_object(), request.user)
        return Response(TarefaSerializer(tarefa).data)
