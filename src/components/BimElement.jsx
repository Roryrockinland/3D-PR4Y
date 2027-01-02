import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { Edges, Html, Line } from '@react-three/drei';
import { useBimStore } from '../store/useBimStore';
import { WALL_CERAMIC_STYLES } from '../engine/wallCeramicEngine';
import { PLINTH_FINISHES } from '../engine/floorPlinthEngine';
import {
  computeFloorLabelDistances,
  computeLevelReferenceWallTopY,
  formatFloorLabelSummary,
} from '../engine/floorLabelEngine';
import { useAiBuildStore } from '../store/useAiBuildStore';
import GlbElementMesh from './GlbElementMesh';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import { buildWallGeometryWithOpenings } from '../engine/wallGeometry';
import { buildParametricRoofGeometry, getRoofLocalCorners, getRoofRidge3DLocalHandles, getLShapeRoofSpec, getUShapeRoofSpec, getTShapeRoofSpec } from '../engine/roofGeometry';
import {
  buildCustomQuadPrismGeometry,
  isPolygonElement,
  isLinearElement,
  isBoxResizeElement,
  getElementLocalCorners,
  getElementTypeLabel,
} from '../engine/elementHandles';
import { calculateElementQuantity } from '../utils/rabCalculator';
import { usePbrMaterialTextures } from '../engine/textureLoader';
import GlbModelMesh from './GlbModelMesh';
import RoofAddonsMesh from './RoofAddonsMesh';
import Stair3DMesh from './Stair3DMesh';
import StructuralAnatomyMesh from './StructuralAnatomyMesh';
import CurvedWall3DMesh from './CurvedWall3DMesh';
import GlassWall3DMesh from './GlassWall3DMesh';
import WallTopRailingMesh from './WallTopRailingMesh';
import { Moulding3DMesh, Electricity3DMesh, PvcPipe3DMesh } from './MouldingAndMepMesh';
import SengRoof3DMesh from './SengRoof3DMesh';
import { computeBuildingCenterXZ, computeElementExplodeOffset } from '../engine/explodeViewEngine';
import { hasWallTopRailing } from '../engine/wallRailingGeometry';
import { isGlassWall } from '../engine/glassWallGeometry';
import CurvedOpening3DMesh from './CurvedOpening3DMesh';
import Ceiling3DMesh from './Ceiling3DMesh';
import Pool3DMesh from './Pool3DMesh';
import { computeSunLighting } from '../engine/environmentEngine';
import { isCurvedWall, sampleWallPointAtOffset, getWallCurveParams } from '../engine/curvedWallGeometry';
import { isCurvedOpeningStyle } from '../engine/curvedOpeningGeometry';
import {
  getStairwellCutoutsForSlab,
  buildSlabGeometryWithStairwellHoles,
  buildStairsCutoutSignature,
} from '../engine/stairwellEngine';
import {
  VRAY_FACADE_PRESETS,
  STRUCTURAL_TYPES,
  computeIndicativeRatios,
  getRatioHeatColor,
} from '../engine/structureAnalytics';

function HostedOpeningMesh({ opening, hostWall, wallHeight, wallColor = null, wallRoughness = 0.72, wallMetalness = 0.04, clippingPlanes, visualStyle, xrayConfig, enablePbr, isClashing, isHidden }) {
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const activeTool = useBimStore((s) => s.activeTool);
  const draggingRoofHandle = useBimStore((s) => s.draggingRoofHandle);
  const startRoofHandleDrag = useBimStore((s) => s.startRoofHandleDrag);
  const selectElement = useBimStore((s) => s.selectElement);
  const handleWallChainClick = useBimStore((s) => s.handleWallChainClick);
  const updateWallChainPreview = useBimStore((s) => s.updateWallChainPreview);
  const materials = useBimStore((s) => s.materials);
  const isCinemaVray = useBimStore((s) => s.renderQualityMode === 'cinema_vray' || s.renderQualityMode === 'enterprise' || Boolean(s.realisticRenderEnabled));
  const cinemaMood = useBimStore((s) =>
    s.renderQualityMode === 'enterprise' && s.enterpriseConfig?.preset === 'twilight'
      ? 'blue_hour'
      : s.cinemaConfig?.mood || 'golden'
  );
  const cinemaShowEdges = useBimStore((s) =>
    s.renderQualityMode === 'enterprise'
      ? Boolean(s.enterpriseConfig?.showEdges)
      : Boolean(s.cinemaConfig?.showEdges)
  );
  const cinemaWorkspaceMode = useBimStore((s) => s.cinemaConfig?.workspaceMode || 'architecture');
  const cinemaShell = useBimStore((s) => s.cinemaConfig?.structureShell || 'transparent');
  const aiBuildHide = useAiBuildStore((s) => s.active && !s.placedIds[opening.id]);

  const isSelected = selectedIds.includes(opening.id) || selectedId === opening.id;
  const isXrayTmp = xrayConfig.enabled || visualStyle === 'xray';
  const isShadedLikeOp = visualStyle === 'shaded' || visualStyle === 'rawBrick';
  const hideForVrayStructShell =
    isCinemaVray && !isXrayTmp && isShadedLikeOp && cinemaWorkspaceMode === 'structure' && cinemaShell === 'hidden';
  const showOpeningEdge = !(isCinemaVray && !isXrayTmp && isShadedLikeOp && !cinemaShowEdges) || isSelected || isClashing;
  const showOpeningHandles = selectedId === opening.id && selectedIds.length <= 1 && activeTool !== 'wall' && activeTool !== 'joinWall' && activeTool !== 'measure' && activeTool !== 'panCanvas';
  const [ow, oh, od] = opening.dimensions;
  const offset = opening.offsetAlongWall ?? 0;
  const sill = opening.sillHeight ?? (opening.type === 'window' ? 0.95 : 0);
  const localY = -wallHeight / 2 + sill + oh / 2;

  const isXray = xrayConfig.enabled || visualStyle === 'xray';
  const showAnatomy = isXray && xrayConfig.showAnatomy !== false;
  const matSpec = materials[opening.material] || materials.wood || { color: '#854d0e' };
  const pbrMaps = usePbrMaterialTextures(matSpec, enablePbr && !isXray && isShadedLikeOp, opening);

  if (isHidden || aiBuildHide || hideForVrayStructShell) return null;

  const baseColor = isSelected
    ? '#3b82f6'
    : isClashing
    ? '#ef4444'
    : isXray
    ? '#38bdf8'
    : visualStyle === 'hiddenLine'
    ? '#f8fafc'
    : pbrMaps.map
    ? '#ffffff'
    : opening.customColor || matSpec.color;

  const isWindowOpening = opening.type === 'window';
  const windowGlassColor = isSelected
    ? '#3b82f6'
    : isClashing
    ? '#ef4444'
    : isXray
    ? '#38bdf8'
    : isCinemaVray && isShadedLikeOp
    ? cinemaMood === 'blue_hour'
      ? '#2b3e57'
      : '#23354a'
    : '#7dd3fc';
  const isWireframe = visualStyle === 'wireframe';
  const opacity = isXray
    ? Math.min(0.45, xrayConfig.opacity + 0.15)
    : isWindowOpening
    ? 0.36
    : matSpec.opacity ?? 1;

  const handleClick = (e) => {
    e.stopPropagation();
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      handleWallChainClick(e.point, hostWall || null, e.shiftKey);
      return;
    }
    selectElement(opening.id, Boolean(e.ctrlKey || e.metaKey), Boolean(e.altKey));
  };

  const handleOpeningMove = (e) => {
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      e.stopPropagation();
      updateWallChainPreview(e.point, hostWall || null, e.shiftKey);
    }
  };

  const frameT = Math.max(0.04, Math.min(0.12, Number(opening.frameThickness) || 0.06));
  const frameColor = isSelected ? '#2563eb' : isXray ? '#0ea5e9' : opening.frameColor || '#334155';
  const doorStyle = opening.doorStyle || 'panel';
  const winStyle = opening.windowStyle || 'casement';
  const openRatio = Math.max(0, Math.min(1, Number(opening.openRatio ?? 0)));
  const isCurvedOp = isCurvedOpeningStyle(opening);
  const hasCustomGlb = Boolean(opening.customGlbId || opening.customGlbUrl);
  const isEmptyOpening =
    (opening.type === 'door' && (doorStyle === 'empty_opening' || doorStyle === 'empty_arch')) ||
    (opening.type === 'window' && winStyle === 'empty_opening');
  const showEmptyTrim = Boolean(opening.showEmptyTrim);

  const wallPt = hostWall && isCurvedWall(hostWall) ? sampleWallPointAtOffset(hostWall, offset) : null;
  const hostWallRadius = hostWall && isCurvedWall(hostWall) ? getWallCurveParams(hostWall).radius : null;
  const localPos = wallPt ? [wallPt.x, localY, wallPt.z] : [offset, localY, 0];
  const localRotY = wallPt ? wallPt.tangentAngle : 0;

  const innerW = Math.max(0.2, ow - frameT * 2);
  const innerH = Math.max(0.2, oh - frameT * (opening.type === 'window' ? 2 : 1));
  const swingDirection = opening.swingDirection === 'inward' ? 'inward' : 'outward';
  const swingSign = swingDirection === 'inward' ? 1 : -1;
  const stdSwing = openRatio * (Math.PI * 0.45);

  return (
    <group position={localPos} rotation={[0, localRotY, 0]} onClick={handleClick} onPointerMove={handleOpeningMove}>
      {hasCustomGlb && (
        <group>
          <GlbElementMesh
            element={opening}
            isSelected={isSelected}
            isXray={isXray}
            isWireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            wallThickness={hostWall?.dimensions?.[2] || od}
            wallColor={wallColor || hostWall?.customColor || hostWall?.color || '#f8fafc'}
            wallRoughness={wallRoughness}
            wallMetalness={wallMetalness}
          />
          {/* Auto-Jamb / Architrave Filler Sleeve — prevents ANY gap around custom GLB doors/windows on resize! */}
          {!isCurvedOp && (() => {
            const wt = (hostWall?.dimensions?.[2] || od) + 0.006;
            const trimT = 0.032;
            const fillerCol = opening.frameColor || '#334155';
            return (
              <group name="auto-glb-jamb-filler" userData={{ noGtao: true }}>
                <mesh position={[0, oh / 2 - trimT * 0.5, 0]}>
                  <boxGeometry args={[ow + 0.04, trimT, wt]} />
                  <meshStandardMaterial color={fillerCol} roughness={0.55} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[-ow / 2 + trimT * 0.5, 0, 0]}>
                  <boxGeometry args={[trimT, oh, wt]} />
                  <meshStandardMaterial color={fillerCol} roughness={0.55} clippingPlanes={clippingPlanes} />
                </mesh>
                <mesh position={[ow / 2 - trimT * 0.5, 0, 0]}>
                  <boxGeometry args={[trimT, oh, wt]} />
                  <meshStandardMaterial color={fillerCol} roughness={0.55} clippingPlanes={clippingPlanes} />
                </mesh>
                {opening.type === 'window' && (
                  <mesh position={[0, -oh / 2 + trimT * 0.5, 0]}>
                    <boxGeometry args={[ow + 0.05, trimT, wt + 0.02]} />
                    <meshStandardMaterial color={fillerCol} roughness={0.55} clippingPlanes={clippingPlanes} />
                  </mesh>
                )}
              </group>
            );
          })()}
        </group>
      )}
      {/* Ceruk Dinding Lengkung / Rak Tanam (`niche_arch`) */}
      {!hasCustomGlb && (doorStyle === 'niche_arch' || winStyle === 'niche_arch') && (() => {
        const shelfCount = Math.max(0, Math.min(5, Number(opening.nicheShelfCount ?? 3)));
        const depthM = Math.max(0.1, Math.min(od - 0.02, Number(opening.nicheDepthM ?? od * 0.85)));
        const backCol = opening.nicheBackColor || wallColor || '#efeae2';
        return (
          <group name="arched-wall-niche">
            {/* Solid back panel closing the recess */}
            <mesh position={[0, 0, -depthM * 0.5 + 0.015]} receiveShadow>
              <boxGeometry args={[ow, oh, 0.03]} />
              <meshStandardMaterial color={backCol} roughness={0.85} clippingPlanes={clippingPlanes} />
            </mesh>
            {/* Floating wooden shelves */}
            {Array.from({ length: shelfCount }).map((_, idx) => {
              const sy = -oh * 0.38 + ((oh * 0.62) * (idx + 1)) / (shelfCount + 1);
              return (
                <mesh key={idx} position={[0, sy, 0]} castShadow receiveShadow>
                  <boxGeometry args={[ow - 0.04, 0.035, depthM]} />
                  <meshStandardMaterial color="#8b5e3c" roughness={0.62} clippingPlanes={clippingPlanes} />
                </mesh>
              );
            })}
            {/* Subtle warm LED strip glow inside arch crown */}
            {opening.nicheLed !== false && (
              <mesh position={[0, oh * 0.36, -depthM * 0.3]}>
                <boxGeometry args={[ow * 0.6, 0.018, 0.018]} />
                <meshBasicMaterial color="#fde68a" />
              </mesh>
            )}
          </group>
        );
      })()}
      {/* v29.0: Pintu Kosong & Jendela Kosong (Lubang Tembus Murni Tanpa Daun & Tanpa Kaca!) */}
      {!hasCustomGlb && isEmptyOpening && (
        <group>
          {/* Hit-box transparan super-tipis agar bukaan kosong tetap mudah diklik untuk digeser/diubah ukuran */}
          <mesh>
            <boxGeometry args={[ow, oh, od * 0.65]} />
            <meshBasicMaterial
              color={isSelected ? '#38bdf8' : '#94a3b8'}
              transparent
              opacity={isSelected ? 0.14 : isXray ? 0.08 : 0.005}
              depthWrite={false}
            />
            {(isSelected || isXray) && <Edges color={isSelected ? '#38bdf8' : '#7dd3fc'} />}
          </mesh>
          {/* Opsional: Lis kusen tipis saja jika diaktifkan pengguna */}
          {showEmptyTrim && doorStyle !== 'empty_arch' && (
            <>
              <mesh position={[0, oh / 2 - 0.02, 0]}>
                <boxGeometry args={[ow, 0.04, od + 0.015]} />
                <meshStandardMaterial color={frameColor} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[-ow / 2 + 0.02, 0, 0]}>
                <boxGeometry args={[0.04, oh, od + 0.015]} />
                <meshStandardMaterial color={frameColor} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              <mesh position={[ow / 2 - 0.02, 0, 0]}>
                <boxGeometry args={[0.04, oh, od + 0.015]} />
                <meshStandardMaterial color={frameColor} roughness={0.5} clippingPlanes={clippingPlanes} />
              </mesh>
              {opening.type === 'window' && (
                <mesh position={[0, -oh / 2 + 0.02, 0]}>
                  <boxGeometry args={[ow, 0.04, od + 0.02]} />
                  <meshStandardMaterial color={frameColor} roughness={0.5} clippingPlanes={clippingPlanes} />
                </mesh>
              )}
            </>
          )}
        </group>
      )}

      {!hasCustomGlb && !isEmptyOpening && isCurvedOp && (
        <CurvedOpening3DMesh
          opening={opening}
          hostWallRadius={hostWallRadius}
          baseColor={baseColor}
          frameColor={frameColor}
          pbrMaps={pbrMaps}
          opacity={opacity}
          isSelected={isSelected}
          isXray={isXray}
          showAnatomy={showAnatomy}
          isWireframe={isWireframe}
          clippingPlanes={clippingPlanes}
        />
      )}

      {!hasCustomGlb && !isEmptyOpening && !isCurvedOp && (
      <>
      {/* Kusen Keliling (Atas, Kiri, Kanan) */}
      <mesh position={[0, oh / 2 - frameT / 2, 0]} castShadow={!isXray && visualStyle !== 'hiddenLine'}>
        <boxGeometry args={[ow, frameT, od]} />
        <meshStandardMaterial color={visualStyle === 'hiddenLine' && !isSelected ? '#e2e8f0' : frameColor} transparent={isXray} opacity={isXray ? 0.65 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
        {visualStyle === 'hiddenLine' && <Edges threshold={15} color="#0f172a" />}
      </mesh>
      <mesh position={[-ow / 2 + frameT / 2, 0, 0]} castShadow={!isXray && visualStyle !== 'hiddenLine'}>
        <boxGeometry args={[frameT, oh, od]} />
        <meshStandardMaterial color={visualStyle === 'hiddenLine' && !isSelected ? '#e2e8f0' : frameColor} transparent={isXray} opacity={isXray ? 0.65 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
        {visualStyle === 'hiddenLine' && <Edges threshold={15} color="#0f172a" />}
      </mesh>
      <mesh position={[ow / 2 - frameT / 2, 0, 0]} castShadow={!isXray && visualStyle !== 'hiddenLine'}>
        <boxGeometry args={[frameT, oh, od]} />
        <meshStandardMaterial color={visualStyle === 'hiddenLine' && !isSelected ? '#e2e8f0' : frameColor} transparent={isXray} opacity={isXray ? 0.65 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
        {visualStyle === 'hiddenLine' && <Edges threshold={15} color="#0f172a" />}
      </mesh>

      {/* --- 4 VARIAN 3D JENDELA --- */}
      {opening.type === 'window' && (
        <>
          {/* Kusen Bawah / Sill */}
          <mesh position={[0, -oh / 2 + frameT / 2, 0]} castShadow={!isXray}>
            <boxGeometry args={[ow + 0.04, frameT * 1.15, od + 0.05]} />
            <meshStandardMaterial color={frameColor} transparent={isXray} opacity={isXray ? 0.65 : 1} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
          </mesh>

          {winStyle === 'louver' ? (
            /* Jendela Jalusi / Louver dengan bilah kisi 3D */
            <group>
              {Array.from({ length: Math.max(4, Math.floor(innerH / 0.11)) }).map((_, idx, arr) => {
                const step = innerH / (arr.length + 1);
                const yPos = -innerH / 2 + step * (idx + 1);
                return (
                  <mesh key={idx} position={[0, yPos, 0]} rotation={[0.48, 0, 0]} castShadow={!isXray}>
                    <boxGeometry args={[innerW, 0.015, od * 0.55]} />
                    <meshStandardMaterial
                      color={isSelected ? '#3b82f6' : '#cbd5e1'}
                      metalness={0.35}
                      roughness={0.35}
                      clippingPlanes={clippingPlanes}
                      wireframe={isWireframe}
                    />
                  </mesh>
                );
              })}
            </group>
          ) : winStyle === 'sliding' ? (
            /* Jendela Geser 2 Panel Overlap (selalu kaca bening tembus pandang!) */
            <group>
              <mesh position={[-innerW / 4 + 0.015, 0, 0.025]}>
                <boxGeometry args={[innerW / 2 + 0.03, innerH, 0.03]} />
                {isCinemaVray && !isXray && isShadedLikeOp ? (
                  <meshPhysicalMaterial
                    color={windowGlassColor}
                    transparent
                    opacity={cinemaMood === 'blue_hour' ? 0.62 : 0.72}
                    depthWrite={false}
                    side={THREE.FrontSide}
                    roughness={0.06}
                    metalness={0.35}
                    reflectivity={0.9}
                    clearcoat={0.85}
                    clearcoatRoughness={0.05}
                    envMapIntensity={1.65}
                    emissive={cinemaMood === 'blue_hour' ? '#ffb969' : '#000000'}
                    emissiveIntensity={cinemaMood === 'blue_hour' ? 0.42 : 0}
                    clippingPlanes={clippingPlanes}
                    wireframe={isWireframe}
                  />
                ) : (
                  <meshStandardMaterial color={windowGlassColor} transparent opacity={visualStyle === 'hiddenLine' ? 0.25 : 0.36} depthWrite={false} roughness={0.08} metalness={0.25} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                )}
                {showOpeningEdge && <Edges color="#475569" />}
              </mesh>
              <mesh position={[innerW / 4 - 0.015, 0, -0.025]}>
                <boxGeometry args={[innerW / 2 + 0.03, innerH, 0.03]} />
                {isCinemaVray && !isXray && isShadedLikeOp ? (
                  <meshPhysicalMaterial
                    color={windowGlassColor}
                    transparent
                    opacity={cinemaMood === 'blue_hour' ? 0.62 : 0.72}
                    depthWrite={false}
                    side={THREE.FrontSide}
                    roughness={0.06}
                    metalness={0.35}
                    reflectivity={0.9}
                    clearcoat={0.85}
                    clearcoatRoughness={0.05}
                    envMapIntensity={1.65}
                    emissive={cinemaMood === 'blue_hour' ? '#ffb969' : '#000000'}
                    emissiveIntensity={cinemaMood === 'blue_hour' ? 0.42 : 0}
                    clippingPlanes={clippingPlanes}
                    wireframe={isWireframe}
                  />
                ) : (
                  <meshStandardMaterial color={windowGlassColor} transparent opacity={visualStyle === 'hiddenLine' ? 0.25 : 0.36} depthWrite={false} roughness={0.08} metalness={0.25} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                )}
                {showOpeningEdge && <Edges color="#475569" />}
              </mesh>
            </group>
          ) : winStyle === 'classicGrid' ? (
            /* Jendela Grid Klasik 6-Kotak (selalu kaca bening tembus pandang!) */
            <group>
              <mesh>
                <boxGeometry args={[innerW, innerH, 0.025]} />
                {isCinemaVray && !isXray && isShadedLikeOp ? (
                  <meshPhysicalMaterial
                    color={windowGlassColor}
                    transparent
                    opacity={cinemaMood === 'blue_hour' ? 0.62 : 0.72}
                    depthWrite={false}
                    side={THREE.FrontSide}
                    roughness={0.06}
                    metalness={0.35}
                    reflectivity={0.9}
                    clearcoat={0.85}
                    clearcoatRoughness={0.05}
                    envMapIntensity={1.65}
                    emissive={cinemaMood === 'blue_hour' ? '#ffb969' : '#000000'}
                    emissiveIntensity={cinemaMood === 'blue_hour' ? 0.42 : 0}
                    clippingPlanes={clippingPlanes}
                    wireframe={isWireframe}
                  />
                ) : (
                  <meshStandardMaterial color={windowGlassColor} transparent opacity={visualStyle === 'hiddenLine' ? 0.25 : 0.36} depthWrite={false} roughness={0.08} metalness={0.22} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
                )}
              </mesh>
              {/* Mullion Vertikal Tengah */}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.04, innerH, od * 0.45]} />
                <meshStandardMaterial color="#e2e8f0" clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              </mesh>
              {/* 2 Transom Horizontal */}
              <mesh position={[0, innerH * 0.18, 0]}>
                <boxGeometry args={[innerW, 0.035, od * 0.45]} />
                <meshStandardMaterial color="#e2e8f0" clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              </mesh>
              <mesh position={[0, -innerH * 0.18, 0]}>
                <boxGeometry args={[innerW, 0.035, od * 0.45]} />
                <meshStandardMaterial color="#e2e8f0" clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              </mesh>
            </group>
          ) : (
            /* Default: Jendela Casement Ganda */
            <group>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.045, innerH, od * 0.5]} />
                <meshStandardMaterial color="#475569" clippingPlanes={clippingPlanes} wireframe={isWireframe} />
              </mesh>
              <mesh>
                <boxGeometry args={[innerW, innerH, 0.03]} />
                {isCinemaVray && !isXray && isShadedLikeOp ? (
                  <meshPhysicalMaterial
                    color={windowGlassColor}
                    transparent
                    opacity={cinemaMood === 'blue_hour' ? 0.62 : 0.72}
                    depthWrite={false}
                    side={THREE.FrontSide}
                    roughness={0.06}
                    metalness={0.35}
                    reflectivity={0.9}
                    clearcoat={0.85}
                    clearcoatRoughness={0.05}
                    envMapIntensity={1.65}
                    emissive={cinemaMood === 'blue_hour' ? '#ffb969' : '#000000'}
                    emissiveIntensity={cinemaMood === 'blue_hour' ? 0.42 : 0}
                    clippingPlanes={clippingPlanes}
                    wireframe={isWireframe}
                  />
                ) : (
                  <meshStandardMaterial
                    color={windowGlassColor}
                    transparent
                    opacity={visualStyle === 'hiddenLine' ? 0.25 : opacity}
                    depthWrite={false}
                    roughness={0.08}
                    metalness={0.25}
                    clippingPlanes={clippingPlanes}
                    wireframe={isWireframe}
                  />
                )}
              </mesh>
            </group>
          )}
        </>
      )}

      {/* --- 4 VARIAN 3D PINTU --- */}
      {opening.type === 'door' && (
        <>
          {doorStyle === 'french' ? (
            /* Pintu Ganda Kaca French Door (dukung Buka Keluar / Buka Ke Dalam) */
            <group>
              {[-1, 1].map((side, idx) => {
                const hingeX = side * (innerW / 2);
                const leafOffset = -side * (innerW / 4);
                const leafRot = side === -1 ? swingSign * stdSwing : -swingSign * stdSwing;
                return (
                  <group key={idx} position={[hingeX, -frameT / 2, 0]} rotation={[0, leafRot, 0]}>
                    <group position={[leafOffset, 0, 0]}>
                      {/* Rangka Daun Kiri/Kanan */}
                      <mesh position={[0, 0, 0]} castShadow={!isXray}>
                        <boxGeometry args={[innerW / 2 - 0.015, innerH, 0.045]} />
                        <meshStandardMaterial
                          color={baseColor}
                          map={pbrMaps.map}
                          transparent={opacity < 1}
                          opacity={opacity}
                          roughness={0.5}
                          clippingPlanes={clippingPlanes}
                          wireframe={isWireframe}
                        />
                        {showOpeningEdge && <Edges color="#0f172a" />}
                      </mesh>
                      {/* Panel Kaca Tengah Daun */}
                      <mesh position={[0, 0.12, 0]}>
                        <boxGeometry args={[innerW / 2 - 0.16, innerH * 0.68, 0.055]} />
                        <meshStandardMaterial color="#38bdf8" transparent opacity={0.42} roughness={0.15} clippingPlanes={clippingPlanes} />
                      </mesh>
                      {/* Handle */}
                      <mesh position={[idx === 0 ? innerW / 4 - 0.08 : -innerW / 4 + 0.08, -0.05, 0.06]}>
                        <cylinderGeometry args={[0.014, 0.014, 0.18, 10]} />
                        <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} clippingPlanes={clippingPlanes} />
                      </mesh>
                    </group>
                  </group>
                );
              })}
            </group>
          ) : doorStyle === 'sliding' ? (
            /* Pintu Geser Aluminium Kaca */
            <group position={[0, -frameT / 2, 0]}>
              <mesh position={[-innerW / 4 + 0.03, 0, 0.03]} castShadow={!isXray}>
                <boxGeometry args={[innerW / 2 + 0.04, innerH, 0.04]} />
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.45} roughness={0.12} metalness={0.3} clippingPlanes={clippingPlanes} />
                {showOpeningEdge && <Edges color="#334155" />}
              </mesh>
              <mesh position={[innerW / 4 - 0.03, 0, -0.03]} castShadow={!isXray}>
                <boxGeometry args={[innerW / 2 + 0.04, innerH, 0.04]} />
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.45} roughness={0.12} metalness={0.3} clippingPlanes={clippingPlanes} />
                {showOpeningEdge && <Edges color="#334155" />}
              </mesh>
              {/* Handle Geser */}
              <mesh position={[0.06, -0.05, 0.065]}>
                <boxGeometry args={[0.025, 0.28, 0.025]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
          ) : doorStyle === 'pivot' ? (
            /* Pintu Pivot Modern Minimalis + Pull Handle Panjang (dukung Buka Keluar / Buka Ke Dalam) */
            <group position={[-innerW * 0.34, -frameT / 2, 0]} rotation={[0, swingSign * stdSwing, 0]}>
            <group position={[innerW * 0.34, 0, 0]}>
              <mesh castShadow={!isXray} receiveShadow={!isXray}>
                <boxGeometry args={[innerW, innerH, 0.06]} />
                <meshStandardMaterial
                  color={baseColor}
                  map={pbrMaps.map}
                  bumpMap={pbrMaps.bumpMap}
                  bumpScale={0.015}
                  transparent={opacity < 1}
                  opacity={opacity}
                  roughness={0.45}
                  clippingPlanes={clippingPlanes}
                  wireframe={isWireframe}
                />
                {showOpeningEdge && <Edges color="#0f172a" />}
              </mesh>
              {/* Strip Kaca Vertikal Modern */}
              <mesh position={[-innerW * 0.26, 0, 0]}>
                <boxGeometry args={[0.14, innerH * 0.82, 0.068]} />
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.5} roughness={0.1} clippingPlanes={clippingPlanes} />
              </mesh>
              {/* Pull Bar Stainless Panjang */}
              <mesh position={[innerW * 0.34, 0, 0.075]}>
                <cylinderGeometry args={[0.016, 0.016, 1.05, 12]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
            </group>
          ) : (
            /* Default: Pintu Panel Kayu Klasik (6-Panel Timbul) + Simulasi Buka Keluar / Dalam */
            <group position={[-innerW / 2, -frameT / 2, 0]} rotation={[0, swingSign * stdSwing, 0]}>
            <group position={[innerW / 2, 0, 0]}>
              <mesh castShadow={!isXray} receiveShadow={!isXray}>
                <boxGeometry args={[innerW, innerH, 0.05]} />
                <meshStandardMaterial
                  color={baseColor}
                  map={pbrMaps.map}
                  bumpMap={pbrMaps.bumpMap}
                  bumpScale={0.02}
                  transparent={opacity < 1}
                  opacity={opacity}
                  roughness={0.55}
                  clippingPlanes={clippingPlanes}
                  wireframe={isWireframe}
                />
                {showOpeningEdge && <Edges threshold={15} color={isSelected ? '#93c5fd' : isXray ? '#38bdf8' : '#0f172a'} />}
              </mesh>
              {/* 6 Panel Ukiran Timbul Depan & Belakang */}
              {[-0.22, 0.22].map((px, ix) =>
                [-0.58, 0.0, 0.56].map((py, iy) => (
                  <mesh key={`${ix}-${iy}`} position={[px * innerW, py * (innerH / 2.05), 0]}>
                    <boxGeometry args={[innerW * 0.34, innerH * 0.22, 0.068]} />
                    <meshStandardMaterial color={baseColor} map={pbrMaps.map} roughness={0.5} clippingPlanes={clippingPlanes} />
                    {showOpeningEdge && <Edges color="#451a03" />}
                  </mesh>
                ))
              )}
              {/* Gagang Kuningan */}
              <mesh position={[innerW / 2 - 0.12, -0.05, 0.06]}>
                <sphereGeometry args={[0.04, 12, 12]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} clippingPlanes={clippingPlanes} />
              </mesh>
            </group>
            </group>
          )}
        </>
      )}

      </>
      )}

      {/* v11.0: Titik Resize & Geser Pintu/Jendela langsung di atas Dinding */}
      {showOpeningHandles && (
        <group>
          {/* Kiri & Kanan (Cyan) -> Resize Lebar Bukaan */}
          {[-ow / 2, ow / 2].map((hx, idx) => (
            <mesh
              key={`opw-${idx}`}
              position={[hx, 0, od / 2 + 0.08]}
              onPointerDown={(e) => {
                e.stopPropagation();
                startRoofHandleDrag(opening.id, 'openingWidth', idx, e.point);
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <boxGeometry args={[0.16, 0.16, 0.16]} />
              <meshBasicMaterial color={draggingRoofHandle?.elementId === opening.id && draggingRoofHandle.kind === 'openingWidth' && draggingRoofHandle.index === idx ? '#10b981' : '#22d3ee'} />
            </mesh>
          ))}
          {/* Atas (Ungu) -> Resize Tinggi Bukaan */}
          <mesh
            position={[0, oh / 2 + 0.08, od / 2 + 0.08]}
            onPointerDown={(e) => {
              e.stopPropagation();
              startRoofHandleDrag(opening.id, 'openingHeight', 0, e.point);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <coneGeometry args={[0.12, 0.22, 12]} />
            <meshBasicMaterial color="#a855f7" />
          </mesh>
          {/* Bawah Tengah (Kuning) -> Geser Pintu/Jendela Sepanjang Dinding */}
          <mesh
            position={[0, -oh / 2 - 0.05, od / 2 + 0.08]}
            onPointerDown={(e) => {
              e.stopPropagation();
              startRoofHandleDrag(opening.id, 'openingSlide', 0, e.point);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <sphereGeometry args={[0.12, 14, 14]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
        </group>
      )}
    </group>
  );
}

function CustomFamilyRenderer({ element, family, isSelected, peerColor, isClashing, clippingPlanes, visualStyle, xrayConfig }) {
  const [w, h, d] = element.dimensions;
  const isWireframe = visualStyle === 'wireframe';
  const isXray = xrayConfig.enabled || visualStyle === 'xray';
  const showAnatomy = isXray && xrayConfig.showAnatomy !== false;
  const isCinemaVray = useBimStore((s) => s.renderQualityMode === 'cinema_vray' || Boolean(s.realisticRenderEnabled));
  const cinemaShowEdges = useBimStore((s) => Boolean(s.cinemaConfig?.showEdges));
  const showFamEdge = !(isCinemaVray && !isXray && (visualStyle === 'shaded' || visualStyle === 'rawBrick') && !cinemaShowEdges) || isSelected || isClashing;

  if (!family || !Array.isArray(family.parts) || family.parts.length === 0) {
    return (
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={isSelected ? '#3b82f6' : '#64748b'} clippingPlanes={clippingPlanes} wireframe={isWireframe} />
        {showFamEdge && <Edges threshold={15} color="#0f172a" />}
      </mesh>
    );
  }

  // Auto-ground seluruh sub-part agar titik paling bawah family selalu menempel 0.00mm di lantai (-h/2)
  let minLocalBottom = Infinity;
  for (const part of family.parts) {
    const pw = Math.max(0.02, part.relSize[0] * w);
    const ph = Math.max(0.02, part.relSize[1] * h);
    const pd = Math.max(0.02, part.relSize[2] * d);
    const py = part.relPos[1] * h;
    const partRot = Array.isArray(part.rot) ? part.rot : [0, 0, 0];
    const isSidewaysZ = Math.abs(Math.sin(partRot[2] || 0)) > 0.7;
    const isSidewaysX = Math.abs(Math.sin(partRot[0] || 0)) > 0.7;
    const effHalfH = isSidewaysZ ? pw / 2 : isSidewaysX ? pd / 2 : ph / 2;
    const bot = py - effHalfH;
    if (Number.isFinite(bot) && bot < minLocalBottom) minLocalBottom = bot;
  }
  const groundShiftY = Number.isFinite(minLocalBottom) ? -h / 2 - minLocalBottom : 0;

  return (
    <group position={[0, groundShiftY, 0]}>
      {family.parts.map((part) => {
        const pw = Math.max(0.02, part.relSize[0] * w);
        const ph = Math.max(0.02, part.relSize[1] * h);
        const pd = Math.max(0.02, part.relSize[2] * d);
        const px = part.relPos[0] * w;
        const py = part.relPos[1] * h;
        const pz = part.relPos[2] * d;

        const color = isSelected
          ? '#3b82f6'
          : isClashing
          ? '#ef4444'
          : isXray
          ? '#818cf8'
          : visualStyle === 'hiddenLine'
          ? '#f1f5f9'
          : part.color || '#64748b';
        const opacity = isXray ? Math.min(0.45, xrayConfig.opacity + 0.12) : part.opacity ?? 1;
        const edgeColor = isSelected ? '#93c5fd' : peerColor || (isXray ? '#a5b4fc' : '#0f172a');

        const partRot = Array.isArray(part.rot) ? part.rot : [0, 0, 0];
        const isTransparentPart = opacity < 1;
        return (
          <mesh
            key={part.id}
            position={[px, py, pz]}
            rotation={partRot}
            renderOrder={isTransparentPart ? 2 : 0}
            castShadow={!isXray && opacity >= 0.8}
            receiveShadow={!isXray}
          >
            {part.shape === 'cylinder' ? (
              <cylinderGeometry args={[pw / 2, pw / 2, ph, 18]} />
            ) : part.shape === 'cone' ? (
              <coneGeometry args={[pw / 2, ph, 18]} />
            ) : part.shape === 'torus' ? (
              <torusGeometry args={[Math.min(pw, ph) * 0.4, Math.max(0.01, Math.min(pw, ph) * 0.12), 12, 24]} />
            ) : (
              <boxGeometry args={[pw, ph, pd]} />
            )}
            <meshStandardMaterial
              color={color}
              transparent={isTransparentPart}
              opacity={opacity}
              depthWrite={!isXray && opacity >= 0.95}
              polygonOffset={isTransparentPart && !isXray}
              polygonOffsetFactor={isTransparentPart && !isXray ? -1 : 0}
              polygonOffsetUnits={isTransparentPart && !isXray ? -1 : 0}
              roughness={isTransparentPart ? Math.max(0.10, part.roughness ?? 0.16) : part.roughness ?? 0.45}
              metalness={part.metalness ?? 0.12}
              envMapIntensity={isTransparentPart ? 1.15 : 0.85}
              wireframe={isWireframe}
              clippingPlanes={clippingPlanes}
              side={isXray ? THREE.DoubleSide : THREE.FrontSide}
            />
            {showFamEdge && <Edges threshold={18} color={edgeColor} />}
          </mesh>
        );
      })}
    </group>
  );
}

export default function BimElement({ element, clippingPlanes }) {
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const families = useBimStore((s) => s.families);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const updateFloorPlacementPreview = useBimStore((s) => s.updateFloorPlacementPreview);
  const selectElement = useBimStore((s) => s.selectElement);
  const activeTool = useBimStore((s) => s.activeTool);
  const addHostedOpeningToWall = useBimStore((s) => s.addHostedOpeningToWall);
  const materials = useBimStore((s) => s.materials);
  const visualStyle = useBimStore((s) => s.visualStyle);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const showRoomLabels = useBimStore((s) => s.showRoomLabels);
  const showElectricityLabels = useBimStore((s) => s.showElectricityLabels);
  const lightsEnabled = useBimStore((s) => s.lightsEnabled);
  const renderQualityMode = useBimStore((s) => s.renderQualityMode);
  const realisticRenderEnabled = useBimStore((s) => Boolean(s.realisticRenderEnabled));
  const sectionCut = useBimStore((s) => s.sectionCut);
const isIndivHidden = useBimStore((s) => Boolean(s.hiddenElementIds?.[element.id] || (element.hostId && s.hiddenElementIds?.[element.hostId])));

  const isLayerLocked = useV36SuiteStore((s) => Boolean(s.lockedTypes[element.type]));
  const isEnterpriseMode = renderQualityMode === 'enterprise';
  const enterprisePreset = useBimStore((s) => s.enterpriseConfig?.preset || 'atelier_day');
  const isCinemaVray = renderQualityMode === 'cinema_vray' || isEnterpriseMode || realisticRenderEnabled;
  const cinemaShowEdges = useBimStore((s) =>
    s.renderQualityMode === 'enterprise'
      ? Boolean(s.enterpriseConfig?.showEdges)
      : Boolean(s.cinemaConfig?.showEdges)
  );
  const cinemaMood = useBimStore((s) =>
    s.renderQualityMode === 'enterprise' && s.enterpriseConfig?.preset === 'twilight'
      ? 'blue_hour'
      : s.cinemaConfig?.mood || 'golden'
  );
  const cinemaWorkspaceMode = useBimStore((s) => s.cinemaConfig?.workspaceMode || 'architecture');
  const cinemaStylePreset = useBimStore((s) => s.cinemaConfig?.stylePreset || 'original');
  const cinemaShell = useBimStore((s) => s.cinemaConfig?.structureShell || 'transparent');
  const cinemaStructView = useBimStore((s) => s.cinemaConfig?.structureView || 'concrete');
  const placePropertyOnWall = useBimStore((s) => s.placePropertyOnWall);
  const placePropertyOnCeiling = useBimStore((s) => s.placePropertyOnCeiling);
  const applySengToRoof = useBimStore((s) => s.applySengToRoof);
  const recordMeasurePoint = useBimStore((s) => s.recordMeasurePoint);
  const anyModalOpen = useBimStore(
    (s) =>
      s.showNewProjectModal ||
      s.showA3ExportModal ||
      s.showRenderModal ||
      s.showSampleAssetsModal ||
      s.showScheduleModal ||
      s.showMaterialPriceModal ||
      s.showFamilyEditorModal ||
      s.showToolsGuideModal ||
      s.showAboutModal ||
      s.showLevelManagerModal
  );
  const environmentConfig = useBimStore((s) => s.environmentConfig);
  const enablePbrTextures = useBimStore((s) => s.enablePbrTextures);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const hiddenElementIds = useBimStore((s) => s.hiddenElementIds);
  const clashes = useBimStore((s) => s.clashes);
  const draggingWall = useBimStore((s) => s.draggingWall);
  const joinWallSourceId = useBimStore((s) => s.joinWallSourceId);
  const startWallDrag = useBimStore((s) => s.startWallDrag);
  const handleWallJoinClick = useBimStore((s) => s.handleWallJoinClick);
  const handleWallChainClick = useBimStore((s) => s.handleWallChainClick);
  const updateWallChainPreview = useBimStore((s) => s.updateWallChainPreview);
  const addElementAtPoint = useBimStore((s) => s.addElementAtPoint);
  const updateRoofPlacementPreview = useBimStore((s) => s.updateRoofPlacementPreview);
  const draggingRoofHandle = useBimStore((s) => s.draggingRoofHandle);
  const startRoofHandleDrag = useBimStore((s) => s.startRoofHandleDrag);

  const isSelected = selectedIds.includes(element.id) || selectedId === element.id;
  const isPrimarySelected = selectedId === element.id && selectedIds.length <= 1;
  const isDraggingThis = draggingWall?.id === element.id || Boolean(draggingWall?.ids?.includes(element.id));
  const isJoinSource = joinWallSourceId === element.id;
  const isClashing = clashes.some((c) => c.elementAId === element.id || c.elementBId === element.id);
  const matSpec = materials[element.material] || materials.concrete || { color: '#94a3b8' };
  const [w, h, d] = element.dimensions;

  const isXray = xrayConfig.enabled || visualStyle === 'xray';
  const isShadedLike = visualStyle === 'shaded' || visualStyle === 'rawBrick';
  const isRawBrickStyle = visualStyle === 'rawBrick';
  const hideCinemaEdges = isCinemaVray && !isXray && isShadedLike && !cinemaShowEdges;
  const showElementEdges = !hideCinemaEdges || isSelected || isClashing || isJoinSource || isDraggingThis;
  const isVrayStructMode = renderQualityMode === 'cinema_vray' && !isXray && isShadedLike && cinemaWorkspaceMode === 'structure';
  const isEnterpriseClay = isEnterpriseMode && !isXray && isShadedLike && !isRawBrickStyle && enterprisePreset === 'studio_clay';
  const isVrayStructElement = STRUCTURAL_TYPES.has(element.type);
  const isVrayRebarMode = isVrayStructMode && cinemaStructView === 'rebar';
  const isVrayRatioMode = isVrayStructMode && cinemaStructView === 'ratio';
  const isExplodedView = Boolean(sectionCut?.enabled && sectionCut?.exploded && (sectionCut?.explodeFactor ?? 0) > 0.01);
  const showAnatomy =
    (isXray && xrayConfig.showAnatomy !== false) ||
    (isExplodedView && sectionCut?.showStructureInExplode !== false) ||
    isVrayRebarMode;
  const isSemiTransparentExplodeShell =
    isExplodedView &&
    Boolean(sectionCut?.semiTransparentShell) &&
    !isXray &&
    ['wall', 'column', 'beam', 'foundation', 'floor'].includes(element.type);
  const isInternalCore =
    element.type === 'column' ||
    element.type === 'beam' ||
    element.type === 'foundation' ||
    element.type === 'pipe' ||
    element.type === 'duct';

  // Compute indicative demand/capacity ratio ONLY in V-Ray Struktur > Rasio mode
  const vrayRatioColor = useMemo(() => {
    if (!isVrayRatioMode || !isVrayStructElement) return null;
    const map = computeIndicativeRatios(elements, levels);
    return getRatioHeatColor(map[element.id] ?? 0.45);
  }, [isVrayRatioMode, isVrayStructElement, elements, levels, element.id]);

  // Non-destructive V-Ray facade style preset (does NOT mutate saved elements or RAB!)
  const vrayFacadeOverride = useMemo(() => {
    if (!isCinemaVray || isXray || !isShadedLike || isRawBrickStyle || isVrayStructMode) return null;
    if (cinemaStylePreset === 'original') return null;
    const preset = VRAY_FACADE_PRESETS[cinemaStylePreset];
    if (!preset) return null;
    if (element.type === 'wall' && !isGlassWall(element)) return preset.wallColor;
    if (element.type === 'roof' || element.type === 'sengRoof') return preset.roofColor;
    if (element.type === 'moulding') return preset.trimColor;
    if (element.type === 'column') return preset.colColor;
    return null;
  }, [isCinemaVray, isXray, isShadedLike, isRawBrickStyle, isVrayStructMode, cinemaStylePreset, element]);

  // Load real PBR texture maps (Poly Haven CC0 / Three.js) with automatic procedural fallback
  const isGlassW = isGlassWall(element);
  const usePbr =
    (enablePbrTextures || (isRawBrickStyle && element.type === 'wall')) &&
    !isXray &&
    isShadedLike &&
    !isEnterpriseClay &&
    element.type !== 'room' &&
    element.type !== 'glbmodel' &&
    element.type !== 'pool' &&
    !isGlassW;
  const pbrElement = useMemo(() => {
    if (isRawBrickStyle && element.type === 'wall' && !isGlassW) {
      return {
        ...element,
        finishMode: 'pbr',
        customColor: null,
        pbrTextureId: element.material === 'hebel' ? 'aci_semen' : 'bata_merah',
      };
    }
    return element;
  }, [isRawBrickStyle, element, isGlassW]);
  const pbrMaps = usePbrMaterialTextures(matSpec, usePbr, pbrElement);

  const hostedOpenings = useMemo(
    () =>
      element.type === 'wall'
        ? elements.filter((e) => e.hostId === element.id && (e.type === 'door' || e.type === 'window'))
        : [],
    [elements, element.id, element.type]
  );

  const isCurved = isCurvedWall(element);

  const wallGeometry = useMemo(() => {
    if (element.type !== 'wall' || isCurved || isGlassW) return null;
    return buildWallGeometryWithOpenings(w, h, d, hostedOpenings, element.miterEnds);
  }, [element.type, isCurved, isGlassW, w, h, d, hostedOpenings, element.miterEnds]);

  const roofLocalCorners = useMemo(() => {
    if (element.type !== 'roof') return null;
    return getRoofLocalCorners(element);
  }, [element]);

  const roofGeometry = useMemo(() => {
    if (element.type !== 'roof') return null;
    return buildParametricRoofGeometry(w, h, d, {
      roofStyle: element.roofStyle || 'hip',
      ridgeAxis: element.ridgeAxis || (w >= d ? 'x' : 'z'),
      corners: roofLocalCorners,
      ridgeHeightStart: element.ridgeHeightStart,
      ridgeHeightEnd: element.ridgeHeightEnd,
      valleyExtendStart: element.valleyExtendStart,
      valleyExtendEnd: element.valleyExtendEnd,
      wingWidthRatio: element.wingWidthRatio,
      wingDepthRatio: element.wingDepthRatio,
    });
  }, [
    element.type,
    w,
    h,
    d,
    element.roofStyle,
    element.ridgeAxis,
    roofLocalCorners,
    element.ridgeHeightStart,
    element.ridgeHeightEnd,
    element.valleyExtendStart,
    element.valleyExtendEnd,
    element.wingWidthRatio,
    element.wingDepthRatio,
  ]);

  const stairsSignature = useMemo(
    () =>
      element.type === 'floor' || element.type === 'ceiling' || element.type === 'room'
        ? buildStairsCutoutSignature(elements, levels)
        : '',
    [element.type, elements, levels]
  );

  const stairCutouts = useMemo(() => {
    if (element.type !== 'floor' && element.type !== 'ceiling' && element.type !== 'room') return [];
    return getStairwellCutoutsForSlab(element, elements, levels);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    element.type,
    element.levelId,
    element.position[0],
    element.position[1],
    element.position[2],
    w,
    h,
    d,
    element.rotation?.[1],
    element.corners,
    stairsSignature,
  ]);

  const quadPrismGeometry = useMemo(() => {
    if (!(element.type === 'floor' || element.type === 'ceiling' || element.type === 'room')) return null;
    if (stairCutouts.length > 0) {
      return buildSlabGeometryWithStairwellHoles(element, stairCutouts);
    }
    if (!Array.isArray(element.corners) || element.corners.length !== 4) return null;
    return buildCustomQuadPrismGeometry(w, h, d, element.corners);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.type, w, h, d, element.corners, stairCutouts]);

  const slabGeomKey =
    (element.type === 'floor' || element.type === 'ceiling' || element.type === 'room')
      ? `slab-${stairCutouts.map((c) => `${c.stairId}:${c.centroidXZ[0]}:${c.centroidXZ[1]}:${c.areaM2}`).join('|')}-${Array.isArray(element.corners) ? 'c' : 'b'}`
      : 'std';

  const rabInfo = useMemo(
    () => calculateElementQuantity(element, elements, materials, families, levels),
    [element, elements, materials, families, levels]
  );

  useEffect(() => {
    return () => {
      if (wallGeometry) wallGeometry.dispose();
    };
  }, [wallGeometry]);

  useEffect(() => {
    return () => {
      if (roofGeometry) roofGeometry.dispose();
    };
  }, [roofGeometry]);

  useEffect(() => {
    return () => {
      if (quadPrismGeometry) quadPrismGeometry.dispose();
    };
  }, [quadPrismGeometry]);

  const buildingCenter = useMemo(() => computeBuildingCenterXZ(elements), [elements]);
  const explodeInfo = useMemo(
    () => computeElementExplodeOffset(element, sectionCut, levels, buildingCenter),
    [element, sectionCut, levels, buildingCenter]
  );

  if (element.hostId) return null;
  if (hiddenSegments[element.type]) return null;

  const handlePointerDown = (e) => {
    if (!element.hostId && activeTool === 'moveWall') {
      // v33.1: Hanya objek yang SUDAH terpilih yang dapat digeser! Elemen lain dibiarkan tembus raycast.
      if (!isSelected || isLayerLocked) return;
      e.stopPropagation();
      startWallDrag(element.id, e.point);
    }
  };

  const resolveWallDrawPoint = (e) => {
    if ((element.type === 'roof' || element.type === 'ceiling') && e.ray) {
      const lvlObj = levels.find((l) => l.id === useBimStore.getState().activeLevel) || levels[0];
      const planeY = lvlObj?.elevation ?? 0;
      const hit = new THREE.Vector3();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      if (e.ray.intersectPlane(plane, hit)) return hit;
    }
    return e.point;
  };

  const handlePointerMove = (e) => {
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      e.stopPropagation();
      updateWallChainPreview(resolveWallDrawPoint(e), element.type === 'wall' ? element : null, e.shiftKey);
      return;
    }
    if ((activeTool === 'roof' || activeTool === 'sengRoof') && (element.type === 'floor' || element.type === 'room' || element.type === 'ceiling' || element.type === 'foundation')) {
      e.stopPropagation();
      updateRoofPlacementPreview(e.point);
      return;
    }
    if (activeTool === 'floor' && (element.type === 'room' || element.type === 'foundation')) {
      e.stopPropagation();
      updateFloorPlacementPreview(e.point);
    }
  };

  const handleClick = (e) => {
    e.stopPropagation();
    if (activeTool === 'measure') {
      recordMeasurePoint(e.point);
      return;
    }
    if (activeTool === 'panCanvas' || activeTool === 'pool' || activeTool === 'wallShape') return;
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      handleWallChainClick(resolveWallDrawPoint(e), element.type === 'wall' ? element : null, e.shiftKey);
      return;
    }
    if ((activeTool === 'roof' || activeTool === 'sengRoof') && (element.type === 'floor' || element.type === 'room' || element.type === 'ceiling' || element.type === 'foundation')) {
      addElementAtPoint(e.point);
      return;
    }
    if (activeTool === 'floor' && (element.type === 'room' || element.type === 'foundation')) {
      addElementAtPoint(e.point);
      return;
    }
    if (activeTool === 'ceiling' && (element.type === 'floor' || element.type === 'room' || element.type === 'foundation')) {
      addElementAtPoint(e.point);
      return;
    }
    if (activeTool === 'moveWall') {
      // Tetap kunci pilihan pada objek sebelumnya — jangan berpindah ke elemen lain yang tidak sengaja terklik!
      return;
    }
    if (activeTool === 'joinWall') {
      handleWallJoinClick(element.id);
      return;
    }
    if ((element.type === 'roof' || element.type === 'sengRoof') && activeTool === 'sengRoof') {
      applySengToRoof(element.id);
      return;
    }
    if ((element.type === 'ceiling' || element.type === 'floor' || element.type === 'room') && activeTool === 'electricity') {
      const ce = element.type === 'ceiling' ? element : elements.find((el) => el.type === 'ceiling' && el.levelId === element.levelId) || null;
      placePropertyOnCeiling(ce, e.point);
      return;
    }
    if (element.type === 'wall' && (activeTool === 'moulding' || activeTool === 'electricity' || activeTool === 'pvcPipe')) {
      placePropertyOnWall(element, e.point);
      return;
    }
    if (element.type === 'wall' && (activeTool === 'door' || activeTool === 'window')) {
      addHostedOpeningToWall(element, e.point);
      return;
    }
    selectElement(element.id, Boolean(e.ctrlKey || e.metaKey), Boolean(e.altKey));
  };

  const meshColor = isJoinSource
    ? '#10b981'
    : isDraggingThis
    ? '#f59e0b'
    : isSelected
    ? '#3b82f6'
    : isClashing
    ? '#ef4444'
    : vrayRatioColor
    ? vrayRatioColor
    : vrayFacadeOverride
    ? vrayFacadeOverride
    : isEnterpriseClay && !isGlassWall(element) && element.type !== 'pool' && element.type !== 'room'
    ? element.type === 'roof' || element.type === 'sengRoof'
      ? '#c8c3b9'
      : '#ece8e0'
    : isXray
    ? isInternalCore
      ? element.type === 'pipe'
        ? '#00e5ff'
        : element.type === 'duct'
        ? '#d946ef'
        : element.type === 'beam'
        ? '#f97316'
        : element.type === 'foundation'
        ? '#a8a29e'
        : '#fbbf24'
      : '#0ea5e9'
    : visualStyle === 'hiddenLine'
    ? '#f1f5f9'
    : pbrMaps.map
    ? '#ffffff'
    : element.customColor || pbrMaps.solidColor || matSpec.color;

  const isWireframe = visualStyle === 'wireframe';
  const vrayNonStructShell = isVrayStructMode && !isVrayStructElement;
  const finalOpacity =
    vrayNonStructShell
      ? 0.14
      : isVrayRebarMode && isVrayStructElement
      ? 0.28
      : isVrayStructMode && cinemaStructView === 'load_path' && isVrayStructElement
      ? 0.42
      : element.type === 'room'
      ? element.showAsRealSlab
        ? 1.0
        : isSelected
        ? 0.4
        : 0.22
      : isXray
      ? isInternalCore
        ? showAnatomy && (element.type === 'column' || element.type === 'beam' || element.type === 'foundation')
          ? Math.min(0.32, xrayConfig.opacity + 0.12)
          : 0.92
        : xrayConfig.opacity
      : matSpec.opacity ?? 1;

  const depthWrite = !(
    vrayNonStructShell ||
    (isVrayRebarMode && isVrayStructElement) ||
    (isVrayStructMode && cinemaStructView === 'load_path' && isVrayStructElement) ||
    (element.type === 'room' && !element.showAsRealSlab) ||
    (isXray && (!isInternalCore || (showAnatomy && (element.type === 'column' || element.type === 'beam' || element.type === 'foundation'))))
  );

  const edgeColor = isJoinSource
    ? '#6ee7b7'
    : isDraggingThis
    ? '#fde68a'
    : isSelected
    ? '#93c5fd'
    : isClashing
    ? '#fca5a5'
    : element.type === 'room'
    ? '#10b981'
    : isXray
    ? isInternalCore
      ? '#fef08a'
      : '#38bdf8'
    : '#0f172a';

  const labelMode = xrayConfig.labelMode || 'ringkas'; // 'off' | 'ringkas' | 'all'
  const showFloatingCostBadge =
    isXray &&
    xrayConfig.showCostLabels &&
    labelMode !== 'off' &&
    (labelMode === 'all' ? (isSelected || element.type !== 'floor') : (isSelected || element.type === 'roof' || element.type === 'room'));
  const renderPosition = explodeInfo.active
    ? [
        element.position[0] + explodeInfo.offset[0],
        element.position[1] + explodeInfo.offset[1],
        element.position[2] + explodeInfo.offset[2],
      ]
    : element.position;
  const isFloorSloped =
    element.type === 'floor' &&
    (Math.abs(Number(element.slopeXDeg) || 0) > 0.01 ||
      Math.abs(Number(element.slopeZDeg) || 0) > 0.01 ||
      Math.abs(Number(element.rotation?.[0]) || 0) > 0.001 ||
      Math.abs(Number(element.rotation?.[2]) || 0) > 0.001);
  const renderRotation =
    element.type === 'floor' && (element.slopeXDeg !== undefined || element.slopeZDeg !== undefined)
      ? [
          ((-Number(element.slopeZDeg) || 0) * Math.PI) / 180,
          Number(element.rotation?.[1]) || 0,
          ((Number(element.slopeXDeg) || 0) * Math.PI) / 180,
        ]
      : element.rotation;
  const effectiveOpacity = isSemiTransparentExplodeShell ? Math.min(finalOpacity, 0.58) : finalOpacity;
  const effectiveDepthWrite = isSemiTransparentExplodeShell ? false : depthWrite;

  // Gunakan Precision 3D Roof Engine (Limas 45° / Pelana / Miring Depan + Rangka) untuk semua atap standar (Genteng & Seng)!
  const usePrecisionRoofMesh =
    element.type === 'roof' &&
    !element.corners &&
    element.roofStyle !== 'flat' &&
    element.roofStyle !== 'dome' &&
    element.roofStyle !== 'l_hip' &&
    element.roofStyle !== 'l_gable' &&
    element.roofStyle !== 'u_hip' &&
    element.roofStyle !== 't_hip' &&
    (element.roofCoveringType === 'seng' || ['hip', 'gable', 'shed'].includes(element.roofStyle || 'hip'));

  if (isIndivHidden) return null;
  if (element.type === 'room' && !showRoomLabels && !element.showAsRealSlab) return null;
  if (vrayNonStructShell && cinemaShell === 'hidden' && element.type !== 'pool') return null;

  return (
    <group position={renderPosition} rotation={renderRotation} onClick={handleClick} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove}>
      {element.type === 'glbmodel' && (
        <GlbModelMesh
          elementId={element.id}
          url={element.glbUrl}
          customGlbId={element.customGlbId || ''}
          modelFormat={element.modelFormat || 'glb'}
          customColor={element.customColor || null}
          dimensions={element.dimensions}
          isSelected={isSelected}
          isClashing={isClashing}
          isXray={isXray}
          xrayOpacity={xrayConfig.opacity}
          visualStyle={visualStyle}
          clippingPlanes={clippingPlanes}
          fallbackColor={element.previewColor || '#38bdf8'}
          glbAnimPlaying={Boolean(element.glbAnimPlaying)}
          glbAnimIndex={element.glbAnimIndex ?? 0}
          glbAnimResetToken={element.glbAnimResetToken ?? 0}
          glbAnimSpeed={element.glbAnimSpeed ?? 1}
          openRatio={typeof element.openRatio === 'number' ? element.openRatio : null}
          swingDirection={element.swingDirection || 'outward'}
        />
      )}

      {element.type === 'wall' && (
        <>
          {isGlassW ? (
            <GlassWall3DMesh
              element={element}
              hostedOpenings={hostedOpenings}
              edgeColor={edgeColor}
              isWireframe={isWireframe}
              isXray={isXray}
              isSelected={isSelected}
              isClashing={isClashing}
              clippingPlanes={clippingPlanes}
            />
          ) : isCurved ? (
            <CurvedWall3DMesh
              element={element}
              hostedOpenings={hostedOpenings}
              meshColor={meshColor}
              edgeColor={edgeColor}
              pbrMaps={pbrMaps}
              usePbr={usePbr}
              finalOpacity={finalOpacity}
              depthWrite={depthWrite}
              isWireframe={isWireframe}
              isXray={isXray}
              isSelected={isSelected}
              clippingPlanes={clippingPlanes}
            />
          ) : wallGeometry ? (
          <mesh geometry={wallGeometry} castShadow={!isXray} receiveShadow={!isXray}>
            <meshStandardMaterial
              key={`wmat-${pbrMaps.materialKey}-${usePbr}-${isXray}`}
              color={meshColor}
              map={usePbr ? pbrMaps.map : null}
              normalMap={usePbr ? pbrMaps.normalMap : null}
              normalScale={usePbr ? pbrMaps.normalScale : undefined}
              bumpMap={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpMap : null}
              bumpScale={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpScale : 0}
              roughnessMap={usePbr ? pbrMaps.roughnessMap : null}
              transparent={effectiveOpacity < 1}
              opacity={effectiveOpacity}
              depthWrite={effectiveDepthWrite}
              roughness={usePbr ? pbrMaps.roughness : 0.72}
              metalness={usePbr ? pbrMaps.metalness : 0.04}
              envMapIntensity={isCinemaVray ? 1.18 : 0.65}
              polygonOffset
              polygonOffsetFactor={1}
              polygonOffsetUnits={1}
              wireframe={isWireframe}
              clippingPlanes={clippingPlanes}
              side={THREE.DoubleSide}
            />
            {showElementEdges && !hostedOpenings.some((op) => Boolean(op.customGlbId || op.customGlbUrl)) && (
              <Edges threshold={15} color={edgeColor} />
            )}
          </mesh>
          ) : null}

          {/* v29.0: Railing / Pagar Besi di Atas Tembok (6 Variasi — Lurus & Melengkung!) */}
          {hasWallTopRailing(element) && (
            <WallTopRailingMesh
              wall={element}
              isSelected={isSelected}
              isXray={isXray}
              isWireframe={isWireframe}
              clippingPlanes={clippingPlanes}
            />
          )}

          {/* Wall Ceramic / Wainscot / Backsplash Overlay (+4mm off face, zero z-fighting, optional top trim!) */}
          {element.wallCeramic?.enabled && !isXray && !isWireframe && (() => {
            const wc = element.wallCeramic;
            const cStyle = WALL_CERAMIC_STYLES.find((s) => s.id === wc.tileId) || WALL_CERAMIC_STYLES[0];
            const startY = Math.max(0, Math.min(h - 0.1, Number(wc.startYM) || 0));
            const effH = Math.max(0.1, Math.min(h - startY, Number(wc.heightM) || 1.2));
            const cy = -h * 0.5 + startY + effH * 0.5;
            const sides = wc.side === 'both' ? [1, -1] : wc.side === 'back' ? [-1] : [1];
            const trimColor = wc.trimColor || '#111827';
            const showTrim = wc.showTopTrim !== false && startY + effH < h - 0.05;
            return (
              <group name="wall-ceramic-overlay">
                {sides.map((s) => (
                  <group key={s} position={[0, 0, s * (d * 0.5 + 0.005)]}>
                    <mesh position={[0, cy, 0]} receiveShadow>
                      <boxGeometry args={[w, effH, 0.006]} />
                      <meshStandardMaterial
                        color={cStyle.color}
                        roughness={0.28}
                        metalness={0.04}
                        polygonOffset
                        polygonOffsetFactor={-1}
                        polygonOffsetUnits={-1}
                        clippingPlanes={clippingPlanes}
                      />
                    </mesh>
                    {showTrim && (
                      <mesh position={[0, -h * 0.5 + startY + effH + 0.008, s * 0.006]}>
                        <boxGeometry args={[w + 0.01, 0.018, 0.018]} />
                        <meshStandardMaterial color={trimColor} roughness={0.35} metalness={0.5} clippingPlanes={clippingPlanes} />
                      </mesh>
                    )}
                  </group>
                ))}
              </group>
            );
          })()}

          {hostedOpenings.map((op) => (
            <HostedOpeningMesh
              key={op.id}
              opening={op}
              hostWall={element}
              wallHeight={h}
              wallColor={meshColor}
              wallRoughness={usePbr ? pbrMaps.roughness : 0.72}
              wallMetalness={usePbr ? pbrMaps.metalness : 0.04}
              clippingPlanes={clippingPlanes}
              visualStyle={visualStyle}
              xrayConfig={xrayConfig}
              enablePbr={enablePbrTextures}
              isHidden={Boolean(hiddenSegments[op.type] || hiddenElementIds[op.id])}
              isClashing={clashes.some((c) => c.elementAId === op.id || c.elementBId === op.id)}
            />
          ))}
        </>
      )}

      {element.type === 'roof' && usePrecisionRoofMesh && (
        <group>
          <SengRoof3DMesh
            element={element}
            isSelected={isSelected}
            isXray={isXray}
            isHiddenLine={visualStyle === 'hiddenLine' && !isXray}
            isWireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            explodeCoverExtraY={explodeInfo.roofCoverExtraY}
            forceShowFrame={isExplodedView && sectionCut?.showStructureInExplode !== false}
          />
          <group position={[0, explodeInfo.roofCoverExtraY, 0]}>
            <RoofAddonsMesh
              element={element}
              clippingPlanes={clippingPlanes}
              visualStyle={visualStyle}
              isXray={isXray}
            />
          </group>
        </group>
      )}

      {element.type === 'roof' && !usePrecisionRoofMesh && roofGeometry && (
        <group position={[0, explodeInfo.roofCoverExtraY, 0]}>
          <mesh geometry={roofGeometry} castShadow={!isXray} receiveShadow={!isXray}>
            <meshStandardMaterial
              key={`rmat-${pbrMaps.materialKey}-${usePbr}-${isXray}`}
              color={element.roofStyle === 'flat' && !isXray && visualStyle !== 'hiddenLine' ? '#999999' : meshColor}
              map={element.roofStyle !== 'flat' && usePbr ? pbrMaps.map : null}
              normalMap={element.roofStyle !== 'flat' && usePbr ? pbrMaps.normalMap : null}
              normalScale={element.roofStyle !== 'flat' && usePbr ? pbrMaps.normalScale : undefined}
              bumpMap={element.roofStyle !== 'flat' && usePbr && !pbrMaps.normalMap ? pbrMaps.bumpMap : null}
              bumpScale={element.roofStyle !== 'flat' && usePbr && !pbrMaps.normalMap ? pbrMaps.bumpScale : 0}
              roughnessMap={element.roofStyle !== 'flat' && usePbr ? pbrMaps.roughnessMap : null}
              transparent={finalOpacity < 1}
              opacity={finalOpacity}
              depthWrite={depthWrite}
              roughness={element.roofStyle === 'flat' ? 0.9 : usePbr ? pbrMaps.roughness : 0.62}
              metalness={element.roofStyle === 'flat' ? 0 : usePbr ? pbrMaps.metalness : 0.05}
              envMapIntensity={isCinemaVray ? 1.25 : 0.65}
              wireframe={isWireframe}
              clippingPlanes={clippingPlanes}
              side={THREE.DoubleSide}
            />
            {showElementEdges && <Edges threshold={12} color={edgeColor} />}
          </mesh>
          <RoofAddonsMesh
            element={element}
            clippingPlanes={clippingPlanes}
            visualStyle={visualStyle}
            isXray={isXray}
            showAnatomy={showAnatomy}
          />
          {['l_hip', 'l_gable', 'u_hip', 't_hip'].includes(element.roofStyle) && (() => {
            const opts = {
              roofStyle: element.roofStyle,
              wingWidthRatio: element.wingWidthRatio,
              wingDepthRatio: element.wingDepthRatio,
            };
            const spec =
              element.roofStyle === 'u_hip'
                ? getUShapeRoofSpec(w, h, d, opts)
                : element.roofStyle === 't_hip'
                ? getTShapeRoofSpec(w, h, d, opts)
                : getLShapeRoofSpec(w, h, d, opts);
            const valleys = spec.valleySegments || (spec.valleySegment ? [spec.valleySegment] : []);
            const renderBeam = (a, b, key, color, radius = 0.085, yOff = 0.025) => {
              const va = new THREE.Vector3(...a);
              const vb = new THREE.Vector3(...b);
              const len = va.distanceTo(vb);
              if (len < 0.05) return null;
              const mid = va.clone().add(vb).multiplyScalar(0.5);
              const dir = vb.clone().sub(va).normalize();
              const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
              return (
                <mesh key={key} position={[mid.x, mid.y + yOff, mid.z]} quaternion={quat} castShadow={!isXray}>
                  <cylinderGeometry args={[radius * 0.72, radius, len, 6]} />
                  <meshStandardMaterial color={color} roughness={0.45} metalness={0.18} />
                </mesh>
              );
            };
            const capColor = isXray ? '#38bdf8' : '#7c2d12';
            const valleyColor = isXray ? '#22d3ee' : '#64748b';
            return (
              <group name="multi-wing-nok-and-valley">
                {spec.ridgeSegments.map(([a, b], i) => renderBeam(a, b, `lrid-${i}`, capColor, 0.1, 0.03))}
                {spec.hipSegments.map(([a, b], i) => renderBeam(a, b, `lhip-${i}`, capColor, 0.082, 0.025))}
                {valleys.map(([a, b], i) => renderBeam(a, b, `lval-${i}`, valleyColor, 0.042, 0.01))}
                {spec.nokCaps.map((cap, i) => (
                  <mesh key={`lnok-${i}`} position={[cap.pos[0], cap.pos[1] + 0.05, cap.pos[2]]} castShadow={!isXray}>
                    <sphereGeometry args={[0.135, 10, 8]} />
                    <meshStandardMaterial color={capColor} roughness={0.42} metalness={0.15} />
                  </mesh>
                ))}
              </group>
            );
          })()}
        </group>
      )}

      {element.type === 'ceiling' && (
        <Ceiling3DMesh
          element={element}
          quadPrismGeometry={quadPrismGeometry}
          stairCutouts={stairCutouts}
          meshColor={meshColor}
          edgeColor={edgeColor}
          pbrMaps={pbrMaps}
          usePbr={usePbr}
          finalOpacity={finalOpacity}
          depthWrite={depthWrite}
          isWireframe={isWireframe}
          isXray={isXray}
          isHiddenLine={visualStyle === 'hiddenLine' && !isXray}
          isSelected={isSelected}
          lightsOn={lightsEnabled && visualStyle !== 'hiddenLine'}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'pool' && (
        <Pool3DMesh
          element={element}
          isSelected={isSelected}
          isXray={isXray}
          isWireframe={isWireframe}
          lightsOn={(isCinemaVray && cinemaMood === 'blue_hour') || computeSunLighting(environmentConfig?.sunHour ?? 12.5).lightsOn}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'stair' && (
        <Stair3DMesh
          element={element}
          levels={levels}
          meshColor={meshColor}
          edgeColor={edgeColor}
          pbrMaps={pbrMaps}
          usePbr={usePbr}
          finalOpacity={finalOpacity}
          depthWrite={depthWrite}
          isWireframe={isWireframe}
          isXray={isXray}
          isHiddenLine={visualStyle === 'hiddenLine' && !isXray}
          showAnatomy={showAnatomy}
          isSelected={isSelected}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'family' && (element.customGlbId || element.customGlbUrl) && (
        <GlbElementMesh element={element} isSelected={isSelected} isXray={isXray} isWireframe={isWireframe} clippingPlanes={clippingPlanes} />
      )}
      {element.type === 'family' && !(element.customGlbId || element.customGlbUrl) && (
        <CustomFamilyRenderer
          element={element}
          family={families.find((f) => f.id === element.familyId)}
          isSelected={isSelected}
          isClashing={isClashing}
          clippingPlanes={clippingPlanes}
          visualStyle={visualStyle}
          xrayConfig={xrayConfig}
        />
      )}

      {element.type === 'moulding' && (
        <Moulding3DMesh
          element={element}
          isSelected={isSelected}
          isXray={isXray}
          isWireframe={isWireframe}
          lightsOn={lightsEnabled}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'electricity' && (
        <Electricity3DMesh
          element={element}
          isSelected={isSelected}
          isXray={isXray}
          isWireframe={isWireframe}
          lightsOn={lightsEnabled && visualStyle !== 'hiddenLine'}
          anyModalOpen={anyModalOpen}
          showLabel={showElectricityLabels !== false}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'pvcPipe' && (
        <PvcPipe3DMesh
          element={element}
          isSelected={isSelected}
          isXray={isXray}
          isWireframe={isWireframe}
          clippingPlanes={clippingPlanes}
        />
      )}

      {element.type === 'sengRoof' && (
        <SengRoof3DMesh
          element={element}
          isSelected={isSelected}
          isXray={isXray}
          isWireframe={isWireframe}
          clippingPlanes={clippingPlanes}
          explodeCoverExtraY={explodeInfo.roofCoverExtraY}
          forceShowFrame={isExplodedView && sectionCut?.showStructureInExplode !== false}
        />
      )}

      {element.type === 'pipe' && (
        <mesh castShadow={!isXray} receiveShadow={!isXray} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[h / 2, h / 2, w, 16]} />
          <meshStandardMaterial
            color={meshColor}
            emissive={isXray ? '#0284c7' : '#000000'}
            emissiveIntensity={isXray ? 0.35 : 0}
            roughness={0.3}
            metalness={0.2}
            wireframe={isWireframe}
            clippingPlanes={clippingPlanes}
            side={THREE.DoubleSide}
          />
            {showElementEdges && <Edges threshold={25} color={edgeColor} />}
        </mesh>
      )}

      {element.type !== 'wall' &&
        element.type !== 'roof' &&
        element.type !== 'pipe' &&
        element.type !== 'pool' &&
        element.type !== 'ceiling' &&
        element.type !== 'stair' &&
        element.type !== 'family' &&
        element.type !== 'moulding' &&
        element.type !== 'electricity' &&
        element.type !== 'pvcPipe' &&
        element.type !== 'sengRoof' &&
        element.type !== 'glbmodel' &&
        !(hideCinemaEdges && element.type === 'room' && !isSelected) && (
          <mesh
            key={slabGeomKey}
            geometry={quadPrismGeometry || undefined}
            castShadow={!isXray && element.type !== 'room' && (element.type !== 'floor' || isFloorSloped)}
            receiveShadow={!isXray && element.type !== 'room'}
            renderOrder={element.type === 'room' ? 1 : 0}
          >
            {!quadPrismGeometry && (
              <boxGeometry
                args={[
                  w + (element.type === 'column' ? 0.004 : 0),
                  h + (element.type === 'column' ? 0.004 : 0),
                  d + (element.type === 'column' ? 0.004 : 0),
                ]}
              />
            )}
            {element.type === 'floor' && element.floorTileType && !isXray && !isWireframe ? (
              <meshPhysicalMaterial
                key={`bphys-${pbrMaps.materialKey}-${usePbr}`}
                color={meshColor}
                map={usePbr ? pbrMaps.map : null}
                normalMap={usePbr ? pbrMaps.normalMap : null}
                normalScale={usePbr ? pbrMaps.normalScale : undefined}
                bumpMap={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpMap : null}
                bumpScale={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpScale : 0}
                roughnessMap={usePbr ? pbrMaps.roughnessMap : null}
                roughness={usePbr ? pbrMaps.roughness : 0.22}
                metalness={usePbr ? pbrMaps.metalness : 0.08}
                clearcoat={element.floorTileType.startsWith('resin_') || element.floorTileType.startsWith('marble_') ? 0.78 : 0.34}
                clearcoatRoughness={0.12}
                envMapIntensity={isCinemaVray ? 1.65 : 0.85}
                polygonOffset
                polygonOffsetFactor={1}
                polygonOffsetUnits={1}
                clippingPlanes={clippingPlanes}
                side={stairCutouts.length > 0 || isFloorSloped ? THREE.DoubleSide : THREE.FrontSide}
              />
            ) : (
              <meshStandardMaterial
                key={`bmat-${pbrMaps.materialKey}-${usePbr}-${isXray}-${element.type}`}
                color={meshColor}
                map={usePbr ? pbrMaps.map : null}
                normalMap={usePbr ? pbrMaps.normalMap : null}
                normalScale={usePbr ? pbrMaps.normalScale : undefined}
                bumpMap={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpMap : null}
                bumpScale={usePbr && !pbrMaps.normalMap ? pbrMaps.bumpScale : 0}
                roughnessMap={usePbr ? pbrMaps.roughnessMap : null}
                emissive={
                  isXray && isInternalCore
                    ? '#b45309'
                    : isCinemaVray && cinemaMood === 'blue_hour' && element.type === 'room' && !isXray && isShadedLike
                    ? '#ffb86c'
                    : '#000000'
                }
                emissiveIntensity={
                  isXray && isInternalCore
                    ? 0.25
                    : isCinemaVray && cinemaMood === 'blue_hour' && element.type === 'room' && !isXray && isShadedLike
                    ? 0.22
                    : 0
                }
                transparent={effectiveOpacity < 1}
                opacity={effectiveOpacity}
                depthWrite={effectiveDepthWrite}
                roughness={usePbr ? pbrMaps.roughness : 0.58}
                metalness={usePbr ? pbrMaps.metalness : 0.05}
                envMapIntensity={isCinemaVray ? 1.2 : 0.65}
                polygonOffset={element.type === 'floor' || element.type === 'room' || element.type === 'column' || element.type === 'beam'}
                polygonOffsetFactor={element.type === 'floor' ? 1 : element.type === 'column' || element.type === 'beam' ? -2 : element.type === 'room' ? -1 : 0}
                polygonOffsetUnits={element.type === 'floor' ? 1 : element.type === 'column' || element.type === 'beam' ? -2 : element.type === 'room' ? -1 : 0}
                wireframe={isWireframe}
                clippingPlanes={clippingPlanes}
                side={element.type === 'floor' && !isXray && !isWireframe && stairCutouts.length === 0 && !isFloorSloped ? THREE.FrontSide : THREE.DoubleSide}
              />
            )}
            {showElementEdges && <Edges threshold={15} color={edgeColor} />}
          </mesh>
        )}

      {/* Solid Raised Floor Plinth / "Tembok Tidur" extending cleanly down to Y=0 */}
      {element.type === 'floor' && element.plinthEnabled && !isXray && (() => {
        const topWorld = (Number(element.position?.[1]) || 0) + h * 0.5;
        const plinthH = Math.max(0.06, topWorld - h);
        if (plinthH < 0.05) return null;
        const pf = PLINTH_FINISHES.find((f) => f.id === element.plinthFinish) || PLINTH_FINISHES[0];
        return (
          <mesh position={[0, -h * 0.5 - plinthH * 0.5, 0]} castShadow receiveShadow name="floor-plinth-solid">
            <boxGeometry args={[w, plinthH, d]} />
            <meshStandardMaterial
              color={pf.color}
              roughness={pf.id === 'batu_alam' ? 0.92 : 0.78}
              metalness={0.04}
              clippingPlanes={clippingPlanes}
            />
            {showElementEdges && <Edges threshold={15} color={edgeColor} />}
          </mesh>
        );
      })()}

      {/* Custom Floor Grid (per-axis meter spacing), Per-Side Elevation Zones, & Unified Floor Label Parts */}
      {element.type === 'floor' &&
        (isSelected ||
          element.showCustomGrid ||
          (Array.isArray(element.elevationZones) && element.elevationZones.length > 0) ||
          (Array.isArray(element.floorLabels) && element.floorLabels.length > 0)) && (() => {
        const showGridLines = isSelected || element.showCustomGrid;
        const stepX = Math.max(0.25, Math.min(20, Number(element.gridStepX) || 1.0));
        const stepZ = Math.max(0.25, Math.min(20, Number(element.gridStepZ) || 1.0));
        const topY = h / 2 + 0.015;
        const lines = [];
        if (showGridLines) {
          for (let x = -w / 2; x <= w / 2 + 0.001; x += stepX) {
            const cx = Math.min(w / 2, x);
            lines.push([[cx, topY, -d / 2], [cx, topY, d / 2]]);
          }
          for (let z = -d / 2; z <= d / 2 + 0.001; z += stepZ) {
            const cz = Math.min(d / 2, z);
            lines.push([[-w / 2, topY, cz], [w / 2, topY, cz]]);
          }
        }
        const zones = Array.isArray(element.elevationZones) ? element.elevationZones : [];
        const fLabels = Array.isArray(element.floorLabels) ? element.floorLabels : [];
        const levelObj = levels.find((l) => l.id === element.levelId);
        const baseLevelElev = Number(levelObj?.elevation) || 0;
        const refWallTopY = fLabels.length > 0 ? computeLevelReferenceWallTopY(elements, element.levelId, baseLevelElev) : baseLevelElev + 3.2;
        const labelDistances = isSelected && fLabels.length >= 2 ? computeFloorLabelDistances(element) : [];
        const activeLabelId = element.activeFloorLabelId || '__full__';
        return (
          <group name="floor-custom-grid-and-zones">
            {lines.map((pts, idx) => (
              <Line
                key={`fg-${idx}`}
                points={pts}
                color={isSelected ? '#38bdf8' : '#64748b'}
                lineWidth={isSelected ? 1.2 : 0.8}
                transparent
                opacity={isSelected ? 0.72 : 0.42}
              />
            ))}
            {zones.map((z) => {
              const delta = Number(z.deltaY) || 0;
              const span = Math.max(0.2, Number(z.widthM) || 1.5);
              let zw = w;
              let zd = d;
              let zx = 0;
              let zz = 0;
              if (z.side === 'north') {
                zd = Math.min(d, span);
                zz = -d / 2 + zd / 2;
              } else if (z.side === 'south') {
                zd = Math.min(d, span);
                zz = d / 2 - zd / 2;
              } else if (z.side === 'west') {
                zw = Math.min(w, span);
                zx = -w / 2 + zw / 2;
              } else if (z.side === 'east') {
                zw = Math.min(w, span);
                zx = w / 2 - zw / 2;
              }
              const zh = Math.max(0.025, Math.abs(delta));
              const zy = delta >= 0 ? h / 2 + zh / 2 : h / 2 - zh / 2 + 0.01;
              return (
                <mesh
                  key={z.id}
                  position={[zx, zy, zz]}
                  castShadow={delta > 0}
                  receiveShadow
                >
                  <boxGeometry args={[zw, zh, zd]} />
                  <meshStandardMaterial
                    color={delta >= 0 ? '#94a3b8' : '#1e3a5f'}
                    roughness={0.55}
                    metalness={0.05}
                    transparent={delta < 0}
                    opacity={delta < 0 ? 0.65 : 1}
                    clippingPlanes={clippingPlanes}
                  />
                  {isSelected && (
                    <Edges threshold={15} color={delta >= 0 ? '#34d399' : '#f59e0b'} />
                  )}
                </mesh>
              );
            })}
            {/* Unified Floor Label Parts (`floorLabels[]`) — solid raised/lowered/sloped sub-slabs */}
            {fLabels.map((lbl) => {
              const lw = Math.max(0.4, Number(lbl.widthM) || 2);
              const ld = Math.max(0.4, Number(lbl.depthM) || 2);
              const lx = Number(lbl.offsetX) || 0;
              const lz = Number(lbl.offsetZ) || 0;
              const parentElev = Number(element.elevationOffset) || 0;
              const lblElev = Number(lbl.elevationOffset) || 0;
              const relDelta = lblElev - parentElev;
              const lh = Math.max(0.08, h + Math.max(0, Math.abs(relDelta)));
              // Keep top face aligned to `h/2 + relDelta` relative to parent floor top
              const ly = h / 2 + relDelta - lh / 2;
              const sxRad = ((Number(lbl.slopeXDeg) || 0) * Math.PI) / 180;
              const szRad = ((Number(lbl.slopeZDeg) || 0) * Math.PI) / 180;
              const isActiveLbl = isSelected && activeLabelId === lbl.id;
              const accentCol = isActiveLbl ? '#22d3ee' : lbl.color || '#10b981';
              const slabTint = isActiveLbl
                ? '#0ea5e9'
                : relDelta < -0.01
                ? '#1e3a5f'
                : relDelta > 0.01
                ? '#64748b'
                : '#475569';
              const summary = formatFloorLabelSummary(lbl, baseLevelElev, refWallTopY);
              return (
                <group
                  key={lbl.id}
                  position={[lx, ly, lz]}
                  rotation={[-szRad, 0, sxRad]}
                >
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[lw, lh, ld]} />
                    <meshStandardMaterial
                      color={slabTint}
                      roughness={0.55}
                      metalness={0.08}
                      transparent={isXray}
                      opacity={isXray ? 0.35 : 1}
                      polygonOffset
                      polygonOffsetFactor={-1}
                      polygonOffsetUnits={-1}
                      clippingPlanes={clippingPlanes}
                    />
                    <Edges
                      threshold={15}
                      color={accentCol}
                      visible={isSelected || isActiveLbl || Math.abs(relDelta) > 0.01}
                    />
                  </mesh>
                  {showRoomLabels && !anyModalOpen && !showFloatingCostBadge && (
                    <Html
                      zIndexRange={[5, 0]}
                      position={[0, lh / 2 + 0.18, 0]}
                      center
                      distanceFactor={15}
                      style={{ pointerEvents: 'none' }}
                    >
                      <div
                        className={`px-2 py-0.5 rounded border text-[9.5px] whitespace-nowrap font-semibold shadow-md ${
                          isActiveLbl
                            ? 'bg-cyan-950/95 border-cyan-300 text-cyan-100'
                            : 'bg-emerald-950/90 border-emerald-500/70 text-emerald-100'
                        }`}
                      >
                        {summary.name} • {summary.sizeText} • {summary.elevText}
                        {summary.slopeText ? ` • ${summary.slopeText}` : ''}
                        {` • ${summary.wallText}`}
                      </div>
                    </Html>
                  )}
                </group>
              );
            })}
            {/* Dashed distance lines between sibling floor labels when selected */}
            {labelDistances.map((seg) => {
              const dyLine = h / 2 + 0.08;
              return (
                <group key={seg.id}>
                  <Line
                    points={[
                      [seg.p1[0], dyLine, seg.p1[1]],
                      [seg.p2[0], dyLine, seg.p2[1]],
                    ]}
                    color="#c084fc"
                    lineWidth={1.6}
                    dashed
                    dashSize={0.22}
                    gapSize={0.14}
                  />
                  {!anyModalOpen && (
                    <Html
                      zIndexRange={[5, 0]}
                      position={[seg.mid[0], dyLine + 0.12, seg.mid[1]]}
                      center
                      distanceFactor={14}
                      style={{ pointerEvents: 'none' }}
                    >
                      <div className="px-1.5 py-0.5 rounded bg-purple-950/95 border border-purple-400/80 text-[9px] font-mono font-bold text-purple-100 whitespace-nowrap shadow">
                        {seg.distM.toFixed(2)} m
                      </div>
                    </Html>
                  )}
                </group>
              );
            })}
          </group>
        );
      })()}

      {/* v18.0 + v35.0: Anatomi Besi Struktur & Rangka (Aktif saat X-Ray maupun Exploded View Section Cut!) */}
      {showAnatomy &&
        ['wall', 'column', 'beam', 'foundation', 'floor', 'roof', 'ceiling'].includes(element.type) &&
        !(element.type === 'roof' && (usePrecisionRoofMesh || element.roofStyle === 'dome')) &&
        !isGlassW && (
          <StructuralAnatomyMesh
            element={element}
            hostedOpenings={hostedOpenings}
            stairCutouts={stairCutouts}
            clippingPlanes={clippingPlanes}
          />
        )}

      {isJoinSource && (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.55, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-md bg-emerald-600 text-white font-bold text-[10px] whitespace-nowrap shadow-xl border border-emerald-300">
            {getElementTypeLabel(element)} 1 — Klik Objek 2 untuk Sambungkan
          </div>
        </Html>
      )}

      {isDraggingThis && (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.55, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 font-mono font-black text-[10px] whitespace-nowrap shadow-xl">
            Geser {getElementTypeLabel(element)}: X={element.position[0].toFixed(2)}m, Z={element.position[2].toFixed(2)}m{element.type === 'roof' ? ` (Y+${(element.position[1] - h / 2).toFixed(1)}m)` : ''}
          </div>
        </Html>
      )}

      {element.type === 'room' && showRoomLabels && !anyModalOpen && !showFloatingCostBadge && (
        <Html zIndexRange={[5, 0]} position={[0, Math.max(0.45, h / 2 + 0.35), 0]} center distanceFactor={16} style={{ pointerEvents: 'none' }}>
          <div className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/70 text-[10px] text-emerald-200 whitespace-nowrap font-semibold shadow">
            {element.name} — {(w * d).toFixed(1)} m²
            {Math.abs(Number(element.elevationOffset) || 0) > 0.005
              ? ` • ${Number(element.elevationOffset) > 0 ? '+' : ''}${Number(element.elevationOffset).toFixed(2)}m`
              : ''}
            {Math.abs(Number(element.slopeXDeg) || 0) > 0.1 || Math.abs(Number(element.slopeZDeg) || 0) > 0.1
              ? ` • ∠${Number(element.slopeXDeg || 0).toFixed(0)}°/${Number(element.slopeZDeg || 0).toFixed(0)}°`
              : ''}
          </div>
        </Html>
      )}

      {showFloatingCostBadge && !anyModalOpen && (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.35, 0]} center distanceFactor={14} style={{ pointerEvents: 'none' }}>
          <div
            className={`px-2 py-0.5 rounded-md border text-[10px] whitespace-nowrap font-mono shadow-lg ${
              isSelected
                ? 'bg-sky-950/95 border-sky-400 text-white'
                : 'bg-slate-950/88 border-cyan-500/60 text-cyan-200'
            }`}
          >
            <div className="font-sans font-bold text-[9px] text-slate-300">{element.name}</div>
            <div className="text-emerald-300 font-bold">
              Rp {Math.round(rabInfo.totalCost).toLocaleString('id-ID')}{' '}
              <span className="text-cyan-400 font-normal">
                ({rabInfo.quantity.toFixed(1)} {rabInfo.unit})
              </span>
            </div>
          </div>
        </Html>
      )}

      {/* v11.0: UNIVERSAL 3D ON-CANVAS HANDLES UNTUK SEMUA ELEMEN TERPILIH */}
      {isPrimarySelected &&
        activeTool !== 'joinWall' &&
        activeTool !== 'wall' &&
        activeTool !== 'glassWall' &&
        activeTool !== 'measure' && activeTool !== 'panCanvas' && (() => {
          const isEditingThis = draggingRoofHandle?.elementId === element.id;

          // A. LINEAR ELEMENTS (Wall, Beam, Pipe, Duct): 2 Endpoint Amber + 2 Thickness Cyan + 1 Top Height Violet
          if (isLinearElement(element.type)) {
            const handleY = element.type === 'wall' ? -h / 2 + 0.18 : 0;
            return (
              <group>
                {/* 2 Titik Ujung (Kuning) -> Tarik panjang & sudut */}
                {[-w / 2, w / 2].map((ex, idx) => {
                  const activeH = isEditingThis && draggingRoofHandle.kind === 'endpoint' && draggingRoofHandle.index === idx;
                  return (
                    <mesh
                      key={`lin-ep-${idx}`}
                      position={[ex, handleY, 0]}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        startRoofHandleDrag(element.id, 'endpoint', idx, e.point);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <sphereGeometry args={[activeH ? 0.24 : 0.19, 16, 16]} />
                      <meshBasicMaterial color={activeH ? '#10b981' : '#fbbf24'} />
                    </mesh>
                  );
                })}

                {/* 2 Titik Sisi Tebal (Cyan) */}
                {[-d / 2 - 0.12, d / 2 + 0.12].map((ez, idx) => {
                  const activeH = isEditingThis && draggingRoofHandle.kind === 'thickness' && draggingRoofHandle.index === idx;
                  return (
                    <mesh
                      key={`lin-th-${idx}`}
                      position={[0, handleY, ez]}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        startRoofHandleDrag(element.id, 'thickness', idx, e.point);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <boxGeometry args={[0.22, 0.22, 0.22]} />
                      <meshBasicMaterial color={activeH ? '#10b981' : '#22d3ee'} />
                    </mesh>
                  );
                })}

                {/* 1 Titik Tinggi Atas (Ungu) */}
                <mesh
                  position={[0, h / 2 + 0.22, 0]}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startRoofHandleDrag(element.id, 'height', 0, e.point);
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <coneGeometry args={[0.16, 0.3, 14]} />
                  <meshBasicMaterial color={isEditingThis && draggingRoofHandle.kind === 'height' ? '#10b981' : '#a855f7'} />
                </mesh>

                {isEditingThis && (
                  <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.72, 0]} center style={{ pointerEvents: 'none' }}>
                    <div className="px-2.5 py-1 rounded-md bg-slate-950/95 border border-cyan-400 text-cyan-200 font-mono text-[11px] font-bold whitespace-nowrap shadow-xl">
                      {draggingRoofHandle.snapLabel || `${w.toFixed(2)}m × ${h.toFixed(2)}m × ${d.toFixed(2)}m`}
                    </div>
                  </Html>
                )}
              </group>
            );
          }

          // B. POLYGON & BOX ELEMENTS (Roof, Floor, Ceiling, Room, Column, Foundation, Family, GLBModel)
          if (isPolygonElement(element.type) || isBoxResizeElement(element.type)) {
            const localCorners = getElementLocalCorners(element);
            const handleY =
              element.type === 'roof'
                ? -h / 2 + 0.06
                : element.type === 'floor' || element.type === 'room' || element.type === 'ceiling'
                ? h / 2 + 0.08
                : -h / 2 + 0.16;

            const edges = [0, 1, 2, 3].map((idx) => {
              const a = localCorners[idx];
              const b = localCorners[(idx + 1) % 4];
              return { idx, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2 };
            });

            const f0 = localCorners[0];
            const f1 = localCorners[1];
            const fmX = (f0[0] + f1[0]) / 2;
            const fmZ = (f0[1] + f1[1]) / 2;
            const rotStemDist = Math.max(0.65, Math.min(1.15, Math.max(w, d) * 0.25));
            const fdx = f1[0] - f0[0];
            const fdz = f1[1] - f0[1];
            const fLen = Math.hypot(fdx, fdz) || 1;
            let fnx = -fdz / fLen;
            let fnz = fdx / fLen;
            if (fmX * fnx + fmZ * fnz < 0) {
              fnx = -fnx;
              fnz = -fnz;
            }
            const rotHandlePos = [fmX + fnx * rotStemDist, handleY, fmZ + fnz * rotStemDist];
            const hRadius = Math.max(0.11, Math.min(0.19, Math.min(w, d) * 0.14));

            return (
              <group>
                {/* 4 Titik Sudut (Kuning) */}
                {localCorners.map(([cx, cz], idx) => {
                  const activeH = isEditingThis && draggingRoofHandle.kind === 'corner' && draggingRoofHandle.index === idx;
                  return (
                    <mesh
                      key={`uc-${idx}`}
                      position={[cx, handleY, cz]}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        startRoofHandleDrag(element.id, 'corner', idx, e.point);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <sphereGeometry args={[activeH ? hRadius * 1.3 : hRadius, 16, 16]} />
                      <meshBasicMaterial color={activeH ? '#10b981' : '#fbbf24'} />
                    </mesh>
                  );
                })}

                {/* 4 Titik Sisi Resize (Cyan) */}
                {edges.map(({ idx, mx, mz }) => {
                  const activeH = isEditingThis && draggingRoofHandle.kind === 'edge' && draggingRoofHandle.index === idx;
                  const boxS = activeH ? hRadius * 1.7 : hRadius * 1.35;
                  return (
                    <mesh
                      key={`ue-${idx}`}
                      position={[mx, handleY, mz]}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        startRoofHandleDrag(element.id, 'edge', idx, e.point);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <boxGeometry args={[boxS, boxS * 0.85, boxS]} />
                      <meshBasicMaterial color={activeH ? '#10b981' : '#22d3ee'} />
                    </mesh>
                  );
                })}

                {/* 1 Titik Putar / Align (Pink) */}
                <Line
                  points={[
                    [fmX, handleY, fmZ],
                    rotHandlePos,
                  ]}
                  color="#f43f5e"
                  lineWidth={2}
                />
                <mesh
                  position={rotHandlePos}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startRoofHandleDrag(element.id, 'rotate', 0, e.point);
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <sphereGeometry args={[isEditingThis && draggingRoofHandle.kind === 'rotate' ? hRadius * 1.3 : hRadius, 16, 16]} />
                  <meshBasicMaterial color="#f43f5e" />
                </mesh>

                {/* v13.0: 2 Titik Puncak Ujung Bubungan (Tarik Vertikal Independen — Kemiringan Logika Gables.jpg) */}
                {element.type === 'roof' &&
                  (element.roofStyle === 'gable' || element.roofStyle === 'hip' || !element.roofStyle) &&
                  (() => {
                    const ridgeHandles = getRoofRidge3DLocalHandles(element) || [];
                    return ridgeHandles.map((rh) => {
                      const activeR =
                        isEditingThis &&
                        draggingRoofHandle.kind === 'ridgePeak' &&
                        draggingRoofHandle.index === rh.index;
                      const col = activeR ? '#10b981' : rh.isConnected ? '#22d3ee' : '#f97316';
                      return (
                        <group key={`rp-${rh.index}`} position={rh.pos}>
                          <mesh
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              startRoofHandleDrag(element.id, 'ridgePeak', rh.index, e.point);
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <octahedronGeometry args={[activeR ? 0.26 : 0.21, 0]} />
                            <meshBasicMaterial color={col} />
                          </mesh>
                        </group>
                      );
                    });
                  })()}

                {/* 1 Titik Tinggi 3D (Ungu) */}
                {element.type !== 'room' && (
                  <mesh
                    position={[0, h / 2 + 0.24, 0]}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      startRoofHandleDrag(element.id, 'height', 0, e.point);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <coneGeometry args={[0.15, 0.28, 14]} />
                    <meshBasicMaterial color={isEditingThis && draggingRoofHandle.kind === 'height' ? '#10b981' : '#a855f7'} />
                  </mesh>
                )}

                {isEditingThis && (
                  <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.72, 0]} center style={{ pointerEvents: 'none' }}>
                    <div className="px-2.5 py-1 rounded-md bg-slate-950/95 border border-cyan-400 text-cyan-200 font-mono text-[11px] font-bold whitespace-nowrap shadow-xl">
                      {draggingRoofHandle.snapLabel || `${w.toFixed(2)}m × ${h.toFixed(2)}m × ${d.toFixed(2)}m`}
                    </div>
                  </Html>
                )}
              </group>
            );
          }

          return null;
        })()}
    </group>
  );
}
