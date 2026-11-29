/**
 * Cliente HTTP da API do Castelo do Luar.
 *
 * Envia o token CSRF lido do cookie em todas as requisições que alteram dados
 * e transforma as respostas de erro em ApiError com mensagem em português.
 * Quando a sessão expira, dispara o evento "sessao-expirada" para o contexto
 * de autenticação redirecionar a pessoa para o login.
 */

const BASE = '/api';

/** Erro de API com status HTTP e o corpo original, para mostrar erros por campo. */
export class ApiError extends Error {
  /**
   * @param {string} mensagem Texto para exibir ao usuário.
   * @param {number} status Código HTTP da resposta.
   * @param {object|null} dados Corpo JSON devolvido pelo servidor.
   */
  constructor(mensagem, status, dados) {
    super(mensagem);
    this.status = status;
    this.dados = dados;
  }
}

/** Lê um cookie pelo nome, usado para o token CSRF do Django. */
function lerCookie(nome) {
  const par = document.cookie.split('; ').find((item) => item.startsWith(`${nome}=`));
  return par ? decodeURIComponent(par.split('=')[1]) : '';
}

/** Escolhe a melhor mensagem disponível no corpo de erro do servidor. */
function mensagemDeErro(dados, status) {
  if (!dados) {
    return status >= 500
      ? 'O servidor encontrou um problema. Tente novamente em instantes.'
      : `Não foi possível concluir a operação (código ${status}).`;
  }
  if (typeof dados === 'string') return dados;
  if (dados.detail) return String(dados.detail);
  if (Array.isArray(dados)) return String(dados[0]);
  const primeiro = Object.values(dados).find((valor) => valor);
  if (primeiro) return Array.isArray(primeiro) ? String(primeiro[0]) : String(primeiro);
  return 'Não foi possível concluir a operação.';
}

/**
 * Executa a requisição e devolve o JSON ou lança ApiError.
 * @param {string} metodo Método HTTP.
 * @param {string} caminho Caminho relativo a /api, começando com barra.
 * @param {object} [corpo] Dados enviados como JSON.
 */
async function requisitar(metodo, caminho, corpo) {
  const opcoes = {
    method: metodo,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  };
  if (corpo !== undefined) {
    opcoes.headers['Content-Type'] = 'application/json';
    opcoes.body = JSON.stringify(corpo);
  }
  if (metodo !== 'GET') {
    opcoes.headers['X-CSRFToken'] = lerCookie('csrftoken');
  }

  const resposta = await fetch(`${BASE}${caminho}`, opcoes);
  const tipo = resposta.headers.get('content-type') || '';
  const dados = tipo.includes('application/json') ? await resposta.json().catch(() => null) : null;

  if (resposta.status === 401 && !caminho.startsWith('/auth/')) {
    window.dispatchEvent(new Event('sessao-expirada'));
  }
  if (!resposta.ok) {
    throw new ApiError(mensagemDeErro(dados, resposta.status), resposta.status, dados);
  }
  return dados;
}

/** Converte erros de campo do servidor em um mapa { campo: mensagem } para os formulários. */
export function errosDeCampo(erro) {
  if (!(erro instanceof ApiError) || !erro.dados || typeof erro.dados !== 'object') return {};
  const mapa = {};
  for (const [campo, valor] of Object.entries(erro.dados)) {
    if (campo === 'detail' || campo === 'non_field_errors') continue;
    mapa[campo] = Array.isArray(valor) ? String(valor[0]) : String(valor);
  }
  return mapa;
}

export const api = {
  /** Consulta a API e devolve o JSON. */
  get: (caminho) => requisitar('GET', caminho),
  /** Cria um recurso ou executa uma ação com corpo JSON. */
  post: (caminho, corpo = {}) => requisitar('POST', caminho, corpo),
  /** Atualiza parcialmente um recurso. */
  patch: (caminho, corpo) => requisitar('PATCH', caminho, corpo),
};

/** Monta uma query string ignorando valores vazios. */
export function query(parametros) {
  const partes = Object.entries(parametros)
    .filter(([, valor]) => valor !== '' && valor !== null && valor !== undefined)
    .map(([chave, valor]) => `${encodeURIComponent(chave)}=${encodeURIComponent(valor)}`);
  return partes.length ? `?${partes.join('&')}` : '';
}
