import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import type { GameState } from "@/types/godot";

function Player({ position, isRunning }: { position: { x: number; y: number; z: number }; isRunning: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (ref.current && isRunning) ref.current.rotation.y += dt * 0.4; });
  return (
    <group ref={ref} position={[position.x * 0.3, 0, position.z * 0.3]}>
      {/* Body */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.6, 1.1, 0.5]} />
        <meshStandardMaterial color="#478cbf" emissive="#1e3a50" emissiveIntensity={0.4} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.3, 0]} castShadow>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color="#5a9fd4" emissive="#2d5a7a" emissiveIntensity={0.3} />
      </mesh>
      {/* Shadow indicator */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.4, 16]} />
        <meshBasicMaterial color="#478cbf" transparent opacity={0.15} />
      </mesh>
    </group>
  );
}

function Enemies({ count, difficulty }: { count: number; difficulty: number }) {
  const enemies = useMemo(() => Array.from({ length: Math.min(count, 12) }, (_, i) => ({
    x: Math.sin(i * 2.4) * (3 + i * 0.5), z: Math.cos(i * 2.4) * (3 + i * 0.5),
  })), [count]);
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (groupRef.current) groupRef.current.rotation.y += dt * 0.06; });
  const color = difficulty > 5 ? "#c678dd" : "#e06c75";
  const emissive = difficulty > 5 ? "#5a2870" : "#6a1a20";
  return (
    <group ref={groupRef}>
      {enemies.map((e, i) => (
        <group key={i} position={[e.x, 0, e.z]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.45, 0.8, 0.4]} />
            <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]} castShadow>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Obstacles() {
  const boxes = useMemo(() => Array.from({ length: 10 }, (_, i) => ({
    x: Math.sin(i * 1.9) * 6, z: Math.cos(i * 1.9) * 6,
    h: 0.5 + Math.abs(Math.sin(i * 3.1)) * 1.8,
    w: 0.5 + Math.abs(Math.cos(i * 2.3)) * 0.7,
  })), []);
  return (<>
    {boxes.map((b, i) => (
      <mesh key={i} position={[b.x, b.h / 2, b.z]} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.w]} />
        <meshStandardMaterial color="#2a2a45" roughness={0.85} metalness={0.1} />
      </mesh>
    ))}
  </>);
}

function Scene({ gameState }: { gameState: GameState }) {
  return (<>
    <ambientLight intensity={0.2} color="#8888cc" />
    <directionalLight position={[8, 14, 5]} intensity={0.9} color="#e8e0d0" castShadow
      shadow-mapSize-width={1024} shadow-mapSize-height={1024}
      shadow-camera-far={50} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} />
    <pointLight position={[0, 5, 0]} intensity={0.2} color="#478cbf" />
    <hemisphereLight args={["#1a1a3e", "#0a0a1a", 0.15]} />

    <Grid args={[40, 40]} cellSize={1} cellThickness={0.4} cellColor="#2a2a45"
      sectionSize={5} sectionThickness={0.8} sectionColor="#3a3a6a"
      fadeDistance={30} fadeStrength={1.2} position={[0, 0, 0]} />

    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial color="#12121e" roughness={0.95} />
    </mesh>

    <Player position={gameState.playerPosition} isRunning={gameState.isRunning && !gameState.isPaused} />
    <Enemies count={gameState.enemyCount} difficulty={gameState.difficulty} />
    <Obstacles />

    <OrbitControls enableDamping dampingFactor={0.12} maxPolarAngle={Math.PI / 2.1} minDistance={3} maxDistance={30} />
    <fog attach="fog" args={["#0a0a1a", 18, 40]} />
  </>);
}

export function SimulatedViewport({ gameState }: { gameState: GameState }) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Canvas shadows camera={{ position: [10, 10, 10], fov: 45, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }}
        style={{ background: "radial-gradient(ellipse at 50% 0%, #1a1a3e 0%, #0a0a1a 60%, #050510 100%)" }}>
        <Scene gameState={gameState} />
      </Canvas>

      {/* Transform gizmo indicator */}
      <div style={{ position: "absolute", top: 8, right: 8, display: "flex", flexDirection: "column", gap: 2, opacity: 0.7 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 9 }}>
          <div style={{ width: 20, height: 2, background: "#e06c75" }} /><span style={{ color: "#e06c75" }}>X</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 9 }}>
          <div style={{ width: 20, height: 2, background: "#6aab73" }} /><span style={{ color: "#6aab73" }}>Y</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 9 }}>
          <div style={{ width: 20, height: 2, background: "#478cbf" }} /><span style={{ color: "#478cbf" }}>Z</span>
        </div>
      </div>

      {/* Viewport stats */}
      <div style={{ position: "absolute", bottom: 8, left: 8, fontSize: 10, color: "var(--text-muted)", lineHeight: 1.6, pointerEvents: "none" }}>
        <div>Triangles: 1,248</div>
        <div>Draw calls: 24</div>
        <div>VRAM: 48 MB</div>
      </div>

      {/* Pause/stop overlay */}
      {(!gameState.isRunning || gameState.isPaused) && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 36, marginBottom: 6 }}>{!gameState.isRunning ? "⏹" : "⏸"}</div>
            <div style={{ fontSize: 12, letterSpacing: 3, color: "var(--text-dim)" }}>{!gameState.isRunning ? "STOPPED" : "PAUSED"}</div>
          </div>
        </div>
      )}
    </div>
  );
}
