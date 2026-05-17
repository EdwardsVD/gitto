import { useState, useEffect, useCallback } from "react";

/**
 * Shared hook to check MCP WebSocket connection status.
 * Pings ws://localhost:6550 every 30 seconds.
 * Used by StatusIndicator, AIChat sidebar, and FileSystem.
 */
export function useMcpStatus() {
  const [online, setOnline] = useState<boolean | null>(null);

  const check = useCallback(() => {
    try {
      const ws = new WebSocket("ws://127.0.0.1:6550");
      ws.onopen = () => { setOnline(true); ws.close(); };
      ws.onerror = () => { setOnline(false); };
      ws.onclose = () => { /* already handled by onopen or onerror */ };
      // Force close after 2 seconds if still trying
      setTimeout(() => { try { ws.close(); } catch { /* noop */ } }, 2000);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, [check]);

  return online;
}
