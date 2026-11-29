"""Modelos de suítes, hóspedes e reservas.

Ocupação, limpeza e manutenção são estados independentes da suíte. A ocupação
é derivada das reservas em hospedagem, enquanto limpeza e manutenção são
gravadas na própria suíte para que o check-in possa checá-las rapidamente.
"""

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


class Suite(models.Model):
    """Unidade de hospedagem da pousada, com capacidade, tarifa base e estados operacionais."""

    LIMPEZA_LIMPA = "limpa"
    LIMPEZA_PENDENTE = "pendente"
    LIMPEZA_CHOICES = [
        (LIMPEZA_LIMPA, "Limpa"),
        (LIMPEZA_PENDENTE, "Pendente"),
    ]

    MANUTENCAO_OK = "sem_manutencao"
    MANUTENCAO_ANDAMENTO = "em_andamento"
    MANUTENCAO_CHOICES = [
        (MANUTENCAO_OK, "Sem manutenção"),
        (MANUTENCAO_ANDAMENTO, "Em andamento"),
    ]

    codigo = models.CharField("número", max_length=10, unique=True)
    nome = models.CharField("nome da suíte", max_length=60, unique=True)
    capacidade = models.PositiveSmallIntegerField(
        "capacidade (pessoas)", validators=[MinValueValidator(1)]
    )
    tarifa_base = models.DecimalField(
        "tarifa base por noite", max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    descricao = models.TextField("descrição", blank=True)
    limpeza = models.CharField(
        "limpeza", max_length=10, choices=LIMPEZA_CHOICES, default=LIMPEZA_LIMPA
    )
    manutencao = models.CharField(
        "manutenção", max_length=20, choices=MANUTENCAO_CHOICES, default=MANUTENCAO_OK
    )
    criada_em = models.DateTimeField(auto_now_add=True)
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "suíte"
        verbose_name_plural = "suítes"
        ordering = ["codigo"]

    def __str__(self):
        """Mostra número e nome, como aparecem nas telas da pousada."""
        return f"{self.codigo} · {self.nome}"


class Hospede(models.Model):
    """Pessoa que se hospeda ou demonstrou interesse em se hospedar na pousada."""

    nome = models.CharField("nome completo", max_length=120)
    documento = models.CharField("CPF ou documento", max_length=20, blank=True)
    telefone = models.CharField("telefone", max_length=20, blank=True)
    email = models.EmailField("e-mail", blank=True)
    observacoes = models.TextField("observações", blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "hóspede"
        verbose_name_plural = "hóspedes"
        ordering = ["nome"]

    def __str__(self):
        """Mostra o nome do hóspede."""
        return self.nome

    @property
    def codigo(self):
        """Código curto exibido nas listas, no formato H001."""
        return f"H{self.pk:03d}"


class Reserva(models.Model):
    """Período de hospedagem de um hóspede em uma suíte, com origem e status.

    Os intervalos seguem a regra da diária: a data de entrada conta como noite e
    a data de saída não gera diária. Por isso duas reservas podem encostar no
    mesmo dia (uma sai e outra entra) sem conflito.
    """

    ORIGEM_WHATSAPP = "whatsapp"
    ORIGEM_BOOKING = "booking"
    ORIGEM_AIRBNB = "airbnb"
    ORIGEM_DIRETO = "direto"
    ORIGEM_CHOICES = [
        (ORIGEM_WHATSAPP, "WhatsApp"),
        (ORIGEM_BOOKING, "Booking"),
        (ORIGEM_AIRBNB, "Airbnb"),
        (ORIGEM_DIRETO, "Direto"),
    ]

    STATUS_CONFIRMADA = "confirmada"
    STATUS_EM_HOSPEDAGEM = "em_hospedagem"
    STATUS_FINALIZADA = "finalizada"
    STATUS_CANCELADA = "cancelada"
    STATUS_CHOICES = [
        (STATUS_CONFIRMADA, "Confirmada"),
        (STATUS_EM_HOSPEDAGEM, "Em hospedagem"),
        (STATUS_FINALIZADA, "Finalizada"),
        (STATUS_CANCELADA, "Cancelada"),
    ]

    # Reservas que ainda bloqueiam o calendário e impedem overbooking.
    STATUS_ATIVOS = (STATUS_CONFIRMADA, STATUS_EM_HOSPEDAGEM)
    # Reservas que contam como ocupação nos indicadores do período.
    STATUS_OCUPACAO = (STATUS_CONFIRMADA, STATUS_EM_HOSPEDAGEM, STATUS_FINALIZADA)

    hospede = models.ForeignKey(
        Hospede, on_delete=models.PROTECT, related_name="reservas", verbose_name="hóspede"
    )
    suite = models.ForeignKey(
        Suite, on_delete=models.PROTECT, related_name="reservas", verbose_name="suíte"
    )
    origem = models.CharField(
        "origem", max_length=20, choices=ORIGEM_CHOICES, default=ORIGEM_DIRETO
    )
    entrada = models.DateField("entrada")
    saida = models.DateField("saída")
    pessoas = models.PositiveSmallIntegerField("pessoas", validators=[MinValueValidator(1)])
    tarifa_diaria = models.DecimalField(
        "tarifa por noite", max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    status = models.CharField(
        "status", max_length=20, choices=STATUS_CHOICES, default=STATUS_CONFIRMADA
    )
    observacoes = models.TextField("observações", blank=True)
    checkin_em = models.DateTimeField("check-in realizado em", null=True, blank=True)
    checkout_em = models.DateTimeField("check-out realizado em", null=True, blank=True)
    cancelada_em = models.DateTimeField("cancelada em", null=True, blank=True)
    criada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reservas_criadas",
        verbose_name="criada por",
    )
    criada_em = models.DateTimeField(auto_now_add=True)
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "reserva"
        verbose_name_plural = "reservas"
        ordering = ["entrada", "suite__codigo"]
        indexes = [models.Index(fields=["suite", "entrada", "saida"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(saida__gt=models.F("entrada")),
                name="reserva_saida_apos_entrada",
            ),
        ]

    def __str__(self):
        """Mostra código, hóspede e período da reserva."""
        return f"{self.codigo} · {self.hospede} · {self.entrada:%d/%m/%Y} a {self.saida:%d/%m/%Y}"

    @property
    def codigo(self):
        """Código curto exibido nas listas, no formato R001."""
        return f"R{self.pk:03d}"

    @property
    def noites(self):
        """Quantidade de diárias do período, sem contar o dia de saída."""
        return (self.saida - self.entrada).days

    @property
    def total(self):
        """Valor total da hospedagem: noites multiplicadas pela tarifa da reserva."""
        return self.tarifa_diaria * self.noites
