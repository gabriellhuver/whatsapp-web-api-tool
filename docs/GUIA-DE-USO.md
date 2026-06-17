# Guia de Uso — AgentBridge

Documentação prática para instalar, configurar e usar a plataforma no dia a dia.

---

## Índice

1. [Instalação](#1-instalação)
2. [Primeiro acesso](#2-primeiro-acesso)
3. [Conectar um número WhatsApp](#3-conectar-um-número-whatsapp)
4. [Dashboard](#4-dashboard)
5. [API REST](#5-api-rest)
6. [API Keys](#6-api-keys)
7. [Webhooks](#7-webhooks)
8. [MCP (Cursor / Claude)](#8-mcp-cursor--claude)
9. [Integrações comuns](#9-integrações-comuns)
10. [Scripts úteis](#10-scripts-úteis)
11. [Produção](#11-produção)
12. [Problemas comuns](#12-problemas-comuns)

---

## 1. Instalação

### Opção A — Docker (recomendado)

```bash
cp .env.example .env
docker compose up -d --build
```

Aguarde os containers ficarem saudáveis:

```bash
docker compose ps
curl http://localhost:3000/health
```

### Opção B — Local (desenvolvimento)

Requisitos: **Node.js 18+**, **MongoDB 7+**, **Redis 7+**, **Chrome/Chromium**

```bash
cp .env.example .env
npm install
npm run dev
```

No `.env`, use:

```env
MONGODB_URI=mongodb://localhost:27017/whatsapp-platform
REDIS_HOST=localhost
```

### URLs após subir

| URL | Descrição |
|-----|-----------|
| http://localhost:3000/dashboard | Painel administrativo |
| http://localhost:3000/docs | Documentação Swagger da API |
| http://localhost:3000/health | Status do servidor |

---

## 2. Primeiro acesso

1. Acesse http://localhost:3000/dashboard/login
2. Use as credenciais padrão (altere no `.env` antes de produção):

```
Email: admin@localhost
Senha: admin123
```

3. Após o login, você verá a lista de instâncias e estatísticas.

### Redefinir senha do admin

```bash
npm run reset-admin
```

Isso aplica `ADMIN_EMAIL` e `ADMIN_PASSWORD` do `.env` e revoga sessões antigas.

---

## 3. Conectar um número WhatsApp

### Criar instância

**Pelo dashboard:** clique em **Nova instância**, informe um nome e confirme.

**Pela API:**

```bash
curl -X POST http://localhost:3000/api/v1/instances \
  -H "Authorization: Bearer SEU_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "atendimento"}'
```

### Iniciar e autenticar

1. Na lista, clique em **Iniciar** (ou `POST /api/v1/instances/:id/start`)
2. O status muda para `WAITING_QR` ou `WAITING_PAIRING_CODE`
3. Escolha um método:

| Método | Como usar |
|--------|-----------|
| **QR Code** | Abra a instância no dashboard e escaneie com o WhatsApp do celular |
| **Pairing Code** | Gere o código na instância e digite no WhatsApp → Aparelhos conectados |

4. Quando conectado, o status fica `CONNECTED` e o número aparece no perfil da instância.

### Ciclo de vida do status

```
CREATED → STARTING → WAITING_QR / WAITING_PAIRING_CODE → CONNECTING → CONNECTED
```

Estados de erro: `DISCONNECTED`, `LOGGED_OUT`, `ERROR`, `CONFLICT`

> **Dica:** marque **Auto start** na criação para a instância subir automaticamente após reinício do servidor.

---

## 4. Dashboard

### Página principal (`/dashboard`)

- Visão geral de todas as instâncias
- Cards com totais (conectadas, desconectadas, etc.)
- Ações: criar, iniciar, parar, reiniciar, excluir

### Detalhe da instância (`/dashboard/instances/:id`)

| Aba / área | Função |
|------------|--------|
| QR / Pairing | Autenticar o número |
| Perfil | Nome, foto e telefone conectado |
| Enviar mensagem | Teste rápido de envio |
| Logs | Operações do sistema em tempo real |
| Eventos | Eventos do WhatsApp (mensagens, grupos, etc.) |
| Chats | Lista de conversas da sessão ativa |

### API Keys (`/dashboard/api-keys`)

Crie chaves para integrações externas (N8N, scripts, MCP). A chave completa (`wp_...`) é exibida **apenas uma vez** na criação.

### Webhooks (`/dashboard/webhooks`)

Configure URLs que recebem eventos em tempo real (veja [seção 7](#7-webhooks)).

---

## 5. API REST

Base URL: `http://localhost:3000/api/v1`

Documentação interativa: http://localhost:3000/docs

### Autenticação

**Login (obter token):**

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@localhost","password":"admin123"}'
```

Use o `accessToken` retornado:

```
Authorization: Bearer <accessToken>
```

**Ou use API Key** (recomendado para integrações):

```
X-API-Key: wp_sua_chave
```

### Enviar mensagem

```bash
curl -X POST http://localhost:3000/api/v1/messages/send \
  -H "X-API-Key: wp_sua_chave" \
  -H "Content-Type: application/json" \
  -d '{
    "instanceId": "ID_DA_INSTANCIA",
    "to": "5511999999999@c.us",
    "message": "Olá do AgentBridge!"
  }'
```

> O número deve incluir código do país, sem `+`. Sufixo `@c.us` para contatos individuais.

### Listar instâncias

```bash
curl http://localhost:3000/api/v1/instances \
  -H "X-API-Key: wp_sua_chave"
```

### Endpoints principais

| Recurso | Endpoints |
|---------|-----------|
| Instâncias | `GET/POST /instances`, `POST /instances/:id/start\|stop\|restart` |
| Mensagens | `POST /messages/send`, `POST /messages/send-media` |
| Chats | `GET /chats?instanceId=` |
| Contatos | `GET /contacts?instanceId=` |
| Grupos | `GET /groups?instanceId=` |
| Perfil | `GET /profile?instanceId=` |

---

## 6. API Keys

1. Acesse **Dashboard → API Keys**
2. Clique em **Nova API Key**, dê um nome
3. Copie a chave `wp_...` imediatamente — ela não será exibida novamente
4. Use em integrações:

```bash
curl http://localhost:3000/api/v1/instances \
  -H "X-API-Key: wp_sua_chave"
```

Headers aceitos:

- `X-API-Key: wp_...` (recomendado)
- `Authorization: Bearer wp_...`
- `Authorization: ApiKey wp_...`

---

## 7. Webhooks

Webhooks enviam um `POST` JSON para sua URL quando eventos ocorrem.

### Configurar pelo dashboard

1. **Dashboard → Webhooks → Novo webhook**
2. Informe a **URL** de destino (HTTPS em produção)
3. Selecione os **eventos** desejados
4. Opcional: filtre por **instância** específica
5. Opcional: defina um **secret** para assinatura HMAC

### Payload recebido

```json
{
  "event": "message",
  "instanceId": "abc123",
  "timestamp": "2026-06-17T12:00:00.000Z",
  "data": { }
}
```

Headers enviados:

- `X-Webhook-Event` — nome do evento
- `X-Webhook-Signature` — HMAC-SHA256 (se secret configurado)

### Eventos disponíveis

**Plataforma:** `instance.created`, `instance.deleted`, `instance.status`, `instance.qr`, `message.sent`, entre outros.

**WhatsApp:** `message`, `qr`, `ready`, `authenticated`, `group_join`, etc.

Lista completa: `GET /api/v1/webhooks/events`

### Testar webhook

No dashboard, use o botão **Testar** na webhook criada, ou:

```bash
curl -X POST http://localhost:3000/api/v1/webhooks/ID_DO_WEBHOOK/test \
  -H "Authorization: Bearer SEU_TOKEN"
```

---

## 8. MCP (Cursor / Claude)

O MCP (Model Context Protocol) permite que agentes de IA usem o WhatsApp como ferramenta — listar instâncias, ler QR Code, enviar mensagens, etc.

### Pré-requisitos

Antes de configurar o MCP:

1. **MongoDB e Redis** rodando (local ou via Docker)
2. **Servidor API** ativo — `npm run dev` ou `docker compose up`
3. **API Key** criada em **Dashboard → API Keys** (recomendado)

### Instalação no Cursor (passo a passo)

**1.** Na raiz do projeto, copie o template:

```bash
mkdir -p .cursor
cp mcp/cursor-mcp.json .cursor/mcp.json
```

**2.** Edite `.cursor/mcp.json` com os **caminhos absolutos** do seu computador.

**macOS / Linux** — exemplo:

```json
{
  "mcpServers": {
    "agentbridge": {
      "command": "node",
      "args": [
        "/Users/SEU_USUARIO/dev/agentbridge/whatsapp-web-api-tool/src/mcp/server.js"
      ],
      "env": {
        "NODE_ENV": "development",
        "MONGODB_URI": "mongodb://localhost:27017/whatsapp-platform",
        "REDIS_HOST": "localhost",
        "REDIS_PORT": "6379",
        "SESSIONS_PATH": "/Users/SEU_USUARIO/dev/agentbridge/whatsapp-web-api-tool/sessions",
        "PUPPETEER_EXECUTABLE_PATH": "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "PUPPETEER_HEADLESS": "true",
        "API_KEY": "wp_sua_chave_criada_no_dashboard"
      }
    }
  }
}
```

**Windows** — exemplo:

```json
{
  "mcpServers": {
    "agentbridge": {
      "command": "node",
      "args": [
        "C:\\Users\\SEU_USUARIO\\dev\\agentbridge\\whatsapp-web-api-tool\\src\\mcp\\server.js"
      ],
      "env": {
        "NODE_ENV": "development",
        "MONGODB_URI": "mongodb://localhost:27017/whatsapp-platform",
        "REDIS_HOST": "localhost",
        "REDIS_PORT": "6379",
        "SESSIONS_PATH": "C:\\Users\\SEU_USUARIO\\dev\\agentbridge\\whatsapp-web-api-tool\\sessions",
        "PUPPETEER_EXECUTABLE_PATH": "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "PUPPETEER_HEADLESS": "true",
        "API_KEY": "wp_sua_chave_criada_no_dashboard"
      }
    }
  }
}
```

**3.** Substitua nos exemplos acima:

| Campo | O que colocar |
|-------|----------------|
| `args[0]` | Caminho absoluto até `src/mcp/server.js` |
| `SESSIONS_PATH` | Caminho absoluto da pasta `sessions/` do projeto |
| `PUPPETEER_EXECUTABLE_PATH` | Caminho do Chrome/Chromium instalado |
| `API_KEY` | Chave `wp_...` criada no dashboard |

**4.** Reinicie o Cursor (ou abra **Settings → MCP**) e confirme que `agentbridge` aparece **conectado** (indicador verde).

**5.** Teste no chat do Cursor:

```
Liste as instâncias WhatsApp disponíveis
```

O agente deve chamar a ferramenta `list_instances` e retornar o resultado.

### Usando com Docker

Se a API roda em Docker (`docker compose up`), o MCP no host ainda conecta ao mesmo banco exposto na porta local:

```json
"MONGODB_URI": "mongodb://localhost:27017/whatsapp-platform",
"REDIS_HOST": "localhost",
"REDIS_PORT": "6379"
```

> As sessões WhatsApp ficam no volume Docker. Para operações ao vivo (enviar mensagem, listar chats), mantenha o container `api` rodando com a instância conectada.

### Testar o MCP manualmente (opcional)

```bash
npm run mcp
```

O processo inicia em modo stdio (fica aguardando o cliente MCP conectar). Use o Cursor para conectar — não é necessário rodar `npm run mcp` separado; o Cursor inicia o processo automaticamente via `.cursor/mcp.json`.

### Importante

- O MCP roda em **processo separado** do servidor HTTP
- Para **enviar mensagens** e **listar chats** de uma sessão já conectada, o servidor API (`npm run dev` ou Docker) também precisa estar rodando
- O MCP gerencia instâncias via banco/filas; o browser WhatsApp ativo fica no processo da API

### Ferramentas disponíveis

| Ferramenta | Descrição |
|------------|-----------|
| `list_instances` | Lista todas as instâncias |
| `get_instance` | Detalhes de uma instância |
| `get_instance_status` | Status atual |
| `start_instance` / `stop_instance` / `restart_instance` | Controle de ciclo de vida |
| `get_qrcode` / `get_pairing_code` | Autenticação WhatsApp |
| `send_message` / `send_media` | Envio de mensagens |
| `list_chats` / `get_chat` | Conversas |
| `list_contacts` / `list_groups` | Contatos e grupos |
| `get_profile` | Perfil do número conectado |

Template versionado em [`mcp/cursor-mcp.json`](../mcp/cursor-mcp.json).

---

## 9. Integrações comuns

### N8N

1. Crie uma API Key no dashboard
2. Use o nó **HTTP Request** apontando para `http://seu-servidor:3000/api/v1/...`
3. Header: `X-API-Key: wp_...`
4. Para receber mensagens, configure um **Webhook** no AgentBridge apontando para o webhook do N8N

### Automação com scripts

```bash
# Exemplo: enviar mensagem via cron
curl -X POST http://localhost:3000/api/v1/messages/send \
  -H "X-API-Key: $AGENTBRIDGE_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"instanceId\":\"$INSTANCE_ID\",\"to\":\"5511999999999@c.us\",\"message\":\"Relatório diário\"}"
```

### Socket.IO (tempo real)

Conecte com o token JWT:

```javascript
const socket = io('http://localhost:3000', {
  auth: { token: accessToken }
});

socket.emit('join:dashboard');
socket.on('instance:status', (data) => console.log(data));
socket.emit('join:instance', { instanceId: 'ID' });
socket.on('instance:event', (data) => console.log(data));
```

---

## 10. Scripts úteis

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Servidor em modo desenvolvimento |
| `npm start` | Servidor em produção |
| `npm run mcp` | Inicia o MCP Server |
| `npm run reset-admin` | Redefine senha do admin |
| `npm run clear-logs -- ID` | Limpa logs de uma instância |
| `npm run clear-logs -- --all` | Limpa logs de todas as instâncias |

---

## 11. Produção

Antes de expor publicamente, altere no `.env`:

```env
JWT_SECRET=gerar-string-longa-aleatoria
JWT_REFRESH_SECRET=outra-string-longa-aleatoria
ADMIN_EMAIL=seu@email.com
ADMIN_PASSWORD=senha-forte
API_KEY=wp_chave_estatica_opcional
NODE_ENV=production
CORS_ORIGIN=https://seu-dominio.com
```

Checklist:

- [ ] Senhas e secrets alterados
- [ ] API Keys criadas (evite rodar sem autenticação)
- [ ] HTTPS na frente da API (nginx, Caddy, etc.)
- [ ] Webhooks apenas com URLs HTTPS
- [ ] Backup dos volumes Docker (`whatsapp_sessions`, `mongodb_data`)
- [ ] `shm_size: 2gb` no Docker (necessário para o Chromium)

---

## 12. Problemas comuns

### Instância presa em `STARTING`

- Verifique logs: `docker compose logs -f api`
- Reinicie a instância pelo dashboard
- Em Docker, confirme `shm_size: 2gb` no compose

### QR Code não aparece

- Aguarde alguns segundos após iniciar
- Verifique se o status é `WAITING_QR`
- Tente reiniciar a instância

### `LOGGED_OUT` ou `CONFLICT`

- O número foi desconectado no celular ou conectado em outro lugar
- Gere novo QR Code e escaneie novamente

### API retorna 401

- Token JWT expirado — faça login novamente
- API Key revogada ou incorreta — crie uma nova no dashboard

### MCP não conecta no Cursor

- Verifique caminhos absolutos em `.cursor/mcp.json`
- Confirme MongoDB e Redis acessíveis
- Adicione `API_KEY` válida no env do MCP

### Mensagem não envia

- Instância precisa estar `CONNECTED`
- Formato do número: `5511999999999@c.us`
- Servidor API deve estar rodando com a sessão ativa

---

## Suporte e feedback

Dúvidas, sugestões ou interesse no produto comercial?

**[Abra uma Issue](./issues/new)** neste repositório.
