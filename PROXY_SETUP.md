# GodotWeb AI Proxy — Setup

FastAPI proxy that sits between the React frontend and AI provider APIs,
eliminating CORS issues in the browser.

## Install

```bash
pip install -r requirements.txt
```

## Configure (optional)

```bash
cp .env.example .env
# Edit .env to change host/port/debug
```

Default values:
- `PROXY_HOST=0.0.0.0`
- `PROXY_PORT=8080`
- `DEBUG=false`

## Run

```bash
# Quick start
python proxy.py

# Or with hot-reload for development
uvicorn proxy:app --host 0.0.0.0 --port 8080 --reload
```

## URLs

| URL | Description |
|---|---|
| `http://localhost:8080` | Root |
| `http://localhost:8080/docs` | Swagger UI (interactive API docs) |
| `http://localhost:8080/health` | Health check |
| `http://localhost:8080/api/ai/chat` | AI chat endpoint (POST) |

## API Usage

### POST `/api/ai/chat`

```json
{
  "provider": "anthropic",
  "baseUrl": "https://api.anthropic.com/v1",
  "apiKey": "sk-ant-...",
  "model": "claude-sonnet-4-20250514",
  "system": "You are a Godot 4 assistant.",
  "messages": [
    { "role": "user", "content": "Create a player movement script" }
  ]
}
```

**Supported providers:**
- `anthropic` — Routes to Anthropic Messages API
- `gemini` — Routes to Google Generative Language API
- `openai` / `nvidia` / `groq` / any other — Routes to OpenAI-compatible `/chat/completions`

**Response (normalized):**
```json
{
  "text": "extends CharacterBody3D\n\n@export var speed := 5.0\n...",
  "model": "claude-sonnet-4-20250514",
  "provider": "anthropic"
}
```

## Frontend Integration

In the React frontend, point AIAssistant requests to the proxy
instead of directly to AI APIs:

```typescript
// Instead of:
fetch("https://api.anthropic.com/v1/messages", { ... })

// Use:
fetch("http://localhost:8080/api/ai/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    provider: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    apiKey: "sk-ant-...",
    model: "claude-sonnet-4-20250514",
    system: "...",
    messages: [{ role: "user", content: "..." }]
  })
})
```

The proxy will forward the request to the correct API, handle auth headers,
and return a normalized response. API keys are passed per-request (BYOK) and
never stored on the server.

## Architecture

```
Browser (React)
    │
    ▼ POST /api/ai/chat
┌──────────────┐
│  proxy.py    │ ← FastAPI + httpx
│  :8080       │
└──────┬───────┘
       │ Routes by provider:
       ├─→ Anthropic API  (x-api-key header)
       ├─→ Gemini API     (key= query param)
       └─→ OpenAI-compat  (Bearer token)
```

---

## MCP Setup (Claude Code Integration)

[godot-mcp](https://github.com/SatelliteOfLove/godot-mcp) allows Claude Code to connect directly to your Godot editor — reading scenes, editing scripts, running the game, and checking errors.

### 1. Install addon into Godot project

```bash
npx @satelliteoflove/godot-mcp --install-addon ./godot-project
```

This copies the MCP plugin into `godot-project/addons/godot_mcp/`.

### 2. Enable in Godot Editor

1. Open `godot-project/` in Godot 4
2. Go to **Project → Project Settings → Plugins**
3. Find **Godot MCP** and set to **Enable**
4. The MCP WebSocket server starts on port 6550

### 3. Run everything

You need 3 terminals running simultaneously:

```bash
# Terminal 1 — AI Proxy
python proxy.py

# Terminal 2 — Vite dev server
npm run dev

# Terminal 3 — MCP server (connects Claude to Godot)
npx @satelliteoflove/godot-mcp
```

Or use the `mcp` script:

```bash
npm run mcp
```

### 4. Claude Code config

The `.mcp.json` at project root is auto-detected by Claude Code:

```json
{
  "mcpServers": {
    "godot": {
      "command": "npx",
      "args": ["-y", "@satelliteoflove/godot-mcp"],
      "env": {
        "GODOT_HOST": "127.0.0.1",
        "GODOT_PORT": "6550"
      }
    }
  }
}
```

### Port Reference

| Service | Port | Command |
|---|---|---|
| Vite dev server | 5173 | `npm run dev` |
| AI Proxy (FastAPI) | 8080 | `python proxy.py` |
| MCP WebSocket | 6550 | `npm run mcp` |
| Godot editor | — | Open `godot-project/` in Godot 4 |

### Full Architecture

```
Claude Code
    │
    ▼ MCP protocol
┌──────────────┐
│  godot-mcp   │ ← WebSocket :6550
│  (npx)       │
└──────┬───────┘
       │ Reads/writes Godot project
       ▼
┌──────────────┐     ┌──────────────┐
│  Godot 4     │     │  proxy.py    │ ← AI API calls
│  (editor)    │     │  :8080       │
└──────────────┘     └──────────────┘
                            ▲
                            │ fetch()
                     ┌──────┴───────┐
                     │  React app   │
                     │  (Vite :5173)│
                     └──────────────┘
```
