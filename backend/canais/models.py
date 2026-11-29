"""Registro das sincronizações com canais externos.

A integração real com Booking e Airbnb depende de credenciais e documentação
dos parceiros, que o projeto ainda não possui. Por isso cada sincronização
registrada aqui é marcada como simulada, sem importar reservas de verdade.
"""

from django.conf import settings
from django.db import models

from hospedagem.models import Reserva


class SincronizacaoCanal(models.Model):
    """Histórico de sincronizações solicitadas pelo gestor para um canal de venda."""

    CANAL_CHOICES = [
        (Reserva.ORIGEM_BOOKING, "Booking"),
        (Reserva.ORIGEM_AIRBNB, "Airbnb"),
    ]

    canal = models.CharField("canal", max_length=20, choices=CANAL_CHOICES)
    mensagem = models.CharField("resultado", max_length=255)
    simulada = models.BooleanField("simulada", default=True)
    solicitada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sincronizacoes",
        verbose_name="solicitada por",
    )
    criada_em = models.DateTimeField("solicitada em", auto_now_add=True)

    class Meta:
        verbose_name = "sincronização de canal"
        verbose_name_plural = "sincronizações de canal"
        ordering = ["-criada_em"]

    def __str__(self):
        """Mostra o canal e a data da sincronização."""
        return f"{self.get_canal_display()} em {self.criada_em:%d/%m/%Y %H:%M}"
