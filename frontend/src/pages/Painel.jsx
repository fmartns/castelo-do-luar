/**
 * Painel gerencial: indicadores de ocupação, receita, despesas e resultado de caixa.
 *
 * Os números vêm inteiros do servidor (indicadores.py). A tela só formata e filtra.
 * O perfil financeiro não recebe o bloco operacional e a tela se adapta a isso.
 * As informações são agrupadas por assunto: o que acontece hoje, o caixa do período
 * e o desempenho de cada suíte.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, hoje, moeda, saudacao, somarDias } from '../lib/formatacao.js';
import { podeVer } from '../lib/permissoes.js';
import { useParametrosPeriodo } from '../lib/periodo.js';
import { Aviso, CabecalhoPagina, Carregando, Cartao, Indicador, Seletor, Selo, Vazio } from '../components/ui.jsx';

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

/** Bloco do painel com um título curto e uma explicação opcional, para separar os assuntos. */
function Secao({ titulo, descricao, children }) {
  return (
    <section className="secao-painel">
      <header className="secao-painel__cabecalho">
        <h2 className="secao-painel__titulo">{titulo}</h2>
        {descricao && <p className="secao-painel__descricao">{descricao}</p>}
      </header>
      {children}
    </section>
  );
}

/** Barra de progresso acessível usada para mostrar a taxa de ocupação de cada suíte. */
function BarraOcupacao({ suite, taxa }) {
  const valor = Math.min(Math.max(Number(taxa) || 0, 0), 100);
  return (
    <div
      className="barra-progresso"
      role="progressbar"
      aria-label={`Ocupação da suíte ${suite}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(valor)}
    >
      <span style={{ width: `${valor}%` }} />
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

  const periodoHoje = inicio === hoje() && fim === hoje();
  const periodoSemana = inicio === somarDias(hoje(), -3) && fim === somarDias(hoje(), 3);

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={saudacao()}
        descricao={temOperacao ? 'Veja o que precisa de atenção na pousada hoje.' : 'Resultados financeiros da pousada.'}
        acoes={
          mostraOperacao && (
            <Link to="/checkin" className="botao botao--primario">
              Ver check-in / check-out
            </Link>
          )
        }
      >
        <p className="texto-apoio texto-apoio--pequeno">{formatarData(hoje())}</p>
      </CabecalhoPagina>

      {mostraOperacao && (
        <Secao titulo="Hoje" descricao="Situação atual da pousada. Não muda com os filtros.">
          {!temOperacao && carregando && <Carregando texto="Carregando a situação de hoje…" />}
          {temOperacao && (
          <div className="grade-hoje">
            <Indicador
              rotulo="Ocupação agora"
              valor={`${operacao.ocupacao_agora_percentual}%`}
              detalhe={`${operacao.suites_ocupadas_agora} de ${operacao.total_suites} suítes ocupadas`}
              destaque
            />
            <Cartao className="indicador">
              <span className="indicador__rotulo">Movimento de hoje</span>
              <div className="indicador__duplo">
                <div>
                  <strong className="indicador__valor">{operacao.movimento_hoje.entradas_previstas}</strong>
                  <span>entrada(s)</span>
                </div>
                <div>
                  <strong className="indicador__valor">{operacao.movimento_hoje.saidas_previstas}</strong>
                  <span>saída(s)</span>
                </div>
              </div>
              <span className="indicador__detalhe">
                {operacao.movimento_hoje.saidas_concluidas} saída(s) concluída(s)
              </span>
            </Cartao>
            <Cartao>
              <h3>Atenção nas suítes</h3>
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
        </Secao>
      )}

      <div className="barra-filtros" role="group" aria-label="Filtros do painel">
        <div className="barra-filtros__campos">
          <label className="campo campo--compacto">
            <span>Início</span>
            <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label className="campo campo--compacto">
            <span>Fim</span>
            <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
          </label>
          {mostraOperacao && (
            <>
              <Seletor
                className="campo--compacto"
                rotulo="Suíte"
                placeholder="Todas as suítes"
                opcoes={opcoesSuites}
                value={suite}
                onChange={(e) => setSuite(e.target.value)}
              />
              <Seletor
                className="campo--compacto"
                rotulo="Canal de venda"
                placeholder="Todos os canais"
                opcoes={CANAIS}
                value={canal}
                onChange={(e) => setCanal(e.target.value)}
              />
            </>
          )}
        </div>
        <div className="atalhos-chips" role="group" aria-label="Atalhos de período">
          <button
            type="button"
            className={`chip ${periodoHoje ? 'chip--ativo' : ''}`}
            aria-pressed={periodoHoje}
            onClick={() => {
              setInicio(hoje());
              setFim(hoje());
            }}
          >
            Hoje
          </button>
          <button
            type="button"
            className={`chip ${periodoSemana ? 'chip--ativo' : ''}`}
            aria-pressed={periodoSemana}
            onClick={() => {
              setInicio(somarDias(hoje(), -3));
              setFim(somarDias(hoje(), 3));
            }}
          >
            Semana
          </button>
        </div>
      </div>

      {erro && <Aviso tom="erro" titulo="Não foi possível carregar o painel">{erro}</Aviso>}
      {carregando && !dados && !mostraOperacao && <Carregando texto="Carregando indicadores…" />}

      {dados && (
        <>
          <Secao
            titulo="Caixa no período"
            descricao={`De ${formatarData(inicio)} a ${formatarData(fim)}. Só o realizado entra no resultado.`}
          >
            <div className="grade-indicadores grade-indicadores--quatro">
              <Indicador
                rotulo="Receitas recebidas"
                valor={moeda(financeiro.receitas_recebidas)}
                detalhe="Entradas de caixa"
              />
              <Indicador
                rotulo="Despesas pagas"
                valor={moeda(financeiro.despesas_pagas)}
                detalhe="Saídas de caixa"
              />
              <Indicador
                rotulo="Resultado de caixa"
                valor={moeda(financeiro.resultado_caixa)}
                detalhe="Recebidas menos pagas"
                destaque
              />
              <Indicador
                rotulo="Receitas previstas"
                valor={moeda(financeiro.receitas_previstas)}
                detalhe="A receber, fora do resultado"
              />
            </div>

            <div className="painel-duas-colunas painel-duas-colunas--grafico">
              <Cartao>
                <h3>Receitas recebidas por dia</h3>
                {financeiro.maior_recebimento_diario ? (
                  <p className="texto-apoio texto-apoio--pequeno">
                    Maior entrada: {moeda(financeiro.maior_recebimento_diario.valor)} em{' '}
                    {formatarData(financeiro.maior_recebimento_diario.data)}
                  </p>
                ) : (
                  <p className="texto-apoio texto-apoio--pequeno">Nenhuma entrada registrada neste período.</p>
                )}
                <GraficoDiario serie={financeiro.receitas_por_dia} />
              </Cartao>

              <Cartao>
                <h3>Receita por canal de venda</h3>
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
          </Secao>

          <Secao titulo="Por suíte" descricao="Desempenho de cada suíte no período selecionado.">
            <div className="grade-por-suite">
              {temOperacao && (
                <Cartao>
                  <div className="cartao-cabecalho">
                    <div>
                      <h3>Ocupação</h3>
                      <p className="texto-apoio texto-apoio--pequeno">Noites ocupadas no período.</p>
                    </div>
                    <div className="cartao-cabecalho__destaque">
                      <strong>{operacao.taxa_ocupacao_periodo}%</strong>
                      <span>
                        {operacao.noites_ocupadas} de {operacao.noites_disponiveis} noites
                      </span>
                    </div>
                  </div>
                  <ul className="lista-ocupacao">
                    {operacao.ocupacao_por_suite.map((linha) => (
                      <li key={linha.suite_id}>
                        <div className="lista-ocupacao__topo">
                          <span>{linha.suite}</span>
                          <span>
                            {linha.noites} noite(s) · <strong>{linha.taxa}%</strong>
                          </span>
                        </div>
                        <BarraOcupacao suite={linha.suite} taxa={linha.taxa} />
                      </li>
                    ))}
                  </ul>
                </Cartao>
              )}

              <Cartao>
                <h3>Rentabilidade</h3>
                <p className="texto-apoio texto-apoio--pequeno">Receitas e despesas realizadas de cada suíte.</p>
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
                          <td data-label="Resultado">
                            <strong>{moeda(linha.resultado)}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Cartao>
            </div>
          </Secao>
        </>
      )}
    </div>
  );
}
