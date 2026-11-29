/**
 * Cadastro e busca de hóspedes, com formulário em painel na mesma tela.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errosDeCampo, ApiError, query } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { mascaraDocumento, mascaraTelefone } from '../lib/mascaras.js';
import { podeEditar } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Vazio } from '../components/ui.jsx';

const VAZIO = { nome: '', documento: '', telefone: '', email: '', observacoes: '' };

/** Página de hóspedes com lista pesquisável e formulário de cadastro ou edição. */
export default function Hospedes() {
  const { usuario } = useAuth();
  const [busca, setBusca] = useState('');
  const { dados, erro, carregando, recarregar } = useConsulta(`/hospedes/${query({ q: busca.trim() })}`);
  const [formulario, setFormulario] = useState(null);
  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);

  /** Abre o formulário vazio para um novo cadastro. */
  function novo() {
    setFormulario('novo');
    setValores(VAZIO);
    setErros({});
    setAviso(null);
  }

  /** Abre o formulário preenchido com os dados do hóspede escolhido. */
  function editar(hospede) {
    setFormulario(hospede.id);
    setValores({
      nome: hospede.nome,
      documento: mascaraDocumento(hospede.documento),
      telefone: mascaraTelefone(hospede.telefone),
      email: hospede.email || '',
      observacoes: hospede.observacoes || '',
    });
    setErros({});
    setAviso(null);
  }

  /** Salva o cadastro novo ou as alterações, mostrando os erros por campo. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    try {
      if (formulario === 'novo') {
        await api.post('/hospedes/', valores);
        setAviso({ tom: 'sucesso', texto: 'Hóspede cadastrado com sucesso.' });
      } else {
        await api.patch(`/hospedes/${formulario}/`, valores);
        setAviso({ tom: 'sucesso', texto: 'Dados do hóspede atualizados.' });
      }
      setFormulario(null);
      recarregar();
    } catch (erro) {
      setErros(errosDeCampo(erro));
      setAviso({ tom: 'erro', texto: erro instanceof ApiError ? erro.message : 'Não foi possível salvar.' });
    } finally {
      setSalvando(false);
    }
  }

  const podeCriar = podeEditar(usuario, 'hospedes');

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo="Hóspedes"
        descricao="Cadastro e contato de quem se hospeda na pousada."
        acoes={
          podeCriar && (
            <Botao tamanho="grande" onClick={novo}>
              Novo hóspede
            </Botao>
          )
        }
      />

      {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

      {formulario && (
        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>{formulario === 'novo' ? 'Cadastrar hóspede' : 'Editar hóspede'}</h2>
            <div className="campos-linha">
              <Campo
                rotulo="Nome completo"
                placeholder="Ex.: Fernanda Lopes"
                value={valores.nome}
                onChange={(e) => setValores({ ...valores, nome: e.target.value })}
                erro={erros.nome}
                required
              />
              <Campo
                rotulo="CPF ou documento"
                placeholder="Ex.: 000.000.000-00"
                value={valores.documento}
                maxLength={20}
                onChange={(e) => setValores({ ...valores, documento: mascaraDocumento(e.target.value) })}
                erro={erros.documento}
              />
            </div>
            <div className="campos-linha">
              <Campo
                rotulo="Telefone"
                tipo="tel"
                placeholder="Ex.: (47) 99109-1102"
                value={valores.telefone}
                onChange={(e) => setValores({ ...valores, telefone: mascaraTelefone(e.target.value) })}
                erro={erros.telefone}
              />
              <Campo
                rotulo="E-mail"
                tipo="email"
                placeholder="Ex.: fernanda@exemplo.com.br"
                value={valores.email}
                onChange={(e) => setValores({ ...valores, email: e.target.value })}
                erro={erros.email}
              />
            </div>
            <Campo
              rotulo="Observações"
              tipo="textarea"
              rows={3}
              placeholder="Ex.: prefere andar térreo, alérgica a travesseiro de pena"
              value={valores.observacoes}
              onChange={(e) => setValores({ ...valores, observacoes: e.target.value })}
            />
            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => setFormulario(null)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar hóspede'}
              </Botao>
            </div>
          </form>
        </Cartao>
      )}

      <div className="filtros filtros--uma-coluna">
        <Campo
          rotulo="Buscar hóspede"
          placeholder="Buscar por nome, CPF ou telefone"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {carregando && !dados && <Carregando texto="Carregando hóspedes…" />}
      {dados && dados.length === 0 && (
        <Vazio titulo="Nenhum hóspede encontrado">Cadastre um novo hóspede ou ajuste a busca.</Vazio>
      )}

      {dados && dados.length > 0 && (
        <Cartao className="cartao-tabela">
          <div className="tabela-responsiva">
            <table>
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Documento</th>
                  <th scope="col">Telefone</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {dados.map((hospede) => (
                  <tr key={hospede.id}>
                    <td data-label="Código">{hospede.codigo}</td>
                    <td data-label="Nome">
                      <strong>{hospede.nome}</strong>
                    </td>
                    <td data-label="Documento">{hospede.documento || '—'}</td>
                    <td data-label="Telefone">{hospede.telefone || '—'}</td>
                    <td data-label="E-mail">{hospede.email || '—'}</td>
                    <td data-label="Ações">
                      <div className="acoes-linha">
                        <Link to={`/hospedes/${hospede.id}`} className="link-acao">
                          Histórico →
                        </Link>
                        {podeCriar && (
                          <button type="button" className="link-acao" onClick={() => editar(hospede)}>
                            Editar →
                          </button>
                        )}
                      </div>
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
