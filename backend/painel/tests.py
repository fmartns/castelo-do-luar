"""Testes dos indicadores do painel e do critério de resultado do M2 (R$ 500 - R$ 100 = R$ 400)."""

from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from core.testing import criar_hospede, criar_suite, criar_usuario, dias
from financeiro.models import Lancamento
from hospedagem.models import Reserva
from painel.indicadores import calcular_painel


class IndicadoresFinanceirosTests(TestCase):
    """Confere receitas, despesas e resultado de caixa a partir dos lançamentos."""

    def setUp(self):
        """Cria uma suíte, uma reserva e os lançamentos do exemplo da análise."""
        self.suite = criar_suite()
        self.reserva = Reserva.objects.create(
            hospede=criar_hospede(),
            suite=self.suite,
            origem=Reserva.ORIGEM_BOOKING,
            entrada=dias(-1),
            saida=dias(1),
            pessoas=2,
            tarifa_diaria=self.suite.tarifa_base,
        )
        self.gestor = criar_usuario("gestor")

    def test_resultado_de_caixa_do_exemplo_da_analise(self):
        """Receita de R$ 500 e despesa de R$ 100 geram resultado de R$ 400."""
        Lancamento.objects.create(
            tipo=Lancamento.TIPO_RECEITA,
            descricao="Hospedagem",
            valor=Decimal("500.00"),
            data=dias(0),
            reserva=self.reserva,
        )
        Lancamento.objects.create(
            tipo=Lancamento.TIPO_DESPESA,
            descricao="Lavanderia",
            valor=Decimal("100.00"),
            data=dias(0),
        )
        dados = calcular_painel(dias(-3), dias(3), self.gestor)
        self.assertEqual(dados["financeiro"]["receitas_recebidas"], Decimal("500.00"))
        self.assertEqual(dados["financeiro"]["despesas_pagas"], Decimal("100.00"))
        self.assertEqual(dados["financeiro"]["resultado_caixa"], Decimal("400.00"))

    def test_previstas_nao_entram_no_resultado(self):
        """Receitas previstas aparecem à parte e não alteram o resultado de caixa."""
        Lancamento.objects.create(
            tipo=Lancamento.TIPO_RECEITA,
            descricao="Saldo",
            valor=Decimal("300.00"),
            data=dias(1),
            situacao=Lancamento.SITUACAO_PREVISTO,
            reserva=self.reserva,
        )
        dados = calcular_painel(dias(-3), dias(3), self.gestor)
        self.assertEqual(dados["financeiro"]["receitas_previstas"], Decimal("300.00"))
        self.assertEqual(dados["financeiro"]["resultado_caixa"], Decimal("0.00"))

    def test_rentabilidade_por_suite(self):
        """O resultado por suíte soma receitas e despesas vinculadas a ela."""
        Lancamento.objects.create(
            tipo=Lancamento.TIPO_RECEITA,
            descricao="Hospedagem",
            valor=Decimal("500.00"),
            data=dias(0),
            reserva=self.reserva,
        )
        Lancamento.objects.create(
            tipo=Lancamento.TIPO_DESPESA,
            descricao="Reparo",
            valor=Decimal("120.00"),
            data=dias(0),
            suite=self.suite,
        )
        dados = calcular_painel(dias(-3), dias(3), self.gestor)
        linha = dados["financeiro"]["rentabilidade_por_suite"][0]
        self.assertEqual(linha["resultado"], Decimal("380.00"))


class OcupacaoTests(TestCase):
    """Confere a taxa de ocupação contada em noites dentro do período."""

    def test_taxa_de_ocupacao_conta_noites_do_periodo(self):
        """Uma suíte ocupada por 2 noites em um período de 4 dias com 1 suíte dá 50%."""
        suite = criar_suite()
        Reserva.objects.create(
            hospede=criar_hospede(),
            suite=suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=dias(0),
            saida=dias(2),
            pessoas=1,
            tarifa_diaria=suite.tarifa_base,
        )
        dados = calcular_painel(dias(0), dias(3), criar_usuario("gestor"))
        self.assertEqual(dados["operacao"]["noites_ocupadas"], 2)
        self.assertEqual(dados["operacao"]["taxa_ocupacao_periodo"], 50.0)

    def test_perfil_financeiro_nao_recebe_bloco_operacional(self):
        """O perfil financeiro vê só o bloco financeiro do painel."""
        dados = calcular_painel(dias(0), dias(3), criar_usuario("financeiro"))
        self.assertNotIn("operacao", dados)
        self.assertIn("financeiro", dados)


class PainelApiTests(TestCase):
    """Verifica o endpoint do painel com validação de período e canal."""

    def setUp(self):
        """Cria um cliente autenticado como gestor."""
        self.cliente = APIClient()
        self.cliente.force_login(
            criar_usuario("gestor"), backend="django.contrib.auth.backends.ModelBackend"
        )

    def test_periodo_invertido_e_recusado(self):
        """Data final anterior à inicial responde 400."""
        resposta = self.cliente.get(
            "/api/painel/", {"inicio": dias(5).isoformat(), "fim": dias(1).isoformat()}
        )
        self.assertEqual(resposta.status_code, 400)

    def test_canal_desconhecido_e_recusado(self):
        """Canal fora da lista de origens responde 400."""
        resposta = self.cliente.get("/api/painel/", {"canal": "instagram"})
        self.assertEqual(resposta.status_code, 400)
