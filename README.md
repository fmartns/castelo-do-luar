# Castelo do Luar: Sistema Inteligente de Gestão Hoteleira

Sistema web de gestão para a pousada **Castelo do Luar** (Penha/SC), desenvolvido como projeto de extensão do curso de Engenharia de Software da Univali. O sistema centraliza o calendário de reservas, o check-in e check-out, as tarefas de limpeza e manutenção, o relacionamento com leads, o controle financeiro e um painel de indicadores, além de uma tela de configurações para usuários, permissões e canais de venda.

## Funcionalidades

- **Painel:** indicadores do dia, ocupação e resultado de caixa (somente realizado).
- **Calendário e reservas:** agenda do dia e grade de disponibilidade dos próximos 14 dias com a tarifa base de cada suíte (célula livre leva à nova reserva), cadastro, alteração e cancelamento de reservas, com bloqueio de sobreposição (anti-overbooking).
- **Check-in e check-out:** só permite entrada com suíte limpa e sem manutenção em aberto; o check-out gera a tarefa de limpeza.
- **Suítes e tarefas:** estado de limpeza e manutenção de cada suíte, e tarefas da equipe de operação.
- **Hóspedes e leads:** cadastro de hóspedes com histórico de estadias e acompanhamento de interessados.
- **Financeiro:** receitas e despesas, previstas ou realizadas, com vínculo a reserva ou suíte.
- **Configurações:** dados da pousada, equipe e perfis, matriz de permissões e canais de venda (Booking e Airbnb, em modo simulado).
- **Acesso seguro:** login com e-mail, senha e segundo fator (TOTP), com permissões por perfil: gestor, recepção, operação e financeiro.

## Telas do sistema

Capturas da aplicação publicada em https://castelo.fmartns.dev, com os dados de demonstração.

| | |
| --- | --- |
| **Login (senha)**<br><img src="docs/telas/01-login.png" alt="Tela de login com e-mail e senha"> | **Login (segundo fator)**<br><img src="docs/telas/02-login-2fa.png" alt="Etapa do código do aplicativo autenticador"> |
| **Painel**<br><img src="docs/telas/03-painel.png" alt="Painel com indicadores do dia e do caixa"> | **Calendário e disponibilidade**<br><img src="docs/telas/04-calendario.png" alt="Agenda do dia e grade de disponibilidade de 14 dias"> |
| **Reservas**<br><img src="docs/telas/05-reservas.png" alt="Lista de reservas com filtros"> | **Suítes**<br><img src="docs/telas/06-suites.png" alt="Cartões das suítes com ocupação, limpeza e manutenção"> |
| **Financeiro**<br><img src="docs/telas/07-financeiro.png" alt="Lançamentos de receitas e despesas"> | **Histórico do hóspede**<br><img src="docs/telas/08-hospede-historico.png" alt="Contato, indicadores e estadias de um hóspede"> |

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, qrcode.react |
| Backend | Python 3.13, Django 5.2, Django REST Framework, pyotp (2FA), WhiteNoise, Gunicorn |
| Banco de dados | PostgreSQL (produção, em Docker) e SQLite (desenvolvimento local) |
| Deploy | Docker Compose em servidor próprio, Caddy para HTTPS e GitHub Actions |

## Estrutura do repositório

```
castelo-do-luar/
├── backend/          API Django (apps: accounts, hospedagem, operacao, crm, financeiro, painel, canais, core)
├── frontend/         Aplicação React (Vite)
├── Dockerfile        Imagem de produção (compila o React e sobe o Django)
├── deploy/           Docker Compose e configuração do Caddy do servidor
├── .github/          Workflow de deploy automático
└── README.md
```

Em produção, o Django serve a API em `/api/` e também o frontend compilado. Não há um segundo serviço para o React.

## Instalação e execução local

### Pré-requisitos

- Python 3.13
- Node.js 22 (ou versão LTS recente)
- npm

### 1. Backend

```bash
cd backend
python3.13 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate         # cria as tabelas
python manage.py popular_demo    # carrega os dados de demonstração
python manage.py runserver       # API em http://127.0.0.1:8000
```

Sem nenhuma variável de ambiente, o backend usa SQLite em `backend/db.sqlite3` e modo de desenvolvimento.

### 2. Frontend

Em outro terminal:

```bash
cd frontend
npm i
npm run dev                      # aplicação em http://localhost:5173
```

O Vite encaminha as chamadas `/api` para `http://127.0.0.1:8000`, então o backend precisa estar rodando.

Para testar o frontend já compilado, servido pelo próprio Django:

```bash
cd frontend && npm run build
cd ../backend && python manage.py runserver
```

Depois acesse `http://127.0.0.1:8000`.

### 3. Testes automatizados

```bash
cd backend
python manage.py test
```

## Variáveis de ambiente

O modelo completo está em [`backend/.env.example`](backend/.env.example). Em desenvolvimento local, todas são opcionais. No ambiente de produção, as variáveis ficam nos secrets e variables do GitHub (veja a seção Deploy).

| Variável | Uso |
| --- | --- |
| `DJANGO_SECRET_KEY` | Chave secreta do Django. Obrigatória com `DJANGO_DEBUG=0`. |
| `DJANGO_DEBUG` | `1` em desenvolvimento, `0` em produção. |
| `DJANGO_ALLOWED_HOSTS` | Hosts aceitos, separados por vírgula. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Origens HTTPS confiáveis para formulários. |
| `DATABASE_URL` | URL do PostgreSQL. Sem ela, usa SQLite. |
| `DJANGO_SECURE_SSL_REDIRECT` | `1` redireciona HTTP para HTTPS. |
| `CARREGAR_DEMO` | `1` carrega os dados de demonstração ao iniciar o servidor. |

O frontend não usa variáveis de ambiente, porque a API é servida pelo mesmo domínio.

## Banco de dados

- **Criação das tabelas:** as migrações do Django geram todas as tabelas. Basta rodar `python manage.py migrate` no banco vazio.
- **Dados mínimos:** `python manage.py popular_demo` é idempotente e cria as oito suítes, hóspedes, reservas, lançamentos, tarefas, leads e os quatro usuários de teste. Pode ser executado várias vezes sem duplicar registros.

### Usar PostgreSQL na máquina local (opcional)

Por padrão, o projeto usa SQLite. Para testar com o mesmo banco da produção, suba um PostgreSQL em Docker e aponte a `DATABASE_URL` para ele:

```bash
docker run -d --name castelo-db -p 5432:5432 \
  -e POSTGRES_USER=castelo -e POSTGRES_PASSWORD=castelo -e POSTGRES_DB=castelo_do_luar \
  postgres:17-alpine

export DATABASE_URL=postgres://castelo:castelo@localhost:5432/castelo_do_luar
cd backend
python manage.py migrate
python manage.py popular_demo
```

Em outro banco (como um PostgreSQL gerenciado), basta trocar a URL pela informada pelo provedor, no formato `postgres://usuario:senha@host:porta/banco`.

## Usuários de teste

Todos usam a mesma senha e o mesmo segredo de 2FA.

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Gestor | helena@castelodoluar.com.br | CasteloDemo2026! |
| Recepção | marina@castelodoluar.com.br | CasteloDemo2026! |
| Operação | joana@castelodoluar.com.br | CasteloDemo2026! |
| Financeiro | pedro@castelodoluar.com.br | CasteloDemo2026! |

**Segundo fator (TOTP):** cadastre a chave `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP` em um aplicativo autenticador (Google Authenticator, Microsoft Authenticator ou similar) como chave manual, em conta baseada em tempo, ou leia o QR code abaixo com o aplicativo:

<p align="center">
  <img src="docs/qr-2fa-demo.png" alt="QR code do segundo fator dos usuários de teste" width="220">
</p>

Também é possível gerar o código no terminal:

```bash
cd backend
python -c "import pyotp; print(pyotp.TOTP('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP').now())"
```

> Estas credenciais são apenas para demonstração e estão públicas neste repositório. Não use dados reais de hóspedes com elas e troque as senhas antes de qualquer uso de produção.

## Deploy

- **Aplicação pública:** https://castelo.fmartns.dev
- **Painel administrativo Django:** https://castelo.fmartns.dev/admin/ (somente para diagnóstico técnico)

O frontend e a API são servidos pelo mesmo endereço, então não há um segundo link. As chamadas da interface vão para `/api/` no próprio domínio.

### Publicação automática no servidor

A cada push na `main`, o workflow [`deploy-teste.yml`](.github/workflows/deploy-teste.yml) roda os testes e atualiza o servidor por SSH. No servidor, o Docker Compose ([`deploy/docker-compose.yml`](deploy/docker-compose.yml)) sobe a aplicação e o PostgreSQL, e o Caddy ([`deploy/castelo.caddy`](deploy/castelo.caddy)) cuida do HTTPS. As variáveis ficam no GitHub, em **Settings > Secrets and variables > Actions**:

| Nome | Tipo | Uso |
|---|---|---|
| `DEPLOY_SSH_KEY` | secret | Chave privada do usuário de deploy |
| `DEPLOY_KNOWN_HOSTS` | secret | Impressão digital do servidor, para evitar conexão a um host falso |
| `DJANGO_SECRET_KEY` | secret | Chave secreta do Django |
| `POSTGRES_PASSWORD` | secret | Senha do banco |
| `DEPLOY_HOST` e `DEPLOY_USER` | variable | Endereço e usuário do servidor |
| `DOMINIO` | variable | Domínio do ambiente, usado em hosts permitidos e origens CSRF |
| `CARREGAR_DEMO` | variable | 1 carrega os dados de demonstração na inicialização |

O arquivo `deploy/.env` é gerado no servidor a cada deploy e não é versionado.

## Equipe

- Filipe Martins da Silva
- Giovanne Dutra
- Gabriel Dutra
