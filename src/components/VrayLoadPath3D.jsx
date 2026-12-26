import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useBimStore } from '../store/useBimStore';

/**
 * Animated 3D Gravity Load Path particles (Slab -> Beam -> Column -> Foundation -> Soil)
 * visible ONLY when Cinema V-Ray + Struktur + Aliran Beban mode is active.
 */
export default function VrayLoadPath3D({ elements = [] }) {
  const active = useBimStore(
    (s) =>
      (s.renderQualityMode === 'cinema_vray' || Boolean(s.realisticRenderEnabled)) &&
      s.cinemaConfig?.workspaceMode === 'structure' &&
      s.cinemaConfig?.structureView === 'load_path'
  );
  const ptsRef = useRef(null);

  const flowData = useMemo(() => {
    if (!active) return null;
    const cols = [];
    const beams = [];
    const fnds = [];
    let minY = 0;

    for (const el of elements) {
      if (!el?.position || !el?.dimensions) continue;
      if (el.type === 'column') cols.push(el);
      else if (el.type === 'beam') beams.push(el);
      else if (el.type === 'foundation') {
        fnds.push(el);
        minY = Math.min(minY, el.position[1] - (el.dimensions[1] || 0.4) * 0.5);
      }
    }

    const segments = [];
    // Columns carry vertical gravity load downward
    for (const c of cols) {
      const [cx, cy, cz] = c.position;
      const ch = Number(c.dimensions[1]) || 3;
      segments.push({
        ax: cx, ay: cy + ch * 0.5, az: cz,
        bx: cx, by: cy - ch * 0.5, bz: cz,
        col: [1.0, 0.58, 0.2], // Orange -> heavier column force
        count: 14,
      });
    }
    // Beams transfer horizontal load toward endpoints
    for (const b of beams) {
      const [bx, by, bz] = b.position;
      const bw = Number(b.dimensions[0]) || 3;
      const bd = Number(b.dimensions[2]) || 0.2;
      const rotY = b.rotation?.[1] || 0;
      const half = Math.max(bw, bd) * 0.48;
      const alongX = bw >= bd;
      const dx = alongX ? Math.cos(rotY) * half : Math.sin(rotY) * half;
      const dz = alongX ? -Math.sin(rotY) * half : Math.cos(rotY) * half;
      segments.push({
        ax: bx, ay: by + 0.05, az: bz,
        bx: bx + dx, by: by + 0.05, bz: bz + dz,
        col: [0.32, 0.72, 1.0], // Blue -> slab/beam flow
        count: 8,
      });
      segments.push({
        ax: bx, ay: by + 0.05, az: bz,
        bx: bx - dx, by: by + 0.05, bz: bz - dz,
        col: [0.32, 0.72, 1.0],
        count: 8,
      });
    }
    // Foundations transfer load down into the soil
    for (const f of fnds) {
      const [fx, fy, fz] = f.position;
      const fh = Number(f.dimensions[1]) || 0.5;
      segments.push({
        ax: fx, ay: fy + fh * 0.5, az: fz,
        bx: fx, by: Math.min(minY - 0.55, fy - fh * 0.9), bz: fz,
        col: [0.95, 0.28, 0.28], // Red -> soil bearing reaction
        count: 10,
      });
    }

    const total = segments.reduce((s, seg) => s + seg.count, 0);
    if (total === 0) return null;

    const positions = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const meta = [];

    let idx = 0;
    for (const seg of segments) {
      for (let i = 0; i < seg.count; i++) {
        const phase = i / seg.count;
        positions[idx * 3] = seg.ax + (seg.bx - seg.ax) * phase;
        positions[idx * 3 + 1] = seg.ay + (seg.by - seg.ay) * phase;
        positions[idx * 3 + 2] = seg.az + (seg.bz - seg.az) * phase;
        colors[idx * 3] = seg.col[0];
        colors[idx * 3 + 1] = seg.col[1];
        colors[idx * 3 + 2] = seg.col[2];
        meta.push({ seg, phase, speed: 0.42 + (idx % 5) * 0.05 });
        idx += 1;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    return { geo, meta };
  }, [active, elements]);

  useEffect(() => {
    return () => {
      if (flowData?.geo) flowData.geo.dispose();
    };
  }, [flowData]);

  useFrame((_, delta) => {
    if (!active || !flowData || !ptsRef.current) return;
    const dt = Math.min(0.05, delta);
    const posAttr = flowData.geo.getAttribute('position');
    const arr = posAttr.array;
    const meta = flowData.meta;
    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      m.phase = (m.phase + dt * m.speed) % 1;
      const t = m.phase;
      arr[i * 3] = m.seg.ax + (m.seg.bx - m.seg.ax) * t;
      arr[i * 3 + 1] = m.seg.ay + (m.seg.by - m.seg.ay) * t;
      arr[i * 3 + 2] = m.seg.az + (m.seg.bz - m.seg.az) * t;
    }
    posAttr.needsUpdate = true;
  });

  if (!active || !flowData) return null;

  return (
    <points ref={ptsRef} geometry={flowData.geo} userData={{ noGtao: true }} raycast={() => null}>
      <pointsMaterial
        size={0.18}
        vertexColors
        transparent
        opacity={0.95}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}
