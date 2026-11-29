"""Cálculo dos indicadores do painel a partir das reservas e dos lançamentos.

Os números são sempre derivados das operações registradas (RN04), sem planilhas
paralelas. A ocupação conta noites: uma reserva ocupa a suíte da data de entrada
até o dia anterior à saída. Receitas previstas não entram no resultado de caixa.
"""

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from financeiro.models import Lancamento
from hospedagem.models import Reserva, Suite

ZERO = Decimal("0.00")


def _noites_no_periodo(reserva, inicio, fim):
    """Conta as noites da reserva que caem dentro do período inclusivo [inicio, fim]."""
    primeiro = max(reserva.entrada, inicio)
    fim_exclusivo = min(reserva.saida, fim + timedelta(days=1))
    return max((fim_exclusivo - primeiro).days, 0)


def _filtrar_lancamentos(consulta, suite_id=None, canal=None):
    """Aplica os filtros de suíte e canal sobre os lançamentos do período."""
    if suite_id:
        consulta = consulta.filter(suite_id=suite_id)
    if canal:
        consulta = consulta.filter(reserva__origem=canal)
    return consulta


def _bloco_financeiro(inicio, fim, suite_id=None, canal=None):
    """Monta receitas, despesas, resultado de caixa e a série diária de recebimentos."""
    lancamentos = _filtrar_lancamentos(
        Lancamento.objects.filter(data__range=(inicio, fim)),
        suite_id=suite_id,
        canal=canal,
    )

    def soma(**filtros):
        """Soma os valores do conjunto de lançamentos que casam com os filtros."""
        return lancamentos.filter(**filtros).aggregate(total=Sum("valor"))["total"] or ZERO

    recebidas = soma(tipo=Lancamento.TIPO_RECEITA, situacao=Lancamento.SITUACAO_REALIZADO)
    previstas = soma(tipo=Lancamento.TIPO_RECEITA, situacao=Lancamento.SITUACAO_PREVISTO)
    pagas = soma(tipo=Lancamento.TIPO_DESPESA, situacao=Lancamento.SITUACAO_REALIZADO)

    diario = defaultdict(lambda: ZERO)
    for lancamento in lancamentos.filter(
        tipo=Lancamento.TIPO_RECEITA, situacao=Lancamento.SITUACAO_REALIZADO
    ):
        diario[lancamento.data] += lancamento.valor

    dias = (fim - inicio).days + 1
    serie = [
        {"data": inicio + timedelta(days=i), "valor": diario[inicio + timedelta(days=i)]}
        for i in range(dias)
    ]
    maior = max(serie, key=lambda item: item["valor"]) if serie else None

    return {
        "receitas_recebidas": recebidas,
        "receitas_previstas": previstas,
        "despesas_pagas": pagas,
        "resultado_caixa": recebidas - pagas,
        "total_lancamentos": lancamentos.count(),
        "receitas_por_dia": serie,
        "maior_recebimento_diario": maior if maior and maior["valor"] > 0 else None,
    }


def _rentabilidade_por_suite(inicio, fim, suite_id=None, canal=None):
    """Calcula receita, despesa e resultado de cada suíte no período."""
    lancamentos = _filtrar_lancamentos(
        Lancamento.objects.filter(
            data__range=(inicio, fim),
            situacao=Lancamento.SITUACAO_REALIZADO,
            suite__isnull=False,
        ),
        suite_id=suite_id,
        canal=canal,
    )
    receitas = defaultdict(lambda: ZERO)
    despesas = defaultdict(lambda: ZERO)
    for lancamento in lancamentos:
        if lancamento.tipo == Lancamento.TIPO_RECEITA:
            receitas[lancamento.suite_id] += lancamento.valor
        else:
            despesas[lancamento.suite_id] += lancamento.valor

    suites = Suite.objects.all().order_by("codigo")
    if suite_id:
        suites = suites.filter(pk=suite_id)
    resultado = []
    for suite in suites:
        receita = receitas[suite.pk]
        despesa = despesas[suite.pk]
        resultado.append(
            {
                "suite_id": suite.pk,
                "suite": suite.nome,
                "receita": receita,
                "despesa": despesa,
                "resultado": receita - despesa,
            }
        )
    return resultado


def _receita_por_canal(inicio, fim, suite_id=None):
    """Soma a receita realizada de reservas agrupada pela origem da reserva."""
    lancamentos = _filtrar_lancamentos(
        Lancamento.objects.filter(
            data__range=(inicio, fim),
            tipo=Lancamento.TIPO_RECEITA,
            situacao=Lancamento.SITUACAO_REALIZADO,
            reserva__isnull=False,
        ),
        suite_id=suite_id,
    )
    totais = defaultdict(lambda: ZERO)
    for lancamento in lancamentos.select_related("reserva"):
        totais[lancamento.reserva.origem] += lancamento.valor
    return [
        {"origem": origem, "origem_nome": dict(Reserva.ORIGEM_CHOICES)[origem], "receita": valor}
        for origem, valor in sorted(totais.items(), key=lambda item: item[1], reverse=True)
    ]


def _bloco_operacional(inicio, fim, suite_id=None, canal=None):
    """Calcula ocupação agora, taxa de ocupação do período e movimento do dia."""
    hoje = timezone.localdate()
    suites = Suite.objects.all()
    if suite_id:
        suites = suites.filter(pk=suite_id)
    total_suites = suites.count()

    reservas = Reserva.objects.select_related("suite").filter(
        status__in=Reserva.STATUS_OCUPACAO,
        entrada__lte=fim,
        saida__gt=inicio,
    )
    if suite_id:
        reservas = reservas.filter(suite_id=suite_id)
    if canal:
        reservas = reservas.filter(origem=canal)

    noites_por_suite = defaultdict(int)
    noites_totais = 0
    for reserva in reservas:
        noites = _noites_no_periodo(reserva, inicio, fim)
        noites_por_suite[reserva.suite_id] += noites
        noites_totais += noites

    dias = (fim - inicio).days + 1
    capacidade_noites = total_suites * dias
    taxa_periodo = round(noites_totais / capacidade_noites * 100, 1) if capacidade_noites else 0

    estadias_agora = Reserva.objects.filter(status=Reserva.STATUS_EM_HOSPEDAGEM)
    if suite_id:
        estadias_agora = estadias_agora.filter(suite_id=suite_id)
    ocupadas_agora = estadias_agora.values("suite_id").distinct().count()

    ocupacao_por_suite = []
    for suite in suites.order_by("codigo"):
        noites = noites_por_suite[suite.pk]
        ocupacao_por_suite.append(
            {
                "suite_id": suite.pk,
                "suite": suite.nome,
                "noites": noites,
                "taxa": round(noites / dias * 100, 1) if dias else 0,
            }
        )

    reservas_hoje = Reserva.objects.filter(status__in=Reserva.STATUS_OCUPACAO)
    if suite_id:
        reservas_hoje = reservas_hoje.filter(suite_id=suite_id)
    chegadas_hoje = reservas_hoje.filter(entrada=hoje, status=Reserva.STATUS_CONFIRMADA).count()
    saidas_hoje = reservas_hoje.filter(saida=hoje).count()
    saidas_concluidas = reservas_hoje.filter(saida=hoje, status=Reserva.STATUS_FINALIZADA).count()

    return {
        "total_suites": total_suites,
        "suites_ocupadas_agora": ocupadas_agora,
        "ocupacao_agora_percentual": (
            round(ocupadas_agora / total_suites * 100, 1) if total_suites else 0
        ),
        "taxa_ocupacao_periodo": taxa_periodo,
        "noites_ocupadas": noites_totais,
        "noites_disponiveis": capacidade_noites,
        "ocupacao_por_suite": ocupacao_por_suite,
        "movimento_hoje": {
            "entradas_previstas": chegadas_hoje,
            "saidas_previstas": saidas_hoje,
            "saidas_concluidas": saidas_concluidas,
            "saidas_pendentes": saidas_hoje - saidas_concluidas,
        },
    }


def _alertas_operacionais(suite_id=None):
    """Lista suítes que precisam de atenção: limpeza pendente ou manutenção em andamento."""
    suites = Suite.objects.all().order_by("codigo")
    if suite_id:
        suites = suites.filter(pk=suite_id)
    alertas = []
    for suite in suites:
        if suite.limpeza == Suite.LIMPEZA_PENDENTE:
            alertas.append({"suite": suite.nome, "mensagem": "Limpeza pendente."})
        if suite.manutencao == Suite.MANUTENCAO_ANDAMENTO:
            alertas.append({"suite": suite.nome, "mensagem": "Indisponível por manutenção."})
    return alertas


def calcular_painel(inicio, fim, usuario, suite_id=None, canal=None):
    """Reúne os indicadores do painel de acordo com o perfil de quem consulta.

    O perfil financeiro recebe apenas o bloco financeiro (matriz de permissões).
    Os demais perfis com acesso ao painel recebem também a operação.
    """
    resposta = {
        "periodo": {"inicio": inicio, "fim": fim, "dias": (fim - inicio).days + 1},
        "filtros": {"suite": suite_id, "canal": canal},
        "financeiro": {
            **_bloco_financeiro(inicio, fim, suite_id=suite_id, canal=canal),
            "rentabilidade_por_suite": _rentabilidade_por_suite(
                inicio, fim, suite_id=suite_id, canal=canal
            ),
            "receita_por_canal": _receita_por_canal(inicio, fim, suite_id=suite_id),
        },
    }
    if usuario.perfil != "financeiro":
        resposta["operacao"] = _bloco_operacional(inicio, fim, suite_id=suite_id, canal=canal)
        resposta["alertas"] = _alertas_operacionais(suite_id=suite_id)
    return resposta
