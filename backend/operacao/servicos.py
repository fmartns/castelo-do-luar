"""Transições de estado das tarefas de limpeza e manutenção.

Cada transição atualiza a suíte na mesma transação. Uma limpeza concluída só
libera a suíte quando não há estadia ocupando-a, e uma manutenção em aberto
mantém a suíte bloqueada até que a última tarefa seja concluída (UC04).
"""

from django.db import transaction
from django.utils import timezone

from core.excecoes import ErroDeNegocio
from hospedagem.models import Reserva, Suite
from operacao.models import Tarefa


def _bloquear_suite(suite_id):
    """Trava a suíte durante a transação para evitar corrida entre duas atualizações."""
    return Suite.objects.select_for_update().get(pk=suite_id)


def _estadia_ativa(suite):
    """Indica se existe uma estadia em andamento na suíte."""
    return suite.reservas.filter(status=Reserva.STATUS_EM_HOSPEDAGEM).exists()


def registrar_limpeza_pos_saida(suite, reserva):
    """Abre a tarefa de limpeza gerada automaticamente pelo check-out.

    Não duplica a tarefa se já houver uma limpeza aberta para a suíte.
    """
    ja_aberta = Tarefa.objects.filter(
        suite=suite,
        tipo=Tarefa.TIPO_LIMPEZA,
        status__in=[Tarefa.STATUS_PENDENTE, Tarefa.STATUS_EM_ANDAMENTO],
    ).exists()
    if ja_aberta:
        return None
    return Tarefa.objects.create(
        tipo=Tarefa.TIPO_LIMPEZA,
        suite=suite,
        descricao=f"Limpeza após saída {reserva.codigo}",
    )


def criar_tarefa(dados, usuario=None):
    """Cria uma tarefa manual e aplica o bloqueio da suíte quando for manutenção."""
    with transaction.atomic():
        suite = _bloquear_suite(dados["suite"].pk)
        if dados["tipo"] == Tarefa.TIPO_MANUTENCAO:
            suite.manutencao = Suite.MANUTENCAO_ANDAMENTO
        else:
            suite.limpeza = Suite.LIMPEZA_PENDENTE
        suite.save(update_fields=["limpeza", "manutencao", "atualizada_em"])
        return Tarefa.objects.create(criada_por=usuario, **dados)


def iniciar_tarefa(tarefa, usuario):
    """Marca a tarefa como em andamento e registra o responsável."""
    if tarefa.status != Tarefa.STATUS_PENDENTE:
        raise ErroDeNegocio("Só é possível iniciar tarefas pendentes.")

    with transaction.atomic():
        _bloquear_suite(tarefa.suite_id)
        tarefa.status = Tarefa.STATUS_EM_ANDAMENTO
        tarefa.responsavel = usuario
        tarefa.iniciada_em = timezone.now()
        tarefa.save(update_fields=["status", "responsavel", "iniciada_em"])
    return tarefa


def concluir_tarefa(tarefa, usuario):
    """Conclui a tarefa e libera a suíte no que ela tratava.

    Recusa a conclusão de limpeza enquanto a suíte estiver ocupada, porque isso
    marcaria a suíte como pronta para um check-in que ainda não pode acontecer.
    """
    if tarefa.status != Tarefa.STATUS_EM_ANDAMENTO:
        raise ErroDeNegocio("Só é possível concluir tarefas que estão em andamento.")

    with transaction.atomic():
        suite = _bloquear_suite(tarefa.suite_id)

        if tarefa.tipo == Tarefa.TIPO_LIMPEZA:
            if _estadia_ativa(suite):
                raise ErroDeNegocio(
                    f"A suíte {suite.nome} está ocupada. A limpeza não pode ser liberada "
                    "enquanto houver uma estadia em andamento."
                )
            suite.limpeza = Suite.LIMPEZA_LIMPA
        else:
            outras_abertas = (
                Tarefa.objects.filter(
                    suite=suite,
                    tipo=Tarefa.TIPO_MANUTENCAO,
                    status__in=[Tarefa.STATUS_PENDENTE, Tarefa.STATUS_EM_ANDAMENTO],
                )
                .exclude(pk=tarefa.pk)
                .exists()
            )
            if not outras_abertas:
                suite.manutencao = Suite.MANUTENCAO_OK
        suite.save(update_fields=["limpeza", "manutencao", "atualizada_em"])

        tarefa.status = Tarefa.STATUS_CONCLUIDA
        tarefa.concluida_em = timezone.now()
        if tarefa.responsavel_id is None:
            tarefa.responsavel = usuario
        tarefa.save(update_fields=["status", "concluida_em", "responsavel"])
    return tarefa
