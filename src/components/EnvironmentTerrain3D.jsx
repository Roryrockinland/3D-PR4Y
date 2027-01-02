import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { useBimStore } from '../store/useBimStore';
import CinemaLandscapeAndWater3D from './CinemaLandscapeAndWater3D';
import { computeSunLighting } from '../engine/environmentEngine';
import { computeSunVector } from './SunPathController';
import { buildRoadStrips } from '../engine/siteLandEngine';
import { markShadowDirty } from '../utils/viewportPerfState';

/**
 * Blank Terrain Default (0 beban saat mode 3D Biasa) + Lampu Studio.
 * Saat mode Cinema / V-Ray aktif:
 * - Menyalakan pencahayaan 3-Mood (Daylight / Golden Hour / Blue Hour) dengan bayangan 2K tight-fit otomatis
 * - Menambahkan Volumetric Atmospheric FogExp2 halus menyatu dengan horizon
 * - Menyalakan soft warm interior bounce light saat Blue Hour (SSS / lit-from-inside feel)
 * - Memasang Sky Dome studio bersih PR4Y Studio & refleksi air kolam planar + caustics (TANPA pohon/klutter)
 */
export default function EnvironmentTerrain3D({
  isCinemaVray = false,
  cinemaMood = null,
  cinemaConfig = null,
  elements = [],
  environmentConfig = null,
  yardSize = 64,
  isXray = false,
  visualStyle = 'shaded',
  graphicsQuality = 'low',
}) {
  const shadowRes = graphicsQuality === 'high' ? 2048 : graphicsQuality === 'medium' ? 1536 : 1024;
  const sunPath = useBimStore((s) => s.sunPath);
  const siteConfig = useBimStore((s) => s.budgetConfig?.siteConfig || null);
  const sunPathActive = Boolean(sunPath?.enabled);
  const sunHourNow = sunPathActive ? Number(sunPath.hour ?? 12) : Number(environmentConfig?.sunHour ?? 12.5);
  const isNight = computeSunLighting(sunHourNow).isNight;
  const effectiveMood = sunPathActive
    ? sunHourNow <= 8.2 || sunHourNow >= 15.8
      ? 'golden'
      : 'daylight'
    : cinemaMood || (isNight ? 'blue_hour' : 'golden');
  const isStructView = cinemaConfig?.workspaceMode === 'structure';
  const isBlueHour = effectiveMood === 'blue_hour' && !isStructView;
  const isDaylight = effectiveMood === 'daylight' && !isStructView;
  const showRichCinemaScene = Boolean(isCinemaVray && !isXray && (visualStyle === 'shaded' || visualStyle === 'rawBrick'));
  const isStandardShaded = Boolean(!isCinemaVray && !isXray && (visualStyle === 'shaded' || visualStyle === 'rawBrick'));

  // Tight-fit dynamic shadow frustum mengikuti ukuran bangunan (resolusi 2048px fokus tajam ke rumah!)
  const shadowBounds = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = 3.2;
    for (const el of elements) {
      if (!el?.position || !el?.dimensions) continue;
      const x = Number(el.position[0]) || 0;
      const y = Number(el.position[1]) || 0;
      const z = Number(el.position[2]) || 0;
      const hw = (Number(el.dimensions[0]) || 1) * 0.5;
      const hh = (Number(el.dimensions[1]) || 1) * 0.5;
      const hd = (Number(el.dimensions[2]) || 1) * 0.5;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
      maxY = Math.max(maxY, y + hh);
    }
    if (!Number.isFinite(minX)) {
      return { cx: 0, cz: 0, halfExtent: 14, centerY: 1.5 };
    }
    const span = Math.max(maxX - minX, maxZ - minZ, 8);
    return {
      cx: (minX + maxX) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      halfExtent: Math.min(42, Math.max(11, span * 0.72 + 5)),
      centerY: Math.max(1.2, maxY * 0.48),
    };
  }, [elements]);

  const baseKeyPos = showRichCinemaScene
    ? isBlueHour
      ? [16, 18, 14]
      : isStructView
      ? [20, 22, 18]
      : isDaylight
      ? [20, 24, 17]
      : [24, 14, 19]
    : [12, 18, 12];

  // Rotate sun azimuth live from SunPathController OR CinemaVrayBar Tune drawer
  const sunVec = sunPathActive ? computeSunVector(sunPath.hour, sunPath.northDeg) : null;
  const azRad = ((Number(cinemaConfig?.sunAzimuth) || 0) * Math.PI) / 180;
  const cosA = Math.cos(azRad);
  const sinA = Math.sin(azRad);
  const keyPos = sunVec
    ? [
        sunVec[0] * 0.85 + shadowBounds.cx,
        Math.max(4.5, sunVec[1] * 0.85),
        sunVec[2] * 0.85 + shadowBounds.cz,
      ]
    : [
        baseKeyPos[0] * cosA - baseKeyPos[2] * sinA + shadowBounds.cx,
        baseKeyPos[1],
        baseKeyPos[0] * sinA + baseKeyPos[2] * cosA + shadowBounds.cz,
      ];
  const fillPos = sunVec
    ? [
        -sunVec[0] * 0.45 + shadowBounds.cx,
        11,
        -sunVec[2] * 0.45 + shadowBounds.cz,
      ]
    : [
        -baseKeyPos[0] * 0.65 * cosA + baseKeyPos[2] * 0.65 * sinA + shadowBounds.cx,
        11,
        -baseKeyPos[0] * 0.65 * sinA - baseKeyPos[2] * 0.65 * cosA + shadowBounds.cz,
      ];

  // Visible Sun Path arc points (only rendered when Sun Path is enabled)
  const sunArcPoints = useMemo(() => {
    if (!sunPathActive) return [];
    const pts = [];
    const r = Math.max(18, shadowBounds.halfExtent * 1.45);
    const northRad = ((Number(sunPath?.northDeg) || 0) * Math.PI) / 180;
    for (let h = 6; h <= 18; h += 0.5) {
      const sv = computeSunVector(h, sunPath?.northDeg || 0);
      const scale = r / 38;
      pts.push([sv[0] * scale + shadowBounds.cx, Math.max(0.5, sv[1] * scale), sv[2] * scale + shadowBounds.cz]);
    }
    void northRad;
    return pts;
  }, [sunPathActive, sunPath?.northDeg, shadowBounds.cx, shadowBounds.cz, shadowBounds.halfExtent]);

  const sunOrbPos = useMemo(() => {
    if (!sunPathActive || !sunVec) return null;
    const r = Math.max(18, shadowBounds.halfExtent * 1.45);
    const scale = r / 38;
    return [sunVec[0] * scale + shadowBounds.cx, Math.max(1.2, sunVec[1] * scale), sunVec[2] * scale + shadowBounds.cz];
  }, [sunPathActive, sunVec, shadowBounds.cx, shadowBounds.cz, shadowBounds.halfExtent]);

  const keyColor = showRichCinemaScene
    ? isBlueHour
      ? '#8cb4ff'
      : isStructView
      ? '#f5f8fc'
      : isDaylight
      ? '#fff5e6'
      : '#ffd4a0'
    : '#fffaf0';

  const keyIntensity = showRichCinemaScene
    ? isBlueHour
      ? 0.95
      : isStructView
      ? 1.55
      : isDaylight
      ? 1.68
      : 1.88
    : 1.35;

  const hemiArgs = showRichCinemaScene
    ? isBlueHour
      ? ['#3b5e9c', '#162033', 0.42]
      : isStructView
      ? ['#c2d7ec', '#526273', 0.58]
      : isDaylight
      ? ['#bdd6f2', '#646970', 0.55]
      : ['#b5cceb', '#695f53', 0.50]
    : ['#f0f9ff', '#334155', 0.75];

  const { scene } = useThree();
  const fogColor = isBlueHour ? '#152440' : isStructView ? '#9bb0c4' : isDaylight ? '#b8c7d6' : '#baa894';
  const fogDensity = Math.max(0, Math.min(0.03, Number(cinemaConfig?.fogDensity ?? (isBlueHour ? 0.008 : 0.005))));

  // #10 Atmospheric Fog: Cinema uses Linear far fog; Standard 3D uses prompt Volumetric FogExp2
  useEffect(() => {
    if (!scene) return;
    if (showRichCinemaScene && fogDensity > 0.0002) {
      const farDist = Math.max(70, Math.min(220, 1.05 / Math.max(0.004, fogDensity)));
      scene.fog = new THREE.Fog(fogColor, 36, farDist);
    } else if (isStandardShaded) {
      scene.fog = new THREE.FogExp2(isNight ? '#0d1424' : '#0f172a', 0.0045);
    } else {
      scene.fog = null;
    }
    return () => {
      if (scene) scene.fog = null;
    };
  }, [scene, showRichCinemaScene, isStandardShaded, isNight, fogColor, fogDensity]);

  const dirLightRef = useRef(null);
  const { gl } = useThree();
  const dirTarget = useMemo(() => new THREE.Object3D(), []);
  const shadowCamFar = Math.max(
    90,
    Math.hypot(keyPos[0] - shadowBounds.cx, keyPos[1], keyPos[2] - shadowBounds.cz) + shadowBounds.halfExtent * 2.6
  );

  // Dispose old shadowMap cleanly whenever resolution changes (fixes mismatched/clipped shadows on High!)
  useEffect(() => {
    const light = dirLightRef.current;
    if (light?.shadow?.map) {
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
    if (gl) gl.shadowMap.needsUpdate = true;
    markShadowDirty();
  }, [shadowRes, showRichCinemaScene, gl]);

  useEffect(() => {
    dirTarget.position.set(shadowBounds.cx, 0, shadowBounds.cz);
    dirTarget.updateMatrixWorld();
    if (dirLightRef.current) {
      dirLightRef.current.target = dirTarget;
      if (dirLightRef.current.shadow?.camera) {
        dirLightRef.current.shadow.camera.far = shadowCamFar;
        dirLightRef.current.shadow.camera.updateProjectionMatrix();
      }
    }
    markShadowDirty();
  }, [shadowBounds.cx, shadowBounds.cz, shadowBounds.halfExtent, keyPos[0], keyPos[1], keyPos[2], shadowRes, shadowCamFar, dirTarget]);

  return (
    <group name="studio-lighting-rig">
      <primitive object={dirTarget} />

      <ambientLight
        intensity={showRichCinemaScene ? (isBlueHour ? 0.16 : isDaylight ? 0.14 : 0.12) : 0.65}
        color={showRichCinemaScene ? (isBlueHour ? '#8fb2eb' : isDaylight ? '#eef3f8' : '#ffe8cc') : '#ffffff'}
      />
      <hemisphereLight args={hemiArgs} />
      <directionalLight
        key={`studio-key-${shadowRes}-${showRichCinemaScene ? 'pro' : 'std'}`}
        ref={dirLightRef}
        position={keyPos}
        intensity={keyIntensity}
        color={keyColor}
        castShadow={showRichCinemaScene || (isStandardShaded && graphicsQuality !== 'low')}
        shadow-mapSize-width={shadowRes}
        shadow-mapSize-height={shadowRes}
        shadow-camera-near={1}
        shadow-camera-far={shadowCamFar}
        shadow-camera-left={-shadowBounds.halfExtent}
        shadow-camera-right={shadowBounds.halfExtent}
        shadow-camera-top={shadowBounds.halfExtent}
        shadow-camera-bottom={-shadowBounds.halfExtent}
        shadow-bias={isStandardShaded ? -0.0005 : -0.00035}
        shadow-normalBias={0.025}
        shadow-radius={isBlueHour ? 3.4 : isDaylight ? 2.2 : 2.8}
      />
      <directionalLight
        position={fillPos}
        intensity={showRichCinemaScene ? (isBlueHour ? 0.38 : isStructView ? 0.42 : isDaylight ? 0.35 : 0.36) : 0.55}
        color={showRichCinemaScene ? (isBlueHour ? '#7aa6e8' : isStructView ? '#9ec0e0' : isDaylight ? '#b0cef0' : '#96bae6') : '#bae6fd'}
      />
      {/* Back-side Rim Light khusus Mode 3D Biasa sesuai prompt (#9) */}
      {isStandardShaded && (
        <directionalLight
          position={[shadowBounds.cx - 16, 10, shadowBounds.cz - 18]}
          intensity={0.62}
          color="#dbeafe"
        />
      )}

      {/* Subtle Ground Bounce Fill (GI look tanpa membakar permukaan jadi putih) */}
      {showRichCinemaScene && !isBlueHour && (
        <directionalLight
          position={[shadowBounds.cx, -12, shadowBounds.cz]}
          intensity={0.14}
          color={isDaylight || isStructView ? '#a5b2c2' : '#c2b29e'}
        />
      )}

      {/* V-Ray Lighting Polish: subtle warm interior bounce light & soft Contact AO Skirt (Enterprise stays superior with Sky PMREM + Theme/Reel/Timelapse!) */}
      {showRichCinemaScene && (
        <pointLight
          position={[shadowBounds.cx, shadowBounds.centerY, shadowBounds.cz]}
          color={isBlueHour ? '#ffb566' : '#ffe4b5'}
          intensity={isBlueHour ? 18 : 3.2}
          distance={Math.max(14, shadowBounds.halfExtent * 1.25)}
          decay={1.85}
        />
      )}
      {/* Soft ContactShadows is already rendered cleanly in RealisticRenderRig.jsx (no hard-edged dark AO square plane) */}

      {showRichCinemaScene && sunPathActive && sunOrbPos && (
        <group name="vray-sun-path-indicator">
          {sunArcPoints.length > 2 && (
            <Line points={sunArcPoints} color="#fbbf24" lineWidth={1.5} dashed dashSize={0.9} gapSize={0.6} transparent opacity={0.55} />
          )}
          <mesh position={sunOrbPos}>
            <sphereGeometry args={[1.15, 24, 24]} />
            <meshBasicMaterial color={effectiveMood === 'golden' ? '#ffd075' : '#fff5b8'} />
          </mesh>
          <mesh position={sunOrbPos}>
            <sphereGeometry args={[2.1, 20, 20]} />
            <meshBasicMaterial color={effectiveMood === 'golden' ? '#fb923c' : '#fde047'} transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </group>
      )}

      {showRichCinemaScene && (
        <CinemaLandscapeAndWater3D
          elements={elements}
          isNight={isBlueHour}
          cinemaMood={effectiveMood}
          isStructMode={isStructView}
          showStudioGrid={cinemaConfig?.showStudioGrid !== false}
          yardSize={yardSize}
        />
      )}

      {/* 3D Land Plot Boundary & Adjacent Road Strip(s) from New Project Blueprint */}
      {!isStructView &&
        siteConfig?.showInViewport !== false &&
        Array.isArray(siteConfig?.points) &&
        siteConfig.points.length >= 3 && (() => {
          const loopPts = [...siteConfig.points, siteConfig.points[0]].map((p) => [p.x, 0.025, p.z]);
          const roads = buildRoadStrips(siteConfig);
          return (
            <group name="project-site-land-and-roads">
              <Line
                points={loopPts}
                color="#34d399"
                lineWidth={2.0}
                dashed
                dashSize={0.55}
                gapSize={0.35}
                transparent
                opacity={0.85}
              />
              {roads.map((r) => (
                <mesh
                  key={`road3d-${r.id}`}
                  position={[r.x, 0.008, r.z]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  receiveShadow
                >
                  <planeGeometry args={[r.w, r.d]} />
                  <meshStandardMaterial color="#1f2937" roughness={0.92} metalness={0.04} />
                </mesh>
              ))}
            </group>
          );
        })()}
    </group>
  );
}
