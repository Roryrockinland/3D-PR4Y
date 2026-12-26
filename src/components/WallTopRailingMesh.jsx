import React, { useMemo } from 'react';
import * as THREE from 'three';
import { buildWallTopRailingPrimitives } from '../engine/wallRailingGeometry';

export default function WallTopRailingMesh({
  wall,
  isSelected,
  isXray,
  isWireframe,
  clippingPlanes,
}) {
  const built = useMemo(() => buildWallTopRailingPrimitives(wall), [wall]);
  const { finishSpec } = built.params;

  if (!built.params.enabled) return null;

  const metalColor = isSelected ? '#3b82f6' : isXray ? '#fbbf24' : finishSpec.hex;
  const woodColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : '#a16207';

  return (
    <group>
      {/* Rangka, Tiang & Jeruji Besi */}
      {built.metalBoxes.map((b, idx) => (
        <mesh
          key={`wrm-${idx}`}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          castShadow={!isXray}
          receiveShadow={!isXray}
        >
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={metalColor}
            emissive={isXray ? '#d97706' : '#000000'}
            emissiveIntensity={isXray ? 0.45 : 0}
            metalness={isXray ? 0.8 : finishSpec.metalness}
            roughness={isXray ? 0.25 : finishSpec.roughness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Ujung Tombak Besi Tempa Klasik (Spearheads) */}
      {built.spearCones.map((sp, idx) => (
        <mesh key={`wrsp-${idx}`} position={sp.pos} castShadow={!isXray}>
          <coneGeometry args={[sp.radius, sp.height, 4]} />
          <meshStandardMaterial
            color={metalColor}
            metalness={finishSpec.metalness}
            roughness={finishSpec.roughness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Cincin Ornamen Besi Tempa Klasik */}
      {built.rings.map((rg, idx) => (
        <mesh key={`wrrg-${idx}`} position={rg.pos} rotation={[0, rg.rotY, 0]}>
          <torusGeometry args={[rg.radius, 0.01, 8, 18]} />
          <meshStandardMaterial
            color={metalColor}
            metalness={finishSpec.metalness}
            roughness={finishSpec.roughness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Bilah Kayu WPC / Conwood (Kombinasi Besi + Kayu) */}
      {built.woodBoxes.map((b, idx) => (
        <mesh
          key={`wrw-${idx}`}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          castShadow={!isXray}
          receiveShadow={!isXray}
        >
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={woodColor}
            roughness={0.54}
            metalness={0.05}
            transparent={isXray}
            opacity={isXray ? 0.35 : 1}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {/* Panel Kaca Balkon atau Panel Metal Perforated */}
      {built.glassBoxes.map((b, idx) => (
        <mesh key={`wrg-${idx}`} position={b.pos} rotation={[0, b.rotY, 0]}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={b.isPerforatedMetal ? metalColor : isSelected ? '#60a5fa' : '#bae6fd'}
            transparent
            opacity={isXray ? 0.16 : b.isPerforatedMetal ? 0.68 : 0.34}
            roughness={b.isPerforatedMetal ? 0.42 : 0.08}
            metalness={b.isPerforatedMetal ? 0.72 : 0.24}
            depthWrite={Boolean(b.isPerforatedMetal && !isXray)}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
