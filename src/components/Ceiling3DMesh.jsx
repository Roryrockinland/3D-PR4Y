import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import { isPointInsideAnyCutout } from '../engine/stairwellEngine';
import { getWarmGlowSpriteTexture } from '../engine/lightGlowTexture';

export default function Ceiling3DMesh({
  element,
  quadPrismGeometry = null,
  stairCutouts = [],
  meshColor,
  edgeColor,
  pbrMaps,
  usePbr,
  finalOpacity,
  depthWrite,
  isWireframe,
  isXray,
  isHiddenLine = false,
  isSelected,
  lightsOn = true,
  clippingPlanes,
}) {
  const glowTex = useMemo(() => getWarmGlowSpriteTexture('#ffda96'), []);
  const [w, h, d] = element.dimensions;
  const style = element.ceilingStyle || 'drop_led';
  const hasDownlights = element.hasDownlights !== false;
  const hasCornice = element.hasCornice !== false;
  const hasCoveLed = element.hasCoveLed !== undefined ? Boolean(element.hasCoveLed) : style === 'drop_led';
  const hasCustomCorners = Array.isArray(element.corners) && element.corners.length === 4;
  const hasStairVoid = stairCutouts.length > 0;

  const downlightCoords = useMemo(() => {
    if (!hasDownlights) return [];
    const nx = Math.max(2, Math.min(5, Math.round(w / 2.6)));
    const nz = Math.max(2, Math.min(5, Math.round(d / 2.6)));
    const pts = [];
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const px = -w * 0.34 + (nx > 1 ? (w * 0.68 * ix) / (nx - 1) : 0);
        const pz = -d * 0.34 + (nz > 1 ? (d * 0.68 * iz) / (nz - 1) : 0);
        if (!isPointInsideAnyCutout(px, pz, stairCutouts, 0.22)) {
          pts.push([px, pz]);
        }
      }
    }
    return pts;
  }, [hasDownlights, w, d, stairCutouts]);

  const trimColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : isHiddenLine ? '#e2e8f0' : '#e2e8f0';
  const darkAcousticColor = isSelected ? '#1e40af' : isXray ? '#0f172a' : isHiddenLine ? '#e2e8f0' : '#1e293b';
  const woodSlatColor = isSelected ? '#60a5fa' : isXray ? '#38bdf8' : isHiddenLine ? '#f1f5f9' : '#92400e';
  const effectiveLightsOn = lightsOn && !isHiddenLine;
  const effEdgeColor = isHiddenLine ? (isSelected ? '#2563eb' : '#0f172a') : edgeColor;
  const dropMarginX = Math.min(0.75, w * 0.16);
  const dropMarginZ = Math.min(0.75, d * 0.16);
  const dropThick = 0.08;
  const bottomY = -h / 2;

  return (
    <group>
      <mesh
        geometry={quadPrismGeometry || undefined}
        castShadow={!isXray}
        receiveShadow={!isXray}
      >
        {!quadPrismGeometry && <boxGeometry args={[w, h, d]} />}
        <meshStandardMaterial
          key={`cmat-${pbrMaps.materialKey}-${usePbr}-${isXray}-${isHiddenLine}-${style}`}
          color={isHiddenLine ? (isSelected ? '#93c5fd' : '#f8fafc') : style === 'wood_slat' && !isSelected && !isXray && !element.customColor && (!element.finishMode || element.finishMode === 'material') ? darkAcousticColor : meshColor}
          map={!isHiddenLine && usePbr && (style !== 'wood_slat' || element.finishMode === 'pbr' || element.finishMode === 'aci' || element.finishMode === 'paint') ? pbrMaps.map : null}
          bumpMap={!isHiddenLine && usePbr ? pbrMaps.bumpMap : null}
          bumpScale={!isHiddenLine && usePbr ? pbrMaps.bumpScale : 0}
          roughnessMap={!isHiddenLine && usePbr ? pbrMaps.roughnessMap : null}
          transparent={finalOpacity < 1}
          opacity={finalOpacity}
          depthWrite={depthWrite}
          roughness={isHiddenLine ? 0.94 : usePbr ? pbrMaps.roughness : 0.62}
          metalness={isHiddenLine ? 0 : usePbr ? pbrMaps.metalness : 0.04}
          wireframe={isWireframe}
          clippingPlanes={clippingPlanes}
          side={THREE.DoubleSide}
        />
        <Edges threshold={15} color={effEdgeColor} />
      </mesh>

      {!hasCustomCorners && !isWireframe && (
        <>
          {hasCornice && (
            <group position={[0, bottomY - 0.025, 0]}>
              <mesh position={[0, 0, d / 2 - 0.05]}>
                <boxGeometry args={[w, 0.05, 0.1]} />
                <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0, 0, -d / 2 + 0.05]}>
                <boxGeometry args={[w, 0.05, 0.1]} />
                <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[-w / 2 + 0.05, 0, 0]}>
                <boxGeometry args={[0.1, 0.05, Math.max(0.2, d - 0.2)]} />
                <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[w / 2 - 0.05, 0, 0]}>
                <boxGeometry args={[0.1, 0.05, Math.max(0.2, d - 0.2)]} />
                <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          )}

          {style === 'drop_led' && !hasStairVoid && w > 1.6 && d > 1.6 && (
            <group position={[0, bottomY - dropThick / 2, 0]}>
              <mesh position={[0, 0, d / 2 - dropMarginZ / 2]}>
                <boxGeometry args={[w, dropThick, dropMarginZ]} />
                <meshStandardMaterial color={meshColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.58} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0, 0, -d / 2 + dropMarginZ / 2]}>
                <boxGeometry args={[w, dropThick, dropMarginZ]} />
                <meshStandardMaterial color={meshColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.58} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[-w / 2 + dropMarginX / 2, 0, 0]}>
                <boxGeometry args={[dropMarginX, dropThick, Math.max(0.2, d - dropMarginZ * 2)]} />
                <meshStandardMaterial color={meshColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.58} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[w / 2 - dropMarginX / 2, 0, 0]}>
                <boxGeometry args={[dropMarginX, dropThick, Math.max(0.2, d - dropMarginZ * 2)]} />
                <meshStandardMaterial color={meshColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.58} clippingPlanes={clippingPlanes} />
              </mesh>

              {hasCoveLed && !isXray && !isHiddenLine && (
                <group position={[0, dropThick * 0.25, 0]}>
                  <mesh position={[0, 0, d / 2 - dropMarginZ - 0.015]}>
                    <boxGeometry args={[Math.max(0.2, w - dropMarginX * 2), 0.02, 0.025]} />
                    <meshStandardMaterial color={effectiveLightsOn ? '#fef3c7' : '#cbd5e1'} emissive={effectiveLightsOn ? '#f59e0b' : '#000000'} emissiveIntensity={effectiveLightsOn ? 1.85 : 0} clippingPlanes={clippingPlanes} />
                  </mesh>
                  <mesh position={[0, 0, -d / 2 + dropMarginZ + 0.015]}>
                    <boxGeometry args={[Math.max(0.2, w - dropMarginX * 2), 0.02, 0.025]} />
                    <meshStandardMaterial color={effectiveLightsOn ? '#fef3c7' : '#cbd5e1'} emissive={effectiveLightsOn ? '#f59e0b' : '#000000'} emissiveIntensity={effectiveLightsOn ? 1.85 : 0} clippingPlanes={clippingPlanes} />
                  </mesh>
                  <mesh position={[-w / 2 + dropMarginX + 0.015, 0, 0]}>
                    <boxGeometry args={[0.025, 0.02, Math.max(0.2, d - dropMarginZ * 2)]} />
                    <meshStandardMaterial color={effectiveLightsOn ? '#fef3c7' : '#cbd5e1'} emissive={effectiveLightsOn ? '#f59e0b' : '#000000'} emissiveIntensity={effectiveLightsOn ? 1.85 : 0} clippingPlanes={clippingPlanes} />
                  </mesh>
                  <mesh position={[w / 2 - dropMarginX - 0.015, 0, 0]}>
                    <boxGeometry args={[0.025, 0.02, Math.max(0.2, d - dropMarginZ * 2)]} />
                    <meshStandardMaterial color={effectiveLightsOn ? '#fef3c7' : '#cbd5e1'} emissive={effectiveLightsOn ? '#f59e0b' : '#000000'} emissiveIntensity={effectiveLightsOn ? 1.85 : 0} clippingPlanes={clippingPlanes} />
                  </mesh>
                </group>
              )}
            </group>
          )}

          {style === 'coffered' && !hasStairVoid && (
            <group position={[0, bottomY - 0.05, 0]}>
              {[-w * 0.2, w * 0.2].map((bx, i) => (
                <mesh key={`cfx-${i}`} position={[bx, 0, 0]}>
                  <boxGeometry args={[0.14, 0.1, d - 0.1]} />
                  <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
                </mesh>
              ))}
              {[-d * 0.2, d * 0.2].map((bz, i) => (
                <mesh key={`cfz-${i}`} position={[0, 0, bz]}>
                  <boxGeometry args={[w - 0.1, 0.1, 0.14]} />
                  <meshStandardMaterial color={trimColor} transparent={finalOpacity < 1} opacity={finalOpacity} roughness={0.5} clippingPlanes={clippingPlanes} />
                </mesh>
              ))}
            </group>
          )}

          {style === 'wood_slat' && !hasStairVoid && (
            <group position={[0, bottomY - 0.035, 0]}>
              {Array.from({ length: Math.max(6, Math.min(26, Math.round(w / 0.28))) }).map((_, idx, arr) => {
                const x = -w / 2 + 0.14 + ((w - 0.28) * idx) / Math.max(1, arr.length - 1);
                return (
                  <mesh key={`wsl-${idx}`} position={[x, 0, 0]}>
                    <boxGeometry args={[0.055, 0.07, d - 0.14]} />
                    <meshStandardMaterial
                      color={woodSlatColor}
                      transparent={finalOpacity < 1}
                      opacity={finalOpacity}
                      roughness={0.52}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                );
              })}
            </group>
          )}

          {hasDownlights && !isXray && !isHiddenLine && (
            <group position={[0, bottomY - (style === 'drop_led' ? 0.015 : 0.012), 0]}>
              {downlightCoords.map(([lx, lz], idx) => (
                <group key={`dl-${idx}`} position={[lx, 0, lz]}>
                  <mesh>
                    <cylinderGeometry args={[0.095, 0.095, 0.018, 16]} />
                    <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} clippingPlanes={clippingPlanes} />
                  </mesh>
                  <mesh position={[0, -0.008, 0]}>
                    <cylinderGeometry args={[0.068, 0.068, 0.012, 16]} />
                    <meshStandardMaterial
                      color={effectiveLightsOn ? '#fffbeb' : '#cbd5e1'}
                      emissive={effectiveLightsOn ? '#fde68a' : '#000000'}
                      emissiveIntensity={effectiveLightsOn ? 2.1 : 0}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  {effectiveLightsOn && glowTex && (
                    <sprite position={[0, -0.055, 0]} scale={[0.72, 0.72, 1]} userData={{ noGtao: true }}>
                      <spriteMaterial
                        map={glowTex}
                        transparent
                        opacity={0.48}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                      />
                    </sprite>
                  )}
                </group>
              ))}
              {effectiveLightsOn && (
                <pointLight
                  position={[0, -0.45, 0]}
                  color="#ffe4b5"
                  intensity={3.6}
                  distance={Math.max(10, Math.max(w, d) * 1.45)}
                  decay={1.6}
                />
              )}
            </group>
          )}
        </>
      )}
    </group>
  );
}
