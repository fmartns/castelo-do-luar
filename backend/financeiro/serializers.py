"""Serializer de lançamentos financeiros com as regras de UC05.

Valor precisa ser maior que zero, despesa não se liga a reserva e a suíte de
uma receita de hospedagem vem da própria reserva.
"""

from rest_framework import serializers

from financeiro.models import Lancamento


class LancamentoSerializer(serializers.ModelSerializer):
    """Lançamento com rótulos, código e vínculos com reserva e suíte."""

    codigo = serializers.CharField(read_only=True)
    tipo_nome = serializers.CharField(source="get_tipo_display", read_only=True)
    situacao_nome = serializers.CharField(source="get_situacao_display", read_only=True)
    reserva_codigo = serializers.SerializerMethodField()
    suite_nome = serializers.SerializerMethodField()

    class Meta:
        model = Lancamento
        fields = [
            "id",
            "codigo",
            "tipo",
            "tipo_nome",
            "descricao",
            "valor",
            "data",
            "situacao",
            "situacao_nome",
            "reserva",
            "reserva_codigo",
            "suite",
            "suite_nome",
            "criado_em",
        ]
        read_only_fields = ["criado_em"]

    def get_reserva_codigo(self, obj):
        """Retorna o código da reserva ligada ao lançamento, quando houver."""
        return obj.reserva.codigo if obj.reserva_id else None

    def get_suite_nome(self, obj):
        """Retorna o nome da suíte ligada ao lançamento, quando houver."""
        return obj.suite.nome if obj.suite_id else None

    def validate_valor(self, valor):
        """Recusa valores zero ou negativos (UC05, fluxo de exceção E1)."""
        if valor is None or valor <= 0:
            raise serializers.ValidationError("Informe um valor maior que zero.")
        return valor

    def validate(self, dados):
        """Aplica as regras de vínculo entre tipo, reserva e suíte."""
        tipo = dados.get("tipo", getattr(self.instance, "tipo", None))
        reserva = dados.get("reserva", getattr(self.instance, "reserva", None))

        if reserva and tipo != Lancamento.TIPO_RECEITA:
            raise serializers.ValidationError(
                {"reserva": "Só receitas podem ser associadas a uma reserva."}
            )
        if reserva:
            dados["suite"] = reserva.suite
        return dados
