import React, { useState, useRef, useEffect } from 'react';
import { Hand, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, RotateCcw, Plus, Layers, Eye, EyeOff } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { AiBuildCursors2D } from './AiBuildAnimator3D';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import CanvasOverlayUI from './CanvasOverlayUI';
import { getRoofLocalCorners, computeRoofRidgeLocalPoints, getLShapeRoofSpec, getUShapeRoofSpec, getTShapeRoofSpec } from '../engine/roofGeometry';
import { isStairVisibleOnLevel, computeStairMetrics, getSortedLevels } from '../engine/stairGeometry';
import { getWallShapePreviewWorldPoints, getWallShapeMetaInfo } from '../engine/wallShapeEngine';
import { isCurvedWall, sampleWallCurvePoints, sampleWallPointAtOffset } from '../engine/curvedWallGeometry';
import { getWallFootprintLocal2D } from '../engine/wallGeometry';
import { isGlassWall, getGlassWallParams } from '../engine/glassWallGeometry';
import { getStairwellCutoutsForSlab } from '../engine/stairwellEngine';
import { getElementLocalCorners, isPolygonElement, isLinearElement, isBoxResizeElement } from '../engine/elementHandles';
import { buildRoadStrips } from '../engine/siteLandEngine';

const SCALE = 42;

const CLASSIC_2D_LEGEND = [
  { label: 'Wall', color: '#e2e8f0' },
  { label: 'Kaca', color: '#22d3ee' },
  { label: 'Floor', color: '#3b82f6' },
  { label: 'Roof', color: '#ef4444' },
  { label: 'Plafon', color: '#c084fc' },
  { label: 'Kolom', color: '#f97316' },
  { label: 'Balok', color: '#facc15' },
  { label: 'Pondasi', color: '#a8a29e' },
  { label: 'Ruang', color: '#10b981' },
  { label: 'Tangga', color: '#fb923c' },
  { label: 'Pintu', color: '#fbbf24' },
  { label: 'Jendela', color: '#38bdf8' },
  { label: 'Property', color: '#f472b6' },
  { label: 'Listrik', color: '#fde047' },
  { label: 'Pipa', color: '#06b6d4' },
  { label: 'Seng 3D', color: '#f87171' },
];

export default function FloorPlan2D() {
  const elements = useBimStore((s) => s.elements);
  const aiBuildActive = useAiBuildStore((s) => s.active);
  const aiBuildPlacedIds = useAiBuildStore((s) => s.placedIds);
  const traceUnderlay = useV36SuiteStore((s) => s.traceUnderlay);
  const families = useBimStore((s) => s.families);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const clashes = useBimStore((s) => s.clashes);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const activeTool = useBimStore((s) => s.activeTool);
  const viewMode = useBimStore((s) => s.viewMode);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const showRoomLabels = useBimStore((s) => s.showRoomLabels);
  const hiddenElementIds = useBimStore((s) => s.hiddenElementIds || {});
  const measurements = useBimStore((s) => s.measurements);
  const measureDraftStart = useBimStore((s) => s.measureDraftStart);
  const deleteMeasurement = useBimStore((s) => s.deleteMeasurement);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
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
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const setShowLevelManagerModal = useBimStore((s) => s.setShowLevelManagerModal);
  const moveLevelElements = useBimStore((s) => s.moveLevelElements);
  const show2DUnderlay = useBimStore((s) => s.show2DUnderlay);
  const toggle2DUnderlay = useBimStore((s) => s.toggle2DUnderlay);
  const poolDraft = useBimStore((s) => s.poolDraft);
  const startPoolRectDraw = useBimStore((s) => s.startPoolRectDraw);
  const updatePoolRectDraw = useBimStore((s) => s.updatePoolRectDraw);
  const finishPoolRectDraw = useBimStore((s) => s.finishPoolRectDraw);
  const activeWallShape = useBimStore((s) => s.activeWallShape);
  const wallShapeDraft = useBimStore((s) => s.wallShapeDraft);
  const startWallShapeRectDraw = useBimStore((s) => s.startWallShapeRectDraw);
  const updateWallShapeRectDraw = useBimStore((s) => s.updateWallShapeRectDraw);
  const finishWallShapeRectDraw = useBimStore((s) => s.finishWallShapeRectDraw);
  const selectElement = useBimStore((s) => s.selectElement);
  const addElementAtPoint = useBimStore((s) => s.addElementAtPoint);
  const addHostedOpeningToWall = useBimStore((s) => s.addHostedOpeningToWall);
  const draggingWall = useBimStore((s) => s.draggingWall);
  const joinWallSourceId = useBimStore((s) => s.joinWallSourceId);
  const startWallDrag = useBimStore((s) => s.startWallDrag);
  const updateWallDrag = useBimStore((s) => s.updateWallDrag);
  const endWallDrag = useBimStore((s) => s.endWallDrag);
  const handleWallJoinClick = useBimStore((s) => s.handleWallJoinClick);
  const placePropertyOnWall = useBimStore((s) => s.placePropertyOnWall);
  const placePropertyOnCeiling = useBimStore((s) => s.placePropertyOnCeiling);
  const applySengToRoof = useBimStore((s) => s.applySengToRoof);
  const wallChain = useBimStore((s) => s.wallChain);
  const handleWallChainClick = useBimStore((s) => s.handleWallChainClick);
  const updateWallChainPreview = useBimStore((s) => s.updateWallChainPreview);
  const roofPreview = useBimStore((s) => s.roofPreview);
  const updateRoofPlacementPreview = useBimStore((s) => s.updateRoofPlacementPreview);
  const draggingRoofHandle = useBimStore((s) => s.draggingRoofHandle);
  const startRoofHandleDrag = useBimStore((s) => s.startRoofHandleDrag);
  const updateRoofHandleDrag = useBimStore((s) => s.updateRoofHandleDrag);
  const endRoofHandleDrag = useBimStore((s) => s.endRoofHandleDrag);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panDrag, setPanDrag] = useState(null);
  const [showClassicLegend, setShowClassicLegend] = useState(true);
  const [gridPrefs, setGridPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('pr4y_2d_grid_prefs_v1') || 'null');
      if (saved && typeof saved === 'object') {
        return {
          visible: saved.visible !== false,
          sizeM: Math.max(0.1, Math.min(20, Number(saved.sizeM) || 1)),
          minorColor: saved.minorColor || '#2f4666',
          majorColor: saved.majorColor || '#5c82b0',
          opacity: Math.max(0.15, Math.min(1, Number(saved.opacity) || 0.85)),
          preset: saved.preset || 'bright',
        };
      }
    } catch {
      // ignore storage error
    }
    return {
      visible: true,
      sizeM: 1,
      minorColor: '#2f4666',
      majorColor: '#5c82b0',
      opacity: 0.85,
      preset: 'bright',
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('pr4y_2d_grid_prefs_v1', JSON.stringify(gridPrefs));
    } catch {
      // ignore storage error
    }
  }, [gridPrefs]);
  const [cursorWorld, setCursorWorld] = useState({ x: 0, z: 0 });
  const svgRef = useRef(null);

  useEffect(() => {
    if (!panCommand) return;
    if (panCommand.reset) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    setPan((prev) => ({
      x: prev.x - panCommand.dx * 90,
      y: prev.y - panCommand.dy * 90,
    }));
  }, [panCommand]);

  const sortedLevels = getSortedLevels(levels);
  const currentLevelObj = levels.find((l) => l.id === activeLevel) || levels[0];
  const curLvlIdx = sortedLevels.findIndex((l) => l.id === currentLevelObj.id);
  const prevLevelObj = curLvlIdx > 0 ? sortedLevels[curLvlIdx - 1] : null;
  const underlayElements =
    show2DUnderlay && prevLevelObj
      ? elements.filter((el) => el.levelId === prevLevelObj.id && !el.hostId && ['wall', 'column', 'floor', 'pool'].includes(el.type))
      : [];
  const levelElements = elements.filter((el) => (el.levelId === activeLevel || (el.type === 'stair' && isStairVisibleOnLevel(el, activeLevel, levels))) && (!hiddenSegments[el.type] && !hiddenElementIds[el.id] && !(el.hostId && hiddenElementIds[el.hostId])) && (!aiBuildActive || aiBuildPlacedIds[el.id]));

  const clientToWorld = (clientX, clientY) => {
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.width / 2 + pan.x;
    const cy = rect.height / 2 + pan.y;
    const wx = (clientX - rect.left - cx) / (SCALE * zoom);
    const wz = (clientY - rect.top - cy) / (SCALE * zoom);
    return { x: wx, y: currentLevelObj.elevation, z: wz };
  };

  const handleSvgClick = (e) => {
    if (activeTool === 'moveWall' || activeTool === 'joinWall' || activeTool === 'panCanvas' || activeTool === 'pool' || activeTool === 'wallShape') return;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      handleWallChainClick(pt, null, e.shiftKey);
      return;
    }
    if (activeTool !== 'select' && activeTool !== 'door' && activeTool !== 'window') {
      addElementAtPoint(pt);
    } else {
      selectElement(null);
    }
  };

  const handleSvgMouseDown = (e) => {
    if (activeTool === 'pool' && e.button === 0) {
      e.preventDefault();
      startPoolRectDraw(clientToWorld(e.clientX, e.clientY));
      return;
    }
    if (activeTool === 'wallShape' && e.button === 0) {
      e.preventDefault();
      startWallShapeRectDraw(clientToWorld(e.clientX, e.clientY));
      return;
    }
    // Geser canvas 2D dengan klik-kiri saat mode panCanvas aktif, atau klik-tengah kapan saja
    if (activeTool === 'panCanvas' || e.button === 1) {
      e.preventDefault();
      setPanDrag({
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      });
    }
  };

  const handleSvgMouseMove = (e) => {
    if (panDrag) {
      setPan({
        x: panDrag.origX + (e.clientX - panDrag.startClientX),
        y: panDrag.origY + (e.clientY - panDrag.startClientY),
      });
      return;
    }
    const pt = clientToWorld(e.clientX, e.clientY);
    setCursorWorld(pt);
    if (poolDraft) {
      updatePoolRectDraw(pt);
      return;
    }
    if (wallShapeDraft) {
      updateWallShapeRectDraw(pt);
      return;
    }
    if (draggingRoofHandle) {
      updateRoofHandleDrag(pt, e.shiftKey);
      return;
    }
    if (draggingWall) {
      updateWallDrag(pt, e.shiftKey ? 0.1 : 0.25, e.shiftKey);
      return;
    }
    if (activeTool === 'wall' || activeTool === 'glassWall') {
      updateWallChainPreview(pt, null, e.shiftKey);
      return;
    }
    if (activeTool === 'roof') {
      updateRoofPlacementPreview(pt);
      return;
    }
    if (activeTool === 'floor') {
      updateFloorPlacementPreview(pt);
      return;
    }
    if (activeTool === 'ceiling') {
      updateCeilingPlacementPreview(pt);
    }
  };

  const handleSvgMouseUp = () => {
    if (poolDraft) {
      finishPoolRectDraw();
    }
    if (wallShapeDraft) {
      finishWallShapeRectDraw();
    }
    if (panDrag) {
      setPanDrag(null);
    }
    if (draggingRoofHandle) {
      endRoofHandleDrag();
    }
    if (draggingWall) {
      endWallDrag();
    }
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    setZoom((z) => Math.max(0.35, Math.min(3.5, z * factor)));
  };

  const renderElement2D = (el) => {
    if (el.hostId) return null;
    const [w, , d] = el.dimensions;
    const [px, , pz] = el.position;
    const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
    const isSelected = selectedIds.includes(el.id) || selectedId === el.id;
    const isPrimarySelected = selectedId === el.id && selectedIds.length <= 1;

    const sx = px * SCALE;
    const sy = pz * SCALE;
    const sw = w * SCALE;
    const sd = d * SCALE;

    const hosted =
      el.type === 'wall'
        ? elements.filter((o) => o.hostId === el.id && (!hiddenSegments[o.type] && !hiddenElementIds[o.id] && !(o.hostId && hiddenElementIds[o.hostId])))
        : [];

    const onElMouseDown = (e) => {
      if (!el.hostId && activeTool === 'moveWall') {
        if (!isSelected) return;
        e.stopPropagation();
        startWallDrag(el.id, clientToWorld(e.clientX, e.clientY));
      }
    };

    const onElClick = (e) => {
      e.stopPropagation();
      if (activeTool === 'wall' || activeTool === 'glassWall') {
        handleWallChainClick(clientToWorld(e.clientX, e.clientY), el.type === 'wall' ? el : null, e.shiftKey);
        return;
      }
      if (activeTool === 'panCanvas') return;
      if (activeTool === 'measure') {
        addElementAtPoint(clientToWorld(e.clientX, e.clientY));
        return;
      }
      if ((activeTool === 'roof' || activeTool === 'sengRoof') && (el.type === 'floor' || el.type === 'room' || el.type === 'ceiling' || el.type === 'foundation')) {
        addElementAtPoint(clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (activeTool === 'floor' && (el.type === 'room' || el.type === 'foundation')) {
        addElementAtPoint(clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (activeTool === 'ceiling' && (el.type === 'floor' || el.type === 'room' || el.type === 'foundation')) {
        addElementAtPoint(clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (activeTool === 'moveWall') {
        // Mode Geser terkunci pada objek terpilih — klik elemen lain diabaikan agar tidak menggeser objek yang salah
        return;
      }
      if (activeTool === 'joinWall') {
        handleWallJoinClick(el.id);
        return;
      }
      if ((el.type === 'roof' || el.type === 'sengRoof') && activeTool === 'sengRoof') {
        applySengToRoof(el.id);
        return;
      }
      if ((el.type === 'ceiling' || el.type === 'floor' || el.type === 'room') && activeTool === 'electricity') {
        const ce = el.type === 'ceiling' ? el : elements.find((x) => x.type === 'ceiling' && x.levelId === el.levelId) || null;
        placePropertyOnCeiling(ce, clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (el.type === 'wall' && (activeTool === 'moulding' || activeTool === 'electricity' || activeTool === 'pvcPipe')) {
        placePropertyOnWall(el, clientToWorld(e.clientX, e.clientY));
        return;
      }
      if (el.type === 'wall' && (activeTool === 'door' || activeTool === 'window')) {
        addHostedOpeningToWall(el, clientToWorld(e.clientX, e.clientY));
        return;
      }
      selectElement(el.id, Boolean(e.ctrlKey || e.metaKey), Boolean(e.altKey));
    };

    const ridgeAxis = el.ridgeAxis || (w >= d ? 'x' : 'z');
    const hipRidgeHalfX = Math.max(2, ((w - Math.min(w, d) * 0.85) / 2) * SCALE);
    const hipRidgeHalfZ = Math.max(2, ((d - Math.min(w, d) * 0.85) / 2) * SCALE);

    return (
      <g
        key={el.id}
        transform={`translate(${sx}, ${sy}) rotate(${rotDeg})`}
        onClick={onElClick}
        onMouseDown={onElMouseDown}
        pointerEvents={activeTool === 'moveWall' && !isSelected ? 'none' : undefined}
        opacity={activeTool === 'moveWall' && !isSelected ? 0.55 : 1}
        className={activeTool === 'moveWall' && isSelected ? 'cursor-move' : 'cursor-pointer'}
      >
        {(el.type === 'floor' || el.type === 'ceiling') && (() => {
          const pts = getElementLocalCorners(el).map(([cx, cz]) => `${cx * SCALE},${cz * SCALE}`).join(' ');
          const cutouts = getStairwellCutoutsForSlab(el, elements, levels);
          return (
            <g>
              <polygon
                points={pts}
                fill={el.type === 'ceiling' ? '#581c87' : 'url(#classicFloorHatch)'}
                fillOpacity={el.type === 'ceiling' ? '0.22' : '0.82'}
                stroke={
                  draggingWall?.id === el.id
                    ? '#f59e0b'
                    : isSelected
                    ? '#ffffff'
                    : el.type === 'ceiling'
                    ? '#c084fc'
                    : '#3b82f6'
                }
                strokeWidth={isSelected ? 2.6 : 1.5}
                strokeDasharray={el.type === 'ceiling' ? '6 3' : 'none'}
              />
              {/* v27.0: Lubang Tangga (Void) Real-Time pada Plafon & Lantai Atas */}
              {cutouts.map((c) => {
                const cPts = c.polygonLocalXZ.map(([x, z]) => `${(x * SCALE).toFixed(1)},${(z * SCALE).toFixed(1)}`).join(' ');
                const p0 = c.polygonLocalXZ[0];
                const p2 = c.polygonLocalXZ[Math.floor(c.polygonLocalXZ.length / 2)] || p0;
                const p1 = c.polygonLocalXZ[1] || p0;
                const p3 = c.polygonLocalXZ[c.polygonLocalXZ.length - 1] || p0;
                return (
                  <g key={`v2d-${c.stairId}`}>
                    <polygon
                      points={cPts}
                      fill="#020617"
                      fillOpacity="0.88"
                      stroke="#22d3ee"
                      strokeWidth={2}
                    />
                    <line x1={p0[0] * SCALE} y1={p0[1] * SCALE} x2={p2[0] * SCALE} y2={p2[1] * SCALE} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="4 3" strokeOpacity="0.7" />
                    <line x1={p1[0] * SCALE} y1={p1[1] * SCALE} x2={p3[0] * SCALE} y2={p3[1] * SCALE} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="4 3" strokeOpacity="0.7" />
                    <text
                      x={c.centroidXZ[0] * SCALE}
                      y={c.centroidXZ[1] * SCALE - 8}
                      textAnchor="middle"
                      fill="#67e8f9"
                      fontSize="8.5"
                      fontWeight="bold"
                    >
                      VOID TANGGA ({c.areaM2}m²)
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })()}

        {el.type === 'room' && (() => {
          const pts = getElementLocalCorners(el).map(([cx, cz]) => `${cx * SCALE},${cz * SCALE}`).join(' ');
          return (
            <g>
              <polygon
                points={pts}
                fill="#065f46"
                fillOpacity="0.2"
                stroke={isSelected ? '#ffffff' : '#10b981'}
                strokeWidth={isSelected ? 2.4 : 1.4}
                strokeDasharray="5 3"
              />
              <text textAnchor="middle" y={-2} fill="#6ee7b7" fontSize="10" fontWeight="bold">
                {el.name}
              </text>
              <text textAnchor="middle" y={11} fill="#a7f3d0" fontSize="9">
                {(w * d).toFixed(1)} m²
              </text>
            </g>
          );
        })()}

        {el.type === 'foundation' && (
          <g>
            <rect
              x={-sw / 2}
              y={-sd / 2}
              width={sw}
              height={sd}
              fill="#78716c"
              fillOpacity="0.22"
              stroke={draggingWall?.id === el.id ? '#f59e0b' : isSelected ? '#ffffff' : '#d6d3d1'}
              strokeWidth={isSelected ? 2.4 : 1.6}
              strokeDasharray="5 2"
            />
            <rect
              x={-sw / 2 + 4}
              y={-sd / 2 + 4}
              width={Math.max(2, sw - 8)}
              height={Math.max(2, sd - 8)}
              fill="none"
              stroke="#a8a29e"
              strokeWidth={0.9}
              strokeDasharray="3 2"
            />
          </g>
        )}

        {el.type === 'beam' && (
          <g>
            <rect
              x={-sw / 2}
              y={-sd / 2}
              width={sw}
              height={sd}
              fill="#eab308"
              fillOpacity="0.32"
              stroke={draggingWall?.id === el.id ? '#f59e0b' : isSelected ? '#ffffff' : '#facc15'}
              strokeWidth={isSelected ? 2.4 : 1.6}
              strokeDasharray="6 3"
            />
            <line x1={-sw / 2} y1={0} x2={sw / 2} y2={0} stroke="#fef08a" strokeWidth={0.9} strokeDasharray="4 3" />
          </g>
        )}

        {el.type === 'roof' && (() => {
          const rCorners = getRoofLocalCorners(el);
          const polyPts = rCorners.map(([cx, cz]) => `${cx * SCALE},${cz * SCALE}`).join(' ');
          const ridgePts = computeRoofRidgeLocalPoints(rCorners, el.roofStyle || 'hip', ridgeAxis, {
            valleyExtendStart: el.valleyExtendStart || 0,
            valleyExtendEnd: el.valleyExtendEnd || 0,
          });
          const isJoinSrc = joinWallSourceId === el.id;

          // Edge midpoints & rotate handle for selected roof in 2D
          const edges2d = [0, 1, 2, 3].map((idx) => {
            const a = rCorners[idx];
            const b = rCorners[(idx + 1) % 4];
            return { idx, mx: ((a[0] + b[0]) / 2) * SCALE, mz: ((a[1] + b[1]) / 2) * SCALE };
          });
          const f0 = rCorners[0];
          const f1 = rCorners[1];
          const fmX = ((f0[0] + f1[0]) / 2) * SCALE;
          const fmZ = ((f0[1] + f1[1]) / 2) * SCALE;
          const fdx = f1[0] - f0[0];
          const fdz = f1[1] - f0[1];
          const fLen = Math.hypot(fdx, fdz) || 1;
          let fnx = -fdz / fLen;
          let fnz = fdx / fLen;
          if (fmX * fnx + fmZ * fnz < 0) {
            fnx = -fnx;
            fnz = -fnz;
          }
          const rotHx = fmX + fnx * 36;
          const rotHz = fmZ + fnz * 36;

          return (
            <g>
              {['l_hip', 'l_gable', 'u_hip', 't_hip'].includes(el.roofStyle) ? (() => {
                const opts = {
                  roofStyle: el.roofStyle,
                  wingWidthRatio: el.wingWidthRatio,
                  wingDepthRatio: el.wingDepthRatio,
                };
                const lSpec =
                  el.roofStyle === 'u_hip'
                    ? getUShapeRoofSpec(el.dimensions[0], el.dimensions[1], el.dimensions[2], opts)
                    : el.roofStyle === 't_hip'
                    ? getTShapeRoofSpec(el.dimensions[0], el.dimensions[1], el.dimensions[2], opts)
                    : getLShapeRoofSpec(el.dimensions[0], el.dimensions[1], el.dimensions[2], opts);
                const valleys = lSpec.valleySegments || (lSpec.valleySegment ? [lSpec.valleySegment] : []);
                const lPts = lSpec.cornersXZ.map(([x, z]) => `${(x * SCALE).toFixed(1)},${(z * SCALE).toFixed(1)}`).join(' ');
                return (
                  <g>
                    <polygon
                      points={lPts}
                      fill="#7c2d12"
                      fillOpacity="0.48"
                      stroke={isSelected ? '#ffffff' : '#fb923c'}
                      strokeWidth={isSelected ? 2.6 : 1.8}
                    />
                    {lSpec.hipSegments.map(([a, b], i) => (
                      <line key={`l2h-${i}`} x1={a[0] * SCALE} y1={a[2] * SCALE} x2={b[0] * SCALE} y2={b[2] * SCALE} stroke="#fdba74" strokeWidth={1.6} />
                    ))}
                    {valleys.map(([a, b], i) => (
                      <line
                        key={`l2v-${i}`}
                        x1={a[0] * SCALE}
                        y1={a[2] * SCALE}
                        x2={b[0] * SCALE}
                        y2={b[2] * SCALE}
                        stroke="#22d3ee"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                    ))}
                    {lSpec.ridgeSegments.map(([a, b], i) => (
                      <line key={`l2r-${i}`} x1={a[0] * SCALE} y1={a[2] * SCALE} x2={b[0] * SCALE} y2={b[2] * SCALE} stroke="#fef08a" strokeWidth={2.4} />
                    ))}
                    {lSpec.nokCaps.map((cap, i) => (
                      <circle key={`l2n-${i}`} cx={cap.pos[0] * SCALE} cy={cap.pos[2] * SCALE} r={3.5} fill="#ef4444" stroke="#fef08a" strokeWidth={1.1} />
                    ))}
                  </g>
                );
              })() : el.roofStyle === 'dome' ? (
                <g>
                  <ellipse
                    cx={0}
                    cy={0}
                    rx={sw / 2}
                    ry={sd / 2}
                    fill={isJoinSrc ? '#10b981' : draggingWall?.id === el.id ? '#f59e0b' : '#065f46'}
                    fillOpacity={isJoinSrc ? '0.35' : '0.22'}
                    stroke={isJoinSrc ? '#6ee7b7' : isSelected ? '#38bdf8' : '#34d399'}
                    strokeWidth={isSelected ? 2.2 : 1.6}
                  />
                  <line x1={-sw / 2} y1={0} x2={sw / 2} y2={0} stroke="#34d399" strokeOpacity="0.55" />
                  <line x1={0} y1={-sd / 2} x2={0} y2={sd / 2} stroke="#34d399" strokeOpacity="0.55" />
                  <circle cx={0} cy={0} r={Math.min(sw, sd) * 0.14} fill="none" stroke="#6ee7b7" strokeWidth={1.2} />
                </g>
              ) : (
                <g>
                  <polygon
                    points={polyPts}
                    fill={isJoinSrc ? '#10b981' : draggingWall?.id === el.id ? '#f59e0b' : '#991b1b'}
                    fillOpacity={isJoinSrc ? '0.36' : draggingWall?.id === el.id ? '0.34' : '0.24'}
                    stroke={isJoinSrc ? '#6ee7b7' : draggingWall?.id === el.id ? '#fde047' : isSelected ? '#ffffff' : '#ef4444'}
                    strokeWidth={isSelected || isJoinSrc ? 2.6 : 1.8}
                    strokeDasharray="7 3"
                  />
                  {el.roofStyle === 'mansard' && (
                    <polygon
                      points={rCorners.map(([cx, cz]) => `${cx * 0.55 * SCALE},${cz * 0.55 * SCALE}`).join(' ')}
                      fill="none"
                      stroke="#fca5a5"
                      strokeWidth={1.3}
                    />
                  )}
                  {el.roofStyle === 'flat' && (
                    <polygon
                      points={rCorners.map(([cx, cz]) => `${cx * 0.88 * SCALE},${cz * 0.88 * SCALE}`).join(' ')}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={1.2}
                    />
                  )}
                  {el.roofStyle === 'butterfly' && ridgePts && (
                    <line
                      x1={ridgePts[0][0] * SCALE}
                      y1={ridgePts[0][1] * SCALE}
                      x2={ridgePts[1][0] * SCALE}
                      y2={ridgePts[1][1] * SCALE}
                      stroke="#38bdf8"
                      strokeWidth={2.4}
                      strokeDasharray="4 2"
                    />
                  )}
                </g>
              )}
              {ridgePts && (
                <>
                  <line
                    x1={ridgePts[0][0] * SCALE}
                    y1={ridgePts[0][1] * SCALE}
                    x2={ridgePts[1][0] * SCALE}
                    y2={ridgePts[1][1] * SCALE}
                    stroke="#fca5a5"
                    strokeWidth={1.8}
                  />
                  {(el.roofStyle === 'hip' || !el.roofStyle) &&
                    (ridgeAxis === 'x' ? (
                      <>
                        <line x1={rCorners[0][0] * SCALE} y1={rCorners[0][1] * SCALE} x2={ridgePts[0][0] * SCALE} y2={ridgePts[0][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[3][0] * SCALE} y1={rCorners[3][1] * SCALE} x2={ridgePts[0][0] * SCALE} y2={ridgePts[0][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[1][0] * SCALE} y1={rCorners[1][1] * SCALE} x2={ridgePts[1][0] * SCALE} y2={ridgePts[1][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[2][0] * SCALE} y1={rCorners[2][1] * SCALE} x2={ridgePts[1][0] * SCALE} y2={ridgePts[1][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                      </>
                    ) : (
                      <>
                        <line x1={rCorners[0][0] * SCALE} y1={rCorners[0][1] * SCALE} x2={ridgePts[0][0] * SCALE} y2={ridgePts[0][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[1][0] * SCALE} y1={rCorners[1][1] * SCALE} x2={ridgePts[0][0] * SCALE} y2={ridgePts[0][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[2][0] * SCALE} y1={rCorners[2][1] * SCALE} x2={ridgePts[1][0] * SCALE} y2={ridgePts[1][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                        <line x1={rCorners[3][0] * SCALE} y1={rCorners[3][1] * SCALE} x2={ridgePts[1][0] * SCALE} y2={ridgePts[1][1] * SCALE} stroke="#f87171" strokeOpacity="0.7" />
                      </>
                    ))}
                </>
              )}

            </g>
          );
        })()}

        {el.type === 'glbmodel' && (
          <g>
            <rect
              x={-sw / 2}
              y={-sd / 2}
              width={sw}
              height={sd}
              fill="#0d9488"
              fillOpacity="0.28"
              stroke={draggingWall?.id === el.id ? '#f59e0b' : isSelected ? '#ffffff' : '#2dd4bf'}
              strokeWidth={isSelected ? 2.4 : 1.5}
            />
            <line x1={-sw / 2} y1={-sd / 2} x2={sw / 2} y2={sd / 2} stroke="#5eead4" strokeWidth={0.8} strokeDasharray="3 2" />
            <line x1={sw / 2} y1={-sd / 2} x2={-sw / 2} y2={sd / 2} stroke="#5eead4" strokeWidth={0.8} strokeDasharray="3 2" />
            <text textAnchor="middle" y={3} fill="#ccfbf1" fontSize="9" fontWeight="bold" fontFamily="monospace">
              GLB
            </text>
          </g>
        )}

        {el.type === 'stair' && (() => {
          const sm = computeStairMetrics(el, levels);
          const isSpiral = sm.style === 'spiral_metal' || sm.style === 'spiral_designer' || sm.style === 'helical' || sm.style === 'curved_modern';
          const isU = sm.style === 'u_shape';
          const stepLinesCount = isU ? 8 : 11;
          return (
            <g>
              {isSpiral ? (
                <g>
                  <circle
                    cx={0}
                    cy={0}
                    r={Math.min(sw, sd) / 2}
                    fill="#f59e0b"
                    fillOpacity="0.18"
                    stroke={isSelected ? '#38bdf8' : '#f59e0b'}
                    strokeWidth={isSelected ? 2.2 : 1.6}
                  />
                  <circle cx={0} cy={0} r={Math.max(4, Math.min(sw, sd) * 0.1)} fill="#f59e0b" />
                  {Array.from({ length: 12 }).map((_, i) => {
                    const ang = (i / 12) * Math.PI * 2;
                    const rOut = Math.min(sw, sd) / 2;
                    return (
                      <line
                        key={`sp2d-${i}`}
                        x1={0}
                        y1={0}
                        x2={Math.cos(ang) * rOut}
                        y2={Math.sin(ang) * rOut}
                        stroke="#fbbf24"
                        strokeWidth={0.9}
                        strokeOpacity="0.7"
                      />
                    );
                  })}
                </g>
              ) : (
                <g>
                  <rect
                    x={-sw / 2}
                    y={-sd / 2}
                    width={sw}
                    height={sd}
                    fill="#f59e0b"
                    fillOpacity="0.15"
                    stroke={isSelected ? '#38bdf8' : '#f59e0b'}
                    strokeWidth={isSelected ? 2.2 : 1.6}
                  />
                  {/* Garis Anak Tangga & Bordes */}
                  {isU ? (
                    <>
                      <line x1={0} y1={-sd / 2 + sm.flightWidth * SCALE} x2={0} y2={sd / 2} stroke="#fbbf24" strokeWidth={1.4} />
                      <line x1={-sw / 2} y1={-sd / 2 + sm.flightWidth * SCALE} x2={sw / 2} y2={-sd / 2 + sm.flightWidth * SCALE} stroke="#fbbf24" strokeWidth={1.2} />
                      {Array.from({ length: stepLinesCount }).map((_, i) => {
                        const y = -sd / 2 + sm.flightWidth * SCALE + ((sd - sm.flightWidth * SCALE) * (i + 1)) / (stepLinesCount + 1);
                        return <line key={`tu-${i}`} x1={-sw / 2} y1={y} x2={sw / 2} y2={y} stroke="#fbbf24" strokeWidth={0.8} strokeOpacity="0.75" />;
                      })}
                      {/* Panah Naik */}
                      <line x1={-sw / 4} y1={sd * 0.35} x2={-sw / 4} y2={-sd * 0.15} stroke="#fef08a" strokeWidth={1.6} />
                      <polygon points={`${-sw / 4},${-sd * 0.22} ${-sw / 4 - 4},${-sd * 0.12} ${-sw / 4 + 4},${-sd * 0.12}`} fill="#fef08a" />
                    </>
                  ) : (
                    <>
                      {Array.from({ length: stepLinesCount }).map((_, i) => {
                        const y = -sd / 2 + (sd * (i + 1)) / (stepLinesCount + 1);
                        return <line key={`ts-${i}`} x1={-sw / 2} y1={y} x2={sw / 2} y2={y} stroke="#fbbf24" strokeWidth={0.85} strokeOpacity="0.75" />;
                      })}
                      <line x1={0} y1={sd * 0.35} x2={0} y2={-sd * 0.28} stroke="#fef08a" strokeWidth={1.6} />
                      <polygon points={`0,${-sd * 0.36} -4,${-sd * 0.25} 4,${-sd * 0.25}`} fill="#fef08a" />
                    </>
                  )}
                </g>
              )}
              <text textAnchor="middle" y={4} fill="#fef08a" fontSize="9" fontWeight="bold">
                NAIK {sm.span.baseLevel.id}→{sm.span.topLevel.id}
              </text>
            </g>
          );
        })()}

        {el.type === 'family' && (() => {
          const famDef = families.find((f) => f.id === el.familyId);
          return (
            <g>
              <rect
                x={-sw / 2}
                y={-sd / 2}
                width={sw}
                height={sd}
                fill="#ec4899"
                fillOpacity="0.22"
                stroke={draggingWall?.id === el.id ? '#f59e0b' : isSelected ? '#ffffff' : '#f472b6'}
                strokeWidth={isSelected ? 2.4 : 1.5}
              />
              <line x1={-sw / 2} y1={-sd / 2} x2={sw / 2} y2={sd / 2} stroke="#f9a8d4" strokeWidth={0.75} strokeOpacity="0.55" />
              <line x1={sw / 2} y1={-sd / 2} x2={-sw / 2} y2={sd / 2} stroke="#f9a8d4" strokeWidth={0.75} strokeOpacity="0.55" />
              {famDef &&
                Array.isArray(famDef.parts) &&
                famDef.parts.map((part) => {
                  const px = (part.relPos?.[0] || 0) * sw;
                  const pz = (part.relPos?.[2] || 0) * sd;
                  const pw = Math.max(3, (part.relSize?.[0] || 0.2) * sw);
                  const pd = Math.max(3, (part.relSize?.[2] || 0.2) * sd);
                  return (
                    <rect
                      key={`f2d-${part.id}`}
                      x={px - pw / 2}
                      y={pz - pd / 2}
                      width={pw}
                      height={pd}
                      fill="none"
                      stroke="#fbcfe8"
                      strokeWidth={0.85}
                    />
                  );
                })}
              <text textAnchor="middle" y={-sd / 2 - 4} fill="#fbcfe8" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                {(el.name || famDef?.name || 'PROP').slice(0, 18)}
              </text>
            </g>
          );
        })()}

        {el.type === 'wall' && (() => {
          const wallFill =
            joinWallSourceId === el.id
              ? '#10b981'
              : draggingWall?.id === el.id
              ? '#f59e0b'
              : isSelected
              ? '#38bdf8'
              : 'url(#classicWallHatch)';
          const wallStroke =
            joinWallSourceId === el.id
              ? '#6ee7b7'
              : draggingWall?.id === el.id
              ? '#fef08a'
              : isSelected
              ? '#ffffff'
              : '#f8fafc';
          const wallStrokeW = joinWallSourceId === el.id || isSelected ? 2.4 : 1.5;
          const curved = isCurvedWall(el);
          const glassW = isGlassWall(el);

          let wallShape2D;
          if (glassW && !curved) {
            const gp = getGlassWallParams(el);
            const gPoly = getWallFootprintLocal2D(el)
              .map(([lx, lz]) => `${(lx * SCALE).toFixed(2)},${(lz * SCALE).toFixed(2)}`)
              .join(' ');
            const innerW2D = sw - gp.frameWidth * 2 * SCALE;
            wallShape2D = (
              <g>
                <polygon
                  points={gPoly}
                  fill={isSelected ? '#38bdf8' : '#0ea5e9'}
                  fillOpacity="0.34"
                  stroke={isSelected ? '#ffffff' : gp.alumSpec.hex === '#f1f5f9' ? '#e2e8f0' : '#38bdf8'}
                  strokeWidth={isSelected ? 2.2 : 1.4}
                />
                <line x1={-sw / 2} y1={-1.2} x2={sw / 2} y2={-1.2} stroke="#bae6fd" strokeWidth={1.1} />
                <line x1={-sw / 2} y1={1.2} x2={sw / 2} y2={1.2} stroke="#bae6fd" strokeWidth={1.1} />
                {Array.from({ length: gp.cols + 1 }).map((_, mi) => {
                  const mx = -sw / 2 + gp.frameWidth * SCALE + (innerW2D * mi) / gp.cols;
                  return (
                    <rect
                      key={`m2d-${mi}`}
                      x={mx - 2.2}
                      y={-sd / 2 - 0.5}
                      width={4.4}
                      height={sd + 1}
                      fill={gp.alumSpec.hex}
                      stroke="#cbd5e1"
                      strokeWidth={0.6}
                    />
                  );
                })}
              </g>
            );
          } else if (curved) {
            const pts = sampleWallCurvePoints(el, 24);
            const hd = el.dimensions[2] / 2;
            const outerPts = pts.map((p) => `${((p.x + p.nx * hd) * SCALE).toFixed(1)},${((p.z + p.nz * hd) * SCALE).toFixed(1)}`);
            const innerPts = [...pts].reverse().map((p) => `${((p.x - p.nx * hd) * SCALE).toFixed(1)},${((p.z - p.nz * hd) * SCALE).toFixed(1)}`);
            wallShape2D = (
              <polygon
                points={[...outerPts, ...innerPts].join(' ')}
                fill={glassW ? '#0ea5e9' : wallFill}
                fillOpacity={glassW ? '0.38' : '1'}
                stroke={glassW ? '#38bdf8' : wallStroke}
                strokeWidth={wallStrokeW}
              />
            );
          } else {
            const polyPts = getWallFootprintLocal2D(el)
              .map(([lx, lz]) => `${(lx * SCALE).toFixed(2)},${(lz * SCALE).toFixed(2)}`)
              .join(' ');
            wallShape2D = (
              <polygon
                points={polyPts}
                fill={glassW ? '#0ea5e9' : wallFill}
                fillOpacity={glassW ? '0.38' : '1'}
                stroke={glassW ? '#38bdf8' : wallStroke}
                strokeWidth={wallStrokeW}
                strokeLinejoin="miter"
              />
            );
          }

          return (
          <>
            {wallShape2D}
            {hosted.map((op) => {
              const ow = op.dimensions[0] * SCALE;
              const ox = (op.offsetAlongWall || 0) * SCALE;
              const opSel = selectedId === op.id;

              return (
                <g
                  key={op.id}
                  transform={`translate(${ox}, 0)`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeTool === 'wall' || activeTool === 'glassWall') {
                      handleWallChainClick(clientToWorld(e.clientX, e.clientY), el, e.shiftKey);
                      return;
                    }
                    selectElement(op.id, Boolean(e.ctrlKey || e.metaKey), Boolean(e.altKey));
                  }}
                >
                  <rect x={-ow / 2} y={-sd / 2 - 1} width={ow} height={sd + 2} fill="#0b1120" />
                  {(op.type === 'door' && (op.doorStyle === 'empty_opening' || op.doorStyle === 'empty_arch')) ||
                  (op.type === 'window' && op.windowStyle === 'empty_opening') ? (
                    <>
                      <line x1={-ow / 2} y1={-sd / 2} x2={ow / 2} y2={-sd / 2} stroke={opSel ? '#38bdf8' : '#94a3b8'} strokeWidth={1.1} strokeDasharray="3 2" />
                      <line x1={-ow / 2} y1={sd / 2} x2={ow / 2} y2={sd / 2} stroke={opSel ? '#38bdf8' : '#94a3b8'} strokeWidth={1.1} strokeDasharray="3 2" />
                    </>
                  ) : op.type === 'door' ? (() => {
                    const isInward = op.swingDirection === 'inward';
                    const dirY = isInward ? -1 : 1;
                    const sweepFlag = isInward ? 1 : 0;
                    return (
                      <>
                        <line
                          x1={-ow / 2}
                          y1={0}
                          x2={-ow / 2}
                          y2={dirY * ow}
                          stroke={opSel ? '#38bdf8' : '#fbbf24'}
                          strokeWidth={2.2}
                        />
                        <path
                          d={`M ${-ow / 2} ${dirY * ow} A ${ow} ${ow} 0 0 ${sweepFlag} ${ow / 2} 0`}
                          fill="none"
                          stroke={opSel ? '#38bdf8' : '#fbbf24'}
                          strokeWidth={1}
                          strokeDasharray="3 2"
                        />
                      </>
                    );
                  })() : (
                    <>
                      <rect
                        x={-ow / 2}
                        y={-sd / 2}
                        width={ow}
                        height={sd}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={1.2}
                      />
                      <line x1={-ow / 2} y1={0} x2={ow / 2} y2={0} stroke="#38bdf8" strokeWidth={1.8} />
                    </>
                  )}
                </g>
              );
            })}
          </>
          );
        })()}

        {el.type === 'pool' && (() => {
          const cw = (el.copingWidth || 0.45) * SCALE;
          return (
            <g>
              {/* Bibir Dek Coping */}
              <rect
                x={-sw / 2 - cw}
                y={-sd / 2 - cw}
                width={sw + cw * 2}
                height={sd + cw * 2}
                fill="#cbd5e1"
                fillOpacity="0.35"
                stroke={isSelected ? '#38bdf8' : '#94a3b8'}
                strokeWidth={isSelected ? 2 : 1.2}
              />
              {/* Air Kolam Renang */}
              <rect
                x={-sw / 2}
                y={-sd / 2}
                width={sw}
                height={sd}
                fill="#0284c7"
                fillOpacity="0.45"
                stroke="#38bdf8"
                strokeWidth={1.8}
              />
              {/* Garis Gelombang Air CAD */}
              {[-0.25, 0, 0.25].map((fy, idx) => (
                <path
                  key={`pw2d-${idx}`}
                  d={`M ${(-sw * 0.38).toFixed(1)} ${(sd * fy).toFixed(1)} Q ${(-sw * 0.19).toFixed(1)} ${(sd * fy - 5).toFixed(1)}, 0 ${(sd * fy).toFixed(1)} T ${(sw * 0.38).toFixed(1)} ${(sd * fy).toFixed(1)}`}
                  fill="none"
                  stroke="#bae6fd"
                  strokeWidth={1.1}
                  strokeOpacity="0.8"
                />
              ))}
              <text textAnchor="middle" y={4} fill="#e0f2fe" fontSize="9.5" fontWeight="bold">
                KOLAM {w}×{d}m
              </text>
            </g>
          );
        })()}

        {el.type === 'column' && (
          <g>
            <rect
              x={-sw / 2}
              y={-sd / 2}
              width={sw}
              height={sd}
              fill={draggingWall?.id === el.id ? '#f59e0b' : isSelected ? '#38bdf8' : '#f97316'}
              stroke={isSelected ? '#ffffff' : '#fed7aa'}
              strokeWidth={isSelected ? 2.4 : 1.6}
            />
            <line x1={-sw / 2} y1={-sd / 2} x2={sw / 2} y2={sd / 2} stroke="#0f172a" strokeWidth={1.2} />
            <line x1={sw / 2} y1={-sd / 2} x2={-sw / 2} y2={sd / 2} stroke="#0f172a" strokeWidth={1.2} />
          </g>
        )}

        {(el.type === 'pipe' || el.type === 'duct') && (
          <rect
            x={-sw / 2}
            y={-sd / 2}
            width={sw}
            height={sd}
            fill={el.type === 'pipe' ? '#0ea5e9' : '#a855f7'}
            fillOpacity="0.6"
            stroke={isSelected ? '#ffffff' : el.type === 'pipe' ? '#38bdf8' : '#c084fc'}
            strokeWidth={1.5}
          />
        )}

        {/* v11.0: UNIVERSAL 2D HANDLES UNTUK SEMUA ELEMEN TERPILIH */}
        {isPrimarySelected && activeTool !== 'joinWall' && activeTool !== 'wall' && activeTool !== 'measure' && (() => {
          if (isLinearElement(el.type)) {
            return (
              <g>
                {[-sw / 2, sw / 2].map((ex, idx) => (
                  <circle
                    key={`lep2d-${idx}`}
                    cx={ex}
                    cy={0}
                    r={6.5}
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth={1.8}
                    className="cursor-grab"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      startRoofHandleDrag(el.id, 'endpoint', idx, clientToWorld(e.clientX, e.clientY));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
                {[-sd / 2 - 7, sd / 2 + 7].map((ez, idx) => (
                  <rect
                    key={`lth2d-${idx}`}
                    x={-4.5}
                    y={ez - 4.5}
                    width={9}
                    height={9}
                    rx={2}
                    fill="#22d3ee"
                    stroke="#0f172a"
                    strokeWidth={1.4}
                    className="cursor-ns-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      startRoofHandleDrag(el.id, 'thickness', idx, clientToWorld(e.clientX, e.clientY));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
              </g>
            );
          }

          if (isPolygonElement(el.type) || isBoxResizeElement(el.type)) {
            const uCorners = getElementLocalCorners(el);
            const edges2d = [0, 1, 2, 3].map((idx) => {
              const a = uCorners[idx];
              const b = uCorners[(idx + 1) % 4];
              return { idx, mx: ((a[0] + b[0]) / 2) * SCALE, mz: ((a[1] + b[1]) / 2) * SCALE };
            });
            const f0 = uCorners[0];
            const f1 = uCorners[1];
            const fmX = ((f0[0] + f1[0]) / 2) * SCALE;
            const fmZ = ((f0[1] + f1[1]) / 2) * SCALE;
            const fdx = f1[0] - f0[0];
            const fdz = f1[1] - f0[1];
            const fLen = Math.hypot(fdx, fdz) || 1;
            let fnx = -fdz / fLen;
            let fnz = fdx / fLen;
            if (fmX * fnx + fmZ * fnz < 0) {
              fnx = -fnx;
              fnz = -fnz;
            }
            const rotHx = fmX + fnx * 32;
            const rotHz = fmZ + fnz * 32;

            return (
              <g>
                {uCorners.map(([cx, cz], idx) => (
                  <circle
                    key={`uc2d-${idx}`}
                    cx={cx * SCALE}
                    cy={cz * SCALE}
                    r={6}
                    fill="#fbbf24"
                    stroke="#0f172a"
                    strokeWidth={1.6}
                    className="cursor-grab"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      startRoofHandleDrag(el.id, 'corner', idx, clientToWorld(e.clientX, e.clientY));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
                {edges2d.map(({ idx, mx, mz }) => (
                  <rect
                    key={`ue2d-${idx}`}
                    x={mx - 4.5}
                    y={mz - 4.5}
                    width={9}
                    height={9}
                    rx={2}
                    fill="#22d3ee"
                    stroke="#0f172a"
                    strokeWidth={1.4}
                    className="cursor-nwse-resize"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      startRoofHandleDrag(el.id, 'edge', idx, clientToWorld(e.clientX, e.clientY));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
                <line x1={fmX} y1={fmZ} x2={rotHx} y2={rotHz} stroke="#f43f5e" strokeWidth={1.5} strokeDasharray="3 2" />
                <circle
                  cx={rotHx}
                  cy={rotHz}
                  r={5.5}
                  fill="#f43f5e"
                  stroke="#ffffff"
                  strokeWidth={1.4}
                  className="cursor-pointer"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    startRoofHandleDrag(el.id, 'rotate', 0, clientToWorld(e.clientX, e.clientY));
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              </g>
            );
          }

          return null;
        })()}
      </g>
    );
  };

  return (
    <div className="relative flex-1 h-full bg-[#05080f] overflow-hidden border-r border-slate-800">
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/95 border border-slate-700 px-2.5 py-1.5 rounded-xl text-[11px] shadow-xl max-w-[92%]">
        <span className="font-black text-amber-300 font-mono tracking-tight">2D CAD CLASSIC</span>
        <span className="text-slate-700">|</span>

        {/* Pemilih Lantai Khusus 2D (Anti Tumpang Tindih!) */}
        <div className="flex items-center gap-0.5 bg-slate-950/85 p-0.5 rounded-lg border border-slate-800">
          {sortedLevels.map((lvl) => {
            const countLvl = elements.filter((e) => e.levelId === lvl.id && !e.hostId).length;
            return (
              <button
                key={lvl.id}
                onClick={() => setActiveLevel(lvl.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition whitespace-nowrap ${
                  activeLevel === lvl.id
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title={`Edit ${lvl.name} (+${lvl.elevation}m • ${countLvl} elemen)`}
              >
                {lvl.id} (+{lvl.elevation}m)
              </button>
            );
          })}
          <button
            onClick={() => setShowLevelManagerModal(true)}
            className="px-1.5 py-0.5 rounded bg-emerald-700/85 hover:bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-0.5 ml-0.5 whitespace-nowrap"
            title="Buat Lantai 2 / Lantai Baru & Kelola Geser Lantai"
          >
            <Plus size={11} /> Lantai
          </button>
        </div>

        {/* Toggle Bayangan Lantai Bawah (Underlay Referensi Non-Klik) */}
        {prevLevelObj && (
          <button
            onClick={toggle2DUnderlay}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition whitespace-nowrap ${
              show2DUnderlay
                ? 'bg-cyan-950/80 border-cyan-500/60 text-cyan-200'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title={`Tampilkan bayangan redup ${prevLevelObj.name} di bawah untuk acuan tanpa tumpang tindih`}
          >
            {show2DUnderlay ? <Eye size={11} /> : <EyeOff size={11} />}
            <span>Acuan {prevLevelObj.id}</span>
          </button>
        )}

        {/* Geser Lantai Aktif di 2D */}
        <div className="flex items-center gap-0.5 bg-slate-950/85 p-0.5 rounded-lg border border-slate-800" title={`Geser semua elemen di ${currentLevelObj.name}`}>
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

        <span className="font-mono text-slate-400 text-[10px]">
          X:{cursorWorld.x.toFixed(1)} Z:{cursorWorld.z.toFixed(1)}
        </span>
      </div>

      {viewMode === '2d' && <CanvasOverlayUI canvasKind="2d" />}

      {/* v33.1: Legenda Warna Classic CAD 2D (Collapsible di Kiri Bawah) */}
      <div className="absolute bottom-20 left-3 z-20 bg-slate-950/95 border border-slate-700/90 rounded-xl shadow-xl text-[9.5px] max-w-[290px]">
        <button
          onClick={() => setShowClassicLegend((v) => !v)}
          className="w-full px-2.5 py-1 flex items-center justify-between gap-2 text-amber-300 font-mono font-bold hover:bg-slate-900 rounded-xl"
          title="Tampilkan / sembunyikan legenda warna elemen 2D Classic"
        >
          <span>LEGEND WARNA 2D CLASSIC</span>
          <span className="text-slate-400">{showClassicLegend ? '−' : '+'}</span>
        </button>
        {showClassicLegend && (
          <div className="px-2.5 pb-2.5 pt-1 border-t border-slate-800 space-y-2">
            <div className="grid grid-cols-3 gap-x-2 gap-y-1 font-mono">
              {CLASSIC_2D_LEGEND.map((item) => (
                <div key={item.label} className="flex items-center gap-1 text-slate-200 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border border-white/40 shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
              ))}
            </div>

            {/* Pengaturan Ukuran Grid & Kecerahan / Warna Grid 2D (ramah mata & layar gelap) */}
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-cyan-300 text-[9.5px] uppercase">
                  Grid 2D ({gridPrefs.sizeM}m)
                </span>
                <label className="flex items-center gap-1 text-[9.5px] text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={gridPrefs.visible}
                    onChange={(e) => setGridPrefs((p) => ({ ...p, visible: e.target.checked }))}
                    className="accent-cyan-400"
                  />
                  <span>Tampil</span>
                </label>
              </div>

              <div className="flex items-center gap-1">
                {[0.25, 0.5, 1, 2, 5].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setGridPrefs((p) => ({ ...p, sizeM: sz }))}
                    className={`flex-1 py-0.5 rounded border text-[9px] font-mono transition ${
                      Math.abs(gridPrefs.sizeM - sz) < 0.01
                        ? 'bg-cyan-600 border-cyan-300 text-white font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/60'
                    }`}
                  >
                    {sz}m
                  </button>
                ))}
                <input
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={gridPrefs.sizeM}
                  onChange={(e) =>
                    setGridPrefs((p) => ({
                      ...p,
                      sizeM: Math.max(0.1, Math.min(20, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-12 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-right font-mono text-[9.5px] text-cyan-200"
                  title="Ukuran grid custom (meter)"
                />
              </div>

              <div className="grid grid-cols-4 gap-1">
                {[
                  { id: 'standard', label: 'Normal', minor: '#1e2f48', major: '#3b5678', opacity: 0.72 },
                  { id: 'bright', label: 'Terang', minor: '#2f4666', major: '#5c82b0', opacity: 0.85 },
                  { id: 'high', label: 'Kontras', minor: '#4fa3c7', major: '#a5f3fc', opacity: 0.9 },
                  { id: 'amber', label: 'Kuning', minor: '#7a6328', major: '#fbbf24', opacity: 0.88 },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() =>
                      setGridPrefs((p) => ({
                        ...p,
                        preset: pr.id,
                        minorColor: pr.minor,
                        majorColor: pr.major,
                        opacity: pr.opacity,
                        visible: true,
                      }))
                    }
                    className={`py-0.5 px-1 rounded border text-[9px] font-bold transition ${
                      gridPrefs.preset === pr.id
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <label className="flex items-center gap-1 text-[9px] text-slate-300 shrink-0" title="Warna garis grid utama">
                  <span>Warna</span>
                  <input
                    type="color"
                    value={gridPrefs.majorColor}
                    onChange={(e) => {
                      const hex = e.target.value;
                      setGridPrefs((p) => ({
                        ...p,
                        preset: 'custom',
                        majorColor: hex,
                        minorColor: hex,
                        visible: true,
                      }));
                    }}
                    className="w-5 h-4 rounded border border-slate-600 bg-transparent cursor-pointer"
                  />
                </label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={gridPrefs.opacity}
                  onChange={(e) => setGridPrefs((p) => ({ ...p, opacity: Number(e.target.value), visible: true }))}
                  className="flex-1 accent-cyan-400"
                  title="Kecerahan / transparansi garis grid"
                />
                <span className="font-mono text-[9px] text-slate-200 w-7 text-right">
                  {Math.round(gridPrefs.opacity * 100)}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={`absolute bottom-20 z-20 flex flex-col items-end gap-1.5 transition-all ${rightPanelCollapsed ? 'right-3' : 'right-[340px]'}`}>
        {/* Kontrol Geser Canvas 2D */}
        <div className="flex flex-col items-center gap-1 bg-slate-900/92 border border-slate-700 p-1.5 rounded-xl shadow-xl">
          <button
            onClick={() => setActiveTool(activeTool === 'panCanvas' ? 'select' : 'panCanvas')}
            className={`w-full flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold ${
              activeTool === 'panCanvas'
                ? 'bg-sky-500 text-white shadow'
                : 'bg-slate-800 text-sky-300 hover:bg-slate-700'
            }`}
            title="Geser Canvas 2D dengan klik-kiri seret (H)"
          >
            <Hand size={12} />
            <span>{activeTool === 'panCanvas' ? 'Pan 2D: ON' : 'Geser 2D'}</span>
          </button>
          <div className="grid grid-cols-3 gap-0.5">
            <div />
            <button onClick={() => triggerCanvasPan(0, -1)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Denah ke Atas">
              <ArrowUp size={12} />
            </button>
            <div />
            <button onClick={() => triggerCanvasPan(-1, 0)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Denah ke Kiri">
              <ArrowLeft size={12} />
            </button>
            <button onClick={triggerCanvasResetView} className="p-1 rounded bg-slate-800 hover:bg-amber-600 text-amber-300 hover:text-white" title="Reset Posisi Denah">
              <RotateCcw size={11} />
            </button>
            <button onClick={() => triggerCanvasPan(1, 0)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Denah ke Kanan">
              <ArrowRight size={12} />
            </button>
            <div />
            <button onClick={() => triggerCanvasPan(0, 1)} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Geser Denah ke Bawah">
              <ArrowDown size={12} />
            </button>
            <div />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-700 p-1 rounded-lg text-xs">
          <button onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))} className="px-2 py-0.5 hover:bg-slate-800 rounded">
            −
          </button>
          <span className="px-2 font-mono text-slate-300">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(3.5, z + 0.2))} className="px-2 py-0.5 hover:bg-slate-800 rounded">
            +
          </button>
          <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-2 py-0.5 text-sky-400 hover:bg-slate-800 rounded">
            Reset
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        className={`w-full h-full ${activeTool === 'panCanvas' ? (panDrag ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-crosshair'}`}
        onClick={handleSvgClick}
        onMouseDown={handleSvgMouseDown}
        onWheel={handleWheel}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
        onMouseLeave={handleSvgMouseUp}
      >
        <defs>
          <pattern
            id="cadGridMinor"
            width={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1)}
            height={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1)}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1)} 0 L 0 0 0 ${SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1)}`}
              fill="none"
              stroke={gridPrefs.minorColor}
              strokeOpacity={gridPrefs.preset === 'custom' ? gridPrefs.opacity * 0.45 : gridPrefs.opacity * 0.72}
              strokeWidth={gridPrefs.preset === 'high' ? 1.0 : 0.9}
            />
          </pattern>
          <pattern
            id="cadGrid"
            width={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)}
            height={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)}
            patternUnits="userSpaceOnUse"
          >
            <rect
              width={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)}
              height={SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)}
              fill="url(#cadGridMinor)"
            />
            <path
              d={`M ${SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)} 0 L 0 0 0 ${SCALE * zoom * Math.max(0.1, Number(gridPrefs.sizeM) || 1) * (gridPrefs.sizeM === 0.25 ? 4 : 5)}`}
              fill="none"
              stroke={gridPrefs.majorColor}
              strokeOpacity={gridPrefs.opacity}
              strokeWidth={gridPrefs.preset === 'high' || gridPrefs.preset === 'amber' ? 1.6 : 1.35}
            />
          </pattern>
          <pattern id="classicWallHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#cbd5e1" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#64748b" strokeWidth="1.3" />
          </pattern>
          <pattern id="classicFloorHatch" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="#172c4d" fillOpacity="0.52" />
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#3b82f6" strokeOpacity="0.28" strokeWidth="0.7" />
          </pattern>
        </defs>
        {gridPrefs.visible && <rect width="100%" height="100%" fill="url(#cadGrid)" />}

        <g transform={`translate(${(svgRef.current?.clientWidth || 700) / 2 + pan.x}, ${(svgRef.current?.clientHeight || 500) / 2 + pan.y}) scale(${zoom})`}>
          {/* Saved Land Boundary & Adjacent Road Strips (from New Project Blueprint) */}
          {budgetConfig?.siteConfig?.showInViewport !== false &&
            Array.isArray(budgetConfig?.siteConfig?.points) &&
            budgetConfig.siteConfig.points.length >= 3 && (() => {
              const sc = budgetConfig.siteConfig;
              const polyPts = sc.points.map((p) => `${(p.x * SCALE).toFixed(1)},${(p.z * SCALE).toFixed(1)}`).join(' ');
              const roads = buildRoadStrips(sc);
              return (
                <g pointerEvents="none" opacity="0.9">
                  {roads.map((r) => {
                    const rx = (r.x - r.w / 2) * SCALE;
                    const ry = (r.z - r.d / 2) * SCALE;
                    const rw = r.w * SCALE;
                    const rd = r.d * SCALE;
                    const isH = r.orientation === 'h';
                    return (
                      <g key={`site-road-${r.id}`}>
                        <rect x={rx} y={ry} width={rw} height={rd} fill="#1e293b" fillOpacity="0.65" stroke="#64748b" strokeWidth="1.2" />
                        <line
                          x1={isH ? rx + 8 : rx + rw / 2}
                          y1={isH ? ry + rd / 2 : ry + 8}
                          x2={isH ? rx + rw - 8 : rx + rw / 2}
                          y2={isH ? ry + rd / 2 : ry + rd - 8}
                          stroke="#fbbf24"
                          strokeWidth="1.6"
                          strokeDasharray="12 10"
                          opacity="0.7"
                        />
                        <text
                          x={rx + rw / 2}
                          y={ry + rd / 2 + 4}
                          textAnchor="middle"
                          fill="#fde68a"
                          fontSize="11"
                          fontFamily="monospace"
                          fontWeight="bold"
                          transform={!isH ? `rotate(-90 ${rx + rw / 2} ${ry + rd / 2})` : undefined}
                        >
                          {r.label}
                        </text>
                      </g>
                    );
                  })}
                  <polygon
                    points={polyPts}
                    fill="#10b981"
                    fillOpacity="0.06"
                    stroke="#34d399"
                    strokeWidth="2.2"
                    strokeDasharray="10 6"
                  />
                </g>
              );
            })()}
          {traceUnderlay.enabled && traceUnderlay.imageUrl && (
            <image
              href={traceUnderlay.imageUrl}
              x={(traceUnderlay.offsetX - traceUnderlay.widthMeters / 2) * SCALE}
              y={(traceUnderlay.offsetZ - traceUnderlay.heightMeters / 2) * SCALE}
              width={traceUnderlay.widthMeters * SCALE}
              height={traceUnderlay.heightMeters * SCALE}
              opacity={traceUnderlay.opacity}
              preserveAspectRatio="none"
              pointerEvents="none"
            />
          )}
          {[-4, 0, 4].map((xVal, idx) => (
            <g key={`gx-${xVal}`}>
              <line x1={xVal * SCALE} y1={-5.5 * SCALE} x2={xVal * SCALE} y2={5.5 * SCALE} stroke="#334155" strokeDasharray="8 4" />
              <circle cx={xVal * SCALE} cy={-5.8 * SCALE} r={11} fill="#0f172a" stroke="#64748b" />
              <text x={xVal * SCALE} y={-5.8 * SCALE + 4} textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">
                {String.fromCharCode(65 + idx)}
              </text>
            </g>
          ))}
          {[-3, 0, 3].map((zVal, idx) => (
            <g key={`gz-${zVal}`}>
              <line x1={-6.5 * SCALE} y1={zVal * SCALE} x2={6.5 * SCALE} y2={zVal * SCALE} stroke="#334155" strokeDasharray="8 4" />
              <circle cx={-6.8 * SCALE} cy={zVal * SCALE} r={11} fill="#0f172a" stroke="#64748b" />
              <text x={-6.8 * SCALE} y={zVal * SCALE + 4} textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">
                {idx + 1}
              </text>
            </g>
          ))}

          {levelElements.filter((e) => e.type === 'floor' || e.type === 'foundation' || (e.type === 'room' && (showRoomLabels || e.showAsRealSlab))).map(renderElement2D)}
          {levelElements.filter((e) => e.type !== 'floor' && e.type !== 'foundation' && e.type !== 'room' && e.type !== 'roof').map(renderElement2D)}
          {levelElements.filter((e) => e.type === 'roof').map(renderElement2D)}

          {/* v8.0: Live 2D Connected Wall Chain Preview & Snap Marker */}
          {(activeTool === 'wall' || activeTool === 'glassWall') && wallChain.points.length > 0 && wallChain.previewPoint && (() => {
            const p1 = wallChain.points[wallChain.points.length - 1];
            const p2 = wallChain.previewPoint;
            const dist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
            return (
              <g pointerEvents="none">
                <line
                  x1={p1.x * SCALE}
                  y1={p1.z * SCALE}
                  x2={p2.x * SCALE}
                  y2={p2.z * SCALE}
                  stroke={p2.snapped ? '#10b981' : '#38bdf8'}
                  strokeWidth={(wallChain.inheritedSpec?.depth || 0.2) * SCALE}
                  strokeOpacity="0.45"
                  strokeLinecap="square"
                />
                <line
                  x1={p1.x * SCALE}
                  y1={p1.z * SCALE}
                  x2={p2.x * SCALE}
                  y2={p2.z * SCALE}
                  stroke={p2.snapped ? '#34d399' : '#7dd3fc'}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
                {dist >= 0.1 && (
                  <text
                    x={((p1.x + p2.x) / 2) * SCALE}
                    y={((p1.z + p2.z) / 2) * SCALE - 10}
                    textAnchor="middle"
                    fill="#38bdf8"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    {dist.toFixed(2)} m
                  </text>
                )}
              </g>
            );
          })()}

          {(activeTool === 'wall' || activeTool === 'glassWall') &&
            wallChain.points.map((pt, idx) => (
              <circle
                key={`cp2d-${idx}`}
                cx={pt.x * SCALE}
                cy={pt.z * SCALE}
                r={5}
                fill="#fbbf24"
                stroke="#0f172a"
                strokeWidth={1.5}
                pointerEvents="none"
              />
            ))}

          {(activeTool === 'wall' || activeTool === 'glassWall') && wallChain.previewPoint && (
            <g
              transform={`translate(${wallChain.previewPoint.x * SCALE}, ${wallChain.previewPoint.z * SCALE})`}
              pointerEvents="none"
            >
              <circle
                r={wallChain.previewPoint.snapped ? 8 : 6}
                fill={wallChain.previewPoint.snapped ? '#10b981' : '#38bdf8'}
                fillOpacity="0.35"
                stroke={wallChain.previewPoint.snapped ? '#34d399' : '#7dd3fc'}
                strokeWidth={2}
              />
              {wallChain.previewPoint.snapped && (
                <text y={-12} textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="bold">
                  SNAP
                </text>
              )}
            </g>
          )}

          {/* v9.0: Live 2D Room-Covering Roof Preview */}
          {activeTool === 'roof' && roofPreview && (() => {
            const rw = roofPreview.dimensions[0] * SCALE;
            const rd = roofPreview.dimensions[2] * SCALE;
            const rx = roofPreview.position[0] * SCALE;
            const rz = roofPreview.position[2] * SCALE;
            const rDeg = -((roofPreview.rotation?.[1] || 0) * 180) / Math.PI;
            return (
              <g transform={`translate(${rx}, ${rz}) rotate(${rDeg})`} pointerEvents="none">
                <rect
                  x={-rw / 2}
                  y={-rd / 2}
                  width={rw}
                  height={rd}
                  fill={roofPreview.detectedRoom ? '#10b981' : '#f97316'}
                  fillOpacity="0.22"
                  stroke={roofPreview.detectedRoom ? '#34d399' : '#fb923c'}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
                <text textAnchor="middle" y={4} fill="#6ee7b7" fontSize="10" fontWeight="bold">
                  Atap {roofPreview.dimensions[0]}×{roofPreview.dimensions[2]}m
                </text>
              </g>
            );
          })()}

          {/* v20.0: Live 2D Auto-Room Ceiling Preview */}
          {activeTool === 'ceiling' && ceilingPreview && (() => {
            const cw = ceilingPreview.dimensions[0] * SCALE;
            const cd = ceilingPreview.dimensions[2] * SCALE;
            const cx = ceilingPreview.position[0] * SCALE;
            const cz = ceilingPreview.position[2] * SCALE;
            const cDeg = -((ceilingPreview.rotation?.[1] || 0) * 180) / Math.PI;
            return (
              <g transform={`translate(${cx}, ${cz}) rotate(${cDeg})`} pointerEvents="none">
                <rect
                  x={-cw / 2}
                  y={-cd / 2}
                  width={cw}
                  height={cd}
                  fill="#06b6d4"
                  fillOpacity="0.22"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
                <text textAnchor="middle" y={4} fill="#a5f3fc" fontSize="10" fontWeight="bold">
                  Plafon {ceilingPreview.dimensions[0]}×{ceilingPreview.dimensions[2]}m
                </text>
              </g>
            );
          })()}

          {/* v11.0: Live 2D Auto-Room Floor Preview */}
          {activeTool === 'floor' && floorPreview && (() => {
            const fw = floorPreview.dimensions[0] * SCALE;
            const fd = floorPreview.dimensions[2] * SCALE;
            const fx = floorPreview.position[0] * SCALE;
            const fz = floorPreview.position[2] * SCALE;
            const fDeg = -((floorPreview.rotation?.[1] || 0) * 180) / Math.PI;
            return (
              <g transform={`translate(${fx}, ${fz}) rotate(${fDeg})`} pointerEvents="none">
                <rect
                  x={-fw / 2}
                  y={-fd / 2}
                  width={fw}
                  height={fd}
                  fill="#10b981"
                  fillOpacity="0.24"
                  stroke="#34d399"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
                <text textAnchor="middle" y={4} fill="#6ee7b7" fontSize="10" fontWeight="bold">
                  Pelat Lantai {floorPreview.dimensions[0]}×{floorPreview.dimensions[2]}m
                </text>
              </g>
            );
          })()}

          {/* v13.0: Live 2D Alignment, Ortho & Distance Readout Guide Lines */}
          {alignGuides.map((g, idx) => (
            <g key={`ag2d-${idx}`} pointerEvents="none">
              <line
                x1={g.x1 * SCALE}
                y1={g.z1 * SCALE}
                x2={g.x2 * SCALE}
                y2={g.z2 * SCALE}
                stroke={g.type === 'ortho' ? '#fbbf24' : g.type === 'distance' ? '#a78bfa' : '#22d3ee'}
                strokeWidth={g.type === 'distance' ? 1.4 : 1.8}
                strokeDasharray={g.type === 'distance' ? '3 3' : '6 4'}
              />
              {g.type === 'distance' && g.label && (
                <text
                  x={((g.x1 + g.x2) / 2) * SCALE}
                  y={((g.z1 + g.z2) / 2) * SCALE - 6}
                  textAnchor="middle"
                  fill="#ede9fe"
                  fontSize="10"
                  fontWeight="bold"
                >
                  {g.label}
                </text>
              )}
            </g>
          ))}

          {/* v32.0: Multi-Measure Distance 2D (Banyak Garis Ukur + Klik × untuk Hapus Satuan) */}
          {measureDraftStart && (
            <g>
              <circle
                cx={measureDraftStart[0] * SCALE}
                cy={measureDraftStart[2] * SCALE}
                r={6}
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
              <text
                x={measureDraftStart[0] * SCALE}
                y={measureDraftStart[2] * SCALE - 10}
                textAnchor="middle"
                fill="#6ee7b7"
                fontSize="9.5"
                fontWeight="bold"
              >
                Titik Awal
              </text>
            </g>
          )}

          {measurements.map((m) => {
            const x1 = m.start[0] * SCALE;
            const y1 = m.start[2] * SCALE;
            const x2 = m.end[0] * SCALE;
            const y2 = m.end[2] * SCALE;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy) || 1;
            const nx = (-dy / len) * 6;
            const ny = (dx / len) * 6;
            const label = `${m.code}: ${m.distance.toFixed(2)}m`;
            const pillW = Math.max(58, label.length * 6.5 + 18);
            return (
              <g key={m.id}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbbf24" strokeWidth={2.2} strokeDasharray="5 2" />
                <line x1={x1 - nx} y1={y1 - ny} x2={x1 + nx} y2={y1 + ny} stroke="#fbbf24" strokeWidth={1.8} />
                <line x1={x2 - nx} y1={y2 - ny} x2={x2 + nx} y2={y2 + ny} stroke="#fbbf24" strokeWidth={1.8} />
                <circle cx={x1} cy={y1} r={3.5} fill="#fbbf24" stroke="#0f172a" strokeWidth={1} />
                <circle cx={x2} cy={y2} r={3.5} fill="#fbbf24" stroke="#0f172a" strokeWidth={1} />
                <g transform={`translate(${mx}, ${my - 12})`}>
                  <rect x={-pillW / 2} y={-9} width={pillW} height={17} rx={4} fill="#0f172a" fillOpacity="0.92" stroke="#fbbf24" strokeWidth={1.2} />
                  <text x={-6} y={3} textAnchor="middle" fill="#fde047" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                    {label}
                  </text>
                  <g
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMeasurement(m.id);
                    }}
                    className="cursor-pointer"
                  >
                    <circle cx={pillW / 2 - 9} cy={-0.5} r={6.5} fill="#dc2626" />
                    <text x={pillW / 2 - 9} y={2.8} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="bold">
                      ×
                    </text>
                  </g>
                </g>
              </g>
            );
          })}

          <AiBuildCursors2D scale={SCALE} />

          {clashes.map((c) => (
            <g key={c.id} transform={`translate(${c.point[0] * SCALE}, ${c.point[2] * SCALE})`}>
              <circle r={12} fill="#ef4444" fillOpacity="0.25" stroke="#ef4444" strokeWidth={2} />
              <text y={-15} textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="bold">
                CLASH
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
