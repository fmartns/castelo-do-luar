/**
 * Formulário de nova reserva e de edição de reserva confirmada.
 *
 * Enquanto a recepção preenche suíte e datas, a disponibilidade é consultada no
 * servidor (que é quem decide). O botão de salvar só fica livre quando o intervalo
 * está disponível e a capacidade é respeitada. O servidor revalida tudo na gravação.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, errosDeCampo, query, ApiError } from '../lib/api.js';
import { useConsulta } from '../lib/hooks.js';
import { data as formatarData, hoje, moeda, noitesEntre, somarDias } from '../lib/formatacao.js';
import { Aviso, Botao, CabecalhoPagina, Campo, Carregando, Cartao, Seletor, Vazio } from '../components/ui.jsx';

const ORIGENS = [
  { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'booking', rotulo: 'Booking' },
  { valor: 'airbnb', rotulo: 'Airbnb' },
  { valor: 'direto', rotulo: 'Direto' },
];

const ESTADO_INICIAL = {
  hospede: '',
  suite: '',
  origem: 'direto',
  entrada: '',
  saida: '',
  pessoas: '2',
  tarifa_diaria: '',
  observacoes: '',
};

/** Formulário de reserva. Sem id na rota cria uma reserva; com id, edita a existente. */
export default function ReservaForm() {
  const { id } = useParams();
  const editando = Boolean(id);
  const [parametros] = useSearchParams();
  const navigate = useNavigate();

  const hospedes = useConsulta('/hospedes/');
  const suites = useConsulta('/suites/');
  const reservaAtual = useConsulta(editando ? `/reservas/${id}/` : null);

  const [valores, setValores] = useState(() => ({
    ...ESTADO_INICIAL,
    suite: parametros.get('suite') || '',
    entrada: parametros.get('data') || hoje(),
    saida: somarDias(parametros.get('data') || hoje(), 1),
  }));
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState(null);
  const [disponibilidade, setDisponibilidade] = useState(null);
  const [verificando, setVerificando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [carregadaParaEdicao, setCarregadaParaEdicao] = useState(false);

  useEffect(() => {
    if (editando && reservaAtual.dados && !carregadaParaEdicao) {
      const r = reservaAtual.dados;
      setValores({
        hospede: String(r.hospede),
        suite: String(r.suite),
        origem: r.origem,
        entrada: r.entrada,
        saida: r.saida,
        pessoas: String(r.pessoas),
        tarifa_diaria: String(r.tarifa_diaria),
        observacoes: r.observacoes || '',
      });
      setCarregadaParaEdicao(true);
    }
  }, [editando, reservaAtual.dados, carregadaParaEdicao]);

  const suiteSelecionada = useMemo(
    () => (suites.dados || []).find((s) => String(s.id) === String(valores.suite)),
    [suites.dados, valores.suite],
  );
  const noites = noitesEntre(valores.entrada, valores.saida);
  const tarifa = Number(valores.tarifa_diaria || suiteSelecionada?.tarifa_base || 0);
  const total = noites * tarifa;
  const pessoas = Number(valores.pessoas || 0);
  const periodoValido = Boolean(valores.entrada && valores.saida) && noites > 0;
  const capacidadeOk = !suiteSelecionada || pessoas <= suiteSelecionada.capacidade;

  useEffect(() => {
    if (!valores.suite || !periodoValido) {
      setDisponibilidade(null);
      return undefined;
    }
    let cancelado = false;
    setVerificando(true);
    const url = `/reservas/disponibilidade/${query({
      suite: valores.suite,
      entrada: valores.entrada,
      saida: valores.saida,
      pessoas: valores.pessoas || undefined,
      excluir: editando ? id : undefined,
    })}`;
    api
      .get(url)
      .then((resposta) => {
        if (!cancelado) setDisponibilidade(resposta);
      })
      .catch(() => {
        if (!cancelado) setDisponibilidade(null);
      })
      .finally(() => {
        if (!cancelado) setVerificando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [valores.suite, valores.entrada, valores.saida, valores.pessoas, periodoValido, editando, id]);

  /** Atualiza um campo e preenche a tarifa com o valor da suíte ao escolhê-la em nova reserva. */
  function alterar(campo, valor) {
    setValores((atual) => {
      const proximo = { ...atual, [campo]: valor };
      if (campo === 'suite' && !editando) {
        const suite = (suites.dados || []).find((s) => String(s.id) === String(valor));
        proximo.tarifa_diaria = suite ? String(suite.tarifa_base) : '';
      }
      if (campo === 'entrada' && proximo.saida && proximo.saida <= valor) {
        proximo.saida = somarDias(valor, 1);
      }
      return proximo;
    });
    setErros((atual) => ({ ...atual, [campo]: undefined }));
  }

  /** Valida o básico no cliente e envia a reserva. Erros do servidor voltam para os campos. */
  async function salvar(evento) {
    evento.preventDefault();
    const novosErros = {};
    if (!valores.hospede) novosErros.hospede = 'Selecione o hóspede da reserva.';
    if (!valores.suite) novosErros.suite = 'Selecione a suíte.';
    if (!valores.entrada) novosErros.entrada = 'Informe a data de entrada.';
    if (!valores.saida) novosErros.saida = 'Informe a data de saída.';
    if (valores.entrada && valores.saida && noites <= 0) {
      novosErros.saida = 'A saída precisa ser posterior à entrada.';
    }
    if (!valores.pessoas || pessoas < 1) novosErros.pessoas = 'Informe pelo menos 1 pessoa.';
    if (!capacidadeOk) novosErros.pessoas = `Esta suíte comporta no máximo ${suiteSelecionada.capacidade} pessoas.`;
    if (disponibilidade && !disponibilidade.disponivel && disponibilidade.conflito) {
      novosErros.entrada = 'Há conflito de disponibilidade neste período.';
    }
    setErros(novosErros);
    setAviso(null);
    if (Object.keys(novosErros).length) return;

    const corpo = {
      hospede: Number(valores.hospede),
      suite: Number(valores.suite),
      origem: valores.origem,
      entrada: valores.entrada,
      saida: valores.saida,
      pessoas,
      tarifa_diaria: valores.tarifa_diaria || undefined,
      observacoes: valores.observacoes,
    };

    setSalvando(true);
    try {
      const resposta = editando
        ? await api.patch(`/reservas/${id}/`, corpo)
        : await api.post('/reservas/', corpo);
      navigate(`/reservas/${resposta.id}`);
    } catch (erro) {
      setErros(errosDeCampo(erro));
      setAviso(erro instanceof ApiError ? erro.message : 'Não foi possível salvar a reserva.');
    } finally {
      setSalvando(false);
    }
  }

  if (editando && (reservaAtual.carregando || !carregadaParaEdicao)) {
    if (reservaAtual.erro) return <Aviso tom="erro">{reservaAtual.erro}</Aviso>;
    return <Carregando texto="Carregando a reserva…" />;
  }

  const opcoesHospedes = (hospedes.dados || []).map((h) => ({ valor: h.id, rotulo: `${h.codigo} · ${h.nome}` }));
  const opcoesSuites = (suites.dados || []).map((s) => ({
    valor: s.id,
    rotulo: `${s.codigo} · ${s.nome} (até ${s.capacidade} pessoas)`,
  }));
  const conflito = disponibilidade && !disponibilidade.disponivel ? disponibilidade : null;

  return (
    <div className="pagina">
      <CabecalhoPagina
        titulo={editando ? `Editar reserva ${reservaAtual.dados?.codigo || ''}`.trim() : 'Nova reserva'}
        descricao="Preencha os dados da estadia. Entrada a partir das 14:00 e saída até as 11:00."
      />

      {aviso && <Aviso tom="erro" titulo="Revise os dados antes de salvar">{aviso}</Aviso>}
      {conflito && (
        <Aviso tom="erro" titulo="Conflito de disponibilidade">
          {conflito.conflito
            ? `${conflito.conflito.codigo} de ${conflito.conflito.hospede} já reserva esta suíte de ${formatarData(conflito.conflito.entrada)} a ${formatarData(conflito.conflito.saida)}. Altere a suíte ou o período.`
            : 'A capacidade desta suíte não comporta a quantidade de pessoas informada.'}
        </Aviso>
      )}

      <div className="reserva-layout">
        <Cartao className="resumo-reserva">
          <h2>Dados em conferência</h2>
          {suiteSelecionada ? (
            <>
              <p>
                {suiteSelecionada.codigo} · {suiteSelecionada.nome} · até {suiteSelecionada.capacidade} pessoas
              </p>
            </>
          ) : (
            <p className="texto-apoio">Escolha uma suíte para ver a tarifa e a capacidade.</p>
          )}
          <p>
            {valores.entrada ? formatarData(valores.entrada) : '—'} → {valores.saida ? formatarData(valores.saida) : '—'}
          </p>
          <p>
            {noites} noite(s) · {moeda(tarifa)} por noite
          </p>
          <p className="total-linha">
            Total da hospedagem <strong>{moeda(total)}</strong>
          </p>
          <p className="texto-apoio texto-apoio--pequeno">Total = noites × tarifa. O dia de saída não gera diária.</p>
          <Link to="/reservas" className="botao botao--secundario">
            Voltar à lista
          </Link>
        </Cartao>

        <Cartao>
          <form onSubmit={salvar} noValidate className="formulario">
            <h2>{editando ? 'Dados da reserva' : 'Dados da nova reserva'}</h2>
            <p className="texto-apoio texto-apoio--pequeno">Os campos marcados com * são obrigatórios.</p>

            {hospedes.dados && hospedes.dados.length === 0 ? (
              <Vazio titulo="Nenhum hóspede cadastrado">
                <Link to="/hospedes">Cadastre o hóspede</Link> antes de criar a reserva.
              </Vazio>
            ) : (
              <Seletor
                rotulo="Hóspede"
                placeholder="Selecione o hóspede…"
                opcoes={opcoesHospedes}
                value={valores.hospede}
                onChange={(e) => alterar('hospede', e.target.value)}
                erro={erros.hospede}
                ajuda="Cadastro e contato do hóspede já disponíveis."
                required
              />
            )}

            <div className="campos-linha">
              <Seletor
                rotulo="Suíte"
                placeholder="Selecione a suíte…"
                opcoes={opcoesSuites}
                value={valores.suite}
                onChange={(e) => alterar('suite', e.target.value)}
                erro={erros.suite}
                ajuda={suiteSelecionada ? `Capacidade máxima: ${suiteSelecionada.capacidade} pessoas` : undefined}
                required
              />
              <Seletor
                rotulo="Origem"
                placeholder="Selecione a origem…"
                opcoes={ORIGENS}
                value={valores.origem}
                onChange={(e) => alterar('origem', e.target.value)}
                ajuda="WhatsApp, Booking, Airbnb ou Direto"
                required
              />
            </div>

            <div className="campos-linha">
              <Campo
                rotulo="Entrada"
                tipo="date"
                value={valores.entrada}
                onChange={(e) => alterar('entrada', e.target.value)}
                erro={erros.entrada}
                required
              />
              <Campo
                rotulo="Saída"
                tipo="date"
                value={valores.saida}
                onChange={(e) => alterar('saida', e.target.value)}
                erro={erros.saida}
                required
              />
            </div>

            <div className="campos-linha">
              <Campo
                rotulo="Pessoas"
                tipo="number"
                min="1"
                placeholder="Ex.: 2"
                value={valores.pessoas}
                onChange={(e) => alterar('pessoas', e.target.value)}
                erro={erros.pessoas}
                required
              />
              <Campo
                rotulo="Tarifa por noite (R$)"
                tipo="number"
                min="0"
                step="0.01"
                placeholder="Ex.: 280.00"
                value={valores.tarifa_diaria}
                onChange={(e) => alterar('tarifa_diaria', e.target.value)}
                erro={erros.tarifa_diaria}
                ajuda="Preenchida com a tarifa da suíte. Ajuste se houver acordo especial."
              />
            </div>

            <Campo
              rotulo="Observações"
              tipo="textarea"
              rows={3}
              placeholder="Ex.: chegada prevista após as 20:00, cama extra solicitada"
              value={valores.observacoes}
              onChange={(e) => alterar('observacoes', e.target.value)}
            />

            {disponibilidade && disponibilidade.disponivel && (
              <Aviso tom="sucesso" titulo="Intervalo disponível">
                A suíte está livre neste período. A confirmação não altera a limpeza atual da suíte.
              </Aviso>
            )}
            {verificando && <p className="texto-apoio texto-apoio--pequeno">Verificando disponibilidade…</p>}

            <div className="acoes-formulario">
              <Botao variante="secundario" onClick={() => navigate(editando ? `/reservas/${id}` : '/reservas')}>
                Descartar
              </Botao>
              <Botao
                type="submit"
                disabled={salvando || Boolean(conflito) || !capacidadeOk || verificando}
              >
                {salvando ? 'Salvando…' : 'Salvar reserva'}
              </Botao>
            </div>
          </form>
        </Cartao>
      </div>
    </div>
  );
}
