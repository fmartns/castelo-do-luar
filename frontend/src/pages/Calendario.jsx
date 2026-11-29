/**
 * Agenda do dia por suíte: quem entra, quem sai, quem está hospedado e o estado de limpeza.
 *
 * A data pode ser trocada pelos botões Anterior e Próximo ou pelo campo de data. O
 * cálculo de disponibilidade fica no servidor; aqui só aparece o resultado. Acima dos
 * cartões, uma grade mostra a disponibilidade dos próximos dias e leva à nova reserva.
 */
import { Link, useSearchParams } from 'react-router-dom';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, diaDaSemana, hoje, moeda, somarDias } from '../lib/formatacao.js';
import { useAuth } from '../lib/auth.jsx';
import { podeEditar, podeVer } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Cartao, Selo, Vazio } from '../components/ui.jsx';

const TOM_STATUS = {
  confirmada: 'info',
  em_hospedagem: 'sucesso',
  finalizada: 'neutro',
  cancelada: 'erro',
};

const ROTULO_TIPO = {
  entrada: 'Entrada',
  saida: 'Saída',
  estadia: 'Em estadia',
};

const DIAS_DA_GRADE = 14;

const formatadorTarifa = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

/** Cabeçalho curto de uma coluna da grade, como "seg" e "26/10". */
function rotuloDoDia(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const semana = new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  return { semana, dataCurta: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}` };
}

/**
 * Grade de suítes por dia. Célula livre mostra a tarifa base e leva à nova reserva já
 * com suíte e data; célula ocupada mostra o hóspede e leva à reserva quando o perfil pode vê-la.
 */
function GradeDisponibilidade({ periodo, podeReservar, podeAbrirReserva }) {
  return (
    <Cartao className="cartao-tabela">
      <div className="grade-disp">
        <table>
          <thead>
            <tr>
              <th scope="col" className="grade-disp__suite">
                Suíte
              </th>
              {periodo.datas.map((dia) => {
                const { semana, dataCurta } = rotuloDoDia(dia);
                return (
                  <th key={dia} scope="col" className="grade-disp__dia">
                    <span>{semana}</span>
                    <strong>{dataCurta}</strong>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {periodo.suites.map((suite) => (
              <tr key={suite.id}>
                <th scope="row" className="grade-disp__suite">
                  {suite.codigo} · {suite.nome}
                  <small>{moeda(suite.tarifa_base)} / noite</small>
                </th>
                {suite.celulas.map((celula) => (
                  <td key={celula.data}>
                    <CelulaDaGrade
                      celula={celula}
                      suite={suite}
                      podeReservar={podeReservar}
                      podeAbrirReserva={podeAbrirReserva}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Cartao>
  );
}

/** Uma célula da grade: livre (com link para reservar) ou ocupada por uma reserva. */
function CelulaDaGrade({ celula, suite, podeReservar, podeAbrirReserva }) {
  if (celula.estado === 'livre') {
    const texto = formatadorTarifa.format(Number(suite.tarifa_base));
    const titulo = `${suite.codigo} · ${suite.nome} livre em ${formatarData(celula.data)}`;
    if (!podeReservar) {
      return (
        <span className="celula celula--livre" title={titulo}>
          {texto}
        </span>
      );
    }
    return (
      <Link
        to={`/reservas/nova?data=${celula.data}&suite=${suite.id}`}
        className="celula celula--livre"
        title={`${titulo}. Clique para reservar.`}
      >
        {texto}
      </Link>
    );
  }
  const primeiroNome = celula.hospede_nome.split(' ')[0];
  const titulo = `${celula.codigo} · ${celula.hospede_nome}`;
  const classe = `celula celula--${celula.estado}`;
  if (!podeAbrirReserva) {
    return (
      <span className={classe} title={titulo}>
        {primeiroNome}
      </span>
    );
  }
  return (
    <Link to={`/reservas/${celula.reserva_id}`} className={classe} title={titulo}>
      {primeiroNome}
    </Link>
  );
}

/** Texto de resumo do dia: quantas entradas, saídas e estadias existem. */
function resumoDoDia(suites) {
  const reservas = suites.flatMap((s) => s.reservas);
  const entradas = reservas.filter((r) => r.tipo === 'entrada').length;
  const saidas = reservas.filter((r) => r.tipo === 'saida').length;
  const estadias = reservas.filter((r) => r.tipo === 'estadia').length;
  return `${entradas} entrada(s), ${saidas} saída(s) e ${estadias} estadia(s) em andamento.`;
}

/** Página da agenda diária, com um cartão por suíte. */
export default function Calendario() {
  const { usuario } = useAuth();
  const [parametros, setParametros] = useSearchParams();
  const dia = parametros.get('data') || hoje();
  const { dados, erro, carregando } = useConsulta(`/calendario/?data=${dia}&dias=${DIAS_DA_GRADE}`);

  /** Troca a data exibida mantendo o restante da URL. */
  function irPara(novaData) {
    setParametros({ data: novaData });
  }

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Calendário"
        descricao="Entradas, saídas e estadias por suíte."
        acoes={
          podeEditar(usuario, 'reservas') && (
            <Link to={`/reservas/nova?data=${dia}`} className="botao botao--primario botao--grande">
              Nova reserva
            </Link>
          )
        }
      />

      <div className="navegacao-data">
        <Botao variante="secundario" onClick={() => irPara(somarDias(dia, -1))}>
          Anterior
        </Botao>
        <label className="campo campo--data">
          <span>Data da agenda</span>
          <input type="date" value={dia} onChange={(e) => irPara(e.target.value)} />
        </label>
        <Botao variante="secundario" onClick={() => irPara(somarDias(dia, 1))}>
          Próximo
        </Botao>
        <Botao variante="secundario" onClick={() => irPara(hoje())}>
          Hoje
        </Botao>
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Montando a agenda do dia…" />}

      {dados && (
        <>
          <Cartao className="resumo-dia">
            <strong>{diaDaSemana(dia)}</strong>
            <p>{resumoDoDia(dados.suites)}</p>
          </Cartao>

          <section className="secao-painel">
            <h2>Disponibilidade nos próximos {DIAS_DA_GRADE} dias</h2>
            <p className="texto-apoio texto-apoio--pequeno">
              Células livres mostram a tarifa base por noite. Clique em uma para iniciar a reserva.
            </p>
            <GradeDisponibilidade
              periodo={dados.periodo}
              podeReservar={podeEditar(usuario, 'reservas')}
              podeAbrirReserva={podeVer(usuario, 'reservas')}
            />
          </section>

          <h2>Agenda do dia</h2>
          <div className="grade-suites">
            {dados.suites.map((suite) => (
              <Cartao key={suite.id} className="cartao-suite">
                <div className="cartao-suite__topo">
                  <div>
                    <h2>
                      {suite.codigo} · {suite.nome}
                    </h2>
                    <p className="texto-apoio texto-apoio--pequeno">
                      Até {suite.capacidade} pessoas · {moeda(suite.tarifa_base)} / noite
                    </p>
                  </div>
                  {suite.ocupada_agora ? <Selo tom="sucesso">Ocupada agora</Selo> : null}
                </div>

                {suite.reservas.length === 0 ? (
                  <Selo tom="neutro">Sem reservas neste dia</Selo>
                ) : (
                  <ul className="lista-reservas-dia">
                    {suite.reservas.map((reserva) => (
                      <li key={reserva.id}>
                        <div>
                          <strong>{reserva.hospede_nome}</strong>
                          <span className="texto-apoio texto-apoio--pequeno">
                            {reserva.codigo} · {ROTULO_TIPO[reserva.tipo]} · {formatarData(reserva.entrada)} a{' '}
                            {formatarData(reserva.saida)}
                          </span>
                        </div>
                        <Selo tom={TOM_STATUS[reserva.status] || 'neutro'}>
                          {reserva.status === 'em_hospedagem' ? 'Em hospedagem' : reserva.status === 'confirmada' ? 'Confirmada' : 'Finalizada'}
                        </Selo>
                        <Link to={`/reservas/${reserva.id}`} className="link-acao">
                          Ver reserva →
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="cartao-suite__estados">
                  <Selo tom={suite.limpeza === 'limpa' ? 'sucesso' : 'alerta'}>
                    Limpeza: {suite.limpeza === 'limpa' ? 'limpa' : 'pendente'}
                  </Selo>
                  {suite.manutencao === 'em_andamento' && <Selo tom="alerta">Manutenção em andamento</Selo>}
                </div>
              </Cartao>
            ))}
          </div>

          {dados.suites.length === 0 && <Vazio titulo="Nenhuma suíte cadastrada" />}
          <p className="legenda">
            Legenda: livre (borda tracejada), confirmada (azul), em hospedagem (verde), finalizada (cinza), limpeza ou manutenção pendente (âmbar).
          </p>
        </>
      )}
    </div>
  );
}
