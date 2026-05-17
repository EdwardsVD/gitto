import { useState } from "react";
import GodotPlayer from "@/components/GodotPlayer";
import { useGodot } from "@/hooks/useGodot";
import { useSimulatedGodot } from "@/hooks/useSimulatedGodot";
import { SceneTree } from "@/components/editor/SceneTree";
import { Inspector } from "@/components/editor/Inspector";
import { OutputLog } from "@/components/editor/OutputLog";
import { Minimap } from "@/components/editor/Minimap";
import { ControlButtons } from "@/components/editor/ControlButtons";
import { FPSGraph } from "@/components/editor/FPSGraph";
import { ViewportHUD } from "@/components/editor/ViewportHUD";
import { SimulatedViewport } from "@/components/editor/SimulatedViewport";
import { FileSystem } from "@/components/editor/FileSystem";
import { AIAssistant } from "@/components/editor/AIAssistant";
import { AISettings } from "@/components/editor/AISettings";
import { GDScriptTools } from "@/components/editor/GDScriptTools";
import { PackageManager } from "@/components/editor/PackageManager";
import { StatusIndicator } from "@/components/editor/StatusIndicator";
import { AIChat } from "@/components/AIChat";

type AppView = "editor" | "chat";

export default function App() {
  const [view, setView] = useState<AppView>("editor");
  const [useSimulation, setUseSimulation] = useState(false);
  if (view === "chat") return <AIChat onBack={() => setView("editor")} />;
  return useSimulation
    ? <EditorShell mode="sim" onToggle={() => setUseSimulation(false)} onChat={() => setView("chat")} />
    : <EditorShell mode="live" onToggle={() => setUseSimulation(true)} onChat={() => setView("chat")} />;
}

const WORKSPACE_TABS = ["2D", "3D", "Script", "AssetLib"] as const;
type WorkspaceTab = typeof WORKSPACE_TABS[number];

function EditorShell({ mode, onToggle, onChat }: { mode: "sim" | "live"; onToggle: () => void; onChat: () => void }) {
  const live = useGodot();
  const sim = useSimulatedGodot();
  const ctx = mode === "live" ? live : { ...sim, godotRef: live.godotRef };
  const { gameState, spawnEnemy, pauseGame, resumeGame, resetGame, setDifficulty, godotRef } = ctx;

  const [selectedNode, setSelectedNode] = useState("player");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("3D");
  const [showAISettings, setShowAISettings] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"none" | "left" | "right">("none");
  const [showTools, setShowTools] = useState(false);
  const [showPkgMgr, setShowPkgMgr] = useState(false);

  const handlePlay = () => { if (gameState.isPaused) resumeGame(); };
  const handlePause = () => { gameState.isRunning && !gameState.isPaused ? pauseGame() : resumeGame(); };
  const closeMobile = () => setMobilePanel("none");

  return (
    <div className="editor-root">
      {/* ─── Titlebar ─── */}
      <div className="titlebar">
        <div className="titlebar-dots hide-mobile"><div className="titlebar-dot close" /><div className="titlebar-dot minimize" /><div className="titlebar-dot maximize" /></div>
        <div className="titlebar-title">GodotArena — res://Main.tscn</div>
        <div className="titlebar-engine">GODOT 4</div>
      </div>

      {/* ─── Menubar ─── */}
      <div className="menubar">
        <div className="hide-mobile" style={{ display: "flex", alignItems: "center" }}>
          {["Scene", "Project", "Debug", "Editor", "Help"].map(m => <div key={m} className="menu-item">{m}</div>)}
          <div className="menu-separator" />
        </div>
        <div className="playtest-controls">
          <button className={`play-btn ${gameState.isRunning && !gameState.isPaused ? "running" : ""}`} onClick={handlePlay} title="Run (F5)">▶</button>
          <button className={`play-btn ${gameState.isPaused ? "paused" : ""}`} onClick={handlePause} title="Pause (F6)">⏸</button>
          <div className="play-btn-divider" />
          <button className={`play-btn ${!gameState.isRunning ? "stopped" : ""}`} onClick={() => resetGame()} title="Stop (F8)">⏹</button>
          <button className="play-btn" onClick={() => resetGame()} title="Restart">↺</button>
        </div>
        <div className="menubar-right">
          <div className="hide-mobile"><FPSGraph fps={gameState.fps} /></div>
          <div className={`fps-counter ${gameState.fps >= 55 ? "fps-good" : gameState.fps >= 30 ? "fps-ok" : "fps-bad"}`}>{gameState.fps} FPS</div>
          <button onClick={onChat} className="hide-mobile" style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, border: "1px solid var(--panel-border)", background: "var(--accent-dim)", color: "var(--accent)", cursor: "pointer", fontFamily: "inherit" }}>💬 Chat</button>
          <button onClick={onToggle} className="hide-mobile" style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, border: "1px solid var(--panel-border)", background: "var(--btn)", color: "var(--text-dim)", cursor: "pointer" }}>
            {mode === "live" ? "SIM" : "LIVE"}
          </button>
          <div className="engine-label hide-mobile">v4.2</div>
        </div>
      </div>

      {/* ─── Workspace Tabs (no Tools — it's floating now) ─── */}
      <div className="workspace-tabs">
        {WORKSPACE_TABS.map(tab => (
          <button key={tab} className={`workspace-tab${workspaceTab === tab ? " active" : ""}`} onClick={() => setWorkspaceTab(tab)}>{tab}</button>
        ))}
        <div style={{ flex: 1 }} />
        <div className="hide-mobile" style={{ fontSize: 10, color: "var(--text-muted)", padding: "0 10px", display: "flex", alignItems: "center" }}>
          {{ "3D": "3D Viewport", Script: "Script Editor", "2D": "2D", AssetLib: "Asset Library" }[workspaceTab]}
        </div>
      </div>

      {/* ─── Editor Layout ─── */}
      <div className="editor-layout">
        {mobilePanel !== "none" && <div className="mobile-overlay" onClick={closeMobile} />}

        {/* Left */}
        <div className={`panel-left ${mobilePanel === "left" ? "mobile-open" : ""}`}>
          <div className="panel-header"><span className="panel-header-icon" style={{ fontSize: 9, fontWeight: 700, color: "var(--green)" }}>[SCN]</span><span>Scene</span>
            <div className="panel-header-actions"><button className="icon-btn" title="Add Node">+</button><button className="icon-btn show-mobile" onClick={closeMobile}>✕</button></div>
          </div>
          <SceneTree selectedNode={selectedNode} onSelectNode={setSelectedNode} enemyCount={gameState.enemyCount} isRunning={gameState.isRunning} />
          <div className="minimap-wrap"><Minimap playerPosition={gameState.playerPosition} enemyCount={gameState.enemyCount} /></div>
          <FileSystem />
        </div>

        {/* Center */}
        <div className="panel-center">
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div className="viewport-toolbar">
              <div className="viewport-perspective"><span>Perspective</span><span style={{ color: "var(--text-muted)", fontSize: 9 }}>▾</span></div>
              <div className="viewport-tools hide-mobile">
                {["[G]", "[C]", "[M]", "[Z]"].map((ic, i) => <button key={i} className="icon-btn" style={{ fontSize: 9, fontWeight: 700 }} title={["Grid", "Camera", "Maximize", "Gizmos"][i]}>{ic}</button>)}
              </div>
              <div className="viewport-badge-wrap">
                <div className={`viewport-badge ${!gameState.isRunning ? "stopped" : mode === "sim" ? "simulation" : "running"}`}>
                  <div className="dot" />{!gameState.isRunning ? "STOPPED" : gameState.isPaused ? "PAUSED" : mode === "sim" ? "SIM" : "LIVE"}
                </div>
              </div>
            </div>
            <div className="viewport-content">
              {workspaceTab === "3D" ? (<>
                {mode === "live" ? <GodotPlayer ref={godotRef} src="/godot-build/index.html" /> : <SimulatedViewport gameState={gameState} />}
                <ViewportHUD gameState={gameState} />
                <div className="viewport-overlay-controls hide-mobile"><div>WASD Move | Space Jump | Scroll Zoom</div></div>
              </>) : (
                <div style={{ position: "absolute", inset: 0, background: "var(--bg-darker)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    <div style={{ fontSize: 28, marginBottom: 6 }}>{{ Script: "[GD]", "2D": "[2D]", AssetLib: "[PKG]" }[workspaceTab as string] ?? "[?]"}</div>
                    <div style={{ fontSize: 12 }}>{{ Script: "Script Editor", "2D": "2D Viewport", AssetLib: "Asset Library" }[workspaceTab as string]}</div>
                  </div>
                </div>
              )}
              {/* Floating tools button */}
              <button onClick={() => setShowTools(!showTools)} title="GDScript Tools"
                style={{ position: "absolute", bottom: 10, right: 10, zIndex: 15, width: 36, height: 36, borderRadius: 8,
                  background: showTools ? "var(--accent)" : "var(--btn)", border: "1px solid var(--panel-border)",
                  color: showTools ? "white" : "var(--text-dim)", cursor: "pointer", fontSize: 12, fontWeight: 700,
                  display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.3)", transition: "all 0.15s" }}>
                T
              </button>
            </div>
          </div>
          <div className="panel-bottom"><OutputLog gameState={gameState} /></div>
        </div>

        {/* Right */}
        <div className={`panel-right ${mobilePanel === "right" ? "mobile-open" : ""}`}>
          <div className="panel-header"><span className="panel-header-icon" style={{ fontSize: 9, fontWeight: 700, color: "var(--cyan)" }}>[INS]</span><span>Inspector</span>
            <div className="panel-header-actions"><button className="icon-btn show-mobile" onClick={closeMobile}>✕</button></div>
          </div>
          <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
            <Inspector selectedNode={selectedNode} gameState={gameState} onSetDifficulty={setDifficulty} />
          </div>
          <ControlButtons onSpawnEnemy={spawnEnemy} onReset={resetGame} />
          <AIPanel />
        </div>
      </div>

      {/* ─── Statusbar ─── */}
      <div className="statusbar hide-mobile">
        <button onClick={() => setShowAISettings(true)} style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 3, padding: "1px 8px", cursor: "pointer", color: "rgba(255,255,255,0.9)", fontSize: 10, fontFamily: "inherit" }}>⚙ Settings</button>
        <div className="status-separator" />
        <StatusIndicator />
        <div className="status-separator" />
        <div className="status-item">● <span className="val">{gameState.isRunning ? (gameState.isPaused ? "PAUSED" : "RUN") : "STOP"}</span></div>
        <div className="status-separator" />
        <div className="status-item">E:<span className="val">{gameState.enemyCount}</span></div>
        <div className="status-separator" />
        <div className="status-item">S:<span className="val">{gameState.score.toLocaleString()}</span></div>
        <div className="status-separator" />
        <div className="status-item">HP:<span className="val">{Math.round(gameState.health)}</span></div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={() => setShowPkgMgr(true)} style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 3, padding: "1px 6px", cursor: "pointer", color: "rgba(255,255,255,0.7)", fontSize: 10, fontFamily: "inherit" }}>[PKG]</button>
          <span className="status-item"><span className="val">{mode === "sim" ? "SIM" : "LIVE"}</span></span>
        </div>
      </div>

      {/* ─── Mobile bottom nav ─── */}
      <div className="mobile-nav">
        <button className={`mobile-nav-btn ${mobilePanel === "left" ? "active" : ""}`} onClick={() => setMobilePanel(p => p === "left" ? "none" : "left")}>
          <span>☰</span><span>Scene</span>
        </button>
        <button className="mobile-nav-btn" onClick={onChat}><span>💬</span><span>Chat</span></button>
        <button className={`mobile-nav-btn ${mobilePanel === "right" ? "active" : ""}`} onClick={() => setMobilePanel(p => p === "right" ? "none" : "right")}>
          <span>[I]</span><span>Inspector</span>
        </button>
      </div>

      {/* ─── Modals ─── */}
      {showAISettings && <AISettings onClose={() => setShowAISettings(false)} />}
      {showTools && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.5)" }} onClick={() => setShowTools(false)}>
          <div onClick={e => e.stopPropagation()} style={{ position: "absolute", top: "5%", left: "10%", right: "10%", bottom: "10%", background: "var(--panel)", border: "1px solid var(--panel-border)", borderRadius: 8, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.5)", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", padding: "6px 12px", background: "var(--header)", borderBottom: "1px solid var(--panel-border)", gap: 6, flexShrink: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>GDScript Tools</span>
              <button onClick={() => setShowTools(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14 }}>✕</button>
            </div>
            <div style={{ flex: 1, position: "relative" }}><GDScriptTools /></div>
          </div>
        </div>
      )}
      {showPkgMgr && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.5)" }} onClick={() => setShowPkgMgr(false)}>
          <div onClick={e => e.stopPropagation()} style={{ position: "absolute", top: "8%", left: "15%", right: "15%", bottom: "12%", background: "var(--panel)", border: "1px solid var(--panel-border)", borderRadius: 8, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.5)", display: "flex", flexDirection: "column" }}>
            <PackageManager />
          </div>
        </div>
      )}
    </div>
  );
}

function AIPanel() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderTop: "1px solid var(--panel-border)", display: "flex", flexDirection: "column", maxHeight: open ? 360 : 28, transition: "max-height 0.2s ease", overflow: "hidden" }}>
      <div className="panel-header" style={{ cursor: "pointer", height: 28 }} onClick={() => setOpen(!open)}>
        <span style={{ fontSize: 11, transition: "transform 0.15s", transform: open ? "rotate(90deg)" : "none" }}>▶</span>
        <span className="panel-header-icon" style={{ fontSize: 9, fontWeight: 700, color: "var(--purple)" }}>[AI]</span>
        <span style={{ fontSize: 10 }}>AI Assistant</span>
      </div>
      {open && <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}><AIAssistant /></div>}
    </div>
  );
}
