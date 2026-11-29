"""Testes das regras de lançamento financeiro (UC05)."""

from rest_framework.test import APIClient
from django.test import TestCase

from core.testing import criar_hospede, criar_suite, criar_usuario, dias
from financeiro.models import Lancamento
from hospedagem.models import Reserva


class LancamentoApiTests(TestCase):
    """Valida o cadastro de lançamentos pela API do financeiro."""

    def setUp(self):
        """Cria o cliente do financeiro e uma reserva para vincular receitas."""
        self.cliente = APIClient()
        self.cliente.force_login(
            criar_usuario("financeiro"), backend="django.contrib.auth.backends.ModelBackend"
        )
        self.suite = criar_suite()
        self.reserva = Reserva.objects.create(
            hospede=criar_hospede(),
            suite=self.suite,
            origem=Reserva.ORIGEM_AIRBNB,
            entrada=dias(0),
            saida=dias(2),
            pessoas=2,
            tarifa_diaria=self.suite.tarifa_base,
        )

    def test_valor_zero_e_recusado(self):
        """Valor igual a zero não é aceito (UC05, fluxo de exceção E1)."""
        resposta = self.cliente.post(
            "/api/financeiro/lancamentos/",
            {"tipo": "despesa", "descricao": "Teste", "valor": "0", "data": dias(0).isoformat()},
            format="json",
        )
        self.assertEqual(resposta.status_code, 400)
        self.assertIn("valor", resposta.json())

    def test_despesa_nao_pode_ser_ligada_a_reserva(self):
        """Só receitas podem ter reserva associada."""
        resposta = self.cliente.post(
            "/api/financeiro/lancamentos/",
            {
                "tipo": "despesa",
                "descricao": "Teste",
                "valor": "50",
                "data": dias(0).isoformat(),
                "reserva": self.reserva.pk,
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, 400)
        self.assertIn("reserva", resposta.json())

    def test_receita_de_reserva_herda_a_suite(self):
        """A receita ligada a uma reserva assume a suíte dela automaticamente."""
        resposta = self.cliente.post(
            "/api/financeiro/lancamentos/",
            {
                "tipo": "receita",
                "descricao": "Sinal",
                "valor": "140",
                "data": dias(0).isoformat(),
                "reserva": self.reserva.pk,
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, 201, resposta.content)
        lancamento = Lancamento.objects.get(pk=resposta.json()["id"])
        self.assertEqual(lancamento.suite, self.suite)


class OpcoesLancamentoTests(TestCase):
    """Valida o endpoint de opções que libera vínculos ao financeiro sem expor hóspedes."""

    def setUp(self):
        """Cria uma reserva com hóspede para verificar que o nome não vaza."""
        self.suite = criar_suite()
        Reserva.objects.create(
            hospede=criar_hospede("Nome Sigiloso"),
            suite=self.suite,
            origem=Reserva.ORIGEM_AIRBNB,
            entrada=dias(0),
            saida=dias(2),
            pessoas=2,
            tarifa_diaria=self.suite.tarifa_base,
        )

    def test_financeiro_recebe_codigos_sem_dados_do_hospede(self):
        """O financeiro vê reserva e suíte para vincular, mas não o nome do hóspede."""
        cliente = APIClient()
        cliente.force_login(
            criar_usuario("financeiro"), backend="django.contrib.auth.backends.ModelBackend"
        )
        resposta = cliente.get("/api/financeiro/opcoes/")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(len(resposta.json()["reservas"]), 1)
        self.assertEqual(len(resposta.json()["suites"]), 1)
        self.assertNotIn("Nome Sigiloso", resposta.content.decode())

    def test_recepcao_nao_acessa_opcoes_do_financeiro(self):
        """A recepção não tem área financeiro na matriz e recebe 403."""
        cliente = APIClient()
        cliente.force_login(
            criar_usuario("recepcao"), backend="django.contrib.auth.backends.ModelBackend"
        )
        self.assertEqual(cliente.get("/api/financeiro/opcoes/").status_code, 403)
