"""Endpoints de canais de venda: histórico e sincronização simulada."""

from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from canais.models import SincronizacaoCanal
from core.permissoes import ModuloPermission


class SincronizacaoSerializer(serializers.ModelSerializer):
    """Registro de sincronização exibido na tela de Configurações."""

    canal_nome = serializers.CharField(source="get_canal_display", read_only=True)

    class Meta:
        model = SincronizacaoCanal
        fields = ["id", "canal", "canal_nome", "mensagem", "simulada", "criada_em"]


class CanaisView(APIView):
    """Lista o histórico de sincronizações e permite solicitar uma nova (somente gestor)."""

    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "configuracoes"

    def get(self, request):
        """Retorna as sincronizações mais recentes de cada canal."""
        registros = SincronizacaoCanal.objects.all()[:20]
        return Response(SincronizacaoSerializer(registros, many=True).data)

    def post(self, request):
        """Registra uma sincronização simulada para o canal informado."""
        canal = request.data.get("canal")
        validos = dict(SincronizacaoCanal.CANAL_CHOICES)
        if canal not in validos:
            return Response(
                {"canal": "Selecione Booking ou Airbnb."}, status=status.HTTP_400_BAD_REQUEST
            )
        registro = SincronizacaoCanal.objects.create(
            canal=canal,
            simulada=True,
            mensagem=(
                f"Sincronização simulada com {validos[canal]} concluída. "
                "Nenhuma reserva externa foi importada nesta demonstração."
            ),
            solicitada_por=request.user,
        )
        return Response(SincronizacaoSerializer(registro).data, status=status.HTTP_201_CREATED)
