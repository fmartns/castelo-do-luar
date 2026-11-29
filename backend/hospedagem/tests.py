"""Testes das regras de reserva, check-in e check-out (RN02, RN03 e UC02 e UC03)."""

from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from core.excecoes import ConflitoDeNegocio, ErroDeNegocio
from core.testing import criar_hospede, criar_suite, criar_usuario, dias
from hospedagem import servicos
from hospedagem.models import Reserva, Suite
from operacao.models import Tarefa


class ReservaServicoTests(TestCase):
    """Cobre a criação, a alteração e o cancelamento de reservas no serviço."""

    def setUp(self):
        """Cria uma suíte de dois lugares e um hóspede."""
        self.suite = criar_suite(capacidade=2)
        self.hospede = criar_hospede()

    def _dados(self, entrada, saida, pessoas=2, suite=None):
        """Monta o dicionário de dados de uma reserva para o serviço."""
        return {
            "hospede": self.hospede,
            "suite": suite or self.suite,
            "origem": Reserva.ORIGEM_DIRETO,
            "entrada": entrada,
            "saida": saida,
            "pessoas": pessoas,
        }

    def test_reserva_sobreposta_e_recusada(self):
        """Duas reservas confirmadas no mesmo período não podem coexistir (RN02)."""
        servicos.criar_reserva(self._dados(dias(3), dias(5)))
        with self.assertRaises(ConflitoDeNegocio) as contexto:
            servicos.criar_reserva(self._dados(dias(4), dias(6)))
        self.assertIn("já reserva a suíte", str(contexto.exception.detail))

    def test_checkout_do_dia_nao_conflita_com_checkin_do_dia(self):
        """A saída de um hóspede e a entrada de outro no mesmo dia são permitidas."""
        servicos.criar_reserva(self._dados(dias(3), dias(5)))
        servicos.criar_reserva(self._dados(dias(5), dias(7)))
        self.assertEqual(Reserva.objects.count(), 2)

    def test_capacidade_excedida_e_recusada(self):
        """Mais pessoas do que a suíte comporta gera erro de negócio."""
        with self.assertRaises(ErroDeNegocio):
            servicos.criar_reserva(self._dados(dias(3), dias(5), pessoas=3))

    def test_saida_antes_da_entrada_e_recusada(self):
        """Período invertido é recusado antes de qualquer gravação."""
        with self.assertRaises(ErroDeNegocio):
            servicos.criar_reserva(self._dados(dias(5), dias(3)))

    def test_tarifa_padrao_vem_da_suite(self):
        """Sem tarifa informada, a reserva usa a tarifa base da suíte."""
        reserva = servicos.criar_reserva(self._dados(dias(3), dias(5)))
        self.assertEqual(reserva.tarifa_diaria, self.suite.tarifa_base)

    def test_cancelamento_so_para_confirmada(self):
        """Reserva confirmada pode ser cancelada e liberar o calendário."""
        reserva = servicos.criar_reserva(self._dados(dias(3), dias(5)))
        servicos.cancelar_reserva(reserva)
        reserva.refresh_from_db()
        self.assertEqual(reserva.status, Reserva.STATUS_CANCELADA)
        servicos.criar_reserva(self._dados(dias(3), dias(5)))

    def test_disponibilidade_informa_conflito(self):
        """A consulta de disponibilidade aponta a reserva que causa o conflito."""
        servicos.criar_reserva(self._dados(dias(3), dias(5)))
        resposta = servicos.verificar_disponibilidade(self.suite, dias(4), dias(6), pessoas=1)
        self.assertFalse(resposta["disponivel"])
        self.assertEqual(resposta["conflito"]["hospede"], self.hospede.nome)


class CheckInCheckOutTests(TestCase):
    """Cobre o bloqueio de check-in por limpeza e a abertura da limpeza no check-out."""

    def setUp(self):
        """Cria uma suíte e uma reserva confirmada que começa hoje."""
        self.suite = criar_suite()
        self.reserva = Reserva.objects.create(
            hospede=criar_hospede(),
            suite=self.suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=dias(0),
            saida=dias(2),
            pessoas=2,
            tarifa_diaria=self.suite.tarifa_base,
        )

    def test_checkin_bloqueado_com_limpeza_pendente(self):
        """Limpeza pendente impede o check-in, como no UC03 (fluxo E1)."""
        self.suite.limpeza = Suite.LIMPEZA_PENDENTE
        self.suite.save()
        with self.assertRaises(ErroDeNegocio) as contexto:
            servicos.fazer_check_in(self.reserva)
        self.assertIn("limpeza pendente", str(contexto.exception.detail))
        self.reserva.refresh_from_db()
        self.assertEqual(self.reserva.status, Reserva.STATUS_CONFIRMADA)

    def test_checkin_bloqueado_por_manutencao(self):
        """Manutenção em andamento impede o check-in."""
        self.suite.manutencao = Suite.MANUTENCAO_ANDAMENTO
        self.suite.save()
        with self.assertRaises(ErroDeNegocio):
            servicos.fazer_check_in(self.reserva)

    def test_checkin_permitido_com_suite_pronta(self):
        """Com limpeza concluída e sem bloqueios, o check-in muda o status e registra a hora."""
        servicos.fazer_check_in(self.reserva)
        self.reserva.refresh_from_db()
        self.assertEqual(self.reserva.status, Reserva.STATUS_EM_HOSPEDAGEM)
        self.assertIsNotNone(self.reserva.checkin_em)

    def test_checkin_antes_da_entrada_e_recusado(self):
        """Não é possível fazer check-in antes da data de entrada."""
        self.reserva.entrada = dias(1)
        self.reserva.saida = dias(3)
        self.reserva.save()
        with self.assertRaises(ErroDeNegocio):
            servicos.fazer_check_in(self.reserva)

    def test_checkout_abre_limpeza_e_suite_fica_pendente(self):
        """O check-out finaliza a estadia, marca a suíte como pendente e cria a tarefa."""
        servicos.fazer_check_in(self.reserva)
        servicos.fazer_check_out(self.reserva)
        self.reserva.refresh_from_db()
        self.suite.refresh_from_db()
        self.assertEqual(self.reserva.status, Reserva.STATUS_FINALIZADA)
        self.assertEqual(self.suite.limpeza, Suite.LIMPEZA_PENDENTE)
        self.assertTrue(
            Tarefa.objects.filter(suite=self.suite, tipo=Tarefa.TIPO_LIMPEZA).exists()
        )

    def test_checkout_so_para_estadia_em_andamento(self):
        """Check-out de reserva ainda não iniciada é recusado."""
        with self.assertRaises(ErroDeNegocio):
            servicos.fazer_check_out(self.reserva)


class PermissoesDeHospedagemTests(TestCase):
    """Verifica a matriz de permissões nas rotas de hospedagem e painel."""

    def setUp(self):
        """Cria clientes para recepção, operação e financeiro."""
        self.suite = criar_suite()
        self.recepcao = self._cliente("recepcao")
        self.operacao = self._cliente("operacao")
        self.financeiro = self._cliente("financeiro")

    def _cliente(self, perfil):
        """Cria um cliente autenticado do perfil informado."""
        cliente = APIClient()
        usuario = criar_usuario(perfil)
        cliente.force_login(usuario, backend="django.contrib.auth.backends.ModelBackend")
        return cliente

    def test_recepcao_cria_reserva_pela_api(self):
        """A recepção cria reservas e recebe o código e o total calculado."""
        hospede = criar_hospede("Bruno Souza")
        resposta = self.recepcao.post(
            "/api/reservas/",
            {
                "hospede": hospede.pk,
                "suite": self.suite.pk,
                "origem": "booking",
                "entrada": dias(10).isoformat(),
                "saida": dias(12).isoformat(),
                "pessoas": 2,
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, 201, resposta.content)
        self.assertEqual(resposta.json()["total"], "560.00")

    def test_conflito_pela_api_retorna_409(self):
        """Reserva conflitante responde 409 com a mensagem para a recepção."""
        hospede = criar_hospede()
        payload = {
            "hospede": hospede.pk,
            "suite": self.suite.pk,
            "origem": "direto",
            "entrada": dias(10).isoformat(),
            "saida": dias(12).isoformat(),
            "pessoas": 2,
        }
        self.assertEqual(self.recepcao.post("/api/reservas/", payload, format="json").status_code, 201)
        resposta = self.recepcao.post("/api/reservas/", payload, format="json")
        self.assertEqual(resposta.status_code, 409)
        self.assertIn("já reserva", resposta.json()["detail"])

    def test_operacao_nao_acessa_reservas(self):
        """Operação recebe 403 nas reservas, que não fazem parte da sua área."""
        self.assertEqual(self.operacao.get("/api/reservas/").status_code, 403)

    def test_financeiro_nao_acessa_calendario(self):
        """Financeiro recebe 403 no calendário."""
        self.assertEqual(self.financeiro.get("/api/calendario/").status_code, 403)

    def test_operacao_so_altera_estados_da_suite(self):
        """Operação muda limpeza pelo endpoint de estado, mas não edita o cadastro."""
        self.assertEqual(
            self.operacao.patch(f"/api/suites/{self.suite.pk}/", {"nome": "X"}, format="json").status_code,
            403,
        )
        resposta = self.operacao.post(
            f"/api/suites/{self.suite.pk}/estado/", {"limpeza": "pendente"}, format="json"
        )
        self.assertEqual(resposta.status_code, 200)

    def test_checkin_pela_api_respeita_regra_de_limpeza(self):
        """A rota de entrada devolve 400 com a mensagem quando a limpeza está pendente."""
        reserva = Reserva.objects.create(
            hospede=criar_hospede(),
            suite=self.suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=timezone.localdate(),
            saida=timezone.localdate() + timedelta(days=2),
            pessoas=1,
            tarifa_diaria=self.suite.tarifa_base,
        )
        self.suite.limpeza = Suite.LIMPEZA_PENDENTE
        self.suite.save()
        resposta = self.recepcao.post(f"/api/checkin/{reserva.pk}/entrada/")
        self.assertEqual(resposta.status_code, 400)
        self.assertIn("limpeza pendente", resposta.json()["detail"])
