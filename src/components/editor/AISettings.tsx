import { useState, useEffect, useCallback } from "react";
import { getUseProxy, setUseProxy as persistProxy } from "./aiCall";

// ─── Types ─────────────────────────────────────────────────
export interface AIProvider { id: string; name: string; apiKey: string; baseUrl: string; }
export interface AIModel { id: string; name: string; providerId: string; }

const PROVIDERS_KEY = "ai-providers";
const MODELS_KEY = "ai-models";
const ACTIVE_MODEL_KEY = "ai-active-model";

function loadJson<T>(key: string, fb: T): T { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) as T : fb; } catch { return fb; } }
function saveJson(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* */ } }

export function getProviders(): AIProvider[] { return loadJson<AIProvider[]>(PROVIDERS_KEY, []); }
export function getModels(): AIModel[] { return loadJson<AIModel[]>(MODELS_KEY, []); }
export function getActiveModelId(): string { try { return localStorage.getItem(ACTIVE_MODEL_KEY) ?? ""; } catch { return ""; } }
export function getActiveConfig(): { provider: AIProvider; model: AIModel } | null {
  const models = getModels(), providers = getProviders(), id = getActiveModelId();
  if (!id) return null;
  const model = models.find(m => m.id === id); if (!model) return null;
  const provider = providers.find(p => p.id === model.providerId);
  if (!provider || !provider.apiKey) return null;
  return { provider, model };
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

const I: React.CSSProperties = { width: "100%", background: "var(--bg-darker)", border: "1px solid var(--panel-border)", borderRadius: 3, padding: "4px 8px", color: "var(--text)", fontFamily: "inherit", fontSize: 11, outline: "none" };
const L: React.CSSProperties = { fontSize: 10, color: "var(--text-muted)", marginBottom: 2, textTransform: "uppercase", letterSpacing: 0.5, display: "block" };
const focusB = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => { e.target.style.borderColor = "var(--accent)"; };
const blurB = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => { e.target.style.borderColor = "var(--panel-border)"; };

type Tab = "keys" | "models" | "about";

export function AISettings({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("keys");
  const [providers, setProviders] = useState<AIProvider[]>(() => getProviders());
  const [models, setModels] = useState<AIModel[]>(() => getModels());
  const [activeModelId, setActiveModelId] = useState(() => getActiveModelId());
  const [useProxy, setProxy] = useState(getUseProxy);

  useEffect(() => { saveJson(PROVIDERS_KEY, providers); }, [providers]);
  useEffect(() => { saveJson(MODELS_KEY, models); }, [models]);
  useEffect(() => { try { localStorage.setItem(ACTIVE_MODEL_KEY, activeModelId); } catch {} }, [activeModelId]);

  const addProv = useCallback(() => { setProviders(p => [...p, { id: uid(), name: "New Provider", apiKey: "", baseUrl: "https://api.anthropic.com/v1" }]); }, []);
  const updProv = useCallback((id: string, patch: Partial<AIProvider>) => { setProviders(p => p.map(x => x.id === id ? { ...x, ...patch } : x)); }, []);
  const delProv = useCallback((id: string) => { setProviders(p => p.filter(x => x.id !== id)); setModels(p => p.filter(m => m.providerId !== id)); }, []);
  const addModel = useCallback(() => { setModels(p => [...p, { id: uid(), name: "claude-sonnet-4-20250514", providerId: providers[0]?.id ?? "" }]); }, [providers]);
  const updModel = useCallback((id: string, patch: Partial<AIModel>) => { setModels(p => p.map(x => x.id === id ? { ...x, ...patch } : x)); }, []);
  const delModel = useCallback((id: string) => { setModels(p => p.filter(x => x.id !== id)); if (activeModelId === id) setActiveModelId(""); }, [activeModelId]);

  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);

  const tabBtn = (k: Tab, label: string) => (
    <button key={k} onClick={() => setTab(k)} style={{
      flex: 1, padding: "6px 0", border: "none", cursor: "pointer", fontSize: 11, fontFamily: "inherit",
      background: tab === k ? "var(--panel)" : "transparent", color: tab === k ? "var(--text)" : "var(--text-muted)",
      borderBottom: tab === k ? "2px solid var(--accent)" : "2px solid transparent", transition: "all 0.1s",
    }}>{label}</button>
  );

  const delBtn = (onClick: () => void) => (
    <button onClick={onClick} title="Remove" style={{ alignSelf: "flex-end", background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14, padding: "4px 6px", borderRadius: 3 }}
      onMouseEnter={e => { (e.target as HTMLElement).style.color = "var(--red)"; }}
      onMouseLeave={e => { (e.target as HTMLElement).style.color = "var(--text-muted)"; }}
    >🗑</button>
  );

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div onClick={e => e.stopPropagation()} style={{ width: 540, maxHeight: 480, background: "var(--panel)", border: "1px solid var(--panel-border)", borderRadius: 6, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", background: "var(--header)", borderBottom: "1px solid var(--panel-border)", gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 14 }}>⚙</span>
          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text)", flex: 1 }}>AI Settings</span>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14, padding: "2px 6px", borderRadius: 3 }}
            onMouseEnter={e => { (e.target as HTMLElement).style.color = "var(--red)"; }}
            onMouseLeave={e => { (e.target as HTMLElement).style.color = "var(--text-muted)"; }}
          >✕</button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", background: "var(--header)", borderBottom: "1px solid var(--panel-border)", flexShrink: 0 }}>
          {tabBtn("keys", "🔑 API Keys")}
          {tabBtn("models", "🧠 Models")}
          {tabBtn("about", "ℹ️ About")}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
          {tab === "keys" && (<div>
            {providers.length === 0 && <div style={{ textAlign: "center", padding: 20, color: "var(--text-muted)", fontSize: 11 }}>No providers yet.</div>}
            {providers.map(p => (
              <div key={p.id} style={{ padding: 10, marginBottom: 8, borderRadius: 4, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)" }}>
                <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                  <div style={{ flex: 1 }}><label style={L}>Provider Name</label><input value={p.name} onChange={e => updProv(p.id, { name: e.target.value })} placeholder="e.g. Anthropic" style={I} onFocus={focusB} onBlur={blurB} /></div>
                  {delBtn(() => delProv(p.id))}
                </div>
                <div style={{ marginBottom: 6 }}><label style={L}>API Key</label><input type="password" value={p.apiKey} onChange={e => updProv(p.id, { apiKey: e.target.value })} placeholder="sk-ant-..." style={I} onFocus={focusB} onBlur={blurB} /></div>
                <div><label style={L}>Base URL</label><input value={p.baseUrl} onChange={e => updProv(p.id, { baseUrl: e.target.value })} placeholder="https://api.anthropic.com/v1" style={I} onFocus={focusB} onBlur={blurB} /></div>
                {p.apiKey && <div style={{ fontSize: 9, color: "var(--green)", marginTop: 4 }}>✓ Key set ({p.apiKey.slice(0, 8)}…)</div>}
              </div>
            ))}
            <button onClick={addProv} className="ctrl-btn" style={{ width: "100%", flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 4 }}><span>＋</span> Add Provider</button>

            {/* Proxy toggle */}
            <div style={{ marginTop: 12, padding: 10, borderRadius: 4, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)", display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={useProxy} onChange={e => { setProxy(e.target.checked); persistProxy(e.target.checked); }} style={{ accentColor: "var(--accent)", width: 14, height: 14, cursor: "pointer" }} />
              <div>
                <div style={{ fontSize: 11, color: "var(--text)" }}>Use local proxy</div>
                <div style={{ fontSize: 9, color: "var(--text-muted)" }}>Recommended — avoids CORS (requires proxy.py running on :8080)</div>
              </div>
              {useProxy && <span style={{ marginLeft: "auto", fontSize: 9, padding: "1px 6px", borderRadius: 3, background: "var(--green-dim)", color: "var(--green)", fontWeight: 600 }}>ON</span>}
            </div>
          </div>)}

          {tab === "models" && (<div>
            <div style={{ marginBottom: 12 }}><label style={L}>Active Model</label>
              <select value={activeModelId} onChange={e => setActiveModelId(e.target.value)} style={{ ...I, padding: "5px 8px", cursor: "pointer", appearance: "auto" as React.CSSProperties["appearance"] }}>
                <option value="">— Select a model —</option>
                {models.map(m => { const pv = providers.find(p => p.id === m.providerId); return <option key={m.id} value={m.id}>{m.name} ({pv?.name ?? "no provider"})</option>; })}
              </select>
            </div>
            {models.length === 0 && <div style={{ textAlign: "center", padding: 16, color: "var(--text-muted)", fontSize: 11 }}>No models yet.</div>}
            {models.map(m => (
              <div key={m.id} style={{ padding: 10, marginBottom: 8, borderRadius: 4, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)", borderLeft: activeModelId === m.id ? "3px solid var(--accent)" : "3px solid transparent" }}>
                <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                  <div style={{ flex: 1 }}><label style={L}>Model Name</label><input value={m.name} onChange={e => updModel(m.id, { name: e.target.value })} placeholder="e.g. claude-sonnet-4-20250514" style={I} onFocus={focusB} onBlur={blurB} /></div>
                  {delBtn(() => delModel(m.id))}
                </div>
                <div><label style={L}>Provider</label>
                  <select value={m.providerId} onChange={e => updModel(m.id, { providerId: e.target.value })} style={{ ...I, padding: "4px 8px", cursor: "pointer", appearance: "auto" as React.CSSProperties["appearance"] }}>
                    <option value="">— Select —</option>
                    {providers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              </div>
            ))}
            <button onClick={addModel} className="ctrl-btn" style={{ width: "100%", flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 4 }}><span>＋</span> Add Model</button>
          </div>)}

          {tab === "about" && (
            <div style={{ padding: 16 }}>
              <div style={{ textAlign: "center", marginBottom: 16 }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>🤖</div>
                <div style={{ fontSize: 14, color: "var(--text)", fontWeight: 600, marginBottom: 4 }}>GodotWeb AI</div>
                <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 12 }}>Bring your own API key</div>
                <div style={{ display: "inline-block", padding: "3px 12px", borderRadius: 4, background: "var(--accent-dim)", color: "var(--accent)", fontSize: 11, fontWeight: 600 }}>v0.1.0</div>
                <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 12, lineHeight: 1.6 }}>
                  Supports Anthropic, OpenAI, Google Gemini,<br />NVIDIA, Groq, and any OpenAI-compatible API.<br />All keys stored in localStorage only.
                </div>
              </div>
              {/* MCP Integration section */}
              <div style={{ marginTop: 8, padding: 12, borderRadius: 4, background: "var(--bg-dark)", border: "1px solid var(--accent-dim)" }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text)", marginBottom: 8 }}>Godot MCP Integration</div>
                <div style={{ fontSize: 10, color: "var(--text-dim)", lineHeight: 1.7 }}>
                  Connect Claude directly to your Godot editor:
                </div>
                <div style={{ marginTop: 8, fontSize: 10, color: "var(--text-muted)", lineHeight: 1.8 }}>
                  <div><span style={{ color: "var(--text-dim)", fontWeight: 600 }}>Step 1</span> — Install addon</div>
                  <code style={{ display: "block", padding: "3px 8px", margin: "2px 0 6px", borderRadius: 3, background: "var(--bg-darker)", border: "1px solid var(--panel-border-dim)", color: "var(--cyan)", fontSize: 9 }}>
                    npx @satelliteoflove/godot-mcp --install-addon ./godot-project
                  </code>
                  <div><span style={{ color: "var(--text-dim)", fontWeight: 600 }}>Step 2</span> — Enable in Godot</div>
                  <div style={{ padding: "2px 0 6px 12px", fontSize: 9, color: "var(--text-muted)" }}>
                    Project Settings → Plugins → Godot MCP → Enable
                  </div>
                  <div><span style={{ color: "var(--text-dim)", fontWeight: 600 }}>Step 3</span> — Run MCP server</div>
                  <code style={{ display: "block", padding: "3px 8px", margin: "2px 0 6px", borderRadius: 3, background: "var(--bg-darker)", border: "1px solid var(--panel-border-dim)", color: "var(--cyan)", fontSize: 9 }}>
                    npm run mcp
                  </code>
                  <div style={{ marginTop: 4, fontSize: 9, color: "var(--text-muted)" }}>
                    Port: <code style={{ color: "var(--accent)", background: "var(--bg-darker)", padding: "0 3px", borderRadius: 2 }}>ws://localhost:6550</code>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
