import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import {
  buildArchedFrameGeometry,
  buildHalfArchDoorLeafGeometry,
  buildArchPaneGeometry,
  buildOculusRingGeometry,
  buildCylindricalPanelGeometry,
} from '../engine/curvedOpeningGeometry';

export default function CurvedOpening3DMesh({
  opening,
  hostWallRadius = null,
  baseColor,
  frameColor,
  pbrMaps,
  opacity,
  isSelected,
  isXray,
  showAnatomy,
  isWireframe,
  clippingPlanes,
}) {
  const [ow, oh, od] = opening.dimensions;
  const style = opening.type === 'door' ? opening.doorStyle : opening.windowStyle;
  const frameT = Math.max(0.04, Math.min(0.12, Number(opening.frameThickness) || 0.065));
  const openRatio = Math.max(0, Math.min(1, Number(opening.openRatio ?? 0)));
  const archRatio = Math.max(0.2, Math.min(0.49, Number(opening.archRatio) || 0.36));
  const baySegments = Math.max(2, Math.min(6, Math.round(Number(opening.baySegments) || 4)));
  const oculusPattern = opening.oculusPattern || 'sunburst';
  const customFrameColor = isSelected ? '#2563eb' : isXray ? '#0ea5e9' : opening.frameColor || frameColor;

  const defaultR = Math.max(ow * 0.85, 2.8);
  const radius = Math.max(
    ow * 0.65,
    Number(opening.openingRadius) || (Number.isFinite(hostWallRadius) && hostWallRadius > 0.8 ? hostWallRadius : defaultR)
  );
  const halfArc = Math.min(Math.PI * 0.45, ow / (2 * radius));
  const innerW = Math.max(0.24, ow - frameT * 2);
  const innerH = Math.max(0.24, oh - frameT * (opening.type === 'window' ? 2 : 1));
  const archH = Math.min(innerW / 2, innerH * archRatio);

  const geoms = useMemo(() => {
    const out = {};
    if (style === 'arched_double') {
      out.archFrame = buildArchedFrameGeometry(ow, oh, od, frameT, archRatio);
      out.leafL = buildHalfArchDoorLeafGeometry(innerW / 2 - 0.01, innerH, 0.05, archH, 'left');
      out.leafR = buildHalfArchDoorLeafGeometry(innerW / 2 - 0.01, innerH, 0.05, archH, 'right');
      out.glassL = buildHalfArchDoorLeafGeometry(Math.max(0.08, innerW / 2 - 0.14), innerH * 0.56, 0.06, Math.max(0.08, archH - 0.08), 'left');
      out.glassR = buildHalfArchDoorLeafGeometry(Math.max(0.08, innerW / 2 - 0.14), innerH * 0.56, 0.06, Math.max(0.08, archH - 0.08), 'right');
    } else if (style === 'arched_classic') {
      out.archFrame = buildArchedFrameGeometry(ow, oh, od, frameT, archRatio);
      out.archPane = buildArchPaneGeometry(innerW, innerH, 0.026, archRatio);
    } else if (style === 'oculus_round') {
      const outerR = Math.min(ow, oh) / 2;
      const innerR = Math.max(0.12, outerR - frameT * 1.15);
      out.oculusRing = buildOculusRingGeometry(outerR, innerR, od);
      out.oculusInnerR = innerR;
      out.oculusOuterR = outerR;
    } else if (style === 'curved_sliding') {
      out.trackTop = buildCylindricalPanelGeometry(radius, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 20);
      out.trackBot = buildCylindricalPanelGeometry(radius, -halfArc, halfArc, -oh / 2, -oh / 2 + 0.035, od, 0, 20);
      out.fixedL = buildCylindricalPanelGeometry(radius, -halfArc, -halfArc * 0.45, -oh / 2 + 0.03, oh / 2 - frameT, 0.03, -0.025, 10);
      out.fixedR = buildCylindricalPanelGeometry(radius, halfArc * 0.45, halfArc, -oh / 2 + 0.03, oh / 2 - frameT, 0.03, -0.025, 10);
      out.slideL = buildCylindricalPanelGeometry(radius, -halfArc * 0.48, 0.01, -oh / 2 + 0.03, oh / 2 - frameT, 0.036, 0.025, 10);
      out.slideR = buildCylindricalPanelGeometry(radius, -0.01, halfArc * 0.48, -oh / 2 + 0.03, oh / 2 - frameT, 0.036, 0.025, 10);
    } else if (style === 'curved_pivot') {
      out.headFrame = buildCylindricalPanelGeometry(radius, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 18);
      out.pivotLeaf = buildCylindricalPanelGeometry(radius, -halfArc * 0.92, halfArc * 0.92, -oh / 2 + 0.01, oh / 2 - frameT, 0.065, 0, 18);
      out.pivotGlass = buildCylindricalPanelGeometry(radius, -halfArc * 0.52, -halfArc * 0.28, -oh / 2 + 0.16, oh / 2 - frameT - 0.14, 0.074, 0, 8);
    } else if (style === 'curved_panorama') {
      out.headFrame = buildCylindricalPanelGeometry(radius, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 22);
      out.sillFrame = buildCylindricalPanelGeometry(radius, -halfArc, halfArc, -oh / 2, -oh / 2 + frameT * 1.15, od + 0.05, 0.015, 22);
      out.panoGlass = buildCylindricalPanelGeometry(radius, -halfArc * 0.96, halfArc * 0.96, -oh / 2 + frameT, oh / 2 - frameT, 0.028, 0, 22);
    }
    return out;
  }, [style, ow, oh, od, frameT, archRatio, innerW, innerH, archH, radius, halfArc]);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((val) => {
        if (val && typeof val.dispose === 'function') val.dispose();
      });
    };
  }, [geoms]);

  const swingRad = openRatio * (Math.PI * 0.46);
  const slideShiftRad = openRatio * (halfArc * 0.44);
  const pivotAngle = openRatio * (Math.PI * 0.42);
  const springLocalY = innerH / 2 - archH;

  return (
    <group>
      {style === 'arched_double' && geoms.archFrame && (
        <group>
          <mesh geometry={geoms.archFrame} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} roughness={0.45} metalness={0.25} transparent={isXray} opacity={isXray ? 0.6 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            <Edges threshold={20} color="#0f172a" />
          </mesh>
          <group position={[-innerW / 2, -frameT / 2, 0]} rotation={[0, -swingRad, 0]}>
            <mesh geometry={geoms.leafL} castShadow={!isXray}>
              <meshStandardMaterial color={baseColor} map={pbrMaps.map} roughness={0.5} transparent={opacity < 1} opacity={opacity} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              <Edges threshold={22} color="#1e293b" />
            </mesh>
            <mesh geometry={geoms.glassL} position={[0.06, innerH * 0.16, 0]}>
              <meshStandardMaterial color="#38bdf8" transparent opacity={isXray ? 0.2 : 0.44} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[innerW / 2 - 0.08, -0.05, 0.055]}>
              <cylinderGeometry args={[0.015, 0.015, 0.22, 10]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
          <group position={[innerW / 2, -frameT / 2, 0]} rotation={[0, swingRad, 0]}>
            <mesh geometry={geoms.leafR} castShadow={!isXray}>
              <meshStandardMaterial color={baseColor} map={pbrMaps.map} roughness={0.5} transparent={opacity < 1} opacity={opacity} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              <Edges threshold={22} color="#1e293b" />
            </mesh>
            <mesh geometry={geoms.glassR} position={[-0.06, innerH * 0.16, 0]}>
              <meshStandardMaterial color="#38bdf8" transparent opacity={isXray ? 0.2 : 0.44} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            <mesh position={[-innerW / 2 + 0.08, -0.05, 0.055]}>
              <cylinderGeometry args={[0.015, 0.015, 0.22, 10]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        </group>
      )}

      {style === 'curved_sliding' && geoms.trackTop && (
        <group>
          <mesh geometry={geoms.trackTop} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          <mesh geometry={geoms.trackBot} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          {[-halfArc, halfArc].map((ang, idx) => (
            <mesh key={`cs-post-${idx}`} position={[radius * Math.sin(ang), 0, -radius + radius * Math.cos(ang)]} rotation={[0, ang, 0]}>
              <boxGeometry args={[frameT, oh, od]} />
              <meshStandardMaterial color={customFrameColor} metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            </mesh>
          ))}
          <mesh geometry={geoms.fixedL}>
            <meshStandardMaterial color="#38bdf8" transparent opacity={isXray ? 0.2 : 0.42} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={geoms.fixedR}>
            <meshStandardMaterial color="#38bdf8" transparent opacity={isXray ? 0.2 : 0.42} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
          </mesh>
          <group position={[0, 0, -radius]} rotation={[0, -slideShiftRad, 0]}>
            <group position={[0, 0, radius]}>
              <mesh geometry={geoms.slideL}>
                <meshStandardMaterial color="#7dd3fc" transparent opacity={isXray ? 0.24 : 0.5} roughness={0.08} metalness={0.3} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
                <Edges threshold={25} color={customFrameColor} />
              </mesh>
              <mesh position={[-0.06, -0.04, 0.065]}>
                <cylinderGeometry args={[0.014, 0.014, 0.52, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          </group>
          <group position={[0, 0, -radius]} rotation={[0, slideShiftRad, 0]}>
            <group position={[0, 0, radius]}>
              <mesh geometry={geoms.slideR}>
                <meshStandardMaterial color="#7dd3fc" transparent opacity={isXray ? 0.24 : 0.5} roughness={0.08} metalness={0.3} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
                <Edges threshold={25} color={customFrameColor} />
              </mesh>
              <mesh position={[0.06, -0.04, 0.065]}>
                <cylinderGeometry args={[0.014, 0.014, 0.52, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {style === 'curved_pivot' && geoms.pivotLeaf && (
        <group>
          <mesh geometry={geoms.headFrame} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.65} roughness={0.32} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          {[-halfArc, halfArc].map((ang, idx) => (
            <mesh key={`cp-post-${idx}`} position={[radius * Math.sin(ang), 0, -radius + radius * Math.cos(ang)]} rotation={[0, ang, 0]}>
              <boxGeometry args={[frameT, oh, od]} />
              <meshStandardMaterial color={customFrameColor} metalness={0.65} roughness={0.32} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            </mesh>
          ))}
          <group position={[-ow * 0.28, 0, 0]} rotation={[0, pivotAngle, 0]}>
            <group position={[ow * 0.28, 0, 0]}>
              <mesh geometry={geoms.pivotLeaf} castShadow={!isXray}>
                <meshStandardMaterial color={baseColor} map={pbrMaps.map} roughness={0.44} transparent={opacity < 1} opacity={opacity} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                <Edges threshold={22} color="#0f172a" />
              </mesh>
              <mesh geometry={geoms.pivotGlass}>
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.5} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[ow * 0.34, 0, 0.075]}>
                <cylinderGeometry args={[0.018, 0.018, Math.min(1.45, oh * 0.62), 12]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          </group>
        </group>
      )}

      {style === 'arched_classic' && geoms.archFrame && (
        <group>
          <mesh geometry={geoms.archFrame} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} roughness={0.45} metalness={0.25} transparent={isXray} opacity={isXray ? 0.6 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            <Edges threshold={20} color="#0f172a" />
          </mesh>
          <mesh position={[0, -oh / 2 + frameT * 0.45, 0.025]} castShadow={!isXray}>
            <boxGeometry args={[ow + 0.06, frameT * 1.25, od + 0.06]} />
            <meshStandardMaterial color={customFrameColor} roughness={0.45} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          <mesh geometry={geoms.archPane}>
            <meshStandardMaterial color={baseColor} transparent opacity={isXray ? 0.2 : 0.42} roughness={0.12} metalness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, springLocalY, 0]}>
            <boxGeometry args={[innerW, 0.038, od * 0.48]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, (-innerH / 2 + springLocalY) / 2, 0]}>
            <boxGeometry args={[0.036, Math.max(0.1, springLocalY + innerH / 2), od * 0.45]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, -innerH * 0.16, 0]}>
            <boxGeometry args={[innerW, 0.03, od * 0.42]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
          {[-0.55, 0, 0.55].map((ang, idx) => (
            <mesh
              key={`fan-${idx}`}
              position={[Math.sin(ang) * (archH * 0.5), springLocalY + Math.cos(ang) * (archH * 0.5), 0]}
              rotation={[0, 0, -ang]}
            >
              <boxGeometry args={[0.026, archH * 0.96, od * 0.4]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.4} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      )}

      {style === 'curved_panorama' && geoms.panoGlass && (
        <group>
          <mesh geometry={geoms.headFrame} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.68} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          <mesh geometry={geoms.sillFrame} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.68} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>
          <mesh geometry={geoms.panoGlass}>
            <meshStandardMaterial color={baseColor} transparent opacity={isXray ? 0.2 : 0.44} roughness={0.08} metalness={0.28} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: baySegments + 1 }).map((_, idx) => {
            const t = idx / baySegments;
            const ang = -halfArc + halfArc * 2 * t;
            const isEnd = idx === 0 || idx === baySegments;
            return (
              <mesh
                key={`pm-${idx}`}
                position={[radius * Math.sin(ang), 0, -radius + radius * Math.cos(ang)]}
                rotation={[0, ang, 0]}
                castShadow={!isXray}
              >
                <boxGeometry args={[isEnd ? frameT : 0.042, oh, isEnd ? od : od * 0.65]} />
                <meshStandardMaterial color={customFrameColor} metalness={0.68} roughness={0.3} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              </mesh>
            );
          })}
          {openRatio > 0.02 && (
            <group position={[0, oh / 2 - frameT, 0.02]} rotation={[-openRatio * 0.55, 0, 0]}>
              <mesh position={[0, -innerH * 0.35, 0]}>
                <boxGeometry args={[ow / baySegments, innerH * 0.7, 0.025]} />
                <meshStandardMaterial color="#7dd3fc" transparent opacity={0.55} roughness={0.1} clippingPlanes={clippingPlanes} />
                <Edges color={customFrameColor} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {style === 'oculus_round' && geoms.oculusRing && (
        <group>
          <mesh geometry={geoms.oculusRing} castShadow={!isXray}>
            <meshStandardMaterial color={customFrameColor} metalness={0.55} roughness={0.35} transparent={isXray} opacity={isXray ? 0.65 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            <Edges threshold={25} color="#0f172a" />
          </mesh>
          <group rotation={[openRatio * 0.68, 0, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[geoms.oculusInnerR, geoms.oculusInnerR, 0.028, 32]} />
              <meshStandardMaterial color={baseColor} transparent opacity={isXray ? 0.2 : 0.44} roughness={0.1} metalness={0.25} clippingPlanes={clippingPlanes} />
            </mesh>
            {oculusPattern !== 'clear' && (
              <>
                <mesh>
                  <boxGeometry args={[geoms.oculusInnerR * 2, 0.034, 0.045]} />
                  <meshStandardMaterial color={customFrameColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh>
                  <boxGeometry args={[0.034, geoms.oculusInnerR * 2, 0.045]} />
                  <meshStandardMaterial color={customFrameColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
              </>
            )}
            {oculusPattern === 'sunburst' && (
              <>
                <mesh rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[geoms.oculusInnerR * 2, 0.024, 0.04]} />
                  <meshStandardMaterial color={customFrameColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh rotation={[0, 0, -Math.PI / 4]}>
                  <boxGeometry args={[geoms.oculusInnerR * 2, 0.024, 0.04]} />
                  <meshStandardMaterial color={customFrameColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[geoms.oculusInnerR * 0.42, 0.016, 8, 24]} />
                  <meshStandardMaterial color={customFrameColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
              </>
            )}
          </group>
        </group>
      )}

      {isXray && showAnatomy && (
        <group>
          {style === 'oculus_round' && geoms.oculusOuterR ? (
            <mesh>
              <torusGeometry args={[geoms.oculusOuterR + 0.06, 0.018, 8, 32]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.75} metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          ) : style === 'arched_double' || style === 'arched_classic' ? (
            <mesh position={[0, springLocalY, 0]}>
              <torusGeometry args={[ow / 2 + 0.05, 0.018, 8, 24, Math.PI]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.75} metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          ) : (
            <mesh position={[0, oh / 2 + 0.06, 0]}>
              <boxGeometry args={[ow + 0.3, 0.028, 0.06]} />
              <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.75} metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          )}
          <mesh position={[-ow / 2 - 0.05, 0, 0]}>
            <boxGeometry args={[0.022, oh + 0.16, 0.022]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[ow / 2 + 0.05, 0, 0]}>
            <boxGeometry args={[0.022, oh + 0.16, 0.022]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      )}
    </group>
  );
}
