"""Consultas prontas para as telas de calendário e check-in/check-out.

Centraliza os filtros por data para que o calendário, o quadro de chegadas e
os indicadores usem a mesma definição de "chegada do dia" e "saída do dia".
"""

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
