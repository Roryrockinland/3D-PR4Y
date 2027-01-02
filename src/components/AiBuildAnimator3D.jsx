import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { FastForward, Sparkles, CheckCircle2, RotateCcw, Layers, GripVertical, X } from 'lucide-react';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { useBimStore } from '../store/useBimStore';

const HUD_POS_KEY = '3d-pr4y:ai-swarm-hud-pos:v1';

function readSavedHudPos() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HUD_POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return { x: p.x, y: p.y };
    return null;
  } catch {
    return null;
  }
}

function saveHudPos(pos) {
  if (typeof window === 'undefined') return;
  try {
    if (pos) window.localStorage.setItem(HUD_POS_KEY, JSON.stringify(pos));
    else window.localStorage.removeItem(HUD_POS_KEY);
  } catch {
    // ignore
  }
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Glowing 2D blueprint floorplan laid flat on Y = 0.03 during AI Swarm construction (matches video 0.0s frame).
 */
function BlueprintFloorplanGlow({ tasks }) {
  const { fillGeoms, lineGeom } = useMemo(() => {
    const segs = [];
    const rects = [];
    for (const t of tasks) {
      if (!['wall', 'floor', 'pool', 'column', 'stair'].includes(t.type)) continue;
      const [w, , d] = t.dimensions;
      const [px, , pz] = t.targetPos;
      const ry = t.targetRot[1] || 0;
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const hw = w / 2;
      const hd = d / 2;
      const corners = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ].map(([lx, lz]) => new THREE.Vector3(px + lx * cos + lz * sin, 0.035, pz - lx * sin + lz * cos));
      for (let i = 0; i < 4; i++) {
        segs.push(corners[i], corners[(i + 1) % 4]);
      }
      if (t.type === 'wall' || t.type === 'column') {
        rects.push({ key: t.id, px, pz, ry, w, d, color: t.type === 'column' ? '#67e8f9' : '#38bdf8' });
      }
    }
    const lg = new THREE.BufferGeometry().setFromPoints(segs);
    return { fillGeoms: rects, lineGeom: lg };
  }, [tasks]);

  useEffect(() => () => lineGeom.dispose(), [lineGeom]);

  return (
    <group name="ai-blueprint-glow" userData={{ noGtao: true }}>
      <lineSegments geometry={lineGeom} raycast={() => null}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.92} />
      </lineSegments>
      {fillGeoms.map((r) => (
        <mesh
          key={`bp-${r.key}`}
          position={[r.px, 0.025, r.pz]}
          rotation={[-Math.PI / 2, 0, -r.ry]}
          raycast={() => null}
        >
          <planeGeometry args={[r.w, r.d]} />
          <meshBasicMaterial color={r.color} transparent opacity={0.32} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Pure Three.js actor per element (plain function component, no React.memo,
 * zero animated JSX props so parent updates never reset transforms/visibility).
 * Features:
 * - Vertical rise / extrude build for structural walls, columns, slabs & stairs
 * - Steel rebar cage reveal inside rising concrete columns (video 2.1s)
 * - Steel roof truss wireframe reveal before solid roof locks in (video 6.4s)
 */
function AiBuildTaskActor({ task, clockRef, placedRef }) {
  const targetRef = useRef(null);
  const proxyRef = useRef(null);
  const rebarRef = useRef(null);
  const trussRef = useRef(null);
  const cursorRef = useRef(null);
  const ringRef = useRef(null);
  const beamRef = useRef(null);
  const labelWrapRef = useRef(null);
  const placedAtRef = useRef(-1);

  const [w, h, d] = task.dimensions;
  const isColumn = task.type === 'column';
  const isRoof = task.type === 'roof' || task.type === 'sengRoof';
  const isVerticalGrow = ['wall', 'glassWall', 'column', 'stair', 'floor', 'foundation'].includes(task.type);
  const snapRadius = Math.max(0.45, Math.min(2.6, Math.max(w, d) * 0.48));

  const { beamGeom, edgesGeom, trussGeom } = useMemo(() => {
    const bg = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(task.spawnPos[0], task.spawnPos[1], task.spawnPos[2]),
      new THREE.Vector3(task.targetPos[0], task.targetPos[1], task.targetPos[2]),
    ]);
    const boxG = new THREE.BoxGeometry(w, h, d);
    const eg = new THREE.EdgesGeometry(boxG);
    boxG.dispose();

    let tg = null;
    if (isRoof) {
      const hw = w / 2;
      const hd = d / 2;
      const ryTop = h / 2;
      const ryBot = -h / 2;
      const ridgeHalf = Math.max(0.3, hw - hd * 0.65);
      const pts = [];
      const rL = new THREE.Vector3(-ridgeHalf, ryTop, 0);
      const rR = new THREE.Vector3(ridgeHalf, ryTop, 0);
      const cNW = new THREE.Vector3(-hw, ryBot, -hd);
      const cNE = new THREE.Vector3(hw, ryBot, -hd);
      const cSE = new THREE.Vector3(hw, ryBot, hd);
      const cSW = new THREE.Vector3(-hw, ryBot, hd);
      // Perimeter + ridge + hips
      pts.push(cNW, cNE, cNE, cSE, cSE, cSW, cSW, cNW);
      pts.push(rL, rR, rL, cNW, rL, cSW, rR, cNE, rR, cSE);
      // Rafter trusses across roof span
      const trussCount = Math.max(4, Math.min(9, Math.round(w / 1.2)));
      for (let i = 1; i < trussCount; i++) {
        const x = -hw + (w * i) / trussCount;
        const rx = Math.max(-ridgeHalf, Math.min(ridgeHalf, x));
        const peak = new THREE.Vector3(rx, ryTop * (1 - Math.abs(x - rx) / Math.max(0.5, hw - ridgeHalf + 0.1)), 0);
        const fBot = new THREE.Vector3(x, ryBot, hd);
        const bBot = new THREE.Vector3(x, ryBot, -hd);
        pts.push(bBot, peak, peak, fBot, bBot, fBot);
      }
      tg = new THREE.BufferGeometry().setFromPoints(pts);
    }
    return { beamGeom: bg, edgesGeom: eg, trussGeom: tg };
  }, [task.spawnPos, task.targetPos, w, h, d, isRoof]);

  useEffect(() => {
    return () => {
      beamGeom.dispose();
      edgesGeom.dispose();
      if (trussGeom) trussGeom.dispose();
    };
  }, [beamGeom, edgesGeom, trussGeom]);

  useEffect(() => {
    if (targetRef.current) targetRef.current.visible = false;
    if (proxyRef.current) proxyRef.current.visible = false;
    if (rebarRef.current) rebarRef.current.visible = false;
    if (trussRef.current) trussRef.current.visible = false;
    if (cursorRef.current) cursorRef.current.visible = false;
    if (ringRef.current) ringRef.current.visible = false;
    if (beamRef.current) beamRef.current.visible = false;
    if (labelWrapRef.current) labelWrapRef.current.style.opacity = '0';
  }, [task.id]);

  useFrame(() => {
    const now = clockRef.current;
    const isPlaced = placedRef.current.has(task.id);

    if (isPlaced) {
      if (placedAtRef.current < 0) placedAtRef.current = now;
      if (targetRef.current) targetRef.current.visible = false;
      if (proxyRef.current) proxyRef.current.visible = false;
      if (rebarRef.current) rebarRef.current.visible = false;
      if (trussRef.current) trussRef.current.visible = false;
      if (cursorRef.current) cursorRef.current.visible = false;
      if (beamRef.current) beamRef.current.visible = false;
      if (labelWrapRef.current) labelWrapRef.current.style.opacity = '0';

      if (ringRef.current) {
        const flashAge = (now - placedAtRef.current) / 520;
        if (flashAge >= 0 && flashAge <= 1) {
          ringRef.current.visible = true;
          const sc = 0.75 + flashAge * 1.35;
          ringRef.current.scale.set(sc, sc, sc);
          if (ringRef.current.material) {
            ringRef.current.material.opacity = (1 - flashAge) * 0.92;
          }
        } else {
          ringRef.current.visible = false;
        }
      }
      return;
    }

    if (now >= task.startDelayMs && now < task.endMs) {
      const rawT = (now - task.startDelayMs) / Math.max(1, task.durationMs);
      const eased = easeOutCubic(rawT);

      const px = isVerticalGrow
        ? task.targetPos[0]
        : task.spawnPos[0] + (task.targetPos[0] - task.spawnPos[0]) * eased;
      const pz = isVerticalGrow
        ? task.targetPos[2]
        : task.spawnPos[2] + (task.targetPos[2] - task.spawnPos[2]) * eased;
      const baseY = task.targetPos[1] - h / 2;
      const scaleY = isVerticalGrow ? Math.max(0.05, eased) : 1;
      const py = isVerticalGrow
        ? baseY + (h * scaleY) / 2
        : task.spawnPos[1] + (task.targetPos[1] - task.spawnPos[1]) * eased;

      if (targetRef.current) targetRef.current.visible = true;
      if (beamRef.current) beamRef.current.visible = !isVerticalGrow;

      if (proxyRef.current) {
        proxyRef.current.visible = !isRoof || eased > 0.45;
        proxyRef.current.position.set(px, py, pz);
        proxyRef.current.scale.set(1, scaleY, 1);
        const tilt = isVerticalGrow ? 0 : (1 - eased) * 0.14;
        proxyRef.current.rotation.set(task.targetRot[0] + tilt, task.targetRot[1], task.targetRot[2]);
      }

      if (rebarRef.current) {
        rebarRef.current.visible = isColumn;
        const rScale = Math.min(1, eased * 1.15);
        rebarRef.current.position.set(task.targetPos[0], baseY + (h * rScale) / 2, task.targetPos[2]);
        rebarRef.current.scale.set(1, Math.max(0.1, rScale), 1);
      }

      if (trussRef.current) {
        trussRef.current.visible = isRoof;
        const tDrop = (1 - Math.min(1, eased * 1.5)) * 1.6;
        trussRef.current.position.set(task.targetPos[0], task.targetPos[1] + tDrop, task.targetPos[2]);
      }

      if (cursorRef.current) {
        cursorRef.current.visible = true;
        const topEdgeY = isVerticalGrow ? baseY + h * scaleY : py + h / 2;
        const hoverY = 0.72 + Math.sin(now * 0.015) * 0.08;
        cursorRef.current.position.set(px, topEdgeY + hoverY, pz);
        cursorRef.current.rotation.y = now * 0.004;
      }

      if (labelWrapRef.current) {
        labelWrapRef.current.style.opacity = '1';
      }
    } else {
      const showHint = now >= task.startDelayMs - 320 && now < task.startDelayMs;
      if (targetRef.current) targetRef.current.visible = showHint;
      if (proxyRef.current) proxyRef.current.visible = false;
      if (rebarRef.current) rebarRef.current.visible = false;
      if (trussRef.current) trussRef.current.visible = false;
      if (cursorRef.current) cursorRef.current.visible = false;
      if (beamRef.current) beamRef.current.visible = false;
      if (labelWrapRef.current) labelWrapRef.current.style.opacity = '0';
    }
  });

  return (
    <group>
      {/* Trajectory guide line from spawn to exact landing spot */}
      <lineSegments ref={beamRef} geometry={beamGeom} raycast={() => null}>
        <lineBasicMaterial color={task.cursorColor} transparent opacity={0.75} />
      </lineSegments>

      {/* Exact target wireframe box */}
      <group ref={targetRef} position={task.targetPos} rotation={task.targetRot}>
        <mesh raycast={() => null}>
          <boxGeometry args={[w, h, d]} />
          <meshBasicMaterial color={task.cursorColor} transparent opacity={0.14} depthWrite={false} />
        </mesh>
        <lineSegments geometry={edgesGeom} raycast={() => null}>
          <lineBasicMaterial color={task.cursorColor} />
        </lineSegments>
      </group>

      {/* Steel rebar cage reveal inside rising concrete columns (video 2.1s) */}
      {isColumn && (
        <group ref={rebarRef} rotation={task.targetRot}>
          {[
            [-w * 0.28, -d * 0.28],
            [w * 0.28, -d * 0.28],
            [w * 0.28, d * 0.28],
            [-w * 0.28, d * 0.28],
          ].map(([rx, rz], idx) => (
            <mesh key={`rb-${idx}`} position={[rx, 0, rz]} raycast={() => null}>
              <cylinderGeometry args={[0.016, 0.016, h * 1.08, 6]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.3} />
            </mesh>
          ))}
          {[-0.35, 0, 0.35].map((sy, idx) => (
            <mesh key={`st-${idx}`} position={[0, h * sy, 0]} raycast={() => null}>
              <boxGeometry args={[w * 0.65, 0.025, d * 0.65]} />
              <meshBasicMaterial color="#fbbf24" wireframe />
            </mesh>
          ))}
        </group>
      )}

      {/* Steel roof truss wireframe reveal before solid tile roof (video 6.4s) */}
      {isRoof && trussGeom && (
        <lineSegments ref={trussRef} geometry={trussGeom} rotation={task.targetRot} raycast={() => null}>
          <lineBasicMaterial color="#f8fafc" transparent opacity={0.95} />
        </lineSegments>
      )}

      {/* Rising / flying element proxy guided by its AI Swarm cursor */}
      <group ref={proxyRef}>
        <mesh raycast={() => null}>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={task.proxyColor}
            emissive={task.cursorColor}
            emissiveIntensity={isColumn ? 0.25 : 0.35}
            transparent
            opacity={isColumn ? 0.52 : 0.86}
            roughness={0.38}
            depthWrite={false}
          />
        </mesh>
        <lineSegments geometry={edgesGeom} raycast={() => null}>
          <lineBasicMaterial color="#ffffff" />
        </lineSegments>
      </group>

      {/* Bright 3D AI Swarm Cursor Pointer */}
      <group ref={cursorRef}>
        <mesh rotation={[Math.PI, 0, 0]} raycast={() => null}>
          <coneGeometry args={[0.28, 0.68, 4]} />
          <meshStandardMaterial
            color={task.cursorColor}
            emissive={task.cursorColor}
            emissiveIntensity={1.25}
            roughness={0.15}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.34, 0]} raycast={() => null}>
          <ringGeometry args={[0.3, 0.44, 24]} />
          <meshBasicMaterial color={task.cursorColor} side={THREE.DoubleSide} transparent opacity={0.92} />
        </mesh>
        <Html zIndexRange={[30, 0]} position={[0, 0.56, 0]} center style={{ pointerEvents: 'none' }}>
          <div
            ref={labelWrapRef}
            className="px-2 py-0.5 rounded-md font-mono text-[10px] font-black text-slate-950 whitespace-nowrap shadow-xl border border-white/80"
            style={{ backgroundColor: task.cursorColor, opacity: 0 }}
          >
            {task.cursorLabel}
          </div>
        </Html>
      </group>

      {/* Emerald snap pulse ring when locked exactly in place */}
      <mesh
        ref={ringRef}
        position={[task.targetPos[0], task.targetPos[1] - h / 2 + 0.05, task.targetPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[snapRadius * 0.68, snapRadius, 32]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * 3D AI Swarm Multi-Cursor Live Construction Animator (standard function export!)
 */
export function AiBuildAnimator3D() {
  const active = useAiBuildStore((s) => s.active);
  const buildId = useAiBuildStore((s) => s.buildId);
  const tasks = useAiBuildStore((s) => s.tasks);
  const speedMultiplier = useAiBuildStore((s) => s.speedMultiplier);
  const syncHud = useAiBuildStore((s) => s.syncHud);
  const markPlaced = useAiBuildStore((s) => s.markPlaced);

  const clockRef = useRef(0);
  const placedRef = useRef(new Set());
  const lastHudSyncRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    clockRef.current = 0;
    placedRef.current = new Set();
    lastHudSyncRef.current = 0;
    finishedRef.current = false;
  }, [buildId]);

  const phaseOrderIndex = useMemo(() => {
    const uniq = Array.from(new Set(tasks.map((t) => t.phaseOrder))).sort((a, b) => a - b);
    const map = new Map();
    uniq.forEach((order, i) => map.set(order, i + 1));
    return map;
  }, [tasks]);

  useFrame((_, delta) => {
    if (!active || tasks.length === 0 || finishedRef.current) return;

    const dtMs = Math.min(60, delta * 1000) * (speedMultiplier === 2 ? 2 : 1);
    clockRef.current += dtMs;
    const now = clockRef.current;

    const newlyPlaced = [];
    let currentPhaseOrder = -1;
    let currentPhaseName = '';
    const cursorNamesSet = new Map();

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      if (placedRef.current.has(task.id)) continue;

      if (now >= task.endMs) {
        placedRef.current.add(task.id);
        newlyPlaced.push(task.id);
      } else if (now >= task.startDelayMs && now < task.endMs) {
        if (task.phaseOrder > currentPhaseOrder) {
          currentPhaseOrder = task.phaseOrder;
          currentPhaseName = task.phaseName;
        }
        cursorNamesSet.set(task.cursorLabel, task.cursorColor);
      }
    }

    const activeCursors = Array.from(cursorNamesSet.entries()).map(([label, color]) => ({ label, color }));
    const meta = {
      elapsedMs: now,
      ...(currentPhaseName
        ? { phaseName: currentPhaseName, phaseIndex: phaseOrderIndex.get(currentPhaseOrder) || 1 }
        : {}),
      activeCursors,
    };

    if (newlyPlaced.length > 0) {
      markPlaced(newlyPlaced, meta);
      if (placedRef.current.size >= tasks.length) {
        finishedRef.current = true;
        useBimStore.getState().setStatusMessage(
          `AI Swarm selesai membangun ${tasks.length} elemen ke posisi presisi!`
        );
      }
    } else if (now - lastHudSyncRef.current >= 120) {
      lastHudSyncRef.current = now;
      syncHud(meta);
    }
  });

  if (!active || tasks.length === 0) return null;

  return (
    <group key={`aib-run-${buildId}`} name="ai-build-multi-cursor-rig" userData={{ noGtao: true }}>
      <BlueprintFloorplanGlow tasks={tasks} />
      {tasks.map((task) => (
        <AiBuildTaskActor
          key={`${buildId}-${task.id}`}
          task={task}
          clockRef={clockRef}
          placedRef={placedRef}
        />
      ))}
    </group>
  );
}

/**
 * Synced 2D AI Swarm Cursors rendered inside FloorPlan2D SVG while building.
 */
export function AiBuildCursors2D({ scale = 42 }) {
  const active = useAiBuildStore((s) => s.active);
  const tasks = useAiBuildStore((s) => s.tasks);
  const elapsedMs = useAiBuildStore((s) => s.elapsedMs);
  const placedIds = useAiBuildStore((s) => s.placedIds);

  if (!active || tasks.length === 0) return null;

  return (
    <g pointerEvents="none">
      {tasks.map((task) => {
        if (placedIds[task.id]) return null;
        const inFlight = elapsedMs >= task.startDelayMs && elapsedMs < task.endMs;
        const showHint = elapsedMs >= task.startDelayMs - 320 && elapsedMs < task.startDelayMs;
        if (!inFlight && !showHint) return null;

        const [w, , d] = task.dimensions;
        const rotDeg = -((task.targetRot[1] || 0) * 180) / Math.PI;
        const tx = task.targetPos[0] * scale;
        const tz = task.targetPos[2] * scale;

        const rawT = inFlight ? (elapsedMs - task.startDelayMs) / Math.max(1, task.durationMs) : 0;
        const eased = easeOutCubic(rawT);
        const px = (task.spawnPos[0] + (task.targetPos[0] - task.spawnPos[0]) * eased) * scale;
        const pz = (task.spawnPos[2] + (task.targetPos[2] - task.spawnPos[2]) * eased) * scale;

        return (
          <g key={'aib2d-' + task.id}>
            {/* Target exact footprint */}
            <g transform={`translate(${tx}, ${tz}) rotate(${rotDeg})`}>
              <rect
                x={-(w * scale) / 2}
                y={-(d * scale) / 2}
                width={Math.max(4, w * scale)}
                height={Math.max(4, d * scale)}
                fill={task.cursorColor}
                fillOpacity="0.16"
                stroke={task.cursorColor}
                strokeWidth="1.6"
                strokeDasharray="5 3"
              />
            </g>

            {inFlight && (
              <>
                <line
                  x1={px}
                  y1={pz}
                  x2={tx}
                  y2={tz}
                  stroke={task.cursorColor}
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                  opacity="0.85"
                />
                <g transform={`translate(${px}, ${pz})`}>
                  <circle r="9" fill={task.cursorColor} fillOpacity="0.28" stroke={task.cursorColor} strokeWidth="1.6" />
                  <circle r="3.5" fill={task.cursorColor} stroke="#ffffff" strokeWidth="1" />
                  <rect
                    x="8"
                    y="-16"
                    width={Math.max(44, task.cursorLabel.length * 6.2 + 8)}
                    height="14"
                    rx="4"
                    fill={task.cursorColor}
                    stroke="#ffffff"
                    strokeWidth="0.8"
                  />
                  <text x="12" y="-6" fontSize="8.5" fontFamily="monospace" fontWeight="bold" fill="#020617">
                    {task.cursorLabel}
                  </text>
                </g>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * Floating HUD overlay inside Viewport3D showing live AI Swarm construction progress
 * + Replay button right after a build finishes!
 */
export function AiBuildHudOverlay() {
  const active = useAiBuildStore((s) => s.active);
  const hudDismissed = useAiBuildStore((s) => Boolean(s.hudDismissed));
  const dismissHud = useAiBuildStore((s) => s.dismissHud);
  const projectName = useAiBuildStore((s) => s.projectName);
  const phaseName = useAiBuildStore((s) => s.phaseName);
  const phaseIndex = useAiBuildStore((s) => s.phaseIndex);
  const phaseTotal = useAiBuildStore((s) => s.phaseTotal);
  const placedCount = useAiBuildStore((s) => s.placedCount);
  const totalCount = useAiBuildStore((s) => s.totalCount);
  const elapsedMs = useAiBuildStore((s) => s.elapsedMs);
  const totalDurationMs = useAiBuildStore((s) => s.totalDurationMs);
  const activeCursors = useAiBuildStore((s) => s.activeCursors);
  const speedMultiplier = useAiBuildStore((s) => s.speedMultiplier);
  const setSpeedMultiplier = useAiBuildStore((s) => s.setSpeedMultiplier);
  const finishImmediately = useAiBuildStore((s) => s.finishImmediately);
  const hasLastBuild = useAiBuildStore((s) => Boolean(s.lastBuildPayload));
  const replayLastBuild = useAiBuildStore((s) => s.replayLastBuild);
  const sectionCut = useBimStore((s) => s.sectionCut);
  const updateSectionCut = useBimStore((s) => s.updateSectionCut);

  const hudRef = useRef(null);
  const dragRef = useRef(null);
  const [pos, setPos] = useState(() => readSavedHudPos());
  const [sawActiveThisSession, setSawActiveThisSession] = useState(false);

  useEffect(() => {
    if (active) setSawActiveThisSession(true);
  }, [active]);

  const onDragStart = (e) => {
    const el = hudRef.current;
    const parent = el?.offsetParent;
    if (!el || !parent) return;
    e.preventDefault();
    const elRect = el.getBoundingClientRect();
    const pRect = parent.getBoundingClientRect();
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: elRect.left - pRect.left,
      origY: elRect.top - pRect.top,
      maxX: Math.max(8, pRect.width - elRect.width - 8),
      maxY: Math.max(8, pRect.height - elRect.height - 8),
    };
    const onMove = (ev) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      const next = {
        x: Math.max(8, Math.min(dragRef.current.maxX, dragRef.current.origX + dx)),
        y: Math.max(8, Math.min(dragRef.current.maxY, dragRef.current.origY + dy)),
      };
      setPos(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (dragRef.current) {
        setPos((cur) => {
          if (cur) saveHudPos(cur);
          return cur;
        });
      }
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const resetPos = () => {
    setPos(null);
    saveHudPos(null);
  };

  const toggleExplode = () => {
    const on = !(sectionCut?.enabled && sectionCut?.exploded);
    updateSectionCut({ enabled: on, exploded: on, explodeFactor: 0.65 });
  };

  const posStyle = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, bottom: 'auto', transform: 'none' }
    : undefined;

  if (!active) {
    if (!sawActiveThisSession || !hasLastBuild || hudDismissed) return null;
    const isExploded = Boolean(sectionCut?.enabled && sectionCut?.exploded);
    return (
      <div
        ref={hudRef}
        style={posStyle}
        className={`absolute z-30 flex items-center gap-1.5 rounded-full bg-slate-950/95 border border-emerald-500/50 shadow-2xl px-2.5 py-1.5 text-[11px] select-none ${
          pos ? '' : 'bottom-[86px] left-1/2 -translate-x-1/2'
        }`}
      >
        <button
          type="button"
          onPointerDown={onDragStart}
          onDoubleClick={resetPos}
          title="Drag untuk memindahkan posisi • Klik 2× untuk reset"
          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-cyan-300 p-0.5 rounded shrink-0"
        >
          <GripVertical size={13} />
        </button>
        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
        <span className="text-slate-200 font-semibold whitespace-nowrap">
          AI Swarm selesai ({totalCount} elemen)
        </span>
        <button
          type="button"
          onClick={replayLastBuild}
          className="px-2 py-0.5 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1 whitespace-nowrap"
        >
          <RotateCcw size={10} /> Replay Swarm
        </button>
        <button
          type="button"
          onClick={toggleExplode}
          className={`px-2 py-0.5 rounded-full font-bold flex items-center gap-1 whitespace-nowrap ${
            isExploded ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/40'
          }`}
        >
          <Layers size={10} /> {isExploded ? 'Satukan' : 'Angkat Atap / Explode'}
        </button>
        <button
          type="button"
          onClick={() => {
            const st = useBimStore.getState();
            const isClay = st.visualStyle === 'clay' || st.visualStyle === 'hiddenLine';
            st.setVisualStyle?.(isClay ? 'realistic' : 'hiddenLine');
            st.setStatusMessage(isClay ? 'Material penuh ditampilkan.' : 'Mode Maket Putih aktif.');
          }}
          className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-white text-slate-950 font-bold whitespace-nowrap"
          title="Beralih antara Maket Putih (Clean Blueprint Model) dan Material Penuh"
        >
          Maket Putih
        </button>
        <button
          type="button"
          onClick={dismissHud}
          title="Tutup banner AI Swarm (rekaman tetap tersimpan di menu AI Architect)"
          className="ml-0.5 p-1 rounded-full bg-slate-800/90 hover:bg-rose-600 text-slate-300 hover:text-white transition shrink-0"
        >
          <X size={11} />
        </button>
      </div>
    );
  }

  const pct =
    totalDurationMs > 0
      ? Math.min(100, Math.round((elapsedMs / totalDurationMs) * 100))
      : totalCount > 0
      ? Math.min(100, Math.round((placedCount / totalCount) * 100))
      : 0;

  return (
    <div
      ref={hudRef}
      style={posStyle}
      className={`absolute z-30 w-[min(92%,560px)] rounded-2xl bg-slate-950/95 border border-cyan-400/60 shadow-2xl px-3.5 py-2.5 text-xs space-y-2 select-none ${
        pos ? '' : 'bottom-[86px] left-1/2 -translate-x-1/2'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={onDragStart}
            onDoubleClick={resetPos}
            title="Drag untuk memindahkan posisi • Klik 2× untuk reset"
            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-cyan-300 p-0.5 rounded shrink-0"
          >
            <GripVertical size={14} />
          </button>
          <Sparkles size={14} className="text-cyan-300 animate-pulse shrink-0" />
          <div className="min-w-0">
            <div className="font-black text-white truncate">
              AI Swarm Membangun: {projectName}
            </div>
            <div className="text-[10px] text-cyan-200">
              Fase {phaseIndex}/{phaseTotal}: <b>{phaseName}</b>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] font-bold text-emerald-300">
            {placedCount}/{totalCount}
          </span>
          <button
            type="button"
            onClick={() => setSpeedMultiplier(speedMultiplier === 2 ? 1 : 2)}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold text-cyan-200"
            title="Ubah kecepatan animasi build"
          >
            {speedMultiplier}×
          </button>
          <button
            type="button"
            onClick={finishImmediately}
            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center gap-1"
            title="Selesaikan semua elemen seketika"
          >
            <FastForward size={11} /> Lewati
          </button>
        </div>
      </div>

      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      {activeCursors.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {activeCursors.slice(0, 6).map((c) => (
            <span
              key={c.label}
              className="px-1.5 py-0.5 rounded-full font-mono text-[9px] font-black text-slate-950 flex items-center gap-1"
              style={{ backgroundColor: c.color }}
            >
              <CheckCircle2 size={9} /> {c.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
