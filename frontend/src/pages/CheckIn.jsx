/**
 * Quadro de chegadas e saídas do dia, com as ações de check-in e check-out.
 *
 * As regras (limpeza concluída, manutenção, ocupação ativa) são verificadas pelo
 * servidor. Quando uma delas bloqueia a operação, a mensagem da API aparece no
 * cartão da reserva, explicando o motivo ao recepcionista.
 */
import { useState } from 'react';
import { api, ApiError, query } from '../lib/api.js';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, diaDaSemana, hoje, somarDias } from '../lib/formatacao.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Cartao, Selo, Vazio } from '../components/ui.jsx';

const TOM_LIMPEZA = { limpa: 'sucesso', pendente: 'alerta' };

/** Cartão de uma reserva dentro do quadro, com a ação adequada ao status. */
function ItemCheckin({ item, acao, rotuloAcao, onAcao, ocupado, mensagem }) {
  return (
    <li className="item-checkin">
      <div className="item-checkin__texto">
        <strong>
          {item.hospede_nome} · {item.codigo}
        </strong>
        <span className="texto-apoio texto-apoio--pequeno">
          {item.suite_codigo} · {item.suite_nome} · {item.pessoas} pessoa(s) · Estadia {formatarData(item.entrada)} a{' '}
          {formatarData(item.saida)}
        </span>
        <div className="item-checkin__selos">
          <Selo tom={item.status === 'finalizada' ? 'neutro' : item.status === 'em_hospedagem' ? 'sucesso' : 'info'}>
            {item.status_nome}
          </Selo>
          {item.status === 'confirmada' && (
            <Selo tom={TOM_LIMPEZA[item.suite_limpeza]}>
              Limpeza {item.suite_limpeza === 'limpa' ? 'concluída' : 'pendente'}
            </Selo>
          )}
          {item.suite_manutencao === 'em_andamento' && <Selo tom="alerta">Manutenção em andamento</Selo>}
        </div>
        {mensagem && <p className="item-checkin__erro">{mensagem}</p>}
      </div>
      {acao && (
        <Botao
          variante={acao === 'entrada' ? 'primario' : 'secundario'}
          tamanho="grande"
          disabled={ocupado}
          onClick={() => onAcao(item, acao)}
        >
          {ocupado ? 'Registrando…' : rotuloAcao}
        </Botao>
      )}
    </li>
  );
}

/** Página de check-in e check-out do dia, com seletor de data. */
export default function CheckIn() {
  const [dia, setDia] = useState(hoje());
  const { dados, erro, carregando, recarregar } = useConsulta(`/checkin/${query({ data: dia })}`);
  const [ocupadoId, setOcupadoId] = useState(null);
  const [mensagens, setMensagens] = useState({});
  const [aviso, setAviso] = useState(null);

  /** Executa check-in ou check-out e mostra a mensagem de bloqueio, se houver. */
  async function executar(item, acao) {
    setOcupadoId(item.id);
    setAviso(null);
    setMensagens((atual) => ({ ...atual, [item.id]: '' }));
    try {
      await api.post(`/checkin/${item.id}/${acao}/`);
      setAviso({ tom: 'sucesso', texto: `${acao === 'entrada' ? 'Check-in' : 'Check-out'} de ${item.codigo} registrado.` });
      recarregar();
    } catch (erroApi) {
      const texto = erroApi instanceof ApiError ? erroApi.message : 'Não foi possível concluir a operação.';
      setMensagens((atual) => ({ ...atual, [item.id]: texto }));
    } finally {
      setOcupadoId(null);
    }
  }

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Check-in / check-out"
        descricao="Acompanhe as chegadas e finalize as estadias do dia."
      />

      <div className="navegacao-data">
        <Botao variante="secundario" onClick={() => setDia(somarDias(dia, -1))}>
          Dia anterior
        </Botao>
        <label className="campo campo--data">
          <span>Data</span>
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </label>
        <Botao variante="secundario" onClick={() => setDia(somarDias(dia, 1))}>
          Próximo dia
        </Botao>
        <Botao variante="secundario" onClick={() => setDia(hoje())}>
          Hoje
        </Botao>
      </div>
      <p className="texto-apoio">{diaDaSemana(dia)}</p>

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando o quadro do dia…" />}

      {dados && (
        <>
          <div className="grade-indicadores grade-indicadores--duas">
            <Cartao className="indicador">
              <span className="indicador__rotulo">Chegadas previstas</span>
              <strong className="indicador__valor">{dados.resumo.chegadas}</strong>
              <span className="indicador__detalhe">Reservas com entrada neste dia</span>
            </Cartao>
            <Cartao className="indicador">
              <span className="indicador__rotulo">Saídas do dia</span>
              <strong className="indicador__valor">
                {dados.resumo.saidas_concluidas} de {dados.resumo.saidas}
              </strong>
              <span className="indicador__detalhe">Saídas concluídas</span>
            </Cartao>
          </div>

          <Cartao>
            <h2>Chegadas</h2>
            {dados.chegadas.length === 0 ? (
              <Vazio titulo="Sem chegadas neste dia" />
            ) : (
              <ul className="lista-checkin">
                {dados.chegadas.map((item) => (
                  <ItemCheckin
                    key={item.id}
                    item={item}
                    acao={item.status === 'confirmada' ? 'entrada' : null}
                    rotuloAcao="Registrar check-in"
                    onAcao={executar}
                    ocupado={ocupadoId === item.id}
                    mensagem={mensagens[item.id]}
                  />
                ))}
              </ul>
            )}
          </Cartao>

          <Cartao>
            <h2>Saídas</h2>
            {dados.saidas.length === 0 ? (
              <Vazio titulo="Sem saídas neste dia" />
            ) : (
              <ul className="lista-checkin">
                {dados.saidas.map((item) => (
                  <ItemCheckin
                    key={item.id}
                    item={item}
                    acao={item.status === 'em_hospedagem' ? 'saida' : null}
                    rotuloAcao="Registrar check-out"
                    onAcao={executar}
                    ocupado={ocupadoId === item.id}
                    mensagem={mensagens[item.id]}
                  />
                ))}
              </ul>
            )}
          </Cartao>

          {dados.hospedados.length > 0 && (
            <Cartao>
              <h2>Hóspedes em casa</h2>
              <ul className="lista-checkin">
                {dados.hospedados.map((item) => (
                  <ItemCheckin key={item.id} item={item} acao={null} ocupado={false} />
                ))}
              </ul>
            </Cartao>
          )}

          <Aviso tom="info" titulo="Segurança na entrada">
            Limpeza pendente, ocupação ativa ou manutenção impedem o check-in. Confirmar uma reserva não remove esses
            bloqueios.
          </Aviso>
        </>
      )}
    </div>
  );
}
