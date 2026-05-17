import { useState, useMemo } from "react";
import type { GameState } from "@/types/godot";

interface InspectorProps { selectedNode: string; gameState: GameState; onSetDifficulty: (level: number) => void; }
interface InspectorSection { title: string; icon: string; expanded: boolean; properties: { name: string; value: string | number; type: "string" | "number" | "vector3" | "bool"; editable?: boolean }[]; }

function getNodeSections(nodeId: string, gs: GameState): InspectorSection[] {
  const base: InspectorSection = { title: "Node", icon: "[N]", expanded: true, properties: [{ name: "name", value: nodeId, type: "string" }, { name: "visible", value: "true", type: "bool" }] };
  switch (nodeId) {
    case "player": return [base,
      { title: "CharacterBody3D", icon: "[CB]", expanded: true, properties: [
        { name: "position", value: `(${gs.playerPosition.x.toFixed(1)}, ${gs.playerPosition.y.toFixed(1)}, ${gs.playerPosition.z.toFixed(1)})`, type: "vector3" },
        { name: "on_floor", value: "true", type: "bool" },
      ]},
      { title: "Player Script", icon: "[GD]", expanded: true, properties: [
        { name: "health", value: gs.health, type: "number" }, { name: "max_health", value: gs.maxHealth, type: "number" },
        { name: "move_speed", value: 7.0, type: "number" }, { name: "jump_velocity", value: 6.0, type: "number" },
      ]},
    ];
    case "gamemanager": return [base,
      { title: "GameManager", icon: "[AUTO]", expanded: true, properties: [
        { name: "score", value: gs.score, type: "number" }, { name: "combo", value: gs.combo, type: "number" },
        { name: "difficulty", value: gs.difficulty, type: "number", editable: true },
        { name: "is_running", value: gs.isRunning ? "true" : "false", type: "bool" },
        { name: "is_paused", value: gs.isPaused ? "true" : "false", type: "bool" },
      ]},
      { title: "Statistics", icon: "[+]", expanded: true, properties: [
        { name: "enemies_killed", value: gs.enemiesKilled, type: "number" },
        { name: "survival_time", value: gs.survivalTime.toFixed(1), type: "number" },
        { name: "enemy_count", value: gs.enemyCount, type: "number" },
      ]},
    ];
    case "spawner": return [base, { title: "EnemySpawner", icon: "[N]", expanded: true, properties: [{ name: "active", value: gs.enemyCount, type: "number" }, { name: "max", value: gs.maxEnemies, type: "number" }] }];
    case "camera": return [base, { title: "Camera3D", icon: "[CAM]", expanded: true, properties: [{ name: "fov", value: 75, type: "number" }, { name: "near", value: 0.05, type: "number" }, { name: "far", value: 500, type: "number" }, { name: "current", value: "true", type: "bool" }] }];
    case "world": return [base, { title: "World Script", icon: "[GD]", expanded: true, properties: [{ name: "arena_size", value: 50, type: "number" }, { name: "wall_height", value: 5, type: "number" }, { name: "obstacles", value: 15, type: "number" }] }];
    default: return [base];
  }
}

function Section({ section, gameState, onSetDifficulty, filter }: { section: InspectorSection; gameState: GameState; onSetDifficulty: (v: number) => void; filter: string }) {
  const [open, setOpen] = useState(section.expanded);
  const props = useMemo(() => {
    if (!filter) return section.properties;
    const q = filter.toLowerCase();
    return section.properties.filter(p => p.name.toLowerCase().includes(q));
  }, [section.properties, filter]);

  if (filter && props.length === 0) return null;

  return (
    <div className="inspector-section">
      <div className="inspector-section-header" onClick={() => setOpen(!open)}>
        <span style={{ fontSize: 9, color: "var(--text-muted)", transition: "transform 0.15s", transform: open ? "rotate(90deg)" : "none", display: "inline-block" }}>▶</span>
        <span style={{ fontSize: 9, color: "var(--cyan)", fontWeight: 700 }}>{section.icon}</span>
        <span>{section.title}</span>
      </div>
      {open && props.map(prop => (
        <div key={prop.name} className="inspector-row">
          <span className="inspector-label">{prop.name}</span>
          {prop.editable && prop.name === "difficulty" ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 6 }}>
              <input type="range" min={1} max={10} value={gameState.difficulty} onChange={e => onSetDifficulty(parseInt(e.target.value))} className="godot-slider" style={{ flex: 1 }} />
              <span className="inspector-value number" style={{ width: 16, textAlign: "right" }}>{gameState.difficulty}</span>
            </div>
          ) : (
            <span className={`inspector-value ${prop.type === "vector3" ? "vector" : prop.type === "number" ? "number" : prop.type === "bool" ? (prop.value === "true" ? "bool-true" : "bool-false") : "string"}`}>{prop.value}</span>
          )}
        </div>
      ))}
    </div>
  );
}

const ALL_SIGNALS = [
  { name: "health_changed(current, max)", nodes: ["player"] },
  { name: "player_died()", nodes: ["player"] },
  { name: "score_updated(score)", nodes: ["gamemanager"] },
  { name: "enemy_spotted(enemy)", nodes: ["player", "spawner"] },
  { name: "game_over()", nodes: ["gamemanager"] },
];
// Default groups reference (used for autocomplete in future)
const _ALL_GROUPS = ["enemies", "players", "ui"]; void _ALL_GROUPS;

function NodeTab({ selectedNode }: { selectedNode: string }) {
  const [groups, setGroups] = useState<string[]>(selectedNode === "player" ? ["players"] : selectedNode === "spawner" ? ["enemies"] : []);
  const [newGroup, setNewGroup] = useState("");
  const signals = ALL_SIGNALS.filter(s => s.nodes.includes(selectedNode));

  return (
    <div style={{ padding: 0 }}>
      <div className="inspector-section">
        <div className="inspector-section-header"><span style={{ fontSize: 9, color: "var(--green)", fontWeight: 700 }}>[SIG]</span><span>Signals</span></div>
        <div style={{ padding: "4px 0" }}>
          {signals.length === 0 ? (
            <div style={{ padding: "6px 12px", fontSize: 11, color: "var(--text-muted)", fontStyle: "italic" }}>No signals</div>
          ) : signals.map(s => (
            <div key={s.name} className="inspector-row" style={{ justifyContent: "space-between" }}>
              <span style={{ fontSize: 10, color: "var(--green)" }}>● {s.name}</span>
              <button className="icon-btn" style={{ fontSize: 9, width: "auto", padding: "1px 6px" }} onClick={() => console.log(`Connect signal: ${s.name}`)}>Connect</button>
            </div>
          ))}
        </div>
      </div>
      <div className="inspector-section">
        <div className="inspector-section-header"><span style={{ fontSize: 9, color: "var(--yellow)", fontWeight: 700 }}>[GRP]</span><span>Groups</span></div>
        <div style={{ padding: "6px 8px" }}>
          <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
            <input value={newGroup} onChange={e => setNewGroup(e.target.value)} placeholder="Add to group..."
              style={{ flex: 1, background: "var(--bg-darker)", border: "1px solid var(--panel-border)", borderRadius: 3, padding: "3px 6px", color: "var(--text)", fontFamily: "inherit", fontSize: 10, outline: "none" }}
              onKeyDown={e => { if (e.key === "Enter" && newGroup.trim()) { setGroups(p => [...p, newGroup.trim()]); setNewGroup(""); } }}
              onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
              onBlur={e => { e.target.style.borderColor = "var(--panel-border)"; }}
            />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {groups.map(g => (
              <span key={g} style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, padding: "2px 6px", borderRadius: 3, background: "var(--accent-dim)", color: "var(--accent)" }}>
                {g}
                <button onClick={() => setGroups(p => p.filter(x => x !== g))} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 9, padding: 0 }}>✕</button>
              </span>
            ))}
            {groups.length === 0 && <span style={{ fontSize: 10, color: "var(--text-muted)", fontStyle: "italic" }}>No groups</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Inspector({ selectedNode, gameState, onSetDifficulty }: InspectorProps) {
  const [activeTab, setActiveTab] = useState<"inspector" | "node">("inspector");
  const [filter, setFilter] = useState("");
  const sections = getNodeSections(selectedNode, gameState);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--panel-border-dim)", background: "var(--header)", flexShrink: 0 }}>
        {(["inspector", "node"] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            flex: 1, padding: "5px 0", border: "none", cursor: "pointer", fontSize: 11, fontFamily: "inherit",
            background: activeTab === tab ? "var(--panel)" : "transparent", color: activeTab === tab ? "var(--text)" : "var(--text-muted)",
            borderBottom: activeTab === tab ? "2px solid var(--accent)" : "2px solid transparent", transition: "all 0.1s",
          }}>{tab === "inspector" ? "[INS] Inspector" : "[SIG] Node"}</button>
        ))}
      </div>
      {/* Search */}
      {activeTab === "inspector" && (
        <div style={{ padding: "4px 6px", borderBottom: "1px solid var(--panel-border-dim)", flexShrink: 0 }}>
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter properties..."
            style={{ width: "100%", background: "var(--bg-darker)", border: "1px solid var(--panel-border-dim)", borderRadius: 3, padding: "3px 6px", color: "var(--text)", fontFamily: "inherit", fontSize: 10, outline: "none" }}
            onFocus={e => { e.target.style.borderColor = "var(--accent)"; }}
            onBlur={e => { e.target.style.borderColor = "var(--panel-border-dim)"; }}
          />
        </div>
      )}
      {/* Content */}
      <div style={{ flex: 1, overflowY: "auto" }}>
        {activeTab === "inspector"
          ? <div className="inspector-body">{sections.map((s, i) => <Section key={i} section={s} gameState={gameState} onSetDifficulty={onSetDifficulty} filter={filter} />)}</div>
          : <NodeTab selectedNode={selectedNode} />}
      </div>
    </div>
  );
}
