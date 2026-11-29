/**
 * Funções de formatação e de datas usadas nas telas (moeda, datas no padrão brasileiro).
 *
 * As datas trafegam como texto AAAA-MM-DD, sem horário, para evitar que o fuso
 * do navegador desloque um dia de check-in ou de saída.
 */

const formatadorMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata um número ou texto decimal como moeda brasileira. */
export function moeda(valor) {
  return formatadorMoeda.format(Number(valor || 0));
}

/** Converte AAAA-MM-DD em DD/MM/AAAA. */
export function data(iso) {
  if (!iso) return '—';
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Converte uma data e hora ISO em DD/MM/AAAA às HH:MM no horário local. */
export function dataHora(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const horas = String(dt.getHours()).padStart(2, '0');
  const minutos = String(dt.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${dt.getFullYear()} às ${horas}:${minutos}`;
}

/** Formata um objeto Date como AAAA-MM-DD no horário local. */
export function paraISO(dt) {
  const ano = dt.getFullYear();
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const dia = String(dt.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Retorna a data de hoje em AAAA-MM-DD. */
export function hoje() {
  return paraISO(new Date());
}

/** Soma dias a uma data AAAA-MM-DD e devolve outra data no mesmo formato. */
export function somarDias(iso, dias) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return paraISO(new Date(ano, mes - 1, dia + dias));
}

/** Quantidade de noites entre entrada e saída, sem contar o dia de saída. */
export function noitesEntre(entrada, saida) {
  if (!entrada || !saida) return 0;
  const [a1, m1, d1] = entrada.split('-').map(Number);
  const [a2, m2, d2] = saida.split('-').map(Number);
  const diff = Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
  return Math.max(diff, 0);
}

/** Texto curto do dia da semana e data, como "segunda-feira, 26/10/2026". */
export function diaDaSemana(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const texto = new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { weekday: 'long' });
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}, ${data(iso)}`;
}

/** Saudação conforme a hora do dia, usada no título do painel. */
export function saudacao() {
  const hora = new Date().getHours();
  if (hora < 12) return 'Um bom dia para receber.';
  if (hora < 18) return 'Uma boa tarde para receber.';
  return 'Uma boa noite para receber.';
}
