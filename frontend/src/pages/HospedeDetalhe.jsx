/**
 * Página do hóspede com os dados de contato e o histórico de estadias.
 *
 * O histórico lista todas as reservas do hóspede, da mais recente para a mais antiga.
 * Só as estadias finalizadas entram na contagem de estadias e noites realizadas.
 */
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData } from '../lib/formatacao.js';
import { podeVer } from '../lib/permissoes.js';
import { Aviso, CabecalhoPagina, Carregando, Cartao, Dado, Indicador, Selo, Vazio } from '../components/ui.jsx';

const TOM_STATUS = {
  confirmada: 'info',
  em_hospedagem: 'sucesso',
  finalizada: 'neutro',
  cancelada: 'erro',
};

/** Mostra o cadastro do hóspede e a tabela de estadias com atalho para cada reserva. */
export default function HospedeDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { dados, erro, carregando } = useConsulta(`/hospedes/${id}/estadias/`);
  const podeAbrirReserva = podeVer(usuario, 'reservas');

  if (carregando && !dados) return <Carregando texto="Carregando o histórico do hóspede…" />;
  if (erro) {
    return (
      <div className="pagina">
        <Aviso tom="erro" titulo="Hóspede não encontrado">
          {erro}
        </Aviso>
        <Link to="/hospedes">Voltar aos hóspedes</Link>
      </div>
    );
  }

  const { hospede, resumo, estadias } = dados;

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={hospede.nome}
        descricao={`Hóspede ${hospede.codigo} · histórico de estadias na pousada.`}
        acoes={
          <Link to="/hospedes" className="botao botao--secundario">
            Voltar aos hóspedes
          </Link>
        }
      />

      <Cartao>
        <h2>Contato</h2>
        <div className="grade-dados">
          <Dado rotulo="CPF ou documento">{hospede.documento || '—'}</Dado>
          <Dado rotulo="Telefone">{hospede.telefone || '—'}</Dado>
          <Dado rotulo="E-mail">{hospede.email || '—'}</Dado>
        </div>
        {hospede.observacoes && <p className="observacoes">{hospede.observacoes}</p>}
      </Cartao>

      <div className="grade-indicadores grade-indicadores--quatro">
        <Indicador rotulo="Estadias realizadas" valor={resumo.estadias_realizadas} detalhe="Reservas finalizadas" />
        <Indicador rotulo="Noites hospedado" valor={resumo.noites_realizadas} detalhe="Somando as estadias realizadas" />
        <Indicador rotulo="Próximas reservas" valor={resumo.proximas} detalhe="Confirmadas, ainda sem check-in" />
        <Indicador rotulo="Canceladas" valor={resumo.canceladas} detalhe="Não entram nas contagens" />
      </div>

      <h2>Estadias</h2>
      {estadias.length === 0 ? (
        <Vazio titulo="Nenhuma estadia registrada">As reservas deste hóspede aparecem aqui.</Vazio>
      ) : (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Reserva</th>
                  <th scope="col">Suíte</th>
                  <th scope="col">Período</th>
                  <th scope="col">Noites</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Status</th>
                  {podeAbrirReserva && (
                    <th scope="col">
                      <span className="sr-only">Ação</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {estadias.map((estadia) => (
                  <tr key={estadia.id}>
                    <td data-label="Reserva">{estadia.codigo}</td>
                    <td data-label="Suíte">
                      {estadia.suite_codigo} · {estadia.suite_nome}
                    </td>
                    <td data-label="Período">
                      {formatarData(estadia.entrada)} a {formatarData(estadia.saida)}
                    </td>
                    <td data-label="Noites">{estadia.noites}</td>
                    <td data-label="Origem">{estadia.origem_nome}</td>
                    <td data-label="Status">
                      <Selo tom={TOM_STATUS[estadia.status] || 'neutro'}>{estadia.status_nome}</Selo>
                    </td>
                    {podeAbrirReserva && (
                      <td data-label="Ação">
                        <Link to={`/reservas/${estadia.id}`} className="link-acao">
                          Ver reserva →
                        </Link>
                      </td>
                    )}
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
