import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { buildRccAnatomyDescriptors } from '../engine/rccStructurePreview';
import {
  buildConduitNetworkFromLines,
  routeColorWiresAlongConduits,
  summarizeMepAutoConnectRab,
} from '../engine/mepAutoConnect';

const _dummy = new THREE.Object3D();

function applyInstancedTransforms(mesh, items) {
  if (!mesh || !items?.length) return;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    _dummy.position.set(it.position[0], it.position[1], it.position[2]);
    _dummy.rotation.set(it.rotationX || 0, it.rotationY || 0, it.rotationZ || 0);
    _dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Lightweight InstancedMesh overlay for RCC Structural Anatomy:
 *  - Footing pads (Cakar Ayam)
 *  - Column & beam rebar cages + protruding stek dowels
 *  - Stirrup / sengkang rings
 *  - Light-steel roof trusses (kuda-kuda baja ringan)
 * Only renders when mounted (lazy-build: 0 GPU cost when toggled OFF).
 */
export function RccRebarOverlay3D({
  elements = [],
  visible = false,
  includeRoofTrusses = true,
  includeRebarCages = true,
}) {
  const footRef = useRef(null);
  const barRef = useRef(null);
  const stirRef = useRef(null);
  const trussRef = useRef(null);

  const data = useMemo(() => {
    if (!visible) return null;
    return buildRccAnatomyDescriptors(elements, { includeRoofTrusses, includeRebarCages });
  }, [elements, visible, includeRoofTrusses, includeRebarCages]);

  useEffect(() => {
    if (!data) return;
    applyInstancedTransforms(footRef.current, data.footings);
    applyInstancedTransforms(barRef.current, data.rebarBars);
    applyInstancedTransforms(stirRef.current, data.stirrups);
    applyInstancedTransforms(trussRef.current, data.roofTrusses);
  }, [data]);

  if (!visible || !data || data.totalInstances === 0) return null;

  return (
    <group name="rcc-rebar-overlay" userData={{ noGtao: true }}>
      {data.footings.length > 0 && (
        <instancedMesh ref={footRef} args={[null, null, data.footings.length]} raycast={() => null}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} metalness={0.05} transparent opacity={0.85} />
        </instancedMesh>
      )}
      {data.rebarBars.length > 0 && (
        <instancedMesh ref={barRef} args={[null, null, data.rebarBars.length]} raycast={() => null}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#fb7185" roughness={0.35} metalness={0.82} />
        </instancedMesh>
      )}
      {data.stirrups.length > 0 && (
        <instancedMesh ref={stirRef} args={[null, null, data.stirrups.length]} raycast={() => null}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#f97316" roughness={0.42} metalness={0.7} wireframe />
        </instancedMesh>
      )}
      {data.roofTrusses.length > 0 && (
        <instancedMesh ref={trussRef} args={[null, null, data.roofTrusses.length]} raycast={() => null}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.32} metalness={0.84} />
        </instancedMesh>
      )}
    </group>
  );
}

/**
 * Generates an automatic ceiling conduit network connecting MCB/switches/lights
 * with translucent PVC conduit pipes, Tee/Cross/Elbow90 junctions, and L/N/PE
 * multi-color wires routed strictly INSIDE the conduit tubes.
 */
export function buildAutoConduitOverlayData(elements = [], levels = []) {
  const elevMap = new Map((levels || []).map((l) => [l.id, Number(l.elevation) || 0]));
  const elec = (elements || []).filter((e) => e && !e.hidden && e.type === 'electricity' && e.position);
  if (elec.length === 0) return { network: { runs: [], junctions: [] }, wires: [], summary: summarizeMepAutoConnectRab() };

  // Compute ceiling trunk height per level
  const byLevel = new Map();
  for (const el of elec) {
    const lid = el.levelId || levels?.[0]?.id || 'L1';
    if (!byLevel.has(lid)) byLevel.set(lid, []);
    byLevel.get(lid).push(el);
  }

  const lines = [];
  const wireRequests = [];

  for (const [lid, list] of byLevel.entries()) {
    const baseY = elevMap.get(lid) ?? 0;
    const trunkY = baseY + 2.95;
    const avgZ = list.reduce((s, e) => s + (Number(e.position[2]) || 0), 0) / list.length;
    const xs = list.map((e) => Number(e.position[0]) || 0).sort((a, b) => a - b);
    const minX = xs[0];
    const maxX = xs[xs.length - 1];

    // Main horizontal trunk line across ceiling
    if (maxX - minX > 0.2) {
      lines.push({
        id: `trunk_${lid}`,
        start: [minX, trunkY, avgZ],
        end: [maxX, trunkY, avgZ],
      });
    }

    // Drop/branch lines from each electrical node to the main trunk
    for (const el of list) {
      const [px, py, pz] = el.position;
      const onTrunk = [px, trunkY, avgZ];
      const atCeiling = [px, trunkY, pz];
      if (Math.hypot(pz - avgZ) > 0.15) {
        lines.push({ id: `br_z_${el.id}`, start: onTrunk, end: atCeiling });
      }
      if (Math.abs(py - trunkY) > 0.15) {
        lines.push({ id: `br_y_${el.id}`, start: atCeiling, end: [px, py, pz] });
      }
    }

    if (list.length >= 2) {
      const mcb = list.find((e) => /mcb|panel/i.test(`${e.mepItemId || ''} ${e.name || ''}`)) || list[0];
      for (const target of list) {
        if (target.id === mcb.id) continue;
        wireRequests.push({ start: mcb.position, end: target.position });
      }
    }
  }

  const network = buildConduitNetworkFromLines(lines, 2.95);
  const wires = [];
  for (const req of wireRequests) {
    wires.push(...routeColorWiresAlongConduits(network, req.start, req.end, ['L', 'N', 'PE']));
  }
  const summary = summarizeMepAutoConnectRab({
    fittings: network.junctions,
    conduitRuns: network.runs,
    wirePaths: wires,
  });

  return { network, wires, summary };
}

export function ConduitXrayOverlay3D({ elements = [], levels = [], visible = false }) {
  const data = useMemo(() => {
    if (!visible) return null;
    return buildAutoConduitOverlayData(elements, levels);
  }, [elements, levels, visible]);

  if (!visible || !data || data.network.runs.length === 0) return null;

  return (
    <group name="conduit-xray-overlay" userData={{ noGtao: true }}>
      {/* Semi-transparent outer conduit pipes */}
      {data.network.runs.map((run) => {
        const mid = [
          (run.start[0] + run.end[0]) * 0.5,
          (run.start[1] + run.end[1]) * 0.5,
          (run.start[2] + run.end[2]) * 0.5,
        ];
        const a = new THREE.Vector3(...run.start);
        const b = new THREE.Vector3(...run.end);
        const dir = b.clone().sub(a).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        return (
          <mesh key={run.id} position={mid} quaternion={quat} raycast={() => null}>
            <cylinderGeometry args={[0.022, 0.022, run.length, 8]} />
            <meshStandardMaterial color="#f59e0b" transparent opacity={0.34} depthWrite={false} roughness={0.3} />
          </mesh>
        );
      })}

      {/* Junction fittings (Tee / Cross / Elbow90) */}
      {data.network.junctions.map((j) => (
        <mesh key={j.id} position={j.position} raycast={() => null}>
          <sphereGeometry args={[j.type === 'cross' ? 0.048 : j.type === 'tee' ? 0.042 : 0.036, 10, 10]} />
          <meshStandardMaterial
            color={j.type === 'cross' ? '#f97316' : j.type === 'tee' ? '#eab308' : '#38bdf8'}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}

      {/* L (Red), N (Blue), PE (Yellow-Green) wires routed strictly inside conduits */}
      {data.wires.map((w, idx) => (
        <Line key={`${w.id}_${idx}`} points={w.points} color={w.color} lineWidth={1.6} />
      ))}
    </group>
  );
}
