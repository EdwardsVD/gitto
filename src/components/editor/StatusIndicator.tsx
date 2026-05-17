import { useState, useEffect, useCallback } from "react";
import { getUseProxy } from "./aiCall";
import { useMcpStatus } from "./useMcpStatus";

export function StatusIndicator() {
  const [proxyOnline, setProxyOnline] = useState<boolean | null>(null);
  const [toast, setToast] = useState("");
  const mcpOnline = useMcpStatus();

  const checkProxy = useCallback(async () => {
    try {
      const r = await fetch("http://localhost:8080/health", { signal: AbortSignal.timeout(3000) });
      setProxyOnline(r.ok);
    } catch { setProxyOnline(false); }
  }, []);

  useEffect(() => { checkProxy(); const id = setInterval(checkProxy, 30000); return () => clearInterval(id); }, [checkProxy]);

  const proxyModeOn = getUseProxy();

  // Toast warning if proxy mode enabled but proxy offline
  useEffect(() => {
    if (proxyModeOn && proxyOnline === false) {
      setToast("Proxy offline — start proxy.py or disable proxy mode");
      const t = setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(t);
    }
  }, [proxyModeOn, proxyOnline]);

  return (
    <>
      {/* Proxy status */}
      {proxyOnline !== null && (
        <div style={{ display: "flex", alignItems: "center", gap: 3 }} title={`Proxy: ${proxyOnline ? "online" : "offline"}`}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: proxyOnline ? "var(--green)" : "var(--red)", boxShadow: `0 0 4px ${proxyOnline ? "var(--green)" : "var(--red)"}` }} />
          <span style={{ fontSize: 10, color: proxyOnline ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.45)" }}>Proxy</span>
        </div>
      )}

      {/* MCP status */}
      {mcpOnline !== null && (
        <div style={{ display: "flex", alignItems: "center", gap: 3 }} title={`Godot MCP: ${mcpOnline ? "connected" : "disconnected"}`}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: mcpOnline ? "var(--accent)" : "var(--text-muted)", boxShadow: mcpOnline ? "0 0 4px var(--accent)" : "none" }} />
          <span style={{ fontSize: 10, color: mcpOnline ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.35)" }}>MCP</span>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)", zIndex: 9999,
          padding: "6px 16px", borderRadius: 4, background: "var(--red-dim)", border: "1px solid var(--red)",
          color: "var(--red)", fontSize: 11, fontFamily: "inherit", boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
          animation: "fade-in 0.2s ease",
        }}>
          ⚠ {toast}
        </div>
      )}
    </>
  );
}
