import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { getActiveConfig, AISettings } from "@/components/editor/AISettings";
import { callAI, type AIMessage } from "@/components/editor/aiCall";
import { useMcpStatus } from "@/components/editor/useMcpStatus";

// ─── Types ────────────────────────────────────────────────
interface ChatMsg { role: "user" | "assistant"; content: string; }
interface Conversation { id: string; title: string; date: string; messages: ChatMsg[]; }

const STORAGE_KEY = "ai-chat-history";
const MAX_CONVOS = 50;

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function loadConvos(): Conversation[] { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"); } catch { return []; } }
function saveConvos(c: Conversation[]) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c.slice(-MAX_CONVOS))); } catch {} }

// ─── Simple markdown renderer ─────────────────────────────
function renderMarkdown(text: string) {
  const parts: React.ReactNode[] = [];
  const lines = text.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // Code block
    const cbMatch = line.match(/^```(\w*)/);
    if (cbMatch) {
      const lang = cbMatch[1] || "text";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { codeLines.push(lines[i]); i++; }
      i++; // skip closing ```
      parts.push(<CodeBlock key={parts.length} lang={lang} code={codeLines.join("\n")} />);
      continue;
    }
    // Heading
    if (line.startsWith("# ")) { parts.push(<h3 key={parts.length} style={{ fontSize: 13, fontWeight: 700, color: "var(--text-bright)", margin: "8px 0 4px" }}>{renderInline(line.slice(2))}</h3>); i++; continue; }
    if (line.startsWith("## ")) { parts.push(<h3 key={parts.length} style={{ fontSize: 12, fontWeight: 600, color: "var(--text)", margin: "6px 0 3px" }}>{renderInline(line.slice(3))}</h3>); i++; continue; }
    // List item
    if (line.match(/^[-*] /)) { parts.push(<div key={parts.length} style={{ paddingLeft: 12, position: "relative" }}><span style={{ position: "absolute", left: 2 }}>•</span>{renderInline(line.slice(2))}</div>); i++; continue; }
    // Empty line
    if (!line.trim()) { parts.push(<div key={parts.length} style={{ height: 6 }} />); i++; continue; }
    // Normal paragraph
    parts.push(<div key={parts.length}>{renderInline(line)}</div>);
    i++;
  }
  return <>{parts}</>;
}

function renderInline(text: string): React.ReactNode {
  const result: React.ReactNode[] = [];
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) result.push(text.slice(last, match.index));
    if (match[2]) result.push(<strong key={last} style={{ color: "var(--text-bright)" }}>{match[2]}</strong>);
    else if (match[3]) result.push(<em key={last}>{match[3]}</em>);
    else if (match[4]) result.push(<code key={last} style={{ background: "var(--bg-darker)", padding: "1px 4px", borderRadius: 3, fontSize: 10, color: "var(--cyan)" }}>{match[4]}</code>);
    last = match.index + match[0].length;
  }
  if (last < text.length) result.push(text.slice(last));
  return <>{result}</>;
}

// ─── Code block with copy + run ───────────────────────────
function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const [runOutput, setRunOutput] = useState<string | null>(null);
  const canRun = ["javascript", "js", "html", "python"].includes(lang.toLowerCase());

  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  const run = () => {
    const lo = lang.toLowerCase();
    if (lo === "python") { setRunOutput("⚠ Python needs proxy — coming soon"); return; }
    if (lo === "html") { setRunOutput("__HTML__" + code); return; }
    // JS
    try {
      const logs: string[] = [];
      const fakeConsole = { log: (...a: unknown[]) => logs.push(a.map(String).join(" ")), error: (...a: unknown[]) => logs.push("ERROR: " + a.map(String).join(" ")) };
      const fn = new Function("console", code);
      fn(fakeConsole);
      setRunOutput(logs.join("\n") || "(no output)");
    } catch (e) { setRunOutput("Error: " + (e instanceof Error ? e.message : String(e))); }
  };

  return (
    <div className="code-block-wrap">
      <div className="code-block-header">
        <span style={{ color: "var(--text-muted)", fontSize: 10 }}>{lang}</span>
        <div style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
          {canRun && <button className="code-block-btn" onClick={run}>▶ Run</button>}
          <button className="code-block-btn" onClick={copy}>{copied ? "✓ Copied" : "📋 Copy"}</button>
        </div>
      </div>
      <pre className="code-block-code">{highlightSimple(code, lang)}</pre>
      {runOutput !== null && (
        <div className="code-block-output">
          {runOutput.startsWith("__HTML__") ? (
            <iframe srcDoc={runOutput.slice(8)} style={{ width: "100%", height: 120, border: "none", borderRadius: 3, background: "white" }} sandbox="allow-scripts" title="HTML preview" />
          ) : (
            <pre style={{ margin: 0, fontSize: 10, color: "var(--green)", whiteSpace: "pre-wrap" }}>{runOutput}</pre>
          )}
          <button onClick={() => setRunOutput(null)} style={{ position: "absolute", top: 4, right: 4, background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 10 }}>✕</button>
        </div>
      )}
    </div>
  );
}

function highlightSimple(code: string, lang: string): React.ReactNode {
  if (!code) return code;
  const kw = lang.match(/^(gd|gdscript|python|py)$/i)
    ? /\b(func|var|const|class|extends|if|elif|else|for|while|return|pass|match|await|signal|enum|export|onready|true|false|null|self|super|void|int|float|bool|String|Vector2|Vector3|Array|Dictionary)\b/g
    : /\b(function|const|let|var|return|if|else|for|while|class|import|export|async|await|true|false|null|undefined|new|this|try|catch|throw)\b/g;

  return code.split("\n").map((line, li) => {
    const commentIdx = lang.match(/^(gd|gdscript|python|py)$/i) ? line.indexOf("#") : line.indexOf("//");
    let mainPart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
    const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : "";

    // Keyword highlight
    const parts: React.ReactNode[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    const kwr = new RegExp(kw.source, "g");
    while ((m = kwr.exec(mainPart)) !== null) {
      if (m.index > last) parts.push(mainPart.slice(last, m.index));
      parts.push(<span key={`${li}-${m.index}`} style={{ color: "var(--purple)" }}>{m[0]}</span>);
      last = m.index + m[0].length;
    }
    if (last < mainPart.length) parts.push(mainPart.slice(last));

    return (
      <div key={li}>
        {parts}
        {commentPart && <span style={{ color: "var(--text-muted)" }}>{commentPart}</span>}
      </div>
    );
  });
}

// ─── File attachment helpers ──────────────────────────────
const ALLOWED_EXT = [".txt", ".gd", ".json", ".md", ".js", ".ts", ".py", ".html", ".css", ".cfg", ".tscn", ".tres"];
const MAX_FILE_SIZE = 100 * 1024;

function readFiles(files: FileList): Promise<string[]> {
  return Promise.all(Array.from(files).map(f => new Promise<string>((resolve) => {
    const ext = "." + f.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) { resolve(`[File: ${f.name}] — unsupported file type`); return; }
    if (f.size > MAX_FILE_SIZE) { resolve(`[File: ${f.name}] — exceeds 100KB limit`); return; }
    const reader = new FileReader();
    reader.onload = () => { const lang = ext.slice(1); resolve(`[File: ${f.name}]\n\`\`\`${lang}\n${reader.result as string}\n\`\`\``); };
    reader.onerror = () => resolve(`[File: ${f.name}] — read error`);
    reader.readAsText(f);
  })));
}

// ─── Main Component ───────────────────────────────────────
interface AIChatProps { onBack: () => void; }

export function AIChat({ onBack }: AIChatProps) {
  const [convos, setConvos] = useState<Conversation[]>(loadConvos);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const config = getActiveConfig();
  const mcpOnline = useMcpStatus();
  const activeConvo = useMemo(() => convos.find(c => c.id === activeId) ?? null, [convos, activeId]);

  useEffect(() => { saveConvos(convos); }, [convos]);
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [activeConvo?.messages, loading]);

  // Auto-resize textarea
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 144) + "px";
    }
  }, [input]);

  const newChat = useCallback(() => {
    const c: Conversation = { id: uid(), title: "New Chat", date: new Date().toLocaleDateString(), messages: [] };
    setConvos(prev => [c, ...prev].slice(0, MAX_CONVOS));
    setActiveId(c.id);
    setInput("");
    setAttachments([]);
  }, []);

  const deleteConvo = useCallback((id: string) => {
    setConvos(prev => prev.filter(c => c.id !== id));
    if (activeId === id) setActiveId(null);
  }, [activeId]);

  const send = useCallback(async () => {
    if (!config || (!input.trim() && attachments.length === 0)) return;
    let content = input.trim();
    if (attachments.length) content = attachments.join("\n\n") + (content ? "\n\n" + content : "");
    if (!content) return;

    let cid = activeId;
    if (!cid) { const c: Conversation = { id: uid(), title: content.slice(0, 30), date: new Date().toLocaleDateString(), messages: [] }; setConvos(prev => [c, ...prev]); cid = c.id; setActiveId(cid); }

    const userMsg: ChatMsg = { role: "user", content };
    setConvos(prev => prev.map(c => c.id === cid ? { ...c, title: c.messages.length === 0 ? content.slice(0, 30) : c.title, messages: [...c.messages, userMsg].slice(-40) } : c));
    setInput(""); setAttachments([]); setLoading(true);

    try {
      const msgs: AIMessage[] = [...(convos.find(c => c.id === cid)?.messages ?? []), userMsg].map(m => ({ role: m.role, content: m.content }));
      const result = await callAI(msgs, `You are a helpful AI assistant for Godot 4 game development. You write clean GDScript code with comments and explain things clearly. Use markdown formatting in responses.

When user mentions errors or asks about their scene, remind them they can connect Godot MCP for direct editor access (npm run mcp).

Always use Godot 4 syntax:
- @export instead of export var
- @onready instead of onready var
- await instead of yield
- CharacterBody3D instead of KinematicBody
- Node3D instead of Spatial`);
      setConvos(prev => prev.map(c => c.id === cid ? { ...c, messages: [...c.messages, { role: "assistant" as const, content: result.text }].slice(-40) } : c));
    } catch (e) {
      setConvos(prev => prev.map(c => c.id === cid ? { ...c, messages: [...c.messages, { role: "assistant" as const, content: `⚠ Error: ${e instanceof Error ? e.message : "Unknown"}` }] } : c));
    } finally { setLoading(false); }
  }, [input, attachments, activeId, convos, config]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) { const texts = await readFiles(e.target.files); setAttachments(prev => [...prev, ...texts]); }
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  // No AI configured empty state
  if (!config) {
    return (
      <div style={{ height: "100vh", background: "var(--bg-darker)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🤖</div>
          <div style={{ fontSize: 16, color: "var(--text)", marginBottom: 4 }}>No AI configured yet</div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 16 }}>Add a provider and model to get started.</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <button className="ctrl-btn" onClick={() => setShowSettings(true)} style={{ flexDirection: "row", gap: 6, padding: "8px 16px" }}>⚙ Open Settings</button>
            <button className="ctrl-btn" onClick={onBack} style={{ flexDirection: "row", gap: 6, padding: "8px 16px" }}>← Back to Editor</button>
          </div>
        </div>
        {showSettings && <AISettings onClose={() => setShowSettings(false)} />}
      </div>
    );
  }

  return (
    <div style={{ height: "100vh", display: "flex", background: "var(--bg-darker)" }}>
      {/* ─── Sidebar ─── */}
      {sidebarOpen && <div className="chat-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      <div className={`chat-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="chat-sidebar-header">
          <span style={{ fontWeight: 600, fontSize: 12 }}>🤖 GodotWeb AI</span>
          <button className="icon-btn" onClick={newChat} title="New Chat" style={{ fontSize: 14 }}>✏</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
          {convos.map(c => (
            <div key={c.id}
              onClick={() => { setActiveId(c.id); setSidebarOpen(false); }}
              className={`chat-sidebar-item ${c.id === activeId ? "active" : ""}`}
            >
              <div style={{ flex: 1, overflow: "hidden" }}>
                <div style={{ fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</div>
                <div style={{ fontSize: 9, color: "var(--text-muted)", marginTop: 1 }}>{c.date} · {c.messages.length} msgs</div>
              </div>
              <button onClick={e => { e.stopPropagation(); deleteConvo(c.id); }} className="icon-btn" style={{ fontSize: 10, flexShrink: 0 }}>🗑</button>
            </div>
          ))}
          {convos.length === 0 && <div style={{ padding: 16, textAlign: "center", color: "var(--text-muted)", fontSize: 11 }}>No conversations yet</div>}
        </div>
        <div style={{ padding: 8, borderTop: "1px solid var(--panel-border-dim)", fontSize: 10, color: "var(--text-muted)" }}>
          <div style={{ marginBottom: 4 }}>Model: <span style={{ color: "var(--green)" }}>{config.model.name}</span></div>
          {/* MCP status */}
          <div style={{
            marginBottom: 6, padding: "5px 8px", borderRadius: 4,
            background: mcpOnline ? "rgba(71,140,191,0.1)" : "var(--bg-dark)",
            border: `1px solid ${mcpOnline ? "var(--accent-dim)" : "var(--panel-border-dim)"}`,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: mcpOnline ? "var(--accent)" : "var(--text-muted)", boxShadow: mcpOnline ? "0 0 4px var(--accent)" : "none" }} />
              <span style={{ fontSize: 10, color: mcpOnline ? "var(--accent)" : "var(--text-muted)" }}>
                Godot MCP {mcpOnline ? "Connected" : "Offline"}
              </span>
            </div>
            <div style={{ fontSize: 9, color: "var(--text-muted)", marginTop: 2, paddingLeft: 10 }}>
              {mcpOnline ? "Claude can see your editor" : "Start MCP for editor access"}
            </div>
          </div>
          <button className="ctrl-btn" onClick={() => setShowSettings(true)} style={{ width: "100%", flexDirection: "row", justifyContent: "center", gap: 4, padding: "4px 0", fontSize: 10 }}>⚙ AI Settings</button>
        </div>
      </div>

      {/* ─── Main chat ─── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Header */}
        <div className="chat-header">
          <button className="icon-btn chat-hamburger" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
          <span style={{ flex: 1, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {activeConvo?.title ?? "New Chat"}
          </span>
          <button className="ctrl-btn" onClick={onBack} style={{ flexDirection: "row", gap: 4, padding: "3px 10px", fontSize: 10 }}>← Editor</button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="chat-messages">
          {!activeConvo || activeConvo.messages.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ textAlign: "center", color: "var(--text-muted)" }}>
                <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.4 }}>💬</div>
                <div style={{ fontSize: 13 }}>Start a conversation</div>
                <div style={{ fontSize: 10, marginTop: 4 }}>Ask anything about Godot 4 or GDScript</div>
              </div>
            </div>
          ) : activeConvo.messages.map((msg, i) => (
            <div key={i} className={`msg-row msg-${msg.role}`}>
              <div className={`msg-avatar msg-avatar-${msg.role}`}>{msg.role === "user" ? "You" : "AI"}</div>
              <div className={`msg-bubble msg-bubble-${msg.role}`}>
                {msg.role === "assistant" ? renderMarkdown(msg.content) : <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "inherit" }}>{msg.content}</pre>}
              </div>
            </div>
          ))}
          {loading && (
            <div className="msg-row msg-assistant">
              <div className="msg-avatar msg-avatar-assistant">AI</div>
              <div className="msg-bubble msg-bubble-assistant" style={{ color: "var(--text-muted)" }}>
                <span style={{ animation: "pulse-dot 1s ease-in-out infinite" }}>⏳</span> Thinking...
              </div>
            </div>
          )}
        </div>

        {/* Attachments preview */}
        {attachments.length > 0 && (
          <div style={{ padding: "4px 12px", borderTop: "1px solid var(--panel-border-dim)", display: "flex", gap: 4, flexWrap: "wrap" }}>
            {attachments.map((a, i) => {
              const name = a.match(/\[File: (.+?)\]/)?.[1] ?? `file ${i + 1}`;
              return <span key={i} style={{ fontSize: 9, padding: "2px 6px", borderRadius: 3, background: "var(--accent-dim)", color: "var(--accent)" }}>
                📎 {name} <button onClick={() => setAttachments(prev => prev.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 9, marginLeft: 2 }}>✕</button>
              </span>;
            })}
          </div>
        )}

        {/* Input */}
        <div className="chat-input-area">
          <div className="chat-input-wrap">
            <button className="icon-btn" onClick={() => fileRef.current?.click()} title="Attach file" style={{ fontSize: 14, flexShrink: 0 }}>📎</button>
            <input ref={fileRef} type="file" multiple accept={ALLOWED_EXT.join(",")} onChange={handleFile} style={{ display: "none" }} />
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Chat with AI... (Shift+Enter for newline)"
              rows={1}
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: "var(--text)", fontFamily: "inherit", fontSize: 12,
                resize: "none", padding: "8px 0", maxHeight: 144, lineHeight: 1.5,
              }}
            />
            <button className="icon-btn" onClick={send} disabled={loading || (!input.trim() && attachments.length === 0)}
              style={{ fontSize: 16, flexShrink: 0, opacity: loading || (!input.trim() && attachments.length === 0) ? 0.3 : 1, color: "var(--accent)" }}
              title="Send (Enter)">▶</button>
          </div>
          <div style={{ fontSize: 9, color: "var(--text-muted)", padding: "2px 12px 0", display: "flex", justifyContent: "space-between" }}>
            <span>Model: {config.model.name}</span>
            <span>Shift+Enter for newline</span>
          </div>
        </div>
      </div>

      {showSettings && <AISettings onClose={() => setShowSettings(false)} />}
    </div>
  );
}
