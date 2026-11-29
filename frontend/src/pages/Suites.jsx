/**
 * Inventário de suítes: ocupação, limpeza e manutenção como estados independentes.
 *
 * O gestor cadastra e edita suítes em páginas próprias. A operação só altera limpeza e
 * manutenção, e a recepção apenas consulta. Os botões aparecem conforme o nível de cada perfil.
 */
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { moeda } from '../lib/formatacao.js';
import { podeEditar, temNivel } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Carregando, Cartao, Selo, Vazio } from '../components/ui.jsx';

/** Página de suítes com cards de estado e acesso às páginas de cadastro e edição para o gestor. */
export default function Suites() {
  const { usuario } = useAuth();
  const { dados, erro, carregando, recarregar } = useConsulta('/suites/');
  const localizacao = useLocation();
  const navigate = useNavigate();
  const [aviso, setAviso] = useState(() =>
    localizacao.state?.aviso ? { tom: 'sucesso', texto: localizacao.state.aviso } : null,
  );
  const [ocupadoId, setOcupadoId] = useState(null);

  const gestor = podeEditar(usuario, 'suites');
  const podeEstados = temNivel(usuario, 'suites', ['completo', 'estados']);

  // A mensagem vinda da página de edição aparece uma vez e não volta ao recarregar a tela.
  useEffect(() => {
    if (localizacao.state?.aviso) navigate(localizacao.pathname, { replace: true, state: null });
  }, [localizacao, navigate]);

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
            <Link to="/suites/nova" className="botao botao--primario botao--grande">
              Nova suíte
            </Link>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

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
                  <Link to={`/suites/${suite.id}/editar`} className="link-acao">
                    Ver e editar suíte →
                  </Link>
                </div>
              )}
            </Cartao>
          ))}
        </div>
      )}
    </div>
  );
}
