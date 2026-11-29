"""Matriz de permissões por perfil, conforme a tela de configurações do Figma.

Cada perfil recebe um nível por área. A regra de negócio RN01 exige que toda
alteração passe por um usuário autenticado com o perfil adequado, por isso a
verificação acontece no servidor e não apenas no menu do React.
"""

from rest_framework.permissions import SAFE_METHODS, BasePermission

COMPLETO = "completo"
CONSULTAR = "consultar"
ESTADOS = "estados"
INICIAR = "iniciar"
SOMENTE_FINANCEIRO = "somente_financeiro"
SEM_ACESSO = "sem"

PERFIS = {
    "gestor": "Gestor",
    "recepcao": "Recepção",
    "operacao": "Operação",
    "financeiro": "Financeiro",
}

AREAS = {
    "painel": "Painel",
    "calendario": "Calendário",
    "reservas": "Reservas",
    "checkin": "Check-in / check-out",
    "hospedes": "Hóspedes",
    "suites": "Suítes",
    "tarefas": "Tarefas",
    "leads": "Leads",
    "financeiro": "Financeiro",
    "configuracoes": "Configurações",
}

MATRIZ = {
    "gestor": {area: COMPLETO for area in AREAS},
    "recepcao": {
        "painel": SEM_ACESSO,
        "calendario": COMPLETO,
        "reservas": COMPLETO,
        "checkin": COMPLETO,
        "hospedes": COMPLETO,
        "suites": CONSULTAR,
        "tarefas": SEM_ACESSO,
        "leads": COMPLETO,
        "financeiro": SEM_ACESSO,
        "configuracoes": SEM_ACESSO,
    },
    "operacao": {
        "painel": SEM_ACESSO,
        "calendario": SEM_ACESSO,
        "reservas": SEM_ACESSO,
        "checkin": SEM_ACESSO,
        "hospedes": SEM_ACESSO,
        "suites": ESTADOS,
        "tarefas": INICIAR,
        "leads": SEM_ACESSO,
        "financeiro": SEM_ACESSO,
        "configuracoes": SEM_ACESSO,
    },
    "financeiro": {
        "painel": SOMENTE_FINANCEIRO,
        "calendario": SEM_ACESSO,
        "reservas": SEM_ACESSO,
        "checkin": SEM_ACESSO,
        "hospedes": SEM_ACESSO,
        "suites": SEM_ACESSO,
        "tarefas": SEM_ACESSO,
        "leads": SEM_ACESSO,
        "financeiro": COMPLETO,
        "configuracoes": SEM_ACESSO,
    },
}


def nivel_do_perfil(perfil, area):
    """Retorna o nível de acesso de um perfil em uma área, ou SEM_ACESSO."""
    return MATRIZ.get(perfil, {}).get(area, SEM_ACESSO)


def permissoes_do_usuario(usuario):
    """Monta o dicionário área -> nível usado pelo frontend para exibir menus."""
    return {area: nivel_do_perfil(usuario.perfil, area) for area in AREAS}


class ModuloPermission(BasePermission):
    """Verifica o acesso do perfil à área declarada na view.

    A view informa `area` e, opcionalmente, `niveis_por_acao`, um dicionário
    que libera ações específicas para níveis reduzidos (por exemplo, operação
    iniciando tarefas). Leituras exigem qualquer nível diferente de sem acesso.
    """

    message = "Seu perfil não tem permissão para esta área."

    def has_permission(self, request, view):
        """Confere autenticação, nível da área e a ação pedida."""
        usuario = request.user
        if not (usuario and usuario.is_authenticated):
            return False

        area = getattr(view, "area", None)
        if area is None:
            return False

        nivel = nivel_do_perfil(usuario.perfil, area)
        if nivel == SEM_ACESSO:
            return False

        if request.method in SAFE_METHODS:
            return True

        acao = getattr(view, "action", None)
        niveis_por_acao = getattr(view, "niveis_por_acao", {})
        niveis_aceitos = niveis_por_acao.get(acao, (COMPLETO,))
        return nivel in niveis_aceitos
