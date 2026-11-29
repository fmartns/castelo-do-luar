/**
 * Componentes visuais reutilizados nas telas: botões, campos, cartões, selos e avisos.
 *
 * Todo campo editável recebe placeholder com exemplo de valor, conforme a regra
 * de formulários do projeto. Os rótulos ficam sempre visíveis, nunca só o placeholder.
 */
import { useId } from 'react';

/** Botão padrão. variante: primario, secundario, perigo ou fantasma. */
export function Botao({ variante = 'primario', tamanho, className = '', ...props }) {
  const classes = ['botao', `botao--${variante}`, tamanho ? `botao--${tamanho}` : '', className]
    .filter(Boolean)
    .join(' ');
  return <button type="button" className={classes} {...props} />;
}

/** Cabeçalho de página com título, descrição opcional e ações à direita. */
export function CabecalhoPagina({ titulo, descricao, acoes, children }) {
  return (
    <header className="cabecalho-pagina">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p className="texto-apoio">{descricao}</p>}
        {children}
      </div>
      {acoes && <div className="cabecalho-pagina__acoes">{acoes}</div>}
    </header>
  );
}

/** Cartão branco com borda, usado para agrupar informações. */
export function Cartao({ className = '', children, ...props }) {
  return (
    <section className={`cartao ${className}`} {...props}>
      {children}
    </section>
  );
}

/** Indicador numérico com rótulo, usado nos cartões do painel. */
export function Indicador({ rotulo, valor, detalhe, destaque = false }) {
  return (
    <Cartao className={destaque ? 'indicador indicador--destaque' : 'indicador'}>
      <span className="indicador__rotulo">{rotulo}</span>
      <strong className="indicador__valor">{valor}</strong>
      {detalhe && <span className="indicador__detalhe">{detalhe}</span>}
    </Cartao>
  );
}

/** Selo colorido com o texto do status, sempre acompanhado de texto e não só de cor. */
export function Selo({ tom = 'neutro', children }) {
  return <span className={`selo selo--${tom}`}>{children}</span>;
}

/** Aviso em bloco, usado para sucesso, erro ou informação. */
export function Aviso({ tom = 'info', titulo, children }) {
  return (
    <div className={`aviso aviso--${tom}`} role={tom === 'erro' ? 'alert' : 'status'}>
      {titulo && <strong>{titulo}</strong>}
      {children && <div>{children}</div>}
    </div>
  );
}

/** Estado vazio com mensagem e ação opcional. */
export function Vazio({ titulo, children }) {
  return (
    <div className="vazio">
      <strong>{titulo}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Indicador de carregamento acessível. */
export function Carregando({ texto = 'Carregando informações…' }) {
  return (
    <p className="carregando" role="status">
      {texto}
    </p>
  );
}

/**
 * Campo de formulário com rótulo, placeholder obrigatório e mensagem de erro.
 * tipo pode ser text, number, date, email, password, tel, datetime-local ou textarea.
 */
export function Campo({ rotulo, erro, ajuda, placeholder, tipo = 'text', className = '', ...props }) {
  const id = useId();
  const ajudaId = `${id}-ajuda`;
  const descricaoId = erro ? `${id}-erro` : ajuda ? ajudaId : undefined;
  const controle =
    tipo === 'textarea' ? (
      <textarea id={id} placeholder={placeholder} aria-describedby={descricaoId} {...props} />
    ) : (
      <input
        id={id}
        type={tipo}
        placeholder={placeholder}
        aria-describedby={descricaoId}
        aria-invalid={erro ? 'true' : undefined}
        {...props}
      />
    );
  return (
    <div className={`campo ${erro ? 'campo--erro' : ''} ${className}`}>
      <label htmlFor={id}>
        {rotulo}
        {props.required && <span className="campo__obrigatorio"> *</span>}
      </label>
      {controle}
      {erro ? (
        <small id={`${id}-erro`} className="campo__erro">
          {erro}
        </small>
      ) : (
        ajuda && (
          <small id={ajudaId} className="campo__ajuda">
            {ajuda}
          </small>
        )
      )}
    </div>
  );
}

/**
 * Campo de seleção com opção inicial de placeholder.
 * Recebe opções como lista de { valor, rotulo }.
 */
export function Seletor({ rotulo, erro, ajuda, placeholder = 'Selecione…', opcoes, className = '', ...props }) {
  const id = useId();
  return (
    <div className={`campo ${erro ? 'campo--erro' : ''} ${className}`}>
      <label htmlFor={id}>
        {rotulo}
        {props.required && <span className="campo__obrigatorio"> *</span>}
      </label>
      <select id={id} aria-invalid={erro ? 'true' : undefined} {...props}>
        {placeholder !== null && <option value="">{placeholder}</option>}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      {erro ? (
        <small className="campo__erro">{erro}</small>
      ) : (
        ajuda && <small className="campo__ajuda">{ajuda}</small>
      )}
    </div>
  );
}

/** Estatística de linha de uma tabela ou lista, com rótulo e valor. */
export function Dado({ rotulo, children }) {
  return (
    <div className="dado">
      <span>{rotulo}</span>
      <strong>{children}</strong>
    </div>
  );
}

/** Ícone de menu hambúrguer, desenhado com traço fino e herdando a cor do texto. */
export function IconeMenu() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

/** Ícone de fechar (X), com traço fino e cor herdada do texto. */
export function IconeFechar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
