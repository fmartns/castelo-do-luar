"""Serializer das tarefas de limpeza e manutenção."""

from rest_framework import serializers

from hospedagem.models import Suite
from operacao import servicos
from operacao.models import Tarefa


class TarefaSerializer(serializers.ModelSerializer):
    """Tarefa com a suíte, o responsável e as datas de cada etapa."""

    tipo_nome = serializers.CharField(source="get_tipo_display", read_only=True)
    status_nome = serializers.CharField(source="get_status_display", read_only=True)
    suite_nome = serializers.CharField(source="suite.nome", read_only=True)
    suite_codigo = serializers.CharField(source="suite.codigo", read_only=True)
    responsavel_nome = serializers.SerializerMethodField()
    suite = serializers.PrimaryKeyRelatedField(queryset=Suite.objects.all())

    class Meta:
        model = Tarefa
        fields = [
            "id",
            "tipo",
            "tipo_nome",
            "suite",
            "suite_nome",
            "suite_codigo",
            "descricao",
            "status",
            "status_nome",
            "responsavel",
            "responsavel_nome",
            "criada_em",
            "iniciada_em",
            "concluida_em",
        ]
        read_only_fields = ["status", "responsavel", "criada_em", "iniciada_em", "concluida_em"]

    def get_responsavel_nome(self, obj):
        """Retorna o nome de quem está responsável pela tarefa, quando houver."""
        return obj.responsavel.nome if obj.responsavel_id else None

    def create(self, validated_data):
        """Cria a tarefa pelo serviço, que já ajusta o estado da suíte."""
        return servicos.criar_tarefa(validated_data, usuario=self.context["request"].user)
