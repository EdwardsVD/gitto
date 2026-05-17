/**
 * Shared AI API call logic for AIAssistant and GDScriptTools.
 * Reads config from AISettings (providers, models, proxy toggle).
 * Supports both direct API calls and proxy mode.
 */
import { getActiveConfig } from "./AISettings";

const PROXY_KEY = "ai-use-proxy";
const PROXY_URL = "http://localhost:8080/api/ai/chat";

export function getUseProxy(): boolean {
  try { return localStorage.getItem(PROXY_KEY) === "true"; } catch { return false; }
}

export function setUseProxy(v: boolean) {
  try { localStorage.setItem(PROXY_KEY, v ? "true" : "false"); } catch { /* noop */ }
}

export interface AIMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AICallResult {
  text: string;
}

/** Determine the provider slug from the base URL */
function guessProviderSlug(baseUrl: string): string {
  if (baseUrl.includes("anthropic.com")) return "anthropic";
  if (baseUrl.includes("generativelanguage.googleapis.com")) return "gemini";
  if (baseUrl.includes("api.groq.com")) return "groq";
  if (baseUrl.includes("integrate.api.nvidia.com")) return "nvidia";
  return "openai";
}

/**
 * Call the AI with given messages and system prompt.
 * Throws on error. Returns the text response.
 */
export async function callAI(
  messages: AIMessage[],
  systemPrompt: string,
): Promise<AICallResult> {
  const config = getActiveConfig();
  if (!config) throw new Error("No AI configured — open ⚙ Settings to add your API key.");

  const { provider, model } = config;
  const useProxy = getUseProxy();

  if (useProxy) {
    return callViaProxy(provider.baseUrl, provider.apiKey, model.name, messages, systemPrompt);
  }
  return callDirect(provider.baseUrl, provider.apiKey, model.name, messages, systemPrompt);
}

// ─── Proxy path ───────────────────────────────────────────
async function callViaProxy(
  baseUrl: string, apiKey: string, modelName: string,
  messages: AIMessage[], systemPrompt: string,
): Promise<AICallResult> {
  const slug = guessProviderSlug(baseUrl);

  const res = await fetch(PROXY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: slug,
      baseUrl,
      apiKey,
      model: modelName,
      system: systemPrompt,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Proxy ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json() as { text: string };
  return { text: data.text };
}

// ─── Direct path ──────────────────────────────────────────
async function callDirect(
  baseUrl: string, apiKey: string, modelName: string,
  messages: AIMessage[], systemPrompt: string,
): Promise<AICallResult> {
  const isAnthropic = baseUrl.includes("anthropic.com");

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let url: string;
  let body: string;

  if (isAnthropic) {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    url = baseUrl.replace(/\/+$/, "") + "/messages";
    body = JSON.stringify({
      model: modelName,
      max_tokens: 4096,
      system: systemPrompt,
      messages: messages.filter(m => m.role !== "system").map(m => ({ role: m.role, content: m.content })),
    });
  } else {
    headers["Authorization"] = `Bearer ${apiKey}`;
    url = baseUrl.replace(/\/+$/, "") + "/chat/completions";
    const allMessages: AIMessage[] = systemPrompt
      ? [{ role: "system", content: systemPrompt }, ...messages]
      : messages;
    body = JSON.stringify({
      model: modelName,
      max_tokens: 4096,
      messages: allMessages.map(m => ({ role: m.role, content: m.content })),
    });
  }

  const res = await fetch(url, { method: "POST", headers, body });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`API ${res.status}: ${errBody.slice(0, 300)}`);
  }

  const data = await res.json();

  if (isAnthropic) {
    const blocks = (data as { content: Array<{ type: string; text?: string }> }).content;
    return { text: blocks?.filter(b => b.type === "text").map(b => b.text).join("\n") ?? "No response" };
  } else {
    const choices = (data as { choices: Array<{ message: { content: string } }> }).choices;
    return { text: choices?.[0]?.message?.content ?? "No response" };
  }
}
