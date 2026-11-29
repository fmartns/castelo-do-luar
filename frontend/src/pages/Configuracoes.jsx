/**
 * Configurações da pousada: dados gerais, equipe e perfis, matriz de permissões e canais.
 *
 * Somente o gestor acessa esta área. A sincronização com Booking e Airbnb é
 * simulada no protótipo e a tela deixa isso explícito para quem usa.
 */
import { useState } from 'react';
import { api, ApiError, errosDeCampo } from '../lib/api.js';
import { useConsulta } from '../lib/hooks.js';
import { dataHora } from '../lib/formatacao.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Seletor, Selo, Vazio } from '../components/ui.jsx';

const ABAS = [
  { id: 'pousada', rotulo: 'Pousada' },
  { id: 'usuarios', rotulo: 'Usuários' },
  { id: 'permissoes', rotulo: 'Permissões' },
  { id: 'canais', rotulo: 'Canais' },
];

const PERFIS = [
  { valor: 'gestor', rotulo: 'Gestor' },
  { valor: 'recepcao', rotulo: 'Recepção' },
  { valor: 'operacao', rotulo: 'Operação' },
  { valor: 'financeiro', rotulo: 'Financeiro' },
];

const NIVEL_ROTULO = {
  completo: 'Completo',
  consultar: 'Consultar',
  estados: 'Só estados',
  iniciar: 'Iniciar e concluir',
  somente_financeiro: 'Só financeiro',
  sem: 'Sem acesso',
};

const VAZIO_USUARIO = { nome: '', email: '', perfil: '', senha: '', ativo: true };

/** Aba com os dados fixos da pousada, conforme a análise de requisitos. */
function AbaPousada() {
  return (
    <Cartao>
      <h2>Castelo do Luar</h2>
      <dl className="grade-dados-texto">
        <div>
          <dt>Endereço</dt>
          <dd>Avelino João Reis, 212 · Centro · Penha/SC · CEP 88385-000</dd>
        </div>
        <div>
          <dt>Telefone</dt>
          <dd>(47) 99109-1102</dd>
        </div>
        <div>
          <dt>Horários</dt>
          <dd>Entrada a partir das 14:00 · Saída até as 11:00</dd>
        </div>
      </dl>
    </Cartao>
  );
}

/** Aba de usuários: lista a equipe e permite cadastrar ou alterar acessos. */
function AbaUsuarios() {
  const { dados, erro, carregando, recarregar } = useConsulta('/configuracoes/usuarios/');
  const [formulario, setFormulario] = useState(null);
  const [valores, setValores] = useState(VAZIO_USUARIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);

  /** Abre o formulário para um novo usuário. */
  function novo() {
    setFormulario('novo');
    setValores(VAZIO_USUARIO);
    setErros({});
    setAviso(null);
  }

  /** Abre o formulário com os dados do usuário escolhido, sem a senha atual. */
  function editar(usuario) {
    setFormulario(usuario.id);
    setValores({ nome: usuario.nome, email: usuario.email, perfil: usuario.perfil, senha: '', ativo: usuario.ativo });
    setErros({});
    setAviso(null);
  }

  /** Salva o usuário. Na edição, a senha só é enviada se for preenchida. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    const corpo = { ...valores };
    if (formulario !== 'novo' && !corpo.senha) delete corpo.senha;
    try {
      if (formulario === 'novo') {
        await api.post('/configuracoes/usuarios/', corpo);
      } else {
        await api.patch(`/configuracoes/usuarios/${formulario}/`, corpo);
      }
      setFormulario(null);
      setAviso({ tom: 'sucesso', texto: 'Usuário salvo. No primeiro acesso, ele configura o segundo fator.' });
      recarregar();
    } catch (erroApi) {
      setErros(errosDeCampo(erroApi));
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="stack">
      <div className="acoes-formulario">
        <Botao onClick={novo}>Novo usuário</Botao>
      </div>
      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {formulario && (
        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>{formulario === 'novo' ? 'Cadastrar usuário' : 'Editar usuário'}</h2>
            <div className="campos-linha">
              <Campo
                rotulo="Nome"
                placeholder="Ex.: Marina Alves"
                value={valores.nome}
                onChange={(e) => setValores({ ...valores, nome: e.target.value })}
                erro={erros.nome}
                required
              />
              <Campo
                rotulo="E-mail de acesso"
                tipo="email"
                placeholder="Ex.: marina@castelodoluar.com.br"
                value={valores.email}
                onChange={(e) => setValores({ ...valores, email: e.target.value })}
                erro={erros.email}
                required
              />
            </div>
            <div className="campos-linha">
              <Seletor
                rotulo="Perfil"
                placeholder="Selecione o perfil…"
                opcoes={PERFIS}
                value={valores.perfil}
                onChange={(e) => setValores({ ...valores, perfil: e.target.value })}
                erro={erros.perfil}
                required
              />
              <Campo
                rotulo={formulario === 'novo' ? 'Senha inicial' : 'Nova senha (opcional)'}
                tipo="password"
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
                value={valores.senha}
                onChange={(e) => setValores({ ...valores, senha: e.target.value })}
                erro={erros.senha}
                ajuda={formulario === 'novo' ? 'Compartilhe a senha somente com a pessoa usuária.' : 'Deixe em branco para manter a senha atual.'}
                required={formulario === 'novo'}
              />
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={valores.ativo} onChange={(e) => setValores({ ...valores, ativo: e.target.checked })} />
              Acesso ativo
            </label>
            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => setFormulario(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar usuário'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando a equipe…" />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhum usuário cadastrado" />}

      {dados && dados.length > 0 && (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Perfil</th>
                  <th scope="col">Segundo fator</th>
                  <th scope="col">Acesso</th>
                  <th scope="col">
                    <span className="sr-only">Ação</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dados.map((usuario) => (
                  <tr key={usuario.id}>
                    <td data-label="Nome">
                      <strong>{usuario.nome}</strong>
                    </td>
                    <td data-label="E-mail">{usuario.email}</td>
                    <td data-label="Perfil">{usuario.perfil_nome}</td>
                    <td data-label="Segundo fator">
                      <Selo tom={usuario.totp_ativo ? 'sucesso' : 'alerta'}>
                        {usuario.totp_ativo ? 'Configurado' : 'Pendente'}
                      </Selo>
                    </td>
                    <td data-label="Acesso">
                      <Selo tom={usuario.ativo ? 'sucesso' : 'erro'}>{usuario.ativo ? 'Ativo' : 'Desativado'}</Selo>
                    </td>
                    <td data-label="Ação">
                      <button type="button" className="link-acao" onClick={() => editar(usuario)}>
                        Editar →
                      </button>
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

/** Aba somente leitura com a matriz de permissões por perfil. */
function AbaPermissoes() {
  const { dados, erro, carregando } = useConsulta('/configuracoes/permissoes/');
  if (erro) return <Aviso tom="erro">{erro}</Aviso>;
  if (carregando && !dados) return <Carregando texto="Carregando permissões…" />;
  if (!dados) return null;

  return (
    <Cartao className="cartao-tabela">
      <p className="texto-apoio">
        Matriz aplicada pelo servidor em cada requisição. Valores de hospedagem são visíveis à recepção no atendimento.
        Lançamentos financeiros e resultado de caixa são restritos ao gestor e ao financeiro.
      </p>
      <div className="tabela-responsiva">
        <table>
          <thead>
            <tr>
              <th scope="col">Área</th>
              {dados.perfis.map((perfil) => (
                <th scope="col" key={perfil.chave}>
                  {perfil.nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dados.areas.map((area) => (
              <tr key={area.chave}>
                <td data-label="Área">
                  <strong>{area.nome}</strong>
                </td>
                {dados.perfis.map((perfil) => (
                  <td key={perfil.chave} data-label={perfil.nome}>
                    {NIVEL_ROTULO[perfil.niveis[area.chave]] || perfil.niveis[area.chave]}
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

/** Aba de canais de venda, com sincronização simulada e histórico. */
function AbaCanais() {
  const { dados, erro, carregando, recarregar } = useConsulta('/configuracoes/canais/');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);

  /** Solicita uma sincronização simulada para o canal escolhido. */
  async function sincronizar(canal) {
    setOcupado(true);
    setAviso(null);
    try {
      await api.post('/configuracoes/canais/', { canal });
      setAviso({ tom: 'sucesso', texto: 'Sincronização simulada registrada no histórico.' });
      recarregar();
    } catch (erroApi) {
      setAviso({ tom: 'erro', texto: erroApi instanceof ApiError ? erroApi.message : 'Não foi possível sincronizar.' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="stack">
      <Aviso tom="info" titulo="Integração simulada no protótipo">
        A integração real com Booking e Airbnb depende de credenciais e documentação dos parceiros. Nesta versão a
        sincronização é registrada, mas nenhuma reserva externa é importada.
      </Aviso>
      <div className="acoes-formulario">
        <Botao disabled={ocupado} onClick={() => sincronizar('booking')}>
          Sincronizar Booking (simulado)
        </Botao>
        <Botao variante="secundario" disabled={ocupado} onClick={() => sincronizar('airbnb')}>
          Sincronizar Airbnb (simulado)
        </Botao>
      </div>
      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando />}
      {dados && dados.length === 0 && <Vazio titulo="Nenhuma sincronização registrada" />}
      {dados && dados.length > 0 && (
        <Cartao>
          <h2>Histórico</h2>
          <ul className="lista-simples">
            {dados.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.canal_nome}</strong> · {dataHora(item.criada_em)}
                  <span className="texto-apoio texto-apoio--pequeno"> {item.mensagem}</span>
                </span>
                {item.simulada && <Selo tom="alerta">Simulada</Selo>}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </div>
  );
}

/** Página de configurações com abas, todas restritas ao gestor pelo servidor. */
export default function Configuracoes() {
  const [aba, setAba] = useState('pousada');
  return (
    <div className="pagina">
      <CabecalhoPagina titulo="Configurações" descricao="Dados da pousada, equipe, permissões e canais de venda." />
      <nav className="abas" aria-label="Seções de configurações">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`aba ${aba === item.id ? 'aba--ativa' : ''}`}
            aria-current={aba === item.id ? 'page' : undefined}
            onClick={() => setAba(item.id)}
          >
            {item.rotulo}
          </button>
        ))}
      </nav>
      {aba === 'pousada' && <AbaPousada />}
      {aba === 'usuarios' && <AbaUsuarios />}
      {aba === 'permissoes' && <AbaPermissoes />}
      {aba === 'canais' && <AbaCanais />}
    </div>
  );
}
