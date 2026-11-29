"""Views de infraestrutura: index do React, saúde do serviço e matriz de permissões."""

from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from core.permissoes import AREAS, MATRIZ, PERFIS


def spa_index(request, *args, **kwargs):
    """Entrega o index.html do React para qualquer rota que não seja da API.

    Em desenvolvimento o Vite serve o frontend, então a pasta de build pode não
    existir. Nesse caso a mensagem orienta a rodar o build antes de subir o servidor.
    """
    caminho = Path(settings.FRONTEND_DIST) / "index.html"
    if not caminho.exists():
        return HttpResponse(
            "Frontend não compilado. Rode `npm run build` em frontend/ "
            "ou use `npm run dev` para o servidor de desenvolvimento.",
            status=503,
            content_type="text/plain; charset=utf-8",
        )
    if request.method not in ("GET", "HEAD"):
        raise Http404
    return FileResponse(open(caminho, "rb"), content_type="text/html; charset=utf-8")


@api_view(["GET"])
@permission_classes([AllowAny])
def saude(request):
    """Responde OK para o health check da plataforma de hospedagem."""
    return Response({"status": "ok"})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def matriz_permissoes(request):
    """Lista a matriz de permissões para a tela de Configurações, somente leitura."""
    if request.user.perfil != "gestor":
        return Response({"detail": "Apenas o gestor pode consultar as permissões."}, status=403)
    perfis = [
        {"chave": chave, "nome": nome, "niveis": MATRIZ[chave]} for chave, nome in PERFIS.items()
    ]
    areas = [{"chave": chave, "nome": nome} for chave, nome in AREAS.items()]
    return Response({"perfis": perfis, "areas": areas})
