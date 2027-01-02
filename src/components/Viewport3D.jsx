import React, { useMemo, useEffect, useRef, useState, Suspense } from 'react';
import ErrorBoundary from './ErrorBoundary';
import { Hand, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, RotateCcw, Plus, Layers, GripHorizontal, ChevronUp, ChevronDown } from 'lucide-react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Grid, GizmoHelper, GizmoViewport, Line, Html, Edges } from '@react-three/drei';
import { buildParametricRoofGeometry } from '../engine/roofGeometry';
import { useBimStore } from '../store/useBimStore';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { AiBuildAnimator3D, AiBuildHudOverlay } from './AiBuildAnimator3D';
import VrayLoadPath3D from './VrayLoadPath3D';
import ExplodedCallouts3D from './ExplodedCallouts3D';
import BimElement from './BimElement';
import SectionCutHud from './SectionCutHud';
import { SunPathRig3D } from './SunPathController';
import { FirstPersonWalkthroughRig } from './FirstPersonWalkthrough';
import { GRAPHICS_QUALITY_PRESETS } from './GraphicsQualitySelector';
import CommercialViewportRigs from './CommercialViewportRigs';
import WalkthroughRig3D from './WalkthroughRig3D';
import CanvasOverlayUI from './CanvasOverlayUI';
import EnvironmentTerrain3D from './EnvironmentTerrain3D';
import RealisticRenderRig from './RealisticRenderRig';
const EnterpriseStage = React.lazy(() => import('../enterprise/EnterpriseStage'));
const EnterpriseWallOverlays = React.lazy(() => import('../enterprise/EnterpriseWallOverlays'));
const EnterpriseIframeHost = React.lazy(() => import('../enterprise/EnterpriseIframeHost'));
import { AutoElectricityCables3D } from './MouldingAndMepMesh';
import { RccRebarOverlay3D, ConduitXrayOverlay3D } from './RccRebarOverlay3D';
import StudioQuickToolbar3D from './StudioQuickToolbar3D';
import { computeSunLighting } from '../engine/environmentEngine';
import { getSortedLevels, isStairVisibleOnLevel } from '../engine/stairGeometry';
import { getWallShapePreviewWorldPoints, getWallShapeMetaInfo } from '../engine/wallShapeEngine';
import { createResilientWebGLRenderer, releaseWebGLRenderer } from '../utils/webglRenderer';
import { markShadowDirty } from '../utils/viewportPerfState';
import Software3DFallback from './Software3DFallback';

function VerticalDragPlane({ anchor, onMove, onUp }) {
  const { camera } = useThree();
  const rotY = useMemo(() => {
    const dx = camera.position.x - anchor[0];
    const dz = camera.position.z - anchor[2];
    return Math.atan2(dx, dz);
  }, [camera.position.x, camera.position.z, anchor]);

  return (
    <mesh
      position={[anchor[0], anchor[1], anchor[2]]}
      rotation={[0, rotY, 0]}
      onPointerMove={onMove}
      onPointerUp={onUp}
    >
      <planeGeometry args={[120, 120]} />
      <meshBasicMaterial visible={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function CameraPanRig({ controlsRef, glRef, panCommand, cameraPreset, elements }) {
  const { camera } = useThree();

  useEffect(() => {
    if (!cameraPreset || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = 3.2;
    for (const el of elements || []) {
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
    const cx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0;
    const cz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0;
    const cy = Math.max(1.2, maxY * 0.45);
    const span = Number.isFinite(minX) ? Math.max(maxX - minX, maxZ - minZ, 8) : 10;
    const dist = Math.max(14, span * 1.9);

    if (cameraPreset.id === 'front') {
      camera.position.set(cx, cy + 1.4, cz + dist);
    } else if (cameraPreset.id === 'side') {
      camera.position.set(cx + dist, cy + 1.4, cz);
    } else if (cameraPreset.id === 'top') {
      camera.position.set(cx, Math.max(18, dist * 1.25), cz + 0.01);
    } else {
      camera.position.set(cx + dist * 0.78, Math.max(9.5, dist * 0.6), cz + dist * 0.85);
    }
    ctrl.target.set(cx, cy, cz);
    ctrl.update();
  }, [cameraPreset, camera, controlsRef, elements]);

  useEffect(() => {
    if (!panCommand || !controlsRef.current) return;
    const ctrl = controlsRef.current;

    if (panCommand.reset) {
      camera.position.set(12, 9.5, 14);
      ctrl.target.set(0, 1.2, 0);
      ctrl.update();
      return;
    }

    // Geser kamera & target sejajar layar (kanan/kiri & maju/mundur horizontal)
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-4) forward.set(0, 0, -1);
    forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const stepMeters = 2.0;
    const shift = new THREE.Vector3()
      .addScaledVector(right, panCommand.dx * stepMeters)
      .addScaledVector(forward, -panCommand.dy * stepMeters);

    camera.position.add(shift);
    ctrl.target.add(shift);
    ctrl.update();
  }, [panCommand, camera, controlsRef]);

  // Mark shadow map dirty only when geometry/elements actually change (no dynamic DPR resizing on orbit!)
  useEffect(() => {
    markShadowDirty();
  }, [elements]);

  return null;
}

export default function Viewport3D() {
  const controlsRef = useRef(null);
  const glRef = useRef(null);
  const [canvasKey, setCanvasKey] = React.useState(0);
  const showRccOverlay = useBimStore((s) => Boolean(s.showRccOverlay));
  const setShowRccOverlay = useBimStore((s) => s.setShowRccOverlay);
  const toggleRccOverlay = useBimStore((s) => s.toggleRccOverlay);
  const showConduitXray = useBimStore((s) => Boolean(s.showConduitXray));
  const setShowConduitXray = useBimStore((s) => s.setShowConduitXray);
  const lineArtMode = useBimStore((s) => Boolean(s.lineArtMode));
  const toggleLineArtMode = useBimStore((s) => s.toggleLineArtMode);
  const cameraScenes = useBimStore((s) => s.cameraScenes || []);
  const addCameraScene = useBimStore((s) => s.addCameraScene);
  const deleteCameraScene = useBimStore((s) => s.deleteCameraScene);
  const pendingCameraJump = useBimStore((s) => s.pendingCameraJump);
  const clearPendingCameraJump = useBimStore((s) => s.clearPendingCameraJump);
  const showNewProjectModal = useBimStore((s) => s.showNewProjectModal);

  const handleSaveScene = () => {
    const ctrl = controlsRef.current;
    const cam = ctrl?.object;
    if (!cam || !ctrl?.target) return;
    const nextIdx = cameraScenes.length + 1;
    const entry = {
      id: `scene_${Date.now().toString(36)}`,
      name: `Scene ${nextIdx}`,
      pos: [cam.position.x, cam.position.y, cam.position.z],
      target: [ctrl.target.x, ctrl.target.y, ctrl.target.z],
    };
    addCameraScene(entry);
  };

  const handleJumpScene = (sc) => {
    const ctrl = controlsRef.current;
    const cam = ctrl?.object;
    if (!cam || !ctrl?.target || !sc?.pos || !sc?.target) return;
    cam.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
    ctrl.target.set(sc.target[0], sc.target[1], sc.target[2]);
    ctrl.update();
    useBimStore.getState().setStatusMessage(`Berpindah ke ${sc.name || sc.label || 'Scene'}.`);
  };

  const handleDeleteScene = (id) => {
    deleteCameraScene(id);
  };

  useEffect(() => {
    if (!pendingCameraJump || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const cam = ctrl.object;
    if (!cam || !ctrl.target) return;
    if (Array.isArray(pendingCameraJump.pos) && Array.isArray(pendingCameraJump.target)) {
      cam.position.set(pendingCameraJump.pos[0], pendingCameraJump.pos[1], pendingCameraJump.pos[2]);
      ctrl.target.set(pendingCameraJump.target[0], pendingCameraJump.target[1], pendingCameraJump.target[2]);
      ctrl.update();
    } else if (pendingCameraJump.preset) {
      const dist = 16;
      if (pendingCameraJump.preset === 'front') cam.position.set(0, 4.5, dist);
      else if (pendingCameraJump.preset === 'top') cam.position.set(0, 22, 0.01);
      else if (pendingCameraJump.preset === 'side') cam.position.set(dist, 4.5, 0);
      else cam.position.set(12, 9.5, 14);
      ctrl.target.set(0, 1.5, 0);
      ctrl.update();
    }
    if (pendingCameraJump.label) {
      useBimStore.getState().setStatusMessage(pendingCameraJump.label);
    }
    clearPendingCameraJump();
  }, [pendingCameraJump, clearPendingCameraJump]);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const elements = useBimStore((s) => s.elements);
  const aiBuildActive = useAiBuildStore((s) => s.active);
  const aiBuildPlacedIds = useAiBuildStore((s) => s.placedIds);
  const clashes = useBimStore((s) => s.clashes);
  const activeTool = useBimStore((s) => s.activeTool);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const levels = useBimStore((s) => s.levels);
  const sectionCut = useBimStore((s) => s.sectionCut);
  const graphicsQuality = useBimStore((s) => s.graphicsQuality || 'low');
  const realisticRenderEnabled = useBimStore((s) => Boolean(s.realisticRenderEnabled));
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const gfxPreset = GRAPHICS_QUALITY_PRESETS[graphicsQuality] || GRAPHICS_QUALITY_PRESETS.low;
  const visualStyle = useBimStore((s) => s.visualStyle);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const measurements = useBimStore((s) => s.measurements);
  const measureDraftStart = useBimStore((s) => s.measureDraftStart);
  const deleteMeasurement = useBimStore((s) => s.deleteMeasurement);
  const addElementAtPoint = useBimStore((s) => s.addElementAtPoint);
  const selectElement = useBimStore((s) => s.selectElement);
  const draggingWall = useBimStore((s) => s.draggingWall);
  const updateWallDrag = useBimStore((s) => s.updateWallDrag);
  const endWallDrag = useBimStore((s) => s.endWallDrag);
  const materials = useBimStore((s) => s.materials);
  const wallChain = useBimStore((s) => s.wallChain);
  const handleWallChainClick = useBimStore((s) => s.handleWallChainClick);
  const updateWallChainPreview = useBimStore((s) => s.updateWallChainPreview);
  const roofPreview = useBimStore((s) => s.roofPreview);
  const updateRoofPlacementPreview = useBimStore((s) => s.updateRoofPlacementPreview);
  const draggingRoofHandle = useBimStore((s) => s.draggingRoofHandle);
  const updateRoofHandleDrag = useBimStore((s) => s.updateRoofHandleDrag);
  const endRoofHandleDrag = useBimStore((s) => s.endRoofHandleDrag);
  const floorPreview = useBimStore((s) => s.floorPreview);
  const updateFloorPlacementPreview = useBimStore((s) => s.updateFloorPlacementPreview);
  const ceilingPreview = useBimStore((s) => s.ceilingPreview);
  const updateCeilingPlacementPreview = useBimStore((s) => s.updateCeilingPlacementPreview);
  const alignGuides = useBimStore((s) => s.alignGuides);
  const panCommand = useBimStore((s) => s.panCommand);
  const triggerCanvasPan = useBimStore((s) => s.triggerCanvasPan);
  const triggerCanvasResetView = useBimStore((s) => s.triggerCanvasResetView);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const rightPanelCollapsed = useBimStore((s) => s.rightPanelCollapsed);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const levelViewMode3D = useBimStore((s) => s.levelViewMode3D);
  const setLevelViewMode3D = useBimStore((s) => s.setLevelViewMode3D);
  const setShowLevelManagerModal = useBimStore((s) => s.setShowLevelManagerModal);
  const moveLevelElements = useBimStore((s) => s.moveLevelElements);
  const environmentConfig = useBimStore((s) => s.environmentConfig);
  const renderQualityMode = useBimStore((s) => s.renderQualityMode);
  const setRenderQualityMode = useBimStore((s) => s.setRenderQualityMode);
  const enterpriseEngine = useBimStore((s) => s.enterpriseEngine || 'webgl2');
  const setEnterpriseEngine = useBimStore((s) => s.setEnterpriseEngine);
  const isWebgpuEnterprise = renderQualityMode === 'enterprise' && enterpriseEngine === 'webgpu';
  const concealedCables = useBimStore((s) => s.concealedCables);
  const selectedId = useBimStore((s) => s.selectedId);
  const cinemaConfig = useBimStore((s) => s.cinemaConfig);
  const mouldingChain = useBimStore((s) => s.mouldingChain);
  const tickSunHour = useBimStore((s) => s.tickSunHour);
  const poolDraft = useBimStore((s) => s.poolDraft);
  const startPoolRectDraw = useBimStore((s) => s.startPoolRectDraw);
  const updatePoolRectDraw = useBimStore((s) => s.updatePoolRectDraw);
  const finishPoolRectDraw = useBimStore((s) => s.finishPoolRectDraw);
  const activeWallShape = useBimStore((s) => s.activeWallShape);
  const wallShapeDraft = useBimStore((s) => s.wallShapeDraft);
  const startWallShapeRectDraw = useBimStore((s) => s.startWallShapeRectDraw);
  const updateWallShapeRectDraw = useBimStore((s) => s.updateWallShapeRectDraw);
  const finishWallShapeRectDraw = useBimStore((s) => s.finishWallShapeRectDraw);
  const undergroundView = useBimStore((s) => Boolean(s.undergroundView));
  const [panDockMinimized, setPanDockMinimized] = useState(false);
  const [panDockOffset, setPanDockOffset] = useState({ x: 0, y: 0 });
  const panDockDragRef = useRef(null);

  const handlePanDockDragStart = (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    panDockDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: panDockOffset.x,
      originY: panDockOffset.y,
    };
    const onMove = (ev) => {
      if (!panDockDragRef.current) return;
      const dx = ev.clientX - panDockDragRef.current.startX;
      const dy = ev.clientY - panDockDragRef.current.startY;
      setPanDockOffset({
        x: Math.round(panDockDragRef.current.originX + dx),
        y: Math.round(panDockDragRef.current.originY + dy),
      });
    };
    const onUp = () => {
      panDockDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
  const dynamicGridSize = Math.max(
    40,
    Math.ceil(Math.max(Number(budgetConfig?.buildingLength) || 8, Number(budgetConfig?.buildingWidth) || 6) * 2.5)
  );
  const dynamicPlaneSize = Math.max(100, dynamicGridSize * 2.4);

  useEffect(() => {
    if (!controlsRef.current) return;
    const ctrl = controlsRef.current;
    const cam = ctrl.object;
    if (!cam) return;
    if (undergroundView) {
      // Smoothly swing camera below Y = 0 so foundations, piles & underground pipes are immediately visible
      const tx = ctrl.target.x;
      const tz = ctrl.target.z;
      ctrl.target.set(tx, -1.2, tz);
      cam.position.set(tx + 9.5, -5.2, tz + 10.5);
      ctrl.update();
    } else if (cam.position.y < 0.2) {
      const tx = ctrl.target.x;
      const tz = ctrl.target.z;
      ctrl.target.set(tx, 1.0, tz);
      cam.position.set(tx + 12, 9.5, tz + 14);
      ctrl.update();
    }
  }, [undergroundView]);

  useEffect(() => {
    if (!draggingRoofHandle) return;
    const onWinUp = () => endRoofHandleDrag();
    window.addEventListener('pointerup', onWinUp);
    return () => window.removeEventListener('pointerup', onWinUp);
  }, [draggingRoofHandle, endRoofHandleDrag]);

  useEffect(() => {
    if (!draggingWall) return;
    const onWinUp = () => endWallDrag();
    window.addEventListener('pointerup', onWinUp);
    return () => window.removeEventListener('pointerup', onWinUp);
  }, [draggingWall, endWallDrag]);

  useEffect(() => {
    return () => {
      if (glRef.current) {
        releaseWebGLRenderer(glRef.current);
        glRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!poolDraft) return;
    const onWinUp = () => finishPoolRectDraw();
    window.addEventListener('pointerup', onWinUp);
    return () => window.removeEventListener('pointerup', onWinUp);
  }, [poolDraft, finishPoolRectDraw]);

  useEffect(() => {
    if (!wallShapeDraft) return;
    const onWinUp = () => finishWallShapeRectDraw();
    window.addEventListener('pointerup', onWinUp);
    return () => window.removeEventListener('pointerup', onWinUp);
  }, [wallShapeDraft, finishWallShapeRectDraw]);

  const sortedLevels = useMemo(() => getSortedLevels(levels), [levels]);
  const currentLevelObj = levels.find((l) => l.id === activeLevel) || levels[0];

  const visible3DElements = useMemo(() => {
    const baseList =
      levelViewMode3D === 'all'
        ? elements
        : (() => {
            const lvlElevMap = new Map(levels.map((l) => [l.id, l.elevation ?? 0]));
            const activeElev = currentLevelObj?.elevation ?? 0;

            return elements.filter((el) => {
              if (el.type === 'pool') return activeElev <= 0.1 || levelViewMode3D === 'cutAbove';
              if (el.type === 'stair' && isStairVisibleOnLevel(el, activeLevel, levels)) return true;
              if (el.hostId) {
                const host = elements.find((h) => h.id === el.hostId);
                if (host) return host.levelId === activeLevel || (levelViewMode3D === 'cutAbove' && (lvlElevMap.get(host.levelId) ?? 0) <= activeElev + 0.05);
              }
              if (levelViewMode3D === 'isolate') {
                return el.levelId === activeLevel;
              }
              // 'cutAbove': tampilkan lantai aktif & lantai di bawahnya, sembunyikan lantai atas dan atap di atas lantai aktif
              const elElev = lvlElevMap.get(el.levelId) ?? 0;
              if (el.type === 'roof') {
                const roofBaseY = el.position[1] - el.dimensions[1] / 2;
                return roofBaseY <= activeElev + 0.3;
              }
              return elElev <= activeElev + 0.05;
            });
          })();
    if (!aiBuildActive) return baseList;
    return baseList.filter((el) => el.hostId || aiBuildPlacedIds[el.id]);
  }, [elements, levels, activeLevel, currentLevelObj, levelViewMode3D, aiBuildActive, aiBuildPlacedIds]);

  const orbitMouseButtons = useMemo(
    () => ({
      LEFT:
        activeTool === 'pool' || activeTool === 'wallShape'
          ? null
          : activeTool === 'panCanvas'
          ? THREE.MOUSE.PAN
          : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: activeTool === 'panCanvas' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    }),
    [activeTool]
  );

  const clippingPlanes = useMemo(() => {
    const isVrayStruct =
      (renderQualityMode === 'cinema_vray') &&
      cinemaConfig?.workspaceMode === 'structure';
    if (isVrayStruct && cinemaConfig?.structureCut === 'longitudinal') {
      return [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.15)];
    }
    if (isVrayStruct && cinemaConfig?.structureCut === 'transverse') {
      return [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.15)];
    }
    if (!sectionCut?.enabled) return [];
    return [
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), Number(sectionCut.x) || 10),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), Number(sectionCut.y) || 7.5),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), Number(sectionCut.z) || 10),
    ];
  }, [
    sectionCut?.enabled,
    sectionCut?.x,
    sectionCut?.y,
    sectionCut?.z,
    renderQualityMode,
    cinemaConfig?.workspaceMode,
    cinemaConfig?.structureCut,
  ]);

  const handlePlanePointerDown = (e) => {
    if (activeTool === 'pool') {
      e.stopPropagation();
      startPoolRectDraw(e.point);
      return;
    }
    if (activeTool === 'wallShape') {
      e.stopPropagation();
      startWallShapeRectDraw(e.point);
    }
  };

  const handlePlaneClick = (e) => {
    if (activeTool === 'moveWall' || activeTool === 'joinWall' || activeTool === 'panCanvas' || activeTool === 'pool' || activeTool === 'wallShape') return;
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      e.stopPropagation();
      handleWallChainClick(e.point, null, e.shiftKey);
      return;
    }
    if (activeTool !== 'select') {
      e.stopPropagation();
      addElementAtPoint(e.point);
    } else {
      selectElement(null);
    }
  };

  const handlePlanePointerMove = (e) => {
    if (poolDraft) {
      e.stopPropagation();
      updatePoolRectDraw(e.point);
      return;
    }
    if (wallShapeDraft) {
      e.stopPropagation();
      updateWallShapeRectDraw(e.point);
      return;
    }
    if (draggingRoofHandle) {
      e.stopPropagation();
      updateRoofHandleDrag(e.point, e.shiftKey);
      return;
    }
    if (draggingWall) {
      e.stopPropagation();
      updateWallDrag(e.point, e.shiftKey ? 0.1 : 0.25, e.shiftKey);
      return;
    }
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      updateWallChainPreview(e.point, null, e.shiftKey);
      return;
    }
    if (activeTool === 'roof') {
      updateRoofPlacementPreview(e.point);
      return;
    }
    if (activeTool === 'floor') {
      updateFloorPlacementPreview(e.point);
      return;
    }
    if (activeTool === 'ceiling') {
      updateCeilingPlacementPreview(e.point);
    }
  };

  const handlePlanePointerUp = (e) => {
    if (poolDraft) {
      e.stopPropagation();
      finishPoolRectDraw();
      return;
    }
    if (wallShapeDraft) {
      e.stopPropagation();
      finishWallShapeRectDraw();
      return;
    }
    if (draggingRoofHandle) {
      e.stopPropagation();
      endRoofHandleDrag();
      return;
    }
    if (draggingWall) {
      e.stopPropagation();
      endWallDrag();
    }
  };


  // Kalkulasi Live 3D Ghost Preview Wall saat menarik wall tersambung
  const wallPreview = useMemo(() => {
    if ((activeTool !== 'wall' && activeTool !== 'glassWall') || !wallChain.previewPoint || wallChain.points.length === 0) return null;
    const p1 = wallChain.points[wallChain.points.length - 1];
    const p2 = wallChain.previewPoint;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.1) return null;
    const h = wallChain.inheritedSpec?.height || 3.5;
    const d = wallChain.inheritedSpec?.depth || 0.2;
    const matKey = activeTool === 'glassWall' ? 'curtain_wall_glass' : wallChain.inheritedSpec?.material || 'brick';
    const matColor = activeTool === 'glassWall' ? '#38bdf8' : materials[matKey]?.color || '#c2410c';
    return {
      cx: (p1.x + p2.x) / 2,
      cy: currentLevelObj.elevation + h / 2,
      cz: (p1.z + p2.z) / 2,
      length: dist,
      height: h,
      depth: d,
      rotY: Math.atan2(-dz, dx),
      color: matColor,
      snapped: p2.snapped,
      snappedWallName: p2.snappedWallName,
    };
  }, [activeTool, wallChain, materials, currentLevelObj.elevation]);

  const roofPreviewGeom = useMemo(() => {
    if (activeTool !== 'roof' || !roofPreview) return null;
    const [rw, rh, rd] = roofPreview.dimensions;
    return buildParametricRoofGeometry(rw, rh, rd, {
      roofStyle: roofPreview.roofStyle || 'hip',
      ridgeAxis: roofPreview.ridgeAxis || (rw >= rd ? 'x' : 'z'),
      corners: roofPreview.corners || null,
      ridgeHeightStart: roofPreview.ridgeHeightStart,
      ridgeHeightEnd: roofPreview.ridgeHeightEnd,
      valleyExtendStart: roofPreview.valleyExtendStart,
      valleyExtendEnd: roofPreview.valleyExtendEnd,
    });
  }, [activeTool, roofPreview]);

  useEffect(() => {
    return () => {
      if (roofPreviewGeom) roofPreviewGeom.dispose();
    };
  }, [roofPreviewGeom]);



  return (
    <div className={`relative flex-1 min-w-0 min-h-0 h-full w-full bg-slate-950 border-r border-slate-800 overflow-hidden ${activeTool === 'panCanvas' ? 'cursor-grab active:cursor-grabbing' : ''}`}>
      {/* TOP-LEFT: 3D MULTI-STORY LEVEL SWITCHER + ISOLATE/CUT + GESER LANTAI */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/95 border border-slate-700 px-2.5 py-1.5 rounded-xl text-[11px] shadow-xl max-w-[66%]">
        <span className={`font-black ${xrayConfig.enabled ? 'text-cyan-400' : 'text-sky-400'}`}>
          {xrayConfig.enabled ? '3D X-RAY' : '3D'}
        </span>
        <span className="text-slate-700">|</span>

        {/* Pill Lantai 1, Lantai 2, Lantai N */}
        <div className="flex items-center gap-0.5 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
          {sortedLevels.map((lvl) => (
            <button
              key={lvl.id}
              onClick={() => setActiveLevel(lvl.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                activeLevel === lvl.id
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title={`${lvl.name} (+${lvl.elevation}m)`}
            >
              {lvl.id}
            </button>
          ))}
          <button
            onClick={() => setShowLevelManagerModal(true)}
            className="px-1.5 py-0.5 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-0.5 ml-0.5"
            title="Buat Lantai 2 / Lantai Baru & Kelola Geser Lantai"
          >
            <Plus size={11} /> Lt
          </button>
        </div>

        {/* Mode Tampilan 3D per Lantai (Semua / Fokus / Potong) */}
        <div className="flex items-center gap-0.5 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 text-[10px]">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'isolate', label: `Fokus ${activeLevel}` },
            { id: 'cutAbove', label: 'Potong' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setLevelViewMode3D(m.id)}
              className={`px-1.5 py-0.5 rounded font-semibold transition ${
                levelViewMode3D === m.id
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={
                m.id === 'isolate'
                  ? 'Fokus tampilkan & edit hanya lantai aktif di 3D'
                  : m.id === 'cutAbove'
                  ? 'Potong atap/lantai di atas level aktif agar mudah edit interior'
                  : 'Tampilkan semua lantai penuh'
              }
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Tombol Cepat Geser Lantai Aktif */}
        <div className="flex items-center gap-0.5 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800" title={`Geser seluruh elemen ${currentLevelObj.name} (0.5m)`}>
          <button onClick={() => moveLevelElements(activeLevel, -0.5, 0, 0)} className="p-0.5 rounded hover:bg-sky-600 text-slate-300 hover:text-white" title="Geser Lantai Kiri (-0.5m)">
            <ArrowLeft size={11} />
          </button>
          <button onClick={() => moveLevelElements(activeLevel, 0.5, 0, 0)} className="p-0.5 rounded hover:bg-sky-600 text-slate-300 hover:text-white" title="Geser Lantai Kanan (+0.5m)">
            <ArrowRight size={11} />
          </button>
          <button onClick={() => moveLevelElements(activeLevel, 0, 0, -0.5)} className="p-0.5 rounded hover:bg-sky-600 text-slate-300 hover:text-white" title="Geser Lantai Utara (-0.5m)">
            <ArrowUp size={11} />
          </button>
          <button onClick={() => moveLevelElements(activeLevel, 0, 0, 0.5)} className="p-0.5 rounded hover:bg-sky-600 text-slate-300 hover:text-white" title="Geser Lantai Selatan (+0.5m)">
            <ArrowDown size={11} />
          </button>
        </div>
      </div>

      <CanvasOverlayUI canvasKind="3d" />
      <AiBuildHudOverlay />
      <SectionCutHud />

      {/* Permanent Mode Switcher (never disappears when switching WebGL2 / WebGPU / Pro / 3D Biasa!) */}
      {!showNewProjectModal && (
        <div
          className={`absolute top-3 z-30 flex items-center gap-1 rounded-xl bg-slate-950/90 border border-slate-700/85 p-1 text-[10px] shadow-xl backdrop-blur-md transition-all ${
            rightPanelCollapsed || isWebgpuEnterprise ? 'right-3' : 'right-[340px]'
          }`}
        >
          {[
            { id: 'standard', label: '3D Biasa', activeCls: 'bg-sky-600 text-white' },
            { id: 'cinema_vray', label: 'Pro', activeCls: 'bg-amber-500 text-slate-950' },
            { id: 'enterprise', label: 'Enterprise', activeCls: 'bg-violet-600 text-white' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRenderQualityMode(m.id)}
              className={`px-2 py-0.5 rounded-lg font-bold transition whitespace-nowrap ${
                renderQualityMode === m.id ? m.activeCls : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
          {renderQualityMode === 'enterprise' && (
            <>
              <span className="h-3.5 w-px bg-slate-700 mx-0.5" />
              <button
                type="button"
                onClick={() => setEnterpriseEngine(enterpriseEngine === 'webgpu' ? 'webgl2' : 'webgpu')}
                className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-violet-500/40 text-violet-200 font-semibold whitespace-nowrap border border-violet-500/40"
                title="Beralih engine Enterprise antara WebGL2 (1-canvas cepat) dan WebGPU Studio (iframe)"
              >
                {enterpriseEngine === 'webgpu' ? 'WebGPU' : 'WebGL2'}
              </button>
            </>
          )}
        </div>
      )}

      <StudioQuickToolbar3D
        showRccOverlay={showRccOverlay}
        onToggleRccOverlay={toggleRccOverlay}
        showConduitXray={showConduitXray}
        onToggleConduitXray={setShowConduitXray}
        lineArtMode={lineArtMode}
        onToggleLineArtMode={toggleLineArtMode}
        cameraScenes={cameraScenes}
        onSaveScene={handleSaveScene}
        onJumpScene={handleJumpScene}
        onDeleteScene={handleDeleteScene}
      />

      {/* Kontrol Geser Canvas 3D (Draggable & Minimizable di Semua Mode) */}
      <div
        style={{ transform: `translate(${panDockOffset.x}px, ${panDockOffset.y}px)` }}
        className={`absolute bottom-20 z-20 flex flex-col items-center gap-1 bg-slate-900/95 border border-slate-700 p-1.5 rounded-xl shadow-xl select-none ${rightPanelCollapsed ? 'right-3' : 'right-[340px]'}`}
      >
        <div
          onPointerDown={handlePanDockDragStart}
          title="Seret untuk memindahkan panel navigasi"
          className="w-full flex items-center justify-between gap-1.5 px-1 py-0.5 rounded-md cursor-grab active:cursor-grabbing text-[10px] text-slate-400 hover:text-slate-200"
        >
          <span className="inline-flex items-center gap-1 font-bold">
            <GripHorizontal size={11} /> {panDockMinimized ? 'Geser' : 'Nav'}
          </span>
          <button
            type="button"
            onClick={() => setPanDockMinimized((v) => !v)}
            className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title={panDockMinimized ? 'Tampilkan kontrol geser' : 'Minimize kontrol geser'}
          >
            {panDockMinimized ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          </button>
        </div>
        {!panDockMinimized && (
          <>
            <button
              onClick={() => setActiveTool(activeTool === 'panCanvas' ? 'select' : 'panCanvas')}
              className={`w-full flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                activeTool === 'panCanvas'
                  ? 'bg-sky-500 text-white shadow'
                  : 'bg-slate-800 text-sky-300 hover:bg-slate-700'
              }`}
              title="Geser Canvas 3D dengan klik-kiri seret (H)"
            >
              <Hand size={12} />
              <span>{activeTool === 'panCanvas' ? 'Pan: ON' : 'Geser'}</span>
            </button>
            <div className="grid grid-cols-3 gap-0.5">
              <div />
              <button onClick={() => triggerCanvasPan(0, -1)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Canvas Maju/Atas">
                <ArrowUp size={12} />
              </button>
              <div />
              <button onClick={() => triggerCanvasPan(-1, 0)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Canvas ke Kiri">
                <ArrowLeft size={12} />
              </button>
              <button onClick={triggerCanvasResetView} className="p-1 rounded bg-slate-800 hover:bg-amber-600 text-amber-300 hover:text-white" title="Reset Posisi Kamera">
                <RotateCcw size={11} />
              </button>
              <button onClick={() => triggerCanvasPan(1, 0)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Canvas ke Kanan">
                <ArrowRight size={12} />
              </button>
              <div />
              <button onClick={() => triggerCanvasPan(0, 1)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Canvas Mundur/Bawah">
                <ArrowDown size={12} />
              </button>
              <div />
            </div>
          </>
        )}
      </div>

      <ErrorBoundary
        title="Viewport 3D WebGL mengalami kendala (Anda tetap dapat memakai mode 2D Plan)"
        onRetry={() => {
          if (glRef.current) {
            releaseWebGLRenderer(glRef.current);
            glRef.current = null;
          }
          setCanvasKey((k) => k + 1);
        }}
        onSwitchTo2D={() => setViewMode('2d')}
        renderWebGLFallback={({ onRetry, onSwitchTo2D }) => (
          <Software3DFallback onRetry={onRetry} onSwitchTo2D={onSwitchTo2D} />
        )}
      >
      {showNewProjectModal ? (
        <div className="w-full h-full flex items-center justify-center bg-slate-950 text-slate-400 text-xs font-medium">
          Viewport 3D siap dijalankan setelah project dipilih...
        </div>
      ) : (
      <>
      {isWebgpuEnterprise ? (
        <div className="w-full h-full">
          <Suspense fallback={<div className="w-full h-full flex items-center justify-center bg-slate-950 text-violet-200 text-sm font-semibold">Memuat PR4Y Enterprise WebGPU Viewer...</div>}>
            <EnterpriseIframeHost />
          </Suspense>
        </div>
      ) : (
      <div className="w-full h-full">
      <Canvas
        key={canvasKey}
        shadows={gfxPreset.shadows || renderQualityMode === 'cinema_vray' || renderQualityMode === 'enterprise'}
        dpr={
          renderQualityMode === 'enterprise'
            ? graphicsQuality === 'high'
              ? [1, 1.75]
              : graphicsQuality === 'medium'
              ? [1, 1.35]
              : [1, 1]
            : renderQualityMode === 'cinema_vray'
            ? graphicsQuality === 'high'
              ? [1, 1.5]
              : graphicsQuality === 'medium'
              ? [1, 1.25]
              : [1, 1]
            : gfxPreset.dpr
        }
        style={{ width: '100%', height: '100%', display: 'block' }}
        gl={(glProps) => createResilientWebGLRenderer(glProps?.canvas || glProps)}
        camera={{ position: [12, 9.5, 14], fov: 45, near: 0.25, far: 450 }}
        onCreated={({ gl, scene, camera }) => {
          glRef.current = gl;
          gl.localClippingEnabled = true;
          if (window.__PR4Y_LAST_CAM__?.pos && window.__PR4Y_LAST_CAM__?.target) {
            const lc = window.__PR4Y_LAST_CAM__;
            camera.position.set(lc.pos[0], lc.pos[1], lc.pos[2]);
            if (Number.isFinite(lc.fov)) {
              camera.fov = lc.fov;
              camera.updateProjectionMatrix();
            }
            if (controlsRef.current) {
              controlsRef.current.target.set(lc.target[0], lc.target[1], lc.target[2]);
              controlsRef.current.update();
            }
          }
          window.__PR4Y_GET_CAMERA_STATE__ = () => ({
            pos: [camera.position.x, camera.position.y, camera.position.z],
            target: controlsRef.current
              ? [controlsRef.current.target.x, controlsRef.current.target.y, controlsRef.current.target.z]
              : [0, 1.8, 0],
            fov: camera.fov,
          });
          window.__PR4Y_SET_CAMERA_STATE__ = (camSt) => {
            if (!camSt?.pos || !camSt?.target) return;
            camera.position.set(camSt.pos[0], camSt.pos[1], camSt.pos[2]);
            if (Number.isFinite(camSt.fov)) {
              camera.fov = camSt.fov;
              camera.updateProjectionMatrix();
            }
            if (controlsRef.current) {
              controlsRef.current.target.set(camSt.target[0], camSt.target[1], camSt.target[2]);
              controlsRef.current.update();
            }
            window.__PR4Y_LAST_CAM__ = camSt;
          };
          window.__PR4Y_CAPTURE_VIEWPORT__ = () => {
            try {
              if (typeof window.__PR4Y_CINEMA_RENDER__ === 'function') {
                window.__PR4Y_CINEMA_RENDER__();
              } else {
                gl.render(scene, camera);
              }
              return gl.domElement.toDataURL('image/png');
            } catch {
              return null;
            }
          };
          gl.domElement.addEventListener(
            'webglcontextlost',
            (ev) => {
              ev.preventDefault();
            },
            false
          );
          gl.domElement.addEventListener(
            'webglcontextrestored',
            () => {
              gl.resetState?.();
            },
            false
          );
        }}
      >
        <Suspense fallback={null}>
        {undergroundView && (
          <>
            <ambientLight intensity={0.45} color="#cbd5e1" />
            <directionalLight position={[12, -16, 12]} intensity={1.35} color="#e0f2fe" />
            <directionalLight position={[-12, -12, -10]} intensity={0.85} color="#ddd6fe" />
            <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ noGtao: true }} raycast={() => null}>
              <planeGeometry args={[dynamicPlaneSize, dynamicPlaneSize]} />
              <meshBasicMaterial color="#0f172a" transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </>
        )}
        {visualStyle === 'hiddenLine' && !xrayConfig.enabled && (
          <>
            <color attach="background" args={['#f4f7fb']} />
            <ambientLight intensity={0.92} color="#ffffff" />
            <directionalLight position={[16, 22, 14]} intensity={0.45} color="#f8fafc" />
            <directionalLight position={[-14, 12, -12]} intensity={0.28} color="#e2e8f0" />
          </>
        )}
        {renderQualityMode === 'enterprise' ? (
          <>
            <EnterpriseStage
              elements={elements}
              yardSize={Math.max(52, dynamicGridSize + 12)}
              isXray={undergroundView || xrayConfig.enabled || visualStyle === 'xray'}
              visualStyle={visualStyle}
              hasClipping={clippingPlanes.length > 0}
            />
            <EnterpriseWallOverlays
              elements={visible3DElements}
              clippingPlanes={clippingPlanes}
            />
          </>
        ) : (
          <>
            <RealisticRenderRig
              renderQualityMode={renderQualityMode}
              cinemaConfig={cinemaConfig}
              isXray={undergroundView || xrayConfig.enabled || visualStyle === 'xray'}
              isNight={computeSunLighting(environmentConfig?.sunHour ?? 12.5).isNight}
              visualStyle={visualStyle}
              hasClipping={clippingPlanes.length > 0}
              contactShadowY={currentLevelObj.elevation}
              contactShadowScale={Math.max(26, dynamicGridSize * 0.9)}
            />
            <EnvironmentTerrain3D
              environmentConfig={environmentConfig}
              onTickHour={tickSunHour}
              elements={elements}
              yardSize={Math.max(52, dynamicGridSize + 12)}
              isXray={undergroundView || xrayConfig.enabled || visualStyle === 'xray'}
              visualStyle={visualStyle}
              isCinemaVray={renderQualityMode === 'cinema_vray'}
              cinemaMood={cinemaConfig?.mood || 'golden'}
              cinemaConfig={cinemaConfig}
              graphicsQuality={graphicsQuality}
            />
          </>
        )}
        <AutoElectricityCables3D
          elements={visible3DElements}
          levels={levels}
          isXray={xrayConfig.enabled || visualStyle === 'xray' || Boolean(sectionCut.enabled && sectionCut.exploded && sectionCut.showStructureInExplode !== false)}
          concealed={concealedCables && !(sectionCut.enabled && sectionCut.exploded)}
          hasSelectedElectric={Boolean(elements.find((e) => e.id === selectedId && e.type === 'electricity'))}
          clippingPlanes={clippingPlanes}
        />

        {/* Lazy-built InstancedMesh RCC Rebar overlay — NEVER duplicates roof trusses or X-Ray StructuralAnatomyMesh! */}
        <RccRebarOverlay3D
          elements={visible3DElements}
          visible={
            (showRccOverlay || undergroundView) &&
            !(xrayConfig.enabled && xrayConfig.showAnatomy !== false)
          }
          includeRoofTrusses={false}
          includeRebarCages={true}
        />
        <ConduitXrayOverlay3D
          elements={visible3DElements}
          levels={levels}
          visible={showConduitXray || xrayConfig.enabled || visualStyle === 'xray'}
        />

        <WalkthroughRig3D />
        <SunPathRig3D />
        <FirstPersonWalkthroughRig />
        <CommercialViewportRigs controlsRef={controlsRef} />
        {!(
          (renderQualityMode === 'cinema_vray' || renderQualityMode === 'enterprise') &&
          !xrayConfig.enabled &&
          (visualStyle === 'shaded' || visualStyle === 'rawBrick')
        ) && (
        <Grid
          userData={{ noGtao: true }}
          position={[0, currentLevelObj.elevation + 0.014, 0]}
          args={[dynamicGridSize, dynamicGridSize]}
          cellSize={0.5}
          cellThickness={
            environmentConfig?.showTerrain && (environmentConfig?.terrainType || 'empty_dark') !== 'empty_dark'
              ? 0.78
              : 0.92
          }
          cellColor={
            xrayConfig.enabled
              ? '#0c4a6e'
              : visualStyle === 'hiddenLine'
              ? '#cbd5e1'
              : environmentConfig?.showTerrain && (environmentConfig?.terrainType || 'empty_dark') !== 'empty_dark'
              ? '#94a3b8'
              : '#4b5d78'
          }
          sectionSize={5}
          sectionThickness={
            environmentConfig?.showTerrain && (environmentConfig?.terrainType || 'empty_dark') !== 'empty_dark'
              ? 1.45
              : 1.65
          }
          sectionColor={
            xrayConfig.enabled
              ? '#0284c7'
              : visualStyle === 'hiddenLine'
              ? '#94a3b8'
              : environmentConfig?.showTerrain && (environmentConfig?.terrainType || 'empty_dark') !== 'empty_dark'
              ? '#e2e8f0'
              : '#94a3b8'
          }
          fadeDistance={Math.max(72, dynamicGridSize * 1.4)}
          side={THREE.DoubleSide}
        />
        )}

        <mesh
          userData={{ noGtao: true }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, activeTool === 'pool' ? 0 : currentLevelObj.elevation, 0]}
          onPointerDown={handlePlanePointerDown}
          onClick={handlePlaneClick}
          onPointerMove={handlePlanePointerMove}
          onPointerUp={handlePlanePointerUp}
        >
          <planeGeometry args={[dynamicPlaneSize, dynamicPlaneSize]} />
          <meshBasicMaterial visible={false} />
        </mesh>

        {/* Bidang interaksi presisi untuk tarik titik sudut/sisi/ujung (horizontal) atau titik tinggi (vertikal) */}
        {draggingRoofHandle && !draggingRoofHandle.isVertical && (
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, draggingRoofHandle.planeY, 0]}
            onPointerMove={(e) => {
              e.stopPropagation();
              updateRoofHandleDrag(e.point, e.shiftKey);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              endRoofHandleDrag();
            }}
          >
            <planeGeometry args={[160, 160]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        )}

        {draggingRoofHandle && draggingRoofHandle.isVertical && (
          <VerticalDragPlane
            anchor={draggingRoofHandle.anchorWorld || [0, draggingRoofHandle.planeY, 0]}
            onMove={(e) => {
              e.stopPropagation();
              updateRoofHandleDrag(e.point, e.shiftKey);
            }}
            onUp={(e) => {
              e.stopPropagation();
              endRoofHandleDrag();
            }}
          />
        )}

        {/* v20.0: Live 3D Auto-Room Ceiling Ghost Preview (Penutup Sebelum Atap) */}
        {activeTool === 'ceiling' && ceilingPreview && (
          <group position={ceilingPreview.position} rotation={ceilingPreview.rotation}>
            <mesh>
              <boxGeometry args={ceilingPreview.dimensions} />
              <meshStandardMaterial
                color={ceilingPreview.detectedRoom ? '#10b981' : '#38bdf8'}
                transparent
                opacity={0.5}
                depthWrite={false}
              />
              <Edges color={ceilingPreview.detectedRoom ? '#6ee7b7' : '#7dd3fc'} />
            </mesh>
            <Html zIndexRange={[5, 0]} position={[0, 0.35, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="px-2.5 py-1 rounded-md bg-slate-900/95 border border-cyan-400 text-cyan-200 font-mono text-[11px] font-bold whitespace-nowrap shadow-xl">
                Plafon Penutup ({ceilingPreview.sourceLabel}): {ceilingPreview.dimensions[0]}m × {ceilingPreview.dimensions[2]}m (+{ceilingPreview.topElevation.toFixed(2)}m)
              </div>
            </Html>
          </group>
        )}

        {/* v11.0: Live 3D Auto-Room Floor Ghost Preview */}
        {activeTool === 'floor' && floorPreview && (
          <group position={floorPreview.position} rotation={floorPreview.rotation}>
            <mesh>
              <boxGeometry args={floorPreview.dimensions} />
              <meshStandardMaterial
                color={floorPreview.detectedRoom ? '#10b981' : '#38bdf8'}
                transparent
                opacity={0.48}
                depthWrite={false}
              />
              <Edges color={floorPreview.detectedRoom ? '#6ee7b7' : '#7dd3fc'} />
            </mesh>
            <Html zIndexRange={[5, 0]} position={[0, 0.45, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="px-2.5 py-1 rounded-md bg-slate-900/95 border border-emerald-400 text-emerald-200 font-mono text-[11px] font-bold whitespace-nowrap shadow-xl">
                Pelat Lantai ({floorPreview.sourceLabel}): {floorPreview.dimensions[0]}m × {floorPreview.dimensions[2]}m
              </div>
            </Html>
          </group>
        )}

        {/* v25.0: Live 3D Drop Rectangle Ghost Preview Ruang Dinding (Kotak/Lingkaran/L/U/T/Pentagon/Hexagon/Octagon/Kapsul) */}
        {activeTool === 'wallShape' && wallShapeDraft && (() => {
          const pts = getWallShapePreviewWorldPoints(wallShapeDraft, activeWallShape);
          if (pts.length < 3) return null;
          const elevY = currentLevelObj.elevation;
          const previewH = Number(budgetConfig?.wallHeight) || 3.5;
          const rawW = Math.max(1.8, Math.abs(wallShapeDraft.currentX - wallShapeDraft.startX));
          const rawD = Math.max(1.8, Math.abs(wallShapeDraft.currentZ - wallShapeDraft.startZ));
          const cx = (wallShapeDraft.startX + wallShapeDraft.currentX) / 2;
          const cz = (wallShapeDraft.startZ + wallShapeDraft.currentZ) / 2;
          const info = getWallShapeMetaInfo(activeWallShape);
          return (
            <group>
              {pts.map((pA, idx) => {
                const pB = pts[(idx + 1) % pts.length];
                const dx = pB[0] - pA[0];
                const dz = pB[1] - pA[1];
                const len = Math.hypot(dx, dz);
                if (len < 0.08) return null;
                const yaw = Math.atan2(-dz, dx);
                return (
                  <mesh
                    key={`wsg-${idx}`}
                    position={[(pA[0] + pB[0]) / 2, elevY + previewH / 2, (pA[1] + pB[1]) / 2]}
                    rotation={[0, yaw, 0]}
                  >
                    <boxGeometry args={[len + 0.16, previewH, 0.2]} />
                    <meshStandardMaterial color="#38bdf8" transparent opacity={0.48} depthWrite={false} />
                    <Edges color="#bae6fd" />
                  </mesh>
                );
              })}
              <Html zIndexRange={[5, 0]} position={[cx, elevY + previewH + 0.45, cz]} center style={{ pointerEvents: 'none' }}>
                <div className="px-2.5 py-1 rounded-md bg-slate-950/95 border border-sky-400 text-sky-200 font-mono text-xs font-bold whitespace-nowrap shadow-xl">
                  Ruang {info.shortName}: {rawW.toFixed(1)}m × {rawD.toFixed(1)}m (1 Bagian Utuh)
                </div>
              </Html>
            </group>
          );
        })()}

        {/* v22.0: Live 3D Drop Rectangle Ghost Preview Kolam Renang */}
        {activeTool === 'pool' && poolDraft && (() => {
          const pw = Math.max(1.2, Math.abs(poolDraft.currentX - poolDraft.startX));
          const pd = Math.max(1.0, Math.abs(poolDraft.currentZ - poolDraft.startZ));
          const pcx = (poolDraft.startX + poolDraft.currentX) / 2;
          const pcz = (poolDraft.startZ + poolDraft.currentZ) / 2;
          return (
            <group position={[pcx, 0.06, pcz]}>
              <mesh>
                <boxGeometry args={[pw, 0.12, pd]} />
                <meshStandardMaterial color="#06b6d4" transparent opacity={0.55} depthWrite={false} />
                <Edges color="#a5f3fc" />
              </mesh>
              <Html zIndexRange={[5, 0]} position={[0, 0.45, 0]} center style={{ pointerEvents: 'none' }}>
                <div className="px-2.5 py-1 rounded-md bg-slate-950/95 border border-cyan-400 text-cyan-200 font-mono text-xs font-bold whitespace-nowrap shadow-xl">
                  Drop Kolam Renang: {pw.toFixed(1)}m × {pd.toFixed(1)}m ({(pw * pd).toFixed(1)} m²)
                </div>
              </Html>
            </group>
          );
        })()}

        {visible3DElements.map((el) => (
          <BimElement key={el.id} element={el} clippingPlanes={clippingPlanes} />
        ))}

        <AiBuildAnimator3D />
        <ExplodedCallouts3D />

        {/* v8.0: Live 3D Snap Marker & Ghost Wall Preview (Connected Wall Chain) */}
        {(activeTool === 'wall' || activeTool === 'glassWall') && wallChain.previewPoint && (
          <group position={[wallChain.previewPoint.x, currentLevelObj.elevation + 0.08, wallChain.previewPoint.z]}>
            <mesh raycast={() => null}>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshBasicMaterial color={wallChain.previewPoint.snapped ? '#10b981' : '#38bdf8'} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <ringGeometry args={[0.24, 0.34, 24]} />
              <meshBasicMaterial
                color={wallChain.previewPoint.snapped ? '#34d399' : '#7dd3fc'}
                side={THREE.DoubleSide}
              />
            </mesh>
            {wallChain.previewPoint.snapped && (
              <Html zIndexRange={[5, 0]} position={[0, 0.5, 0]} center style={{ pointerEvents: 'none' }}>
                <div className="px-2 py-0.5 rounded bg-emerald-600/95 text-white text-[10px] font-bold whitespace-nowrap shadow border border-emerald-300">
                  Snap: {wallChain.previewPoint.snappedWallName || 'Titik Sambung'}
                </div>
              </Html>
            )}
          </group>
        )}

        {(activeTool === 'wall' || activeTool === 'glassWall') &&
          wallChain.points.map((pt, idx) => (
            <mesh key={`wcp-${idx}`} position={[pt.x, currentLevelObj.elevation + 0.1, pt.z]} raycast={() => null}>
              <sphereGeometry args={[0.14, 14, 14]} />
              <meshBasicMaterial color="#fbbf24" />
            </mesh>
          ))}

        {wallPreview && (
          <group position={[wallPreview.cx, wallPreview.cy, wallPreview.cz]} rotation={[0, wallPreview.rotY, 0]}>
            <mesh raycast={() => null}>
              <boxGeometry args={[wallPreview.length, wallPreview.height, wallPreview.depth]} />
              <meshStandardMaterial
                color={wallPreview.snapped ? '#10b981' : wallPreview.color}
                transparent
                opacity={0.48}
                depthWrite={false}
              />
            </mesh>
            <Html zIndexRange={[5, 0]} position={[0, wallPreview.height / 2 + 0.35, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="px-2 py-0.5 rounded bg-slate-900/95 border border-sky-400 text-sky-200 font-mono text-xs font-bold whitespace-nowrap shadow-xl">
                {wallPreview.length.toFixed(2)} m
                {wallPreview.snapped ? ' • Sambung' : ''}
              </div>
            </Html>
          </group>
        )}

        {/* v9.0: Live 3D Room-Covering Roof Ghost Preview (Selalu di Atas Tembok) */}
        {activeTool === 'roof' && roofPreview && roofPreviewGeom && (
          <group position={roofPreview.position} rotation={roofPreview.rotation}>
            <mesh geometry={roofPreviewGeom}>
              <meshStandardMaterial
                color={roofPreview.detectedRoom ? '#10b981' : '#f97316'}
                transparent
                opacity={0.45}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
              <Edges threshold={12} color={roofPreview.detectedRoom ? '#6ee7b7' : '#fdba74'} />
            </mesh>
            <Html zIndexRange={[5, 0]} position={[0, roofPreview.dimensions[1] / 2 + 0.45, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="px-2.5 py-1 rounded-md bg-slate-900/95 border border-emerald-400 text-emerald-200 font-mono text-[11px] font-bold whitespace-nowrap shadow-xl">
                {roofPreview.detectedRoom ? `Menutupi ${roofPreview.sourceLabel}` : 'Atap Baru (Di Atas Tembok)'}:{' '}
                {roofPreview.dimensions[0]}m × {roofPreview.dimensions[2]}m
              </div>
            </Html>
          </group>
        )}

        {/* v31.0: Live Preview Titik Jalur Lis Bangunan (Auto-Miter) */}
        {activeTool === 'moulding' && mouldingChain?.points?.length > 0 && (
          <group>
            {mouldingChain.points.map((pt, idx) => (
              <mesh key={`mlp-${idx}`} position={[pt.x, currentLevelObj.elevation + 0.16, pt.z]} raycast={() => null}>
                <sphereGeometry args={[0.12, 14, 14]} />
                <meshBasicMaterial color={idx === 0 ? '#10b981' : '#f59e0b'} />
              </mesh>
            ))}
            {mouldingChain.points.length >= 2 && (
              <Line
                points={mouldingChain.points.map((p) => [p.x, currentLevelObj.elevation + 0.16, p.z])}
                color="#fbbf24"
                lineWidth={2.5}
              />
            )}
          </group>
        )}

        {/* v13.0: Live 3D Alignment & Ortho Straightening Guide Lines */}
        {alignGuides.map((g, idx) => (
          <Line
            key={`ag3d-${idx}`}
            points={[
              [g.x1, currentLevelObj.elevation + 0.14, g.z1],
              [g.x2, currentLevelObj.elevation + 0.14, g.z2],
            ]}
            color={g.type === 'ortho' ? '#fbbf24' : '#22d3ee'}
            lineWidth={2}
            dashed
            dashSize={0.35}
            gapSize={0.2}
          />
        ))}

        {/* v32.0: Multi-Measure Distance 3D (Banyak Garis Ukur + Tombol Hapus Satuan ×) */}
        {measureDraftStart && (
          <group position={[measureDraftStart[0], measureDraftStart[1] + 0.08, measureDraftStart[2]]}>
            <mesh raycast={() => null}>
              <sphereGeometry args={[0.14, 14, 14]} />
              <meshBasicMaterial color="#10b981" />
            </mesh>
            <Html zIndexRange={[5, 0]} position={[0, 0.35, 0]} center style={{ pointerEvents: 'none' }}>
              <div className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold whitespace-nowrap shadow">
                Titik Awal • Klik Titik ke-2
              </div>
            </Html>
          </group>
        )}

        {measurements.map((m) => {
          const pA = [m.start[0], m.start[1] + 0.08, m.start[2]];
          const pB = [m.end[0], m.end[1] + 0.08, m.end[2]];
          const mid = [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2 + 0.32, (pA[2] + pB[2]) / 2];
          return (
            <group key={m.id}>
              <mesh position={pA} raycast={() => null}>
                <sphereGeometry args={[0.1, 12, 12]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
              <mesh position={pB} raycast={() => null}>
                <sphereGeometry args={[0.1, 12, 12]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
              <Line points={[pA, pB]} color="#fbbf24" lineWidth={2.5} />
              <Html zIndexRange={[5, 0]} position={mid} center>
                <div className="flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-amber-400/95 border border-amber-200 text-slate-950 font-mono text-[11px] font-black shadow-xl whitespace-nowrap">
                  <span>{m.code}: {m.distance.toFixed(2)} m{m.note ? ` (${m.note})` : ''}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMeasurement(m.id);
                    }}
                    className="ml-0.5 w-4 h-4 rounded bg-slate-950/20 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[10px] leading-none transition"
                    title={`Hapus garis ukur ${m.code}`}
                  >
                    ×
                  </button>
                </div>
              </Html>
            </group>
          );
        })}

        {clashes.map((clash) => (
          <mesh key={clash.id} position={clash.point}>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.75} wireframe />
          </mesh>
        ))}

        <OrbitControls
          ref={controlsRef}
          makeDefault
          minPolarAngle={0.05}
          maxPolarAngle={Math.PI}
          enabled={!walkthroughActive && !draggingWall && !draggingRoofHandle && !poolDraft && !wallShapeDraft}
          mouseButtons={orbitMouseButtons}
          onChange={(ev) => {
            const ctrl = ev?.target;
            if (ctrl?.object && ctrl?.target) {
              window.__PR4Y_LAST_CAM__ = {
                pos: [ctrl.object.position.x, ctrl.object.position.y, ctrl.object.position.z],
                target: [ctrl.target.x, ctrl.target.y, ctrl.target.z],
                fov: ctrl.object.fov,
              };
            }
          }}
        />
        <CameraPanRig
          controlsRef={controlsRef}
          glRef={glRef}
          panCommand={panCommand}
          cameraPreset={cinemaConfig?.cameraPreset}
          elements={elements}
        />
        <VrayLoadPath3D elements={visible3DElements} />
        <GizmoHelper alignment="bottom-right" margin={[rightPanelCollapsed ? 135 : 460, 105]}>
          <GizmoViewport axisColors={['#ef4444', '#22c55e', '#3b82f6']} labelColor="white" />
        </GizmoHelper>
        </Suspense>
      </Canvas>
      </div>
      )}
      </>
      )}
      </ErrorBoundary>
    </div>
  );
}
