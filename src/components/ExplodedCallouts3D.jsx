import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useBimStore } from '../store/useBimStore';

function CalloutLeaderLine({ start, end, color = '#e2e8f0' }) {
  const geom = useMemo(() => {
    const mid = new THREE.Vector3(end[0] + (end[0] >= start[0] ? -0.45 : 0.45), end[1], end[2]);
    const p0 = new THREE.Vector3(...start);
    const p2 = new THREE.Vector3(...end);
    return new THREE.BufferGeometry().setFromPoints([p0, mid, mid, p2]);
  }, [start, end]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <group userData={{ noGtao: true }}>
      <lineSegments geometry={geom} raycast={() => null}>
        <lineBasicMaterial color={color} transparent opacity={0.85} />
      </lineSegments>
      <mesh position={start} raycast={() => null}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/**
 * Architectural Exploded BIM Leader-Line Callout Labels (plain function component, no React.memo).
 * Appears automatically when Section Cut -> Exploded View is active.
 */
export default function ExplodedCallouts3D() {
  const sectionCut = useBimStore((s) => s.sectionCut);
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);

  const callouts = useMemo(() => {
    if (!sectionCut?.enabled || !sectionCut?.exploded || elements.length === 0) return [];

    const explodeFactor = Math.max(0.1, Number(sectionCut.explodeFactor) || 0.65);
    const elevMap = new Map(levels.map((l, i) => [l.id, { elev: Number(l.elevation) || 0, idx: i }]));

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const el of elements) {
      const x = Number(el.position?.[0]) || 0;
      const z = Number(el.position?.[2]) || 0;
      const hw = (Number(el.dimensions?.[0]) || 1) / 2;
      const hd = (Number(el.dimensions?.[2]) || 1) / 2;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
    }
    if (!Number.isFinite(minX)) return [];

    const outRightX = maxX + 2.6;
    const outLeftX = minX - 2.6;
    const midZ = (minZ + maxZ) / 2;

    const groups = [
      {
        id: 'found',
        label: 'Pondasi & Kolam',
        sub: 'Footplate / Sloof',
        color: '#94a3b8',
        side: 'right',
        items: elements.filter((e) => e.type === 'foundation' || e.type === 'pool'),
        baseBoost: -0.25 * explodeFactor,
      },
      {
        id: 'l1',
        label: 'Lantai Dasar (L1)',
        sub: 'Struktur & Dinding',
        color: '#38bdf8',
        side: 'left',
        items: elements.filter(
          (e) =>
            (e.type === 'wall' || e.type === 'floor' || e.type === 'column') &&
            (elevMap.get(e.levelId)?.idx ?? 0) === 0
        ),
        baseBoost: 0.4 * explodeFactor,
      },
      {
        id: 'mep',
        label: 'Sistem MEP',
        sub: 'Pipa, Duct & Listrik',
        color: '#c084fc',
        side: 'right',
        items: elements.filter((e) => ['pipe', 'duct', 'pvcPipe', 'electricity'].includes(e.type)),
        baseBoost: 1.8 * explodeFactor,
      },
      {
        id: 'glass',
        label: 'Fasad Kaca & Bukaan',
        sub: 'Pintu & Jendela',
        color: '#34d399',
        side: 'left',
        items: elements.filter((e) => ['door', 'window', 'glassWall'].includes(e.type)),
        baseBoost: 2.2 * explodeFactor,
      },
      {
        id: 'l2',
        label: 'Lantai Atas (L2+)',
        sub: 'Pelat & Sekat Atas',
        color: '#fbbf24',
        side: 'right',
        items: elements.filter(
          (e) =>
            (e.type === 'wall' || e.type === 'floor' || e.type === 'stair') &&
            (elevMap.get(e.levelId)?.idx ?? 0) >= 1
        ),
        baseBoost: 3.1 * explodeFactor,
      },
      {
        id: 'roof',
        label: 'Rangka & Atap Utama',
        sub: 'Struktur Penutup Atap',
        color: '#fb923c',
        side: 'right',
        items: elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof'),
        baseBoost: 4.5 * explodeFactor,
      },
    ];

    const list = [];
    for (const g of groups) {
      if (g.items.length === 0) continue;
      const avgY = g.items.reduce((sum, e) => sum + (Number(e.position?.[1]) || 0), 0) / g.items.length;
      const sideEdgeX = g.side === 'right' ? maxX : minX;
      const targetX = g.side === 'right' ? outRightX : outLeftX;
      const start = [sideEdgeX, avgY + g.baseBoost * 0.45, midZ];
      const end = [targetX, avgY + g.baseBoost * 0.8 + 0.35, midZ];
      list.push({ ...g, count: g.items.length, start, end });
    }
    return list;
  }, [sectionCut?.enabled, sectionCut?.exploded, sectionCut?.explodeFactor, elements, levels]);

  if (callouts.length === 0) return null;

  return (
    <group name="exploded-bim-callouts" userData={{ noGtao: true }}>
      {callouts.map((c) => (
        <group key={c.id}>
          <CalloutLeaderLine start={c.start} end={c.end} color={c.color} />
          <Html zIndexRange={[18, 0]} position={c.end} center style={{ pointerEvents: 'none' }}>
            <div
              className="px-2.5 py-1 rounded-lg bg-slate-950/90 border text-white shadow-xl backdrop-blur-sm whitespace-nowrap"
              style={{ borderColor: c.color }}
            >
              <div className="text-[10px] font-black tracking-wide flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: c.color }} />
                {c.label}
                <span className="font-mono text-[9px] text-slate-300">({c.count})</span>
              </div>
              <div className="text-[8.5px] text-slate-300 font-mono">{c.sub}</div>
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}
