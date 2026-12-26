import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { useBimStore } from '../store/useBimStore';
import { buildEnterpriseWallVisuals } from './wallBuilder';
import { buildEnterpriseOpeningVisuals } from './openingBuilder';
import { loadEnterpriseGlb } from './assetUpgrader';

function EnterpriseFittedGlb({ url, pos, rotY, dims, preset }) {
  const { gl } = useThree();
  const [obj, setObj] = useState(null);

  useEffect(() => {
    let alive = true;
    loadEnterpriseGlb(url, dims, gl, preset).then((loaded) => {
      if (alive && loaded) setObj(loaded);
    });
    return () => {
      alive = false;
    };
  }, [url, dims[0], dims[1], dims[2], gl, preset]);

  if (!obj) return null;
  return (
    <group position={pos} rotation={[0, rotY, 0]} raycast={() => null}>
      <primitive object={obj} />
    </group>
  );
}

/**
 * PR4Y Enterprise Architectural Detail Layer (1:1 non-destructive visual depth):
 * - wallBuilder: Base plinth/skirting, top shadow-gap cornice, vertical corner micro-bevel beads & optional dual-finish skins
 * - openingBuilder: Deep reveal liner, profiled outer casing/frame, window sill drip edge & door threshold
 * - assetUpgrader: Optional auto-upgraded GLB meshes from GitHub (roryrockinland/3D-PR4Y) or /enterprise/models/
 */
export default function EnterpriseWallOverlays({ elements = [], clippingPlanes = [] }) {
  const active = useBimStore(
    (s) =>
      s.renderQualityMode === 'enterprise' &&
      !s.xrayConfig?.enabled &&
      (s.visualStyle === 'shaded' || s.visualStyle === 'rawBrick')
  );
  const preset = useBimStore((s) => s.enterpriseConfig?.preset || 'atelier_day');
  const showTrimDetails = useBimStore((s) => s.enterpriseConfig?.showTrimDetails !== false);
  const dualFinish = useBimStore((s) => Boolean(s.enterpriseConfig?.dualFinish));
  const autoUpgradeGlb = useBimStore((s) => s.enterpriseConfig?.autoUpgradeGlb !== false);
  const glbCatalog = useBimStore((s) => s.enterpriseGlbCatalog);

  const wallData = useMemo(
    () => (active ? buildEnterpriseWallVisuals(elements, { dualFinish, preset }) : null),
    [active, elements, dualFinish, preset]
  );

  const openingData = useMemo(
    () => (active && showTrimDetails ? buildEnterpriseOpeningVisuals(elements, { preset }) : null),
    [active, showTrimDetails, elements, preset]
  );

  if (!active || !wallData) return null;

  const { walls, palette: wp } = wallData;
  const firstDoorGlb = autoUpgradeGlb && glbCatalog?.door?.[0]?.downloadUrl ? glbCatalog.door[0].downloadUrl : null;
  const firstWindowGlb = autoUpgradeGlb && glbCatalog?.window?.[0]?.downloadUrl ? glbCatalog.window[0].downloadUrl : null;

  return (
    <group name="pr4y-enterprise-architectural-trims" raycast={() => null}>
      {/* Smart Wall Trims, Micro-Bevel Corner Beads & Dual-Finish Skins */}
      {walls.map((w) => (
        <group key={`ent-trim-${w.id}`} position={w.pos} rotation={[0, w.rotY, 0]}>
          {showTrimDetails && (
            <>
              {/* Base plinth / skirting */}
              <mesh position={[0, 0.06, 0]} castShadow receiveShadow raycast={() => null}>
                <boxGeometry args={[w.len + 0.008, 0.12, w.t + 0.024]} />
                <meshStandardMaterial
                  color={wp.plinthCol}
                  roughness={0.56}
                  metalness={0.14}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              {/* Top shadow-gap drip cornice */}
              <mesh position={[0, w.h - 0.032, 0]} receiveShadow raycast={() => null}>
                <boxGeometry args={[w.len + 0.008, 0.064, w.t + 0.018]} />
                <meshStandardMaterial
                  color={wp.topTrimCol}
                  roughness={0.50}
                  metalness={0.18}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              {/* Vertical corner micro-bevel beads (specular highlight catchers) */}
              <mesh position={[-w.len * 0.5, w.h * 0.5, 0]} raycast={() => null}>
                <boxGeometry args={[0.016, w.h, w.t + 0.008]} />
                <meshStandardMaterial
                  color={wp.bevelCol}
                  roughness={0.44}
                  metalness={0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              <mesh position={[w.len * 0.5, w.h * 0.5, 0]} raycast={() => null}>
                <boxGeometry args={[0.016, w.h, w.t + 0.008]} />
                <meshStandardMaterial
                  color={wp.bevelCol}
                  roughness={0.44}
                  metalness={0.15}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
            </>
          )}

          {/* Dual-Finish Interior (-Z) / Exterior (+Z) non-destructive skins */}
          {w.showDualFinish && (
            <>
              <mesh position={[0, w.h * 0.5, w.t * 0.5 + 0.004]} receiveShadow raycast={() => null}>
                <boxGeometry args={[Math.max(0.1, w.len - 0.02), Math.max(0.1, w.h - 0.16), 0.006]} />
                <meshStandardMaterial
                  color={wp.extSkinCol}
                  roughness={0.82}
                  metalness={0.02}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
              <mesh position={[0, w.h * 0.5, -w.t * 0.5 - 0.004]} receiveShadow raycast={() => null}>
                <boxGeometry args={[Math.max(0.1, w.len - 0.02), Math.max(0.1, w.h - 0.16), 0.006]} />
                <meshStandardMaterial
                  color={wp.intSkinCol}
                  roughness={0.76}
                  metalness={0.02}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Deep Opening Reveals, Profiled Frames, Window Sills & Door Thresholds */}
      {openingData &&
        openingData.openings.map((op) => {
          const ct = op.casingThick;
          const glbUrl = op.type === 'door' ? firstDoorGlb : firstWindowGlb;
          return (
            <group key={`ent-op-${op.id}`}>
              <group position={op.pos} rotation={[0, op.rotY, 0]} raycast={() => null}>
                {/* Outer profiled casing (top, left, right) */}
                <mesh position={[0, op.oh * 0.5 + ct * 0.5, 0]} castShadow receiveShadow raycast={() => null}>
                  <boxGeometry args={[op.ow + ct * 2, ct, op.frameDepth]} />
                  <meshStandardMaterial color={openingData.palette.frameCol} roughness={0.42} metalness={0.28} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[-op.ow * 0.5 - ct * 0.5, 0, 0]} castShadow receiveShadow raycast={() => null}>
                  <boxGeometry args={[ct, op.oh, op.frameDepth]} />
                  <meshStandardMaterial color={openingData.palette.frameCol} roughness={0.42} metalness={0.28} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[op.ow * 0.5 + ct * 0.5, 0, 0]} castShadow receiveShadow raycast={() => null}>
                  <boxGeometry args={[ct, op.oh, op.frameDepth]} />
                  <meshStandardMaterial color={openingData.palette.frameCol} roughness={0.42} metalness={0.28} clippingPlanes={clippingPlanes} />
                </mesh>
                {/* Inner reveal depth liners */}
                <mesh position={[0, op.oh * 0.5 - 0.008, 0]} receiveShadow raycast={() => null}>
                  <boxGeometry args={[op.ow, 0.016, op.revealDepth]} />
                  <meshStandardMaterial color={openingData.palette.revealCol} roughness={0.55} metalness={0.14} clippingPlanes={clippingPlanes} />
                </mesh>
                {op.type === 'window' ? (
                  <mesh position={[0, op.sillPosY, 0]} castShadow receiveShadow raycast={() => null}>
                    <boxGeometry args={op.sillDims} />
                    <meshStandardMaterial color={openingData.palette.sillCol} roughness={0.38} metalness={0.25} clippingPlanes={clippingPlanes} />
                  </mesh>
                ) : (
                  <mesh position={[0, op.thresholdPosY, 0]} receiveShadow raycast={() => null}>
                    <boxGeometry args={op.thresholdDims} />
                    <meshStandardMaterial color={openingData.palette.thresholdCol} roughness={0.32} metalness={0.62} clippingPlanes={clippingPlanes} />
                  </mesh>
                )}
              </group>

              {/* Optional auto-upgraded GLB model from GitHub/local Enterprise catalog */}
              {glbUrl && (
                <EnterpriseFittedGlb
                  url={glbUrl}
                  pos={op.pos}
                  rotY={op.rotY}
                  dims={[op.ow, op.oh, op.wd]}
                  preset={preset}
                />
              )}
            </group>
          );
        })}
    </group>
  );
}
