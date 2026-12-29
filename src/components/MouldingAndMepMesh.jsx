import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges, Html } from '@react-three/drei';
import { getWarmGlowSpriteTexture } from '../engine/lightGlowTexture';
import { buildMouldingRunGeometries, getMouldingMeta } from '../engine/mouldingCatalog';
import {
  getElectricityMeta,
  getPvcPipeMeta,
  buildAutoElectricityCables,
} from '../engine/mepPropertyCatalog';

export function Moulding3DMesh({ element, isSelected, isXray, isWireframe, lightsOn, clippingPlanes }) {
  const meta = getMouldingMeta(element.mouldingStyle || 'lis_crown');
  const localPts = useMemo(() => {
    if (Array.isArray(element.mouldingPoints) && element.mouldingPoints.length >= 2) {
      return element.mouldingPoints;
    }
    const len = Math.max(0.4, element.dimensions?.[0] || 3.0);
    return [[-len / 2, 0], [len / 2, 0]];
  }, [element.mouldingPoints, element.dimensions]);

  const built = useMemo(
    () =>
      buildMouldingRunGeometries(localPts, meta, {
        flipOutward: Boolean(element.flipOutward),
        scale: Number(element.mouldingScale) || 1,
        closed: Boolean(element.mouldingClosed),
      }),
    [localPts, meta, element.flipOutward, element.mouldingScale, element.mouldingClosed]
  );

  useEffect(() => {
    return () => {
      if (built.mainGeom) built.mainGeom.dispose();
      if (built.ledGeom) built.ledGeom.dispose();
    };
  }, [built]);

  const mainCol = isSelected ? '#38bdf8' : isXray ? '#7dd3fc' : element.customColor || meta.color;

  return (
    <group>
      <mesh geometry={built.mainGeom} castShadow={!isXray} receiveShadow={!isXray}>
        <meshStandardMaterial
          color={mainCol}
          roughness={isXray ? 0.35 : meta.roughness}
          metalness={isXray ? 0.4 : meta.metalness}
          transparent={isXray}
          opacity={isXray ? 0.45 : 1}
          wireframe={isWireframe}
          clippingPlanes={clippingPlanes}
          side={THREE.DoubleSide}
        />
        {isSelected && <Edges threshold={25} color="#ffffff" />}
      </mesh>

      {/* Pita LED Cove Menyala */}
      {built.ledGeom && (
        <mesh geometry={built.ledGeom}>
          <meshStandardMaterial
            color="#fef9c3"
            emissive={lightsOn ? '#fde047' : '#334155'}
            emissiveIntensity={lightsOn ? 2.4 : 0.1}
            roughness={0.2}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Deretan Blok Gigi Dentil 3D */}
      {built.dentils.map((dt, idx) => (
        <mesh key={`dnt-${idx}`} position={dt.pos} rotation={[0, dt.rotY, 0]} castShadow={!isXray}>
          <boxGeometry args={dt.size} />
          <meshStandardMaterial
            color={mainCol}
            roughness={meta.roughness}
            metalness={meta.metalness}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Electricity3DMesh({
  element,
  isSelected,
  isXray,
  isWireframe,
  lightsOn,
  anyModalOpen,
  showLabel = true,
  clippingPlanes,
}) {
  const itemId = element.mepItemId || 'elec_neon_t8';
  const meta = getElectricityMeta(itemId);
  const [w, h, d] = element.dimensions || meta.defaultDimensions;
  const activeLight = lightsOn && (meta.watts > 0);
  const bodyCol = isSelected ? '#38bdf8' : isXray ? '#fbbf24' : '#e2e8f0';
  const darkCol = isSelected ? '#1d4ed8' : '#1e293b';
  const isCeilingMounted = element.mountPlane === 'ceiling';

  return (
    <group rotation={isCeilingMounted ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
      {/* 1. LAMPU NEON PUTIH LURUS TL T8 / DOUBLE / LED BATTEN / LED COVE */}
      {(itemId === 'elec_neon_t8' || itemId === 'elec_neon_double' || itemId === 'elec_led_batten' || itemId === 'elec_led_cove') && (
        <group>
          {/* Base Housing Aluminium menempel di tembok */}
          <mesh position={[0, 0, -d * 0.22]} castShadow={!isXray}>
            <boxGeometry args={[w, h * 0.65, d * 0.45]} />
            <meshStandardMaterial color={itemId === 'elec_led_cove' ? darkCol : '#cbd5e1'} metalness={0.82} roughness={0.26} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* End-Caps Kiri & Kanan */}
          <mesh position={[-w / 2 + 0.018, 0, 0.005]}>
            <boxGeometry args={[0.036, h, d * 0.85]} />
            <meshStandardMaterial color={darkCol} metalness={0.5} roughness={0.35} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[w / 2 - 0.018, 0, 0.005]}>
            <boxGeometry args={[0.036, h, d * 0.85]} />
            <meshStandardMaterial color={darkCol} metalness={0.5} roughness={0.35} clippingPlanes={clippingPlanes} />
          </mesh>

          {itemId === 'elec_neon_double' ? (
            <>
              {/* Reflektor Stainless + 2 Tabung Neon TL T8 */}
              <mesh position={[0, 0, -d * 0.08]}>
                <boxGeometry args={[w - 0.03, h * 0.95, d * 0.25]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} clippingPlanes={clippingPlanes} />
              </mesh>
              {[-0.025, 0.025].map((oy, idx) => (
                <mesh key={idx} position={[0, oy, d * 0.22]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.014, 0.014, w - 0.06, 16]} />
                  <meshStandardMaterial
                    color="#ffffff"
                    emissive={activeLight ? '#ffffff' : '#64748b'}
                    emissiveIntensity={activeLight ? 2.6 : 0.12}
                    roughness={0.15}
                    clippingPlanes={clippingPlanes}
                  />
                </mesh>
              ))}
            </>
          ) : itemId === 'elec_neon_t8' ? (
            /* Tabung Neon Putih Lurus TL T8 */
            <mesh position={[0, 0, d * 0.24]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.016, 0.016, w - 0.05, 16]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={activeLight ? '#f8fafc' : '#64748b'}
                emissiveIntensity={activeLight ? 2.5 : 0.12}
                roughness={0.15}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ) : (
            /* LED Batten Opal atau Strip LED Cove Warm */
            <mesh position={[0, 0, d * 0.2]}>
              <boxGeometry args={[w - 0.04, h * 0.72, d * 0.42]} />
              <meshStandardMaterial
                color={meta.emissiveColor}
                emissive={activeLight ? meta.emissiveColor : '#475569'}
                emissiveIntensity={activeLight ? 2.4 : 0.1}
                roughness={0.18}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          )}
        </group>
      )}

      {/* 2. LAMPU DINDING LED SCONCE UP-DOWN & SOROT EKSTERIOR */}
      {(itemId === 'elec_led_sconce' || itemId === 'elec_flood_led') && (
        <group>
          <mesh castShadow={!isXray}>
            <boxGeometry args={[w, h, d * 0.85]} />
            <meshStandardMaterial color={darkCol} metalness={0.78} roughness={0.28} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          {itemId === 'elec_led_sconce' ? (
            <>
              <mesh position={[0, h / 2 + 0.004, 0.01]}>
                <boxGeometry args={[w * 0.8, 0.015, d * 0.65]} />
                <meshStandardMaterial color="#fef9c3" emissive={activeLight ? '#fde047' : '#334155'} emissiveIntensity={activeLight ? 2.8 : 0.1} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0, -h / 2 - 0.004, 0.01]}>
                <boxGeometry args={[w * 0.8, 0.015, d * 0.65]} />
                <meshStandardMaterial color="#fef9c3" emissive={activeLight ? '#fde047' : '#334155'} emissiveIntensity={activeLight ? 2.8 : 0.1} clippingPlanes={clippingPlanes} />
              </mesh>
            </>
          ) : (
            <mesh position={[0, 0, d * 0.44]}>
              <boxGeometry args={[w * 0.84, h * 0.76, 0.018]} />
              <meshStandardMaterial color="#ffffff" emissive={activeLight ? '#fef08a' : '#475569'} emissiveIntensity={activeLight ? 2.8 : 0.1} clippingPlanes={clippingPlanes} />
            </mesh>
          )}
        </group>
      )}

      {/* 3. BOX PANEL MCB LISTRIK UTAMA */}
      {itemId === 'elec_mcb_box' && (
        <group>
          <mesh castShadow={!isXray}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={isSelected ? '#3b82f6' : '#64748b'} metalness={0.74} roughness={0.32} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
            <Edges color="#0f172a" />
          </mesh>
          {/* Header Biru ELECTRICITY */}
          <mesh position={[0, h * 0.34, d * 0.52]}>
            <boxGeometry args={[w * 0.86, h * 0.16, 0.012]} />
            <meshStandardMaterial color="#0284c7" roughness={0.3} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* 4 Saklar MCB di dalam jendela panel */}
          {[-0.09, -0.03, 0.03, 0.09].map((ox, idx) => (
            <group key={idx} position={[ox, -0.02, d * 0.52]}>
              <mesh>
                <boxGeometry args={[0.042, 0.095, 0.02]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.35} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[0, 0.012, 0.015]}>
                <boxGeometry args={[0.028, 0.022, 0.018]} />
                <meshStandardMaterial color={idx === 0 ? '#ef4444' : '#0284c7'} roughness={0.3} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 4. SAKLAR (1–4 TOMBOL SERI) & STOP KONTAK */}
      {itemId === 'elec_switch_socket' && (() => {
        const gangs = Math.max(1, Math.min(4, Number(element.switchGangs) || 1));
        const plateW = Math.max(w, 0.12 + gangs * 0.032);
        const btnZoneW = plateW * 0.56;
        const btnW = Math.max(0.018, (btnZoneW / gangs) * 0.78);
        return (
          <group>
            <mesh castShadow={!isXray}>
              <boxGeometry args={[plateW, h, d]} />
              <meshStandardMaterial color={bodyCol} roughness={0.22} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Dynamic 1–4 Rocker Buttons */}
            {Array.from({ length: gangs }).map((_, idx) => {
              const bx = -plateW * 0.44 + btnW / 2 + idx * (btnZoneW / gangs);
              return (
                <mesh key={`gang-${idx}`} position={[bx, 0, d * 0.56]}>
                  <boxGeometry args={[btnW, h * 0.62, 0.014]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.24} clippingPlanes={clippingPlanes} />
                </mesh>
              );
            })}
            {/* Lubang Stop Kontak Arde */}
            <mesh position={[plateW * 0.28, 0, d * 0.52]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[h * 0.32, h * 0.32, 0.015, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.45} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        );
      })()}

      {/* 5. KOTAK SAMBUNGAN T-DUS LISTRIK */}
      {itemId === 'elec_tdus' && (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!isXray}>
            <cylinderGeometry args={[w * 0.48, w * 0.48, d, 18]} />
            <meshStandardMaterial color={bodyCol} roughness={0.38} metalness={0.06} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[w * 1.4, 0.028, 0.028]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, -h * 0.55, 0]}>
            <boxGeometry args={[0.028, h * 0.7, 0.028]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.4} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      )}

      {/* Smooth Warm Glow Halo + Cahaya Realistis PointLight saat Lampu ON */}
      {activeLight && !isXray && (
        <>
          {(() => {
            const gTex = getWarmGlowSpriteTexture(meta.lightColor || '#ffda96');
            const isSconce = itemId === 'elec_led_sconce';
            const glowScale = isSconce ? 0.95 : itemId === 'elec_led_cove' ? 1.5 : 1.75;
            if (!gTex) return null;
            return (
              <sprite
                position={[0, isSconce ? 0 : -0.02, d * 0.45 + 0.08]}
                scale={[glowScale, glowScale * (isSconce ? 1.35 : 0.9), 1]}
                userData={{ noGtao: true }}
              >
                <spriteMaterial
                  map={gTex}
                  transparent
                  opacity={isSconce ? 0.56 : 0.44}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            );
          })()}
          <pointLight
            position={[0, -0.06, d + 0.22]}
            color={meta.lightColor || '#ffe4b5'}
            intensity={Math.max(2.2, (meta.lightIntensity || 1.5) * 1.65)}
            distance={Math.max(7.5, meta.lightDistance || 7.5)}
            decay={1.65}
          />
        </>
      )}

      {/* Label ELECTRICITY pada Box MCB atau saat item dipilih */}
      {!anyModalOpen && showLabel && (isSelected || itemId === 'elec_mcb_box') && (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.18, d / 2 + 0.04]} center style={{ pointerEvents: 'none' }}>
          <div className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/80 text-[9px] font-mono font-bold text-amber-300 whitespace-nowrap shadow">
            ⚡ ELECTRICITY{meta.watts > 0 ? ` • ${meta.watts}W` : itemId === 'elec_mcb_box' ? ' • MCB' : ''}
          </div>
        </Html>
      )}
    </group>
  );
}

export function PvcPipe3DMesh({ element, isSelected, isXray, isWireframe, clippingPlanes }) {
  const itemId = element.mepItemId || 'pvc_pipe_clean';
  const meta = getPvcPipeMeta(itemId);
  const [w, h, d] = element.dimensions || meta.defaultDimensions;
  const r = Math.max(0.015, (meta.pipeDiameter || 0.04) / 2);
  const pipeCol = isSelected ? '#38bdf8' : isXray ? '#22d3ee' : element.customColor || meta.pipeColor;
  const clampCol = isSelected ? '#60a5fa' : '#334155';

  return (
    <group>
      {itemId === 'pvc_pipe_waste' ? (
        <group>
          <mesh castShadow={!isXray} receiveShadow={!isXray}>
            <cylinderGeometry args={[r, r, h, 18]} />
            <meshStandardMaterial color={pipeCol} roughness={0.34} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          {[-0.36, 0, 0.36].map((frac, idx) => (
            <mesh key={idx} position={[0, h * frac, -r * 0.35]}>
              <boxGeometry args={[r * 2.5, 0.038, r * 2.1]} />
              <meshStandardMaterial color={clampCol} metalness={0.78} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      ) : itemId === 'pvc_elbow_90' ? (
        <group>
          <mesh position={[-w * 0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow={!isXray}>
            <cylinderGeometry args={[r, r, w * 0.65, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, -h * 0.16, 0]} castShadow={!isXray}>
            <cylinderGeometry args={[r, r, h * 0.65, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh>
            <sphereGeometry args={[r * 1.15, 14, 14]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ) : itemId === 'pvc_tee' ? (
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow={!isXray}>
            <cylinderGeometry args={[r, r, w, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, -h * 0.28, 0]} castShadow={!isXray}>
            <cylinderGeometry args={[r, r, h * 0.62, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ) : itemId === 'pvc_valve' ? (
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow={!isXray}>
            <cylinderGeometry args={[r, r, w, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.32} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[r * 1.45, r * 1.45, 0.065, 16]} />
            <meshStandardMaterial color="#334155" roughness={0.38} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Tuas Merah Ball Valve */}
          <mesh position={[0, r * 1.9, 0]}>
            <boxGeometry args={[w * 0.72, 0.024, 0.032]} />
            <meshStandardMaterial color="#ef4444" roughness={0.35} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ) : itemId === 'pvc_faucet' ? (
        <group>
          {/* Flange Tempel Tembok */}
          <mesh position={[0, 0, -d * 0.38]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.034, 0.034, 0.022, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.16} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Bodi Keran Stainless */}
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={!isXray}>
            <cylinderGeometry args={[0.015, 0.015, d * 0.8, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.14} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Moncong Bawah */}
          <mesh position={[0, -0.032, d * 0.34]}>
            <cylinderGeometry args={[0.012, 0.011, 0.055, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.14} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Tuas Putar Biru */}
          <mesh position={[0, 0.038, -0.01]}>
            <boxGeometry args={[0.068, 0.014, 0.02]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.32} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ) : (
        /* Pipa Peralon PVC Horizontal Air Bersih 3/4" + Klem Dinding */
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow={!isXray} receiveShadow={!isXray}>
            <cylinderGeometry args={[r, r, w, 16]} />
            <meshStandardMaterial color={pipeCol} roughness={0.34} metalness={0.08} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
          </mesh>
          {[-0.32, 0.32].map((frac, idx) => (
            <mesh key={idx} position={[w * frac, 0, -r * 0.4]}>
              <boxGeometry args={[0.032, r * 2.4, r * 2.2]} />
              <meshStandardMaterial color={clampCol} metalness={0.78} roughness={0.28} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      )}
      {/* Inline Pipe Fitting Collar (Tee / Elbow 90° / Cross / Reducer) for extendable pipes */}
      {(itemId === 'pvc_pipe_clean' || itemId === 'pvc_pipe_waste') &&
        element.pipeFitting &&
        element.pipeFitting !== 'straight' && (() => {
          const isVert = itemId === 'pvc_pipe_waste';
          const fit = element.pipeFitting;
          const fitCol = isSelected ? '#7dd3fc' : '#475569';
          const collarLen = Math.max(0.08, r * 3.8);
          return (
            <group name={`pipe-fitting-${fit}`}>
              <mesh position={[isVert ? 0 : 0, 0, 0]} rotation={isVert ? [0, 0, 0] : [0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[r * 1.28, r * 1.28, collarLen, 16]} />
                <meshStandardMaterial color={fitCol} roughness={0.32} metalness={0.14} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
              </mesh>
              {(fit === 'tee' || fit === 'cross') && (
                <mesh position={[0, isVert ? 0 : -r * 1.8, isVert ? r * 1.8 : 0]} rotation={isVert ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
                  <cylinderGeometry args={[r * 1.12, r * 1.12, collarLen * 0.9, 16]} />
                  <meshStandardMaterial color={fitCol} roughness={0.32} metalness={0.14} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
                </mesh>
              )}
              {fit === 'cross' && (
                <mesh position={[0, isVert ? 0 : r * 1.8, isVert ? -r * 1.8 : 0]} rotation={isVert ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
                  <cylinderGeometry args={[r * 1.12, r * 1.12, collarLen * 0.9, 16]} />
                  <meshStandardMaterial color={fitCol} roughness={0.32} metalness={0.14} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
                </mesh>
              )}
              {fit === 'elbow_90' && (
                <mesh position={[isVert ? 0 : w / 2, isVert ? h / 2 : 0, 0]}>
                  <sphereGeometry args={[r * 1.32, 14, 14]} />
                  <meshStandardMaterial color={fitCol} roughness={0.32} metalness={0.14} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
                </mesh>
              )}
            </group>
          );
        })()}
    </group>
  );
}

/**
 * Merender jalur KABEL LISTRIK OTOMATIS (`ELECTRICITY`) + Klem + T-Dus di sepanjang tembok 3D
 */
export function AutoElectricityCables3D({ elements = [], levels = [], isXray = false, concealed = true, hasSelectedElectric = false, clippingPlanes }) {
  const routed = useMemo(() => buildAutoElectricityCables(elements, levels), [elements, levels]);
  // Jika mode Inbow (tersembunyi dalam plafon & tembok) aktif, kabel tersembunyi rapi di tampilan 3D normal,
  // dan langsung terlihat jelas saat Mode X-Ray aktif atau saat item listrik sedang dipilih!
  if (routed.cableSegments.length === 0) return null;
  if (concealed && !isXray && !hasSelectedElectric) return null;
  const cableAlpha = concealed && !isXray ? 0.45 : 1;

  return (
    <group>
      {routed.cableSegments.map((seg, idx) => {
        const dx = seg.b[0] - seg.a[0];
        const dy = seg.b[1] - seg.a[1];
        const dz = seg.b[2] - seg.a[2];
        const mx = (seg.a[0] + seg.b[0]) / 2;
        const my = (seg.a[1] + seg.b[1]) / 2;
        const mz = (seg.a[2] + seg.b[2]) / 2;
        const horiz = Math.hypot(dx, dz);
        const yaw = Math.atan2(-dz, dx);
        const pitch = Math.atan2(dy, Math.max(0.0001, horiz));
        return (
          <mesh key={`ecab-${idx}`} position={[mx, my, mz]} rotation={[0, yaw, pitch]}>
            <boxGeometry args={[seg.len + 0.016, 0.018, 0.018]} />
            <meshStandardMaterial
              color={isXray ? '#facc15' : seg.color}
              emissive={isXray ? '#eab308' : '#000000'}
              emissiveIntensity={isXray ? 0.55 : 0}
              roughness={0.38}
              metalness={0.18}
              transparent={cableAlpha < 1}
              opacity={cableAlpha}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
        );
      })}

      {/* Klem Pipa Kabel */}
      {routed.clamps.map((pos, idx) => (
        <mesh key={`eclm-${idx}`} position={pos}>
          <boxGeometry args={[0.032, 0.032, 0.032]} />
          <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} clippingPlanes={clippingPlanes} />
        </mesh>
      ))}

      {/* Titik T-Dus Sambungan */}
      {routed.tdusPoints.map((pos, idx) => (
        <mesh key={`etd-${idx}`} position={pos}>
          <boxGeometry args={[0.055, 0.055, 0.042]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} clippingPlanes={clippingPlanes} />
        </mesh>
      ))}
    </group>
  );
}
