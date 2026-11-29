"""Serializer de leads com validação de datas do interesse."""

from rest_framework import serializers

from crm.models import Lead


class LeadSerializer(serializers.ModelSerializer):
    """Lead com rótulos legíveis e checagem de coerência das datas de interesse."""

    codigo = serializers.CharField(read_only=True)
    origem_nome = serializers.CharField(source="get_origem_display", read_only=True)
    situacao_nome = serializers.CharField(source="get_situacao_display", read_only=True)
    suite_nome = serializers.SerializerMethodField()

    class Meta:
        model = Lead
        fields = [
            "id",
            "codigo",
            "nome",
            "contato",
            "origem",
            "origem_nome",
            "situacao",
            "situacao_nome",
            "suite_interesse",
            "suite_nome",
            "pessoas",
            "entrada_prevista",
            "saida_prevista",
            "proximo_contato",
            "observacoes",
            "criado_em",
        ]
        read_only_fields = ["criado_em"]

    def get_suite_nome(self, obj):
        """Retorna o nome da suíte de interesse, quando informada."""
        return obj.suite_interesse.nome if obj.suite_interesse_id else None

    def validate(self, dados):
        """Impede datas de interesse com saída antes da entrada."""
        entrada = dados.get("entrada_prevista", getattr(self.instance, "entrada_prevista", None))
        saida = dados.get("saida_prevista", getattr(self.instance, "saida_prevista", None))
        if entrada and saida and saida <= entrada:
            raise serializers.ValidationError(
                {"saida_prevista": "A saída prevista precisa ser posterior à entrada."}
            )
        return dados
