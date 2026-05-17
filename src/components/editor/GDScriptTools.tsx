import { useState, useCallback, useRef, useEffect } from "react";
import { getActiveConfig } from "./AISettings";
import { callAI } from "./aiCall";

type ToolTab = "converter" | "explainer" | "debugger";

const PROMPTS = {
  converter: `Convert this GDScript 3.x code to GDScript 4 (Godot 4). Apply all migration changes:
- onready var → @onready var
- export var → @export var
- yield() → await
- connect("signal", obj, "method") → signal.connect(method)
- KinematicBody → CharacterBody3D
- Spatial → Node3D
- is_on_floor() stays the same
- _process(delta) stays the same
- setget → use property syntax with get/set
Output ONLY the converted code, no explanation.`,

  explainer: `Jelaskan kode GDScript ini dalam Bahasa Indonesia yang mudah dipahami pemula.
Jelaskan setiap bagian penting: variable, function, signal, dan logic utama.
Gunakan format yang rapi dengan heading dan bullet points.`,

  debugger: `Analyze this GDScript code and error message.
1. Identify the exact bug and explain why it happens.
2. Provide the FIXED code with the bug corrected.
3. Add a brief explanation of the fix.
Format: ## Bug Analysis → ## Fixed Code → ## Explanation`,
};

const inputStyle: React.CSSProperties = {
  width: "100%", background: "var(--bg-darker)", border: "1px solid var(--panel-border)",
  borderRadius: 4, padding: 6, color: "var(--text)", fontFamily: "inherit",
  fontSize: 11, resize: "vertical", outline: "none",
};

export function GDScriptTools() {
  const [tab, setTab] = useState<ToolTab>("converter");
  const [codeInput, setCodeInput] = useState("");
  const [errorInput, setErrorInput] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const outRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight; }, [output]);

  const config = getActiveConfig();
  const configured = !!config;

  const run = useCallback(async () => {
    if (!codeInput.trim()) return;
    setLoading(true);
    setError("");
    setOutput("");

    let userContent = codeInput;
    if (tab === "debugger" && errorInput.trim()) {
      userContent = `### Code:\n\`\`\`gdscript\n${codeInput}\n\`\`\`\n\n### Error Message:\n${errorInput}`;
    }

    try {
      const result = await callAI(
        [{ role: "user", content: userContent }],
        PROMPTS[tab],
      );
      setOutput(result.text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [codeInput, errorInput, tab]);

  const copyOutput = () => {
    navigator.clipboard.writeText(output).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };

  const tabBtn = (k: ToolTab, icon: string, label: string) => (
    <button key={k} onClick={() => { setTab(k); setOutput(""); setError(""); }}
      style={{
        flex: 1, padding: "6px 0", border: "none", cursor: "pointer", fontSize: 11, fontFamily: "inherit",
        background: tab === k ? "var(--panel)" : "transparent", color: tab === k ? "var(--text)" : "var(--text-muted)",
        borderBottom: tab === k ? "2px solid var(--accent)" : "2px solid transparent", transition: "all 0.1s",
        display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
      }}
    >{icon} {label}</button>
  );

  const labels = { converter: { icon: "🔄", title: "GDScript 3 → 4 Converter", btn: "Convert to GDScript 4", placeholder: "Paste your GDScript 3.x code here..." },
    explainer: { icon: "📖", title: "Code Explainer (Indonesian)", btn: "Explain This Code", placeholder: "Paste any GDScript code here..." },
    debugger: { icon: "🐛", title: "Bug Finder & Fixer", btn: "Find & Fix Bug", placeholder: "Paste your broken GDScript code here..." },
  }[tab];

  return (
    <div style={{ position: "absolute", inset: 0, background: "var(--bg-darker)", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <div className="panel-header"><span className="panel-header-icon">🔧</span><span>GDScript Tools</span></div>

      {/* Sub-tabs */}
      <div style={{ display: "flex", background: "var(--header)", borderBottom: "1px solid var(--panel-border)", flexShrink: 0 }}>
        {tabBtn("converter", "🔄", "Converter")}
        {tabBtn("explainer", "📖", "Explainer")}
        {tabBtn("debugger", "🐛", "Debugger")}
      </div>

      {/* Not configured */}
      {!configured && (
        <div style={{ padding: 10, background: "rgba(229,192,123,0.08)", borderBottom: "1px solid var(--panel-border-dim)", fontSize: 11, color: "var(--yellow)", flexShrink: 0 }}>
          ⚠ Configure AI in <strong>⚙ Settings</strong> first.
        </div>
      )}

      {/* Tool body */}
      <div style={{ flex: 1, display: "flex", flexDirection: "row", minHeight: 0, overflow: "hidden" }}>
        {/* Input side */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", borderRight: "1px solid var(--panel-border)", padding: 10, gap: 6 }}>
          <div style={{ fontSize: 11, color: "var(--text-dim)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            {labels.icon} {labels.title}
          </div>
          <textarea value={codeInput} onChange={e => setCodeInput(e.target.value)} placeholder={labels.placeholder}
            rows={8} style={{ ...inputStyle, flex: 1, minHeight: 80 }}
            onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
            onBlur={e => { e.target.style.borderColor = "var(--panel-border)"; }}
          />
          {tab === "debugger" && (
            <textarea value={errorInput} onChange={e => setErrorInput(e.target.value)} placeholder="Paste the error message here..."
              rows={3} style={{ ...inputStyle, minHeight: 50 }}
              onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
              onBlur={e => { e.target.style.borderColor = "var(--panel-border)"; }}
            />
          )}
          <button className="ctrl-btn" onClick={run} disabled={loading || !codeInput.trim() || !configured}
            style={{ flexDirection: "row", justifyContent: "center", gap: 6, opacity: loading || !codeInput.trim() || !configured ? 0.4 : 1, background: loading ? "var(--accent-dim)" : "var(--btn)" }}
          >{loading ? <><span style={{ animation: "pulse-dot 1s ease-in-out infinite" }}>⏳</span> Processing...</> : <><span>✨</span> {labels.btn}</>}</button>
        </div>

        {/* Output side */}
        <div ref={outRef} style={{ flex: 1, display: "flex", flexDirection: "column", padding: 10, overflow: "auto", minHeight: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexShrink: 0 }}>
            <span style={{ fontSize: 11, color: "var(--text-dim)", fontWeight: 600 }}>📤 Output</span>
            {output && (
              <button onClick={copyOutput} style={{ background: "var(--btn)", border: "1px solid var(--panel-border-dim)", borderRadius: 3, padding: "2px 8px", fontSize: 9, color: "var(--text-muted)", cursor: "pointer", fontFamily: "inherit" }}
                onMouseEnter={e => { (e.target as HTMLElement).style.color = "var(--text)"; }}
                onMouseLeave={e => { (e.target as HTMLElement).style.color = "var(--text-muted)"; }}
              >{copied ? "✓ Copied" : "📋 Copy"}</button>
            )}
          </div>
          {error && <div style={{ padding: 8, fontSize: 11, color: "var(--red)", background: "rgba(224,108,117,0.08)", borderRadius: 4, marginBottom: 6 }}>⚠ {error}</div>}
          {output ? (
            <pre style={{ flex: 1, padding: 8, fontSize: 11, lineHeight: 1.5, color: "var(--text)", whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0, background: "var(--bg-dark)", borderRadius: 4, border: "1px solid var(--panel-border-dim)" }}>{output}</pre>
          ) : !error && (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ textAlign: "center", color: "var(--text-muted)", fontSize: 11 }}>
                <div style={{ fontSize: 28, marginBottom: 6, opacity: 0.3 }}>{labels.icon}</div>
                <div>Paste code on the left and click "{labels.btn}"</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
