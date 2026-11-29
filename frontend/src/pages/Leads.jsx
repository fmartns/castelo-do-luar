/**
 * CRM básico: acompanhamento de interessados até virarem reserva ou serem descartados.
 *
 * O lead não cria reserva sozinho, porque a disponibilidade só é confirmada no
 * calendário. A tela lembra quando retomar a conversa com o próximo contato.
 */
import { useState } from 'react';
import { api, ApiError, errosDeCampo, query } from '../lib/api.js';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData } from '../lib/formatacao.js';
import { useAuth } from '../lib/auth.jsx';
import { mascaraContato } from '../lib/mascaras.js';
import { podeEditar } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Seletor, Selo, Vazio } from '../components/ui.jsx';

const SITUACOES = [
  { valor: 'novo', rotulo: 'Novo' },
  { valor: 'em_contato', rotulo: 'Em contato' },
  { valor: 'aguarda_retorno', rotulo: 'Aguarda retorno' },
  { valor: 'convertido', rotulo: 'Convertido em reserva' },
  { valor: 'perdido', rotulo: 'Perdido' },
];

const ORIGENS = [
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'booking', rotulo: 'Booking' },
  { valor: 'airbnb', rotulo: 'Airbnb' },
  { valor: 'direto', rotulo: 'Direto' },
];

const TOM_SITUACAO = { novo: 'info', em_contato: 'info', aguarda_retorno: 'alerta', convertido: 'sucesso', perdido: 'erro' };

const VAZIO = {
  nome: '',
  contato: '',
  origem: 'direto',
  situacao: 'novo',
  suite_interesse: '',
  pessoas: '',
  entrada_prevista: '',
  saida_prevista: '',
  proximo_contato: '',
  observacoes: '',
};

/** Converte um valor ISO com fuso para o formato aceito pelo campo datetime-local. */
function paraCampoDataHora(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  const deslocado = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
  return deslocado.toISOString().slice(0, 16);
}

/** Página de leads com busca, filtros e formulário de cadastro ou edição. */
export default function Leads() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('');
  const [origem, setOrigem] = useState('');
  const { dados, erro, carregando, recarregar } = useConsulta(`/leads/${query({ q: busca.trim(), situacao, origem })}`);
  const suites = useConsulta('/suites/');
  const [formulario, setFormulario] = useState(null);
  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const podeEscrever = podeEditar(usuario, 'leads');
  const opcoesSuites = (suites.dados || []).map((s) => ({ valor: s.id, rotulo: `${s.codigo} · ${s.nome}` }));

  /** Abre o formulário em branco. */
  function novo() {
    setFormulario('novo');
    setValores(VAZIO);
    setErros({});
    setAviso(null);
  }

  /** Abre o formulário com os dados do lead escolhido. */
  function editar(lead) {
    setFormulario(lead.id);
    setValores({
      nome: lead.nome,
      contato: lead.contato,
      origem: lead.origem,
      situacao: lead.situacao,
      suite_interesse: lead.suite_interesse ? String(lead.suite_interesse) : '',
      pessoas: lead.pessoas ? String(lead.pessoas) : '',
      entrada_prevista: lead.entrada_prevista || '',
      saida_prevista: lead.saida_prevista || '',
      proximo_contato: paraCampoDataHora(lead.proximo_contato),
      observacoes: lead.observacoes || '',
    });
    setErros({});
    setAviso(null);
  }

  /** Grava o lead, convertendo os campos vazios em valores nulos aceitos pela API. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    const corpo = {
      ...valores,
      suite_interesse: valores.suite_interesse ? Number(valores.suite_interesse) : null,
      pessoas: valores.pessoas ? Number(valores.pessoas) : null,
      entrada_prevista: valores.entrada_prevista || null,
      saida_prevista: valores.saida_prevista || null,
      proximo_contato: valores.proximo_contato ? new Date(valores.proximo_contato).toISOString() : null,
    };
    try {
      if (formulario === 'novo') {
        await api.post('/leads/', corpo);
      } else {
        await api.patch(`/leads/${formulario}/`, corpo);
      }
      setFormulario(null);
      setAviso({ tom: 'sucesso', texto: 'Lead salvo com sucesso.' });
      recarregar();
    } catch (erroApi) {
      setErros(errosDeCampo(erroApi));
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível salvar o lead.' });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Leads"
        descricao="Acompanhe os interessados e saiba quando retomar a conversa."
        acoes={
          podeEscrever && (
            <Botao tamanho="grande" onClick={novo}>
              Novo lead
            </Botao>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {formulario && (
        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>{formulario === 'novo' ? 'Novo interessado' : 'Acompanhamento do lead'}</h2>
            <div className="campos-linha">
              <Campo
                rotulo="Nome"
                placeholder="Ex.: Paula Dias"
                value={valores.nome}
                onChange={(e) => setValores({ ...valores, nome: e.target.value })}
                erro={erros.nome}
                required
              />
              <Campo
                rotulo="Telefone ou e-mail"
                placeholder="Ex.: (21) 99771-2200"
                value={valores.contato}
                onChange={(e) => setValores({ ...valores, contato: mascaraContato(e.target.value) })}
                erro={erros.contato}
                required
              />
            </div>
            <div className="campos-linha">
              <Seletor
                rotulo="Origem"
                placeholder="Selecione a origem…"
                opcoes={ORIGENS}
                value={valores.origem}
                onChange={(e) => setValores({ ...valores, origem: e.target.value })}
                erro={erros.origem}
              />
              <Seletor
                rotulo="Situação"
                placeholder="Selecione a situação…"
                opcoes={SITUACOES}
                value={valores.situacao}
                onChange={(e) => setValores({ ...valores, situacao: e.target.value })}
                erro={erros.situacao}
              />
            </div>
            <div className="campos-linha">
              <Seletor
                rotulo="Suíte de interesse"
                placeholder="Selecione a suíte…"
                opcoes={opcoesSuites}
                value={valores.suite_interesse}
                onChange={(e) => setValores({ ...valores, suite_interesse: e.target.value })}
                erro={erros.suite_interesse}
              />
              <Campo
                rotulo="Pessoas"
                tipo="number"
                min="1"
                placeholder="Ex.: 2"
                value={valores.pessoas}
                onChange={(e) => setValores({ ...valores, pessoas: e.target.value })}
                erro={erros.pessoas}
              />
            </div>
            <div className="campos-linha">
              <Campo
                rotulo="Entrada prevista"
                tipo="date"
                value={valores.entrada_prevista}
                onChange={(e) => setValores({ ...valores, entrada_prevista: e.target.value })}
                erro={erros.entrada_prevista}
              />
              <Campo
                rotulo="Saída prevista"
                tipo="date"
                value={valores.saida_prevista}
                onChange={(e) => setValores({ ...valores, saida_prevista: e.target.value })}
                erro={erros.saida_prevista}
              />
            </div>
            <Campo
              rotulo="Próximo contato"
              tipo="datetime-local"
              value={valores.proximo_contato}
              onChange={(e) => setValores({ ...valores, proximo_contato: e.target.value })}
              erro={erros.proximo_contato}
              ajuda="Data e hora em que a equipe deve retomar a conversa."
            />
            <Campo
              rotulo="Observações"
              tipo="textarea"
              rows={3}
              placeholder="Ex.: pediu confirmação de vaga para o feriado"
              value={valores.observacoes}
              onChange={(e) => setValores({ ...valores, observacoes: e.target.value })}
            />
            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => setFormulario(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar lead'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      <div className="filtros">
        <Campo
          rotulo="Buscar"
          placeholder="Buscar por nome ou contato"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Seletor rotulo="Situação" placeholder="Todas as situações" opcoes={SITUACOES} value={situacao} onChange={(e) => setSituacao(e.target.value)} />
        <Seletor rotulo="Origem" placeholder="Todos os canais" opcoes={ORIGENS} value={origem} onChange={(e) => setOrigem(e.target.value)} />
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando leads…" />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhum lead encontrado">Ajuste a busca ou cadastre um novo interessado.</Vazio>}

      {dados && dados.length > 0 && (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Nome e contato</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Interesse e datas</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Próximo contato</th>
                  <th scope="col">
                    <span className="sr-only">Ação</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dados.map((lead) => (
                  <tr key={lead.id}>
                    <td data-label="Nome e contato">
                      <strong>
                        {lead.codigo} · {lead.nome}
                      </strong>
                      <span className="texto-apoio texto-apoio--pequeno">{lead.contato}</span>
                    </td>
                    <td data-label="Origem">{lead.origem_nome}</td>
                    <td data-label="Interesse e datas">
                      {lead.suite_nome || 'Sem suíte definida'}
                      {lead.pessoas ? ` · ${lead.pessoas} pessoa(s)` : ''}
                      <span className="texto-apoio texto-apoio--pequeno">
                        {lead.entrada_prevista ? `${formatarData(lead.entrada_prevista)} a ${formatarData(lead.saida_prevista)}` : 'Datas a combinar'}
                      </span>
                    </td>
                    <td data-label="Situação">
                      <Selo tom={TOM_SITUACAO[lead.situacao]}>{lead.situacao_nome}</Selo>
                    </td>
                    <td data-label="Próximo contato">
                      {lead.proximo_contato ? new Date(lead.proximo_contato).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                    </td>
                    <td data-label="Ação">
                      {podeEscrever && (
                        <button type="button" className="link-acao" onClick={() => editar(lead)}>
                          Ver lead →
                        </button>
                      )}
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
