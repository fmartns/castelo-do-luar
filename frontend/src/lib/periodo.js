/**
 * Estado do período (início e fim) usado nos filtros do painel e do financeiro.
 */
import { useState } from 'react';
import { hoje, somarDias } from './formatacao.js';

/** Dias antes e depois de hoje que formam o período padrão, como no Figma (uma semana). */
const DIAS_ANTES = 3;
const DIAS_DEPOIS = 3;

/**
 * Controla as datas de início e fim do período, começando por uma semana em torno de hoje.
 * @returns {{inicio: string, fim: string, setInicio: Function, setFim: Function}}
 */
export function useParametrosPeriodo() {
  const [inicio, setInicio] = useState(() => somarDias(hoje(), -DIAS_ANTES));
  const [fim, setFim] = useState(() => somarDias(hoje(), DIAS_DEPOIS));
  return { inicio, fim, setInicio, setFim };
}
