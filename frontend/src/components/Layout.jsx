/**
 * Casca das telas internas: menu lateral filtrado por permissão, cabeçalho e guarda de sessão.
 *
 * Em telas pequenas o menu vira uma gaveta aberta pelo botão "Menu", para que a
 * recepção consiga usar a pousada pelo celular.
 */
import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { podeVer } from '../lib/permissoes.js';
import { Botao, Carregando, IconeFechar, IconeMenu } from './ui.jsx';
import logoCasteloDoLuar from '../assets/logo-castelo-do-luar.png';

const ITENS_MENU = [
  { area: 'painel', caminho: '/', rotulo: 'Painel' },
  { area: 'calendario', caminho: '/calendario', rotulo: 'Calendário' },
  { area: 'reservas', caminho: '/reservas', rotulo: 'Reservas' },
  { area: 'checkin', caminho: '/checkin', rotulo: 'Check-in / check-out' },
  { area: 'hospedes', caminho: '/hospedes', rotulo: 'Hóspedes' },
  { area: 'suites', caminho: '/suites', rotulo: 'Suítes' },
  { area: 'tarefas', caminho: '/tarefas', rotulo: 'Tarefas' },
  { area: 'leads', caminho: '/leads', rotulo: 'Leads' },
  { area: 'financeiro', caminho: '/financeiro', rotulo: 'Financeiro' },
  { area: 'configuracoes', caminho: '/configuracoes', rotulo: 'Configurações' },
];

/** Protege uma área: sem sessão vai para o login, sem permissão mostra aviso. */
export function Protegida({ area, children }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <Carregando texto="Verificando sua sessão…" />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (area && !podeVer(usuario, area)) {
    return (
      <section className="sem-acesso">
        <h1>Acesso restrito</h1>
        <p>Seu perfil ({usuario.perfil_nome}) não tem acesso a esta área. Fale com o gestor se precisar.</p>
      </section>
    );
  }
  return children;
}

/** Estrutura das telas internas: menu, cabeçalho e conteúdo da rota atual. */
export default function Layout() {
  const { usuario, carregando, sair } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);
  const localizacao = useLocation();

  useEffect(() => {
    setMenuAberto(false);
  }, [localizacao.pathname]);

  useEffect(() => {
    if (!menuAberto) return undefined;
    const fecharComEsc = (evento) => {
      if (evento.key === 'Escape') setMenuAberto(false);
    };
    window.addEventListener('keydown', fecharComEsc);
    return () => window.removeEventListener('keydown', fecharComEsc);
  }, [menuAberto]);

  if (carregando) return <Carregando texto="Carregando a pousada…" />;
  if (!usuario) return <Navigate to="/login" replace />;

  const itensVisiveis = ITENS_MENU.filter((item) => podeVer(usuario, item.area));

  return (
    <div className={`app ${menuAberto ? 'app--menu-aberto' : ''}`}>
      <header className="topo-mobile">
        <button
          type="button"
          className="botao-icone"
          aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuAberto}
          onClick={() => setMenuAberto((v) => !v)}
        >
          <IconeMenu />
        </button>
        <span className="marca marca--compacta">Castelo do Luar</span>
      </header>

      {menuAberto && (
        <button type="button" className="menu-fundo" aria-label="Fechar menu" onClick={() => setMenuAberto(false)} />
      )}

      <aside className="menu-lateral" aria-label="Menu principal">
        <button
          type="button"
          className="botao-icone menu-lateral__fechar"
          aria-label="Fechar menu"
          onClick={() => setMenuAberto(false)}
        >
          <IconeFechar />
        </button>
        <img className="menu-lateral__logo" src={logoCasteloDoLuar} alt="Castelo do Luar" />


        <nav>
          <p className="menu-lateral__grupo">Área de trabalho</p>
          {itensVisiveis.map((item) => (
            <NavLink key={item.caminho} to={item.caminho} end={item.caminho === '/'} className="menu-lateral__item">
              {item.rotulo}
            </NavLink>
          ))}
        </nav>

        <div className="menu-lateral__rodape">
          <strong>{usuario.nome}</strong>
          <span>Perfil {usuario.perfil_nome}</span>
          <Botao variante="fantasma" onClick={sair}>
            Sair da conta
          </Botao>
        </div>
      </aside>

      <div className="conteudo-app">
        <header className="barra-superior">
          <span>Pousada Castelo do Luar</span>
          <span className="barra-superior__usuario">
            {usuario.nome} · Perfil {usuario.perfil_nome}
          </span>
        </header>
        <main className="conteudo" id="conteudo">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
