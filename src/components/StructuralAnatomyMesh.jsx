import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { buildStructuralAnatomyGeometries } from '../engine/structuralAnatomy';
import { useBimStore } from '../store/useBimStore';

/**
 * Merender Anatomi Struktur Internal (Besi Tulangan, Sengkang, Wiremesh, Kolom Praktis, Ring Balok, & Kuda-Kuda Atap)
 * - Mode X-Ray: kuning/biru kontras untuk inspeksi teknis.
 * - Mode Cinema V-Ray > Pembesian: baja tulangan realistis tembaga-oksida & sengkang baja gelap (tanpa neon!).
 */
export default function StructuralAnatomyMesh({ element, hostedOpenings = [], stairCutouts = [], clippingPlanes }) {
  const [w, h, d] = element.dimensions;
  const isVrayRealRebar = useBimStore(
    (s) =>
      (s.renderQualityMode === 'cinema_vray' || Boolean(s.realisticRenderEnabled)) &&
      !s.xrayConfig?.enabled &&
      (s.visualStyle === 'shaded' || s.visualStyle === 'rawBrick')
  );

  const { primaryGeom, secondaryGeom } = useMemo(
    () => buildStructuralAnatomyGeometries(element, hostedOpenings, stairCutouts),
    [
      element.type,
      w,
      h,
      d,
      element.roofStyle,
      element.ridgeAxis,
      element.ridgeHeightStart,
      element.ridgeHeightEnd,
      element.valleyExtendStart,
      element.valleyExtendEnd,
      element.corners,
      hostedOpenings,
      stairCutouts,
    ]
  );

  useEffect(() => {
    return () => {
      if (primaryGeom) primaryGeom.dispose();
      if (secondaryGeom) secondaryGeom.dispose();
    };
  }, [primaryGeom, secondaryGeom]);

  if (!primaryGeom && !secondaryGeom) return null;

  return (
    <group>
      {primaryGeom && (
        <mesh geometry={primaryGeom} castShadow={isVrayRealRebar}>
          <meshStandardMaterial
            color={isVrayRealRebar ? '#a45f39' : '#fbbf24'}
            emissive={isVrayRealRebar ? '#000000' : '#f59e0b'}
            emissiveIntensity={isVrayRealRebar ? 0 : 0.65}
            metalness={isVrayRealRebar ? 0.62 : 0.75}
            roughness={isVrayRealRebar ? 0.42 : 0.25}
            envMapIntensity={isVrayRealRebar ? 1.25 : 1.0}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {secondaryGeom && (
        <mesh geometry={secondaryGeom}>
          <meshStandardMaterial
            color={isVrayRealRebar ? '#596370' : '#38bdf8'}
            emissive={isVrayRealRebar ? '#000000' : '#0284c7'}
            emissiveIntensity={isVrayRealRebar ? 0 : 0.55}
            metalness={isVrayRealRebar ? 0.72 : 0.65}
            roughness={isVrayRealRebar ? 0.38 : 0.3}
            envMapIntensity={isVrayRealRebar ? 1.2 : 1.0}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}
