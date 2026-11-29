"""Tarefa de limpeza ou manutenção ligada a uma suíte.

A tarefa é a trilha de trabalho da equipe operacional. A suíte guarda o estado
resumido (limpa ou pendente, manutenção ou não), e cada conclusão atualiza esse
estado para liberar o check-in.
"""

from django.conf import settings
from django.db import models


class Tarefa(models.Model):
    """Trabalho de limpeza ou manutenção em uma suíte, com responsável e datas."""

    TIPO_LIMPEZA = "limpeza"
    TIPO_MANUTENCAO = "manutencao"
    TIPO_CHOICES = [
        (TIPO_LIMPEZA, "Limpeza"),
        (TIPO_MANUTENCAO, "Manutenção"),
    ]

    STATUS_PENDENTE = "pendente"
    STATUS_EM_ANDAMENTO = "em_andamento"
    STATUS_CONCLUIDA = "concluida"
    STATUS_CHOICES = [
        (STATUS_PENDENTE, "Pendente"),
        (STATUS_EM_ANDAMENTO, "Em andamento"),
        (STATUS_CONCLUIDA, "Concluída"),
    ]

    tipo = models.CharField("tipo", max_length=20, choices=TIPO_CHOICES)
    suite = models.ForeignKey(
        "hospedagem.Suite",
        on_delete=models.CASCADE,
        related_name="tarefas",
        verbose_name="suíte",
    )
    descricao = models.CharField("descrição", max_length=200)
    status = models.CharField(
        "situação", max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDENTE
    )
    responsavel = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tarefas",
        verbose_name="responsável",
    )
    criada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tarefas_criadas",
        verbose_name="criada por",
    )
    criada_em = models.DateTimeField(auto_now_add=True)
    iniciada_em = models.DateTimeField("iniciada em", null=True, blank=True)
    concluida_em = models.DateTimeField("concluída em", null=True, blank=True)

    class Meta:
        verbose_name = "tarefa"
        verbose_name_plural = "tarefas"
        ordering = ["status", "-criada_em"]

    def __str__(self):
        """Mostra o tipo, a suíte e a descrição da tarefa."""
        return f"{self.get_tipo_display()} · {self.suite.nome} · {self.descricao}"
