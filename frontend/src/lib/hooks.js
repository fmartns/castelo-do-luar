/**
 * Hooks de consulta à API com estados de carregamento e erro.
 */
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

/**
 * Busca um caminho da API e recarrega quando a URL muda.
 * Passar null como url deixa a consulta parada, útil para esperar um pré-requisito.
 * @param {string|null} url Caminho com query string, ou null.
 * @returns {{dados: any, erro: string, carregando: boolean, recarregar: Function}}
 */
export function useConsulta(url) {
  const [estado, setEstado] = useState({ dados: null, erro: '', carregando: Boolean(url) });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!url) return undefined;
    let cancelado = false;
    setEstado((atual) => ({ ...atual, carregando: true, erro: '' }));
    api
      .get(url)
      .then((dados) => {
        if (!cancelado) setEstado({ dados, erro: '', carregando: false });
      })
      .catch((erro) => {
        if (!cancelado) setEstado({ dados: null, erro: erro.message, carregando: false });
      });
    return () => {
      cancelado = true;
    };
  }, [url, versao]);

  const recarregar = useCallback(() => setVersao((valor) => valor + 1), []);
  return { ...estado, recarregar };
}
