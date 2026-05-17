# GodotWeb Project

## Project Structure

```
.
├── src/                        # React frontend (Vite + TypeScript + Tailwind)
│   ├── App.tsx                 # Main app — editor shell + AI chat views
│   ├── components/
│   │   ├── editor/             # Godot editor UI panels
│   │   │   ├── AIAssistant.tsx     # AI chat sidebar in editor
│   │   │   ├── AISettings.tsx      # Multi-provider API key manager
│   │   │   ├── aiCall.ts           # Shared AI call logic (proxy + direct)
│   │   │   ├── ControlButtons.tsx  # Enemy spawn + reset buttons
│   │   │   ├── FileSystem.tsx      # File browser panel
│   │   │   ├── FPSGraph.tsx        # Live FPS sparkline
│   │   │   ├── GDScriptTools.tsx   # Converter / Explainer / Debugger
│   │   │   ├── Inspector.tsx       # Node property editor
│   │   │   ├── Minimap.tsx         # 2D minimap view
│   │   │   ├── OutputLog.tsx       # Console output panel
│   │   │   ├── PackageManager.tsx  # AI-powered addon search
│   │   │   ├── SceneTree.tsx       # Node hierarchy tree
│   │   │   ├── SimulatedViewport.tsx  # Three.js 3D viewport
│   │   │   ├── StatusIndicator.tsx    # Proxy health check
│   │   │   └── ViewportHUD.tsx     # In-game HUD overlay
│   │   ├── AIChat.tsx          # Full-screen AI chat interface
│   │   └── GodotPlayer.tsx     # Godot WASM iframe wrapper
│   ├── hooks/
│   │   ├── useGodot.ts         # Godot ↔ React postMessage bridge
│   │   └── useSimulatedGodot.ts  # Simulated game state for dev
│   └── types/
│       └── godot.ts            # TypeScript types for all messages
├── godot-project/              # Godot 4 project files
│   ├── project.godot           # Project config (Forward+ renderer)
│   ├── export_presets.cfg      # Web HTML5 export preset
│   ├── scripts/
│   │   ├── Main.gd             # Entry point + JS bridge
│   │   ├── Player.gd           # CharacterBody3D + WASD movement
│   │   ├── PlayerCamera.gd     # Mouse look camera
│   │   ├── Enemy.gd            # AI enemy (patrol/chase/attack)
│   │   ├── World.gd            # Procedural environment
│   │   ├── GameManager.gd      # Autoload singleton
│   │   └── LightingSetup.gd    # Environment + lights
│   └── scenes/
│       └── SCENE_STRUCTURE.md  # Node hierarchy docs
├── proxy.py                    # FastAPI AI proxy server
├── requirements.txt            # Python deps (fastapi, uvicorn, httpx)
├── public/godot-build/         # Godot HTML5 export output
├── vercel.json                 # Vercel deployment config
└── .mcp.json                   # MCP server config
```

## Godot Info

- Engine: Godot 4.2
- Renderer: Forward+ (full 3D support)
- Main scene: `res://scenes/Main.tscn`
- Scripts directory: `res://scripts/`
- Autoload: `GameManager` → `res://scripts/GameManager.gd`
- Physics layers: 1=world, 2=player, 3=enemy
- Input actions: `move_forward`, `move_backward`, `move_left`, `move_right`, `jump`

## AI Assistant Rules

When writing GDScript code:

- Always use Godot 4 syntax — **never** use Godot 3 syntax
- `@export` not `export var`
- `@onready` not `onready var`
- `await` not `yield()`
- `CharacterBody3D` not `KinematicBody`
- `Node3D` not `Spatial`
- `signal.connect(callable)` not `connect("signal", obj, "method")`
- Always add comments explaining each function
- Use type hints where possible: `var speed: float = 5.0`
- Use `ProjectSettings.get_setting("physics/3d/default_gravity")` for gravity

## Godot ↔ React Bridge

React sends to Godot via `postMessage`:
```json
{ "source": "react", "action": "spawn_enemy", "data": { "type": "basic", "count": 1 } }
```

Godot sends to React via `JavaScriptBridge.eval()`:
```json
{ "source": "godot", "event": "score_update", "data": { "score": 100, "combo": 3 } }
```

Actions: `spawn_enemy`, `pause`, `resume`, `reset_game`, `update_difficulty`, `change_scene`
Events: `game_ready`, `score_update`, `health_update`, `player_position`, `enemy_count`, `fps_update`, `game_over`, `enemy_killed`, `damage_taken`

## Common Tasks

| Task | How |
|---|---|
| Edit a script | Edit files in `godot-project/scripts/` |
| Add scene node | Use MCP tool `editor` or edit `SCENE_STRUCTURE.md` |
| Run game | Use MCP tool `run_game` or Godot editor |
| Check errors | Use MCP tool `get_errors` or Godot console |
| Export for web | Project → Export → Web (HTML5) → `public/godot-build/` |
| Start dev server | `npm run dev` (Vite on :5173) |
| Start proxy | `python proxy.py` (FastAPI on :8080) |
| Start everything | `npm run dev:full` (Vite + proxy concurrent) |
| Start MCP | `npx @satelliteoflove/godot-mcp` (WebSocket on :6550) |

## MCP Integration

This project supports godot-mcp for Claude Code integration.
See `.mcp.json` for server config and `PROXY_SETUP.md` for full setup.

MCP allows Claude to:
- Read and edit Godot scenes and scripts
- Run the game from the editor
- Check for runtime errors
- Inspect node properties
- Create and modify resources
