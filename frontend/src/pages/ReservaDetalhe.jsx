/**
 * Detalhe de uma reserva, com ações de edição, cancelamento e atalho para o check-in.
 *
 * O cancelamento pede uma confirmação em dois passos para evitar cliques acidentais.
 */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { dataHora, data as formatarData, moeda } from '../lib/formatacao.js';
import { podeEditar, podeVer } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Cartao, Dado, Selo } from '../components/ui.jsx';

const TOM_STATUS = {
  confirmada: 'info',
  em_hospedagem: 'sucesso',
  finalizada: 'neutro',
  cancelada: 'erro',
};

/** Mostra os dados completos da reserva e as ações permitidas para o perfil. */
export default function ReservaDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const { dados: reserva, erro, carregando, recarregar } = useConsulta(`/reservas/${id}/`);
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  /** Cancela a reserva confirmada e atualiza a tela com o novo status. */
  async function cancelar() {
    setOcupado(true);
    setAviso(null);
    try {
      await api.post(`/reservas/${id}/cancelar/`);
      setConfirmandoCancelamento(false);
      recarregar();
    } catch (erroApi) {
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível cancelar.' });
    } finally {
      setOcupado(false);
    }
  }

  if (carregando && !reserva) return <Carregando texto="Carregando a reserva…" />;
  if (erro) {
    return (
      <div className="pagina">
        <Aviso tom="erro" titulo="Reserva não encontrada">{erro}</Aviso>
        <Link to="/reservas">Voltar às reservas</Link>
      </div>
    );
  }

  const podeAlterar = podeEditar(usuario, 'reservas') && reserva.status === 'confirmada';

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={`Reserva ${reserva.codigo}`}
        descricao={`${reserva.hospede_nome} · ${reserva.suite_codigo} ${reserva.suite_nome}`}
        acoes={
          <Link to="/reservas" className="botao botao--secundario">
            Voltar às reservas
          </Link>
        }
      >
        <p>
          <Selo tom={TOM_STATUS[reserva.status] || 'neutro'}>{reserva.status_nome}</Selo>
        </p>
      </CabecalhoPagina>

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      <div className="reserva-layout">
        <Cartao>
          <h2>Estadia</h2>
          <div className="grade-dados">
            <Dado rotulo="Entrada">{formatarData(reserva.entrada)}</Dado>
            <Dado rotulo="Saída">{formatarData(reserva.saida)}</Dado>
            <Dado rotulo="Noites">{reserva.noites}</Dado>
            <Dado rotulo="Pessoas">{reserva.pessoas}</Dado>
            <Dado rotulo="Suíte">
              {reserva.suite_codigo} · {reserva.suite_nome}
            </Dado>
            <Dado rotulo="Origem">{reserva.origem_nome}</Dado>
            <Dado rotulo="Tarifa por noite">{moeda(reserva.tarifa_diaria)}</Dado>
            <Dado rotulo="Total da hospedagem">{moeda(reserva.total)}</Dado>
          </div>
          {reserva.observacoes && <p className="observacoes">{reserva.observacoes}</p>}
          <dl className="linha-do-tempo">
            <dt>Criada em</dt>
            <dd>{dataHora(reserva.criada_em)}</dd>
            {reserva.checkin_em && (
              <>
                <dt>Check-in realizado</dt>
                <dd>{dataHora(reserva.checkin_em)}</dd>
              </>
            )}
            {reserva.checkout_em && (
              <>
                <dt>Check-out realizado</dt>
                <dd>{dataHora(reserva.checkout_em)}</dd>
              </>
            )}
            {reserva.cancelada_em && (
              <>
                <dt>Cancelada em</dt>
                <dd>{dataHora(reserva.cancelada_em)}</dd>
              </>
            )}
          </dl>
        </Cartao>

        <Cartao>
          <h2>Hóspede</h2>
          <p>
            <strong>{reserva.hospede_nome}</strong> · {reserva.hospede_codigo}
          </p>
          {podeVer(usuario, 'hospedes') && (
            <p>
              <Link to={`/hospedes/${reserva.hospede}`} className="link-acao">
                Ver histórico do hóspede →
              </Link>
            </p>
          )}

          <h2>Ações</h2>
          <div className="acoes-verticais">
            {podeAlterar && (
              <Link to={`/reservas/${id}/editar`} className="botao botao--primario botao--grande">
                Editar reserva
              </Link>
            )}
            {reserva.status === 'confirmada' && podeEditar(usuario, 'checkin') && (
              <Link to="/checkin" className="botao botao--secundario botao--grande">
                Ir para check-in
              </Link>
            )}
            {reserva.status === 'em_hospedagem' && podeEditar(usuario, 'checkin') && (
              <Link to="/checkin" className="botao botao--secundario botao--grande">
                Ir para check-out
              </Link>
            )}
            {podeAlterar && !confirmandoCancelamento && (
              <Botao variante="perigo" tamanho="grande" onClick={() => setConfirmandoCancelamento(true)}>
                Cancelar reserva
              </Botao>
            )}
            {confirmandoCancelamento && (
              <div className="confirmacao">
                <p>
                  Confirma o cancelamento de {reserva.codigo}? O período volta a ficar livre no calendário.
                </p>
                <div className="acoes-formulario">
                  <Botao variante="secundario" onClick={() => setConfirmandoCancelamento(false)} disabled={ocupado}>
                    Manter reserva
                  </Botao>
                  <Botao variante="perigo" onClick={cancelar} disabled={ocupado}>
                    {ocupado ? 'Cancelando…' : 'Sim, cancelar'}
                  </Botao>
                </div>
              </div>
            )}
            <Botao variante="fantasma" onClick={() => navigate('/calendario')}>
              Ver no calendário
            </Botao>
          </div>
        </Cartao>
      </div>
    </div>
  );
}
