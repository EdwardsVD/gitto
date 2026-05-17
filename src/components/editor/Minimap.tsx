import type { GameState } from "@/types/godot";

interface MinimapProps {
  playerPosition: GameState["playerPosition"];
  enemyCount: number;
}

const W = 50;
function toMap(v: number): number {
  return Math.min(Math.max(((v + W / 2) / W) * 100, 5), 95);
}

export function Minimap({ playerPosition, enemyCount }: MinimapProps) {
  const px = toMap(playerPosition.x);
  const pz = toMap(playerPosition.z);

  const enemies = Array.from({ length: Math.min(enemyCount, 8) }, (_, i) => ({
    x: Math.min(Math.max(20 + (i * 137) % 60, 10), 90),
    z: Math.min(Math.max(20 + (i * 73) % 60, 10), 90),
  }));

  return (
    <>
      <div className="minimap-header">
        <span>MINIMAP</span>
        <span style={{ color: "var(--accent)", fontSize: 9 }}>50×50m</span>
      </div>
      <div className="minimap-canvas">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={`mg${i}`}>
            <div className="minimap-grid-line" style={{ left: 0, right: 0, top: `${i * 25}%`, height: 1 }} />
            <div className="minimap-grid-line" style={{ top: 0, bottom: 0, left: `${i * 25}%`, width: 1 }} />
          </div>
        ))}
        <div className="minimap-bounds" />
        {enemies.map((e, i) => (
          <div key={i} className="minimap-enemy" style={{ left: `${e.x}%`, top: `${e.z}%` }} />
        ))}
        <div className="minimap-player" style={{ left: `${px}%`, top: `${pz}%` }} />
      </div>
    </>
  );
}
