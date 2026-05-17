import { useEffect, useState } from "react";

export function FPSGraph({ fps }: { fps: number }) {
  const [history, setHistory] = useState<number[]>(Array(20).fill(60));

  useEffect(() => {
    setHistory(prev => [...prev.slice(1), fps]);
  }, [fps]);

  const max = 80;
  return (
    <div className="fps-graph">
      {history.map((f, i) => (
        <div key={i} className="fps-graph-bar" style={{
          left: i * 4,
          height: `${Math.min((f / max) * 100, 100)}%`,
          background: f >= 55 ? "var(--green)" : f >= 30 ? "var(--yellow)" : "var(--red)",
          opacity: 0.4 + (i / history.length) * 0.6,
        }} />
      ))}
    </div>
  );
}
