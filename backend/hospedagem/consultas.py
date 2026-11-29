"""Consultas prontas para as telas de calendário e check-in/check-out.

Centraliza os filtros por data para que o calendário, o quadro de chegadas e
os indicadores usem a mesma definição de "chegada do dia" e "saída do dia".
"""

from datetime import timedelta

from django.db.models import Q

from hospedagem.models import Reserva, Suite


def reservas_que_tocam_o_dia(data):
    """Reservas que começam, terminam ou acontecem na data, nos status que contam na agenda."""
    return (
        Reserva.objects.select_related("hospede", "suite")
        .filter(
            Q(entrada__lte=data, saida__gte=data),
            status__in=Reserva.STATUS_OCUPACAO,
        )
        .order_by("suite__codigo", "entrada")
    )


def tipo_do_dia(reserva, data):
    """Classifica a reserva no dia como chegada, saída ou estadia."""
    if reserva.entrada == data:
        return "entrada"
    if reserva.saida == data:
        return "saida"
    return "estadia"


def quadro_do_dia_por_suite(data):
    """Agrupa as reservas do dia por suíte, mostrando o estado operacional de cada uma."""
    reservas = reservas_que_tocam_o_dia(data)
    por_suite = {}
    for reserva in reservas:
        por_suite.setdefault(reserva.suite_id, []).append(reserva)

    suites = Suite.objects.all().order_by("codigo")
    resultado = []
    for suite in suites:
        itens = por_suite.get(suite.pk, [])
        ocupada_agora = any(r.status == Reserva.STATUS_EM_HOSPEDAGEM for r in itens)
        resultado.append(
            {
                "id": suite.pk,
                "codigo": suite.codigo,
                "nome": suite.nome,
                "capacidade": suite.capacidade,
                "tarifa_base": suite.tarifa_base,
                "limpeza": suite.limpeza,
                "manutencao": suite.manutencao,
                "ocupada_agora": ocupada_agora,
                "reservas": [
                    {
                        "id": r.pk,
                        "codigo": r.codigo,
                        "hospede_nome": r.hospede.nome,
                        "status": r.status,
                        "tipo": tipo_do_dia(r, data),
                        "entrada": r.entrada,
                        "saida": r.saida,
                        "pessoas": r.pessoas,
                    }
                    for r in itens
                ],
            }
        )
    return resultado


def historico_do_hospede(hospede):
    """Lista as estadias do hóspede, da mais recente para a mais antiga, com um resumo.

    O resumo conta como realizadas só as estadias finalizadas. Reservas canceladas
    aparecem na lista para registro, mas não entram nas contagens.
    """
    reservas = list(hospede.reservas.select_related("suite").order_by("-entrada", "-pk"))
    finalizadas = [r for r in reservas if r.status == Reserva.STATUS_FINALIZADA]
    return {
        "resumo": {
            "estadias_realizadas": len(finalizadas),
            "noites_realizadas": sum(r.noites for r in finalizadas),
            "proximas": sum(1 for r in reservas if r.status == Reserva.STATUS_CONFIRMADA),
            "canceladas": sum(1 for r in reservas if r.status == Reserva.STATUS_CANCELADA),
        },
        "estadias": [
            {
                "id": r.pk,
                "codigo": r.codigo,
                "suite_codigo": r.suite.codigo,
                "suite_nome": r.suite.nome,
                "entrada": r.entrada,
                "saida": r.saida,
                "noites": r.noites,
                "pessoas": r.pessoas,
                "origem": r.origem,
                "origem_nome": r.get_origem_display(),
                "status": r.status,
                "status_nome": r.get_status_display(),
            }
            for r in reservas
        ],
    }


def grade_de_disponibilidade(inicio, dias):
    """Monta a grade de suítes por dia usada pelo calendário de disponibilidade.

    Cada célula representa uma noite: a suíte está ocupada de entrada até a véspera
    da saída, então o dia da saída aparece livre para uma nova chegada. Reservas
    canceladas não ocupam a suíte.
    """
    datas = [inicio + timedelta(days=n) for n in range(dias)]
    fim = datas[-1]
    reservas = (
        Reserva.objects.select_related("hospede")
        .filter(entrada__lte=fim, saida__gt=inicio, status__in=Reserva.STATUS_OCUPACAO)
        .order_by("entrada")
    )
    por_suite = {}
    for reserva in reservas:
        por_suite.setdefault(reserva.suite_id, []).append(reserva)

    linhas = []
    for suite in Suite.objects.all().order_by("codigo"):
        celulas = []
        for data in datas:
            ocupante = next(
                (r for r in por_suite.get(suite.pk, []) if r.entrada <= data < r.saida), None
            )
            celula = {"data": data, "estado": "livre"}
            if ocupante:
                celula.update(
                    estado=ocupante.status,
                    reserva_id=ocupante.pk,
                    codigo=ocupante.codigo,
                    hospede_nome=ocupante.hospede.nome,
                )
            celulas.append(celula)
        linhas.append(
            {
                "id": suite.pk,
                "codigo": suite.codigo,
                "nome": suite.nome,
                "tarifa_base": suite.tarifa_base,
                "manutencao": suite.manutencao,
                "celulas": celulas,
            }
        )
    return {"inicio": inicio, "datas": datas, "suites": linhas}
