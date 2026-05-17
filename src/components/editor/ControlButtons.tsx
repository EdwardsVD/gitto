interface Props {
  onSpawnEnemy: (type: "basic" | "fast" | "tank") => void;
  onReset: () => void;
}

const enemies = [
  { type: "basic" as const, icon: "💀", label: "Basic", color: "var(--red)", desc: "100HP" },
  { type: "fast" as const, icon: "⚡", label: "Fast", color: "var(--yellow)", desc: "50HP" },
  { type: "tank" as const, icon: "🛡", label: "Tank", color: "var(--purple)", desc: "300HP" },
];

export function ControlButtons({ onSpawnEnemy, onReset }: Props) {
  return (
    <div style={{ borderTop: "1px solid var(--panel-border-dim)" }}>
      <div className="ctrl-section">
        <div className="ctrl-label">Spawn Enemy</div>
        <div className="ctrl-btn-grid">
          {enemies.map(e => (
            <button key={e.type} className="ctrl-btn" onClick={() => onSpawnEnemy(e.type)}>
              <span className="ctrl-btn-icon" style={{ color: e.color }}>{e.icon}</span>
              <span className="ctrl-btn-label">{e.label}</span>
              <span style={{ fontSize: 8, color: "var(--text-muted)" }}>{e.desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="ctrl-section">
        <button className="ctrl-btn" onClick={onReset} style={{ width: "100%", flexDirection: "row", justifyContent: "center", gap: 6 }}>
          <span>↻</span>
          <span>Reset Game</span>
        </button>
      </div>
    </div>
  );
}
