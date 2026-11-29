/**
 * Caixa da pousada: receitas e despesas do período, com os mesmos indicadores do painel.
 *
 * Os totais vêm do endpoint do painel para que a tela financeira e o painel nunca
 * divirjam. A tabela mostra os lançamentos individuais do período.
 */
import { useState } from 'react';
import { api, ApiError, errosDeCampo, query } from '../lib/api.js';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, hoje, moeda, somarDias } from '../lib/formatacao.js';
import { useParametrosPeriodo } from '../lib/periodo.js';
import { useAuth } from '../lib/auth.jsx';
import { podeEditar } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Indicador, Seletor, Selo, Vazio } from '../components/ui.jsx';

const VAZIO = {
  tipo: 'receita',
  descricao: '',
  valor: '',
  data: hoje(),
  situacao: 'realizado',
  reserva: '',
  suite: '',
};

/** Página financeira com indicadores, filtros, lista e formulário de lançamento. */
export default function Financeiro() {
  const { usuario } = useAuth();
  const { inicio, fim, setInicio, setFim } = useParametrosPeriodo();
  const [tipo, setTipo] = useState('');
  const [situacao, setSituacao] = useState('');
  const periodo = query({ inicio, fim });
  const painel = useConsulta(inicio && fim ? `/painel/${periodo}` : null);
  const lancamentos = useConsulta(
    inicio && fim ? `/financeiro/lancamentos/${query({ inicio, fim, tipo, situacao })}` : null,
  );
  const opcoes = useConsulta('/financeiro/opcoes/');
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const podeEscrever = podeEditar(usuario, 'financeiro');
  const financeiro = painel.dados?.financeiro;

  /** Grava um novo lançamento. Despesas não recebem reserva e receitas herdam a suíte. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    const corpo = {
      tipo: valores.tipo,
      descricao: valores.descricao,
      valor: valores.valor,
      data: valores.data,
      situacao: valores.situacao,
      reserva: valores.tipo === 'receita' && valores.reserva ? Number(valores.reserva) : null,
      suite: valores.tipo === 'despesa' && valores.suite ? Number(valores.suite) : null,
    };
    try {
      await api.post('/financeiro/lancamentos/', corpo);
      setValores(VAZIO);
      setErros({});
      setFormularioAberto(false);
      setAviso({ tom: 'sucesso', texto: 'Lançamento registrado e indicadores atualizados.' });
      lancamentos.recarregar();
      painel.recarregar();
    } catch (erroApi) {
      setErros(errosDeCampo(erroApi));
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível registrar.' });
    } finally {
      setSalvando(false);
    }
  }

  const opcoesReservas = (opcoes.dados?.reservas || []).map((r) => ({
    valor: r.id,
    rotulo: `${r.codigo} · ${r.suite_codigo} ${r.suite_nome} · ${formatarData(r.entrada)} a ${formatarData(r.saida)}`,
  }));
  const opcoesSuites = (opcoes.dados?.suites || []).map((s) => ({ valor: s.id, rotulo: `${s.codigo} · ${s.nome}` }));

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Financeiro"
        descricao="Clareza sobre o que entrou, o que saiu e o que ainda vai entrar."
        acoes={
          podeEscrever && (
            <Botao tamanho="grande" onClick={() => setFormularioAberto((v) => !v)}>
              {formularioAberto ? 'Fechar lançamento' : 'Novo lançamento'}
            </Botao>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {formularioAberto && podeEscrever && (
        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>Novo lançamento</h2>
            <div className="campos-linha">
              <Seletor
                rotulo="Tipo"
                placeholder="Selecione o tipo…"
                opcoes={[
                  { valor: 'receita', rotulo: 'Receita' },
                  { valor: 'despesa', rotulo: 'Despesa' },
                ]}
                value={valores.tipo}
                onChange={(e) => setValores({ ...valores, tipo: e.target.value, reserva: '', suite: '' })}
                erro={erros.tipo}
                required
              />
              <Seletor
                rotulo="Situação"
                placeholder="Selecione a situação…"
                opcoes={[
                  { valor: 'realizado', rotulo: 'Realizado (recebido ou pago)' },
                  { valor: 'previsto', rotulo: 'Previsto (a receber)' },
                ]}
                value={valores.situacao}
                onChange={(e) => setValores({ ...valores, situacao: e.target.value })}
                erro={erros.situacao}
              />
            </div>
            <Campo
              rotulo="Descrição"
              placeholder="Ex.: Serviço de lavanderia"
              value={valores.descricao}
              onChange={(e) => setValores({ ...valores, descricao: e.target.value })}
              erro={erros.descricao}
              required
            />
            <div className="campos-linha">
              <Campo
                rotulo="Valor (R$)"
                tipo="number"
                min="0.01"
                step="0.01"
                placeholder="Ex.: 350.00"
                value={valores.valor}
                onChange={(e) => setValores({ ...valores, valor: e.target.value })}
                erro={erros.valor}
                required
              />
              <Campo
                rotulo="Data"
                tipo="date"
                value={valores.data}
                onChange={(e) => setValores({ ...valores, data: e.target.value })}
                erro={erros.data}
                required
              />
            </div>
            {valores.tipo === 'receita' ? (
              <Seletor
                rotulo="Reserva relacionada"
                placeholder="Sem reserva vinculada"
                opcoes={opcoesReservas}
                value={valores.reserva}
                onChange={(e) => setValores({ ...valores, reserva: e.target.value })}
                erro={erros.reserva}
                ajuda="A suíte da reserva é associada automaticamente."
              />
            ) : (
              <Seletor
                rotulo="Suíte relacionada"
                placeholder="Despesa geral da pousada"
                opcoes={opcoesSuites}
                value={valores.suite}
                onChange={(e) => setValores({ ...valores, suite: e.target.value })}
                erro={erros.suite}
              />
            )}
            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => setFormularioAberto(false)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvando}>
                {salvando ? 'Registrando…' : 'Registrar lançamento'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      <div className="filtros">
        <label className="campo">
          <span>Período de</span>
          <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </label>
        <label className="campo">
          <span>Período até</span>
          <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
        <Seletor
          rotulo="Tipo"
          placeholder="Receitas e despesas"
          opcoes={[
            { valor: 'receita', rotulo: 'Somente receitas' },
            { valor: 'despesa', rotulo: 'Somente despesas' },
          ]}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
        />
        <Seletor
          rotulo="Situação"
          placeholder="Todas as situações"
          opcoes={[
            { valor: 'realizado', rotulo: 'Realizadas' },
            { valor: 'previsto', rotulo: 'Previstas' },
          ]}
          value={situacao}
          onChange={(e) => setSituacao(e.target.value)}
        />
      </div>
      <div className="atalhos-periodo">
        <Botao variante="fantasma" onClick={() => { setInicio(somarDias(hoje(), -3)); setFim(somarDias(hoje(), 3)); }}>
          Semana em torno de hoje
        </Botao>
      </div>

      {painel.erro && <Aviso tom="erro">{painel.erro}</Aviso>}
      {lancamentos.erro && <Aviso tom="erro">{lancamentos.erro}</Aviso>}
      {(painel.carregando || lancamentos.carregando) && !financeiro && <Carregando texto="Calculando o caixa…" />}

      {financeiro && (
        <>
          <div className="grade-indicadores grade-indicadores--tres">
            <Indicador rotulo="Receitas recebidas" valor={moeda(financeiro.receitas_recebidas)} detalhe="Entradas realizadas no período" destaque />
            <Indicador rotulo="Receitas previstas" valor={moeda(financeiro.receitas_previstas)} detalhe="Saldos a receber no período" />
            <Indicador rotulo="Despesas pagas" valor={moeda(financeiro.despesas_pagas)} detalhe="Saídas realizadas no período" />
          </div>
          <Cartao className="resultado-caixa">
            <div>
              <strong>Resultado de caixa · {moeda(financeiro.resultado_caixa)}</strong>
              <p className="texto-apoio texto-apoio--pequeno">
                {moeda(financeiro.receitas_recebidas)} recebidos menos {moeda(financeiro.despesas_pagas)} pagos. Receitas previstas não entram no resultado.
              </p>
            </div>
            <Selo tom={Number(financeiro.resultado_caixa) >= 0 ? 'sucesso' : 'erro'}>
              {Number(financeiro.resultado_caixa) >= 0 ? 'Caixa positivo' : 'Caixa negativo'}
            </Selo>
          </Cartao>
        </>
      )}

      {lancamentos.dados && (
        <p className="texto-apoio">
          {lancamentos.dados.length} lançamento(s) no período. A data representa recebimento, pagamento ou vencimento.
        </p>
      )}

      {lancamentos.dados && lancamentos.dados.length === 0 && (
        <Vazio titulo="Nenhum lançamento no período">Ajuste as datas ou registre um novo lançamento.</Vazio>
      )}

      {lancamentos.dados && lancamentos.dados.length > 0 && (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Data e código</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Reserva e suíte</th>
                  <th scope="col">Valor</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {lancamentos.dados.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Data e código">
                      <strong>{formatarData(item.data)}</strong>
                      <span className="texto-apoio texto-apoio--pequeno"> · {item.codigo}</span>
                    </td>
                    <td data-label="Descrição">{item.descricao}</td>
                    <td data-label="Tipo">{item.tipo_nome}</td>
                    <td data-label="Reserva e suíte">
                      {item.reserva_codigo ? `${item.reserva_codigo} · ${item.suite_nome}` : item.suite_nome || 'Pousada, sem reserva'}
                    </td>
                    <td data-label="Valor">{moeda(item.valor)}</td>
                    <td data-label="Situação">
                      <Selo tom={item.situacao === 'realizado' ? 'sucesso' : 'info'}>{item.situacao_nome}</Selo>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
    </div>
  );
}
