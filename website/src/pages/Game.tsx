import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls, Stars } from "@react-three/drei";
import { Gamepad2, Heart, HeartCrack, Keyboard, Play, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loading } from "@/components/Async";
import { useLocalStorage, usePageTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------------------
 * Commit Run — a 3D run through React's render pipeline.
 * One lane per phase: Trigger → Render → Diff → Commit. The player's glowing
 * component node dodges stale spikes and index-key ghosts while collecting
 * verified patches. All 3D text is generated locally with CanvasTexture.
 * ------------------------------------------------------------------------- */

const LANE_X = [-3.6, -1.2, 1.2, 3.6];
const PHASE_LABELS = ["Trigger", "Render", "Diff", "Commit"] as const;
const PHASE_COUNT = PHASE_LABELS.length;
const PHASE_VARIANTS = ["warning", "info", "violet", "success"] as const;

const PHASE_TEXT = [
  "A click sets state — that is the trigger.",
  "Render runs your component functions — pure, no side effects.",
  "The diff compares trees node by node, matched by type and key.",
  "Commit applies just the differences — one checkbox flips to done.",
];

const LANE_DEFS = [
  { name: "Trigger", tag: "setState fires", color: "#f59e0b" },
  { name: "Render", tag: "pure functions", color: "#38bdf8" },
  { name: "Diff", tag: "type + key match", color: "#a78bfa" },
  { name: "Commit", tag: "DOM mutations", color: "#34d399" },
];

const TIPS = [
  "Keys: give siblings a stable, unique key — match by key, not by array index, or the diff recycles the wrong DOM nodes.",
  "Cleanup: every effect that subscribes should unsubscribe in its cleanup, or the listener outlives the component and leaks.",
  "Functional updaters: when next state depends on previous state, write setState(prev => prev + 1) — never trust a possibly stale value.",
  "Pure renders: render must be pure — same inputs, same output, no side effects. Mutations belong in effects and event handlers.",
  "Reference is the verdict: after commit React compares with Object.is — mutate state in place and nothing re-renders.",
  "The diff: same type at the same spot updates in place; a different type tears the old subtree down and remounts it.",
  "Batching: React batches several setStates in one event into a single render + commit — that is why the pipeline feels instant.",
  "Commit is minimal: only the nodes the diff flagged get mutated — flipping one checkbox touches exactly one DOM node.",
];

function phaseLabel(i: number): string {
  return PHASE_LABELS[i % PHASE_COUNT] ?? "Trigger";
}
function phaseText(i: number): string {
  return PHASE_TEXT[i % PHASE_COUNT] ?? "";
}
function tipAt(i: number): string {
  return TIPS[i % TIPS.length] ?? TIPS[0] ?? "Commit with confidence.";
}
function laneX(i: number): number {
  return LANE_X[i] ?? 0;
}

/* --- tuning ---------------------------------------------------------------- */

const LANE_COUNT = 4;
const START_LIVES = 3;
const POOL = 26; // entity slots — the React tree never grows during a run
const POPUPS = 6; // floating score popups
const CULL_Z = 8; // entities past the camera get recycled
const SPAWN_Z = -64; // spawn distance, hidden by fog
const BASE_SPEED = 10;
const SPEED_STEP = 2.2;
const MAX_SPEED = 26;
const BASE_SPAWN = 1.05;
const MIN_SPAWN = 0.5;
const PATCHES_BASE = 10; // patches per level, +2 each level
const HUD_INTERVAL = 0.12; // ~8 HUD updates per second
const POPUP_LIFE = 1.0;

/* --- mutable game state ----------------------------------------------------- */

type EntityKind = "patch" | "spike" | "ghost";
type Mode = "idle" | "running" | "over";

interface Entity {
  active: boolean;
  kind: EntityKind;
  lane: number;
  z: number;
  t: number;
}

interface Popup {
  active: boolean;
  x: number;
  y: number;
  z: number;
  t: number;
  good: boolean;
  variant: EntityKind;
}

interface GameState {
  mode: Mode;
  lane: number;
  px: number; // smoothed player x
  entities: Entity[];
  popups: Popup[];
  speed: number;
  spawnT: number;
  spawnEvery: number;
  score: number;
  streak: number;
  lives: number;
  level: number;
  patches: number;
  patchesNeeded: number;
  totalPatches: number;
  hudT: number;
  now: number;
  banner: string | null;
  bannerUntil: number;
}

interface HudSnapshot {
  mode: Mode;
  lane: number;
  score: number;
  streak: number;
  lives: number;
  level: number;
  patches: number;
  patchesNeeded: number;
  phaseIndex: number;
  banner: string | null;
}

function makeState(): GameState {
  return {
    mode: "idle",
    lane: 1,
    px: laneX(1),
    entities: Array.from({ length: POOL }, () => ({ active: false, kind: "patch" as EntityKind, lane: 0, z: 0, t: 0 })),
    popups: Array.from({ length: POPUPS }, () => ({ active: false, x: 0, y: 0, z: 0, t: 0, good: false, variant: "patch" as EntityKind })),
    speed: BASE_SPEED,
    spawnT: 1.2,
    spawnEvery: BASE_SPAWN,
    score: 0,
    streak: 0,
    lives: START_LIVES,
    level: 1,
    patches: 0,
    patchesNeeded: PATCHES_BASE,
    totalPatches: 0,
    hudT: 0,
    now: 0,
    banner: null,
    bannerUntil: 0,
  };
}

function snapshotOf(s: GameState): HudSnapshot {
  return {
    mode: s.mode,
    lane: s.lane,
    score: s.score,
    streak: s.streak,
    lives: s.lives,
    level: s.level,
    patches: s.patches,
    patchesNeeded: s.patchesNeeded,
    phaseIndex: s.totalPatches % PHASE_COUNT,
    banner: s.banner !== null && s.bannerUntil > s.now ? s.banner : null,
  };
}

/* --- simulation helpers (pure mutation, no allocations per frame) ----------- */

function activateEntity(s: GameState, lane: number, kind: EntityKind, z: number): void {
  for (const e of s.entities) {
    if (!e.active) {
      e.active = true;
      e.kind = kind;
      e.lane = lane;
      e.z = z;
      e.t = Math.random() * Math.PI * 2;
      return;
    }
  }
}

function spawnWave(s: GameState): void {
  const lanes = [0, 1, 2, 3];
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = lanes[i] ?? 0;
    lanes[i] = lanes[j] ?? 0;
    lanes[j] = tmp;
  }
  // at most 3 of the 4 lanes are touched, so a safe lane always exists
  const extra = Math.random() < Math.min(0.7, 0.3 + s.level * 0.09) ? 1 : 0;
  const third = s.level >= 3 && Math.random() < 0.35 ? 1 : 0;
  const count = Math.min(3, 1 + extra + third);
  let z = SPAWN_Z;
  for (let i = 0; i < count; i++) {
    const lane = lanes[i];
    if (lane === undefined) continue;
    const r = Math.random();
    const kind: EntityKind = r < 0.4 ? "patch" : r < 0.72 ? "spike" : "ghost";
    activateEntity(s, lane, kind, z);
    z -= 3;
  }
}

function applyHit(s: GameState, e: Entity, t: number, onOver: (score: number) => void): void {
  if (e.kind === "patch") {
    s.score += 100;
    s.streak += 1;
    s.patches += 1;
    s.totalPatches += 1;
    if (s.patches >= s.patchesNeeded) {
      s.level += 1;
      s.patches = 0;
      s.patchesNeeded = PATCHES_BASE + 2 * (s.level - 1);
      s.banner = `Level ${s.level} — the pipeline speeds up, spawns get denser!`;
      s.bannerUntil = t + 2.4;
    }
    return;
  }
  s.lives -= 1;
  s.streak = 0;
  s.banner =
    e.kind === "spike"
      ? "Stale spike! Reading state after it moved on serves stale closures — streak reset."
      : "Index-key ghost! Matched by index instead of key — the diff recycled the wrong node. Streak reset.";
  s.bannerUntil = t + 2.4;
  if (s.lives <= 0 && s.mode === "running") {
    s.mode = "over";
    onOver(s.score);
  }
}

/* --- locally generated 3D text (CanvasTexture, no remote assets) ------------ */

function makeLabelTexture(name: string, tag: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable for label texture");
  ctx.fillStyle = "rgba(8, 12, 28, 0.8)";
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 182);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.font = "bold 80px system-ui, sans-serif";
  ctx.fillText(name, 256, 72);
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  ctx.font = "500 38px system-ui, sans-serif";
  ctx.fillText(tag, 256, 146);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePopupTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable for popup texture");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* --- shared geometries / materials, created once per mount and disposed ----- */

interface Assets {
  geos: {
    player: THREE.IcosahedronGeometry;
    ring: THREE.TorusGeometry;
    patch: THREE.OctahedronGeometry;
    spike: THREE.OctahedronGeometry;
    ghost: THREE.BoxGeometry;
    strip: THREE.BoxGeometry;
    label: THREE.PlaneGeometry;
    floor: THREE.PlaneGeometry;
  };
  mats: {
    player: THREE.MeshStandardMaterial;
    ring: THREE.MeshBasicMaterial;
    patch: THREE.MeshStandardMaterial;
    spike: THREE.MeshStandardMaterial;
    ghost: THREE.MeshStandardMaterial;
    floor: THREE.MeshStandardMaterial;
    strips: THREE.MeshStandardMaterial[];
    pops: THREE.SpriteMaterial[];
  };
  labels: { name: string; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial }[];
  popTex: { good: THREE.CanvasTexture; stale: THREE.CanvasTexture; ghost: THREE.CanvasTexture };
}

function createAssets(): Assets {
  const popTex = {
    good: makePopupTexture("+100", "#fbbf24"),
    stale: makePopupTexture("stale!", "#f87171"),
    ghost: makePopupTexture("ghosted!", "#cbd5e1"),
  };
  const geos = {
    player: new THREE.IcosahedronGeometry(0.55, 1),
    ring: new THREE.TorusGeometry(0.85, 0.06, 12, 40),
    patch: new THREE.OctahedronGeometry(0.42),
    spike: new THREE.OctahedronGeometry(0.5),
    ghost: new THREE.BoxGeometry(0.85, 0.85, 0.85),
    strip: new THREE.BoxGeometry(2.3, 0.08, 96),
    label: new THREE.PlaneGeometry(2.3, 0.85),
    floor: new THREE.PlaneGeometry(120, 170),
  };
  const mats = {
    player: new THREE.MeshStandardMaterial({ color: "#22d3ee", emissive: "#0891b2", emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.45 }),
    ring: new THREE.MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0.75 }),
    patch: new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#d97706", emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.2 }),
    spike: new THREE.MeshStandardMaterial({ color: "#ef4444", emissive: "#991b1b", emissiveIntensity: 1, roughness: 0.35 }),
    ghost: new THREE.MeshStandardMaterial({ color: "#cbd5e1", emissive: "#475569", emissiveIntensity: 0.4, roughness: 0.9, transparent: true, opacity: 0.55 }),
    floor: new THREE.MeshStandardMaterial({ color: "#0d1228", roughness: 0.95, metalness: 0.05 }),
    strips: LANE_DEFS.map(
      (d) => new THREE.MeshStandardMaterial({ color: "#101a36", emissive: d.color, emissiveIntensity: 0.15, roughness: 0.8 }),
    ),
    pops: Array.from({ length: POPUPS }, () => new THREE.SpriteMaterial({ map: popTex.good, transparent: true, depthWrite: false })),
  };
  const labels = LANE_DEFS.map((d) => {
    const tex = makeLabelTexture(d.name, d.tag, d.color);
    return { name: d.name, tex, mat: new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }) };
  });
  return { geos, mats, labels, popTex };
}

function disposeAssets(a: Assets): void {
  Object.values(a.geos).forEach((geo) => geo.dispose());
  for (const m of Object.values(a.mats)) {
    if (Array.isArray(m)) {
      for (const mm of m) mm.dispose();
    } else {
      m.dispose();
    }
  }
  for (const l of a.labels) {
    l.tex.dispose();
    l.mat.dispose();
  }
  Object.values(a.popTex).forEach((t) => t.dispose());
}

/* --- 3D scene --------------------------------------------------------------- */

interface SceneProps {
  g: RefObject<GameState>;
  pushHud: () => void;
  onOver: (score: number) => void;
}

interface WorldProps extends SceneProps {
  a: Assets;
}

/* World lives INSIDE <Canvas> — R3F hooks like useFrame require that context. */
const World = memo(function World({ g, pushHud, onOver, a }: WorldProps) {
  const playerRef = useRef<THREE.Group>(null);
  const playerMeshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const slotRefs = useRef<Array<THREE.Group | null>>([]);
  const popRefs = useRef<Array<THREE.Sprite | null>>([]);

  const popAt = (x: number, y: number, z: number, kind: EntityKind) => {
    const s = g.current;
    for (let i = 0; i < POPUPS; i++) {
      const pu = s.popups[i];
      if (!pu || pu.active) continue;
      pu.active = true;
      pu.t = 0;
      pu.x = x;
      pu.y = y;
      pu.z = z;
      pu.good = kind === "patch";
      pu.variant = kind;
      const spr = popRefs.current[i];
      if (spr) {
        spr.material.map = pu.good ? a.popTex.good : kind === "ghost" ? a.popTex.ghost : a.popTex.stale;
        spr.visible = true;
      }
      return;
    }
  };

  useFrame((state, delta) => {
    const s = g.current;
    const dt = Math.min(delta, 0.05); // clamp resume spikes after tab switches
    const t = state.clock.elapsedTime;
    s.now = t;

    // player node: smooth lane lerp + idle bobbing (mutated, never re-rendered)
    s.px += (laneX(s.lane) - s.px) * Math.min(1, 12 * dt);
    const player = playerRef.current;
    if (player) {
      const bob = s.mode === "running" ? 0.06 : 0.15;
      player.position.set(s.px, 0.95 + Math.sin(t * 2.2) * bob, 0);
    }
    const mesh = playerMeshRef.current;
    if (mesh) mesh.rotation.y = t * 0.6;
    const ring = ringRef.current;
    if (ring) {
      ring.rotation.x = Math.PI / 2.4;
      ring.rotation.z = t * 1.4;
    }
    a.mats.player.emissiveIntensity = 1.05 + Math.sin(t * 3.4) * 0.3;

    // highlight the active lane strip
    a.mats.strips.forEach((m, i) => {
      const target = i === s.lane ? 0.75 : 0.15;
      m.emissiveIntensity += (target - m.emissiveIntensity) * Math.min(1, 8 * dt);
    });

    // simulation — only while running
    const modeBefore = s.mode;
    if (s.mode === "running") {
      s.speed = Math.min(MAX_SPEED, BASE_SPEED + SPEED_STEP * (s.level - 1));
      s.spawnEvery = Math.max(MIN_SPAWN, BASE_SPAWN * Math.pow(0.88, s.level - 1));
      s.spawnT -= dt;
      if (s.spawnT <= 0) {
        spawnWave(s);
        s.spawnT = s.spawnEvery * (0.75 + Math.random() * 0.5);
      }
      for (const e of s.entities) {
        if (!e.active) continue;
        e.z += s.speed * dt;
        e.t += dt;
        if (e.z > CULL_Z) {
          e.active = false; // recycle the slot — no allocation
          continue;
        }
        if (Math.abs(e.z) < 0.95 && Math.abs(laneX(e.lane) - s.px) < 1.15) {
          e.active = false;
          popAt(laneX(e.lane), 1.5, e.z, e.kind);
          applyHit(s, e, t, onOver);
        }
      }
      // throttled HUD sync (~8 setStates per second)
      s.hudT += dt;
      if (s.hudT >= HUD_INTERVAL) {
        s.hudT = 0;
        pushHud();
      }
      if (s.mode !== modeBefore) pushHud(); // game over: sync immediately
    }

    // entity visuals from the authoritative state (frozen when not running)
    for (let i = 0; i < POOL; i++) {
      const e = s.entities[i];
      const grp = slotRefs.current[i];
      if (!grp) continue;
      if (!e || !e.active) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      const y = e.kind === "patch" ? 0.9 + Math.sin(t * 3 + e.t) * 0.12 : e.kind === "spike" ? 0.6 : 0.8;
      grp.position.set(laneX(e.lane), y, e.z);
      grp.rotation.y = e.t * (e.kind === "patch" ? 2.2 : 0.8);
      grp.children.forEach((c, ci) => {
        c.visible = (ci === 0 && e.kind === "patch") || (ci === 1 && e.kind === "spike") || (ci === 2 && e.kind === "ghost");
      });
    }

    // floating popups
    for (let i = 0; i < POPUPS; i++) {
      const pu = s.popups[i];
      const spr = popRefs.current[i];
      if (!pu || !spr) continue;
      if (!pu.active) {
        if (spr.visible) spr.visible = false;
        continue;
      }
      pu.t += dt;
      pu.y += dt * 1.7;
      if (pu.t >= POPUP_LIFE) {
        pu.active = false;
        spr.visible = false;
        continue;
      }
      spr.visible = true;
      spr.position.set(pu.x, pu.y, pu.z);
      spr.material.opacity = Math.max(0, 1 - pu.t / POPUP_LIFE);
    }
  });

  return (
    <>
      <color attach="background" args={["#0b1024"]} />
      <fog attach="fog" args={["#0b1024", 18, 74]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[6, 12, 8]} intensity={1.15} color="#cfe3ff" />
      <Stars radius={90} depth={45} count={2800} factor={4} saturation={0} fade speed={0.5} />

      <mesh geometry={a.geos.floor} material={a.mats.floor} rotation-x={-Math.PI / 2} position={[0, -1.6, -30]} />
      <gridHelper args={[96, 24, "#1b2547", "#10182f"]} position={[0, -1.52, -30]} />
      {a.mats.strips.map((m, i) => (
        <mesh key={LANE_DEFS[i]?.name ?? i} geometry={a.geos.strip} material={m} position={[laneX(i), -1.42, -30]} />
      ))}

      <Float speed={1.3} rotationIntensity={0.12} floatIntensity={0.3}>
        {a.labels.map((l, i) => (
          <mesh key={l.name} geometry={a.geos.label} material={l.mat} position={[laneX(i), 2.1, -40]} rotation-x={-0.12} />
        ))}
      </Float>

      {/* fixed entity pool — slots toggle visibility, never mount/unmount */}
      {Array.from({ length: POOL }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            slotRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh geometry={a.geos.patch} material={a.mats.patch} />
          <mesh geometry={a.geos.spike} material={a.mats.spike} scale={[1, 1.6, 1]} />
          <mesh geometry={a.geos.ghost} material={a.mats.ghost} />
        </group>
      ))}

      {/* floating score popups */}
      {a.mats.pops.map((m, i) => (
        <sprite
          key={i}
          ref={(el) => {
            popRefs.current[i] = el;
          }}
          material={m}
          visible={false}
          scale={[2.6, 1.3, 1]}
        />
      ))}

      {/* the player's component node */}
      <group ref={playerRef}>
        <mesh ref={playerMeshRef} geometry={a.geos.player} material={a.mats.player} />
        <mesh ref={ringRef} geometry={a.geos.ring} material={a.mats.ring} rotation-x={Math.PI / 2.4} />
        <pointLight color="#22d3ee" intensity={10} distance={14} decay={2} />
      </group>

      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.08}
        minAzimuthAngle={-0.45}
        maxAzimuthAngle={0.45}
        minPolarAngle={0.95}
        maxPolarAngle={1.5}
      />
    </>
  );
});

/* Canvas wrapper — creates the shared assets once and disposes them on unmount. */
const Scene = memo(function Scene({ g, pushHud, onOver }: SceneProps) {
  const a = useMemo(createAssets, []);
  useEffect(() => () => disposeAssets(a), [a]);
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 6.2, 11], fov: 55 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <World g={g} pushHud={pushHud} onOver={onOver} a={a} />
    </Canvas>
  );
});

/* --- page ------------------------------------------------------------------- */

export default function Game() {
  usePageTitle("Commit Run");
  const gRef = useRef<GameState>(makeState());
  const [hud, setHud] = useState<HudSnapshot>(() => snapshotOf(gRef.current));
  const [tipIndex, setTipIndex] = useState(0);
  const [best, setBest] = useLocalStorage("commit-run:best", 0);
  const [webgl, setWebgl] = useState<"checking" | "ok" | "missing">("checking");

  // WebGL2 availability probe (three r187 requires WebGL2)
  useEffect(() => {
    try {
      const probe = document.createElement("canvas");
      const gl = probe.getContext("webgl2");
      setWebgl(gl ? "ok" : "missing");
      if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setWebgl("missing");
    }
  }, []);

  const pushHud = useCallback(() => {
    setHud(snapshotOf(gRef.current));
  }, []);

  const onOver = useCallback(
    (score: number) => {
      setBest((b) => Math.max(b, score));
      setTipIndex((i) => (i + 1) % TIPS.length); // rotate the concept tip each run
    },
    [setBest],
  );

  const move = useCallback((dir: number) => {
    const s = gRef.current;
    s.lane = Math.min(LANE_COUNT - 1, Math.max(0, s.lane + dir));
  }, []);

  const setLane = useCallback((lane: number) => {
    gRef.current.lane = lane;
  }, []);

  const start = useCallback(() => {
    Object.assign(gRef.current, makeState());
    gRef.current.mode = "running";
    pushHud();
  }, [pushHud]);

  // keyboard controls (window-level, cleaned up on unmount)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = gRef.current;
      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          move(-1);
          break;
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          move(1);
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          if (s.mode !== "running") start();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, start]);

  // touch: tap the left / right half of the world
  const worldRef = useRef<HTMLDivElement | null>(null);
  const onWorldPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const rect = worldRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      move((e.clientX - rect.left) / rect.width < 0.5 ? -1 : 1);
    },
    [move],
  );

  const phaseIndex = hud.phaseIndex;
  const patchPct = Math.min(100, (hud.patches / Math.max(1, hud.patchesNeeded)) * 100);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Badge variant="violet" className="mb-2">Interactive · the render pipeline</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Commit Run</h1>
          <p className="mt-1 max-w-xl text-muted-foreground">
            Pilot a component node down the four-stage pipeline — Trigger, Render, Diff, Commit — collect verified patches and dodge the classic bugs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1 text-sm"><Trophy aria-hidden className="h-3.5 w-3.5" /> Best {best}</Badge>
          <Badge variant="info" className="px-3 py-1 text-sm">Lv {hud.level}</Badge>
          <Badge variant="warning" className="px-3 py-1 text-sm">Score {hud.score}</Badge>
          <Badge variant="violet" className="px-3 py-1 text-sm">Streak {hud.streak}</Badge>
          <Badge variant={PHASE_VARIANTS[phaseIndex]} className="px-3 py-1 text-sm">{phaseLabel(phaseIndex)}</Badge>
          <span className="flex items-center gap-1" aria-label={`${hud.lives} of ${START_LIVES} lives left`}>
            {Array.from({ length: START_LIVES }, (_, i) => (
              <Heart
                key={i}
                aria-hidden
                className={cn("h-4 w-4", i < hud.lives ? "fill-destructive text-destructive" : "text-muted-foreground/40")}
              />
            ))}
          </span>
        </div>
      </div>

      <div className="relative mt-5">
        {webgl === "ok" ? (
          <div
            ref={worldRef}
            onPointerDown={onWorldPointerDown}
            role="application"
            aria-label="Commit Run 3D world"
            className="relative h-[380px] overflow-hidden rounded-xl border border-border sm:h-[480px] lg:h-[540px]"
          >
            <Scene g={gRef} pushHud={pushHud} onOver={onOver} />
            {hud.mode !== "running" ? (
              <div className="absolute inset-0 grid place-items-center bg-background/75 p-4 backdrop-blur-sm">
                <Card className="w-full max-w-md text-center shadow-xl">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-center gap-2 text-xl">
                      <Gamepad2 aria-hidden className="h-5 w-5 text-primary" />
                      {hud.mode === "idle" ? "Ready to run the pipeline?" : "Run halted"}
                    </CardTitle>
                    <CardDescription>
                      {hud.mode === "idle"
                        ? "Move between the four phase lanes. Catch golden verified patches (+100); dodge red stale spikes and pale index-key ghosts — each hit costs a life."
                        : `You reached level ${hud.level} with ${hud.score} points and a best streak of ${hud.streak}.`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {hud.mode === "over" ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-lg bg-muted/60 p-3">
                            <p className="text-2xl font-bold text-primary">{hud.score}</p>
                            <p className="text-xs text-muted-foreground">final score</p>
                          </div>
                          <div className="rounded-lg bg-muted/60 p-3">
                            <p className="text-2xl font-bold text-amber-500">{best}</p>
                            <p className="text-xs text-muted-foreground">best score</p>
                          </div>
                        </div>
                        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                          <Sparkles aria-hidden className="mr-1 inline h-4 w-4 text-primary" />
                          {tipAt(tipIndex)}
                        </p>
                      </>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Button onClick={start} size="lg">
                        {hud.mode === "idle" ? <Play aria-hidden /> : <RotateCcw aria-hidden />}
                        {hud.mode === "idle" ? "Start run" : "Run again"}
                      </Button>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Keyboard aria-hidden className="h-3.5 w-3.5" /> Arrows or A / D to switch lanes
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </div>
        ) : webgl === "missing" ? (
          <Card className="grid min-h-[300px] place-items-center">
            <CardContent className="max-w-md text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-destructive/10 text-destructive">
                <HeartCrack aria-hidden className="h-6 w-6" />
              </div>
              <CardTitle className="text-lg">WebGL is unavailable</CardTitle>
              <CardDescription className="mt-2">
                The Commit Run world renders with WebGL2, which this browser or device does not currently expose. You can still study the
                pipeline in the book — the game will be waiting when WebGL is back.
              </CardDescription>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/books/main">Open the render pipeline chapters</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid h-[380px] place-items-center rounded-xl border border-border sm:h-[480px]">
            <Loading label="Checking for a WebGL2 device…" />
          </div>
        )}
      </div>

      <Card className="mt-4">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            {hud.banner ? (
              <p className="text-sm font-semibold text-amber-500">{hud.banner}</p>
            ) : (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={PHASE_VARIANTS[phaseIndex]}>{phaseLabel(phaseIndex)} phase</Badge>
                <span className="text-muted-foreground">{phaseText(phaseIndex)}</span>
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {hud.patches}/{hud.patchesNeeded} patches to level {hud.level + 1}
            </span>
            <Progress value={patchPct} className="w-28" aria-label="Progress to the next level" />
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lane buttons">
          {PHASE_LABELS.map((name, i) => (
            <Button key={name} size="sm" variant={hud.lane === i ? "default" : "outline"} aria-pressed={hud.lane === i} onClick={() => setLane(i)}>
              {name}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Tap the left / right half of the world on touch ·
          <Keyboard aria-hidden className="mx-1 inline h-3.5 w-3.5" />
          Arrow keys or A / D · Space to start
        </p>
      </div>
    </div>
  );
}
