"""
GodotWeb AI Proxy — FastAPI middleware between React frontend and AI APIs.

Routes all AI requests through this server to avoid CORS blocks in browser.
Normalizes responses from Anthropic, Google Gemini, and OpenAI-compatible
providers (OpenAI, NVIDIA, Groq, etc.) into a single response format.

Run:
    python proxy.py
    # or
    uvicorn proxy:app --host 0.0.0.0 --port 8080 --reload
"""

from __future__ import annotations

import os
import sys
from typing import Any

import httpx
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ─── Config ────────────────────────────────────────────────
load_dotenv()

HOST = os.getenv("PROXY_HOST", "0.0.0.0")
PORT = int(os.getenv("PROXY_PORT", "8080"))
DEBUG = os.getenv("DEBUG", "false").lower() in ("true", "1", "yes")

# ─── App ───────────────────────────────────────────────────
app = FastAPI(
    title="GodotWeb AI Proxy",
    version="0.1.0",
    description="Proxy middleware for AI API calls from the GodotWeb editor.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# Shared HTTP client (reuses connections)
http_client = httpx.AsyncClient(timeout=120.0)


# ─── Models ────────────────────────────────────────────────
class MessageItem(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    provider: str = Field(
        ...,
        description="One of: anthropic, openai, gemini, nvidia, groq, or any custom slug.",
    )
    baseUrl: str = Field(
        ...,
        description="Provider base URL, e.g. https://api.anthropic.com/v1",
    )
    apiKey: str = Field(..., description="Provider API key.")
    model: str = Field(..., description="Model identifier, e.g. claude-sonnet-4-20250514.")
    messages: list[MessageItem] = Field(
        ..., description="Chat messages in OpenAI-style [{role, content}]."
    )
    system: str = Field(default="", description="Optional system prompt.")


class ChatResponse(BaseModel):
    text: str
    model: str
    provider: str


class HealthResponse(BaseModel):
    status: str
    version: str


class RootResponse(BaseModel):
    message: str
    docs: str


# ─── Helpers ───────────────────────────────────────────────
def _safe_error(detail: str, api_key: str) -> str:
    """Strip the API key from error messages before sending to client."""
    return detail.replace(api_key, "***")


# ─── Provider handlers ─────────────────────────────────────
async def _call_anthropic(req: ChatRequest) -> str:
    """Forward to Anthropic Messages API."""
    url = req.baseUrl.rstrip("/") + "/messages"

    # Separate system prompt from messages (Anthropic uses top-level `system`)
    user_messages = [{"role": m.role, "content": m.content} for m in req.messages]

    payload: dict[str, Any] = {
        "model": req.model,
        "max_tokens": 4096,
        "messages": user_messages,
    }
    if req.system:
        payload["system"] = req.system

    resp = await http_client.post(
        url,
        json=payload,
        headers={
            "Content-Type": "application/json",
            "x-api-key": req.apiKey,
            "anthropic-version": "2023-06-01",
        },
    )

    if resp.status_code != 200:
        body = resp.text[:500]
        raise HTTPException(
            status_code=resp.status_code,
            detail=_safe_error(f"Anthropic API error: {body}", req.apiKey),
        )

    data = resp.json()
    blocks = data.get("content", [])
    text = "\n".join(b.get("text", "") for b in blocks if b.get("type") == "text")
    return text or "No response from Anthropic."


async def _call_gemini(req: ChatRequest) -> str:
    """Forward to Google Gemini generateContent API."""
    # Gemini URL format:
    # https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}
    base = req.baseUrl.rstrip("/")
    url = f"{base}/models/{req.model}:generateContent?key={req.apiKey}"

    # Convert messages to Gemini format
    contents: list[dict[str, Any]] = []

    # System instruction (Gemini uses a separate field)
    system_instruction: dict[str, Any] | None = None
    if req.system:
        system_instruction = {"parts": [{"text": req.system}]}

    for m in req.messages:
        gemini_role = "model" if m.role == "assistant" else "user"
        contents.append({
            "role": gemini_role,
            "parts": [{"text": m.content}],
        })

    payload: dict[str, Any] = {"contents": contents}
    if system_instruction:
        payload["systemInstruction"] = system_instruction

    resp = await http_client.post(
        url,
        json=payload,
        headers={"Content-Type": "application/json"},
    )

    if resp.status_code != 200:
        body = resp.text[:500]
        raise HTTPException(
            status_code=resp.status_code,
            detail=_safe_error(f"Gemini API error: {body}", req.apiKey),
        )

    data = resp.json()
    candidates = data.get("candidates", [])
    if not candidates:
        return "No response from Gemini."

    parts = candidates[0].get("content", {}).get("parts", [])
    text = "\n".join(p.get("text", "") for p in parts)
    return text or "No response from Gemini."


async def _call_openai_compatible(req: ChatRequest) -> str:
    """Forward to OpenAI-compatible API (OpenAI, NVIDIA, Groq, etc.)."""
    url = req.baseUrl.rstrip("/") + "/chat/completions"

    messages: list[dict[str, str]] = []
    if req.system:
        messages.append({"role": "system", "content": req.system})
    for m in req.messages:
        messages.append({"role": m.role, "content": m.content})

    payload: dict[str, Any] = {
        "model": req.model,
        "max_tokens": 4096,
        "messages": messages,
    }

    resp = await http_client.post(
        url,
        json=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {req.apiKey}",
        },
    )

    if resp.status_code != 200:
        body = resp.text[:500]
        raise HTTPException(
            status_code=resp.status_code,
            detail=_safe_error(f"API error ({req.provider}): {body}", req.apiKey),
        )

    data = resp.json()
    choices = data.get("choices", [])
    if not choices:
        return f"No response from {req.provider}."

    return choices[0].get("message", {}).get("content", "No content.")


# ─── Routes ────────────────────────────────────────────────
@app.get("/", response_model=RootResponse)
async def root():
    return {"message": "GodotWeb AI Proxy", "docs": "/docs"}


@app.get("/health", response_model=HealthResponse)
async def health():
    return {"status": "ok", "version": "0.1.0"}


@app.post("/api/ai/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    """
    Route AI requests to the correct provider.

    Accepts a unified request body and returns a normalised response.
    The API key is sent per-request from the frontend (BYOK model).
    """
    provider = req.provider.lower().strip()

    try:
        if provider == "anthropic":
            text = await _call_anthropic(req)
        elif provider == "gemini":
            text = await _call_gemini(req)
        else:
            # openai, nvidia, groq, or any OpenAI-compatible provider
            text = await _call_openai_compatible(req)
    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Upstream AI API timed out.")
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=_safe_error(f"Proxy error: {str(exc)}", req.apiKey),
        )

    return ChatResponse(text=text, model=req.model, provider=provider)


# ─── Shutdown ──────────────────────────────────────────────
@app.on_event("shutdown")
async def shutdown():
    await http_client.aclose()


# ─── Entry point ───────────────────────────────────────────
if __name__ == "__main__":
    print(f"🚀 GodotWeb AI Proxy starting on http://{HOST}:{PORT}")
    print(f"📄 Docs: http://{HOST}:{PORT}/docs")
    uvicorn.run(
        "proxy:app",
        host=HOST,
        port=PORT,
        reload=DEBUG,
        log_level="debug" if DEBUG else "info",
    )
