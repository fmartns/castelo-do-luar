"""Serializers de suítes, hóspedes e reservas.

As regras de disponibilidade e de check-in ficam nos serviços. Aqui fica apenas
a validação de formato e os campos calculados que as telas precisam exibir.
"""

from decimal import Decimal

from rest_framework import serializers

from hospedagem import servicos
from hospedagem.models import Hospede, Reserva, Suite


class SuiteSerializer(serializers.ModelSerializer):
    """Suíte com estados de ocupação, limpeza e manutenção para o inventário."""

    ocupacao = serializers.SerializerMethodField()
    limpeza_nome = serializers.CharField(source="get_limpeza_display", read_only=True)
    manutencao_nome = serializers.CharField(source="get_manutencao_display", read_only=True)

    class Meta:
        model = Suite
        fields = [
            "id",
            "codigo",
            "nome",
            "capacidade",
            "tarifa_base",
            "descricao",
            "limpeza",
            "limpeza_nome",
            "manutencao",
            "manutencao_nome",
            "ocupacao",
        ]

    def get_ocupacao(self, obj):
        """Retorna 'ocupada' quando há estadia em andamento, senão 'vazia'."""
        ocupada = obj.reservas.filter(status=Reserva.STATUS_EM_HOSPEDAGEM).exists()
        return "ocupada" if ocupada else "vazia"


class SuiteEstadoSerializer(serializers.Serializer):
    """Atualização dos estados de limpeza e manutenção de uma suíte."""

    limpeza = serializers.ChoiceField(choices=Suite.LIMPEZA_CHOICES, required=False)
    manutencao = serializers.ChoiceField(choices=Suite.MANUTENCAO_CHOICES, required=False)


class HospedeSerializer(serializers.ModelSerializer):
    """Cadastro de hóspede com o código curto exibido nas telas."""

    codigo = serializers.CharField(read_only=True)

    class Meta:
        model = Hospede
        fields = ["id", "codigo", "nome", "documento", "telefone", "email", "observacoes"]


class ReservaSerializer(serializers.ModelSerializer):
    """Reserva com dados do hóspede, da suíte e os valores calculados da estadia."""

    codigo = serializers.CharField(read_only=True)
    hospede_nome = serializers.CharField(source="hospede.nome", read_only=True)
    hospede_codigo = serializers.CharField(source="hospede.codigo", read_only=True)
    suite_nome = serializers.CharField(source="suite.nome", read_only=True)
    suite_codigo = serializers.CharField(source="suite.codigo", read_only=True)
    suite_capacidade = serializers.IntegerField(source="suite.capacidade", read_only=True)
    origem_nome = serializers.CharField(source="get_origem_display", read_only=True)
    status_nome = serializers.CharField(source="get_status_display", read_only=True)
    noites = serializers.IntegerField(read_only=True)
    total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    tarifa_diaria = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False, min_value=Decimal("0")
    )

    class Meta:
        model = Reserva
        fields = [
            "id",
            "codigo",
            "hospede",
            "hospede_nome",
            "hospede_codigo",
            "suite",
            "suite_nome",
            "suite_codigo",
            "suite_capacidade",
            "origem",
            "origem_nome",
            "entrada",
            "saida",
            "pessoas",
            "tarifa_diaria",
            "noites",
            "total",
            "status",
            "status_nome",
            "observacoes",
            "checkin_em",
            "checkout_em",
            "cancelada_em",
            "criada_em",
        ]
        read_only_fields = ["status", "checkin_em", "checkout_em", "cancelada_em", "criada_em"]

    def validate(self, dados):
        """Confere o período e a capacidade antes de chegar ao serviço de reservas."""
        entrada = dados.get("entrada", getattr(self.instance, "entrada", None))
        saida = dados.get("saida", getattr(self.instance, "saida", None))
        if entrada and saida and saida <= entrada:
            raise serializers.ValidationError(
                {"saida": "A data de saída precisa ser posterior à data de entrada."}
            )
        suite = dados.get("suite", getattr(self.instance, "suite", None))
        pessoas = dados.get("pessoas", getattr(self.instance, "pessoas", None))
        if suite and pessoas and pessoas > suite.capacidade:
            raise serializers.ValidationError(
                {"pessoas": f"A suíte {suite.nome} comporta no máximo {suite.capacidade} pessoas."}
            )
        return dados


class ReservaAlteracaoSerializer(ReservaSerializer):
    """Mesmo formato da reserva, mas a gravação passa pelo serviço que revalida conflitos."""

    def update(self, instance, validated_data):
        """Delega a alteração ao serviço para revalidar conflitos e status."""
        return servicos.atualizar_reserva(instance, validated_data)


class DisponibilidadeQuerySerializer(serializers.Serializer):
    """Parâmetros da consulta de disponibilidade feita pelo formulário de reserva."""

    suite = serializers.PrimaryKeyRelatedField(queryset=Suite.objects.all())
    entrada = serializers.DateField()
    saida = serializers.DateField()
    pessoas = serializers.IntegerField(required=False, min_value=1)
    excluir = serializers.IntegerField(required=False)
