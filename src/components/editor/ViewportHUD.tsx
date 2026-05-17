import type { GameState } from "@/types/godot";

export function ViewportHUD({ gameState }: { gameState: GameState }) {
  const { health, maxHealth, score, combo, isRunning, isPaused, enemyCount, maxEnemies, enemiesKilled } = gameState;
  const hp = (health / maxHealth) * 100;
  const hpColor = hp > 60 ? "linear-gradient(90deg,#3d6644,#6aab73)"
    : hp > 25 ? "linear-gradient(90deg,#7a6030,#e5c07b)"
    : "linear-gradient(90deg,#7a2d35,#e06c75)";

  return (
    <div className="hud-overlay">
      {/* HP */}
      <div className="hud-healthbar">
        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontFamily: "inherit" }}>HP</span>
        <div className="hud-bar-track">
          <div className="hud-bar-fill" style={{ width: `${hp}%`, background: hpColor }} />
        </div>
        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.9)", fontFamily: "inherit", minWidth: 28, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
          {Math.round(health)}
        </span>
      </div>

      {/* Score */}
      <div className="hud-score">
        <div style={{ fontSize: 18, fontFamily: "inherit", color: "white", fontVariantNumeric: "tabular-nums", textShadow: "0 2px 8px rgba(0,0,0,0.8)" }}>
          {score.toString().padStart(8, "0")}
        </div>
        {combo > 1 && (
          <div style={{ fontSize: 10, color: "var(--yellow)", textAlign: "right", marginTop: 1 }}>
            ×{combo} COMBO
          </div>
        )}
        <div style={{ fontSize: 9, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>
          Kills: {enemiesKilled}
        </div>
      </div>

      {/* Crosshair */}
      {isRunning && !isPaused && (
        <div className="hud-crosshair">
          <div className="crosshair-ring">
            <div className="crosshair-line-h" />
            <div className="crosshair-line-v" />
            <div className="crosshair-dot" />
          </div>
        </div>
      )}

      {/* Enemy counter */}
      <div style={{ position: "absolute", bottom: 32, left: 12, fontSize: 10, color: "rgba(255,255,255,0.5)", fontFamily: "inherit" }}>
        👾 {enemyCount} / {maxEnemies}
      </div>

      {/* Low HP vignette */}
      {health <= 25 && isRunning && <div className="hud-damage-vignette" />}

      {/* Game over */}
      {!isRunning && score > 0 && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", animation: "fade-in 0.5s ease-out" }}>
          <div style={{ textAlign: "center", fontFamily: "inherit" }}>
            <div style={{ color: "var(--red)", fontSize: 28, letterSpacing: 6, marginBottom: 12 }}>GAME OVER</div>
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, marginBottom: 4 }}>Score: {score.toLocaleString()}</div>
            <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, marginBottom: 4 }}>Enemies Killed: {enemiesKilled}</div>
            <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 10 }}>Survival: {gameState.survivalTime.toFixed(1)}s</div>
          </div>
        </div>
      )}
    </div>
  );
}
