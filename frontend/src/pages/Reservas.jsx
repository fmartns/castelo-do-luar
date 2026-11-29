/**
 * Lista de reservas com busca, filtros por status, origem e período.
 *
 * Em telas pequenas a tabela vira blocos empilhados, graças aos atributos data-label.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { query } from '../lib/api.js';
import { data as formatarData, moeda } from '../lib/formatacao.js';
import { podeEditar } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Campo, Cartao, Seletor, Selo, Vazio } from '../components/ui.jsx';

const TOM_STATUS = {
  confirmada: 'info',
  em_hospedagem: 'sucesso',
  finalizada: 'neutro',
  cancelada: 'erro',
};

const STATUS = [
  { valor: 'confirmada', rotulo: 'Confirmada' },
  { valor: 'em_hospedagem', rotulo: 'Em hospedagem' },
  { valor: 'finalizada', rotulo: 'Finalizada' },
  { valor: 'cancelada', rotulo: 'Cancelada' },
];

const ORIGENS = [
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'booking', rotulo: 'Booking' },
  { valor: 'airbnb', rotulo: 'Airbnb' },
  { valor: 'direto', rotulo: 'Direto' },
];

/** Página de listagem de reservas com filtros combinados. */
export default function Reservas() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('');
  const [origem, setOrigem] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  const url = `/reservas/${query({ q: busca.trim(), status, origem, inicio, fim })}`;
  const { dados, erro, carregando, recarregar } = useConsulta(url);

  const limpar = () => {
    setBusca('');
    setStatus('');
    setOrigem('');
    setInicio('');
    setFim('');
  };

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Reservas"
        descricao="Consulte e gerencie as estadias da pousada."
        acoes={
          podeEditar(usuario, 'reservas') && (
            <Link to="/reservas/nova" className="botao botao--primario botao--grande">
              Nova reserva
            </Link>
          )
        }
      />

      <div className="filtros">
        <Campo
          rotulo="Buscar"
          placeholder="Buscar por hóspede ou suíte"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Seletor rotulo="Situação" placeholder="Todas as situações" opcoes={STATUS} value={status} onChange={(e) => setStatus(e.target.value)} />
        <Seletor rotulo="Origem" placeholder="Todas as origens" opcoes={ORIGENS} value={origem} onChange={(e) => setOrigem(e.target.value)} />
        <label className="campo">
          <span>Estadia a partir de</span>
          <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </label>
        <label className="campo">
          <span>Estadia até</span>
          <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
        <Botao variante="fantasma" onClick={limpar}>
          Limpar filtros
        </Botao>
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando reservas…" />}

      {dados && dados.length === 0 && (
        <Vazio titulo="Nenhuma reserva encontrada">Ajuste os filtros ou cadastre a primeira reserva.</Vazio>
      )}

      {dados && dados.length > 0 && (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Hóspede</th>
                  <th scope="col">Suíte</th>
                  <th scope="col">Período</th>
                  <th scope="col">Pessoas</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Total</th>
                  <th scope="col">Situação</th>
                  <th scope="col">
                    <span className="sr-only">Ação</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dados.map((reserva) => (
                  <tr key={reserva.id}>
                    <td data-label="Código">{reserva.codigo}</td>
                    <td data-label="Hóspede">
                      <strong>{reserva.hospede_nome}</strong>
                    </td>
                    <td data-label="Suíte">{reserva.suite_codigo} · {reserva.suite_nome}</td>
                    <td data-label="Período">
                      {formatarData(reserva.entrada)} a {formatarData(reserva.saida)}
                      <span className="texto-apoio texto-apoio--pequeno"> · {reserva.noites} noite(s)</span>
                    </td>
                    <td data-label="Pessoas">{reserva.pessoas}</td>
                    <td data-label="Origem">{reserva.origem_nome}</td>
                    <td data-label="Total">{moeda(reserva.total)}</td>
                    <td data-label="Situação">
                      <Selo tom={TOM_STATUS[reserva.status] || 'neutro'}>{reserva.status_nome}</Selo>
                    </td>
                    <td data-label="Ação">
                      <Link to={`/reservas/${reserva.id}`} className="link-acao">
                        Ver reserva →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      <button type="button" className="botao botao--fantasma" onClick={recarregar}>
        Atualizar lista
      </button>
    </div>
  );
}
