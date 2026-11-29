/**
 * Inventário de suítes: ocupação, limpeza e manutenção como estados independentes.
 *
 * O gestor cadastra e edita suítes. A operação só altera limpeza e manutenção, e a
 * recepção apenas consulta. Os botões aparecem conforme o nível de cada perfil.
 */
import { useState } from 'react';
import { api, ApiError, errosDeCampo } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { moeda } from '../lib/formatacao.js';
import { podeEditar, temNivel } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Selo, Vazio } from '../components/ui.jsx';

const VAZIO = { codigo: '', nome: '', capacidade: '2', tarifa_base: '', descricao: '' };

/** Página de suítes com cards de estado e formulário de cadastro para o gestor. */
export default function Suites() {
  const { usuario } = useAuth();
  const { dados, erro, carregando, recarregar } = useConsulta('/suites/');
  const [formulario, setFormulario] = useState(null);
  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [ocupadoId, setOcupadoId] = useState(null);

  const gestor = podeEditar(usuario, 'suites');
  const podeEstados = temNivel(usuario, 'suites', ['completo', 'estados']);

  /** Abre o formulário vazio de nova suíte. */
  function nova() {
    setFormulario('nova');
    setValores(VAZIO);
    setErros({});
    setAviso(null);
  }

  /** Abre o formulário preenchido com a suíte escolhida. */
  function editar(suite) {
    setFormulario(suite.id);
    setValores({
      codigo: suite.codigo,
      nome: suite.nome,
      capacidade: String(suite.capacidade),
      tarifa_base: String(suite.tarifa_base),
      descricao: suite.descricao || '',
    });
    setErros({});
    setAviso(null);
  }

  /** Grava a suíte nova ou alterada. Nome e número duplicados voltam como erro no campo. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    try {
      if (formulario === 'nova') {
        await api.post('/suites/', valores);
      } else {
        await api.patch(`/suites/${formulario}/`, valores);
      }
      setAviso({ tom: 'sucesso', texto: 'Suíte salva com sucesso.' });
      setFormulario(null);
      recarregar();
    } catch (erro) {
      setErros(errosDeCampo(erro));
      setAviso({ tom: 'erro', texto: erro instanceof ApiError ? erro.message : 'Não foi possível salvar a suíte.' });
    } finally {
      setSalvando(false);
    }
  }

  /** Muda limpeza ou manutenção da suíte pelo endpoint de estado. */
  async function mudarEstado(suite, corpo) {
    setOcupadoId(suite.id);
    setAviso(null);
    try {
      await api.post(`/suites/${suite.id}/estado/`, corpo);
      recarregar();
    } catch (erroApi) {
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível atualizar.' });
    } finally {
      setOcupadoId(null);
    }
  }

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Suítes"
        descricao="Ocupação, limpeza e manutenção são estados independentes."
        acoes={
          gestor && (
            <Botao tamanho="grande" onClick={nova}>
              Nova suíte
            </Botao>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {formulario && gestor && (
        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>{formulario === 'nova' ? 'Cadastrar suíte' : 'Editar suíte'}</h2>
            <div className="campos-linha">
              <Campo
                rotulo="Número"
                placeholder="Ex.: 05"
                value={valores.codigo}
                onChange={(e) => setValores({ ...valores, codigo: e.target.value })}
                erro={erros.codigo}
                required
              />
              <Campo
                rotulo="Nome da suíte"
                placeholder="Ex.: Aurora"
                value={valores.nome}
                onChange={(e) => setValores({ ...valores, nome: e.target.value })}
                erro={erros.nome}
                required
              />
            </div>
            <div className="campos-linha">
              <Campo
                rotulo="Capacidade (pessoas)"
                tipo="number"
                min="1"
                placeholder="Ex.: 2"
                value={valores.capacidade}
                onChange={(e) => setValores({ ...valores, capacidade: e.target.value })}
                erro={erros.capacidade}
                required
              />
              <Campo
                rotulo="Tarifa base por noite (R$)"
                tipo="number"
                min="0"
                step="0.01"
                placeholder="Ex.: 280.00"
                value={valores.tarifa_base}
                onChange={(e) => setValores({ ...valores, tarifa_base: e.target.value })}
                erro={erros.tarifa_base}
                required
              />
            </div>
            <Campo
              rotulo="Descrição"
              tipo="textarea"
              rows={3}
              placeholder="Ex.: cama de casal, varanda e vista para o jardim"
              value={valores.descricao}
              onChange={(e) => setValores({ ...valores, descricao: e.target.value })}
            />
            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => setFormulario(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar suíte'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando suítes…" />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhuma suíte cadastrada">Use “Nova suíte” para começar.</Vazio>}

      {dados && dados.length > 0 && (
        <div className="grade-suites">
          {dados.map((suite) => (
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
              </div>
              {suite.descricao && <p className="texto-apoio">{suite.descricao}</p>}

              <dl className="estados-suite">
                <div>
                  <dt>Ocupação</dt>
                  <dd>
                    <Selo tom={suite.ocupacao === 'ocupada' ? 'sucesso' : 'neutro'}>
                      {suite.ocupacao === 'ocupada' ? 'Ocupada' : 'Vazia'}
                    </Selo>
                  </dd>
                </div>
                <div>
                  <dt>Limpeza</dt>
                  <dd>
                    <Selo tom={suite.limpeza === 'limpa' ? 'sucesso' : 'alerta'}>{suite.limpeza_nome}</Selo>
                  </dd>
                </div>
                <div>
                  <dt>Manutenção</dt>
                  <dd>
                    <Selo tom={suite.manutencao === 'em_andamento' ? 'alerta' : 'neutro'}>{suite.manutencao_nome}</Selo>
                  </dd>
                </div>
              </dl>

              {podeEstados && (
                <div className="acoes-estado">
                  {suite.limpeza === 'pendente' ? (
                    <Botao
                      variante="secundario"
                      disabled={ocupadoId === suite.id || suite.ocupacao === 'ocupada'}
                      onClick={() => mudarEstado(suite, { limpeza: 'limpa' })}
                    >
                      Marcar como limpa
                    </Botao>
                  ) : (
                    <Botao
                      variante="fantasma"
                      disabled={ocupadoId === suite.id}
                      onClick={() => mudarEstado(suite, { limpeza: 'pendente' })}
                    >
                      Marcar limpeza pendente
                    </Botao>
                  )}
                </div>
              )}

              {gestor && (
                <div className="acoes-estado">
                  <Botao
                    variante="fantasma"
                    disabled={ocupadoId === suite.id}
                    onClick={() =>
                      mudarEstado(suite, {
                        manutencao: suite.manutencao === 'em_andamento' ? 'sem_manutencao' : 'em_andamento',
                      })
                    }
                  >
                    {suite.manutencao === 'em_andamento' ? 'Encerrar manutenção' : 'Bloquear por manutenção'}
                  </Botao>
                  <button type="button" className="link-acao" onClick={() => editar(suite)}>
                    Ver e editar suíte →
                  </button>
                </div>
              )}
            </Cartao>
          ))}
        </div>
      )}
    </div>
  );
}
