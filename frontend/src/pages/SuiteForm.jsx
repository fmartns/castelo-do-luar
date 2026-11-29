/**
 * Página de cadastro e edição de suíte, aberta pela lista de suítes.
 *
 * Só o gestor altera os dados da suíte. Quem tem acesso apenas aos estados de limpeza
 * e manutenção continua usando os botões da lista. Ao salvar, volta para a lista.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, errosDeCampo } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useConsulta } from '../lib/hooks.js';
import { podeEditar } from '../lib/permissoes.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao } from '../components/ui.jsx';

const VAZIO = { codigo: '', nome: '', capacidade: '2', tarifa_base: '', descricao: '' };

/** Formulário de suíte. Sem id na rota cadastra uma suíte nova; com id, edita a existente. */
export default function SuiteForm() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const suiteAtual = useConsulta(editando ? `/suites/${id}/` : null);

  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [carregada, setCarregada] = useState(false);

  useEffect(() => {
    if (editando && suiteAtual.dados && !carregada) {
      const suite = suiteAtual.dados;
      setValores({
        codigo: suite.codigo,
        nome: suite.nome,
        capacidade: String(suite.capacidade),
        tarifa_base: String(suite.tarifa_base),
        descricao: suite.descricao || '',
      });
      setCarregada(true);
    }
  }, [editando, suiteAtual.dados, carregada]);

  /** Atualiza um campo e limpa o erro que ele mostrava. */
  function alterar(campo, valor) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    setErros((atual) => ({ ...atual, [campo]: undefined }));
  }

  /** Grava a suíte. Nome e número duplicados voltam como erro no campo correspondente. */
  async function salvar(evento) {
    evento.preventDefault();
    setSalvando(true);
    setAviso(null);
    try {
      if (editando) {
        await api.patch(`/suites/${id}/`, valores);
      } else {
        await api.post('/suites/', valores);
      }
      navigate('/suites', { state: { aviso: 'Suíte salva com sucesso.' } });
    } catch (erro) {
      setErros(errosDeCampo(erro));
      setAviso(erro instanceof ApiError ? erro.message : 'Não foi possível salvar a suíte.');
    } finally {
      setSalvando(false);
    }
  }

  if (!podeEditar(usuario, 'suites')) {
    return (
      <section className="sem-acesso">
        <h1>Acesso restrito</h1>
        <p>
          Seu perfil ({usuario.perfil_nome}) não pode cadastrar nem editar suítes. <Link to="/suites">Voltar às suítes</Link>
        </p>
      </section>
    );
  }

  if (editando && (suiteAtual.carregando || !carregada)) {
    if (suiteAtual.erro) return <Aviso tom="erro">{suiteAtual.erro}</Aviso>;
    return <Carregando texto="Carregando a suíte…" />;
  }

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={editando ? `Editar suíte ${suiteAtual.dados?.codigo || ''}`.trim() : 'Nova suíte'}
        descricao="Número, nome, capacidade e tarifa base usados nas reservas."
        acoes={
          <Link to="/suites" className="botao botao--secundario">
            Voltar às suítes
          </Link>
        }
      />

      {aviso && (
        <Aviso tom="erro" titulo="Revise os dados antes de salvar">
          {aviso}
        </Aviso>
      )}

      <Cartao>
        <form onSubmit={salvar} noValidate className="formulario">
          <h2>{editando ? 'Dados da suíte' : 'Dados da nova suíte'}</h2>
          <p className="texto-apoio texto-apoio--pequeno">Os campos marcados com * são obrigatórios.</p>
          <div className="campos-linha">
            <Campo
              rotulo="Número"
              placeholder="Ex.: 05"
              value={valores.codigo}
              onChange={(e) => alterar('codigo', e.target.value)}
              erro={erros.codigo}
              required
            />
            <Campo
              rotulo="Nome da suíte"
              placeholder="Ex.: Aurora"
              value={valores.nome}
              onChange={(e) => alterar('nome', e.target.value)}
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
              onChange={(e) => alterar('capacidade', e.target.value)}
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
              onChange={(e) => alterar('tarifa_base', e.target.value)}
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
            onChange={(e) => alterar('descricao', e.target.value)}
          />
          <div className="acoes-formulario">
            <Botao variante="secundario" onClick={() => navigate('/suites')}>
              Cancelar
            </Botao>
            <Botao type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar suíte'}
            </Botao>
          </div>
        </form>
      </Cartao>
    </div>
  );
}
