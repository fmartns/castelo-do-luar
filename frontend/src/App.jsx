/**
 * Mapa de rotas da aplicação. Cada tela interna é protegida pela área da matriz de permissões.
 */
import { Route, Routes } from 'react-router-dom';
import Layout, { Protegida } from './components/Layout.jsx';
import Calendario from './pages/Calendario.jsx';
import CheckIn from './pages/CheckIn.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import Financeiro from './pages/Financeiro.jsx';
import HospedeDetalhe from './pages/HospedeDetalhe.jsx';
import Hospedes from './pages/Hospedes.jsx';
import Leads from './pages/Leads.jsx';
import Login from './pages/Login.jsx';
import Painel from './pages/Painel.jsx';
import ReservaDetalhe from './pages/ReservaDetalhe.jsx';
import ReservaForm from './pages/ReservaForm.jsx';
import Reservas from './pages/Reservas.jsx';
import SuiteForm from './pages/SuiteForm.jsx';
import Suites from './pages/Suites.jsx';
import Tarefas from './pages/Tarefas.jsx';

/** Rota de fallback para endereços que não existem no sistema. */
function NaoEncontrada() {
  return (
    <section className="sem-acesso">
      <h1>Página não encontrada</h1>
      <p>Verifique o endereço ou volte ao painel pelo menu.</p>
    </section>
  );
}

/** Define as rotas públicas (login) e as internas protegidas. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Protegida area="painel"><Painel /></Protegida>} />
        <Route path="/calendario" element={<Protegida area="calendario"><Calendario /></Protegida>} />
        <Route path="/reservas" element={<Protegida area="reservas"><Reservas /></Protegida>} />
        <Route path="/reservas/nova" element={<Protegida area="reservas"><ReservaForm /></Protegida>} />
        <Route path="/reservas/:id" element={<Protegida area="reservas"><ReservaDetalhe /></Protegida>} />
        <Route path="/reservas/:id/editar" element={<Protegida area="reservas"><ReservaForm /></Protegida>} />
        <Route path="/checkin" element={<Protegida area="checkin"><CheckIn /></Protegida>} />
        <Route path="/hospedes" element={<Protegida area="hospedes"><Hospedes /></Protegida>} />
        <Route path="/hospedes/:id" element={<Protegida area="hospedes"><HospedeDetalhe /></Protegida>} />
        <Route path="/suites" element={<Protegida area="suites"><Suites /></Protegida>} />
        <Route path="/suites/nova" element={<Protegida area="suites"><SuiteForm /></Protegida>} />
        <Route path="/suites/:id/editar" element={<Protegida area="suites"><SuiteForm /></Protegida>} />
        <Route path="/tarefas" element={<Protegida area="tarefas"><Tarefas /></Protegida>} />
        <Route path="/leads" element={<Protegida area="leads"><Leads /></Protegida>} />
        <Route path="/financeiro" element={<Protegida area="financeiro"><Financeiro /></Protegida>} />
        <Route path="/configuracoes" element={<Protegida area="configuracoes"><Configuracoes /></Protegida>} />
        <Route path="*" element={<NaoEncontrada />} />
      </Route>
    </Routes>
  );
}
