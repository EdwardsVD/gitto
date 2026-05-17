import { useState, useCallback } from "react";
import { getActiveConfig } from "./AISettings";
import { callAI } from "./aiCall";

interface Addon { name: string; description: string; github_url: string; category: string; }
const INSTALLED_KEY = "installed-addons";
function loadInstalled(): string[] { try { return JSON.parse(localStorage.getItem(INSTALLED_KEY) ?? "[]"); } catch { return []; } }
function saveInstalled(v: string[]) { try { localStorage.setItem(INSTALLED_KEY, JSON.stringify(v)); } catch {} }

const CATEGORY_COLORS: Record<string, string> = {
  Physics: "var(--green)", UI: "var(--accent)", Tools: "var(--yellow)",
  Visual: "var(--purple)", Audio: "var(--cyan)", Other: "var(--text-dim)",
};

export function PackageManager() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [installed, setInstalled] = useState<string[]>(loadInstalled);
  const [guide, setGuide] = useState<{ name: string; text: string } | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [tab, setTab] = useState<"search" | "installed">("search");

  const config = getActiveConfig();

  const search = useCallback(async () => {
    if (!query.trim() || !config) return;
    setLoading(true); setError(""); setResults([]);
    try {
      const res = await callAI(
        [{ role: "user", content: `List Godot 4 addons related to: ${query}\nReturn ONLY a JSON array, no markdown, no explanation:\n[{"name":"...","description":"...","github_url":"https://github.com/...","category":"Physics|UI|Tools|Visual|Audio|Other"}]\nMax 6 results. Only REAL Godot 4 addons that actually exist.` }],
        "You are a Godot 4 addon search engine. Return only valid JSON arrays. No markdown formatting."
      );
      const text = res.text.trim();
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) { setResults(JSON.parse(jsonMatch[0]) as Addon[]); }
      else { setError("Could not parse addon list. Try again."); }
    } catch (e) { setError(e instanceof Error ? e.message : "Search failed"); }
    finally { setLoading(false); }
  }, [query, config]);

  const getGuide = useCallback(async (name: string) => {
    if (!config) return;
    setGuideLoading(true); setGuide(null);
    try {
      const res = await callAI(
        [{ role: "user", content: `How to install "${name}" addon in a Godot 4 project? Give step by step instructions.` }],
        "You are a Godot 4 expert. Give clear step-by-step install instructions."
      );
      setGuide({ name, text: res.text });
    } catch { setGuide({ name, text: "Failed to generate guide." }); }
    finally { setGuideLoading(false); }
  }, [config]);

  const toggleInstall = (name: string) => {
    setInstalled(prev => {
      const next = prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name];
      saveInstalled(next); return next;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="panel-header"><span className="panel-header-icon" style={{ fontSize: 11 }}>[PKG]</span><span>Package Manager</span></div>

      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--panel-border-dim)", background: "var(--header)", flexShrink: 0 }}>
        {(["search", "installed"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: "5px 0", border: "none", cursor: "pointer", fontSize: 10, fontFamily: "inherit",
            background: tab === t ? "var(--panel)" : "transparent", color: tab === t ? "var(--text)" : "var(--text-muted)",
            borderBottom: tab === t ? "2px solid var(--accent)" : "2px solid transparent",
          }}>{t === "search" ? "Search Addons" : `Installed (${installed.length})`}</button>
        ))}
      </div>

      {/* Disclaimer */}
      <div style={{ padding: "4px 8px", fontSize: 9, color: "var(--text-muted)", borderBottom: "1px solid var(--panel-border-dim)", background: "var(--bg-dark)" }}>
        Manual installation required — this tool only provides guidance
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
        {tab === "search" ? (<>
          {/* Search bar */}
          <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search Godot addons..."
              onKeyDown={e => { if (e.key === "Enter") search(); }}
              style={{ flex: 1, background: "var(--bg-darker)", border: "1px solid var(--panel-border)", borderRadius: 3, padding: "4px 8px", color: "var(--text)", fontFamily: "inherit", fontSize: 11, outline: "none" }}
              onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
              onBlur={e => { e.target.style.borderColor = "var(--panel-border)"; }} />
            <button className="ctrl-btn" onClick={search} disabled={loading || !query.trim() || !config}
              style={{ padding: "4px 10px", flexDirection: "row", gap: 4, opacity: loading || !config ? 0.4 : 1 }}>
              {loading ? "..." : "Search"}
            </button>
          </div>
          {!config && <div style={{ fontSize: 11, color: "var(--yellow)", padding: 8 }}>Configure AI in Settings first.</div>}
          {error && <div style={{ fontSize: 11, color: "var(--red)", padding: 4, marginBottom: 8 }}>⚠ {error}</div>}

          {/* Results */}
          {results.map((addon, i) => (
            <div key={i} style={{ padding: 8, marginBottom: 6, borderRadius: 4, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>{addon.name}</span>
                <span style={{ fontSize: 9, padding: "1px 6px", borderRadius: 3, background: (CATEGORY_COLORS[addon.category] ?? "var(--text-dim)") + "22", color: CATEGORY_COLORS[addon.category] ?? "var(--text-dim)" }}>{addon.category}</span>
              </div>
              <div style={{ fontSize: 10, color: "var(--text-dim)", marginBottom: 6, lineHeight: 1.4 }}>{addon.description}</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <a href={addon.github_url} target="_blank" rel="noopener noreferrer"
                  style={{ fontSize: 9, padding: "2px 8px", borderRadius: 3, background: "var(--btn)", border: "1px solid var(--panel-border-dim)", color: "var(--text-dim)", textDecoration: "none", cursor: "pointer" }}>
                  GitHub ↗
                </a>
                <button className="ctrl-btn" onClick={() => getGuide(addon.name)} style={{ padding: "2px 8px", fontSize: 9, flexDirection: "row", gap: 4 }}>
                  {guideLoading && guide === null ? "..." : "Install Guide"}
                </button>
                <button className="ctrl-btn" onClick={() => toggleInstall(addon.name)}
                  style={{ padding: "2px 8px", fontSize: 9, flexDirection: "row", gap: 4, background: installed.includes(addon.name) ? "var(--green-dim)" : "var(--btn)", color: installed.includes(addon.name) ? "var(--green)" : "var(--text-dim)" }}>
                  {installed.includes(addon.name) ? "✓ Installed" : "+ Mark Installed"}
                </button>
              </div>
            </div>
          ))}
        </>) : (<>
          {/* Installed tab */}
          {installed.length === 0 ? (
            <div style={{ textAlign: "center", padding: 20, color: "var(--text-muted)", fontSize: 11 }}>No addons marked as installed.</div>
          ) : installed.map(name => (
            <div key={name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 8px", marginBottom: 4, borderRadius: 3, background: "var(--bg-dark)", border: "1px solid var(--panel-border-dim)" }}>
              <span style={{ fontSize: 11, color: "var(--text)" }}>{name}</span>
              <button onClick={() => toggleInstall(name)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 10 }}>✕</button>
            </div>
          ))}
        </>)}

        {/* Install guide modal */}
        {guide && (
          <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setGuide(null)}>
            <div onClick={e => e.stopPropagation()} style={{ width: 480, maxHeight: 400, background: "var(--panel)", border: "1px solid var(--panel-border)", borderRadius: 6, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.5)" }}>
              <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", background: "var(--header)", borderBottom: "1px solid var(--panel-border)", gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, flex: 1, color: "var(--text)" }}>Install: {guide.name}</span>
                <button onClick={() => setGuide(null)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14 }}>✕</button>
              </div>
              <pre style={{ flex: 1, overflow: "auto", padding: 12, fontSize: 11, lineHeight: 1.6, color: "var(--text)", whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>{guide.text}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
