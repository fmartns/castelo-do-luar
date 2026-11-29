"""Testes do login em duas etapas, do segundo fator e da gestão de usuários."""

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Usuario
from core.testing import SENHA_TESTE, codigo_atual, criar_usuario


class LoginDoisFatoresTests(TestCase):
    """Cobre o fluxo de senha seguido do código TOTP."""

    def setUp(self):
        """Cria um gestor com 2FA confirmado e um cliente de API."""
        self.client = APIClient()
        self.gestor = criar_usuario("gestor")

    def test_senha_incorreta_nao_inicia_sessao(self):
        """Senha errada devolve 400 e não deixa o usuário logado."""
        resposta = self.client.post(
            "/api/auth/login/", {"email": self.gestor.email, "senha": "errada"}, format="json"
        )
        self.assertEqual(resposta.status_code, 400)
        self.assertFalse(self.client.get("/api/auth/sessao/").json()["autenticado"])

    def test_login_com_2fa_confirmado_pede_codigo(self):
        """Senha correta com 2FA ativo muda a etapa para codigo_2fa."""
        resposta = self.client.post(
            "/api/auth/login/", {"email": self.gestor.email, "senha": SENHA_TESTE}, format="json"
        )
        self.assertEqual(resposta.json()["etapa"], "codigo_2fa")

    def test_codigo_correto_efetiva_login(self):
        """O código TOTP válido abre a sessão e devolve o perfil com permissões."""
        self.client.post(
            "/api/auth/login/", {"email": self.gestor.email, "senha": SENHA_TESTE}, format="json"
        )
        resposta = self.client.post(
            "/api/auth/verificar-2fa/", {"codigo": codigo_atual(self.gestor)}, format="json"
        )
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()["usuario"]["perfil"], "gestor")
        sessao = self.client.get("/api/auth/sessao/").json()
        self.assertTrue(sessao["autenticado"])
        self.assertEqual(sessao["usuario"]["permissoes"]["configuracoes"], "completo")

    def test_codigo_errado_nao_efetiva_login(self):
        """Código errado devolve 400 e mantém a sessão deslogada."""
        self.client.post(
            "/api/auth/login/", {"email": self.gestor.email, "senha": SENHA_TESTE}, format="json"
        )
        resposta = self.client.post(
            "/api/auth/verificar-2fa/", {"codigo": "000000"}, format="json"
        )
        self.assertEqual(resposta.status_code, 400)
        self.assertFalse(self.client.get("/api/auth/sessao/").json()["autenticado"])

    def test_cinco_tentativas_erradas_encerram_desafio(self):
        """Após cinco códigos errados a sessão pendente é descartada."""
        self.client.post(
            "/api/auth/login/", {"email": self.gestor.email, "senha": SENHA_TESTE}, format="json"
        )
        for _ in range(5):
            resposta = self.client.post(
                "/api/auth/verificar-2fa/", {"codigo": "000000"}, format="json"
            )
        self.assertEqual(resposta.status_code, 429)
        resposta = self.client.post(
            "/api/auth/verificar-2fa/", {"codigo": codigo_atual(self.gestor)}, format="json"
        )
        self.assertEqual(resposta.status_code, 401)

    def test_primeiro_acesso_gera_segredo_para_configurar(self):
        """Usuário sem 2FA confirmado recebe o segredo e a URI para o aplicativo."""
        novo = criar_usuario("recepcao", email="nova@teste.com.br", com_2fa=False)
        novo.totp_secret = ""
        novo.save()
        resposta = self.client.post(
            "/api/auth/login/", {"email": novo.email, "senha": SENHA_TESTE}, format="json"
        )
        dados = resposta.json()
        self.assertEqual(dados["etapa"], "configurar_2fa")
        self.assertTrue(dados["uri_otp"].startswith("otpauth://totp/"))
        novo.refresh_from_db()
        self.assertEqual(dados["segredo"], novo.totp_secret)


class GestaoDeUsuariosTests(TestCase):
    """Garante que só o gestor cadastra e altera membros da equipe."""

    def setUp(self):
        """Prepara clientes autenticados para gestor e recepção."""
        self.gestor = criar_usuario("gestor")
        self.recepcao = criar_usuario("recepcao")

    def _logar(self, usuario):
        """Autentica o cliente de teste diretamente como o usuário informado."""
        cliente = APIClient()
        cliente.force_login(usuario, backend="django.contrib.auth.backends.ModelBackend")
        return cliente

    def test_gestor_cria_usuario_com_senha_hasheada(self):
        """Criação pelo gestor grava perfil e senha com hash, sem expor a senha."""
        cliente = self._logar(self.gestor)
        resposta = cliente.post(
            "/api/configuracoes/usuarios/",
            {
                "nome": "Marina Alves",
                "email": "Marina@Teste.com.br",
                "perfil": "recepcao",
                "senha": "OutraSenha!2026",
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, 201)
        self.assertNotIn("senha", resposta.json())
        criado = Usuario.objects.get(email="marina@teste.com.br")
        self.assertTrue(criado.check_password("OutraSenha!2026"))

    def test_recepcao_nao_acessa_configuracoes(self):
        """Recepção recebe 403 ao tentar listar usuários."""
        cliente = self._logar(self.recepcao)
        self.assertEqual(cliente.get("/api/configuracoes/usuarios/").status_code, 403)
