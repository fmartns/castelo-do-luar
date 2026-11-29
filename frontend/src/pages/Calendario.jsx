/**
 * Agenda do dia por suíte: quem entra, quem sai, quem está hospedado e o estado de limpeza.
 *
 * A data pode ser trocada pelos botões Anterior e Próximo ou pelo campo de data. O
 * cálculo de disponibilidade fica no servidor; aqui só aparece o resultado.
 */
import { Link, useSearchParams } from 'react-router-dom';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, diaDaSemana, hoje, moeda, somarDias } from '../lib/formatacao.js';
import { useAuth } from '../lib/auth.jsx';
import { podeEditar } from '../lib/permissoes.js';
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
  const { dados, erro, carregando } = useConsulta(`/calendario/?data=${dia}`);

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
            Legenda: confirmada (azul), em hospedagem (verde), finalizada (cinza), limpeza ou manutenção pendente (âmbar).
          </p>
        </>
      )}
    </div>
  );
}
