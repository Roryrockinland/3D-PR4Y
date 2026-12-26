import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { buildGlassWallParts } from '../engine/glassWallGeometry';

export default function GlassWall3DMesh({
  element,
  hostedOpenings = [],
  edgeColor,
  isWireframe,
  isXray,
  isSelected,
  isClashing,
  clippingPlanes,
}) {
  const parts = useMemo(
    () => buildGlassWallParts(element, hostedOpenings),
    [element, hostedOpenings]
  );

  useEffect(() => {
    return () => {
      parts.curvedFrameGeoms.forEach((g) => g && g.dispose());
      parts.curvedGlassGeoms.forEach((g) => g && g.dispose());
    };
  }, [parts]);

  const { alumSpec, tintSpec } = parts.params;
  const frameColor = isSelected
    ? '#2563eb'
    : isClashing
    ? '#ef4444'
    : isXray
    ? '#fbbf24'
    : alumSpec.hex;

  const glassColor = isSelected
    ? '#60a5fa'
    : isClashing
    ? '#fca5a5'
    : isXray
    ? '#38bdf8'
    : tintSpec.hex;

  const glassOpacity = isXray ? 0.16 : tintSpec.opacity;
  const frameRoughness = isXray ? 0.3 : alumSpec.roughness;
  const frameMetalness = isXray ? 0.75 : alumSpec.metalness;

  return (
    <group>
      {parts.frameBoxes.map((b, idx) => (
        <mesh
          key={`gwf-${idx}`}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          castShadow={!isXray}
          receiveShadow={!isXray}
        >
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={frameColor}
            emissive={isXray ? '#d97706' : '#000000'}
            emissiveIntensity={isXray ? 0.45 : 0}
            metalness={frameMetalness}
            roughness={frameRoughness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
          <Edges threshold={22} color={isSelected ? '#93c5fd' : '#0f172a'} />
        </mesh>
      ))}

      {parts.kickplateBoxes.map((b, idx) => (
        <mesh
          key={`gwk-${idx}`}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          castShadow={!isXray}
          receiveShadow={!isXray}
        >
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={frameColor}
            metalness={frameMetalness * 0.85}
            roughness={Math.min(0.65, frameRoughness + 0.14)}
            transparent={isXray}
            opacity={isXray ? 0.4 : 1}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}

      {parts.curvedFrameGeoms.map((g, idx) => (
        <mesh key={`gwcf-${idx}`} geometry={g} castShadow={!isXray} receiveShadow={!isXray}>
          <meshStandardMaterial
            color={frameColor}
            emissive={isXray ? '#d97706' : '#000000'}
            emissiveIntensity={isXray ? 0.45 : 0}
            metalness={frameMetalness}
            roughness={frameRoughness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {parts.spiderParts.map((sp, idx) => (
        <group key={`gwsp-${idx}`} position={sp.pos} rotation={[0, sp.rotY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.07, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.18, 0.022, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[0.18, 0.022, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}

      {parts.glassBoxes.map((b, idx) => (
        <mesh key={`gwg-${idx}`} position={b.pos} rotation={[0, b.rotY, 0]}>
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={glassColor}
            transparent
            opacity={glassOpacity}
            roughness={tintSpec.roughness}
            metalness={tintSpec.metalness}
            depthWrite={false}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
          {isSelected && <Edges threshold={25} color={edgeColor} />}
        </mesh>
      ))}

      {parts.curvedGlassGeoms.map((g, idx) => (
        <mesh key={`gwcg-${idx}`} geometry={g}>
          <meshStandardMaterial
            color={glassColor}
            transparent
            opacity={glassOpacity}
            roughness={tintSpec.roughness}
            metalness={tintSpec.metalness}
            depthWrite={false}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
