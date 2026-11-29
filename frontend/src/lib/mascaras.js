/**
 * Máscaras de digitação para telefone e documento.
 *
 * Cada função recebe o texto atual do campo e devolve o texto formatado. Elas são
 * pensadas para o onChange: só acrescentam separadores quando há dígitos depois
 * deles, assim o usuário consegue apagar com backspace sem o campo travar.
 */

/** Mantém apenas os dígitos de um texto. */
function soDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

/**
 * Formata telefone brasileiro como (47) 99109-1102 ou (47) 3333-4444.
 * Um prefixo 55 colado junto com o número completo é descartado.
 */
export function mascaraTelefone(valor) {
  let digitos = soDigitos(valor);
  if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2);
  digitos = digitos.slice(0, 11);
  if (!digitos) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  // Celular tem nove dígitos (5+4); fixo tem oito (4+4).
  const corte = digitos.length > 10 ? 5 : 4;
  if (resto.length <= corte) return `(${ddd}) ${resto}`;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/**
 * Formata CPF (000.000.000-00) ou CNPJ (00.000.000/0000-00) enquanto só há números.
 * Se houver letras, como em passaporte ou RG com dígito X, o texto é mantido como foi digitado.
 */
export function mascaraDocumento(valor) {
  const texto = String(valor || '');
  if (/[a-z]/i.test(texto)) return texto;
  const digitos = soDigitos(texto);
  if (digitos.length > 14) return texto;
  if (digitos.length <= 11) {
    return digitos
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  }
  return digitos
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, '$1.$2.$3/$4-$5');
}

/**
 * Máscara para campos que aceitam telefone ou e-mail.
 * Vira telefone enquanto só houver números e símbolos de telefone; ao surgir letra ou arroba, o texto é livre.
 */
export function mascaraContato(valor) {
  const texto = String(valor || '');
  if (/[a-z@]/i.test(texto)) return texto.replace(/[()\s]/g, '');
  return mascaraTelefone(texto);
}
