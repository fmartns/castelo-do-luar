"""Regras de negócio de reservas, check-in e check-out.

Toda alteração que depende da disponibilidade da suíte roda dentro de
transação com `select_for_update` sobre a suíte. Assim, duas recepções que
tentam reservar o mesmo período ao mesmo tempo não conseguem gravar duas
reservas confirmadas sobrepostas (RN02).
"""

from django.db import transaction
from django.utils import timezone

from core.excecoes import ConflitoDeNegocio, ErroDeNegocio
from hospedagem.models import Reserva, Suite
from operacao.servicos import registrar_limpeza_pos_saida


def _bloquear_suite(suite_id):
    """Trava a linha da suíte até o fim da transação e a devolve atualizada."""
    return Suite.objects.select_for_update().get(pk=suite_id)


def _existe_conflito(suite, entrada, saida, ignorar_pk=None):
    """Verifica se há reserva ativa que sobrepõe o intervalo, sem contar a própria reserva."""
    consulta = Reserva.objects.filter(
        suite=suite,
        status__in=Reserva.STATUS_ATIVOS,
        entrada__lt=saida,
        saida__gt=entrada,
    )
    if ignorar_pk is not None:
        consulta = consulta.exclude(pk=ignorar_pk)
    return consulta.select_related("hospede").first()


def _validar_capacidade(suite, pessoas):
    """Recusa reservas com mais pessoas do que a suíte comporta."""
    if pessoas > suite.capacidade:
        raise ErroDeNegocio(
            f"A suíte {suite.nome} comporta no máximo {suite.capacidade} "
            f"{'pessoa' if suite.capacidade == 1 else 'pessoas'}."
        )


def _validar_periodo(entrada, saida):
    """Garante que a saída seja posterior à entrada."""
    if saida <= entrada:
        raise ErroDeNegocio("A data de saída precisa ser posterior à data de entrada.")


def verificar_disponibilidade(suite, entrada, saida, pessoas=None, ignorar_pk=None):
    """Retorna se a suíte está livre no período, com o conflito encontrado se houver.

    Usada pela tela de nova reserva para mostrar o conflito antes de salvar.
    """
    _validar_periodo(entrada, saida)
    capacidade_ok = pessoas is None or pessoas <= suite.capacidade
    conflito = _existe_conflito(suite, entrada, saida, ignorar_pk=ignorar_pk)
    return {
        "disponivel": conflito is None and capacidade_ok,
        "capacidade_ok": capacidade_ok,
        "conflito": (
            {
                "reserva_id": conflito.pk,
                "codigo": conflito.codigo,
                "hospede": conflito.hospede.nome,
                "entrada": conflito.entrada,
                "saida": conflito.saida,
            }
            if conflito
            else None
        ),
    }


def _mensagem_conflito(conflito, suite):
    """Monta a mensagem de conflito citando a reserva que ocupa o período."""
    return (
        f"{conflito.codigo} de {conflito.hospede.nome} já reserva a suíte {suite.nome} "
        f"de {conflito.entrada:%d/%m/%Y} a {conflito.saida:%d/%m/%Y}. "
        "Altere a suíte ou o período."
    )


def criar_reserva(dados, usuario=None):
    """Cria uma reserva confirmada depois de checar período, capacidade e conflitos."""
    with transaction.atomic():
        suite = _bloquear_suite(dados["suite"].pk)
        _validar_periodo(dados["entrada"], dados["saida"])
        _validar_capacidade(suite, dados["pessoas"])

        conflito = _existe_conflito(suite, dados["entrada"], dados["saida"])
        if conflito:
            raise ConflitoDeNegocio(_mensagem_conflito(conflito, suite))

        dados.setdefault("tarifa_diaria", suite.tarifa_base)
        return Reserva.objects.create(criada_por=usuario, **dados)


def atualizar_reserva(reserva, dados):
    """Altera uma reserva confirmada, revalidando o período na gravação."""
    if reserva.status != Reserva.STATUS_CONFIRMADA:
        raise ErroDeNegocio("Só é possível alterar reservas confirmadas.")

    with transaction.atomic():
        suite_nova = dados.get("suite", reserva.suite)
        suite = _bloquear_suite(suite_nova.pk)
        entrada = dados.get("entrada", reserva.entrada)
        saida = dados.get("saida", reserva.saida)
        pessoas = dados.get("pessoas", reserva.pessoas)

        _validar_periodo(entrada, saida)
        _validar_capacidade(suite, pessoas)

        conflito = _existe_conflito(suite, entrada, saida, ignorar_pk=reserva.pk)
        if conflito:
            raise ConflitoDeNegocio(_mensagem_conflito(conflito, suite))

        for campo, valor in dados.items():
            setattr(reserva, campo, valor)
        reserva.save()
    return reserva


def cancelar_reserva(reserva):
    """Cancela uma reserva confirmada. Estadias em andamento seguem pelo check-out."""
    if reserva.status != Reserva.STATUS_CONFIRMADA:
        raise ErroDeNegocio(
            "Só é possível cancelar reservas confirmadas. Estadias em andamento devem ter o check-out."
        )
    reserva.status = Reserva.STATUS_CANCELADA
    reserva.cancelada_em = timezone.now()
    reserva.save(update_fields=["status", "cancelada_em", "atualizada_em"])
    return reserva


def fazer_check_in(reserva):
    """Registra a entrada do hóspede se a suíte estiver pronta (RN03 e bloqueios).

    Recusa o check-in quando a limpeza não foi concluída, quando há manutenção em
    andamento ou quando outra estadia já ocupa a suíte.
    """
    if reserva.status == Reserva.STATUS_EM_HOSPEDAGEM:
        raise ErroDeNegocio("O check-in desta reserva já foi realizado.")
    if reserva.status != Reserva.STATUS_CONFIRMADA:
        raise ErroDeNegocio("Só é possível fazer check-in de reservas confirmadas.")

    hoje = timezone.localdate()
    if hoje < reserva.entrada:
        raise ErroDeNegocio(f"O check-in estará disponível a partir de {reserva.entrada:%d/%m/%Y}.")
    if hoje >= reserva.saida:
        raise ErroDeNegocio("A data de saída desta reserva já passou.")

    with transaction.atomic():
        suite = _bloquear_suite(reserva.suite_id)
        if suite.limpeza != Suite.LIMPEZA_LIMPA:
            raise ErroDeNegocio(
                f"A suíte {suite.nome} ainda está com limpeza pendente. "
                "Aguarde a conclusão da limpeza para liberar a entrada."
            )
        if suite.manutencao != Suite.MANUTENCAO_OK:
            raise ErroDeNegocio(f"A suíte {suite.nome} está bloqueada por manutenção.")
        ocupada = Reserva.objects.filter(
            suite=suite, status=Reserva.STATUS_EM_HOSPEDAGEM
        ).exclude(pk=reserva.pk)
        if ocupada.exists():
            raise ErroDeNegocio(f"A suíte {suite.nome} já tem uma ocupação ativa.")

        reserva.status = Reserva.STATUS_EM_HOSPEDAGEM
        reserva.checkin_em = timezone.now()
        reserva.save(update_fields=["status", "checkin_em", "atualizada_em"])
    return reserva


def fazer_check_out(reserva):
    """Encerra a estadia, muda a suíte para limpeza pendente e abre a tarefa de limpeza."""
    if reserva.status != Reserva.STATUS_EM_HOSPEDAGEM:
        raise ErroDeNegocio("Só é possível fazer check-out de uma estadia em andamento.")

    with transaction.atomic():
        suite = _bloquear_suite(reserva.suite_id)
        reserva.status = Reserva.STATUS_FINALIZADA
        reserva.checkout_em = timezone.now()
        reserva.save(update_fields=["status", "checkout_em", "atualizada_em"])

        suite.limpeza = Suite.LIMPEZA_PENDENTE
        suite.save(update_fields=["limpeza", "atualizada_em"])
        registrar_limpeza_pos_saida(suite, reserva)
    return reserva
