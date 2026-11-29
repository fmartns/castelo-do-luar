"""Views de autenticação em duas etapas e gestão de usuários.

O login acontece em duas etapas: a senha abre uma sessão pendente e só o código
do segundo fator (TOTP) efetiva o login. Após 5 códigos errados a sessão
pendente é descartada e a pessoa precisa começar de novo.
"""

from django.contrib.auth import authenticate, login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Usuario
from accounts.serializers import UsuarioLogadoSerializer, UsuarioSerializer
from accounts.totp import codigo_valido, gerar_segredo, uri_provisionamento
from core.permissoes import ModuloPermission

CHAVE_SESSAO_PENDENTE = "login_pendente"
MAXIMO_TENTATIVAS_2FA = 5
BACKEND_AUTENTICACAO = "django.contrib.auth.backends.ModelBackend"


@method_decorator(ensure_csrf_cookie, name="dispatch")
class SessaoView(APIView):
    """Informa se há um usuário logado e devolve seus dados e permissões.

    Também entrega o cookie CSRF, que o React precisa antes do primeiro POST.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        """Retorna o usuário logado ou autenticado=false sem derrubar a página."""
        if not request.user.is_authenticated:
            return Response({"autenticado": False})
        return Response(
            {"autenticado": True, "usuario": UsuarioLogadoSerializer(request.user).data}
        )


class LoginView(APIView):
    """Primeira etapa do login: valida e-mail e senha, depois pede o segundo fator."""

    permission_classes = [AllowAny]

    def post(self, request):
        """Valida a senha e informa se o usuário precisa configurar ou informar o 2FA."""
        email = (request.data.get("email") or "").strip().lower()
        senha = request.data.get("senha") or ""
        if not email or not senha:
            return Response(
                {"detail": "Informe e-mail e senha."}, status=status.HTTP_400_BAD_REQUEST
            )

        usuario = authenticate(request, username=email, password=senha)
        if usuario is None:
            return Response(
                {"detail": "E-mail ou senha inválidos."}, status=status.HTTP_400_BAD_REQUEST
            )
        if not usuario.is_active:
            return Response(
                {"detail": "Este acesso está desativado. Fale com o gestor da pousada."},
                status=status.HTTP_403_FORBIDDEN,
            )

        request.session[CHAVE_SESSAO_PENDENTE] = {"usuario_id": usuario.pk, "tentativas": 0}

        if usuario.totp_ativo:
            return Response({"etapa": "codigo_2fa"})

        if not usuario.totp_secret:
            usuario.totp_secret = gerar_segredo()
            usuario.save(update_fields=["totp_secret"])
        return Response(
            {
                "etapa": "configurar_2fa",
                "segredo": usuario.totp_secret,
                "uri_otp": uri_provisionamento(usuario),
            }
        )


class VerificarDoisFatoresView(APIView):
    """Segunda etapa do login: confere o código TOTP e abre a sessão."""

    permission_classes = [AllowAny]

    def post(self, request):
        """Valida o código de 6 dígitos e efetiva o login quando estiver correto."""
        pendente = request.session.get(CHAVE_SESSAO_PENDENTE)
        if not pendente:
            return Response(
                {"detail": "Sua sessão de login expirou. Entre novamente."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            usuario = Usuario.objects.get(pk=pendente["usuario_id"], is_active=True)
        except Usuario.DoesNotExist:
            request.session.pop(CHAVE_SESSAO_PENDENTE, None)
            return Response(
                {"detail": "Sua sessão de login expirou. Entre novamente."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        codigo = "".join(ch for ch in str(request.data.get("codigo") or "") if ch.isdigit())
        if len(codigo) != 6 or not codigo_valido(usuario, codigo):
            pendente["tentativas"] += 1
            if pendente["tentativas"] >= MAXIMO_TENTATIVAS_2FA:
                request.session.pop(CHAVE_SESSAO_PENDENTE, None)
                return Response(
                    {"detail": "Muitas tentativas. Entre novamente para receber um novo desafio."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            request.session[CHAVE_SESSAO_PENDENTE] = pendente
            return Response(
                {"detail": "Código inválido. Confira o aplicativo autenticador."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not usuario.totp_ativo:
            usuario.totp_ativo = True
            usuario.save(update_fields=["totp_ativo"])

        request.session.pop(CHAVE_SESSAO_PENDENTE, None)
        login(request, usuario, backend=BACKEND_AUTENTICACAO)
        return Response({"usuario": UsuarioLogadoSerializer(usuario).data})


class LogoutView(APIView):
    """Encerra a sessão do usuário atual."""

    permission_classes = [AllowAny]

    def post(self, request):
        """Limpa a sessão e devolve confirmação."""
        logout(request)
        return Response({"detail": "Sessão encerrada."})


class UsuarioViewSet(viewsets.ModelViewSet):
    """Gestão de membros da equipe, restrita ao gestor da pousada."""

    serializer_class = UsuarioSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "configuracoes"
    queryset = Usuario.objects.all().order_by("nome")
    http_method_names = ["get", "post", "patch", "head", "options"]
