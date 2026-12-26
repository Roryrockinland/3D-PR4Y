import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges, Html } from '@react-three/drei';
import { buildStairPrimitives } from '../engine/stairGeometry';
import { buildStairwellGuardrailPrimitives } from '../engine/stairwellEngine';

function buildCurvedGlassGeometry(bottomPts, topPts) {
  if (!bottomPts || bottomPts.length < 2) return null;
  const positions = [];
  const pushTri = (a, b, c) => positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  for (let i = 0; i < bottomPts.length - 1; i++) {
    const b0 = bottomPts[i];
    const b1 = bottomPts[i + 1];
    const t0 = topPts[i];
    const t1 = topPts[i + 1];
    pushTri(b0, b1, t1);
    pushTri(b0, t1, t0);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function buildTubeFromPoints(pts, radius = 0.026) {
  if (!pts || pts.length < 2) return null;
  const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const tubularSegs = Math.max(12, Math.min(72, pts.length * 3));
  return new THREE.TubeGeometry(curve, tubularSegs, radius, 8, false);
}

/**
 * Merender 6 Variasi Tangga Arsitektural Multi-Lantai (tangga.jpg) di 3D Viewport
 * lengkap dengan kaca lengkung tempered, handrail pipa mulus, strip lampu LED hangat,
 * serta anatomi besi penyangga & angkur baja saat mode X-Ray aktif.
 */
export default function Stair3DMesh({
  element,
  levels,
  meshColor,
  edgeColor,
  pbrMaps,
  usePbr,
  finalOpacity,
  depthWrite,
  isWireframe,
  isXray,
  isHiddenLine = false,
  showAnatomy = true,
  isSelected,
  clippingPlanes,
}) {
  const { primitives, curves, glassRibbons, anatomyPrimitives, anatomyCurves, metrics } = useMemo(
    () => buildStairPrimitives(element, levels),
    [element, levels]
  );

  const stairwellGuard = useMemo(
    () => buildStairwellGuardrailPrimitives(element, levels),
    [element, levels]
  );

  const tubeGeoms = useMemo(
    () =>
      curves
        .map((c) => ({ role: c.role, geom: buildTubeFromPoints(c.points, c.radius) }))
        .filter((x) => x.geom),
    [curves]
  );

  const glassGeoms = useMemo(
    () => glassRibbons.map((r) => buildCurvedGlassGeometry(r.bottomPts, r.topPts)).filter(Boolean),
    [glassRibbons]
  );

  const anatomyTubeGeoms = useMemo(() => {
    if (!isXray || !showAnatomy) return [];
    return anatomyCurves
      .map((c) => ({ role: c.role, geom: buildTubeFromPoints(c.points, c.radius) }))
      .filter((x) => x.geom);
  }, [isXray, showAnatomy, anatomyCurves]);

  useEffect(() => {
    return () => {
      tubeGeoms.forEach((t) => t.geom.dispose());
      glassGeoms.forEach((g) => g.dispose());
      anatomyTubeGeoms.forEach((t) => t.geom.dispose());
    };
  }, [tubeGeoms, glassGeoms, anatomyTubeGeoms]);

  const shellOpacity = isXray ? Math.min(0.32, finalOpacity + 0.08) : 1;

  const getRoleMaterialProps = (role) => {
    if (isHiddenLine && !isXray) {
      return {
        color: isSelected ? '#93c5fd' : '#f8fafc',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.94,
        metalness: 0,
        opacity: 1,
        transparent: false,
      };
    }
    if (role === 'led') {
      return {
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.1,
        opacity: 1,
        transparent: false,
      };
    }
    if (isXray) {
      const isSteelPart = role === 'hidden_steel' || role === 'metal_core' || role === 'steel_bracket' || role === 'stringer';
      return {
        color: isSteelPart ? '#fbbf24' : '#0ea5e9',
        emissive: isSteelPart ? '#d97706' : '#000000',
        emissiveIntensity: isSteelPart ? 0.55 : 0,
        roughness: 0.35,
        metalness: isSteelPart ? 0.75 : 0.1,
        opacity: isSteelPart ? 0.92 : shellOpacity,
        transparent: !isSteelPart || shellOpacity < 1,
      };
    }
    if (isSelected) {
      return { color: '#3b82f6', roughness: 0.45, metalness: 0.15, opacity: 1, transparent: false };
    }

    // Jika pengguna memilih Cat Warna / Acian Semen / Tekstur PBR khusus pada tangga, terapkan langsung ke badan & anak tangga!
    const hasCustomFinish = Boolean(element.finishMode && element.finishMode !== 'material');
    if (hasCustomFinish && ['wood_tread', 'oak_tread', 'walnut_tread', 'concrete_body', 'concrete_wall', 'landing', 'polished_concrete', 'riser'].includes(role)) {
      return {
        color: meshColor,
        map: usePbr ? pbrMaps.map : null,
        bumpMap: usePbr ? pbrMaps.bumpMap : null,
        bumpScale: usePbr ? pbrMaps.bumpScale : 0,
        roughness: usePbr ? pbrMaps.roughness : 0.55,
        metalness: usePbr ? pbrMaps.metalness : 0.05,
        opacity: 1,
        transparent: false,
      };
    }

    switch (role) {
      case 'wood_tread':
      case 'oak_tread':
        return { color: '#b47842', map: usePbr ? pbrMaps.map : null, bumpMap: usePbr ? pbrMaps.bumpMap : null, bumpScale: usePbr ? pbrMaps.bumpScale : 0, roughness: 0.52, metalness: 0.05, opacity: 1, transparent: false };
      case 'walnut_tread':
        return { color: '#6b3e26', map: usePbr ? pbrMaps.map : null, roughness: 0.48, metalness: 0.06, opacity: 1, transparent: false };
      case 'riser':
        return { color: '#f1f5f9', roughness: 0.7, metalness: 0.02, opacity: 1, transparent: false };
      case 'concrete_body':
      case 'concrete_wall':
      case 'landing':
        return { color: '#cbd5e1', map: usePbr ? pbrMaps.map : null, roughness: 0.72, metalness: 0.05, opacity: 1, transparent: false };
      case 'polished_concrete':
        return { color: '#d6d3d1', roughness: 0.32, metalness: 0.12, opacity: 1, transparent: false };
      case 'stringer':
      case 'hidden_steel':
      case 'metal_core':
      case 'metal_tread':
        return { color: '#475569', roughness: 0.32, metalness: 0.75, opacity: 1, transparent: false };
      case 'handrail':
      case 'steel_post':
      case 'steel_bracket':
        return { color: '#cbd5e1', roughness: 0.2, metalness: 0.88, opacity: 1, transparent: false };
      default:
        return { color: meshColor, roughness: 0.58, metalness: 0.1, opacity: 1, transparent: false };
    }
  };

  return (
    <group>
      {/* 1. Primitif Tangga Utama */}
      {primitives.map((p, idx) => {
        const mp = getRoleMaterialProps(p.role);
        const showEdges = !isXray && p.role !== 'led' && p.role !== 'steel_bracket' && p.role !== 'steel_post';
        return (
          <mesh
            key={`st-p-${idx}`}
            position={p.pos}
            rotation={p.rot}
            castShadow={!isXray && p.role !== 'led'}
            receiveShadow={!isXray}
          >
            {p.shape === 'cylinder' ? (
              <cylinderGeometry args={[p.size[0] / 2, p.size[2] / 2, p.size[1], 18]} />
            ) : (
              <boxGeometry args={p.size} />
            )}
            <meshStandardMaterial
              key={`stmat-${p.role}-${pbrMaps.materialKey}-${usePbr}-${isXray}-${isHiddenLine}`}
              color={mp.color}
              map={mp.map || null}
              bumpMap={mp.bumpMap || null}
              bumpScale={mp.bumpScale || 0}
              emissive={mp.emissive || '#000000'}
              emissiveIntensity={mp.emissiveIntensity || 0}
              roughness={mp.roughness}
              metalness={mp.metalness}
              transparent={mp.transparent}
              opacity={mp.opacity}
              depthWrite={!isXray || mp.opacity > 0.75}
              wireframe={isWireframe}
              clippingPlanes={clippingPlanes}
              side={THREE.DoubleSide}
            />
            {showEdges && <Edges threshold={20} color={isHiddenLine ? (isSelected ? '#2563eb' : '#0f172a') : edgeColor} />}
          </mesh>
        );
      })}

      {/* 2. Kurva Pipa Halus (Handrail Lengkung, Railing Spiral, Spine Baja Tersembunyi) */}
      {tubeGeoms.map((t, idx) => {
        const mp = getRoleMaterialProps(t.role);
        return (
          <mesh key={`st-t-${idx}`} geometry={t.geom} castShadow={!isXray}>
            <meshStandardMaterial
              color={mp.color}
              emissive={mp.emissive || '#000000'}
              emissiveIntensity={mp.emissiveIntensity || 0}
              roughness={mp.roughness}
              metalness={mp.metalness}
              transparent={mp.transparent}
              opacity={mp.opacity}
              wireframe={isWireframe}
              clippingPlanes={clippingPlanes}
            />
          </mesh>
        );
      })}

      {/* 3. Balustrade & Panel Kaca Lengkung Tempered */}
      {glassGeoms.map((g, idx) => (
        <mesh key={`st-g-${idx}`} geometry={g}>
          <meshStandardMaterial
            color={isSelected ? '#60a5fa' : '#bae6fd'}
            transparent
            opacity={isXray ? 0.16 : 0.34}
            roughness={0.08}
            metalness={0.22}
            depthWrite={false}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* 4. Anatomi Besi Penyangga & Tulangan Internal Tangga (Tampil menyala saat Mode X-Ray!) */}
      {isXray && showAnatomy && (
        <group>
          {anatomyPrimitives.map((ap, idx) => {
            const isPrimary = ap.role === 'anatomy_steel';
            return (
              <mesh key={`st-ap-${idx}`} position={ap.pos} rotation={ap.rot}>
                {ap.shape === 'cylinder' ? (
                  <cylinderGeometry args={[ap.size[0] / 2, ap.size[2] / 2, ap.size[1], 12]} />
                ) : (
                  <boxGeometry args={ap.size} />
                )}
                <meshStandardMaterial
                  color={isPrimary ? '#fbbf24' : '#38bdf8'}
                  emissive={isPrimary ? '#f59e0b' : '#0284c7'}
                  emissiveIntensity={0.75}
                  metalness={0.75}
                  roughness={0.22}
                  clippingPlanes={clippingPlanes}
                />
              </mesh>
            );
          })}
          {anatomyTubeGeoms.map((at, idx) => (
            <mesh key={`st-at-${idx}`} geometry={at.geom}>
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#f59e0b"
                emissiveIntensity={0.75}
                metalness={0.8}
                roughness={0.2}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* 5. v27.0: LIST PENUTUP TEPI LUBANG (VOID LINER) & RAILING PENGAMAN KELILING LUBANG LANTAI ATAS */}
      {stairwellGuard.liners.length > 0 && (
        <group>
          {stairwellGuard.liners.map((ln, idx) => (
            <mesh key={`vln-${idx}`} position={ln.pos} receiveShadow={!isXray}>
              <boxGeometry args={ln.size} />
              <meshStandardMaterial
                color={isSelected ? '#38bdf8' : isXray ? '#0284c7' : '#e2e8f0'}
                roughness={0.55}
                transparent={isXray}
                opacity={isXray ? 0.35 : 1}
                wireframe={isWireframe}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}
        </group>
      )}

      {stairwellGuard.rails.length > 0 && (
        <group>
          {stairwellGuard.rails.map((seg, idx) => {
            const isWood = seg.style === 'wood_glass';
            const isBars = seg.style === 'steel_bars';
            const handrailColor = isSelected ? '#60a5fa' : isWood ? '#854d0e' : '#e2e8f0';
            const postColor = isSelected ? '#3b82f6' : isXray ? '#38bdf8' : '#334155';
            return (
              <group key={`vrail-${idx}`}>
                {/* Tiang-tiang Railing Pengaman */}
                {seg.posts.map((pPos, pIdx) => (
                  <mesh key={`vrp-${pIdx}`} position={pPos} castShadow={!isXray}>
                    <boxGeometry args={[0.048, seg.railH, 0.048]} />
                    <meshStandardMaterial
                      color={postColor}
                      metalness={0.78}
                      roughness={0.26}
                      wireframe={isWireframe}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                ))}

                {/* Handrail Pegangan Atas + Plint Kaki Pengaman (Kickplate) */}
                <group position={[seg.mx, seg.yFloor, seg.mz]} rotation={[0, seg.yaw, 0]}>
                  <mesh position={[0, seg.railH, 0]} castShadow={!isXray}>
                    <boxGeometry args={[seg.len + 0.05, 0.055, 0.062]} />
                    <meshStandardMaterial
                      color={handrailColor}
                      metalness={isWood ? 0.08 : 0.85}
                      roughness={isWood ? 0.45 : 0.2}
                      wireframe={isWireframe}
                      clippingPlanes={clippingPlanes}
                    />
                  </mesh>
                  <mesh position={[0, 0.045, 0]}>
                    <boxGeometry args={[seg.len, 0.09, 0.04]} />
                    <meshStandardMaterial color={postColor} metalness={0.6} roughness={0.35} clippingPlanes={clippingPlanes} />
                  </mesh>

                  {isBars ? (
                    /* 3 Batang Pengaman Horizontal Minimalis */
                    [0.28, 0.52, 0.76].map((frac, bi) => (
                      <mesh key={`vbar-${bi}`} position={[0, seg.railH * frac, 0]}>
                        <boxGeometry args={[seg.len, 0.026, 0.026]} />
                        <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.25} clippingPlanes={clippingPlanes} />
                      </mesh>
                    ))
                  ) : (
                    /* Panel Kaca Pengaman Tempered */
                    <mesh position={[0, seg.railH * 0.52, 0]}>
                      <boxGeometry args={[Math.max(0.08, seg.len - 0.04), seg.railH - 0.14, 0.018]} />
                      <meshStandardMaterial
                        color={isSelected ? '#60a5fa' : '#bae6fd'}
                        transparent
                        opacity={isXray ? 0.18 : 0.34}
                        roughness={0.08}
                        metalness={0.22}
                        depthWrite={false}
                        wireframe={isWireframe}
                        clippingPlanes={clippingPlanes}
                      />
                    </mesh>
                  )}
                </group>
              </group>
            );
          })}
        </group>
      )}

      {/* Label Ringkas Tangga saat dipilih */}
      {isSelected && (
        <Html zIndexRange={[5, 0]} position={[0, metrics.dimensions[1] / 2 + 0.55, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-md bg-slate-950/92 border border-amber-400/80 text-[10px] font-mono text-amber-200 whitespace-nowrap shadow-xl">
            <strong>{element.name}</strong> • {metrics.span.baseLevel.id}→{metrics.span.topLevel.id} ({metrics.storyPlans.length} Lt • {metrics.totalSteps} Trap)
          </div>
        </Html>
      )}
    </group>
  );
}
