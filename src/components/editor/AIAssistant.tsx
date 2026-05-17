import { useState, useRef, useEffect, useCallback } from "react";
import { getActiveConfig } from "./AISettings";
import { callAI, getUseProxy, type AIMessage } from "./aiCall";

const SYSTEM_PROMPT = `You are a Godot 4 game development assistant.
Generate clean GDScript code based on user requests.
Always include comments explaining the code.
Use Godot 4 syntax: @export, @onready, CharacterBody3D, etc.`;

const TEMPLATES = [
  "Create a player movement script with WASD",
  "Create an enemy AI that follows the player",
  "Create a health system with damage and healing",
  "Create a simple inventory system",
  "Create a save/load game system",
  "Create a spawner that spawns enemies over time",
];

interface ChatMsg { role: "user" | "assistant"; content: string; }

export function AIAssistant() {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [history, loading]);

  const config = getActiveConfig();
  const configured = !!config;
  const proxyOn = getUseProxy();

  const send = useCallback(async () => {
    if (!input.trim() || !configured) return;
    const userMsg: ChatMsg = { role: "user", content: input.trim() };
    const nextHistory = [...history, userMsg].slice(-20);
    setHistory(nextHistory);
    setInput("");
    setLoading(true);
    setError("");

    try {
      const apiMsgs: AIMessage[] = nextHistory.map(m => ({ role: m.role, content: m.content }));
      const result = await callAI(apiMsgs, SYSTEM_PROMPT);
      setHistory(prev => [...prev, { role: "assistant" as const, content: result.text }].slice(-20));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [input, history, configured]);

  const copyText = useCallback((text: string, idx: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(idx);
      setTimeout(() => setCopied(null), 1500);
    });
  }, []);

  const clearChat = () => { setHistory([]); setError(""); };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Header */}
      <div className="panel-header" style={{ gap: 4 }}>
        <span className="panel-header-icon">🤖</span>
        <span>AI Assistant</span>
        {proxyOn && <span style={{ fontSize: 8, padding: "1px 5px", borderRadius: 3, background: "var(--green-dim)", color: "var(--green)", fontWeight: 600, marginLeft: 4 }}>PROXY</span>}
        <div style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
          {configured && <span style={{ fontSize: 9, color: "var(--green)", marginRight: 4 }}>● {config.model.name.length > 16 ? config.model.name.slice(0, 16) + "…" : config.model.name}</span>}
          {history.length > 0 && <button className="icon-btn" onClick={clearChat} title="Clear conversation" style={{ fontSize: 10 }}>🗑</button>}
        </div>
      </div>

      {/* Not configured notice */}
      {!configured && (
        <div style={{ padding: 10, background: "rgba(229,192,123,0.08)", borderBottom: "1px solid var(--panel-border-dim)", fontSize: 11, color: "var(--yellow)", lineHeight: 1.5 }}>
          ⚠ No AI configured — open <strong>⚙ Settings</strong> in the statusbar to add your API key and model.
        </div>
      )}

      {/* Conversation history */}
      <div ref={scrollRef} style={{ flex: 1, overflow: "auto", minHeight: 0, padding: 4 }}>
        {history.length === 0 && !error && (
          <div style={{ padding: 16, textAlign: "center", color: "var(--text-muted)", fontSize: 11 }}>
            <div style={{ fontSize: 24, marginBottom: 8, opacity: 0.5 }}>🤖</div>
            <div>Ask me to generate GDScript</div>
            <div style={{ fontSize: 9, marginTop: 4 }}>Ctrl+Enter to send</div>
          </div>
        )}
        {history.map((msg, i) => (
          <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", padding: "3px 4px" }}>
            <div style={{
              maxWidth: "92%", padding: "6px 8px", borderRadius: 6, fontSize: 11, lineHeight: 1.5, position: "relative",
              background: msg.role === "user" ? "var(--accent-dim)" : "var(--bg-dark)",
              color: msg.role === "user" ? "var(--accent-hover)" : "var(--text)",
              border: `1px solid ${msg.role === "user" ? "var(--accent-dim)" : "var(--panel-border-dim)"}`,
            }}>
              {msg.role === "assistant" && (
                <button
                  onClick={() => copyText(msg.content, i)}
                  style={{ position: "absolute", top: 3, right: 3, background: "var(--btn)", border: "1px solid var(--panel-border-dim)", borderRadius: 3, padding: "1px 5px", fontSize: 9, color: "var(--text-muted)", cursor: "pointer" }}
                  onMouseEnter={e => { (e.target as HTMLElement).style.color = "var(--text)"; }}
                  onMouseLeave={e => { (e.target as HTMLElement).style.color = "var(--text-muted)"; }}
                >{copied === i ? "✓" : "Copy"}</button>
              )}
              <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "inherit", paddingRight: msg.role === "assistant" ? 36 : 0 }}>{msg.content}</pre>
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start", padding: "3px 4px" }}>
            <div style={{ padding: "8px 12px", borderRadius: 6, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)", fontSize: 11, color: "var(--text-muted)" }}>
              <span style={{ animation: "pulse-dot 1s ease-in-out infinite" }}>⏳</span> Thinking...
            </div>
          </div>
        )}
        {error && <div style={{ padding: 8, fontSize: 11, color: "var(--red)", background: "rgba(224,108,117,0.08)", borderRadius: 4, margin: 4 }}>⚠ {error}</div>}
      </div>

      {/* Prompt templates */}
      <div style={{ borderTop: "1px solid var(--panel-border-dim)", flexShrink: 0 }}>
        <button
          onClick={() => setShowTemplates(!showTemplates)}
          style={{ width: "100%", padding: "4px 8px", background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 10, fontFamily: "inherit", textAlign: "left", display: "flex", alignItems: "center", gap: 4 }}
        >
          <span style={{ transition: "transform 0.15s", transform: showTemplates ? "rotate(90deg)" : "none", fontSize: 8 }}>▶</span>
          📋 Quick Templates
        </button>
        {showTemplates && (
          <div style={{ padding: "0 6px 6px", display: "flex", flexWrap: "wrap", gap: 3 }}>
            {TEMPLATES.map((t, i) => (
              <button key={i} onClick={() => { setInput(t); setShowTemplates(false); }}
                style={{ padding: "3px 7px", borderRadius: 3, border: "1px solid var(--panel-border-dim)", background: "var(--btn)", color: "var(--text-dim)", cursor: "pointer", fontSize: 9, fontFamily: "inherit", textAlign: "left", transition: "all 0.1s" }}
                onMouseEnter={e => { (e.target as HTMLElement).style.borderColor = "var(--accent-dim)"; (e.target as HTMLElement).style.color = "var(--text)"; }}
                onMouseLeave={e => { (e.target as HTMLElement).style.borderColor = "var(--panel-border-dim)"; (e.target as HTMLElement).style.color = "var(--text-dim)"; }}
              >{t}</button>
            ))}
          </div>
        )}
      </div>

      {/* Input area */}
      <div style={{ padding: 6, borderTop: "1px solid var(--panel-border-dim)", flexShrink: 0 }}>
        <div style={{ display: "flex", gap: 4 }}>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Describe what you want..."
            rows={2}
            onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
            style={{ flex: 1, background: "var(--bg-darker)", border: "1px solid var(--panel-border)", borderRadius: 4, padding: 5, color: "var(--text)", fontFamily: "inherit", fontSize: 11, resize: "none", outline: "none", minHeight: 36 }}
            onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
            onBlur={e => { e.target.style.borderColor = "var(--panel-border)"; }}
          />
          <button
            className="ctrl-btn"
            onClick={send}
            disabled={loading || !input.trim() || !configured}
            style={{ alignSelf: "flex-end", padding: "6px 10px", opacity: loading || !input.trim() || !configured ? 0.4 : 1, flexDirection: "row", gap: 4 }}
          >{loading ? "⏳" : "▶"}</button>
        </div>
      </div>
    </div>
  );
}
