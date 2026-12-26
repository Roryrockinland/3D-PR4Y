import React from 'react';
import { Edges } from '@react-three/drei';

/**
 * Merender objek tambahan atap parametrik sesuai dimensi dan gaya atap.
 */
export default function RoofAddonsMesh({ element, clippingPlanes, visualStyle, isXray }) {
  const [w, h, d] = element.dimensions;
  const style = element.roofStyle || 'hip';
  const ridgeAxis = element.ridgeAxis || (w >= d ? 'x' : 'z');
  const addons = element.roofAddons || {};
  const isWireframe = visualStyle === 'wireframe';

  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const hasAnyAddon = Object.values(addons).some(Boolean);
  if (!hasAnyAddon) return null;

  const spanAlong = ridgeAxis === 'x' ? w : d;
  const spanCross = ridgeAxis === 'x' ? d : w;
  const pitchAngle = Math.atan2(h, Math.max(0.5, spanCross / 2));

  // Rotasi grup aksesori agar selalu sejajar dengan arah bubungan (default orientasi untuk ridgeAxis='x')
  const axisRotY = ridgeAxis === 'x' ? 0 : Math.PI / 2;

  return (
    <group>
      {/* Grup Aksesori Terorientasi Arah Bubungan */}
      <group rotation={[0, axisRotY, 0]}>
        {/* 1. DORMER (Jendela Menjorok dari Bidang Atap — ideal di Mansard, Gable, Hip, Gambrel) */}
        {addons.dormer && style !== 'flat' && style !== 'butterfly' && style !== 'dome' && (
          <group>
            {[-spanAlong * 0.22, spanAlong * 0.22].map((dx, idx) => {
              const dormerW = Math.min(1.15, spanAlong * 0.18);
              const dormerH = Math.min(1.05, h * 0.52);
              const dormerD = Math.min(1.1, spanCross * 0.22);
              const zOut =
                style === 'mansard'
                  ? spanCross * 0.42
                  : style === 'gambrel'
                  ? spanCross * 0.36
                  : spanCross * 0.26;
              const yPos = -hh + h * (style === 'mansard' ? 0.38 : 0.42);
              return (
                <group key={`drm-${idx}`} position={[dx, yPos, zOut]}>
                  {/* Badan Dormer */}
                  <mesh castShadow={!isXray}>
                    <boxGeometry args={[dormerW, dormerH, dormerD]} />
                    <meshStandardMaterial color="#e2e8f0" roughness={0.6} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                    <Edges color="#334155" />
                  </mesh>
                  {/* Atap Mini Dormer */}
                  <mesh position={[0, dormerH / 2 + 0.14, 0.05]} rotation={[0, Math.PI / 4, 0]} castShadow={!isXray}>
                    <coneGeometry args={[dormerW * 0.78, 0.32, 4]} />
                    <meshStandardMaterial color="#475569" roughness={0.55} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                  </mesh>
                  {/* Kaca Jendela Dormer */}
                  <mesh position={[0, 0, dormerD / 2 + 0.02]}>
                    <boxGeometry args={[dormerW * 0.66, dormerH * 0.68, 0.04]} />
                    <meshStandardMaterial color="#38bdf8" transparent opacity={0.68} roughness={0.15} metalness={0.3} clippingPlanes={clippingPlanes} />
                    <Edges color="#1e293b" />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {/* 2. SKYLIGHT (Kaca Atap) */}
        {addons.skylight && style !== 'dome' && (
          <group>
            {style === 'flat' ? (
              <group position={[0, -hh + Math.min(0.24, h * 0.45) + 0.14, 0]}>
                <mesh castShadow={!isXray}>
                  <boxGeometry args={[Math.min(2.4, spanAlong * 0.32), 0.22, Math.min(1.6, spanCross * 0.3)]} />
                  <meshStandardMaterial color="#334155" roughness={0.4} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                </mesh>
                <mesh position={[0, 0.12, 0]}>
                  <boxGeometry args={[Math.min(2.2, spanAlong * 0.29), 0.05, Math.min(1.4, spanCross * 0.27)]} />
                  <meshStandardMaterial color="#38bdf8" transparent opacity={0.6} roughness={0.1} metalness={0.3} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ) : (
              [-spanAlong * 0.16, spanAlong * 0.16].map((sx, idx) => {
                const tiltX = style === 'butterfly' ? -pitchAngle * 0.65 : pitchAngle;
                const yMid = style === 'mansard' ? hh + 0.05 : -hh + h * 0.56;
                const zMid = style === 'mansard' ? 0 : spanCross * 0.24;
                const rotX = style === 'mansard' ? 0 : tiltX;
                return (
                  <group key={`sky-${idx}`} position={[sx, yMid, zMid]} rotation={[rotX, 0, 0]}>
                    <mesh>
                      <boxGeometry args={[Math.min(1.2, spanAlong * 0.18), 0.08, Math.min(1.1, spanCross * 0.22)]} />
                      <meshStandardMaterial color="#1e293b" clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                    </mesh>
                    <mesh position={[0, 0.04, 0]}>
                      <boxGeometry args={[Math.min(1.06, spanAlong * 0.15), 0.04, Math.min(0.96, spanCross * 0.19)]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.65} roughness={0.1} metalness={0.35} clippingPlanes={clippingPlanes} />
                    </mesh>
                  </group>
                );
              })
            )}
          </group>
        )}

        {/* 3. CEROBONG ASAP (Chimney) */}
        {addons.chimney && (
          <group position={[spanAlong * 0.26, hh * 0.35, -spanCross * 0.18]}>
            <mesh castShadow={!isXray}>
              <boxGeometry args={[0.58, h * 0.95 + 0.55, 0.58]} />
              <meshStandardMaterial color="#9a3412" roughness={0.8} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              <Edges color="#431407" />
            </mesh>
            {/* Topi Cerobong */}
            <mesh position={[0, (h * 0.95 + 0.55) / 2 + 0.06, 0]}>
              <boxGeometry args={[0.74, 0.1, 0.74]} />
              <meshStandardMaterial color="#475569" roughness={0.5} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            </mesh>
          </group>
        )}

        {/* 4. PANEL SURYA (Solar Panel Array) */}
        {addons.solar && style !== 'dome' && (
          <group>
            {[-spanAlong * 0.22, 0, spanAlong * 0.22].map((px, idx) => {
              const isFlatOrMansard = style === 'flat' || style === 'mansard';
              const yPos = isFlatOrMansard
                ? (style === 'flat' ? -hh + Math.min(0.24, h * 0.45) + 0.22 : hh + 0.16)
                : -hh + h * 0.54;
              const zPos = isFlatOrMansard ? 0 : -spanCross * 0.25;
              const rotX = isFlatOrMansard ? -0.22 : style === 'butterfly' ? pitchAngle * 0.65 : -pitchAngle;
              return (
                <group key={`sol-${idx}`} position={[px, yPos, zPos]} rotation={[rotX, 0, 0]}>
                  <mesh castShadow={!isXray}>
                    <boxGeometry args={[Math.min(1.35, spanAlong * 0.19), 0.06, Math.min(1.5, spanCross * 0.28)]} />
                    <meshStandardMaterial
                      color="#1e3a8a"
                      metalness={0.65}
                      roughness={0.2}
                      clippingPlanes={clippingPlanes}
                      wireframe={isWireframe}
                    />
                    <Edges color="#93c5fd" />
                  </mesh>
                </group>
              );
            })}
          </group>
        )}

        {/* 5. CUPOLA / LENTERA PUNCAK */}
        {addons.cupola && style !== 'butterfly' && style !== 'shed' && (
          <group position={[0, hh + 0.42, 0]}>
            {/* Dasar Cupola */}
            <mesh castShadow={!isXray}>
              <cylinderGeometry args={[0.48, 0.54, 0.72, 8]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.5} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              <Edges color="#334155" />
            </mesh>
            {/* Kaca Lentera */}
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.5, 0.5, 0.36, 8]} />
              <meshStandardMaterial color="#38bdf8" transparent opacity={0.55} roughness={0.15} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Tudung Puncak + Spire */}
            <mesh position={[0, 0.58, 0]} castShadow={!isXray}>
              <coneGeometry args={[0.62, 0.46, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.4} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
            </mesh>
            <mesh position={[0, 0.98, 0]}>
              <cylinderGeometry args={[0.015, 0.035, 0.42, 8]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        )}

        {/* 6. TALANG AIR & DOWNSPOUT (Gutter) */}
        {addons.gutter && style !== 'dome' && (
          <group>
            {style === 'butterfly' ? (
              /* Talang Lembah Tengah Butterfly */
              <group>
                <mesh position={[0, -hh + Math.min(0.28, h * 0.22) + 0.04, 0]}>
                  <boxGeometry args={[spanAlong + 0.14, 0.14, 0.24]} />
                  <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[spanAlong / 2 + 0.04, -hh - 1.5, 0]}>
                  <cylinderGeometry args={[0.055, 0.055, 3.2, 10]} />
                  <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            ) : (
              /* Talang Tepi Depan & Belakang + Pipa Turun */
              <group>
                {[spanCross / 2 + 0.06, -spanCross / 2 - 0.06].map((gz, idx) => (
                  <mesh key={`gut-${idx}`} position={[0, -hh - 0.04, gz]}>
                    <boxGeometry args={[spanAlong + 0.1, 0.11, 0.12]} />
                    <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                  </mesh>
                ))}
                <mesh position={[spanAlong / 2 - 0.1, -hh - 1.65, spanCross / 2 + 0.06]}>
                  <cylinderGeometry args={[0.048, 0.048, 3.3, 10]} />
                  <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                </mesh>
              </group>
            )}
          </group>
        )}

        {/* 7. JENDELA LOTENG / CLERESTORY */}
        {addons.clerestory && (
          <group>
            {style === 'gable' || style === 'gambrel' ? (
              [-spanAlong / 2 - 0.02, spanAlong / 2 + 0.02].map((cx, idx) => (
                <mesh key={`clg-${idx}`} position={[cx, -hh + h * 0.45, 0]}>
                  <boxGeometry args={[0.08, Math.min(0.85, h * 0.42), Math.min(1.1, spanCross * 0.24)]} />
                  <meshStandardMaterial color="#38bdf8" transparent opacity={0.68} roughness={0.15} metalness={0.3} clippingPlanes={clippingPlanes} />
                  <Edges color="#e2e8f0" />
                </mesh>
              ))
            ) : style === 'shed' ? (
              <mesh position={[0, -hh + h * 0.58, spanCross / 2 + 0.02]}>
                <boxGeometry args={[spanAlong * 0.72, Math.min(0.55, h * 0.35), 0.08]} />
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.68} roughness={0.15} metalness={0.3} clippingPlanes={clippingPlanes} />
                <Edges color="#e2e8f0" />
              </mesh>
            ) : style === 'butterfly' ? (
              [spanCross / 2 + 0.02, -spanCross / 2 - 0.02].map((cz, idx) => (
                <mesh key={`clb-${idx}`} position={[0, -hh + h * 0.56, cz]}>
                  <boxGeometry args={[spanAlong * 0.72, Math.min(0.52, h * 0.35), 0.08]} />
                  <meshStandardMaterial color="#38bdf8" transparent opacity={0.68} roughness={0.15} metalness={0.3} clippingPlanes={clippingPlanes} />
                  <Edges color="#e2e8f0" />
                </mesh>
              ))
            ) : style === 'dome' ? (
              Array.from({ length: 6 }).map((_, idx) => {
                const a = (idx / 6) * Math.PI * 2;
                return (
                  <mesh
                    key={`cld-${idx}`}
                    position={[Math.cos(a) * (hw * 0.99), -hh + Math.min(0.32, h * 0.2) * 0.55, Math.sin(a) * (hd * 0.99)]}
                    rotation={[0, -a + Math.PI / 2, 0]}
                  >
                    <boxGeometry args={[0.55, 0.24, 0.08]} />
                    <meshStandardMaterial color="#38bdf8" transparent opacity={0.7} clippingPlanes={clippingPlanes} />
                    <Edges color="#e2e8f0" />
                  </mesh>
                );
              })
            ) : null}
          </group>
        )}
      </group>
    </group>
  );
}
