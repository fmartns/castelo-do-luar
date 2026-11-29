/**
 * Helpers de permissão no frontend, espelhando os níveis de core/permissoes.py.
 *
 * Servem para montar o menu e esconder botões. Quem bloqueia de verdade é o
 * servidor, então estas funções nunca devem ser a única barreira.
 */

/** Verifica se o usuário pode abrir uma área (qualquer nível diferente de "sem"). */
export function podeVer(usuario, area) {
  const nivel = usuario?.permissoes?.[area];
  return Boolean(nivel) && nivel !== 'sem';
}

/** Verifica se o usuário tem nível completo na área, necessário para criar e editar. */
export function podeEditar(usuario, area) {
  return usuario?.permissoes?.[area] === 'completo';
}

/** Verifica um nível específico, como "estados" (suítes) ou "iniciar" (tarefas). */
export function temNivel(usuario, area, niveis) {
  const nivel = usuario?.permissoes?.[area];
  return niveis.includes(nivel);
}
