"""Popula o banco com usuários, suítes e movimentos fictícios para demonstração.

Os dados seguem as telas do Figma (suítes Aurora, Luar, Jardim e Mirante, completadas até as oito da pousada) e são
todos fictícios, como exige o plano do projeto. O comando é idempotente: pode
rodar mais de uma vez sem duplicar usuários nem movimentos.
"""

from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import Usuario
from crm.models import Lead
from financeiro.models import Lancamento
from hospedagem.models import Hospede, Reserva, Suite
from operacao.models import Tarefa

SENHA_DEMO = "CasteloDemo2026!"
SEGREDO_2FA_DEMO = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"

USUARIOS_DEMO = [
    ("helena@castelodoluar.com.br", "Helena Duarte", "gestor"),
    ("marina@castelodoluar.com.br", "Marina Alves", "recepcao"),
    ("joana@castelodoluar.com.br", "Joana Lima", "operacao"),
    ("pedro@castelodoluar.com.br", "Pedro Costa", "financeiro"),
]


class Command(BaseCommand):
    """Comando `popular_demo`, executado após as migrações em ambientes novos."""

    help = "Cria usuários de demonstração e dados fictícios da pousada Castelo do Luar."

    def handle(self, *args, **options):
        """Cria os dados de demonstração se ainda não existirem."""
        with transaction.atomic():
            self._criar_usuarios()
            if Suite.objects.exists():
                self.stdout.write("Suítes já cadastradas. Dados de movimento mantidos.")
                return
            suites = self._criar_suites()
            hospedes = self._criar_hospedes()
            reservas = self._criar_reservas(suites, hospedes)
            self._criar_tarefas(suites, reservas)
            self._criar_financeiro(reservas, suites)
            self._criar_leads(suites)
        self.stdout.write(self.style.SUCCESS("Dados de demonstração criados com sucesso."))

    def _criar_usuarios(self):
        """Cria os quatro perfis de demonstração com o segundo fator já confirmado."""
        for email, nome, perfil in USUARIOS_DEMO:
            usuario, criado = Usuario.objects.get_or_create(
                email=email,
                defaults={"username": email, "nome": nome, "perfil": perfil},
            )
            usuario.nome = nome
            usuario.perfil = perfil
            usuario.totp_secret = SEGREDO_2FA_DEMO
            usuario.totp_ativo = True
            usuario.is_active = True
            usuario.set_password(SENHA_DEMO)
            usuario.save()
            if criado:
                self.stdout.write(f"Usuário criado: {email} ({perfil})")

    def _criar_suites(self):
        """Cadastra as oito suítes da pousada, sendo as quatro primeiras as do protótipo."""
        dados = [
            ("01", "Aurora", 2, "280.00", "Cama de casal, varanda e vista para o jardim."),
            ("02", "Luar", 3, "340.00", "Cama de casal e uma de solteiro, no piso térreo."),
            ("03", "Jardim", 2, "260.00", "Cama de casal e janela voltada para o pátio."),
            ("04", "Mirante", 4, "420.00", "Cama de casal e duas de solteiro, vista para a serra."),
            ("05", "Alvorada", 2, "290.00", "Cama de casal e janela voltada para o nascente."),
            ("06", "Palmeira", 3, "330.00", "Cama de casal e uma de solteiro, com varanda para o jardim."),
            ("07", "Brisa", 2, "270.00", "Cama de casal e ventilação cruzada, perto da área de convivência."),
            ("08", "Castelo", 4, "460.00", "Suíte ampla com cama de casal, duas de solteiro e vista para o mar."),
        ]
        suites = {}
        for codigo, nome, capacidade, tarifa, descricao in dados:
            suite, _ = Suite.objects.get_or_create(
                codigo=codigo,
                defaults={
                    "nome": nome,
                    "capacidade": capacidade,
                    "tarifa_base": Decimal(tarifa),
                    "descricao": descricao,
                },
            )
            suites[nome] = suite
        return suites

    def _criar_hospedes(self):
        """Cadastra hóspedes fictícios usados nas reservas de demonstração."""
        nomes = [
            "Ana Ribeiro",
            "Bruno Souza",
            "Clara Nunes",
            "Diego Martins",
            "Fernanda Lopes",
            "Paula Dias",
        ]
        return {
            nome: Hospede.objects.get_or_create(
                nome=nome,
                defaults={"telefone": "(47) 90000-0000", "email": ""},
            )[0]
            for nome in nomes
        }

    def _criar_reservas(self, suites, hospedes):
        """Cria reservas em torno de hoje, cobrindo estadia, saída, chegada e futuras."""
        hoje = timezone.localdate()
        agora = timezone.now()
        roteiro = [
            # nome, suíte, entrada, saída, status, origem, pessoas
            ("Ana Ribeiro", "Aurora", -2, 1, Reserva.STATUS_EM_HOSPEDAGEM, Reserva.ORIGEM_DIRETO, 2),
            ("Bruno Souza", "Luar", -1, 0, Reserva.STATUS_EM_HOSPEDAGEM, Reserva.ORIGEM_BOOKING, 3),
            ("Clara Nunes", "Jardim", -3, 0, Reserva.STATUS_FINALIZADA, Reserva.ORIGEM_WHATSAPP, 2),
            ("Diego Martins", "Jardim", 0, 2, Reserva.STATUS_CONFIRMADA, Reserva.ORIGEM_AIRBNB, 2),
            ("Fernanda Lopes", "Mirante", 5, 8, Reserva.STATUS_CONFIRMADA, Reserva.ORIGEM_DIRETO, 4),
            ("Paula Dias", "Luar", 3, 5, Reserva.STATUS_CONFIRMADA, Reserva.ORIGEM_WHATSAPP, 3),
        ]
        reservas = {}
        for nome, suite_nome, dias_entrada, dias_saida, status, origem, pessoas in roteiro:
            suite = suites[suite_nome]
            reserva = Reserva.objects.create(
                hospede=hospedes[nome],
                suite=suite,
                origem=origem,
                entrada=hoje + timedelta(days=dias_entrada),
                saida=hoje + timedelta(days=dias_saida),
                pessoas=pessoas,
                tarifa_diaria=suite.tarifa_base,
                status=status,
                checkin_em=agora if status != Reserva.STATUS_CONFIRMADA else None,
                checkout_em=agora if status == Reserva.STATUS_FINALIZADA else None,
            )
            reservas[nome] = reserva
        suites["Jardim"].limpeza = Suite.LIMPEZA_PENDENTE
        suites["Jardim"].save(update_fields=["limpeza"])
        suites["Mirante"].manutencao = Suite.MANUTENCAO_ANDAMENTO
        suites["Mirante"].save(update_fields=["manutencao"])
        return reservas

    def _criar_tarefas(self, suites, reservas):
        """Abre a limpeza pós-saída de Jardim e a manutenção em andamento de Mirante."""
        joana = Usuario.objects.get(email="joana@castelodoluar.com.br")
        Tarefa.objects.create(
            tipo=Tarefa.TIPO_LIMPEZA,
            suite=suites["Jardim"],
            descricao=f"Limpeza após saída {reservas['Clara Nunes'].codigo}",
            status=Tarefa.STATUS_PENDENTE,
        )
        Tarefa.objects.create(
            tipo=Tarefa.TIPO_MANUTENCAO,
            suite=suites["Mirante"],
            descricao="Reparo hidráulico: vedação substituída, aguarda teste de pressão",
            status=Tarefa.STATUS_EM_ANDAMENTO,
            responsavel=joana,
            iniciada_em=timezone.now(),
        )

    def _criar_financeiro(self, reservas, suites):
        """Lança receitas e despesas realizadas e previstas, com a mesma base do painel."""
        hoje = timezone.localdate()
        movimentos = [
            (
                Lancamento.TIPO_RECEITA,
                "Sinal de hospedagem",
                Decimal("420.00"),
                hoje - timedelta(days=2),
                Lancamento.SITUACAO_REALIZADO,
                reservas["Ana Ribeiro"],
            ),
            (
                Lancamento.TIPO_RECEITA,
                "Hospedagem integral",
                Decimal("1020.00"),
                hoje - timedelta(days=1),
                Lancamento.SITUACAO_REALIZADO,
                reservas["Bruno Souza"],
            ),
            (
                Lancamento.TIPO_RECEITA,
                "Hospedagem integral",
                Decimal("520.00"),
                hoje - timedelta(days=3),
                Lancamento.SITUACAO_REALIZADO,
                reservas["Clara Nunes"],
            ),
            (
                Lancamento.TIPO_DESPESA,
                "Serviço de lavanderia",
                Decimal("350.00"),
                hoje - timedelta(days=2),
                Lancamento.SITUACAO_REALIZADO,
                None,
            ),
            (
                Lancamento.TIPO_DESPESA,
                "Material hidráulico",
                Decimal("300.00"),
                hoje - timedelta(days=1),
                Lancamento.SITUACAO_REALIZADO,
                None,
            ),
            (
                Lancamento.TIPO_RECEITA,
                "Saldo de hospedagem",
                Decimal("420.00"),
                hoje + timedelta(days=1),
                Lancamento.SITUACAO_PREVISTO,
                reservas["Ana Ribeiro"],
            ),
            (
                Lancamento.TIPO_RECEITA,
                "Saldo de hospedagem",
                Decimal("260.00"),
                hoje + timedelta(days=2),
                Lancamento.SITUACAO_PREVISTO,
                reservas["Diego Martins"],
            ),
        ]
        for tipo, descricao, valor, data, situacao, reserva in movimentos:
            suite = reserva.suite if reserva else (
                suites["Mirante"] if descricao == "Material hidráulico" else None
            )
            Lancamento.objects.create(
                tipo=tipo,
                descricao=descricao,
                valor=valor,
                data=data,
                situacao=situacao,
                reserva=reserva,
                suite=suite,
            )

    def _criar_leads(self, suites):
        """Cadastra interessados em diferentes estágios do acompanhamento."""
        agora = timezone.now()
        Lead.objects.create(
            nome="Fernanda Lopes",
            contato="(31) 98876-4400",
            origem=Reserva.ORIGEM_DIRETO,
            situacao=Lead.SITUACAO_EM_CONTATO,
            suite_interesse=suites["Jardim"],
            pessoas=2,
            entrada_prevista=timezone.localdate() + timedelta(days=5),
            saida_prevista=timezone.localdate() + timedelta(days=7),
            proximo_contato=agora + timedelta(hours=1),
        )
        Lead.objects.create(
            nome="Lucas Melo",
            contato="(11) 99210-7711",
            origem=Reserva.ORIGEM_WHATSAPP,
            situacao=Lead.SITUACAO_AGUARDA_RETORNO,
            suite_interesse=suites["Mirante"],
            pessoas=4,
            entrada_prevista=timezone.localdate() + timedelta(days=6),
            saida_prevista=timezone.localdate() + timedelta(days=9),
            proximo_contato=agora + timedelta(days=1),
            observacoes="Mirante está em manutenção. Não prometer disponibilidade antes da liberação.",
        )
        Lead.objects.create(
            nome="Paula Dias",
            contato="(21) 99771-2200",
            origem=Reserva.ORIGEM_BOOKING,
            situacao=Lead.SITUACAO_NOVO,
            suite_interesse=suites["Luar"],
            pessoas=3,
            entrada_prevista=timezone.localdate() + timedelta(days=3),
            saida_prevista=timezone.localdate() + timedelta(days=5),
            proximo_contato=agora + timedelta(days=2),
        )
