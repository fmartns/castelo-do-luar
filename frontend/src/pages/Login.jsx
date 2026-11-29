/**
 * Tela de acesso em duas etapas: senha e depois código do aplicativo autenticador (2FA).
 *
 * No primeiro acesso de cada pessoa o servidor devolve o segredo TOTP e o QR code
 * é exibido para cadastro no aplicativo. Depois disso, só o código de 6 dígitos é pedido.
 */
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, errosDeCampo } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Aviso, Botao, Campo } from '../components/ui.jsx';

/** Ilustração decorativa da janela em arco que aparece no painel esquerdo do login. */
function JanelaArco() {
  return (
    <svg className="login__ilustracao" viewBox="0 0 220 240" aria-hidden="true">
      <path d="M30 230 V90 A80 80 0 0 1 190 90 V230 Z" fill="#23506d" stroke="#3d6e8f" strokeWidth="2" />
      <line x1="110" y1="10" x2="110" y2="230" stroke="#3d6e8f" strokeWidth="2" />
      <line x1="30" y1="150" x2="190" y2="150" stroke="#3d6e8f" strokeWidth="2" />
      <path d="M118 62 A30 30 0 1 0 150 104 A24 24 0 0 1 118 62 Z" fill="#e7edf3" />
      <rect x="18" y="226" width="184" height="6" rx="3" fill="#6f93ab" />
    </svg>
  );
}

/** Página de login, com as etapas de senha, configuração do 2FA e código. */
export default function Login() {
  const { usuario, setUsuario } = useAuth();
  const navigate = useNavigate();
  const [etapa, setEtapa] = useState('credenciais');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [configuracao, setConfiguracao] = useState({ segredo: '', uri: '' });
  const [erros, setErros] = useState({});
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  /** Envia e-mail e senha e decide a próxima etapa conforme a resposta do servidor. */
  async function entrar(evento) {
    evento.preventDefault();
    setErros({});
    setAviso('');
    setEnviando(true);
    try {
      const resposta = await api.post('/auth/login/', { email, senha });
      if (resposta.etapa === 'configurar_2fa') {
        setConfiguracao({ segredo: resposta.segredo, uri: resposta.uri_otp });
        setEtapa('configurar');
      } else {
        setEtapa('codigo');
      }
      setSenha('');
    } catch (erro) {
      setAviso(erro.message);
      setErros(errosDeCampo(erro));
    } finally {
      setEnviando(false);
    }
  }

  /** Confere o código TOTP e, se estiver certo, abre a sessão e vai ao painel. */
  async function confirmarCodigo(evento) {
    evento.preventDefault();
    setAviso('');
    setEnviando(true);
    try {
      const resposta = await api.post('/auth/verificar-2fa/', { codigo });
      setUsuario(resposta.usuario);
      navigate('/', { replace: true });
    } catch (erro) {
      setAviso(erro.message);
      if (erro.status === 401 || erro.status === 429) {
        setEtapa('credenciais');
        setCodigo('');
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <aside className="login__painel">
        <div className="login__marca">
          <span className="marca__icone" aria-hidden="true">☾</span>
          <span>
            <strong>Castelo do Luar</strong>
            <small>Gestão da pousada</small>
          </span>
        </div>
        <div className="login__chamada">
          <p className="login__etiqueta">Seu dia, mais bem cuidado</p>
          <h2>Hospitalidade começa com uma gestão tranquila.</h2>
          <p>Reservas, pessoas e rotina da pousada, em um só lugar.</p>
        </div>
        <JanelaArco />
        <p className="login__rodape">Castelo do Luar · Sistema de uso interno</p>
      </aside>

      <main className="login__formulario">
        <div className="login__caixa">
          {etapa === 'credenciais' && (
            <form onSubmit={entrar} noValidate>
              <p className="login__passo">Acesso seguro · Etapa 1 de 2</p>
              <h1>Que bom ter você aqui.</h1>
              <p className="texto-apoio">Entre com sua conta para cuidar da rotina da pousada.</p>

              {aviso && <Aviso tom="erro">{aviso}</Aviso>}

              <Campo
                rotulo="E-mail"
                tipo="email"
                autoComplete="username"
                placeholder="Ex.: helena@castelodoluar.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                erro={erros.email}
                required
              />
              <Campo
                rotulo="Senha"
                tipo="password"
                autoComplete="current-password"
                placeholder="Digite sua senha"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                erro={erros.senha}
                required
              />
              <Botao type="submit" tamanho="grande" disabled={enviando}>
                {enviando ? 'Verificando…' : 'Continuar'}
              </Botao>
              <p className="login__nota">Acesso exclusivo à equipe. Suas permissões são definidas pelo gestor.</p>
            </form>
          )}

          {etapa === 'configurar' && (
            <form onSubmit={confirmarCodigo} noValidate>
              <p className="login__passo">Primeiro acesso · Segundo fator</p>
              <h1>Configure o aplicativo</h1>
              <p className="texto-apoio">
                Escaneie o código abaixo com o Google Authenticator, Microsoft Authenticator ou outro app
                compatível. Se preferir, digite a chave manualmente.
              </p>
              <div className="login__qr">
                <QRCodeSVG value={configuracao.uri} size={176} marginSize={2} />
              </div>
              <p className="login__chave">
                Chave manual: <code>{configuracao.segredo}</code>
              </p>
              {aviso && <Aviso tom="erro">{aviso}</Aviso>}
              <Campo
                rotulo="Código de 6 dígitos"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Ex.: 284917"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                ajuda="O código é renovado a cada 30 segundos."
                required
              />
              <Botao type="submit" tamanho="grande" disabled={enviando || codigo.length !== 6}>
                {enviando ? 'Confirmando…' : 'Confirmar e entrar'}
              </Botao>
            </form>
          )}

          {etapa === 'codigo' && (
            <form onSubmit={confirmarCodigo} noValidate>
              <p className="login__passo">Acesso seguro · Etapa 2 de 2</p>
              <h1>Confirme que é você</h1>
              <p className="texto-apoio">Digite o código de 6 dígitos do seu aplicativo autenticador.</p>
              {aviso && <Aviso tom="erro">{aviso}</Aviso>}
              <Campo
                rotulo="Código de verificação"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Ex.: 284917"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                ajuda="O código é renovado a cada 30 segundos."
                required
              />
              <Botao type="submit" tamanho="grande" disabled={enviando || codigo.length !== 6}>
                {enviando ? 'Verificando…' : 'Verificar e entrar'}
              </Botao>
              <Botao
                variante="secundario"
                tamanho="grande"
                onClick={() => {
                  setEtapa('credenciais');
                  setCodigo('');
                  setAviso('');
                }}
              >
                Voltar ao login
              </Botao>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
