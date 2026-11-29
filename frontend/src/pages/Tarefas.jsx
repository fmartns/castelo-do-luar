/**
 * Tarefas de limpeza e manutenção: a operação inicia e conclui, o gestor cria novas.
 *
 * Cada conclusão atualiza a suíte no servidor (limpa, sem manutenção), por isso a
 * lista é recarregada depois de cada ação.
 */
import { useState } from 'react';
import { api, ApiError, errosDeCampo, query } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { dataHora } from '../lib/formatacao.js';
import { podeEditar, temNivel } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Seletor, Selo, Vazio } from '../components/ui.jsx';

const TOM_STATUS = { pendente: 'alerta', em_andamento: 'info', concluida: 'sucesso' };

/** Página de tarefas com filtros, ações de iniciar e concluir e criação pelo gestor. */
export default function Tarefas() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('');
  const url = `/tarefas/${query({ q: busca.trim(), status })}`;
  const { dados, erro, carregando, recarregar } = useConsulta(url);
  const suites = useConsulta('/suites/');
  const [ocupadoId, setOcupadoId] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [novaAberta, setNovaAberta] = useState(false);
  const [nova, setNova] = useState({ tipo: '', suite: '', descricao: '' });
  const [errosNova, setErrosNova] = useState({});
  const [salvandoNova, setSalvandoNova] = useState(false);

  const podeIniciar = temNivel(usuario, 'tarefas', ['completo', 'iniciar']);
  const podeCriar = podeEditar(usuario, 'tarefas');

  /** Executa a transição (iniciar ou concluir) da tarefa informada. */
  async function acionar(tarefa, acao) {
    setOcupadoId(tarefa.id);
    setAviso(null);
    try {
      await api.post(`/tarefas/${tarefa.id}/${acao}/`);
      setAviso({ tom: 'sucesso', texto: acao === 'iniciar' ? 'Tarefa iniciada.' : 'Tarefa concluída e suíte atualizada.' });
      recarregar();
      suites.recarregar();
    } catch (erroApi) {
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível atualizar a tarefa.' });
    } finally {
      setOcupadoId(null);
    }
  }

  /** Cria uma tarefa manual de limpeza ou manutenção (somente gestor). */
  async function criar(evento) {
    evento.preventDefault();
    setSalvandoNova(true);
    setErrosNova({});
    try {
      await api.post('/tarefas/', { ...nova, suite: Number(nova.suite) });
      setNova({ tipo: '', suite: '', descricao: '' });
      setNovaAberta(false);
      setAviso({ tom: 'sucesso', texto: 'Tarefa criada.' });
      recarregar();
      suites.recarregar();
    } catch (erroApi) {
      setErrosNova(errosDeCampo(erroApi));
      if (!Object.keys(errosDeCampo(erroApi)).length) {
        setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível criar a tarefa.' });
      }
    } finally {
      setSalvandoNova(false);
    }
  }

  const opcoesSuites = (suites.dados || []).map((s) => ({ valor: s.id, rotulo: `${s.codigo} · ${s.nome}` }));

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Tarefas da equipe"
        descricao="Organize a limpeza e a manutenção sem perder nenhuma pendência."
        acoes={
          podeCriar && (
            <Botao tamanho="grande" onClick={() => setNovaAberta((v) => !v)}>
              {novaAberta ? 'Fechar' : 'Nova tarefa'}
            </Botao>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {novaAberta && podeCriar && (
        <Cartao>
          <form onSubmit={criar} noValidate className="formulario">
            <h2>Nova tarefa</h2>
            <div className="campos-linha">
              <Seletor
                rotulo="Tipo"
                placeholder="Selecione o tipo…"
                opcoes={[
                  { valor: 'limpeza', rotulo: 'Limpeza' },
                  { valor: 'manutencao', rotulo: 'Manutenção' },
                ]}
                value={nova.tipo}
                onChange={(e) => setNova({ ...nova, tipo: e.target.value })}
                erro={errosNova.tipo}
                required
              />
              <Seletor
                rotulo="Suíte"
                placeholder="Selecione a suíte…"
                opcoes={opcoesSuites}
                value={nova.suite}
                onChange={(e) => setNova({ ...nova, suite: e.target.value })}
                erro={errosNova.suite}
                required
              />
            </div>
            <Campo
              rotulo="Descrição"
              placeholder="Ex.: troca de torneira do banheiro"
              value={nova.descricao}
              onChange={(e) => setNova({ ...nova, descricao: e.target.value })}
              erro={errosNova.descricao}
              required
            />
            <div className="acoes-formulario">
              <Botao type="submit" disabled={salvandoNova}>
                {salvandoNova ? 'Criando…' : 'Criar tarefa'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      <div className="filtros">
        <Campo
          rotulo="Buscar"
          placeholder="Buscar suíte ou tarefa"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Seletor
          rotulo="Situação"
          placeholder="Todas as situações"
          opcoes={[
            { valor: 'pendente', rotulo: 'Pendente' },
            { valor: 'em_andamento', rotulo: 'Em andamento' },
            { valor: 'concluida', rotulo: 'Concluída' },
          ]}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        />
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando tarefas…" />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhuma tarefa encontrada">Não há pendências com estes filtros.</Vazio>}

      {dados && dados.length > 0 && (
        <div className="grade-tarefas">
          {dados.map((tarefa) => (
            <Cartao key={tarefa.id} className="cartao-tarefa">
              <div className="cartao-tarefa__topo">
                <div>
                  <h2>
                    {tarefa.tipo_nome} · {tarefa.suite_nome}
                  </h2>
                  <p className="texto-apoio texto-apoio--pequeno">
                    {tarefa.suite_codigo} · {tarefa.descricao}
                  </p>
                </div>
                <Selo tom={TOM_STATUS[tarefa.status]}>{tarefa.status_nome}</Selo>
              </div>
              <p>
                <span className="texto-apoio">Responsável</span> <strong>{tarefa.responsavel_nome || 'Ainda não iniciada'}</strong>
              </p>
              {tarefa.iniciada_em && (
                <p className="texto-apoio texto-apoio--pequeno">Início: {dataHora(tarefa.iniciada_em)}</p>
              )}
              {podeIniciar && tarefa.status === 'pendente' && (
                <Botao disabled={ocupadoId === tarefa.id} onClick={() => acionar(tarefa, 'iniciar')} tamanho="grande">
                  {ocupadoId === tarefa.id ? 'Iniciando…' : `Abrir e iniciar ${tarefa.tipo_nome.toLowerCase()}`}
                </Botao>
              )}
              {podeIniciar && tarefa.status === 'em_andamento' && (
                <Botao
                  variante="secundario"
                  disabled={ocupadoId === tarefa.id}
                  onClick={() => acionar(tarefa, 'concluir')}
                  tamanho="grande"
                >
                  {ocupadoId === tarefa.id ? 'Concluindo…' : `Concluir ${tarefa.tipo_nome.toLowerCase()}`}
                </Botao>
              )}
            </Cartao>
          ))}
        </div>
      )}
    </div>
  );
}
