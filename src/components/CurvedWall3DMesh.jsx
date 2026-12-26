import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { buildCurvedWallParts } from '../engine/curvedWallGeometry';

export default function CurvedWall3DMesh({
  element,
  hostedOpenings = [],
  meshColor,
  edgeColor,
  pbrMaps,
  usePbr,
  finalOpacity,
  depthWrite,
  isWireframe,
  isXray,
  isSelected,
  clippingPlanes,
}) {
  const parts = useMemo(
    () => buildCurvedWallParts(element, hostedOpenings),
    [element, hostedOpenings]
  );

  useEffect(() => {
    return () => {
      if (parts.mainGeom) parts.mainGeom.dispose();
      if (parts.copingGeom) parts.copingGeom.dispose();
      if (parts.baseGeom) parts.baseGeom.dispose();
      if (parts.frameGeom) parts.frameGeom.dispose();
      if (parts.glassGeom) parts.glassGeom.dispose();
      if (parts.dripGrooveGeom) parts.dripGrooveGeom.dispose();
      if (parts.anchorPier) parts.anchorPier.dispose();
    };
  }, [parts]);

  const concreteTrimColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : '#cbd5e1';
  const metalFrameColor = isSelected ? '#3b82f6' : isXray ? '#fbbf24' : '#334155';
  const slatWoodColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : '#a16207';

  return (
    <group>
      {parts.mainGeom && (
        <mesh geometry={parts.mainGeom} castShadow={!isXray} receiveShadow={!isXray}>
          <meshStandardMaterial
            key={`cwmat-${pbrMaps.materialKey}-${usePbr}-${isXray}`}
            color={meshColor}
            map={usePbr ? pbrMaps.map : null}
            bumpMap={usePbr ? pbrMaps.bumpMap : null}
            bumpScale={usePbr ? pbrMaps.bumpScale : 0}
            roughnessMap={usePbr ? pbrMaps.roughnessMap : null}
            transparent={finalOpacity < 1}
            opacity={finalOpacity}
            depthWrite={depthWrite}
            roughness={usePbr ? pbrMaps.roughness : 0.68}
            metalness={usePbr ? pbrMaps.metalness : 0.04}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
          <Edges threshold={18} color={edgeColor} />
        </mesh>
      )}

      {parts.copingGeom && (
        <mesh geometry={parts.copingGeom} castShadow={!isXray} receiveShadow={!isXray}>
          <meshStandardMaterial
            color={concreteTrimColor}
            transparent={finalOpacity < 1}
            opacity={finalOpacity}
            depthWrite={depthWrite}
            roughness={0.55}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
          <Edges threshold={20} color={edgeColor} />
        </mesh>
      )}

      {parts.baseGeom && (
        <mesh geometry={parts.baseGeom} castShadow={!isXray} receiveShadow={!isXray}>
          <meshStandardMaterial
            color={isSelected ? '#3b82f6' : isXray ? '#0ea5e9' : '#94a3b8'}
            transparent={finalOpacity < 1}
            opacity={isXray ? Math.min(0.35, finalOpacity + 0.08) : 1}
            depthWrite={depthWrite}
            roughness={0.78}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
          <Edges threshold={22} color={edgeColor} />
        </mesh>
      )}

      {parts.anchorPier && (
        <mesh geometry={parts.anchorPier} castShadow={!isXray} receiveShadow={!isXray}>
          <meshStandardMaterial
            color={concreteTrimColor}
            transparent={finalOpacity < 1}
            opacity={isXray ? Math.min(0.4, finalOpacity + 0.1) : 1}
            depthWrite={depthWrite}
            roughness={0.65}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
          <Edges threshold={18} color={edgeColor} />
        </mesh>
      )}

      {parts.dripGrooveGeom && !isXray && (
        <mesh geometry={parts.dripGrooveGeom}>
          <meshStandardMaterial color="#334155" roughness={0.6} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
        </mesh>
      )}

      {parts.frameGeom && (
        <mesh geometry={parts.frameGeom} castShadow={!isXray}>
          <meshStandardMaterial
            color={metalFrameColor}
            metalness={0.72}
            roughness={0.3}
            transparent={isXray}
            opacity={isXray ? 0.8 : 1}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {parts.glassGeom && (
        <mesh geometry={parts.glassGeom}>
          <meshStandardMaterial
            color="#38bdf8"
            transparent
            opacity={isXray ? 0.18 : 0.38}
            roughness={0.1}
            metalness={0.25}
            depthWrite={false}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {parts.slats.length > 0 && (
        <group>
          {parts.slats.map((slat, idx) => (
            <mesh
              key={`slat-${idx}`}
              position={slat.pos}
              rotation={[0, slat.rotY, 0]}
              castShadow={!isXray}
              receiveShadow={!isXray}
            >
              <boxGeometry args={slat.size} />
              <meshStandardMaterial
                color={slatWoodColor}
                roughness={0.55}
                metalness={0.05}
                transparent={isXray}
                opacity={isXray ? Math.min(0.28, finalOpacity + 0.05) : 1}
                depthWrite={!isXray}
                wireframe={isWireframe}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
          {parts.brackets.map((bk, idx) => (
            <mesh key={`bk-${idx}`} position={bk.pos} rotation={[0, bk.rotY, 0]}>
              <boxGeometry args={bk.size} />
              <meshStandardMaterial color={metalFrameColor} metalness={0.8} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
