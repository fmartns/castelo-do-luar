"""Testes das regras de negócio transversais: acesso por perfil (RN01), reservas pela API (RN02 e RN03) e painel (RN04)."""

from django.test import TestCase
from rest_framework.test import APIClient

from core.testing import criar_hospede, criar_suite, criar_usuario, dias
from financeiro.models import Lancamento
from hospedagem.models import Reserva
from operacao.models import Tarefa


def _cliente(perfil):
    """Cria um cliente da API autenticado como o perfil informado."""
    cliente = APIClient()
    cliente.force_login(criar_usuario(perfil), backend="django.contrib.auth.backends.ModelBackend")
    return cliente


class AcessoPorPerfilTests(TestCase):
    """RN01: só quem está autenticado e tem o perfil certo altera dados financeiros e operacionais."""

    def setUp(self):
        """Cria os dados que as rotas de alteração precisam para existir."""
        self.suite = criar_suite()
        self.hospede = criar_hospede()
        self.reserva = Reserva.objects.create(
            hospede=self.hospede,
            suite=self.suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=dias(10),
            saida=dias(12),
            pessoas=2,
            tarifa_diaria=self.suite.tarifa_base,
        )
        self.tarefa = Tarefa.objects.create(tipo=Tarefa.TIPO_LIMPEZA, suite=self.suite, descricao="x")
        self.lancamento = Lancamento.objects.create(
            tipo=Lancamento.TIPO_DESPESA, descricao="x", valor=10, data=dias(0)
        )
        self.acoes = {
            "suites: criar": ("post", "/api/suites/"),
            "suites: editar": ("patch", f"/api/suites/{self.suite.pk}/"),
            "suites: estado": ("post", f"/api/suites/{self.suite.pk}/estado/"),
            "hospedes: criar": ("post", "/api/hospedes/"),
            "hospedes: editar": ("patch", f"/api/hospedes/{self.hospede.pk}/"),
            "reservas: criar": ("post", "/api/reservas/"),
            "reservas: editar": ("patch", f"/api/reservas/{self.reserva.pk}/"),
            "reservas: cancelar": ("post", f"/api/reservas/{self.reserva.pk}/cancelar/"),
            "checkin: entrada": ("post", f"/api/checkin/{self.reserva.pk}/entrada/"),
            "checkin: saida": ("post", f"/api/checkin/{self.reserva.pk}/saida/"),
            "tarefas: criar": ("post", "/api/tarefas/"),
            "tarefas: editar": ("patch", f"/api/tarefas/{self.tarefa.pk}/"),
            "tarefas: iniciar": ("post", f"/api/tarefas/{self.tarefa.pk}/iniciar/"),
            "tarefas: concluir": ("post", f"/api/tarefas/{self.tarefa.pk}/concluir/"),
            "leads: criar": ("post", "/api/leads/"),
            "financeiro: criar": ("post", "/api/financeiro/lancamentos/"),
            "financeiro: editar": ("patch", f"/api/financeiro/lancamentos/{self.lancamento.pk}/"),
            "usuarios: criar": ("post", "/api/configuracoes/usuarios/"),
            "canais: sincronizar": ("post", "/api/configuracoes/canais/"),
        }

    def _permitidas(self, perfil):
        """Ações de escrita que a matriz de permissões libera para o perfil."""
        if perfil == "gestor":
            return set(self.acoes)
        if perfil == "recepcao":
            return {a for a in self.acoes if a.split(":")[0] in ("hospedes", "reservas", "checkin", "leads")}
        if perfil == "operacao":
            return {"suites: estado", "tarefas: iniciar", "tarefas: concluir"}
        return {a for a in self.acoes if a.startswith("financeiro")}

    def test_cada_perfil_so_altera_o_que_a_matriz_permite(self):
        """Ações fora da matriz respondem 403 e as liberadas passam da checagem de permissão."""
        for perfil in ("gestor", "recepcao", "operacao", "financeiro"):
            cliente = _cliente(perfil)
            for acao, (metodo, url) in self.acoes.items():
                with self.subTest(perfil=perfil, acao=acao):
                    resposta = getattr(cliente, metodo)(url, {}, format="json")
                    negada = resposta.status_code == 403
                    self.assertEqual(negada, acao not in self._permitidas(perfil), resposta.content)

    def test_sem_login_nenhuma_alteracao_e_aceita(self):
        """Sem sessão, toda rota de alteração é recusada."""
        anonimo = APIClient()
        for acao, (metodo, url) in self.acoes.items():
            with self.subTest(acao=acao):
                resposta = getattr(anonimo, metodo)(url, {}, format="json")
                self.assertIn(resposta.status_code, (401, 403))

    def test_recepcao_nao_se_promove_a_gestor(self):
        """Um perfil sem acesso a usuários não consegue alterar o próprio perfil."""
        recepcao = criar_usuario("recepcao", email="outra@teste.com.br")
        resposta = _cliente("recepcao").patch(
            f"/api/configuracoes/usuarios/{recepcao.pk}/", {"perfil": "gestor"}, format="json"
        )
        self.assertEqual(resposta.status_code, 403)


class ReservasPelaApiTests(TestCase):
    """RN02 e RN03 vistas pela API: alterações e status não contornam as regras."""

    def setUp(self):
        """Cria duas suítes, dois hóspedes e uma reserva que ocupa a primeira suíte."""
        self.recepcao = _cliente("recepcao")
        self.suite = criar_suite("01", "Aurora")
        self.outra = criar_suite("02", "Luar", capacidade=3)
        self.ana = criar_hospede("Ana Ribeiro")
        self.bruno = criar_hospede("Bruno Souza")
        self.ocupada = self._criar(self.ana, self.suite, 0, 3)
        self.distante = self._criar(self.bruno, self.suite, 10, 12)

    def _criar(self, hospede, suite, entrada, saida):
        """Cria direto no banco uma reserva confirmada no período informado."""
        return Reserva.objects.create(
            hospede=hospede,
            suite=suite,
            origem=Reserva.ORIGEM_DIRETO,
            entrada=dias(entrada),
            saida=dias(saida),
            pessoas=2,
            tarifa_diaria=suite.tarifa_base,
        )

    def test_alterar_reserva_para_periodo_ocupado_e_recusado(self):
        """Mudar datas ou suíte de uma reserva também respeita a prevenção de overbooking."""
        resposta = self.recepcao.patch(
            f"/api/reservas/{self.distante.pk}/",
            {"entrada": dias(1).isoformat(), "saida": dias(2).isoformat()},
            format="json",
        )
        self.assertEqual(resposta.status_code, 409)

    def test_alterar_a_propria_reserva_nao_conflita_consigo_mesma(self):
        """Estender a própria reserva dentro de um período livre é permitido."""
        resposta = self.recepcao.patch(
            f"/api/reservas/{self.ocupada.pk}/", {"saida": dias(2).isoformat()}, format="json"
        )
        self.assertEqual(resposta.status_code, 200, resposta.content)

    def test_estadia_em_andamento_continua_bloqueando_o_periodo(self):
        """Reserva em hospedagem conta como ocupação ao checar novos conflitos."""
        self.ocupada.status = Reserva.STATUS_EM_HOSPEDAGEM
        self.ocupada.save()
        resposta = self.recepcao.post(
            "/api/reservas/",
            {
                "hospede": self.bruno.pk,
                "suite": self.suite.pk,
                "origem": "direto",
                "entrada": dias(1).isoformat(),
                "saida": dias(2).isoformat(),
                "pessoas": 2,
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, 409)

    def test_patch_nao_muda_status_nem_faz_check_in(self):
        """O status só muda pelas ações de check-in, check-out e cancelamento (RN03)."""
        self.recepcao.patch(
            f"/api/reservas/{self.ocupada.pk}/", {"status": "em_hospedagem"}, format="json"
        )
        self.ocupada.refresh_from_db()
        self.assertEqual(self.ocupada.status, Reserva.STATUS_CONFIRMADA)


class PainelAutomaticoTests(TestCase):
    """RN04: os indicadores acompanham as operações registradas, sem cálculo manual."""

    def setUp(self):
        """Cria duas suítes, um hóspede e um cliente gestor."""
        self.gestor = _cliente("gestor")
        self.suite = criar_suite("01", "Aurora")
        criar_suite("02", "Luar", capacidade=3)
        self.hospede = criar_hospede()

    def _painel(self):
        """Consulta o painel de hoje até daqui a seis dias (sete dias no total)."""
        return self.gestor.get(
            f"/api/painel/?inicio={dias(0).isoformat()}&fim={dias(6).isoformat()}"
        ).json()

    def test_ocupacao_acompanha_criacao_e_cancelamento_de_reservas(self):
        """Duas noites a mais em 2 suítes por 7 dias somam 2/14 de ocupação, e o cancelamento desfaz."""
        antes = self._painel()["operacao"]
        resposta = self.gestor.post(
            "/api/reservas/",
            {
                "hospede": self.hospede.pk,
                "suite": self.suite.pk,
                "origem": "direto",
                "entrada": dias(1).isoformat(),
                "saida": dias(3).isoformat(),
                "pessoas": 2,
            },
            format="json",
        )
        depois = self._painel()["operacao"]
        self.assertEqual(depois["noites_ocupadas"], antes["noites_ocupadas"] + 2)
        self.assertEqual(depois["taxa_ocupacao_periodo"], round(2 / 14 * 100, 1))
        self.gestor.post(f"/api/reservas/{resposta.json()['id']}/cancelar/")
        self.assertEqual(self._painel()["operacao"]["noites_ocupadas"], antes["noites_ocupadas"])

    def test_receita_despesa_e_rentabilidade_acompanham_os_lancamentos(self):
        """Receita e despesa realizadas entram no caixa; prevista fica de fora; a suíte mostra o resultado."""
        base = {"data": dias(1).isoformat(), "suite": self.suite.pk}
        self.gestor.post(
            "/api/financeiro/lancamentos/",
            {**base, "tipo": "receita", "descricao": "Diárias", "valor": "900.00", "situacao": "realizado"},
            format="json",
        )
        self.gestor.post(
            "/api/financeiro/lancamentos/",
            {**base, "tipo": "despesa", "descricao": "Material", "valor": "250.00", "situacao": "realizado"},
            format="json",
        )
        self.gestor.post(
            "/api/financeiro/lancamentos/",
            {**base, "tipo": "receita", "descricao": "Sinal", "valor": "300.00", "situacao": "previsto"},
            format="json",
        )
        financeiro = self._painel()["financeiro"]
        self.assertEqual(float(financeiro["resultado_caixa"]), 650.0)
        self.assertEqual(float(financeiro["receitas_previstas"]), 300.0)
        aurora = next(s for s in financeiro["rentabilidade_por_suite"] if s["suite"] == "Aurora")
        self.assertEqual(float(aurora["resultado"]), 650.0)
