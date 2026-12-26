import React, { useState, Suspense } from 'react';
import CinemaVrayBar from './CinemaVrayBar';
import VrayStructureOverlay from './VrayStructureOverlay';
const EnterpriseHud = React.lazy(() => import('../enterprise/EnterpriseHud'));
import {
  MousePointer, Square, DoorOpen, AppWindow, Columns, Layers, Home,
  GitCommitHorizontal, Wind, Boxes, Compass, ScanEye, Eye, EyeOff,
  Tags, Sparkles, AlertTriangle, X, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Wallet, Check, Minimize2, Maximize2, Crosshair, RotateCcw, Copy, RotateCw, Trash2, AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal, Hand, Printer, Award, Wand2, TrendingUp, Waves,
  Calculator, Ruler, Minus, BoxSelect, Grid2x2, PanelTop, Info, Move, GitMerge, ArrowLeft, ArrowRight, ArrowUp, ArrowDown
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { evaluateBudgetStatus } from '../engine/budgetEngine';
import { getToolMeta } from '../engine/toolCatalog';
import { getElementTypeLabel } from '../engine/elementHandles';
import { STAIR_STYLES_META, normalizeStairStyle } from '../engine/stairGeometry';
import { WALL_STYLES_META, isCurvedWall } from '../engine/curvedWallGeometry';
import { CEILING_STYLES_META } from '../engine/ceilingGeometry';
import { WALL_ENCLOSURE_SHAPES } from '../engine/wallShapeEngine';
import { GLASS_WALL_SYSTEMS, ALUMINUM_FRAME_FINISHES, isGlassWall } from '../engine/glassWallGeometry';
import { hasWallTopRailing } from '../engine/wallRailingGeometry';

const DOCK_TOOLS = [
  { id: 'select', label: 'Select', icon: MousePointer },
  { id: 'panCanvas', label: 'Pan', icon: Hand },
  { id: 'moveWall', label: 'Geser', icon: Move },
  { id: 'joinWall', label: 'Sambung', icon: GitMerge },
  { id: 'measure', label: 'Ukur', icon: Ruler },
  { id: 'wall', label: 'Wall', icon: Square },
  { id: 'glassWall', label: 'Kaca', icon: AppWindow },
  { id: 'wallShape', label: 'Bentuk', icon: BoxSelect },
  { id: 'door', label: 'Door', icon: DoorOpen },
  { id: 'window', label: 'Win', icon: AppWindow },
  { id: 'floor', label: 'Floor', icon: Layers },
  { id: 'stair', label: 'Tangga', icon: TrendingUp },
  { id: 'ceiling', label: 'Plafon', icon: PanelTop },
  { id: 'roof', label: 'Roof', icon: Home },
  { id: 'room', label: 'Room', icon: Grid2x2 },
  { id: 'pool', label: 'Kolam', icon: Waves },
  { id: 'column', label: 'Col', icon: Columns },
  { id: 'beam', label: 'Beam', icon: Minus },
  { id: 'foundation', label: 'Pondasi', icon: BoxSelect },
  { id: 'pipe', label: 'Pipe', icon: GitCommitHorizontal },
  { id: 'duct', label: 'Duct', icon: Wind },
  { id: 'family', label: 'Family', icon: Boxes },
];

export default function CanvasOverlayUI({ canvasKind = '3d' }) {
  const [segmentsOpen, setSegmentsOpen] = useState(true);

  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const materials = useBimStore((s) => s.materials);
  const families = useBimStore((s) => s.families);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const budgetAlert = useBimStore((s) => s.budgetAlert);
  const clearBudgetAlert = useBimStore((s) => s.clearBudgetAlert);
  const injectBudget = useBimStore((s) => s.injectBudget);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const toggleXrayMode = useBimStore((s) => s.toggleXrayMode);
  const updateXrayConfig = useBimStore((s) => s.updateXrayConfig);
  const activeTool = useBimStore((s) => s.activeTool);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const toggleSegmentVisibility = useBimStore((s) => s.toggleSegmentVisibility);
  const autoAlignRoofToWalls = useBimStore((s) => s.autoAlignRoofToWalls);
  const autoOptimizeMaterialsForBudget = useBimStore((s) => s.autoOptimizeMaterialsForBudget);
  const setShowMaterialPriceModal = useBimStore((s) => s.setShowMaterialPriceModal);
  const setShowScheduleModal = useBimStore((s) => s.setShowScheduleModal);
  const setShowToolsGuideModal = useBimStore((s) => s.setShowToolsGuideModal);
  const setShowSampleAssetsModal = useBimStore((s) => s.setShowSampleAssetsModal);
  const setShowA3ExportModal = useBimStore((s) => s.setShowA3ExportModal);
  const setShowAboutModal = useBimStore((s) => s.setShowAboutModal);
  const setShowRenderModal = useBimStore((s) => s.setShowRenderModal);
  const measurements = useBimStore((s) => s.measurements);
  const measureDraftStart = useBimStore((s) => s.measureDraftStart);
  const deleteMeasurement = useBimStore((s) => s.deleteMeasurement);
  const cancelMeasureDraft = useBimStore((s) => s.cancelMeasureDraft);
  const clearMeasurement = useBimStore((s) => s.clearMeasurement);
  const selectedId = useBimStore((s) => s.selectedId);
  const joinWallSourceId = useBimStore((s) => s.joinWallSourceId);
  const nudgeSelectedWall = useBimStore((s) => s.nudgeSelectedWall);
  const startJoinFromSelectedWall = useBimStore((s) => s.startJoinFromSelectedWall);
  const cancelWallJoin = useBimStore((s) => s.cancelWallJoin);
  const budgetHudCollapsed = useBimStore((s) => s.budgetHudCollapsed);
  const toggleBudgetHud = useBimStore((s) => s.toggleBudgetHud);
  const wallChain = useBimStore((s) => s.wallChain);
  const breakWallChainPoint = useBimStore((s) => s.breakWallChainPoint);
  const finishWallChain = useBimStore((s) => s.finishWallChain);
  const finishMouldingChain = useBimStore((s) => s.finishMouldingChain);
  const mouldingChain = useBimStore((s) => s.mouldingChain);
  const fitSelectedRoofToRoom = useBimStore((s) => s.fitSelectedRoofToRoom);
  const snapSelectedRoofCornersToWalls = useBimStore((s) => s.snapSelectedRoofCornersToWalls);
  const resizeSelectedRoofByFactor = useBimStore((s) => s.resizeSelectedRoofByFactor);
  const resetSelectedRoofToRect = useBimStore((s) => s.resetSelectedRoofToRect);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const clearSelection = useBimStore((s) => s.clearSelection);
  const duplicateSelectedElement = useBimStore((s) => s.duplicateSelectedElement);
  const rotateSelected90 = useBimStore((s) => s.rotateSelected90);
  const deleteSelectedElements = useBimStore((s) => s.deleteSelectedElements);
  const autoFloorEnabled = useBimStore((s) => s.autoFloorEnabled);
  const toggleAutoFloor = useBimStore((s) => s.toggleAutoFloor);
  const toolInfoCollapsed = useBimStore((s) => s.toolInfoCollapsed);
  const toggleToolInfo = useBimStore((s) => s.toggleToolInfo);
  const joinSelectedElements = useBimStore((s) => s.joinSelectedElements);
  const orthoLock = useBimStore((s) => s.orthoLock);
  const toggleOrthoLock = useBimStore((s) => s.toggleOrthoLock);
  const alignSelectedElements = useBimStore((s) => s.alignSelectedElements);
  const straightenSelectedElements = useBimStore((s) => s.straightenSelectedElements);
  const applyRoofSlopePreset = useBimStore((s) => s.applyRoofSlopePreset);
  const clashes = useBimStore((s) => s.clashes);
  const setActiveBrowserTab = useBimStore((s) => s.setActiveBrowserTab);
  const autoFixAllClashes = useBimStore((s) => s.autoFixAllClashes);
  const clashBannerDismissed = useBimStore((s) => s.clashBannerDismissed);
  const dismissClashBanner = useBimStore((s) => s.dismissClashBanner);
  const extendStairToTopLevel = useBimStore((s) => s.extendStairToTopLevel);
  const updateStairParams = useBimStore((s) => s.updateStairParams);
  const updateElement = useBimStore((s) => s.updateElement);
  const unjoinSelectedElements = useBimStore((s) => s.unjoinSelectedElements);
  const miterSelectedWallsCorners = useBimStore((s) => s.miterSelectedWallsCorners);
  const autoAddCeilingBeforeRoof = useBimStore((s) => s.autoAddCeilingBeforeRoof);
  const fitSelectedCeilingToWalls = useBimStore((s) => s.fitSelectedCeilingToWalls);
  const updateSelectedFinishBulk = useBimStore((s) => s.updateSelectedFinishBulk);
  const activeWallShape = useBimStore((s) => s.activeWallShape);
  const setActiveWallShape = useBimStore((s) => s.setActiveWallShape);
  const wallShapeIncludeFloor = useBimStore((s) => s.wallShapeIncludeFloor);
  const toggleWallShapeIncludeFloor = useBimStore((s) => s.toggleWallShapeIncludeFloor);
  const wallShapeIncludeDak = useBimStore((s) => s.wallShapeIncludeDak);
  const toggleWallShapeIncludeDak = useBimStore((s) => s.toggleWallShapeIncludeDak);
  const activeGlassWallSystem = useBimStore((s) => s.activeGlassWallSystem);
  const setActiveGlassWallSystem = useBimStore((s) => s.setActiveGlassWallSystem);
  const activeAluminumFinish = useBimStore((s) => s.activeAluminumFinish);
  const setActiveAluminumFinish = useBimStore((s) => s.setActiveAluminumFinish);

  const status = evaluateBudgetStatus(elements, levels, materials, families, budgetConfig);
  const activeToolMeta = getToolMeta(activeTool);
  const selectedEl = elements.find((e) => e.id === selectedId);
  const selectedWall = selectedEl?.type === 'wall' ? selectedEl : null;
  const selectedRoof = selectedEl?.type === 'roof' ? selectedEl : null;
  const selectedCeiling = selectedEl?.type === 'ceiling' ? selectedEl : null;
  const selectedStair = selectedEl?.type === 'stair' ? selectedEl : null;
  const selectedPool = selectedEl?.type === 'pool' ? selectedEl : null;
  const isMultiSelected = selectedIds.length > 1;
  const selectedMovable = selectedEl || null;
  const selectedTypeLabel = selectedEl ? getElementTypeLabel(selectedEl) : 'Elemen';
  const selectedShortLabel = selectedEl ? getElementTypeLabel(selectedEl, true) : 'Elemen';
  const selectedObjects = selectedIds.map((id) => elements.find((e) => e.id === id)).filter(Boolean);
  const joinableSelectedCount = selectedObjects.length;
  const selectedStraightWallsCount = selectedObjects.filter((o) => o.type === 'wall' && !isCurvedWall(o)).length;
  const sharedJoinedGroupId =
    selectedObjects.length >= 2 &&
    selectedObjects[0]?.joinedGroupId &&
    selectedObjects.every((o) => o.joinedGroupId === selectedObjects[0].joinedGroupId)
      ? selectedObjects[0].joinedGroupId
      : null;
  const joinSourceWall = joinWallSourceId ? elements.find((e) => e.id === joinWallSourceId) : null;

  const barColor = status.isOverBudget
    ? 'bg-rose-500'
    : status.isNearLimit
    ? 'bg-amber-400'
    : 'bg-emerald-400';

  return (
    <>
      {/* TOP-LEFT BELOW VIEW BADGE: COLLAPSIBLE MODIFY / MULTI-SELECT & ACTIVE TOOL INFO CARD */}
      {toolInfoCollapsed ? (
        <button
          onClick={toggleToolInfo}
          className="absolute top-12 left-0 z-20 flex items-center justify-center pl-1.5 pr-2 py-3 rounded-r-xl bg-slate-900/95 hover:bg-sky-600 border border-l-0 border-slate-700 hover:border-sky-400 text-sky-300 hover:text-white shadow-2xl transition"
          title="Tampilkan kembali panel Modify / Multi-Select & Info Tool"
        >
          <ChevronRight size={16} />
        </button>
      ) : (
      <div className="absolute top-12 left-3 z-20 w-72 max-h-[calc(100vh-148px)] overflow-y-auto bg-slate-900/95 border border-slate-700/80 rounded-xl p-2.5 shadow-xl">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5 truncate">
            <Info size={13} className="shrink-0" />
            <span className="truncate">{activeToolMeta.name}</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[9px] text-amber-300">
              {activeToolMeta.shortcut}
            </span>
            <button
              onClick={toggleToolInfo}
              className="p-1 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 hover:border-sky-400 text-slate-300 hover:text-white transition"
              title="Minimize panel Modify / Multi-Select ke kiri"
            >
              <ChevronLeft size={13} />
            </button>
          </div>
        </div>
        <p className="text-[10px] text-slate-300 mt-1 leading-snug">{activeToolMeta.description}</p>
        <p className="text-[10px] text-emerald-300/90 mt-1 leading-snug">
          <strong>Cara:</strong> {activeToolMeta.usage}
        </p>
        {selectedEl && !isMultiSelected && (
          <div className="mt-1.5 pt-1.5 border-t border-slate-800 space-y-0.5 text-[10px] text-slate-300">
            <div className="font-bold text-amber-300">Titik Resize di Canvas ({selectedEl.name}):</div>
            <div><span className="text-amber-400 font-bold">● Kuning:</span> Geser sudut / ujung (snap tembok)</div>
            <div><span className="text-cyan-400 font-bold">■ Cyan:</span> Kecilkan / besarkan sisi & tebal</div>
            <div><span className="text-rose-400 font-bold">● Pink:</span> Putar & align • <span className="text-purple-400 font-bold">▲ Ungu:</span> Tinggi 3D</div>
            {selectedRoof && (
              <div><span className="text-orange-400 font-bold">◆ Oranye/Cyan:</span> Tarik ujung puncak atap (kemiringan logika)</div>
            )}
            <div className="text-sky-300/90 pt-0.5">Tip: Tahan <strong>Ctrl + Klik</strong> untuk pilih banyak elemen.</div>
          </div>
        )}
        {isMultiSelected && (
          <div className="mt-1.5 pt-1.5 border-t border-slate-800 text-[10px] text-sky-300">
            <strong>{selectedIds.length} Elemen Dipilih (Ctrl):</strong> Gunakan bar di bawah atau panel Properties untuk geser, putar, ganti material, atau hapus sekaligus.
          </div>
        )}
        {canvasKind === '3d' && (
          <>
            <CinemaVrayBar />
            <VrayStructureOverlay />
            <Suspense fallback={null}>
              <EnterpriseHud />
            </Suspense>
          </>
        )}
        {(measurements.length > 0 || measureDraftStart) && (
          <div className="mt-1.5 pt-1.5 border-t border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-amber-300">
                Garis Measure ({measurements.length}) — Tampil di DED A3
              </span>
              {measurements.length > 0 && (
                <button
                  onClick={clearMeasurement}
                  className="text-rose-400 hover:text-rose-200 underline font-semibold"
                >
                  Hapus Semua
                </button>
              )}
            </div>
            {measureDraftStart && (
              <div className="flex items-center justify-between text-[10px] text-emerald-300 bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-700/60">
                <span>Titik 1 aktif — klik titik ke-2</span>
                <button onClick={cancelMeasureDraft} className="text-slate-300 hover:text-white font-bold">
                  Batal
                </button>
              </div>
            )}
            <div className="max-h-24 overflow-y-auto space-y-0.5 pr-0.5">
              {measurements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-slate-950/80 border border-amber-700/50 text-[10px] font-mono"
                >
                  <span className="text-amber-300 font-bold truncate">
                    {m.code}: {m.distance.toFixed(2)}m <span className="text-slate-400 font-normal">({m.levelId})</span>
                  </span>
                  <button
                    onClick={() => deleteMeasurement(m.id)}
                    className="px-1 rounded bg-rose-950/80 hover:bg-rose-600 text-rose-300 hover:text-white font-bold"
                    title={`Hapus garis ukur ${m.code}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      )}

      {/* v16.1: LIVE CLASH WARNING PILL + TOMBOL CLOSE KECIL DI SEBELAH KANAN */}
      {!budgetAlert && !clashBannerDismissed && clashes.length > 0 && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-rose-950/95 border border-rose-500/80 pl-3 pr-2 py-1.5 rounded-xl shadow-2xl text-xs max-w-[85%]">
          <AlertTriangle size={15} className="text-rose-400 shrink-0 animate-pulse" />
          <span className="text-rose-100 font-semibold truncate max-w-[240px]" title={clashes[0].suggestion}>
            {clashes.length} Clash: {clashes[0].cause}
          </span>
          <button
            onClick={() => setActiveBrowserTab('clashes')}
            className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-rose-500/50 text-amber-300 text-[10px] font-bold whitespace-nowrap"
          >
            Lihat Saran
          </button>
          <button
            onClick={autoFixAllClashes}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold whitespace-nowrap shadow"
          >
            Auto-Fix
          </button>
          <button
            onClick={dismissClashBanner}
            className="p-0.5 rounded-md hover:bg-rose-800/80 text-rose-300 hover:text-white transition shrink-0"
            title="Tutup peringatan clash di kanvas"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* BUDGET WARNING TOAST */}
      {budgetAlert && (
        <div
          className={`absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[430px] max-w-[92%] p-3 rounded-xl border shadow-2xl flex items-start gap-2.5 ${
            budgetAlert.type === 'error'
              ? 'bg-rose-950/95 border-rose-500 text-rose-100'
              : budgetAlert.type === 'warning'
              ? 'bg-amber-950/95 border-amber-500 text-amber-100'
              : 'bg-emerald-950/95 border-emerald-500 text-emerald-100'
          }`}
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div className="flex-1 text-xs space-y-1.5">
            <div className="font-bold">{budgetAlert.title}</div>
            <p className="text-[11px] opacity-90 leading-snug">{budgetAlert.message}</p>
            {budgetAlert.type === 'error' && budgetConfig.mode === 'capped' && (
              <div className="flex flex-wrap items-center gap-1 pt-1">
                {budgetAlert.neededAmount > 0 && (
                  <button
                    onClick={() => injectBudget(budgetAlert.neededAmount, 'Suntikan Penutup Kekurangan')}
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold shadow"
                  >
                    + Suntik Pas (Rp {budgetAlert.neededAmount.toLocaleString('id-ID')})
                  </button>
                )}
                <button
                  onClick={() => injectBudget(25000000, 'Suntikan Cepat +25 Jt')}
                  className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold"
                >
                  +Rp 25 Jt
                </button>
                <button
                  onClick={() => injectBudget(50000000, 'Suntikan Cepat +50 Jt')}
                  className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold"
                >
                  +Rp 50 Jt
                </button>
              </div>
            )}
          </div>
          <button onClick={clearBudgetAlert} className="p-0.5 rounded hover:bg-white/10">
            <X size={14} />
          </button>
        </div>
      )}

      {/* FLOATING WALL QUICK-ACTION BAR (Muncul saat Wall diklik di canvas atau mode Geser/Sambung aktif) */}
      {(activeTool === 'wall' || activeTool === 'glassWall' || activeTool === 'wallShape' || activeTool === 'moulding' || activeTool === 'electricity' || activeTool === 'pvcPipe' || isMultiSelected || selectedMovable || activeTool === 'moveWall' || activeTool === 'joinWall') && (
        <div className="absolute bottom-[74px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-slate-900/96 border border-sky-500/70 px-3 py-1.5 rounded-xl shadow-2xl text-xs">
          {activeTool === 'wallShape' ? (
            <>
              <BoxSelect size={14} className="text-cyan-400 shrink-0" />
              <span className="text-cyan-200 font-bold whitespace-nowrap">Ruang Wall:</span>
              <div className="flex items-center gap-1 overflow-x-auto max-w-[460px]">
                {WALL_ENCLOSURE_SHAPES.map((sh) => (
                  <button
                    key={`bar-sh-${sh.id}`}
                    onClick={() => setActiveWallShape(sh.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap transition ${
                      activeWallShape === sh.id
                        ? 'bg-sky-600 border-sky-300 text-white shadow'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {sh.shortName}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1 text-[10px] text-emerald-300 bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-700 cursor-pointer whitespace-nowrap">
                <input type="checkbox" checked={wallShapeIncludeFloor} onChange={toggleWallShapeIncludeFloor} className="accent-emerald-400" />
                <span>+Lantai</span>
              </label>
              <label className="flex items-center gap-1 text-[10px] text-cyan-300 bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-700 cursor-pointer whitespace-nowrap">
                <input type="checkbox" checked={wallShapeIncludeDak} onChange={toggleWallShapeIncludeDak} className="accent-cyan-400" />
                <span>+Dak</span>
              </label>
              <button
                onClick={() => setActiveTool('select')}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold whitespace-nowrap"
              >
                Selesai
              </button>
            </>
          ) : activeTool === 'moulding' ? (
            <>
              <span className="text-emerald-300 font-bold whitespace-nowrap">
                ✦ Mode Pasang Lis ({mouldingChain?.points?.length || 0} titik): Klik Dinding untuk pasang 1 bentang, atau klik titik-ke-titik (Auto-Miter)
              </span>
              {(mouldingChain?.points?.length || 0) >= 2 && (
                <button
                  onClick={finishMouldingChain}
                  className="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow whitespace-nowrap"
                >
                  Selesai Lis ({mouldingChain.points.length} titik)
                </button>
              )}
              <button
                onClick={() => setActiveTool('select')}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10px] font-semibold"
              >
                Tutup
              </button>
            </>
          ) : activeTool === 'electricity' || activeTool === 'pvcPipe' ? (
            <>
              <span className="text-amber-300 font-bold whitespace-nowrap">
                {activeTool === 'electricity'
                  ? '⚡ Mode ELECTRICITY: Klik permukaan Dinding untuk menempel Lampu/MCB/Saklar + Auto-Kabel!'
                  : '🔧 Mode PIPA PVC: Klik permukaan Dinding untuk menempel Pipa Peralon / Fitting / Keran!'}
              </span>
              <button
                onClick={() => setActiveTool('select')}
                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
              >
                Selesai
              </button>
            </>
          ) : activeTool === 'glassWall' ? (
            <>
              <AppWindow size={14} className="text-cyan-400 shrink-0" />
              <span className="text-cyan-200 font-bold whitespace-nowrap">
                {wallChain.points.length === 0
                  ? 'Dinding Kaca Aluminium: Klik titik awal di canvas'
                  : `Dinding Kaca (${wallChain.createdIds.length} segmen)`}
              </span>
              <div className="flex items-center gap-1">
                {GLASS_WALL_SYSTEMS.map((sys) => (
                  <button
                    key={`gws-${sys.id}`}
                    onClick={() => setActiveGlassWallSystem(sys.id)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                      activeGlassWallSystem === sys.id
                        ? 'bg-cyan-600 border-cyan-300 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {sys.shortName}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 bg-slate-800/90 px-1.5 py-0.5 rounded border border-slate-700">
                {ALUMINUM_FRAME_FINISHES.slice(0, 5).map((af) => (
                  <button
                    key={`af-${af.id}`}
                    onClick={() => setActiveAluminumFinish(af.id)}
                    className={`w-4 h-4 rounded-full border transition ${
                      activeAluminumFinish === af.id ? 'border-cyan-300 ring-2 ring-cyan-400 scale-110' : 'border-slate-500'
                    }`}
                    style={{ backgroundColor: af.hex }}
                    title={`Aluminium: ${af.name}`}
                  />
                ))}
              </div>
              {wallChain.points.length > 0 && (
                <button
                  onClick={breakWallChainPoint}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10px] font-semibold whitespace-nowrap"
                >
                  Titik Baru
                </button>
              )}
              <button
                onClick={finishWallChain}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shadow"
              >
                <Check size={12} /> Selesai (Esc)
              </button>
            </>
          ) : activeTool === 'wall' ? (
            <>
              <Square size={14} className="text-sky-400 shrink-0" />
              <span className="text-sky-200 font-semibold whitespace-nowrap">
                {wallChain.points.length === 0
                  ? 'Gambar Wall: Klik titik awal di canvas / dinding utama'
                  : `Wall Tersambung (${wallChain.createdIds.length} segmen${
                      wallChain.inheritedSpec?.material
                        ? ` • ${materials[wallChain.inheritedSpec.material]?.name || wallChain.inheritedSpec.material}`
                        : ''
                    })`}
              </span>
              {wallChain.points.length > 0 && (
                <button
                  onClick={breakWallChainPoint}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-semibold whitespace-nowrap"
                  title="Putus rantai saat ini dan mulai titik awal baru"
                >
                  Titik Baru
                </button>
              )}
              <button
                onClick={toggleOrthoLock}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                  orthoLock
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
                title="Kunci tarikan lurus 0°/90° & sejajar titik referensi (F8)"
              >
                {orthoLock ? 'Luruskan: ON' : 'Luruskan: OFF'}
              </button>
              <label className="flex items-center gap-1 text-[10px] text-emerald-300 bg-slate-800/90 px-2 py-0.5 rounded border border-slate-700 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={autoFloorEnabled}
                  onChange={toggleAutoFloor}
                  className="accent-emerald-500"
                />
                <span>Auto Lantai</span>
              </label>
              <button
                onClick={finishWallChain}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shadow"
                title="Akhiri gambar wall (bisa juga tekan tombol ESC)"
              >
                <Check size={12} /> Selesai (Esc)
              </button>
            </>
          ) : activeTool === 'joinWall' ? (
            <>
              <GitMerge size={14} className="text-emerald-400 shrink-0" />
              <span className="text-emerald-200 font-semibold">
                {joinSourceWall
                  ? `${getElementTypeLabel(joinSourceWall)} 1: "${joinSourceWall.name}" → Klik Objek 2 untuk sambungkan`
                  : 'Mode Sambung: Klik Objek 1 → Objek 2 di kanvas (atau Ctrl+Klik lalu klik Sambung)'}
              </span>
              <button
                onClick={cancelWallJoin}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-rose-900 text-slate-300 hover:text-white text-[11px] font-semibold"
              >
                Batal
              </button>
            </>
          ) : isMultiSelected ? (
            <>
              <span className={`px-2 py-0.5 rounded text-white font-bold text-[11px] whitespace-nowrap ${sharedJoinedGroupId ? 'bg-emerald-600' : 'bg-sky-600'}`}>
                {sharedJoinedGroupId ? `1 Bagian (${selectedIds.length})` : `${selectedIds.length} Dipilih (Ctrl)`}
              </span>
              <button
                onClick={() => setActiveTool(activeTool === 'moveWall' ? 'select' : 'moveWall')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] transition whitespace-nowrap ${
                  activeTool === 'moveWall'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                }`}
              >
                <Move size={13} />
                <span>{activeTool === 'moveWall' ? 'Drag Grup: ON' : 'Geser Bersama'}</span>
              </button>
              <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                <button onClick={() => nudgeSelectedWall(-0.5, 0)} className="p-1 rounded hover:bg-slate-700 text-slate-200" title="Geser Grup Kiri (-0.5m)">
                  <ArrowLeft size={12} />
                </button>
                <button onClick={() => nudgeSelectedWall(0.5, 0)} className="p-1 rounded hover:bg-slate-700 text-slate-200" title="Geser Grup Kanan (+0.5m)">
                  <ArrowRight size={12} />
                </button>
                <button onClick={() => nudgeSelectedWall(0, -0.5)} className="p-1 rounded hover:bg-slate-700 text-slate-200" title="Geser Grup Utara (-0.5m)">
                  <ArrowUp size={12} />
                </button>
                <button onClick={() => nudgeSelectedWall(0, 0.5)} className="p-1 rounded hover:bg-slate-700 text-slate-200" title="Geser Grup Selatan (+0.5m)">
                  <ArrowDown size={12} />
                </button>
              </div>
              {joinableSelectedCount >= 2 && !sharedJoinedGroupId && (
                <button
                  onClick={joinSelectedElements}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow whitespace-nowrap"
                  title="Satukan objek terpilih menjadi 1 bagian tanpa merubah bentuk/posisi & hilangkan peringatan clash"
                >
                  <GitMerge size={13} />
                  <span>Sambung ({joinableSelectedCount})</span>
                </button>
              )}
              {selectedStraightWallsCount >= 2 && sharedJoinedGroupId && (
                <button
                  onClick={miterSelectedWallsCorners}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold shadow whitespace-nowrap"
                  title="Rapikan sudut semua dinding terpilih agar bertemu sempurna corner-to-corner (0 gap, 0 overlap)"
                >
                  <GitMerge size={12} />
                  <span>Sudut Sempurna</span>
                </button>
              )}
              {sharedJoinedGroupId && (
                <button
                  onClick={unjoinSelectedElements}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-700 border border-emerald-500/60 text-emerald-200 hover:text-white text-[11px] font-bold whitespace-nowrap"
                  title="Pisahkan kembali gabungan elemen ini"
                >
                  Pisahkan
                </button>
              )}
              <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5 border border-slate-700" title="Rata Sejajar Objek Terpilih">
                <button onClick={() => alignSelectedElements('left')} className="p-1 rounded hover:bg-sky-600 text-cyan-300 hover:text-white" title="Rata Kiri (Min X)">
                  <AlignStartVertical size={12} />
                </button>
                <button onClick={() => alignSelectedElements('centerX')} className="p-1 rounded hover:bg-sky-600 text-cyan-300 hover:text-white" title="Rata Tengah X">
                  <AlignCenterVertical size={12} />
                </button>
                <button onClick={() => alignSelectedElements('right')} className="p-1 rounded hover:bg-sky-600 text-cyan-300 hover:text-white" title="Rata Kanan (Max X)">
                  <AlignEndVertical size={12} />
                </button>
                <button onClick={() => alignSelectedElements('top')} className="p-1 rounded hover:bg-sky-600 text-emerald-300 hover:text-white" title="Rata Atas / Utara (Min Z)">
                  <AlignStartHorizontal size={12} />
                </button>
                <button onClick={() => alignSelectedElements('centerZ')} className="p-1 rounded hover:bg-sky-600 text-emerald-300 hover:text-white" title="Rata Tengah Z">
                  <AlignCenterHorizontal size={12} />
                </button>
                <button onClick={() => alignSelectedElements('bottom')} className="p-1 rounded hover:bg-sky-600 text-emerald-300 hover:text-white" title="Rata Bawah / Selatan (Max Z)">
                  <AlignEndHorizontal size={12} />
                </button>
              </div>
              <button
                onClick={straightenSelectedElements}
                className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold whitespace-nowrap"
                title="Luruskan sudut & posisi seluruh objek terpilih agar sejajar bangunan utama"
              >
                Luruskan
              </button>
              <button
                onClick={duplicateSelectedElement}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold"
                title="Duplikasi Semua (CO)"
              >
                <Copy size={12} /> Copy
              </button>
              <button
                onClick={rotateSelected90}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold"
                title="Putar 90° Bersama (RO)"
              >
                <RotateCw size={12} /> 90°
              </button>
              <button
                onClick={deleteSelectedElements}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-bold"
                title="Hapus Semua Elemen Terpilih (Del)"
              >
                <Trash2 size={12} /> Hapus
              </button>
              <button
                onClick={clearSelection}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
              >
                Batal
              </button>
            </>
          ) : (
            <>
              <span className="font-bold text-sky-300 truncate max-w-[140px]">
                {selectedMovable ? selectedMovable.name : 'Geser Elemen'}
              </span>
              <button
                onClick={() => setActiveTool(activeTool === 'moveWall' ? 'select' : 'moveWall')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] transition whitespace-nowrap ${
                  activeTool === 'moveWall'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                }`}
                title={`Klik & seret ${selectedTypeLabel} langsung di kanvas (MV)`}
              >
                <Move size={13} />
                <span>
                  {activeTool === 'moveWall'
                    ? `Drag ${selectedTypeLabel}: ON`
                    : `Geser ${selectedTypeLabel}`}
                </span>
              </button>

              {selectedMovable && (
                <>
                  <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                    <button
                      onClick={() => nudgeSelectedWall(-0.5, 0)}
                      className="p-1 rounded hover:bg-slate-700 text-slate-200"
                      title="Geser Kiri (-0.5m)"
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      onClick={() => nudgeSelectedWall(0.5, 0)}
                      className="p-1 rounded hover:bg-slate-700 text-slate-200"
                      title="Geser Kanan (+0.5m)"
                    >
                      <ArrowRight size={12} />
                    </button>
                    <button
                      onClick={() => nudgeSelectedWall(0, -0.5)}
                      className="p-1 rounded hover:bg-slate-700 text-slate-200"
                      title="Geser Atas / Utara (-0.5m)"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      onClick={() => nudgeSelectedWall(0, 0.5)}
                      className="p-1 rounded hover:bg-slate-700 text-slate-200"
                      title="Geser Bawah / Selatan (+0.5m)"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>

                  <button
                    onClick={toggleOrthoLock}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                      orthoLock
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                    title="Kunci tarikan lurus sejajar titik tanpa melenceng (F8)"
                  >
                    {orthoLock ? 'Lurus: ON' : 'Lurus: OFF'}
                  </button>

                  <button
                    onClick={straightenSelectedElements}
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-600 border border-slate-700 text-sky-300 hover:text-white text-[11px] font-bold whitespace-nowrap"
                    title="Luruskan sudut & ratakan posisi objek ini ke titik referensi bangunan"
                  >
                    Luruskan
                  </button>

                  {selectedMovable && !selectedRoof && !selectedMovable.hostId && (
                    <button
                      onClick={startJoinFromSelectedWall}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                      title={`Sambungkan ${selectedTypeLabel} ini dengan objek lain di kanvas (TR)`}
                    >
                      <GitMerge size={13} />
                      <span>Sambung {selectedTypeLabel}</span>
                    </button>
                  )}

                  {selectedMovable && !selectedRoof && selectedMovable.corners && (
                    <button
                      onClick={resetSelectedRoofToRect}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold whitespace-nowrap"
                      title="Kembalikan bentuk sudut kustom ke persegi"
                    >
                      <RotateCcw size={12} /> Reset Persegi
                    </button>
                  )}

                  {selectedWall && (
                    <button
                      onClick={() => {
                        const cur = selectedWall.wallStyle || 'straight';
                        const idx = WALL_STYLES_META.findIndex((m) => m.id === cur);
                        const next = WALL_STYLES_META[(idx + 1) % WALL_STYLES_META.length];
                        updateElement(selectedWall.id, {
                          wallStyle: next.id,
                          ...(next.isCurved && !selectedWall.curveRadius
                            ? { curveRadius: Number(Math.max(2.2, selectedWall.dimensions[0] * 0.72).toFixed(2)) }
                            : {}),
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-700 border border-sky-500/60 text-sky-200 font-bold text-[11px] whitespace-nowrap"
                      title="Ganti bentuk dinding (Datar → 6 Variasi Dinding Lengkung)"
                    >
                      Dinding: {WALL_STYLES_META.find((m) => m.id === (selectedWall.wallStyle || 'straight'))?.shortName || 'Datar'}
                    </button>
                  )}
                  {selectedWall && (
                    <button
                      onClick={() => {
                        if (isGlassWall(selectedWall)) {
                          updateElement(selectedWall.id, { wallStyle: 'straight', material: 'brick', dimensions: [selectedWall.dimensions[0], selectedWall.dimensions[1], 0.2] });
                        } else {
                          updateElement(selectedWall.id, {
                            wallStyle: 'curtain_glass',
                            material: 'curtain_wall_glass',
                            glassWallSystem: 'mullion_transom',
                            aluminumFinish: 'black_anodized',
                            glassTint: 'clear',
                            dimensions: [selectedWall.dimensions[0], selectedWall.dimensions[1], 0.12],
                          });
                        }
                      }}
                      className={`px-2 py-1 rounded-lg border font-bold text-[11px] whitespace-nowrap transition ${
                        isGlassWall(selectedWall)
                          ? 'bg-cyan-600 border-cyan-300 text-white shadow'
                          : 'bg-slate-800 hover:bg-cyan-700 border-cyan-500/60 text-cyan-200'
                      }`}
                      title="Ubah dinding ini menjadi Dinding Kaca + Rangka Aluminium (atau kembali ke dinding biasa)"
                    >
                      {isGlassWall(selectedWall) ? 'Kaca Alum: ON' : 'Jadi Kaca Alum'}
                    </button>
                  )}
                  {selectedWall && (
                    <button
                      onClick={() => {
                        const currentlyOn = hasWallTopRailing(selectedWall);
                        updateElement(selectedWall.id, {
                          wallRailing: {
                            ...(selectedWall.wallRailing || {}),
                            enabled: !currentlyOn,
                            style: selectedWall.wallRailing?.style || 'minimalist_vertical',
                            height: selectedWall.wallRailing?.height || 0.9,
                            finish: selectedWall.wallRailing?.finish || 'black_matte',
                            spacing: selectedWall.wallRailing?.spacing || 0.14,
                          },
                        });
                      }}
                      className={`px-2 py-1 rounded-lg border font-bold text-[11px] whitespace-nowrap transition ${
                        hasWallTopRailing(selectedWall)
                          ? 'bg-amber-500 border-amber-300 text-slate-950 shadow'
                          : 'bg-slate-800 hover:bg-amber-600 border-amber-500/60 text-amber-200 hover:text-white'
                      }`}
                      title="Pasang / lepas Railing / Pagar Besi di atas tembok ini"
                    >
                      {hasWallTopRailing(selectedWall) ? 'Railing: ON' : '+ Railing Besi'}
                    </button>
                  )}

                  {selectedMovable && !selectedMovable.hostId && selectedMovable.type !== 'room' && (
                    <div className="flex items-center gap-1 bg-slate-800/90 rounded-lg px-1.5 py-0.5 border border-slate-700">
                      <button
                        onClick={() =>
                          updateElement(selectedMovable.id, {
                            finishMode: selectedMovable.finishMode === 'aci' ? 'material' : 'aci',
                            cementTone: 'standar',
                            pbrTextureId: 'aci_semen',
                            customColor: null,
                          })
                        }
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap transition ${
                          selectedMovable.finishMode === 'aci'
                            ? 'bg-slate-400 text-slate-950 shadow'
                            : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                        }`}
                        title="Aktifkan / Matikan Acian Semen Halus (warna semen asli)"
                      >
                        {selectedMovable.finishMode === 'aci' ? 'Aci: ON' : 'Aci Semen'}
                      </button>
                      <label
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-bold text-amber-200 cursor-pointer whitespace-nowrap"
                        title="Pilih warna cat langsung pada elemen ini"
                      >
                        <span
                          className="w-3 h-3 rounded-sm border border-white/70"
                          style={{ backgroundColor: selectedMovable.customColor || materials[selectedMovable.material]?.color || '#f5f2ea' }}
                        />
                        <span>Cat</span>
                        <input
                          type="color"
                          value={selectedMovable.customColor || materials[selectedMovable.material]?.color || '#f5f2ea'}
                          onChange={(e) =>
                            updateElement(selectedMovable.id, {
                              finishMode: 'paint',
                              customColor: e.target.value,
                            })
                          }
                          className="sr-only"
                        />
                      </label>
                    </div>
                  )}

                  {selectedCeiling && (
                    <>
                      <button
                        onClick={() => fitSelectedCeilingToWalls(selectedCeiling.id)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Pas-kan plafon menutup seluruh dinding tepat sebelum atap"
                      >
                        <Compass size={12} />
                        <span>Pas Dinding</span>
                      </button>
                      <button
                        onClick={() => {
                          const cur = selectedCeiling.ceilingStyle || 'drop_led';
                          const idx = CEILING_STYLES_META.findIndex((m) => m.id === cur);
                          const next = CEILING_STYLES_META[(idx + 1) % CEILING_STYLES_META.length];
                          updateElement(selectedCeiling.id, { ceilingStyle: next.id });
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-cyan-700 border border-cyan-500/60 text-cyan-200 font-bold text-[11px] whitespace-nowrap"
                        title="Ganti variasi plafon (Gypsum Datar / Drop+LED / Coffered / Kisi Kayu)"
                      >
                        Plafon: {CEILING_STYLES_META.find((m) => m.id === (selectedCeiling.ceilingStyle || 'drop_led'))?.shortName || 'Drop + LED'}
                      </button>
                    </>
                  )}

                  {selectedPool && (
                    <button
                      onClick={() => updateElement(selectedPool.id, { hasLed: selectedPool.hasLed === false })}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                        selectedPool.hasLed !== false
                          ? 'bg-cyan-600 border-cyan-300 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      LED Kolam: {selectedPool.hasLed !== false ? 'ON' : 'OFF'}
                    </button>
                  )}

                  {selectedStair && (
                    <>
                      <button
                        onClick={() => extendStairToTopLevel(selectedStair.id)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Sambungkan tangga menerus dari Lantai 1 sampai lantai tertinggi"
                      >
                        <TrendingUp size={12} />
                        <span>Full L1→L{levels.length}</span>
                      </button>
                      <button
                        onClick={() => {
                          const curNorm = normalizeStairStyle(selectedStair.stairStyle);
                          const curIdx = STAIR_STYLES_META.findIndex((s) => s.id === curNorm);
                          const nextStyle = STAIR_STYLES_META[(curIdx + 1) % STAIR_STYLES_META.length];
                          updateStairParams(selectedStair.id, { stairStyle: nextStyle.id });
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-500/50 text-amber-200 font-bold text-[11px] whitespace-nowrap"
                        title="Ganti variasi tangga (6 desain arsitektural)"
                      >
                        Tipe: {STAIR_STYLES_META.find((s) => s.id === normalizeStairStyle(selectedStair.stairStyle))?.shortName || 'Bentuk-U'}
                      </button>
                    </>
                  )}

                  {selectedRoof && (
                    <>
                      <button
                        onClick={startJoinFromSelectedWall}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Sambungkan atap ini dengan atap lain (TR)"
                      >
                        <GitMerge size={13} />
                        <span>Sambung Atap</span>
                      </button>

                      <button
                        onClick={snapSelectedRoofCornersToWalls}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Snap 4 titik sudut atap otomatis mengikuti sudut tembok terdekat"
                      >
                        <Crosshair size={12} />
                        <span>Snap Tembok</span>
                      </button>

                      <button
                        onClick={fitSelectedRoofToRoom}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Pas-kan ukuran atap menutupi ruangan di bawahnya"
                      >
                        <Compass size={12} />
                        <span>Pas Ruangan</span>
                      </button>

                      <button
                        onClick={() => autoAddCeilingBeforeRoof('L1')}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Pasang elemen Plafon penutup ruangan tepat di bawah atap ini"
                      >
                        <PanelTop size={12} />
                        <span>+ Plafon</span>
                      </button>

                      <button
                        onClick={() => applyRoofSlopePreset(selectedRoof.id, 'tipDrop')}
                        className="px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-[11px] shadow whitespace-nowrap"
                        title="Turunkan hanya ujung luar atap membentuk kemiringan logika (Gables.jpg)"
                      >
                        Ujung Turun
                      </button>

                      <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                        <button
                          onClick={() => resizeSelectedRoofByFactor(0.9)}
                          className="p-1 rounded hover:bg-slate-700 text-cyan-300"
                          title="Kecilkan Atap (-10%)"
                        >
                          <Minimize2 size={12} />
                        </button>
                        <button
                          onClick={() => resizeSelectedRoofByFactor(1.1)}
                          className="p-1 rounded hover:bg-slate-700 text-cyan-300"
                          title="Besarkan Atap (+10%)"
                        >
                          <Maximize2 size={12} />
                        </button>
                        {selectedRoof.corners && (
                          <button
                            onClick={resetSelectedRoofToRect}
                            className="p-1 rounded hover:bg-slate-700 text-slate-300"
                            title="Reset Sudut Atap ke Persegi"
                          >
                            <RotateCcw size={12} />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* BOTTOM-CENTER: FLOATING ON-CANVAS TOOL DOCK */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-slate-900/96 border border-slate-700/90 px-2 py-1.5 rounded-2xl shadow-2xl max-w-[96%] overflow-x-auto">
        {DOCK_TOOLS.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.id;
          const meta = getToolMeta(t.id);
          const isJoinReady = t.id === 'joinWall' && joinableSelectedCount >= 2;

          let btnLabel = t.label;
          let btnTitle = `${meta.name} (${meta.shortcut}) — ${meta.description}`;
          if (t.id === 'moveWall') {
            btnLabel = isMultiSelected ? `Geser (${selectedIds.length})` : selectedEl ? `Geser ${selectedShortLabel}` : 'Geser';
            btnTitle = isMultiSelected
              ? `Geser terkunci pada ${selectedIds.length} objek terpilih — elemen lain tidak tergeser (MV)`
              : selectedEl && !selectedEl.hostId
              ? `Geser terkunci pada ${selectedTypeLabel} terpilih — elemen lain tidak tergeser (MV)`
              : 'Pilih objek terlebih dahulu di kanvas, lalu klik Geser (MV)';
          } else if (t.id === 'joinWall') {
            btnLabel = isJoinReady ? `Sambung (${joinableSelectedCount})` : 'Sambung';
            btnTitle = isJoinReady
              ? `Klik untuk langsung menyambungkan ${joinableSelectedCount} objek yang dipilih dengan Ctrl`
              : selectedEl && !selectedEl.hostId
              ? `Sambungkan ${selectedTypeLabel} terpilih dengan objek lain di kanvas (TR)`
              : 'Sambungkan objek yang dipilih dengan Ctrl+Klik atau klik 2 objek di kanvas (TR)';
          }

          const handleDockClick = () => {
            if (t.id === 'joinWall') {
              if (joinableSelectedCount >= 2) {
                joinSelectedElements();
              } else {
                startJoinFromSelectedWall();
              }
              return;
            }
            if (t.id === 'moveWall') {
              setActiveTool(activeTool === 'moveWall' ? 'select' : 'moveWall');
              return;
            }
            setActiveTool(t.id);
          };

          return (
            <button
              key={t.id}
              onClick={handleDockClick}
              className={`flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold transition min-w-[44px] whitespace-nowrap ${
                isJoinReady
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/40 ring-1 ring-emerald-300'
                  : active
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
              title={btnTitle}
            >
              <Icon size={14} />
              <span className="mt-0.5">{btnLabel}</span>
            </button>
          );
        })}

        <div className="w-px h-7 bg-slate-700 mx-0.5" />

        <button
          onClick={toggleOrthoLock}
          className={`flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-bold min-w-[50px] whitespace-nowrap transition ${
            orthoLock
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-amber-300 hover:bg-amber-900/40'
          }`}
          title="Tombol Luruskan (Ortho F8) — kunci tarikan objek/titik agar sejajar tanpa melenceng"
        >
          <Compass size={14} />
          <span className="mt-0.5">{orthoLock ? 'Lurus ON' : 'Lurus'}</span>
        </button>

        <button
          onClick={() => autoAlignRoofToWalls()}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold text-rose-300 hover:bg-rose-900/60 min-w-[48px]"
          title="Auto-Align Roof — Selaraskan atap otomatis ke sudut & denah dinding"
        >
          <Compass size={14} />
          <span className="mt-0.5">Align</span>
        </button>

        <button
          onClick={() => setShowRenderModal(true)}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-bold text-fuchsia-300 hover:bg-fuchsia-900/60 min-w-[54px] whitespace-nowrap"
          title="Render Real-Life Fotorealistis + Copy Prompt ke Google Gemini / ChatGPT"
        >
          <Wand2 size={14} />
          <span className="mt-0.5">Render AI</span>
        </button>

        <button
          onClick={() => setShowA3ExportModal(true)}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-bold text-emerald-300 hover:bg-emerald-900/60 min-w-[54px] whitespace-nowrap"
          title="Export Gambar Kerja DED & Denah Halaman Kertas A3 (8 Lembar)"
        >
          <Printer size={14} />
          <span className="mt-0.5">DED A3</span>
        </button>

        <button
          onClick={() => setShowSampleAssetsModal(true)}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold text-cyan-300 hover:bg-cyan-900/60 min-w-[54px]"
          title="Buka Library Property: Interior, Exterior, Family, model GLB & tekstur"
        >
          <Sparkles size={14} />
          <span className="mt-0.5">Property</span>
        </button>

        <button
          onClick={() => setShowToolsGuideModal(true)}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-semibold text-sky-300 hover:bg-sky-900/60 min-w-[48px]"
          title="Buka Panduan & Deskripsi Lengkap Semua Tools BIM"
        >
          <Info size={14} />
          <span className="mt-0.5">Info</span>
        </button>

        <button
          onClick={() => setShowAboutModal(true)}
          className="flex flex-col items-center justify-center px-2 py-1.5 rounded-xl text-[10px] font-bold text-amber-300 hover:bg-cyan-900/60 min-w-[50px]"
          title="About 3D-PR4Y — Developer & System Architect by Rory Prayana"
        >
          <Award size={14} />
          <span className="mt-0.5">About</span>
        </button>
      </div>
    </>
  );
}
