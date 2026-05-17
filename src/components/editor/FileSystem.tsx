import { useState } from "react";
import { useMcpStatus } from "./useMcpStatus";

interface FSNode {
  name: string; type: "folder" | "file"; icon: string; color: string; children?: FSNode[];
}

const FS_TREE: FSNode[] = [
  {
    name: "res://", type: "folder", icon: "[DIR]", color: "var(--text-dim)",
    children: [
      { name: "scenes", type: "folder", icon: "[DIR]", color: "var(--accent)", children: [
        { name: "Main.tscn", type: "file", icon: "[SCN]", color: "var(--purple)" },
      ]},
      { name: "scripts", type: "folder", icon: "[DIR]", color: "var(--green)", children: [
        { name: "Player.gd", type: "file", icon: "[GD]", color: "var(--green)" },
        { name: "Enemy.gd", type: "file", icon: "[GD]", color: "var(--green)" },
        { name: "GameManager.gd", type: "file", icon: "[GD]", color: "var(--green)" },
        { name: "World.gd", type: "file", icon: "[GD]", color: "var(--green)" },
        { name: "PlayerCamera.gd", type: "file", icon: "[GD]", color: "var(--green)" },
      ]},
      { name: "assets", type: "folder", icon: "[DIR]", color: "var(--yellow)", children: [
        { name: "materials", type: "folder", icon: "[DIR]", color: "var(--text-muted)" },
        { name: "textures", type: "folder", icon: "[DIR]", color: "var(--text-muted)" },
      ]},
    ],
  },
];

function FSNodeRow({ node, depth, expandedSet, toggle }: {
  node: FSNode; depth: number; expandedSet: Set<string>; toggle: (n: string) => void;
}) {
  const isFolder = node.type === "folder";
  const isOpen = expandedSet.has(node.name);
  return (<>
    <div className="tree-node" style={{ paddingLeft: depth * 14 + 4, height: 22 }} onClick={() => isFolder && toggle(node.name)}>
      {isFolder ? (
        <div className={`tree-node-arrow${isOpen ? " expanded" : ""}`} style={{ fontSize: 8 }}>▶</div>
      ) : <span style={{ width: 16 }} />}
      <span style={{ fontSize: 8, marginRight: 4, color: node.color, fontWeight: 700 }}>{node.icon}</span>
      <span style={{ fontSize: 11, color: "var(--text)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{node.name}</span>
    </div>
    {isFolder && isOpen && node.children?.map(c => <FSNodeRow key={c.name} node={c} depth={depth + 1} expandedSet={expandedSet} toggle={toggle} />)}
  </>);
}

function McpTab() {
  const mcpOnline = useMcpStatus();
  return (
    <div style={{ padding: 8 }}>
      {/* Status */}
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 8 }}>
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: mcpOnline ? "var(--accent)" : "var(--text-muted)", boxShadow: mcpOnline ? "0 0 4px var(--accent)" : "none" }} />
        <span style={{ fontSize: 11, color: mcpOnline ? "var(--accent)" : "var(--text-muted)", fontWeight: 600 }}>
          {mcpOnline ? "MCP Connected" : "MCP Offline"}
        </span>
      </div>

      {mcpOnline ? (
        <div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>Open Scenes</div>
          <div className="tree-node" style={{ paddingLeft: 4, height: 22 }}>
            <span style={{ fontSize: 8, marginRight: 4, color: "var(--purple)", fontWeight: 700 }}>[SCN]</span>
            <span style={{ fontSize: 11, color: "var(--text)", flex: 1 }}>Main.tscn</span>
            <span style={{ fontSize: 8, color: "var(--green)", padding: "0 4px" }}>current</span>
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 10, color: "var(--text-muted)", lineHeight: 1.6 }}>
          <div style={{ marginBottom: 6 }}>Run <code style={{ background: "var(--bg-darker)", padding: "1px 4px", borderRadius: 2, color: "var(--accent)", fontSize: 10 }}>npm run mcp</code> to connect.</div>
          <div style={{ padding: 6, borderRadius: 3, background: "var(--bg-darker)", border: "1px solid var(--panel-border-dim)", fontSize: 9, lineHeight: 1.5 }}>
            <div>1. Enable plugin in Godot</div>
            <div>2. Run <code style={{ color: "var(--accent)" }}>npm run mcp</code></div>
            <div>3. Port: ws://localhost:6550</div>
          </div>
        </div>
      )}
    </div>
  );
}

type FSTab = "files" | "mcp";

export function FileSystem() {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["res://", "scripts"]));
  const [tab, setTab] = useState<FSTab>("files");

  const toggle = (name: string) => {
    setExpanded(prev => { const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n; });
  };

  return (
    <div style={{ borderTop: "1px solid var(--panel-border)", display: "flex", flexDirection: "column" }}>
      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--panel-border-dim)", background: "var(--header)", flexShrink: 0 }}>
        {(["files", "mcp"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: "4px 0", border: "none", cursor: "pointer", fontSize: 10, fontFamily: "inherit",
            background: tab === t ? "var(--panel)" : "transparent", color: tab === t ? "var(--text)" : "var(--text-muted)",
            borderBottom: tab === t ? "2px solid var(--accent)" : "2px solid transparent", transition: "all 0.1s",
          }}>{t === "files" ? "res://" : "MCP"}</button>
        ))}
      </div>
      {/* Content */}
      <div style={{ overflowY: "auto", maxHeight: 160 }}>
        {tab === "files" ? (
          <div style={{ padding: "2px 0" }}>
            {FS_TREE.map(node => <FSNodeRow key={node.name} node={node} depth={0} expandedSet={expanded} toggle={toggle} />)}
          </div>
        ) : (
          <McpTab />
        )}
      </div>
    </div>
  );
}
