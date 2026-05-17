import { useEffect, useRef, useState, useCallback } from "react";
import type { GameState } from "@/types/godot";

interface LogEntry {
  id: number;
  timestamp: string;
  message: string;
  type: "info" | "warning" | "error" | "success" | "event";
}

let logIdCounter = 0;

export function OutputLog({ gameState }: { gameState: GameState }) {
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: logIdCounter++, timestamp: new Date().toLocaleTimeString(), message: "Scene initialized", type: "info" },
    { id: logIdCounter++, timestamp: new Date().toLocaleTimeString(), message: "GameManager ready — Difficulty: 1", type: "success" },
  ]);
  const [activeTab, setActiveTab] = useState<"output" | "debugger">("output");
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef(gameState);

  const addLog = useCallback((message: string, type: LogEntry["type"]) => {
    setLogs(prev => [...prev.slice(-100), { id: logIdCounter++, timestamp: new Date().toLocaleTimeString(), message, type }]);
  }, []);

  useEffect(() => {
    const prev = prevRef.current;
    if (gameState.score > prev.score) addLog(`+${gameState.score - prev.score} points (×${gameState.combo})`, "event");
    if (gameState.health < prev.health) addLog(`Took ${(prev.health - gameState.health).toFixed(0)} damage — HP: ${gameState.health.toFixed(0)}`, "warning");
    if (gameState.enemyCount > prev.enemyCount) addLog(`Enemy spawned (${gameState.enemyCount}/${gameState.maxEnemies})`, "info");
    if (gameState.enemyCount < prev.enemyCount) addLog(`Enemy killed! Total: ${gameState.enemiesKilled}`, "success");
    if (gameState.isPaused !== prev.isPaused) addLog(gameState.isPaused ? "Game paused" : "Game resumed", "info");
    if (!gameState.isRunning && prev.isRunning) addLog(`Game Over — Score: ${gameState.score}`, "error");
    if (gameState.difficulty !== prev.difficulty) addLog(`Difficulty → ${gameState.difficulty}`, "info");
    prevRef.current = gameState;
  }, [gameState, addLog]);

  useEffect(() => { scrollRef.current && (scrollRef.current.scrollTop = scrollRef.current.scrollHeight); }, [logs]);

  return (
    <>
      <div className="output-tabs">
        {(["output", "debugger"] as const).map(tab => (
          <div key={tab} className={`output-tab ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)}>
            {tab === "output" ? "Output" : "Debugger"}
          </div>
        ))}
        <div className="output-tab">Audio</div>
        <div className="output-tab">Animation</div>
        <div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={() => { setLogs([]); addLog("Cleared", "info"); }} title="Clear" style={{ marginRight: 4 }}>🗑</button>
      </div>
      <div ref={scrollRef} className="output-body">
        {activeTab === "output" ? logs.map(log => (
          <div key={log.id} className={`output-line ${log.type}`}>
            <span className="ts">{log.timestamp}</span>
            <span className="tag">{log.type.toUpperCase()}</span>
            <span className="msg">{log.message}</span>
          </div>
        )) : (
          <div style={{ padding: 16, textAlign: "center", color: "var(--text-dim)" }}>
            <div style={{ fontSize: 20, marginBottom: 6 }}>🐛</div>
            <div>Debugger connected</div>
            <div style={{ fontSize: 10, marginTop: 4 }}>FPS: {gameState.fps} | Enemies: {gameState.enemyCount}</div>
          </div>
        )}
      </div>
    </>
  );
}
