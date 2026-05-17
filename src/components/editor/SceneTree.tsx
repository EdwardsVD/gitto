import { useState, useMemo, useEffect, useCallback } from "react";

interface TreeNode {
  id: string; name: string; type: string; tag: string; color: string;
  children?: TreeNode[]; badge?: string; badgeColor?: string; script?: boolean;
}

const TYPE_TAG: Record<string, string> = {
  Node3D: "3D", CharacterBody3D: "CB", Camera3D: "CAM", CollisionShape3D: "COL",
  MeshInstance3D: "MSH", StaticBody3D: "SB", DirectionalLight3D: "LIT",
  WorldEnvironment: "ENV", Autoload: "AUTO", Node: "N",
};

function buildTree(enemyCount: number, isRunning: boolean): TreeNode[] {
  const t = (type: string) => TYPE_TAG[type] ?? type.slice(0, 3).toUpperCase();
  return [{
    id: "main", name: "Main", type: "Node3D", tag: t("Node3D"), color: "#8888aa",
    children: [
      { id: "player", name: "Player", type: "CharacterBody3D", tag: t("CharacterBody3D"), color: "#6aab73", script: true,
        children: [
          { id: "camera", name: "PlayerCamera", type: "Camera3D", tag: t("Camera3D"), color: "#478cbf", script: true },
          { id: "col", name: "CollisionShape3D", type: "CollisionShape3D", tag: t("CollisionShape3D"), color: "#e5c07b" },
          { id: "mesh", name: "MeshInstance3D", type: "MeshInstance3D", tag: t("MeshInstance3D"), color: "#56b6c2" },
        ],
      },
      { id: "world", name: "World", type: "Node3D", tag: t("Node3D"), color: "#6aab73", script: true,
        children: [
          { id: "floor", name: "Floor", type: "StaticBody3D", tag: t("StaticBody3D"), color: "#8888aa" },
          { id: "obstacles", name: "Obstacles", type: "Node3D", tag: t("Node3D"), color: "#8888aa", badge: "×15", badgeColor: "var(--text-muted)" },
        ],
      },
      { id: "lighting", name: "LightingSetup", type: "DirectionalLight3D", tag: t("DirectionalLight3D"), color: "#e5c07b", script: true },
      { id: "spawner", name: "EnemySpawner", type: "Node", tag: t("Node"), color: "#e06c75", script: true,
        badge: isRunning ? `${enemyCount}` : "0", badgeColor: enemyCount > 0 ? "var(--red)" : "var(--text-muted)" },
      { id: "env", name: "WorldEnvironment", type: "WorldEnvironment", tag: t("WorldEnvironment"), color: "#56b6c2" },
      { id: "gamemanager", name: "GameManager", type: "Autoload", tag: t("Autoload"), color: "#c678dd", script: true },
    ],
  }];
}

function filterTree(nodes: TreeNode[], q: string): TreeNode[] {
  if (!q) return nodes;
  const lo = q.toLowerCase();
  return nodes.reduce<TreeNode[]>((acc, n) => {
    const hit = n.name.toLowerCase().includes(lo);
    const fc = n.children ? filterTree(n.children, q) : [];
    if (hit || fc.length) acc.push({ ...n, children: hit ? n.children : fc });
    return acc;
  }, []);
}

interface CtxMenu { x: number; y: number; nodeId: string; }
const CTX_ITEMS: { label: string; sep?: boolean }[] = [
  { label: "Add Child Node" }, { label: "Duplicate" }, { label: "Delete Node" },
  { label: "Attach Script" }, { label: "", sep: true },
  { label: "Move Up" }, { label: "Move Down" },
];

function ContextMenu({ menu, onClose }: { menu: CtxMenu; onClose: () => void }) {
  useEffect(() => {
    const h = () => onClose();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("mousedown", h);
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("mousedown", h); window.removeEventListener("keydown", k); };
  }, [onClose]);
  return (
    <div onMouseDown={e => e.stopPropagation()} style={{
      position: "fixed", left: menu.x, top: menu.y, zIndex: 9999,
      background: "var(--panel)", border: "1px solid var(--panel-border)",
      borderRadius: 4, padding: "4px 0", minWidth: 160, boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
    }}>
      {CTX_ITEMS.map((item, i) => item.sep ? (
        <div key={i} style={{ height: 1, background: "var(--panel-border-dim)", margin: "4px 8px" }} />
      ) : (
        <div key={i} onClick={() => { console.log(`[SceneTree] ${item.label}: ${menu.nodeId}`); onClose(); }}
          style={{ padding: "5px 12px", fontSize: 11, color: "var(--text)", cursor: "pointer", transition: "background 0.1s" }}
          onMouseEnter={e => { (e.target as HTMLElement).style.background = "var(--btn-hover)"; }}
          onMouseLeave={e => { (e.target as HTMLElement).style.background = "transparent"; }}
        >{item.label}</div>
      ))}
    </div>
  );
}

function TreeNodeRow({ node, depth, selected, onSelect, expanded, onToggle, onContext }: {
  node: TreeNode; depth: number; selected: string;
  onSelect: (id: string) => void; expanded: Set<string>; onToggle: (id: string) => void;
  onContext: (e: React.MouseEvent, id: string) => void;
}) {
  const hasKids = node.children && node.children.length > 0;
  const isOpen = expanded.has(node.id);
  return (<>
    <div className={`tree-node${selected === node.id ? " selected" : ""}`}
      style={{ paddingLeft: depth * 14 + 4 }}
      onClick={() => onSelect(node.id)}
      onDoubleClick={() => hasKids && onToggle(node.id)}
      onContextMenu={e => { e.preventDefault(); onContext(e, node.id); }}>
      <div className={`tree-node-arrow${isOpen ? " expanded" : ""}`}
        style={{ visibility: hasKids ? "visible" : "hidden" }}
        onClick={e => { e.stopPropagation(); onToggle(node.id); }}>▶</div>
      <div className="tree-node-icon" style={{ background: node.color + "22", color: node.color, fontSize: 8, fontWeight: 700, letterSpacing: -0.3 }}>
        {node.tag}
      </div>
      <span className="tree-node-name">{node.name}</span>
      {node.script && <span style={{ fontSize: 8, color: "var(--accent)", opacity: 0.6, marginLeft: 3 }}>▣</span>}
      {node.badge && <span className="tree-node-badge" style={{ background: (node.badgeColor ?? "var(--text-muted)") + "22", color: node.badgeColor }}>{node.badge}</span>}
    </div>
    {hasKids && isOpen && node.children!.map(c => (
      <TreeNodeRow key={c.id} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} expanded={expanded} onToggle={onToggle} onContext={onContext} />
    ))}
  </>);
}

interface SceneTreeProps { selectedNode: string; onSelectNode: (id: string) => void; enemyCount: number; isRunning: boolean; }

export function SceneTree({ selectedNode, onSelectNode, enemyCount, isRunning }: SceneTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["main", "player", "world", "spawner"]));
  const [search, setSearch] = useState("");
  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const tree = buildTree(enemyCount, isRunning);
  const filtered = useMemo(() => filterTree(tree, search), [tree, search]);
  const toggle = useCallback((id: string) => { setExpanded(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; }); }, []);
  const handleCtx = useCallback((e: React.MouseEvent, id: string) => { onSelectNode(id); setCtxMenu({ x: e.clientX, y: e.clientY, nodeId: id }); }, [onSelectNode]);

  return (
    <div className="scene-tree" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "4px 6px", borderBottom: "1px solid var(--panel-border-dim)", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", background: "var(--bg-darker)", border: "1px solid var(--panel-border-dim)", borderRadius: 3, padding: "2px 6px" }}>
          <span style={{ fontSize: 10, color: "var(--text-muted)", marginRight: 4 }}>Q</span>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter nodes..."
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text)", fontFamily: "inherit", fontSize: 11, padding: "2px 0" }} />
          {search && <button onClick={() => setSearch("")} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 10, padding: 0 }}>✕</button>}
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
        {filtered.length === 0 ? <div style={{ padding: 12, textAlign: "center", color: "var(--text-muted)", fontSize: 11 }}>No nodes found</div>
          : filtered.map(n => <TreeNodeRow key={n.id} node={n} depth={0} selected={selectedNode} onSelect={onSelectNode} expanded={expanded} onToggle={toggle} onContext={handleCtx} />)}
      </div>
      {ctxMenu && <ContextMenu menu={ctxMenu} onClose={() => setCtxMenu(null)} />}
    </div>
  );
}
