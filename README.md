# AgentBridge

**Conecte agentes de IA ao WhatsApp em minutos.**

> **Prova de conceito (POC)** — Base técnica do AgentBridge em desenvolvimento ativo. Produto comercial (licenciamento, portal, cloud) em roadmap.

Plataforma self-hosted para conectar **WhatsApp**, **IA**, **automações**, **N8N**, **Cursor**, **Claude Code** e **OpenAI Agents** — via **Dashboard**, **API REST**, **Webhooks** e **MCP**.

Não é apenas uma API de WhatsApp. Não é apenas um wrapper do `whatsapp-web.js`.

## Funcionalidades

- **Gerenciamento de Instâncias** — Criar, listar, iniciar, parar, reiniciar e remover instâncias
- **Autenticação WhatsApp** — QR Code e Pairing Code com atualização em tempo real via Socket.IO
- **Persistência de Sessões** — Sessões sobrevivem reinício da API, container e servidor
- **API REST** — Endpoints completos com Swagger/OpenAPI
- **MCP Server** — Ferramentas para integração com LLMs via Model Context Protocol
- **Dashboard Admin** — Login JWT, monitoramento em tempo real, envio de mensagens, logs e eventos com preview
- **Filas BullMQ** — Processamento assíncrono de operações
- **Redis** — Cache de instâncias, status em tempo real e filas
- **Eventos e Logs** — Histórico completo de eventos whatsapp-web.js

## Stack

| Camada | Tecnologias |
|--------|-------------|
| Backend | Node.js, Express, whatsapp-web.js, Puppeteer |
| Banco | MongoDB, Mongoose |
| Cache/Filas | Redis, BullMQ |
| Real-time | Socket.IO |
| Auth | JWT + Refresh Token |
| Docs | Swagger/OpenAPI |
| MCP | @modelcontextprotocol/sdk |
| Frontend | Bootstrap 5, EJS |
| Infra | Docker, Docker Compose |

## Arquitetura

```
src/
├── api/              # Rotas REST
├── controllers/      # Controllers (sem lógica de negócio)
├── services/         # Camada de serviços
├── repositories/     # Acesso a dados
├── models/           # Schemas Mongoose
├── middlewares/      # Auth, validação, erros
├── whatsapp/
│   ├── providers/
│   │   ├── WhatsappProvider.js       # Interface abstrata
│   │   └── WhatsappWebJsProvider.js  # Implementação whatsapp-web.js
│   └── InstanceManager.js
├── jobs/             # Workers BullMQ
├── queues/           # Definição de filas
├── websocket/        # Socket.IO
├── dashboard/        # Views EJS + assets
├── mcp/              # MCP Server
└── config/           # Configurações e DI container
```

**Regra fundamental:** Nenhum controller, service ou MCP utiliza `whatsapp-web.js` diretamente. Toda comunicação passa pela camada `WhatsappProvider`.

## Início Rápido

### Docker (Recomendado)

```bash
cp .env.example .env
docker compose up -d --build
```

Acesse:
- **Dashboard:** http://localhost:3000/dashboard
- **API Docs:** http://localhost:3000/docs
- **Health:** http://localhost:3000/health

### Interessado?

Gostou do projeto ou quer acompanhar o produto comercial?

**[Abra uma Issue](./issues/new)** neste repositório contando:

- O que você quer construir
- Seu caso de uso (automação, IA, integração, etc.)
- Se prefere self-hosted ou cloud

Respondemos por lá.

**Guia completo:** [docs/GUIA-DE-USO.md](docs/GUIA-DE-USO.md) (instalação, API, webhooks, **MCP passo a passo**)

### Desenvolvimento Local

```bash
cp .env.example .env
# Ajuste MONGODB_URI e REDIS_HOST para localhost

npm install
npm run dev
```

Requisitos: Node.js 18+, MongoDB 7+, Redis 7+

## Dashboard

Painel administrativo em `/dashboard` com tema escuro, atualização em tempo real via Socket.IO.

| Recurso | Descrição |
|---------|-----------|
| Login | Autenticação JWT em `/dashboard/login` |
| Instâncias | Criar, iniciar, parar, reiniciar e excluir |
| Detalhes | QR Code, pairing code, perfil, logs, eventos e chats |
| Mensagens | Envio de texto direto pela interface |
| Tempo real | Status, logs, eventos e estatísticas ao vivo |

**Credenciais padrão** (configuráveis via `.env`):

```
Email: admin@localhost
Password: admin123
```

Esqueceu a senha ou o admin foi criado com outro valor? Rode:

```bash
npm run reset-admin
```

Isso redefine a senha para o que estiver em `ADMIN_EMAIL` / `ADMIN_PASSWORD` no `.env` (e revoga sessões antigas).

### Limpar logs do dashboard

```bash
# Uma instância
npm run clear-logs -- 6a31d67df6bb933cdf893bce

# Todas as instâncias
npm run clear-logs -- --all

# Logs + eventos (histórico completo da instância)
npm run clear-logs -- --all --events
```

### Eventos Socket.IO

Conecte com JWT: `io({ auth: { token: accessToken } })`

| Sala | Evento | Descrição |
|------|--------|-----------|
| `join:dashboard` | `dashboard:stats` | Estatísticas atualizadas |
| `join:dashboard` | `instance:status` | Status de instância |
| `join:dashboard` | `instance:updated` | Instância atualizada |
| `join:instance` | `instance:qr` | QR Code gerado |
| `join:instance` | `instance:log` | Log em tempo real |
| `join:instance` | `instance:event` | Evento WhatsApp (com preview) |
| `join:instance` | `instance:error` | Erro na instância |
| `join:instance` | `message:sent` | Mensagem enviada com sucesso |

Eventos de baixo nível (`whatsapp:message`, etc.) também são emitidos para integrações avançadas.

## Autenticação

Credenciais padrão (seed automático):

```
Email: admin@localhost
Password: admin123
```

### Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@localhost","password":"admin123"}'
```

Use o `accessToken` retornado no header:

```
Authorization: Bearer <accessToken>
```

### API Key (gerenciado pelo admin)

As API Keys são criadas no **Dashboard → API Keys** (somente admin). Cada chave é exibida **uma única vez** na criação.

### Webhooks (por evento)

Webhooks são configurados no **Dashboard → Webhooks** (somente admin). Para cada endpoint você escolhe:

- **URL** de destino (POST JSON)
- **Eventos** específicos (plataforma e/ou WhatsApp)
- **Instância** opcional (vazio = todas as instâncias)
- **Secret** opcional para assinatura HMAC (`X-Webhook-Signature`)

Payload enviado:

```json
{
  "event": "message",
  "instanceId": "…",
  "timestamp": "2026-06-17T12:00:00.000Z",
  "data": { }
}
```

Eventos de plataforma: `instance.created`, `instance.deleted`, `instance.status`, `instance.qr`, `instance.error`, `instance.started`, `instance.stopped`, `instance.logout`, `message.sent`.

Eventos WhatsApp (via `whatsapp-web.js`): `qr`, `ready`, `authenticated`, `message`, `group_join`, entre outros — lista completa em `GET /api/v1/webhooks/events`.

API REST (admin JWT):

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/v1/webhooks/events` | Lista eventos disponíveis |
| GET | `/api/v1/webhooks` | Lista webhooks |
| POST | `/api/v1/webhooks` | Cria webhook |
| PUT | `/api/v1/webhooks/:id` | Atualiza webhook |
| DELETE | `/api/v1/webhooks/:id` | Remove webhook |
| POST | `/api/v1/webhooks/:id/test` | Envia evento de teste |

```bash
curl http://localhost:3000/api/v1/instances \
  -H "X-API-Key: wp_sua_chave_gerada_no_dashboard"
```

**Headers aceitos:**
- `X-API-Key: wp_...` (recomendado)
- `Authorization: Bearer wp_...`
- `Authorization: ApiKey wp_...`

**MCP:** configure a mesma chave no `env` do cliente:

```json
"API_KEY": "wp_sua_chave_gerada_no_dashboard"
```

> Opcional: `API_KEY` no `.env` do servidor funciona como chave estática legada. Se não houver chaves no banco nem no `.env`, API e MCP funcionam sem chave (apenas JWT no dashboard).

### Login JWT (dashboard)

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/v1/api-keys` | Listar API keys (admin) |
| POST | `/api/v1/api-keys` | Criar API key (admin) |
| POST | `/api/v1/api-keys/:id/revoke` | Revogar API key |
| DELETE | `/api/v1/api-keys/:id` | Excluir API key |
| GET | `/api/v1/webhooks/events` | Listar eventos de webhook (admin) |
| GET | `/api/v1/webhooks` | Listar webhooks (admin) |
| POST | `/api/v1/webhooks` | Criar webhook (admin) |
| PUT | `/api/v1/webhooks/:id` | Atualizar webhook (admin) |
| DELETE | `/api/v1/webhooks/:id` | Excluir webhook (admin) |
| POST | `/api/v1/webhooks/:id/test` | Testar webhook (admin) |

### Instâncias

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/api/v1/instances` | Criar instância |
| GET | `/api/v1/instances` | Listar instâncias |
| GET | `/api/v1/instances/:id` | Detalhes |
| DELETE | `/api/v1/instances/:id` | Remover |
| POST | `/api/v1/instances/:id/start` | Iniciar |
| POST | `/api/v1/instances/:id/stop` | Parar |
| POST | `/api/v1/instances/:id/restart` | Reiniciar |
| POST | `/api/v1/instances/:id/logout` | Deslogar |
| GET | `/api/v1/instances/:id/qrcode` | QR Code |
| POST | `/api/v1/instances/:id/pairing-code` | Pairing Code |
| GET | `/api/v1/instances/:id/logs` | Logs |
| GET | `/api/v1/instances/:id/events` | Eventos |

### Operações WhatsApp

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| POST | `/api/v1/messages/send` | Enviar mensagem |
| POST | `/api/v1/messages/send-media` | Enviar mídia |
| GET | `/api/v1/chats?instanceId=` | Listar chats |
| GET | `/api/v1/chats/:id?instanceId=` | Detalhes do chat |
| GET | `/api/v1/contacts?instanceId=` | Listar contatos |
| GET | `/api/v1/groups?instanceId=` | Listar grupos |
| GET | `/api/v1/profile?instanceId=` | Perfil conectado |

### Health Check

```bash
GET /health
```

```json
{
  "status": "UP",
  "mongodb": "UP",
  "redis": "UP",
  "instances": {
    "connected": 0,
    "disconnected": 0
  }
}
```

## MCP Server

O MCP roda **separado** da API (`npm run dev`). Ele acessa MongoDB/Redis e os serviços do projeto, mas **não compartilha** o browser WhatsApp que está na memória do servidor HTTP.

### Instalar no Cursor

1. Copie o template para a raiz do projeto:

```bash
mkdir -p .cursor
cp mcp/cursor-mcp.json .cursor/mcp.json
```

2. Edite `.cursor/mcp.json` e troque os caminhos absolutos:

**macOS / Linux**
```json
{
  "mcpServers": {
    "whatsapp-platform": {
      "command": "node",
      "args": [
        "/Users/SEU_USUARIO/dev/whatsapp-web-api-tool/src/mcp/server.js"
      ],
      "env": {
        "NODE_ENV": "development",
        "MONGODB_URI": "mongodb://localhost:27017/whatsapp-platform",
        "REDIS_HOST": "localhost",
        "REDIS_PORT": "6379",
        "SESSIONS_PATH": "/Users/SEU_USUARIO/dev/whatsapp-web-api-tool/sessions",
        "PUPPETEER_EXECUTABLE_PATH": "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "PUPPETEER_HEADLESS": "true",
        "API_KEY": "wp_sua_chave_criada_no_dashboard"
      }
    }
  }
}
```

**Windows**
```json
{
  "mcpServers": {
    "whatsapp-platform": {
      "command": "node",
      "args": [
        "C:\\Users\\SEU_USUARIO\\dev\\whatsapp-web-api-tool\\src\\mcp\\server.js"
      ],
      "env": {
        "NODE_ENV": "development",
        "MONGODB_URI": "mongodb://localhost:27017/whatsapp-platform",
        "REDIS_HOST": "localhost",
        "REDIS_PORT": "6379",
        "SESSIONS_PATH": "C:\\Users\\SEU_USUARIO\\dev\\whatsapp-web-api-tool\\sessions",
        "PUPPETEER_EXECUTABLE_PATH": "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "PUPPETEER_HEADLESS": "true",
        "API_KEY": "wp_sua_chave_criada_no_dashboard"
      }
    }
  }
}
```

3. No Cursor: **Settings → MCP** (ou reinicie o Cursor) e confirme que `whatsapp-platform` aparece conectado.

4. Template versionado em [`mcp/cursor-mcp.json`](mcp/cursor-mcp.json).

> **API_KEY:** crie em **Dashboard → API Keys** e cole no `env` do MCP. Se não houver chaves no banco nem `API_KEY` no `.env` do servidor, o MCP funciona sem chave (somente em dev).

> **Operações ao vivo** (enviar mensagem, listar chats conectados) exigem o **servidor API** rodando com a instância conectada. O MCP sozinho gerencia instâncias via banco/filas, mas não usa o mesmo processo do browser já aberto no `npm run dev`.

### Ferramentas MCP

- `list_instances`, `get_instance`, `get_instance_status`
- `start_instance`, `stop_instance`, `restart_instance`, `logout_instance`
- `get_qrcode`, `get_pairing_code`
- `send_message`, `send_media`
- `list_chats`, `get_chat`, `list_contacts`, `list_groups`, `get_profile`

## Status de Instância

```
CREATED → STARTING → WAITING_QR / WAITING_PAIRING_CODE → CONNECTING → CONNECTED
                                                                    ↓
                                              DISCONNECTED / LOGGED_OUT / ERROR / CONFLICT
```

## Filas BullMQ

| Fila | Descrição |
|------|-----------|
| `instance-start` | Inicialização de instâncias |
| `instance-stop` | Parada de instâncias |
| `instance-restart` | Reinício de instâncias |
| `message-send` | Envio assíncrono de mensagens |
| `event-processing` | Processamento de eventos WhatsApp |

## Persistência

Volumes Docker:
- `whatsapp_sessions` — Sessões WhatsApp (LocalAuth)
- `mongodb_data` — Banco de dados
- `redis_data` — Cache e filas

## Variáveis de Ambiente

| Variável | Descrição | Padrão |
|----------|-----------|--------|
| `PORT` | Porta da API | `3000` |
| `MONGODB_URI` | URI MongoDB | `mongodb://localhost:27017/whatsapp-platform` |
| `REDIS_HOST` | Host Redis | `localhost` |
| `JWT_SECRET` | Secret JWT | — |
| `SESSIONS_PATH` | Diretório de sessões | `./sessions` |
| `ADMIN_EMAIL` | Email admin inicial | `admin@localhost` |
| `ADMIN_PASSWORD` | Senha admin inicial | `admin123` |
| `API_KEY` | Chave de API (opcional) | — (desabilitado) |

## Segurança

- JWT com Refresh Token
- API Key opcional (`API_KEY`) para REST e MCP
- Login obrigatório no dashboard (token em `localStorage`)
- Socket.IO com autenticação JWT opcional
- Rate Limiting (100 req/15min por padrão)
- Helmet (headers de segurança)
- CORS configurável
- Validação Joi em todos endpoints

> **Produção:** altere `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_PASSWORD` e configure `API_KEY` antes de expor publicamente.

## Aviso — WhatsApp

Este projeto usa [`whatsapp-web.js`](https://github.com/pedroslopez/whatsapp-web.js), que **não é a API oficial do WhatsApp Business**. Use por sua conta e risco, respeitando os [Termos de Serviço do WhatsApp](https://www.whatsapp.com/legal).

## Licença

Código disponível como **prova de conceito** para avaliação e aprendizado. Uso comercial requer autorização — entre em contato via [Issues](./issues/new). Veja [LICENSE](LICENSE).
