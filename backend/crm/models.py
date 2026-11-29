"""Lead: uma pessoa interessada em se hospedar que ainda não virou reserva.

O lead guarda a origem e o interesse (suíte e datas) para que a recepção saiba
quando retomar a conversa. Não cria reserva automaticamente, porque a
disponibilidade só é confirmada no calendário.
"""

from django.db import models

from hospedagem.models import Reserva, Suite


class Lead(models.Model):
    """Interessado em hospedagem acompanhado pela recepção até virar reserva ou ser descartado."""

    SITUACAO_NOVO = "novo"
    SITUACAO_EM_CONTATO = "em_contato"
    SITUACAO_AGUARDA_RETORNO = "aguarda_retorno"
    SITUACAO_CONVERTIDO = "convertido"
    SITUACAO_PERDIDO = "perdido"
    SITUACAO_CHOICES = [
        (SITUACAO_NOVO, "Novo"),
        (SITUACAO_EM_CONTATO, "Em contato"),
        (SITUACAO_AGUARDA_RETORNO, "Aguarda retorno"),
        (SITUACAO_CONVERTIDO, "Convertido em reserva"),
        (SITUACAO_PERDIDO, "Perdido"),
    ]

    nome = models.CharField("nome", max_length=120)
    contato = models.CharField("telefone ou e-mail", max_length=120)
    origem = models.CharField(
        "origem", max_length=20, choices=Reserva.ORIGEM_CHOICES, default=Reserva.ORIGEM_DIRETO
    )
    situacao = models.CharField(
        "situação", max_length=20, choices=SITUACAO_CHOICES, default=SITUACAO_NOVO
    )
    suite_interesse = models.ForeignKey(
        Suite,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="leads",
        verbose_name="suíte de interesse",
    )
    pessoas = models.PositiveSmallIntegerField("pessoas", null=True, blank=True)
    entrada_prevista = models.DateField("entrada prevista", null=True, blank=True)
    saida_prevista = models.DateField("saída prevista", null=True, blank=True)
    proximo_contato = models.DateTimeField("próximo contato", null=True, blank=True)
    observacoes = models.TextField("observações", blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "lead"
        verbose_name_plural = "leads"
        ordering = ["proximo_contato", "nome"]

    def __str__(self):
        """Mostra o nome e o contato do lead."""
        return f"{self.nome} ({self.contato})"

    @property
    def codigo(self):
        """Código curto exibido nas listas, no formato L001."""
        return f"L{self.pk:03d}"
