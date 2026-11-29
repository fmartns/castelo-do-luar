/**
 * Contexto de autenticação: guarda o usuário logado e as permissões por área.
 *
 * O servidor continua sendo a fonte da verdade (ModuloPermission). Aqui as
 * permissões servem apenas para montar o menu e esconder ações que não
 * funcionariam para o perfil atual.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

/** Provedor que carrega a sessão atual e expõe login, logout e permissões. */
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const carregarSessao = useCallback(async () => {
    try {
      const resposta = await api.get('/auth/sessao/');
      setUsuario(resposta.autenticado ? resposta.usuario : null);
    } catch {
      setUsuario(null);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarSessao();
    const expirou = () => setUsuario(null);
    window.addEventListener('sessao-expirada', expirou);
    return () => window.removeEventListener('sessao-expirada', expirou);
  }, [carregarSessao]);

  const sair = useCallback(async () => {
    try {
      await api.post('/auth/logout/');
    } finally {
      setUsuario(null);
    }
  }, []);

  const valor = useMemo(
    () => ({ usuario, carregando, setUsuario, sair, recarregar: carregarSessao }),
    [usuario, carregando, sair, carregarSessao],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

/** Acessa o contexto de autenticação dentro de componentes. */
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth precisa estar dentro de AuthProvider.');
  return contexto;
}
