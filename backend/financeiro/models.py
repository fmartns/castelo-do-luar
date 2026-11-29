"""Lançamento financeiro: receita ou despesa, realizado ou previsto.

Lançamentos realizados entram no resultado de caixa. Os previstos são saldos a
receber e aparecem separados, sem somar no resultado, como no painel do Figma.
"""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from hospedagem.models import Reserva


class Lancamento(models.Model):
    """Receita ou despesa registrada pelo financeiro, opcionalmente ligada a reserva ou suíte."""

    TIPO_RECEITA = "receita"
    TIPO_DESPESA = "despesa"
    TIPO_CHOICES = [
        (TIPO_RECEITA, "Receita"),
        (TIPO_DESPESA, "Despesa"),
    ]

    SITUACAO_REALIZADO = "realizado"
    SITUACAO_PREVISTO = "previsto"
    SITUACAO_CHOICES = [
        (SITUACAO_REALIZADO, "Realizado"),
        (SITUACAO_PREVISTO, "Previsto"),
    ]

    tipo = models.CharField("tipo", max_length=10, choices=TIPO_CHOICES)
    descricao = models.CharField("descrição", max_length=160)
    valor = models.DecimalField(
        "valor", max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    data = models.DateField("data")
    situacao = models.CharField(
        "situação", max_length=10, choices=SITUACAO_CHOICES, default=SITUACAO_REALIZADO
    )
    reserva = models.ForeignKey(
        Reserva,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="lancamentos",
        verbose_name="reserva",
    )
    suite = models.ForeignKey(
        "hospedagem.Suite",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="lancamentos",
        verbose_name="suíte",
    )
    criado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lancamentos_criados",
        verbose_name="criado por",
    )
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "lançamento"
        verbose_name_plural = "lançamentos"
        ordering = ["-data", "-criado_em"]

    def __str__(self):
        """Mostra tipo, descrição e valor do lançamento."""
        return f"{self.get_tipo_display()} · {self.descricao} · {self.valor}"

    def save(self, *args, **kwargs):
        """Herda a suíte da reserva quando o lançamento não informa uma.

        Garante que a rentabilidade por suíte enxergue a receita, mesmo quando o
        lançamento é criado fora da API.
        """
        if self.reserva_id and self.suite_id is None:
            self.suite_id = self.reserva.suite_id
        super().save(*args, **kwargs)

    @property
    def codigo(self):
        """Código curto exibido na listagem, no formato F001."""
        return f"F{self.pk:03d}"
