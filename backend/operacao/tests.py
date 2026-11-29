"""Testes do ciclo das tarefas de limpeza e manutenção (UC04)."""

from django.test import TestCase
from rest_framework.test import APIClient

from core.excecoes import ErroDeNegocio
from core.testing import criar_hospede, criar_suite, criar_usuario, dias
from hospedagem.models import Reserva, Suite
from operacao import servicos
from operacao.models import Tarefa


class CicloDaTarefaTests(TestCase):
    """Cobre iniciar, concluir e os efeitos de cada tarefa sobre a suíte."""

    def setUp(self):
        """Cria uma suíte, uma operadora e uma limpeza pendente."""
        self.suite = criar_suite()
        self.operadora = criar_usuario("operacao")
        self.suite.limpeza = Suite.LIMPEZA_PENDENTE
        self.suite.save()
        self.limpeza = Tarefa.objects.create(
            tipo=Tarefa.TIPO_LIMPEZA,
            suite=self.suite,
            descricao="Limpeza após saída R001",
        )

    def test_concluir_sem_iniciar_e_recusado(self):
        """A tarefa precisa estar em andamento antes de ser concluída."""
        with self.assertRaises(ErroDeNegocio):
            servicos.concluir_tarefa(self.limpeza, self.operadora)

    def test_limpeza_concluida_libera_suite(self):
        """Concluir a limpeza marca a suíte como limpa e registra o responsável."""
        servicos.iniciar_tarefa(self.limpeza, self.operadora)
        servicos.concluir_tarefa(self.limpeza, self.operadora)
        self.suite.refresh_from_db()
        self.limpeza.refresh_from_db()
        self.assertEqual(self.suite.limpeza, Suite.LIMPEZA_LIMPA)
        self.assertEqual(self.limpeza.status, Tarefa.STATUS_CONCLUIDA)
        self.assertEqual(self.limpeza.responsavel, self.operadora)

    def test_limpeza_nao_libera_suite_ocupada(self):
        """Limpeza não pode ser liberada enquanto há uma estadia em andamento (UC04, E1)."""
        Reserva.objects.create(
            hospede=criar_hospede(),
            suite=self.suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=dias(-1),
            saida=dias(2),
            pessoas=1,
            tarifa_diaria=self.suite.tarifa_base,
            status=Reserva.STATUS_EM_HOSPEDAGEM,
        )
        servicos.iniciar_tarefa(self.limpeza, self.operadora)
        with self.assertRaises(ErroDeNegocio):
            servicos.concluir_tarefa(self.limpeza, self.operadora)

    def test_manutencao_so_libera_quando_todas_as_tarefas_fecham(self):
        """Duas manutenções abertas mantêm a suíte bloqueada até a última ser concluída."""
        primeira = servicos.criar_tarefa(
            {"tipo": Tarefa.TIPO_MANUTENCAO, "suite": self.suite, "descricao": "Torneira"}
        )
        segunda = servicos.criar_tarefa(
            {"tipo": Tarefa.TIPO_MANUTENCAO, "suite": self.suite, "descricao": "Vedação"}
        )
        self.suite.refresh_from_db()
        self.assertEqual(self.suite.manutencao, Suite.MANUTENCAO_ANDAMENTO)

        servicos.iniciar_tarefa(primeira, self.operadora)
        servicos.concluir_tarefa(primeira, self.operadora)
        self.suite.refresh_from_db()
        self.assertEqual(self.suite.manutencao, Suite.MANUTENCAO_ANDAMENTO)

        servicos.iniciar_tarefa(segunda, self.operadora)
        servicos.concluir_tarefa(segunda, self.operadora)
        self.suite.refresh_from_db()
        self.assertEqual(self.suite.manutencao, Suite.MANUTENCAO_OK)


class PermissoesDeTarefasTests(TestCase):
    """Garante que a operação inicia e conclui, mas não cria tarefas."""

    def setUp(self):
        """Cria cliente da operação e uma tarefa de manutenção."""
        self.suite = criar_suite()
        self.cliente = APIClient()
        self.cliente.force_login(
            criar_usuario("operacao"), backend="django.contrib.auth.backends.ModelBackend"
        )

    def test_operacao_inicia_e_conclui_tarefa(self):
        """A operação consegue iniciar e concluir uma tarefa existente."""
        tarefa = Tarefa.objects.create(
            tipo=Tarefa.TIPO_LIMPEZA, suite=self.suite, descricao="Limpeza de teste"
        )
        self.assertEqual(
            self.cliente.post(f"/api/tarefas/{tarefa.pk}/iniciar/").status_code, 200
        )
        self.assertEqual(
            self.cliente.post(f"/api/tarefas/{tarefa.pk}/concluir/").status_code, 200
        )

    def test_operacao_nao_cria_tarefa(self):
        """A criação de tarefas é restrita ao gestor e recebe 403 para a operação."""
        resposta = self.cliente.post(
            "/api/tarefas/",
            {"tipo": "manutencao", "suite": self.suite.pk, "descricao": "Teste"},
            format="json",
        )
        self.assertEqual(resposta.status_code, 403)
