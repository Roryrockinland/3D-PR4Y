import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges, Html } from '@react-three/drei';
import {
  computePoolMetrics,
  getPoolMosaicTexture,
  getPoolWaterRippleTexture,
  POOL_LED_COLORS,
} from '../engine/poolGeometry';

/**
 * Merender Elemen Kolam Renang 3D Galian Asli (tertanam ke dalam tanah yang sudah dilubangi):
 * - Dinding & lantai kolam bermotif mozaik / batu hijau Sukabumi / andesit
 * - Bibir dek coping keliling
 * - Permukaan air transparan bergelombang animasi real-time
 * - Tangga masuk Roman di sudut + Tangga Stainless Steel
 * - Lampu LED bawah air (menyala terang saat Sore/Malam)
 */
export default function Pool3DMesh({
  element,
  isSelected,
  isXray,
  isWireframe,
  lightsOn = false,
  clippingPlanes,
}) {
  const waterMatRef = useRef(null);
  const metrics = useMemo(() => computePoolMetrics(element), [element]);
  const { length: l, width: w, depth: h, copingWidth: cw, styleMeta } = metrics;

  const tileTex = useMemo(() => getPoolMosaicTexture(element.poolStyle || 'mozaik_biru'), [element.poolStyle]);
  const waterTex = useMemo(() => {
    const base = getPoolWaterRippleTexture();
    const cloned = base.clone();
    cloned.needsUpdate = true;
    cloned.repeat.set(Math.max(1.5, l / 2.2), Math.max(1.5, w / 2.2));
    return cloned;
  }, [l, w]);

  useEffect(() => {
    return () => {
      if (waterTex) waterTex.dispose();
    };
  }, [waterTex]);

  const animateWater = element.animateWater !== false;
  useFrame((_, delta) => {
    if (!animateWater || isXray || !waterMatRef.current?.map) return;
    waterMatRef.current.map.offset.x = (waterMatRef.current.map.offset.x + delta * 0.045) % 1;
    waterMatRef.current.map.offset.y = (waterMatRef.current.map.offset.y + delta * 0.032) % 1;
  });

  const hh = h / 2; // top rim = +hh, basin floor = -hh
  const wallT = 0.14;
  const copingColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : element.copingColor || styleMeta.copingColor;
  const ledObj = POOL_LED_COLORS.find((c) => c.id === (element.ledColor || 'aqua')) || POOL_LED_COLORS[0];
  const hasLed = element.hasLed !== false;
  const hasLadder = element.hasLadder !== false;
  const hasSteps = element.hasSteps !== false;

  const waterY = hh - 0.14;
  const basinOpacity = isXray ? 0.35 : 1;

  return (
    <group>
      {/* 1. LANTAI DASAR KOLAM (Mozaik / Batu Alam) */}
      <mesh position={[0, -hh + wallT / 2, 0]} receiveShadow={!isXray}>
        <boxGeometry args={[l + wallT * 2, wallT, w + wallT * 2]} />
        <meshStandardMaterial
          color={isSelected ? '#38bdf8' : '#ffffff'}
          map={isXray ? null : tileTex}
          roughness={0.35}
          metalness={0.05}
          transparent={isXray}
          opacity={basinOpacity}
          wireframe={isWireframe}
          clippingPlanes={clippingPlanes}
        />
      </mesh>

      {/* 2. EMPAT DINDING DALAM KOLAM (Utara, Selatan, Barat, Timur) */}
      <mesh position={[0, 0, -w / 2 - wallT / 2]} receiveShadow={!isXray}>
        <boxGeometry args={[l + wallT * 2, h, wallT]} />
        <meshStandardMaterial color={isSelected ? '#38bdf8' : '#ffffff'} map={isXray ? null : tileTex} roughness={0.35} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[0, 0, w / 2 + wallT / 2]} receiveShadow={!isXray}>
        <boxGeometry args={[l + wallT * 2, h, wallT]} />
        <meshStandardMaterial color={isSelected ? '#38bdf8' : '#ffffff'} map={isXray ? null : tileTex} roughness={0.35} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[-l / 2 - wallT / 2, 0, 0]} receiveShadow={!isXray}>
        <boxGeometry args={[wallT, h, w]} />
        <meshStandardMaterial color={isSelected ? '#38bdf8' : '#ffffff'} map={isXray ? null : tileTex} roughness={0.35} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh position={[l / 2 + wallT / 2, 0, 0]} receiveShadow={!isXray}>
        <boxGeometry args={[wallT, h, w]} />
        <meshStandardMaterial color={isSelected ? '#38bdf8' : '#ffffff'} map={isXray ? null : tileTex} roughness={0.35} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* 3. BIBIR DEK / COPING STONE KELILING (Duduk rapi di atas permukaan rumput) */}
      <group position={[0, hh + 0.025, 0]}>
        <mesh position={[0, 0, -w / 2 - cw / 2]} castShadow={!isXray} receiveShadow={!isXray}>
          <boxGeometry args={[l + cw * 2, 0.08, cw]} />
          <meshStandardMaterial color={copingColor} roughness={0.62} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          <Edges threshold={20} color={isSelected ? '#93c5fd' : '#334155'} />
        </mesh>
        <mesh position={[0, 0, w / 2 + cw / 2]} castShadow={!isXray} receiveShadow={!isXray}>
          <boxGeometry args={[l + cw * 2, 0.08, cw]} />
          <meshStandardMaterial color={copingColor} roughness={0.62} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          <Edges threshold={20} color={isSelected ? '#93c5fd' : '#334155'} />
        </mesh>
        <mesh position={[-l / 2 - cw / 2, 0, 0]} castShadow={!isXray} receiveShadow={!isXray}>
          <boxGeometry args={[cw, 0.08, w]} />
          <meshStandardMaterial color={copingColor} roughness={0.62} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          <Edges threshold={20} color={isSelected ? '#93c5fd' : '#334155'} />
        </mesh>
        <mesh position={[l / 2 + cw / 2, 0, 0]} castShadow={!isXray} receiveShadow={!isXray}>
          <boxGeometry args={[cw, 0.08, w]} />
          <meshStandardMaterial color={copingColor} roughness={0.62} transparent={isXray} opacity={basinOpacity} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          <Edges threshold={20} color={isSelected ? '#93c5fd' : '#334155'} />
        </mesh>
      </group>

      {/* 4. TANGGA MASUK ROMAN DI SUDUT KOLAM */}
      {hasSteps && l >= 2.4 && w >= 1.8 && (
        <group>
          {[0, 1, 2].map((idx) => {
            const stepW = Math.min(1.35, w * 0.42);
            const stepL = 0.34 * (3 - idx);
            const stepH = Math.max(0.18, (h - 0.35) / 3);
            const yPos = -hh + wallT + stepH * (idx + 0.5);
            return (
              <mesh
                key={`pstep-${idx}`}
                position={[-l / 2 + stepL / 2, yPos, -w / 2 + stepW / 2]}
                receiveShadow={!isXray}
              >
                <boxGeometry args={[stepL, stepH, stepW]} />
                <meshStandardMaterial color="#ffffff" map={isXray ? null : tileTex} roughness={0.38} transparent={isXray} opacity={basinOpacity} clippingPlanes={clippingPlanes} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* 5. TANGGA STAINLESS STEEL KOLAM */}
      {hasLadder && (
        <group position={[l / 2 - 0.12, hh, w * 0.25]}>
          {[-0.24, 0.24].map((rz, idx) => (
            <group key={`lad-${idx}`} position={[0, 0, rz]}>
              <mesh position={[0, -h * 0.36 + 0.2, 0]}>
                <cylinderGeometry args={[0.022, 0.022, h * 0.72 + 0.45, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0.24, 0.22, 0]}>
                <cylinderGeometry args={[0.022, 0.022, 0.42, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0.12, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.022, 0.022, 0.26, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          ))}
          {[0.32, 0.62, 0.92].map((drop, i) =>
            drop < h - 0.15 ? (
              <mesh key={`rung-${i}`} position={[-0.02, -drop, 0]}>
                <boxGeometry args={[0.07, 0.025, 0.48]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} clippingPlanes={clippingPlanes} />
              </mesh>
            ) : null
          )}
        </group>
      )}

      {/* 6. LAMPU LED BAWAH AIR (Menyala terang terutama di Sore & Malam!) */}
      {hasLed && (
        <group>
          {[-l * 0.28, l * 0.28].map((lx, i) => (
            <mesh key={`pled-${i}`} position={[lx, hh - Math.min(0.65, h * 0.45), -w / 2 + 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.03, 14]} />
              <meshStandardMaterial
                color={ledObj.hex}
                emissive={ledObj.hex}
                emissiveIntensity={lightsOn ? 2.4 : 0.9}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
          {lightsOn && !isXray && (
            <pointLight
              position={[0, 0.15, 0]}
              color={ledObj.hex}
              intensity={4.5}
              distance={Math.max(8, Math.max(l, w) * 1.9)}
              decay={2}
            />
          )}
        </group>
      )}

      {/* 7. PERMUKAAN AIR KOLAM TRANSPARAN BERGELOMBANG (Tembus pandang memperlihatkan dasar mozaik!) */}
      {!isXray && (
        <mesh position={[0, waterY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[l - 0.02, w - 0.02]} />
          <meshStandardMaterial
            ref={waterMatRef}
            color={styleMeta.waterTint}
            map={waterTex}
            emissive={hasLed && lightsOn ? ledObj.hex : '#0284c7'}
            emissiveIntensity={hasLed && lightsOn ? 0.32 : 0.05}
            transparent
            opacity={0.58}
            roughness={0.08}
            metalness={0.25}
            depthWrite={false}
            side={THREE.DoubleSide}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}

      {/* Label Ringkas saat dipilih */}
      {isSelected && (
        <Html zIndexRange={[5, 0]} position={[0, hh + 0.55, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-md bg-slate-950/92 border border-cyan-400 text-[10px] font-mono text-cyan-200 whitespace-nowrap shadow-xl">
            <strong>{element.name}</strong> • {l}×{w}m (Dalam {h}m • {metrics.waterLiters.toLocaleString('id-ID')} L)
          </div>
        </Html>
      )}
    </group>
  );
}
