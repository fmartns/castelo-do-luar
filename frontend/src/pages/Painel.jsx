/**
 * Painel gerencial: indicadores de ocupação, receita, despesas e resultado de caixa.
 *
 * Os números vêm inteiros do servidor (indicadores.py). A tela só formata e filtra.
 * O perfil financeiro não recebe o bloco operacional e a tela se adapta a isso.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, hoje, moeda, saudacao, somarDias } from '../lib/formatacao.js';
import { podeVer } from '../lib/permissoes.js';
import { useParametrosPeriodo } from '../lib/periodo.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Cartao, Indicador, Seletor, Selo, Vazio } from '../components/ui.jsx';

const CANAIS = [
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'booking', rotulo: 'Booking' },
  { valor: 'airbnb', rotulo: 'Airbnb' },
  { valor: 'direto', rotulo: 'Direto' },
];

/** Gráfico simples de barras com a receita recebida em cada dia do período. */
function GraficoDiario({ serie }) {
  const maximo = Math.max(...serie.map((item) => Number(item.valor)), 1);
  return (
    <div className="grafico" role="img" aria-label="Receitas recebidas por dia no período">
      <div className="grafico__barras">
        {serie.map((item) => (
          <div key={item.data} className="grafico__coluna" title={`${formatarData(item.data)}: ${moeda(item.valor)}`}>
            <span
              className="grafico__barra"
              style={{ height: `${Math.max((Number(item.valor) / maximo) * 100, Number(item.valor) > 0 ? 4 : 0)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="grafico__eixo">
        <span>{formatarData(serie[0]?.data)}</span>
        <span>{formatarData(serie[serie.length - 1]?.data)}</span>
      </div>
    </div>
  );
}

/** Página do painel com filtros de período, suíte e canal. */
export default function Painel() {
  const { usuario } = useAuth();
  const { inicio, fim, setInicio, setFim } = useParametrosPeriodo();
  const [suite, setSuite] = useState('');
  const [canal, setCanal] = useState('');
  const mostraOperacao = usuario.perfil !== 'financeiro';
  const suitesLista = useConsulta(podeVer(usuario, 'suites') ? '/suites/' : null);
  const url = inicio && fim
    ? `/painel/?inicio=${inicio}&fim=${fim}${suite ? `&suite=${suite}` : ''}${canal ? `&canal=${canal}` : ''}`
    : null;
  const { dados, erro, carregando } = useConsulta(url);

  const operacao = dados?.operacao;
  const financeiro = dados?.financeiro;
  const temOperacao = mostraOperacao && Boolean(operacao);

  const opcoesSuites = useMemo(
    () => (suitesLista.dados || []).map((s) => ({ valor: s.id, rotulo: `${s.codigo} · ${s.nome}` })),
    [suitesLista.dados],
  );

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={saudacao()}
        descricao={temOperacao ? 'Veja o que precisa de atenção na pousada hoje.' : 'Resultados financeiros da pousada.'}
        acoes={
          mostraOperacao && (
            <Link to="/checkin" className="botao botao--primario botao--grande">
              Ver check-in / check-out
            </Link>
          )
        }
      >
        <p className="texto-apoio texto-apoio--pequeno">{formatarData(hoje())}</p>
      </CabecalhoPagina>

      <div className="filtros filtros--painel">
        <label className="campo">
          <span>Início do período</span>
          <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </label>
        <label className="campo">
          <span>Fim do período</span>
          <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
        {mostraOperacao && (
          <>
            <Seletor
              rotulo="Suíte"
              placeholder="Todas as suítes"
              opcoes={opcoesSuites}
              value={suite}
              onChange={(e) => setSuite(e.target.value)}
            />
            <Seletor
              rotulo="Canal de venda"
              placeholder="Todos os canais"
              opcoes={CANAIS}
              value={canal}
              onChange={(e) => setCanal(e.target.value)}
            />
          </>
        )}
      </div>
      <div className="atalhos-periodo">
        <Botao variante="fantasma" onClick={() => { setInicio(somarDias(hoje(), -3)); setFim(somarDias(hoje(), 3)); }}>
          Semana em torno de hoje
        </Botao>
        <Botao variante="fantasma" onClick={() => { setInicio(hoje()); setFim(hoje()); }}>
          Somente hoje
        </Botao>
      </div>

      {erro && <Aviso tom="erro" titulo="Não foi possível carregar o painel">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando indicadores…" />}

      {dados && (
        <>
          <div className="grade-indicadores">
            {temOperacao && (
              <Indicador
                rotulo="Ocupação agora"
                valor={`${operacao.ocupacao_agora_percentual}%`}
                detalhe={`${operacao.suites_ocupadas_agora} de ${operacao.total_suites} suítes ocupadas`}
                destaque
              />
            )}
            <Indicador
              rotulo="Receitas recebidas"
              valor={moeda(financeiro.receitas_recebidas)}
              detalhe="Entradas de caixa no período"
            />
            <Indicador
              rotulo="Receitas previstas"
              valor={moeda(financeiro.receitas_previstas)}
              detalhe="Saldos a receber no período"
            />
            <Indicador
              rotulo="Despesas pagas"
              valor={moeda(financeiro.despesas_pagas)}
              detalhe="Saídas de caixa no período"
            />
            <Indicador
              rotulo="Resultado de caixa"
              valor={moeda(financeiro.resultado_caixa)}
              detalhe="Recebidas menos pagas. Previstas não entram."
            />
            {temOperacao && (
              <Indicador
                rotulo="Taxa de ocupação do período"
                valor={`${operacao.taxa_ocupacao_periodo}%`}
                detalhe={`${operacao.noites_ocupadas} de ${operacao.noites_disponiveis} noites`}
              />
            )}
            {temOperacao && (
              <Indicador
                rotulo="Movimento de hoje"
                valor={`${operacao.movimento_hoje.entradas_previstas} entrada(s) · ${operacao.movimento_hoje.saidas_previstas} saída(s)`}
                detalhe={`${operacao.movimento_hoje.saidas_concluidas} saída(s) concluída(s)`}
              />
            )}
          </div>

          <div className="painel-duas-colunas">
            <Cartao>
              <h2>Receitas recebidas por dia</h2>
              <p className="texto-apoio texto-apoio--pequeno">
                Entradas de caixa de {formatarData(inicio)} a {formatarData(fim)}
              </p>
              {financeiro.maior_recebimento_diario ? (
                <p className="texto-apoio texto-apoio--pequeno">
                  Maior entrada diária: {moeda(financeiro.maior_recebimento_diario.valor)} em{' '}
                  {formatarData(financeiro.maior_recebimento_diario.data)}
                </p>
              ) : (
                <p className="texto-apoio texto-apoio--pequeno">Nenhuma entrada registrada neste período.</p>
              )}
              <GraficoDiario serie={financeiro.receitas_por_dia} />
              <p className="total-linha">
                Total recebido no período <strong>{moeda(financeiro.receitas_recebidas)}</strong>
              </p>
            </Cartao>

            <Cartao>
              <h2>Receita por canal de venda</h2>
              {financeiro.receita_por_canal.length === 0 ? (
                <Vazio titulo="Sem receitas de reservas">Lançamentos ligados a reservas aparecem aqui por origem.</Vazio>
              ) : (
                <ul className="lista-simples">
                  {financeiro.receita_por_canal.map((linha) => (
                    <li key={linha.origem}>
                      <span>{linha.origem_nome}</span>
                      <strong>{moeda(linha.receita)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
          </div>

          {temOperacao && (
            <div className="painel-duas-colunas">
              <Cartao>
                <h2>Ocupação por suíte</h2>
                <p className="texto-apoio texto-apoio--pequeno">Noites ocupadas dentro do período selecionado.</p>
                <ul className="lista-simples">
                  {operacao.ocupacao_por_suite.map((linha) => (
                    <li key={linha.suite_id}>
                      <span>{linha.suite}</span>
                      <span>
                        {linha.noites} noite(s) · <strong>{linha.taxa}%</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              </Cartao>

              <Cartao>
                <h2>Atenção nas suítes</h2>
                {dados.alertas.length === 0 ? (
                  <Selo tom="sucesso">Todas as suítes prontas</Selo>
                ) : (
                  <ul className="lista-simples">
                    {dados.alertas.map((alerta, indice) => (
                      <li key={`${alerta.suite}-${indice}`}>
                        <span>{alerta.suite}</span>
                        <Selo tom="alerta">{alerta.mensagem}</Selo>
                      </li>
                    ))}
                  </ul>
                )}
              </Cartao>
            </div>
          )}

          <Cartao>
            <h2>Rentabilidade por suíte</h2>
            <p className="texto-apoio texto-apoio--pequeno">
              Receitas e despesas realizadas, vinculadas a cada suíte no período.
            </p>
            <div className="tabela-responsiva">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Suíte</th>
                    <th scope="col">Receita</th>
                    <th scope="col">Despesa</th>
                    <th scope="col">Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {financeiro.rentabilidade_por_suite.map((linha) => (
                    <tr key={linha.suite_id}>
                      <td data-label="Suíte">{linha.suite}</td>
                      <td data-label="Receita">{moeda(linha.receita)}</td>
                      <td data-label="Despesa">{moeda(linha.despesa)}</td>
                      <td data-label="Resultado">{moeda(linha.resultado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Cartao>
        </>
      )}
    </div>
  );
}
