import React from 'react';
import { Trash2, Link2, Compass, Boxes, Tags, Lock, Unlock, Copy, RotateCw, FlipHorizontal2, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import GlbAnimControlCard from './GlbAnimControlCard';
import GlbSmartPlacementCard from './GlbSmartPlacementCard';
import WalkInteractionCard from './WalkInteractionCard';
import { DOOR_3D_STYLES, WINDOW_3D_STYLES } from '../engine/sample3dCatalog';
import { ROOF_STYLES_META, ROOF_ADDONS_META } from '../engine/roofGeometry';
import { STAIR_STYLES_META, computeStairMetrics, getSortedLevels } from '../engine/stairGeometry';
import { computeStairwellVoidSpec, VOID_RAILING_STYLES } from '../engine/stairwellEngine';
import { WALL_STYLES_META, isCurvedWall, getWallCurveParams } from '../engine/curvedWallGeometry';
import { isCurvedOpeningStyle, isArchedTopOpening, isRoundOculusOpening } from '../engine/curvedOpeningGeometry';
import { CEILING_STYLES_META } from '../engine/ceilingGeometry';
import { WALL_ENCLOSURE_SHAPES, getWallShapeMetaInfo } from '../engine/wallShapeEngine';
import {
  GLASS_WALL_SYSTEMS,
  ALUMINUM_FRAME_FINISHES,
  GLASS_PANEL_TINTS,
  isGlassWall,
  getGlassWallParams,
  computeGlassWallMetrics,
} from '../engine/glassWallGeometry';
import {
  WALL_RAILING_STYLES,
  WALL_RAILING_FINISHES,
  getWallRailingParams,
} from '../engine/wallRailingGeometry';
import {
  FLOOR_TILE_CATALOG,
  FLOOR_TILE_SHAPES,
  getFloorTileMeta,
  getFloorTilePreviewDataUrl,
} from '../engine/floorTileStudio';
import { MOULDING_CATALOG, getMouldingMeta } from '../engine/mouldingCatalog';
import {
  ELECTRICITY_CATALOG,
  PVC_PIPE_CATALOG,
  PIPE_FITTING_OPTIONS,
  getElectricityMeta,
  getPvcPipeMeta,
  buildAutoElectricityCables,
} from '../engine/mepPropertyCatalog';
import { SENG_ROOF_CATALOG, GENTENG_ROOF_CATALOG, ROOF_TRUSS_MATERIALS, SENG_ROOF_COLORS, getSengRoofMeta } from '../engine/sengRoofCatalog';
import { POOL_STYLES_META, POOL_LED_COLORS, computePoolMetrics } from '../engine/poolGeometry';
import {
  PBR_3D_CATALOG,
  CEMENT_TONES,
  PAINT_SHEEN_OPTIONS,
  ARCHITECTURAL_PAINT_SWATCHES,
  getPbrPreviewDataUrl,
  getCementHexByTone,
} from '../engine/pbrTextureStudio';
import { useBimStore } from '../store/useBimStore';
import {
  createFloorLabel,
  syncWallsToFloorLabels,
  computeLevelReferenceWallTopY,
  computeLabelWallHeight,
} from '../engine/floorLabelEngine';
import GithubModelCatalogSection from './GithubModelCatalogSection';
import { calculateElementQuantity } from '../utils/rabCalculator';
import {
  getMaterialAffordabilityMap,
  getMaterialPriceValue,
  ELEMENT_TYPE_TO_CATEGORY,
} from '../engine/budgetEngine';

export default function PropertiesPanel() {
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const families = useBimStore((s) => s.families);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const removeFromSelection = useBimStore((s) => s.removeFromSelection);
  const clearSelection = useBimStore((s) => s.clearSelection);
  const updateSelectedMaterialBulk = useBimStore((s) => s.updateSelectedMaterialBulk);
  const deleteSelectedElements = useBimStore((s) => s.deleteSelectedElements);
  const autoFloorEnabled = useBimStore((s) => s.autoFloorEnabled);
  const toggleAutoFloor = useBimStore((s) => s.toggleAutoFloor);
  const alignSelectedElements = useBimStore((s) => s.alignSelectedElements);
  const straightenSelectedElements = useBimStore((s) => s.straightenSelectedElements);
  const updateRoofRidgeHeights = useBimStore((s) => s.updateRoofRidgeHeights);
  const applyRoofSlopePreset = useBimStore((s) => s.applyRoofSlopePreset);
  const toggleRoofAddon = useBimStore((s) => s.toggleRoofAddon);
  const propertiesPanelCollapsed = useBimStore((s) => s.propertiesPanelCollapsed);
  const togglePropertiesPanel = useBimStore((s) => s.togglePropertiesPanel);
  const updateStairParams = useBimStore((s) => s.updateStairParams);
  const extendStairToTopLevel = useBimStore((s) => s.extendStairToTopLevel);
  const addLevel = useBimStore((s) => s.addLevel);
  const joinSelectedElements = useBimStore((s) => s.joinSelectedElements);
  const unjoinSelectedElements = useBimStore((s) => s.unjoinSelectedElements);
  const miterSelectedWallsCorners = useBimStore((s) => s.miterSelectedWallsCorners);
  const fitSelectedCeilingToWalls = useBimStore((s) => s.fitSelectedCeilingToWalls);
  const snapCeilingBelowRoof = useBimStore((s) => s.snapCeilingBelowRoof);
  const autoAddCeilingBeforeRoof = useBimStore((s) => s.autoAddCeilingBeforeRoof);
  const openPropertyStudio = useBimStore((s) => s.openPropertyStudio);
  const applySengToRoof = useBimStore((s) => s.applySengToRoof);
  const lightsEnabled = useBimStore((s) => s.lightsEnabled);
  const toggleLightsEnabled = useBimStore((s) => s.toggleLightsEnabled);
  const concealedCables = useBimStore((s) => s.concealedCables);
  const toggleConcealedCables = useBimStore((s) => s.toggleConcealedCables);
  const updateSelectedFinishBulk = useBimStore((s) => s.updateSelectedFinishBulk);
  const reshapeWallGroup = useBimStore((s) => s.reshapeWallGroup);
  const materials = useBimStore((s) => s.materials);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const updateElement = useBimStore((s) => s.updateElement);
  const updateRoofParams = useBimStore((s) => s.updateRoofParams);
  const autoAlignRoofToWalls = useBimStore((s) => s.autoAlignRoofToWalls);
  const snapSelectedRoofCornersToWalls = useBimStore((s) => s.snapSelectedRoofCornersToWalls);
  const resetSelectedRoofToRect = useBimStore((s) => s.resetSelectedRoofToRect);
  const startJoinFromSelectedWall = useBimStore((s) => s.startJoinFromSelectedWall);
  const deleteElement = useBimStore((s) => s.deleteElement);
  const toggleElementLock = useBimStore((s) => s.toggleElementLock);
  const duplicateSelectedElement = useBimStore((s) => s.duplicateSelectedElement);
  const rotateSelected90 = useBimStore((s) => s.rotateSelected90);
  const mirrorSelectedX = useBimStore((s) => s.mirrorSelectedX);
  const setShowFamilyEditorModal = useBimStore((s) => s.setShowFamilyEditorModal);
  const setShowMaterialPriceModal = useBimStore((s) => s.setShowMaterialPriceModal);
  const setShowSampleAssetsModal = useBimStore((s) => s.setShowSampleAssetsModal);
  const enablePbrTextures = useBimStore((s) => s.enablePbrTextures);
  const togglePbrTextures = useBimStore((s) => s.togglePbrTextures);
  const [activeFloorLabelId, setActiveFloorLabelId] = React.useState('__full__');

  React.useEffect(() => {
    setActiveFloorLabelId('__full__');
  }, [selectedId]);

  // v16.1: Tombol panah kanan kecil saat Properties Inspector di-minimize ke kiri
  if (propertiesPanelCollapsed) {
    return (
      <button
        onClick={togglePropertiesPanel}
        className="absolute top-1/2 -translate-y-1/2 left-0 z-30 flex flex-col items-center justify-center gap-1 pl-1 pr-1.5 py-3.5 rounded-r-xl bg-slate-900/85 hover:bg-sky-600 border border-l-0 border-slate-700/90 hover:border-sky-400 text-sky-300 hover:text-white shadow-2xl backdrop-blur-md transition"
        title="Tampilkan kembali Properties Inspector"
      >
        <ChevronRight size={16} />
      </button>
    );
  }

  const selectedList = elements.filter((el) => selectedIds.includes(el.id));

  // v11.0: MULTI-SELECT BULK INSPECTOR (Saat Ctrl+Klik atau klik segmen di panel kanan memilih > 1 elemen)
  if (selectedList.length > 1) {
    const bulkTypes = Array.from(new Set(selectedList.map((el) => el.type)));
    const singleTypeLabelMap = {
      wall: 'Dinding & Sekat',
      roof: 'Atap Utama',
      sengRoof: 'Atap Seng',
      floor: 'Pelat Lantai',
      ceiling: 'Plafon',
      door: 'Pintu',
      window: 'Jendela',
      column: 'Kolom',
      beam: 'Balok',
      foundation: 'Pondasi',
      stair: 'Tangga',
      family: 'Furnitur / Aset',
      pool: 'Kolam Renang',
      moulding: 'Lis Bangunan',
      electricity: 'Listrik & Lampu',
      pvcPipe: 'Pipa PVC',
      pipe: 'Pipa Plumbing',
      duct: 'Ducting HVAC',
      room: 'Ruangan',
      glbmodel: 'Model 3D Impor',
    };
    const bulkTitle =
      bulkTypes.length === 1
        ? `${selectedList.length} ${singleTypeLabelMap[bulkTypes[0]] || bulkTypes[0]} Dipilih`
        : `${selectedList.length} Elemen Dipilih`;
    const bulkSubtitle =
      bulkTypes.length === 1 ? 'Segmen Dipilih (Massal)' : 'Multi-Select (Ctrl+Klik)';
    const bulkSummary = selectedList.reduce(
      (acc, el) => {
        const q = calculateElementQuantity(el, elements, materials, families);
        acc.totalCost += q.totalCost;
        if (q.unit === 'm³') acc.totalVol += q.quantity;
        if (q.unit === 'm²') acc.totalArea += q.quantity;
        return acc;
      },
      { totalCost: 0, totalVol: 0, totalArea: 0 }
    );

    return (
      <aside className="w-72 bg-slate-900 border-r border-slate-800 p-4 overflow-y-auto space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
              {bulkSubtitle}
            </span>
            <h2 className="text-sm font-bold text-white">{bulkTitle}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={clearSelection}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
            >
              Batal
            </button>
            <button
              onClick={togglePropertiesPanel}
              className="p-1 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 text-slate-300 hover:text-white transition"
              title="Minimize Properties Inspector ke kiri"
            >
              <ChevronLeft size={14} />
            </button>
          </div>
        </div>

        {/* Aksi Massal */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={duplicateSelectedElement}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white"
          >
            <Copy size={12} /> Copy Semua
          </button>
          <button
            onClick={rotateSelected90}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white"
          >
            <RotateCw size={12} /> Putar 90°
          </button>
          <button
            onClick={mirrorSelectedX}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white"
          >
            <FlipHorizontal2 size={12} /> Mirror X
          </button>
          <button
            onClick={deleteSelectedElements}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-xs font-bold text-rose-200"
          >
            <Trash2 size={12} /> Hapus Semua
          </button>
        </div>

        {/* v20.0: Satukan Menjadi 1 Bagian (Tanpa Ubah Bentuk/Posisi & Bebas Clash) */}
        {(() => {
          const isUnified =
            selectedList.length >= 2 &&
            selectedList[0]?.joinedGroupId &&
            selectedList.every((e) => e.joinedGroupId === selectedList[0].joinedGroupId);
          return (
            <div className={`p-2.5 rounded-xl border space-y-1.5 ${isUnified ? 'bg-emerald-950/45 border-emerald-600/70' : 'bg-slate-800/70 border-slate-700'}`}>
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold uppercase text-emerald-300">
                  {isUnified ? 'Status: 1 Bagian Tersambung' : 'Penyatuan Bagian (Join)'}
                </span>
              </div>
              {(() => {
                const wallCount = selectedList.filter((e) => e.type === 'wall' && !isCurvedWall(e)).length;
                return (
                  <div className="space-y-1.5">
                    {isUnified ? (
                      <>
                        {wallCount >= 2 && (
                          <button
                            onClick={miterSelectedWallsCorners}
                            className="w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white shadow"
                          >
                            Rapikan Sudut Sempurna ({wallCount} Dinding)
                          </button>
                        )}
                        <button
                          onClick={unjoinSelectedElements}
                          className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-amber-700 border border-emerald-500/50 text-xs font-bold text-emerald-200 hover:text-white"
                        >
                          Pisahkan Gabungan ({selectedList.length} Objek)
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={joinSelectedElements}
                        className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow"
                      >
                        {wallCount >= 2
                          ? `Sambung Sudut Sempurna (${wallCount} Dinding)`
                          : 'Sambung Jadi 1 Bagian (Bebas Clash)'}
                      </button>
                    )}
                  </div>
                );
              })()}
              <p className="text-[9px] text-slate-400 leading-snug">
                Elemen tetap di posisi &amp; bentuk aslinya tanpa peringatan tumpang tindih. Tahan <strong>Alt+Klik</strong> untuk pilih 1 sub-objek saja.
              </p>
            </div>
          );
        })()}

        {/* v25.0: TRANSFORMASI BENTUK RUANG DINDING (KOTAK → LINGKARAN / BENTUK L / U / T / PENTAGON / HEXAGON / OCTAGON / KAPSUL) */}
        {(() => {
          const wallAnchor = selectedList.find((e) => e.wallShapeMeta) || selectedList.find((e) => e.type === 'wall');
          if (!wallAnchor) return null;
          const sm = wallAnchor.wallShapeMeta || {
            shapeType: 'rectangle',
            length: 6,
            width: 5,
            height: wallAnchor.dimensions[1] || 3.5,
            wallThickness: wallAnchor.dimensions[2] || 0.2,
            rotationY: 0,
            armRatioX: 0.45,
            armRatioZ: 0.48,
            includeFloor: selectedList.some((e) => e.type === 'floor' && !e.isDakSlab),
            includeDak: selectedList.some((e) => e.type === 'floor' && e.isDakSlab),
          };
          const shapeInfo = getWallShapeMetaInfo(sm.shapeType);
          return (
            <div className="p-2.5 rounded-xl bg-sky-950/45 border border-sky-500/60 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase text-cyan-300">
                  Bentuk Ruang Dinding (10 Tipe)
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-bold text-cyan-200">
                  {shapeInfo.shortName}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1">
                {WALL_ENCLOSURE_SHAPES.map((sh) => {
                  const active = sm.shapeType === sh.id;
                  return (
                    <button
                      key={sh.id}
                      onClick={() => reshapeWallGroup({ shapeType: sh.id })}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold text-left flex items-center justify-between transition ${
                        active
                          ? 'bg-sky-600 border-sky-300 text-white shadow'
                          : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{sh.shortName}</span>
                      <span className="text-[8px] opacity-75 ml-1">{sh.sidesLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <div>
                  <span className="text-[9px] text-slate-400 block">Panjang (m)</span>
                  <input
                    type="number"
                    min="2"
                    max="40"
                    step="0.5"
                    value={sm.length}
                    onChange={(e) => reshapeWallGroup({ length: Math.max(2, parseFloat(e.target.value) || 6) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                  />
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block">Lebar (m)</span>
                  <input
                    type="number"
                    min="2"
                    max="40"
                    step="0.5"
                    value={sm.width}
                    onChange={(e) => reshapeWallGroup({ width: Math.max(2, parseFloat(e.target.value) || 5) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                  />
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block">Tinggi (m)</span>
                  <input
                    type="number"
                    min="2.2"
                    max="8"
                    step="0.1"
                    value={sm.height}
                    onChange={(e) => reshapeWallGroup({ height: Math.max(2.2, parseFloat(e.target.value) || 3.5) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                  />
                </div>
              </div>

              {shapeInfo.hasArms && (
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-300">
                      <span>Proporsi Sayap X</span>
                      <span className="font-mono text-cyan-300">{Math.round((sm.armRatioX || 0.45) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="0.75"
                      step="0.05"
                      value={sm.armRatioX || 0.45}
                      onChange={(e) => reshapeWallGroup({ armRatioX: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-300">
                      <span>Proporsi Sayap Z</span>
                      <span className="font-mono text-cyan-300">{Math.round((sm.armRatioZ || 0.48) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="0.75"
                      step="0.05"
                      value={sm.armRatioZ || 0.48}
                      onChange={(e) => reshapeWallGroup({ armRatioZ: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-sky-800/60 text-[10px]">
                <label className="flex items-center gap-1.5 text-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(sm.includeFloor)}
                    onChange={(e) => reshapeWallGroup({ includeFloor: e.target.checked })}
                    className="accent-emerald-400"
                  />
                  <span>Pelat Lantai</span>
                </label>
                <label className="flex items-center gap-1.5 text-cyan-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(sm.includeDak)}
                    onChange={(e) => reshapeWallGroup({ includeDak: e.target.checked })}
                    className="accent-cyan-400"
                  />
                  <span>Dak Beton Atas</span>
                </label>
              </div>
            </div>
          );
        })()}

        {/* v13.0: Rata Sejajar & Luruskan Grup */}
        <div className="p-2.5 rounded-lg bg-slate-800/70 border border-slate-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-cyan-300">Rata Sejajar (Align)</span>
            <button
              onClick={straightenSelectedElements}
              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-[10px] font-bold text-white"
            >
              Luruskan
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <button onClick={() => alignSelectedElements('left')} className="py-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700">Rata Kiri</button>
            <button onClick={() => alignSelectedElements('centerX')} className="py-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700">Tengah X</button>
            <button onClick={() => alignSelectedElements('right')} className="py-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700">Rata Kanan</button>
            <button onClick={() => alignSelectedElements('top')} className="py-1 rounded bg-slate-900 hover:bg-emerald-600 text-slate-200 border border-slate-700">Rata Atas</button>
            <button onClick={() => alignSelectedElements('centerZ')} className="py-1 rounded bg-slate-900 hover:bg-emerald-600 text-slate-200 border border-slate-700">Tengah Z</button>
            <button onClick={() => alignSelectedElements('bottom')} className="py-1 rounded bg-slate-900 hover:bg-emerald-600 text-slate-200 border border-slate-700">Rata Bawah</button>
          </div>
          <button
            onClick={() => alignSelectedElements('matchAngle')}
            className="w-full py-1 rounded bg-slate-900 hover:bg-indigo-600 text-[10px] font-semibold text-indigo-300 hover:text-white border border-slate-700"
          >
            Sejajarkan Sudut Semua Elemen
          </button>
        </div>

        {/* v21.0: Cat Warna, Aci Semen & Tekstur PBR 3D Massal */}
        <div className="p-2.5 rounded-xl bg-indigo-950/35 border border-indigo-700/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-indigo-300">Cat, Aci Semen &amp; PBR 3D Massal</span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <button
              onClick={() =>
                updateSelectedFinishBulk(
                  { finishMode: 'aci', cementTone: 'standar', customColor: null, pbrTextureId: 'aci_semen' },
                  'Aci Semen'
                )
              }
              className="py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold border border-slate-500"
              title="Lapisi semua objek terpilih dengan Acian Semen Halus"
            >
              Aci Semen
            </button>
            <button
              onClick={() =>
                updateSelectedFinishBulk(
                  { finishMode: 'paint', customColor: '#f5f2ea', paintSheen: 'matte' },
                  'Cat Putih Tulang'
                )
              }
              className="py-1 rounded-lg bg-amber-600/85 hover:bg-amber-500 text-white font-bold"
              title="Cat semua objek terpilih (Putih Tulang)"
            >
              Cat Putih
            </button>
            <button
              onClick={() =>
                updateSelectedFinishBulk(
                  { finishMode: 'material', customColor: null, pbrTextureId: null },
                  'Reset Bawaan'
                )
              }
              className="py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700"
            >
              Reset
            </button>
          </div>
          {/* Pilihan 3 Tone Aci Semen */}
          <div className="grid grid-cols-3 gap-1">
            {CEMENT_TONES.map((ct) => (
              <button
                key={`b-ct-${ct.id}`}
                onClick={() =>
                  updateSelectedFinishBulk(
                    { finishMode: 'aci', cementTone: ct.id, customColor: null, pbrTextureId: 'aci_semen' },
                    `Aci ${ct.name}`
                  )
                }
                className="p-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-[9.5px] font-bold text-slate-200 flex flex-col items-center gap-0.5 transition"
                title={`Aci semen massal: ${ct.name}`}
              >
                <span className="w-full h-2.5 rounded border border-black/30" style={{ backgroundColor: ct.hex }} />
                <span>{ct.name.replace('Semen ', '')}</span>
              </button>
            ))}
          </div>
          {/* Swatch Cat Lengkap + Color Picker */}
          <div className="grid grid-cols-8 gap-1 pt-0.5">
            {ARCHITECTURAL_PAINT_SWATCHES.map((sw) => (
              <button
                key={`b-sw-${sw.hex}`}
                onClick={() =>
                  updateSelectedFinishBulk(
                    { finishMode: 'paint', customColor: sw.hex },
                    `Cat ${sw.name}`
                  )
                }
                className="h-5 rounded border border-slate-500 hover:scale-110 transition shadow"
                style={{ backgroundColor: sw.hex }}
                title={`Cat massal: ${sw.name} (${sw.hex})`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <label
              className="px-2 h-6 rounded-md bg-gradient-to-r from-rose-500 via-emerald-400 to-sky-500 border border-white/60 cursor-pointer flex items-center justify-center text-[9.5px] font-black text-slate-950 shrink-0"
              title="Pilih warna cat kustom bebas untuk semua objek terpilih"
            >
              Warna Bebas
              <input
                type="color"
                defaultValue="#f5f2ea"
                onChange={(e) =>
                  updateSelectedFinishBulk(
                    { finishMode: 'paint', customColor: e.target.value },
                    `Cat Kustom (${e.target.value})`
                  )
                }
                className="sr-only"
              />
            </label>
            <select
              defaultValue=""
              onChange={(e) => {
                if (!e.target.value) return;
                const sh = PAINT_SHEEN_OPTIONS.find((o) => o.id === e.target.value);
                updateSelectedFinishBulk(
                  { finishMode: 'paint', paintSheen: e.target.value },
                  `Kilap Cat ${sh?.name || e.target.value}`
                );
                e.target.value = '';
              }}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-white"
              title="Ubah kilap cat massal"
            >
              <option value="" disabled>
                Kilap cat...
              </option>
              {PAINT_SHEEN_OPTIONS.map((sh) => (
                <option key={`b-sh-${sh.id}`} value={sh.id}>
                  {sh.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ganti Material Massal */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-400 block">Ganti Material Massal</label>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                updateSelectedMaterialBulk(e.target.value);
                e.target.value = '';
              }
            }}
            className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
          >
            <option value="" disabled>
              — Pilih material untuk {selectedList.length} elemen —
            </option>
            {Object.entries(materials).map(([key, val]) => (
              <option key={key} value={key}>
                {val.name} — Rp {Math.round(getMaterialPriceValue(val)).toLocaleString('id-ID')}
              </option>
            ))}
          </select>
        </div>

        {/* Ringkasan RAB Grup */}
        <div className="p-3 rounded bg-slate-800/80 border border-slate-700 space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase text-emerald-400">
            Total RAB Grup Terpilih
          </h4>
          {bulkSummary.totalVol > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Total Volume:</span>
              <span className="font-mono text-white">{bulkSummary.totalVol.toFixed(2)} m³</span>
            </div>
          )}
          {bulkSummary.totalArea > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Total Luas:</span>
              <span className="font-mono text-white">{bulkSummary.totalArea.toFixed(2)} m²</span>
            </div>
          )}
          <div className="flex justify-between text-xs pt-1 border-t border-slate-700">
            <span className="text-slate-300 font-semibold">Subtotal Grup:</span>
            <span className="font-mono text-emerald-300 font-bold">
              Rp {Math.round(bulkSummary.totalCost).toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Daftar Elemen Terpilih */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase text-slate-400">Daftar Terpilih</div>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {selectedList.map((el) => (
              <div
                key={el.id}
                className="flex items-center justify-between bg-slate-800/70 border border-slate-700/80 rounded px-2.5 py-1.5 text-xs"
              >
                <div className="truncate">
                  <span className="text-white font-medium">{el.name}</span>
                  <span className="text-[9px] uppercase text-sky-400 ml-1.5">{el.type}</span>
                </div>
                <button
                  onClick={() => removeFromSelection(el.id)}
                  className="text-slate-400 hover:text-rose-400 ml-2 text-xs font-bold"
                  title="Keluarkan dari seleksi"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  const selected = elements.find((el) => el.id === selectedId);

  if (!selected) {
    return (
      <aside className="w-72 bg-slate-900 border-r border-slate-800 p-4 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Properties Inspector
            </h2>
            <button
              onClick={togglePropertiesPanel}
              className="p-1 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 text-slate-300 hover:text-white transition"
              title="Minimize Properties Inspector ke kiri"
            >
              <ChevronLeft size={14} />
            </button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Pilih elemen di 3D Viewport atau 2D Floor Plan untuk mengedit dimensi, atap parametrik, family kustom, serta material sesuai batas anggaran.
          </p>
          <label className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-800/60 text-xs text-emerald-200 cursor-pointer">
            <span className="font-semibold">Auto Pelat Lantai Ruangan</span>
            <input
              type="checkbox"
              checked={autoFloorEnabled}
              onChange={toggleAutoFloor}
              className="accent-emerald-500"
            />
          </label>
          <div className="p-2.5 rounded-lg bg-sky-950/40 border border-sky-900/60 text-[11px] text-sky-300 leading-relaxed space-y-1.5">
            <div><strong>Multi-Select:</strong> Tahan <strong>Ctrl + Klik</strong> untuk memilih banyak elemen sekaligus (<strong>Ctrl+A</strong> pilih semua).</div>
            <div><strong>Budget Limiter:</strong> {budgetConfig.mode === 'capped' ? `Aktif (Pagu Rp ${Math.round(budgetConfig.maxBudget).toLocaleString('id-ID')})` : 'Mode Hasil Kerja Total (Bebas)'}</div>
            <div><strong>X-Ray + RAB:</strong> Aktifkan tombol <strong>X-Ray</strong> di kanvas untuk melihat struktur internal beserta label harga Rp real-time.</div>
          </div>
        </div>
        <div className="p-3 rounded bg-slate-800/50 border border-slate-800 text-[11px] text-slate-400">
          Total Elemen BIM: <strong className="text-white">{elements.length}</strong>
        </div>
      </aside>
    );
  }

  const hostWall = selected.hostId ? elements.find((e) => e.id === selected.hostId) : null;
  const q = calculateElementQuantity(selected, elements, materials, families, levels);
  const rotDeg = Math.round(((selected.rotation?.[1] || 0) * 180) / Math.PI);
  const affordabilityMap = getMaterialAffordabilityMap(
    selected,
    elements,
    levels,
    materials,
    families,
    budgetConfig
  );

  const expectedCategory = ELEMENT_TYPE_TO_CATEGORY[selected.type];
  const materialOptions = Object.entries(materials).sort((a, b) => {
    const aMatch = a[1].category === expectedCategory ? 0 : 1;
    const bMatch = b[1].category === expectedCategory ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return getMaterialPriceValue(a[1]) - getMaterialPriceValue(b[1]);
  });

  const updateDim = (idx, val) => {
    const next = [...selected.dimensions];
    next[idx] = Math.max(0.05, parseFloat(val) || 0.05);
    updateElement(selected.id, { dimensions: next });
  };

  const updatePos = (idx, val) => {
    const next = [...selected.position];
    next[idx] = parseFloat(val) || 0;
    updateElement(selected.id, { position: next });
  };

  const updateRotDeg = (degVal) => {
    const rad = ((parseFloat(degVal) || 0) * Math.PI) / 180;
    updateElement(selected.id, { rotation: [0, rad, 0] });
  };

  return (
    <aside className="w-72 bg-slate-900 border-r border-slate-800 p-4 overflow-y-auto space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
            {selected.type} Family
          </span>
          <h2 className="text-sm font-bold text-white">{selected.name}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={duplicateSelectedElement}
            className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            title="Duplicate (CO)"
          >
            <Copy size={13} />
          </button>
          <button
            onClick={rotateSelected90}
            className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            title="Putar 90° (RO)"
          >
            <RotateCw size={13} />
          </button>
          <button
            onClick={mirrorSelectedX}
            className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            title="Mirror X (MM)"
          >
            <FlipHorizontal2 size={13} />
          </button>
          <button
            onClick={() => toggleElementLock(selected.id)}
            className={`p-1.5 rounded transition ${
              selected.locked
                ? 'bg-amber-600/80 text-white hover:bg-amber-500'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
            title={
              selected.locked
                ? 'Elemen Dikunci (AI Anchor) — klik untuk buka kunci'
                : 'Kunci Elemen (AI tidak boleh mengubah/menghapus)'
            }
          >
            {selected.locked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>
          <button
            onClick={() => deleteElement(selected.id)}
            className="p-1.5 rounded bg-rose-950/60 text-rose-400 hover:bg-rose-900"
            title="Hapus Elemen (Del)"
          >
            <Trash2 size={13} />
          </button>
          <button
            onClick={togglePropertiesPanel}
            className="p-1.5 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 text-slate-300 hover:text-white transition"
            title="Minimize Properties Inspector ke kiri"
          >
            <ChevronLeft size={13} />
          </button>
        </div>
      </div>

      {hostWall && (
        <div className="p-2.5 rounded bg-sky-950/50 border border-sky-800/70 text-[11px] flex items-center gap-2 text-sky-300">
          <Link2 size={14} className="shrink-0" />
          <span>
            Hosted on: <strong>{hostWall.name}</strong>
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-400 block">Element Name</label>
        <input
          type="text"
          value={selected.name}
          onChange={(e) => updateElement(selected.id, { name: e.target.value })}
          className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
        />
      </div>

      {/* v19.0: Customisasi Lengkap 7 Jenis Dinding (Datar + 6 Variasi Dinding Lengkung Arsitektural) */}
      {selected.type === 'wall' && (() => {
        const curStyle = selected.wallStyle || 'straight';
        const styleMeta = WALL_STYLES_META.find((m) => m.id === curStyle) || WALL_STYLES_META[0];
        const cp = getWallCurveParams(selected);
        return (
          <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-700/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold uppercase text-sky-300">
                Personalisasi Dinding &amp; Lengkung
              </span>
              <button
                onClick={() => {
                  if (isCurvedWall(selected)) {
                    updateElement(selected.id, { wallStyle: 'straight' });
                  } else {
                    updateElement(selected.id, {
                      wallStyle: 'single_arc',
                      curveDrive: 'arc',
                      curveArcDeg: 90,
                      curveSegments: 36,
                      hasCoping: true,
                      hasCurvedBase: true,
                    });
                  }
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                  isCurvedWall(selected)
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950 shadow'
                    : 'bg-slate-800 border-cyan-600/60 text-cyan-300 hover:bg-cyan-700 hover:text-white'
                }`}
                title="Aktifkan / Matikan Dinding Melengkung pada dinding ini"
              >
                {isCurvedWall(selected) ? 'Lengkung: ON' : 'Lengkungkan'}
              </button>
            </div>

            <select
              value={curStyle}
              onChange={(e) => {
                const nextStyle = e.target.value;
                const patch = { wallStyle: nextStyle };
                if (nextStyle === 'curtain_glass' || nextStyle === 'curtain_glass_curved') {
                  patch.material = 'curtain_wall_glass';
                  if (!selected.glassWallSystem) patch.glassWallSystem = 'mullion_transom';
                  if (!selected.aluminumFinish) patch.aluminumFinish = 'black_anodized';
                  if (!selected.glassTint) patch.glassTint = 'clear';
                  if (nextStyle === 'curtain_glass_curved' && !selected.curveRadius) {
                    patch.curveRadius = Number(Math.max(2.2, selected.dimensions[0] * 0.72).toFixed(2));
                    patch.curveDrive = 'arc';
                    patch.curveArcDeg = 90;
                  }
                } else if (nextStyle !== 'straight') {
                  if (!selected.curveRadius) patch.curveRadius = Number(Math.max(2.2, selected.dimensions[0] * 0.72).toFixed(2));
                  if (selected.hasCoping === undefined) patch.hasCoping = true;
                  if (selected.hasCurvedBase === undefined) patch.hasCurvedBase = true;
                  if (nextStyle === 'battered_curved' && !selected.batterDeg) patch.batterDeg = 12;
                  if (nextStyle === 'colonnade_arc' && !selected.archCount) patch.archCount = 4;
                  if (nextStyle === 'ribbed_curved' && !selected.slatCount) patch.slatCount = 26;
                  if (nextStyle === 'cantilever_curved' && !selected.floatingGap) patch.floatingGap = 0.3;
                  if (nextStyle === 'serpentine' && !selected.waveAmplitude) patch.waveAmplitude = 0.72;
                }
                updateElement(selected.id, patch);
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              {WALL_STYLES_META.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-sky-200/80 leading-snug">{styleMeta.description}</p>

            {/* v28.0: STUDIO DINDING KACA & RANGKA ALUMINIUM (LURUS & MELENGKUNG) */}
            {isGlassWall(selected) && (() => {
              const gp = getGlassWallParams(selected);
              const hostedOnThis = elements.filter((e) => e.hostId === selected.id && (e.type === 'door' || e.type === 'window'));
              const gm = computeGlassWallMetrics(selected, hostedOnThis);
              return (
                <div className="p-2.5 rounded-xl bg-cyan-950/45 border border-cyan-500/60 space-y-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-cyan-300">
                      Studio Dinding Kaca &amp; Aluminium
                    </span>
                    <button
                      onClick={() =>
                        updateElement(selected.id, {
                          wallStyle: gp.isCurvedGlass ? 'curtain_glass' : 'curtain_glass_curved',
                          ...(gp.isCurvedGlass ? {} : { curveDrive: 'arc', curveArcDeg: 90, curveSegments: 36 }),
                        })
                      }
                      className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                        gp.isCurvedGlass
                          ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                          : 'bg-slate-900 border-cyan-600/60 text-cyan-200 hover:bg-cyan-700'
                      }`}
                    >
                      {gp.isCurvedGlass ? 'Mode: Lengkung' : 'Lengkungkan Kaca'}
                    </button>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Sistem Rangka Aluminium (4 Tipe)</span>
                    <select
                      value={gp.systemId}
                      onChange={(e) => {
                        const sysObj = GLASS_WALL_SYSTEMS.find((s) => s.id === e.target.value);
                        updateElement(selected.id, {
                          glassWallSystem: e.target.value,
                          ...(sysObj ? { glassRows: sysObj.defaultRows, glassKickplateHeight: sysObj.defaultKickplate } : {}),
                        });
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                    >
                      {GLASS_WALL_SYSTEMS.map((sys) => (
                        <option key={sys.id} value={sys.id}>
                          {sys.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[9px] text-cyan-200/80 leading-snug mt-1">{gp.systemSpec.description}</p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Warna Aluminium:</span>
                      <span className="font-bold text-white">{gp.alumSpec.name}</span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {ALUMINUM_FRAME_FINISHES.map((af) => {
                        const active = gp.alumSpec.id === af.id;
                        return (
                          <button
                            key={af.id}
                            onClick={() => updateElement(selected.id, { aluminumFinish: af.id })}
                            className={`h-6 rounded-md border transition ${
                              active ? 'border-cyan-300 ring-2 ring-cyan-400 scale-105' : 'border-slate-600 hover:scale-105'
                            }`}
                            style={{ backgroundColor: af.hex }}
                            title={af.name}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Jenis &amp; Warna Kaca Tempered</span>
                    <select
                      value={gp.tintSpec.id}
                      onChange={(e) => updateElement(selected.id, { glassTint: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    >
                      {GLASS_PANEL_TINTS.map((gt) => (
                        <option key={gt.id} value={gt.id}>
                          {gt.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Kolom Kaca</span>
                        <span className="font-mono text-cyan-300 font-bold">{gp.cols} Panel</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        step="1"
                        value={gp.cols}
                        onChange={(e) => updateElement(selected.id, { glassCols: parseInt(e.target.value, 10) })}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Baris Kaca</span>
                        <span className="font-mono text-cyan-300 font-bold">{gp.rows} Tingkat</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="6"
                        step="1"
                        value={gp.rows}
                        onChange={(e) => updateElement(selected.id, { glassRows: parseInt(e.target.value, 10) })}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Profil Alum.</span>
                        <span className="font-mono text-amber-300">{Math.round(gp.frameWidth * 100)} cm</span>
                      </div>
                      <input
                        type="range"
                        min="0.04"
                        max="0.12"
                        step="0.005"
                        value={gp.frameWidth}
                        onChange={(e) => updateElement(selected.id, { aluminumProfileWidth: parseFloat(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Plint Bawah</span>
                        <span className="font-mono text-emerald-300">{Math.round(gp.kickplateH * 100)} cm</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1.2"
                        step="0.05"
                        value={gp.kickplateH}
                        onChange={(e) => updateElement(selected.id, { glassKickplateHeight: parseFloat(e.target.value) })}
                        className="w-full accent-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1 text-[10px] font-mono">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Luas Kaca Netto:</span>
                      <span className="text-cyan-300 font-bold">{gm.glassAreaM2} m²</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Profil Aluminium:</span>
                      <span className="text-amber-300 font-bold">{gm.aluminumLinearM} m&apos;</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {isCurvedWall(selected) && (
              <div className="space-y-2 pt-1.5 border-t border-sky-800/60">
                {curStyle !== 'serpentine' && (
                  <div className="space-y-2">
                    {/* Preset Cepat Sudut Lengkung (45° s/d 360° Lingkaran Penuh) */}
                    <div className="grid grid-cols-6 gap-1">
                      {[45, 90, 120, 180, 270, 360].map((deg) => (
                        <button
                          key={`arc-${deg}`}
                          onClick={() =>
                            updateElement(selected.id, {
                              curveDrive: 'arc',
                              curveArcDeg: deg,
                              curveSegments: deg >= 270 ? 48 : 32,
                            })
                          }
                          className={`py-0.5 rounded text-[9px] font-mono font-bold border transition ${
                            Math.abs(cp.arcDeg - deg) < 2
                              ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                          title={deg === 360 ? 'Bentuk Lingkaran Tertutup Penuh 360°' : `Sudut lengkung ${deg}°`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>

                    {/* Slider Sudut Busur Lengkung (15°–360°) */}
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Sudut Lengkung (Busur)</span>
                        <span className="font-mono text-amber-300 font-bold">{Math.round(cp.arcDeg)}°</span>
                      </div>
                      <input
                        type="range"
                        min="15"
                        max="360"
                        step="5"
                        value={Math.round(cp.arcDeg)}
                        onChange={(e) =>
                          updateElement(selected.id, {
                            curveDrive: 'arc',
                            curveArcDeg: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </div>

                    {/* Slider Radius Lengkung (R) */}
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-300">Radius Lengkung (R)</span>
                        <span className="font-mono text-cyan-300 font-bold">{cp.radius.toFixed(2)} m</span>
                      </div>
                      <input
                        type="range"
                        min="0.8"
                        max="18"
                        step="0.1"
                        value={Math.min(18, cp.radius)}
                        onChange={(e) =>
                          updateElement(selected.id, {
                            curveDrive: 'radius',
                            curveRadius: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-cyan-400"
                      />
                    </div>

                    {/* Slider Kehalusan Segmen Lengkungan */}
                    <div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400">Kehalusan Kurva (Segmen)</span>
                        <span className="font-mono text-slate-200">{cp.curveSegments} seg</span>
                      </div>
                      <input
                        type="range"
                        min="12"
                        max="64"
                        step="4"
                        value={cp.curveSegments}
                        onChange={(e) => updateElement(selected.id, { curveSegments: parseInt(e.target.value, 10) })}
                        className="w-full accent-sky-400"
                      />
                    </div>
                  </div>
                )}

                {curStyle === 'serpentine' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">Amplitudo (m)</span>
                      <input
                        type="number"
                        min="0.2"
                        max="2.4"
                        step="0.05"
                        value={cp.waveAmplitude}
                        onChange={(e) => updateElement(selected.id, { waveAmplitude: parseFloat(e.target.value) || 0.7 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">Gelombang (S)</span>
                      <input
                        type="number"
                        min="0.5"
                        max="3.0"
                        step="0.25"
                        value={cp.waveCount}
                        onChange={(e) => updateElement(selected.id, { waveCount: parseFloat(e.target.value) || 1.0 })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                      />
                    </div>
                  </div>
                )}

                {curStyle === 'battered_curved' && (
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Sudut Kemiringan (Battered)</span>
                      <span className="font-mono text-amber-300 font-bold">{cp.batterDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="24"
                      step="1"
                      value={cp.batterDeg}
                      onChange={(e) => updateElement(selected.id, { batterDeg: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                )}

                {curStyle === 'colonnade_arc' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">Jumlah Bukaan Busur</span>
                      <span className="font-mono text-cyan-300 font-bold">{cp.archCount} Bay</span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="6"
                      step="1"
                      value={cp.archCount}
                      onChange={(e) => updateElement(selected.id, { archCount: parseInt(e.target.value, 10) })}
                      className="w-full accent-cyan-400"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cp.archGlass}
                        onChange={(e) => updateElement(selected.id, { archGlass: e.target.checked })}
                        className="accent-cyan-400"
                      />
                      <span>Pasang Kaca Bukaan Kolonade</span>
                    </label>
                  </div>
                )}

                {curStyle === 'ribbed_curved' && (
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Jumlah Kisi Kayu (Timber Fins)</span>
                      <span className="font-mono text-amber-300 font-bold">{cp.slatCount} Batang</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="48"
                      step="2"
                      value={cp.slatCount}
                      onChange={(e) => updateElement(selected.id, { slatCount: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                )}

                {curStyle === 'cantilever_curved' && (
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Celah Melayang Bawah (Gap)</span>
                      <span className="font-mono text-cyan-300 font-bold">{Math.round(cp.floatingGap * 100)} cm</span>
                    </div>
                    <input
                      type="range"
                      min="0.15"
                      max="0.85"
                      step="0.05"
                      value={cp.floatingGap}
                      onChange={(e) => updateElement(selected.id, { floatingGap: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1 text-[10px] pt-1">
                  <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cp.hasCoping}
                      onChange={(e) => updateElement(selected.id, { hasCoping: e.target.checked })}
                      className="accent-sky-400"
                    />
                    <span>Koping</span>
                  </label>
                  <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cp.hasCurvedBase}
                      onChange={(e) => updateElement(selected.id, { hasCurvedBase: e.target.checked })}
                      className="accent-sky-400"
                    />
                    <span>Pondasi</span>
                  </label>
                  <label className="flex items-center gap-1 text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selected.curveFlip)}
                      onChange={(e) => updateElement(selected.id, { curveFlip: e.target.checked })}
                      className="accent-amber-400"
                    />
                    <span>Balik</span>
                  </label>
                </div>
              </div>
            )}

            {/* v29.0: RAILING / PAGAR BESI DI ATAS TEMBOK (6 JENIS — LURUS & MELENGKUNG!) */}
            {(() => {
              const rp = getWallRailingParams(selected);
              const patchRailing = (subPatch) =>
                updateElement(selected.id, {
                  wallRailing: {
                    ...(selected.wallRailing || {}),
                    enabled: true,
                    style: rp.style,
                    height: rp.height,
                    finish: rp.finish,
                    spacing: rp.spacing,
                    ...subPatch,
                  },
                });
              return (
                <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-600/55 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      Railing / Pagar Besi Atas Tembok
                    </span>
                    <label className="flex items-center gap-1 text-[10px] text-amber-200 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rp.enabled}
                        onChange={(e) => patchRailing({ enabled: e.target.checked })}
                        className="accent-amber-400"
                      />
                      <span>{rp.enabled ? 'Aktif' : 'Pasang'}</span>
                    </label>
                  </div>

                  {rp.enabled && (
                    <div className="space-y-2 pt-1 border-t border-amber-800/50">
                      <div>
                        <span className="text-[10px] text-slate-400 block mb-1">Jenis Railing / Besi (6 Variasi)</span>
                        <select
                          value={rp.style}
                          onChange={(e) => patchRailing({ style: e.target.value })}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                        >
                          {WALL_RAILING_STYLES.map((rs) => (
                            <option key={rs.id} value={rs.id}>
                              {rs.name}
                            </option>
                          ))}
                        </select>
                        <p className="text-[9px] text-amber-200/80 leading-snug mt-1">{rp.styleSpec.description}</p>
                      </div>

                      {/* 6 Warna Finishing Besi */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-300">Warna Besi:</span>
                          <span className="font-bold text-white">{rp.finishSpec.name}</span>
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          {WALL_RAILING_FINISHES.map((rf) => (
                            <button
                              key={rf.id}
                              onClick={() => patchRailing({ finish: rf.id })}
                              className={`h-5 rounded border transition ${
                                rp.finish === rf.id ? 'border-amber-300 ring-2 ring-amber-400 scale-105' : 'border-slate-600'
                              }`}
                              style={{ backgroundColor: rf.hex }}
                              title={rf.name}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Tinggi Railing & Kerapatan Jeruji */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[10px]">
                            <span className="text-slate-300">Tinggi</span>
                            <span className="font-mono text-amber-300 font-bold">{rp.height.toFixed(2)} m</span>
                          </div>
                          <input
                            type="range"
                            min="0.35"
                            max="1.8"
                            step="0.05"
                            value={rp.height}
                            onChange={(e) => patchRailing({ height: parseFloat(e.target.value) })}
                            className="w-full accent-amber-400"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px]">
                            <span className="text-slate-300">Jarak Besi</span>
                            <span className="font-mono text-cyan-300">{Math.round(rp.spacing * 100)} cm</span>
                          </div>
                          <input
                            type="range"
                            min="0.08"
                            max="0.24"
                            step="0.01"
                            value={rp.spacing}
                            onChange={(e) => patchRailing({ spacing: parseFloat(e.target.value) })}
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      </div>

                      <div className="flex justify-between text-[10px] font-mono text-emerald-300 bg-slate-950/75 px-2 py-1 rounded border border-slate-800">
                        <span>Est. Railing ({selected.dimensions[0]} m&apos;):</span>
                        <span className="font-bold">Rp {rp.estimatedCost.toLocaleString('id-ID')}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Info & Reset Potongan Sudut Miter Corner-to-Corner */}
            {selected.miterEnds &&
              (Math.abs(selected.miterEnds.startFront || 0) > 0.001 ||
                Math.abs(selected.miterEnds.startBack || 0) > 0.001 ||
                Math.abs(selected.miterEnds.endFront || 0) > 0.001 ||
                Math.abs(selected.miterEnds.endBack || 0) > 0.001) && (
                <div className="p-2 rounded-lg bg-emerald-950/45 border border-emerald-600/60 flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-emerald-200 font-bold">
                    ✓ Sudut Miter Corner-to-Corner Aktif
                  </span>
                  <button
                    onClick={() => updateElement(selected.id, { miterEnds: null })}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold"
                    title="Kembalikan ujung dinding ke potongan kotak 90° standar"
                  >
                    Reset Sudut
                  </button>
                </div>
              )}

            {/* 1-Klik Ubah Dinding / Grup Menjadi Ruang Bentuk Lengkap (Kotak, Lingkaran, L, Pentagon, Hexagon, Octagon, Kapsul) */}
            <div className="pt-2 border-t border-sky-800/60 space-y-1.5">
              <div className="text-[10px] font-bold text-cyan-300">
                Ubah ke Bentuk Ruang Dinding (Menyatu 1 Bagian):
              </div>
              <div className="grid grid-cols-3 gap-1">
                {WALL_ENCLOSURE_SHAPES.slice(0, 9).map((sh) => (
                  <button
                    key={`sw-sh-${sh.id}`}
                    onClick={() => reshapeWallGroup({ shapeType: sh.id })}
                    className={`py-1 px-1 rounded border text-[9px] font-bold truncate transition ${
                      selected.wallShapeMeta?.shapeType === sh.id
                        ? 'bg-sky-600 border-sky-300 text-white'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:bg-sky-700 hover:text-white'
                    }`}
                    title={`Bentuk ruang ${sh.name} (menyatu 1 bagian, bebas clash)`}
                  >
                    {sh.shortName}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* v19.0: Customisasi Lengkap 7 Model 3D Pintu (4 Standar + 3 Pintu Lengkung) */}
      {['door', 'window', 'family'].includes(selected.type) && <GithubModelCatalogSection selected={selected} />}
        {selected.type === 'door' && (() => {
        const dStyle = selected.doorStyle || 'panel';
        const dMeta = DOOR_3D_STYLES.find((s) => s.id === dStyle);
        return (
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-800/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-amber-300">Model 3D Pintu (9 Tipe)</span>
              <button
                onClick={() => setShowSampleAssetsModal(true)}
                className="flex items-center gap-1 text-[10px] text-sky-300 hover:underline font-semibold"
              >
                <Sparkles size={11} /> Library
              </button>
            </div>
            <select
              value={dStyle}
              onChange={(e) => {
                const nextId = e.target.value;
                const found = DOOR_3D_STYLES.find((x) => x.id === nextId);
                updateElement(selected.id, {
                  doorStyle: nextId,
                  ...(found ? { dimensions: [found.defaultDimensions[0], found.defaultDimensions[1], selected.dimensions[2]] } : {}),
                });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              {DOOR_3D_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            {dMeta && <p className="text-[10px] text-amber-200/80 leading-snug">{dMeta.description}</p>}

            <div className="space-y-2 pt-1.5 border-t border-amber-800/50">
              {(dStyle === 'empty_opening' || dStyle === 'empty_arch') && (
                <label className="flex items-center justify-between text-[10px] text-emerald-200 bg-slate-900/70 px-2 py-1.5 rounded border border-emerald-700/50 cursor-pointer">
                  <span className="font-semibold">Tampilkan Lis Kusen Tipis (Opsional)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selected.showEmptyTrim)}
                    onChange={(e) => updateElement(selected.id, { showEmptyTrim: e.target.checked })}
                    className="accent-emerald-400"
                  />
                </label>
              )}
              <div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-300">Bukaan Daun Pintu (Simulasi)</span>
                  <span className="font-mono text-amber-300 font-bold">{Math.round((selected.openRatio ?? 0) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selected.openRatio ?? 0}
                  onChange={(e) => updateElement(selected.id, { openRatio: parseFloat(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              {dStyle !== 'sliding' && dStyle !== 'empty_opening' && dStyle !== 'empty_arch' && (
                <div>
                  <span className="text-[10px] text-slate-300 block mb-1">Arah Bukaan Pintu</span>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    {[
                      { id: 'outward', label: 'Buka Keluar' },
                      { id: 'inward', label: 'Buka Ke Dalam' },
                    ].map((sw) => {
                      const active = (selected.swingDirection || 'outward') === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => updateElement(selected.id, { swingDirection: sw.id })}
                          className={`py-1.5 px-2 rounded font-bold border transition ${
                            active
                              ? 'bg-amber-600 border-amber-300 text-white shadow'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {sw.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(dStyle === 'curved_sliding' || dStyle === 'curved_pivot') && (
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300">Radius Lengkung Pintu (R)</span>
                    <span className="font-mono text-cyan-300">{(selected.openingRadius || 3.2).toFixed(2)} m</span>
                  </div>
                  <input
                    type="range"
                    min="1.5"
                    max="12"
                    step="0.1"
                    value={selected.openingRadius || 3.2}
                    onChange={(e) => updateElement(selected.id, { openingRadius: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              )}

              {isArchedTopOpening(selected) && (
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300">Tinggi Lengkung Busur Atas</span>
                    <span className="font-mono text-amber-300">{Math.round((selected.archRatio || 0.36) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="0.48"
                    step="0.02"
                    value={selected.archRatio || 0.36}
                    onChange={(e) => updateElement(selected.id, { archRatio: parseFloat(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Warna Kusen</span>
                  <select
                    value={selected.frameColor || '#334155'}
                    onChange={(e) => updateElement(selected.id, { frameColor: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                  >
                    <option value="#334155">Charcoal Gelap</option>
                    <option value="#1e293b">Hitam Matte</option>
                    <option value="#78350f">Kayu Jati Tua</option>
                    <option value="#92400e">Bronze / Coklat</option>
                    <option value="#e2e8f0">Putih Klasik</option>
                    <option value="#94a3b8">Silver Aluminium</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Tebal Kusen (cm)</span>
                  <input
                    type="number"
                    min="4"
                    max="12"
                    step="1"
                    value={Math.round((selected.frameThickness || 0.06) * 100)}
                    onChange={(e) => updateElement(selected.id, { frameThickness: Math.max(0.04, (parseFloat(e.target.value) || 6) / 100) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* v19.0: Customisasi Lengkap 7 Model 3D Jendela (4 Standar + 3 Jendela Lengkung) */}
      {selected.type === 'window' && (() => {
        const wStyle = selected.windowStyle || 'casement';
        const wMeta = WINDOW_3D_STYLES.find((s) => s.id === wStyle);
        const isCurvedWin = isCurvedOpeningStyle(selected);
        return (
          <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-800/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-cyan-300">Model 3D Jendela (8 Tipe)</span>
              <button
                onClick={() => setShowSampleAssetsModal(true)}
                className="flex items-center gap-1 text-[10px] text-sky-300 hover:underline font-semibold"
              >
                <Sparkles size={11} /> Library
              </button>
            </div>
            <select
              value={wStyle}
              onChange={(e) => {
                const nextId = e.target.value;
                const found = WINDOW_3D_STYLES.find((x) => x.id === nextId);
                updateElement(selected.id, {
                  windowStyle: nextId,
                  ...(found ? { dimensions: [found.defaultDimensions[0], found.defaultDimensions[1], selected.dimensions[2]] } : {}),
                });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              {WINDOW_3D_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            {wMeta && <p className="text-[10px] text-cyan-200/80 leading-snug">{wMeta.description}</p>}

            <div className="space-y-2 pt-1.5 border-t border-cyan-800/50">
              {wStyle === 'empty_opening' && (
                <label className="flex items-center justify-between text-[10px] text-emerald-200 bg-slate-900/70 px-2 py-1.5 rounded border border-emerald-700/50 cursor-pointer">
                  <span className="font-semibold">Tampilkan Lis Kusen Tipis (Opsional)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selected.showEmptyTrim)}
                    onChange={(e) => updateElement(selected.id, { showEmptyTrim: e.target.checked })}
                    className="accent-emerald-400"
                  />
                </label>
              )}
              {isCurvedWin && (wStyle === 'curved_panorama' || wStyle === 'oculus_round') && (
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300">Bukaan Ventilasi / Pivot Kaca</span>
                    <span className="font-mono text-cyan-300 font-bold">{Math.round((selected.openRatio ?? 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={selected.openRatio ?? 0}
                    onChange={(e) => updateElement(selected.id, { openRatio: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              )}

              {wStyle === 'curved_panorama' && (
                <>
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Radius Lengkung Panorama (R)</span>
                      <span className="font-mono text-cyan-300">{(selected.openingRadius || 3.4).toFixed(2)} m</span>
                    </div>
                    <input
                      type="range"
                      min="1.6"
                      max="12"
                      step="0.1"
                      value={selected.openingRadius || 3.4}
                      onChange={(e) => updateElement(selected.id, { openingRadius: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Jumlah Segmen Kaca (Bay)</span>
                      <span className="font-mono text-amber-300 font-bold">{selected.baySegments || 4} Panel</span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="6"
                      step="1"
                      value={selected.baySegments || 4}
                      onChange={(e) => updateElement(selected.id, { baySegments: parseInt(e.target.value, 10) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                </>
              )}

              {isArchedTopOpening(selected) && (
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300">Tinggi Lengkung Busur Atas</span>
                    <span className="font-mono text-cyan-300">{Math.round((selected.archRatio || 0.36) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="0.48"
                    step="0.02"
                    value={selected.archRatio || 0.36}
                    onChange={(e) => updateElement(selected.id, { archRatio: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              )}

              {isRoundOculusOpening(selected) && (
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Pola Kisi Oculus Bulat</span>
                  <select
                    value={selected.oculusPattern || 'sunburst'}
                    onChange={(e) => updateElement(selected.id, { oculusPattern: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="sunburst">Kisi Matahari (Sunburst Klasik)</option>
                    <option value="cross">Kisi Silang (+)</option>
                    <option value="clear">Kaca Bulat Polos (Minimalis)</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Warna Kusen</span>
                  <select
                    value={selected.frameColor || '#334155'}
                    onChange={(e) => updateElement(selected.id, { frameColor: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                  >
                    <option value="#334155">Charcoal Gelap</option>
                    <option value="#1e293b">Hitam Matte</option>
                    <option value="#e2e8f0">Putih Klasik</option>
                    <option value="#78350f">Kayu Jati Tua</option>
                    <option value="#94a3b8">Silver Aluminium</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block mb-0.5">Tebal Kusen (cm)</span>
                  <input
                    type="number"
                    min="4"
                    max="12"
                    step="1"
                    value={Math.round((selected.frameThickness || 0.06) * 100)}
                    onChange={(e) => updateElement(selected.id, { frameThickness: Math.max(0.04, (parseFloat(e.target.value) || 6) / 100) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* v19.0: Customisasi Besi RCC & Pondasi Cakar Ayam (untuk X-Ray Anatomi) */}
      {selected.type === 'foundation' && (
        <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-700/60 space-y-2">
          <span className="text-[11px] font-bold uppercase text-amber-300 block">
            Detail RCC &amp; Pondasi Cakar Ayam
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-400 block mb-0.5">Sistem Cakar Ayam</span>
              <select
                value={selected.foundationStyle || 'footplate'}
                onChange={(e) => updateElement(selected.id, { foundationStyle: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
              >
                <option value="footplate">Footplate Tapak</option>
                <option value="sedyatmo">Pipa Sedyatmo</option>
              </select>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block mb-0.5">Besi Pokok</span>
              <select
                value={selected.rebarDia || 13}
                onChange={(e) => updateElement(selected.id, { rebarDia: parseInt(e.target.value, 10) })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
              >
                <option value={10}>D10 Ulir</option>
                <option value={13}>D13 Ulir (SNI)</option>
                <option value={16}>D16 Ulir (Berat)</option>
                <option value={19}>D19 Ulir (Gedung)</option>
              </select>
            </div>
          </div>
          <p className="text-[10px] text-amber-200/75 leading-snug">
            Aktifkan <strong>X-Ray</strong> untuk melihat anyaman besi cakar ayam double-layer, kait L &amp; stek kolom.
          </p>
        </div>
      )}

      {/* v6.0 / v37.8: Info & Editor Model 3D GLB / GLTF / OBJ */}
      {selected.type === 'glbmodel' && (
        <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-700/60 space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold uppercase text-cyan-300">Model 3D Impor</div>
            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[9.5px] font-mono font-bold text-cyan-200 uppercase">
              {selected.modelFormat || (/\.obj$/i.test(selected.glbSource || '') ? 'OBJ' : 'GLB')}
            </span>
          </div>
          <div className="text-slate-300 truncate" title={selected.glbSource || ''}>
            Sumber: {selected.glbSource || 'File Lokal'}
          </div>
          <div className="text-[10px] text-emerald-300/90">
            {selected.customGlbId
              ? '✓ Tersimpan permanen di IndexedDB (aman saat refresh)'
              : '• Mode URL langsung'}
          </div>

          <div className="pt-1 border-t border-cyan-800/50 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-300 font-semibold">Warna Override</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selected.customColor || '#cbd5e1'}
                  onChange={(e) => updateElement(selected.id, { customColor: e.target.value })}
                  className="w-7 h-5 rounded cursor-pointer border border-slate-600 bg-transparent"
                  title="Ubah warna permukaan model 3D"
                />
                {selected.customColor && (
                  <button
                    type="button"
                    onClick={() => updateElement(selected.id, { customColor: null })}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9.5px] text-slate-200"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="text-[10px] text-slate-400 leading-snug">
              Drag titik kuning/cyan/merah/ungu di viewport 3D untuk <strong>resize, putar, tinggi &amp; geser</strong>.
            </div>
          </div>

          <GlbSmartPlacementCard element={selected} updateElement={updateElement} />
          <WalkInteractionCard element={selected} updateElement={updateElement} />
          <GlbAnimControlCard element={selected} updateElement={updateElement} />

          <button
            onClick={() => setShowSampleAssetsModal(true)}
            className="w-full mt-1 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white"
          >
            Buka Library Property
          </button>
        </div>
      )}

      {/* Label & Aksi Walk (Tidur / Duduk) untuk semua objek 3D bawaan non-struktural */}
      {selected.type !== 'glbmodel' &&
        !['wall', 'glassWall', 'curvedWall', 'floor', 'ceiling', 'roof', 'sengRoof', 'door', 'window', 'column', 'beam', 'foundation', 'stair', 'room', 'dimension', 'label'].includes(selected.type) && (
          <WalkInteractionCard element={selected} updateElement={updateElement} />
        )}

      {/* Kontrol animasi GLB otomatis muncul jika elemen non-glbmodel memakai file .glb beranimasi (mis. pintu/furniture/sanitair) */}
      {selected.type !== 'glbmodel' && (selected.customGlbId || selected.customGlbUrl) && (
        <GlbAnimControlCard element={selected} updateElement={updateElement} />
      )}

      {/* v17.0: Multi-Story Parametric Stair Engine Controls (Lantai 1 -> Lantai 2..LN) */}
      {selected.type === 'stair' && (() => {
        const sortedLvls = getSortedLevels(levels);
        const sm = computeStairMetrics(selected, levels);
        const highestLvl = sortedLvls[sortedLvls.length - 1];
        return (
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-700/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-amber-300">
                Multi-Story Stair Engine
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-mono font-bold text-amber-200">
                {sm.storyPlans.length} Lantai
              </span>
            </div>

            {/* Pilih Lantai Awal -> Lantai Tujuan (Bisa sampai lantai berapapun!) */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Dari Lantai</span>
                <select
                  value={sm.span.baseLevel.id}
                  onChange={(e) => updateStairParams(selected.id, { baseLevelId: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                >
                  {sortedLvls.slice(0, Math.max(1, sortedLvls.length - 1)).map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.id} (+{lvl.elevation}m)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Sampai Lantai</span>
                <select
                  value={sm.span.topLevel.id}
                  onChange={(e) => updateStairParams(selected.id, { topLevelId: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                >
                  {sortedLvls
                    .filter((lvl) => (lvl.elevation ?? 0) > (sm.span.baseLevel.elevation ?? 0))
                    .map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.id} (+{lvl.elevation}m)
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* 1-Klik Sambung L1 -> Lantai Tertinggi & Tambah Lantai Baru */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => extendStairToTopLevel(selected.id)}
                className="py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-[10px] font-bold text-white shadow"
                title={`Perpanjang tangga menerus dari ${sortedLvls[0]?.id} sampai ${highestLvl?.id}`}
              >
                Full {sortedLvls[0]?.id}→{highestLvl?.id}
              </button>
              <button
                onClick={() => addLevel('', '', true)}
                className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-bold text-white shadow"
                title="Tambah 1 lantai baru di atas & otomatis sambungkan tangga sampai lantai tersebut"
              >
                + Lantai {levels.length + 1}
              </button>
            </div>

            {/* 6 Variasi Desain Tangga Arsitektural */}
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 block">Variasi Desain Tangga (6 Tipe)</span>
              <select
                value={sm.style}
                onChange={(e) => updateStairParams(selected.id, { stairStyle: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
              >
                {STAIR_STYLES_META.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-amber-200/80 leading-snug">
                {STAIR_STYLES_META.find((s) => s.id === sm.style)?.description}
              </p>
            </div>

            {/* Lebar, Antrede, Optrede */}
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Lebar (m)</span>
                <input
                  type="number"
                  min="0.75"
                  max="3.0"
                  step="0.05"
                  value={selected.stairWidth ?? 1.05}
                  onChange={(e) => updateStairParams(selected.id, { stairWidth: parseFloat(e.target.value) || 1.05 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Antrede (m)</span>
                <input
                  type="number"
                  min="0.22"
                  max="0.40"
                  step="0.01"
                  value={selected.treadDepth ?? 0.28}
                  onChange={(e) => updateStairParams(selected.id, { treadDepth: parseFloat(e.target.value) || 0.28 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Optrede (m)</span>
                <input
                  type="number"
                  min="0.14"
                  max="0.22"
                  step="0.01"
                  value={selected.maxRiserHeight ?? 0.18}
                  onChange={(e) => updateStairParams(selected.id, { maxRiserHeight: parseFloat(e.target.value) || 0.18 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
            </div>

            {/* Opsi Railing, Strip Lampu LED & Balik Arah */}
            <div className="grid grid-cols-3 gap-1 text-[10px] pt-0.5">
              <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasRailing !== false}
                  onChange={(e) => updateStairParams(selected.id, { hasRailing: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>Railing</span>
              </label>
              <label className="flex items-center gap-1 text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasLed !== undefined ? Boolean(selected.hasLed) : sm.style === 'curved_modern'}
                  onChange={(e) => updateStairParams(selected.id, { hasLed: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>Strip LED</span>
              </label>
              <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selected.flipDirection)}
                  onChange={(e) => updateStairParams(selected.id, { flipDirection: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>Balik</span>
              </label>
            </div>

            {/* Kalkulasi Kenyamanan Arsitektur SNI */}
            <div className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1 text-[10px] font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Kenaikan:</span>
                <span className="text-white font-bold">{sm.span.totalHeight.toFixed(2)} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Anak Tangga:</span>
                <span className="text-amber-300 font-bold">{sm.totalSteps} trap</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Optrede Aktual:</span>
                <span className="text-cyan-300">{(sm.avgRiserH * 100).toFixed(1)} cm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Rumus SNI (2O+A):</span>
                <span className={sm.isComfortable ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {sm.comfortCm} cm {sm.isComfortable ? '✓ Nyaman' : '⚠ Cek'}
                </span>
              </div>
            </div>

            {/* v27.0: LUBANG TANGGA OTOMATIS (VOID PLAFON & LANTAI ATAS) + RAILING PENGAMAN */}
            {(() => {
              const vSpec = computeStairwellVoidSpec(selected, levels);
              return (
                <div className="p-2.5 rounded-xl bg-cyan-950/45 border border-cyan-500/55 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase text-cyan-300">
                      Lubang Plafon &amp; Lantai Atas (Void)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-mono font-bold text-cyan-200">
                      {vSpec.width}×{vSpec.length}m ({vSpec.areaM2}m²)
                    </span>
                  </div>

                  <label className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer">
                    <span className="font-semibold">Auto-Lubangi Plafon &amp; Lantai Atas</span>
                    <input
                      type="checkbox"
                      checked={vSpec.enabled}
                      onChange={(e) => updateStairParams(selected.id, { autoVoidCutout: e.target.checked })}
                      className="accent-cyan-400"
                    />
                  </label>

                  {vSpec.enabled && (
                    <div className="space-y-2 pt-1 border-t border-cyan-800/50">
                      {/* Slider Margin Kelonggaran Otomatis */}
                      <div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-300">Margin Kelonggaran Lubang</span>
                          <span className="font-mono text-cyan-300 font-bold">+{Math.round(vSpec.margin * 100)} cm</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="0.8"
                          step="0.02"
                          value={vSpec.margin}
                          onChange={(e) =>
                            updateStairParams(selected.id, {
                              voidMargin: parseFloat(e.target.value),
                              voidWidth: null,
                              voidLength: null,
                            })
                          }
                          className="w-full accent-cyan-400"
                        />
                      </div>

                      {/* Input Manual Ukuran Lubang & Geser Offset */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <span className="text-[9px] text-slate-400 block">Lebar Lubang (m)</span>
                          <input
                            type="number"
                            min="0.9"
                            max="12"
                            step="0.05"
                            value={vSpec.width}
                            onChange={(e) => updateStairParams(selected.id, { voidWidth: Math.max(0.9, parseFloat(e.target.value) || vSpec.autoWidth) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 block">Panjang Lubang (m)</span>
                          <input
                            type="number"
                            min="0.9"
                            max="14"
                            step="0.05"
                            value={vSpec.length}
                            onChange={(e) => updateStairParams(selected.id, { voidLength: Math.max(0.9, parseFloat(e.target.value) || vSpec.autoLength) })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 block">Geser Lubang X (m)</span>
                          <input
                            type="number"
                            min="-3"
                            max="3"
                            step="0.05"
                            value={vSpec.offsetX}
                            onChange={(e) => updateStairParams(selected.id, { voidOffsetX: parseFloat(e.target.value) || 0 })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 block">Geser Lubang Z (m)</span>
                          <input
                            type="number"
                            min="-3"
                            max="3"
                            step="0.05"
                            value={vSpec.offsetZ}
                            onChange={(e) => updateStairParams(selected.id, { voidOffsetZ: parseFloat(e.target.value) || 0 })}
                            className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                          />
                        </div>
                      </div>

                      {(selected.voidWidth || selected.voidLength || selected.voidOffsetX || selected.voidOffsetZ) && (
                        <button
                          onClick={() =>
                            updateStairParams(selected.id, {
                              voidWidth: null,
                              voidLength: null,
                              voidOffsetX: 0,
                              voidOffsetZ: 0,
                              voidMargin: 0.08,
                            })
                          }
                          className="w-full py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-cyan-300"
                        >
                          Reset Ukuran Lubang Pas Otomatis
                        </button>
                      )}

                      {/* Railing Pengaman Lubang Lantai Atas */}
                      <div className="pt-1.5 border-t border-cyan-800/50 space-y-1.5">
                        <label className="flex items-center justify-between text-[11px] text-emerald-200 cursor-pointer">
                          <span className="font-bold">Railing Pengaman Keliling Lubang</span>
                          <input
                            type="checkbox"
                            checked={vSpec.hasRailing}
                            onChange={(e) => updateStairParams(selected.id, { hasVoidRailing: e.target.checked })}
                            className="accent-emerald-400"
                          />
                        </label>

                        {vSpec.hasRailing && (
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-2 gap-1.5">
                              <div>
                                <span className="text-[9px] text-slate-400 block mb-0.5">Model Railing</span>
                                <select
                                  value={vSpec.railingStyle}
                                  onChange={(e) => updateStairParams(selected.id, { voidRailingStyle: e.target.value })}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-white"
                                >
                                  {VOID_RAILING_STYLES.map((rs) => (
                                    <option key={rs.id} value={rs.id}>
                                      {rs.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <span className="text-[9px] text-slate-400 block mb-0.5">Akses Keluar (Terbuka)</span>
                                <select
                                  value={selected.voidExitSide || 'auto'}
                                  onChange={(e) => updateStairParams(selected.id, { voidExitSide: e.target.value })}
                                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-white"
                                >
                                  <option value="auto">Otomatis ({vSpec.storyOpenings[0]?.exitSide || 'front'})</option>
                                  <option value="front">Depan (+Z)</option>
                                  <option value="back">Belakang (-Z)</option>
                                  <option value="left">Kiri (-X)</option>
                                  <option value="right">Kanan (+X)</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between text-[10px]">
                                <span className="text-slate-300">Tinggi Railing Pengaman</span>
                                <span className="font-mono text-emerald-300">{vSpec.railingHeight.toFixed(2)} m</span>
                              </div>
                              <input
                                type="range"
                                min="0.85"
                                max="1.3"
                                step="0.05"
                                value={vSpec.railingHeight}
                                onChange={(e) => updateStairParams(selected.id, { voidRailingHeight: parseFloat(e.target.value) })}
                                className="w-full accent-emerald-400"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <p className="text-[9px] text-cyan-200/80 leading-snug">
                        Saat tangga digeser atau diputar di 3D/2D, lubang plafon, pelat lantai atas, &amp; railing pengaman otomatis ikut bergeser real-time!
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* v22.0: Studio Kolam Renang (Galian Tanah Otomatis + Air + Mozaik + LED + Tangga) */}
      {selected.type === 'pool' && (() => {
        const pm = computePoolMetrics(selected);
        const curStyle = selected.poolStyle || 'mozaik_biru';
        return (
          <div className="p-3 rounded-xl bg-cyan-950/45 border border-cyan-500/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-cyan-300">
                Studio Kolam Renang 3D
              </span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-mono font-bold text-cyan-200">
                {pm.areaM2} m²
              </span>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Material Mozaik / Batu Kolam</span>
              <select
                value={curStyle}
                onChange={(e) => updateElement(selected.id, { poolStyle: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
              >
                {POOL_STYLES_META.map((ps) => (
                  <option key={ps.id} value={ps.id}>
                    {ps.name}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-cyan-200/80 leading-snug mt-1">{pm.styleMeta.description}</p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Panjang (m)</span>
                <input
                  type="number"
                  min="1.5"
                  max="25"
                  step="0.25"
                  value={selected.dimensions[0]}
                  onChange={(e) => {
                    const v = Math.max(1.5, parseFloat(e.target.value) || 6);
                    updateElement(selected.id, { dimensions: [v, selected.dimensions[1], selected.dimensions[2]] });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Lebar (m)</span>
                <input
                  type="number"
                  min="1.2"
                  max="20"
                  step="0.25"
                  value={selected.dimensions[2]}
                  onChange={(e) => {
                    const v = Math.max(1.2, parseFloat(e.target.value) || 3.5);
                    updateElement(selected.id, { dimensions: [selected.dimensions[0], selected.dimensions[1], v] });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Dalam (m)</span>
                <input
                  type="number"
                  min="0.6"
                  max="3.0"
                  step="0.1"
                  value={selected.dimensions[1]}
                  onChange={(e) => {
                    const dVal = Math.max(0.6, Math.min(3.0, parseFloat(e.target.value) || 1.5));
                    updateElement(selected.id, {
                      dimensions: [selected.dimensions[0], dVal, selected.dimensions[2]],
                      position: [selected.position[0], Number((-dVal / 2).toFixed(3)), selected.position[2]],
                    });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-300">Lebar Dek / Bibir Kolam</span>
                <span className="font-mono text-cyan-300">{(selected.copingWidth || 0.45).toFixed(2)} m</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.2"
                step="0.05"
                value={selected.copingWidth || 0.45}
                onChange={(e) => updateElement(selected.id, { copingWidth: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasSteps !== false}
                  onChange={(e) => updateElement(selected.id, { hasSteps: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Tangga Masuk Roman</span>
              </label>
              <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasLadder !== false}
                  onChange={(e) => updateElement(selected.id, { hasLadder: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Tangga Stainless</span>
              </label>
              <label className="flex items-center gap-1.5 text-cyan-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasLed !== false}
                  onChange={(e) => updateElement(selected.id, { hasLed: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Lampu LED Air</span>
              </label>
              <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.animateWater !== false}
                  onChange={(e) => updateElement(selected.id, { animateWater: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Animasi Air</span>
              </label>
            </div>

            {selected.hasLed !== false && (
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-slate-400">Warna LED Air:</span>
                <div className="flex items-center gap-1">
                  {POOL_LED_COLORS.map((lc) => (
                    <button
                      key={lc.id}
                      onClick={() => updateElement(selected.id, { ledColor: lc.id })}
                      className={`w-5 h-5 rounded-full border transition ${
                        (selected.ledColor || 'aqua') === lc.id ? 'border-white ring-2 ring-cyan-400 scale-110' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: lc.hex }}
                      title={lc.name}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1 text-[10px] font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Volume Air:</span>
                <span className="text-cyan-300 font-bold">{pm.waterVolumeM3} m³ ({pm.waterLiters.toLocaleString('id-ID')} L)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Luas Dek Keliling:</span>
                <span className="text-slate-200">{pm.deckAreaM2} m²</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Elevasi & Kemiringan Tanah / Pelat + Part Label Lantai (Tersedia di SEMUA versi: Free, Pro, Enterprise) */}
      {selected.type === 'floor' && (() => {
        const levelObj = levels.find((l) => l.id === selected.levelId);
        const baseLevelElev = Number(levelObj?.elevation) || 0;
        const slabW = Math.max(0.1, Number(selected.dimensions?.[0]) || 1);
        const slabH = Math.max(0.05, Number(selected.dimensions?.[1]) || 0.2);
        const slabD = Math.max(0.1, Number(selected.dimensions?.[2]) || 1);
        const currentYaw = Number(selected.rotation?.[1]) || 0;
        const floorLabels = Array.isArray(selected.floorLabels) ? selected.floorLabels : [];
        const activeLabel =
          activeFloorLabelId !== '__full__'
            ? floorLabels.find((l) => l.id === activeFloorLabelId) || null
            : null;
        const isEditingLabel = Boolean(activeLabel);
        const refWallTopY = computeLevelReferenceWallTopY(elements, selected.levelId, baseLevelElev);

        const targetW = isEditingLabel ? Math.max(0.4, Number(activeLabel.widthM) || 2) : slabW;
        const targetD = isEditingLabel ? Math.max(0.4, Number(activeLabel.depthM) || 2) : slabD;
        const curElevOffset = isEditingLabel
          ? Number(activeLabel.elevationOffset) || 0
          : selected.elevationOffset !== undefined && Number.isFinite(Number(selected.elevationOffset))
            ? Number(selected.elevationOffset)
            : Number((selected.position[1] + slabH / 2 - baseLevelElev).toFixed(3));
        const curSlopeX = isEditingLabel
          ? Number(activeLabel.slopeXDeg) || 0
          : selected.slopeXDeg !== undefined && Number.isFinite(Number(selected.slopeXDeg))
            ? Number(selected.slopeXDeg)
            : Number((((Number(selected.rotation?.[2]) || 0) * 180) / Math.PI).toFixed(1));
        const curSlopeZ = isEditingLabel
          ? Number(activeLabel.slopeZDeg) || 0
          : selected.slopeZDeg !== undefined && Number.isFinite(Number(selected.slopeZDeg))
            ? Number(selected.slopeZDeg)
            : Number(((-(Number(selected.rotation?.[0]) || 0) * 180) / Math.PI).toFixed(1));
        const autoSyncWallsFlag = isEditingLabel
          ? activeLabel.autoSyncWalls !== false
          : selected.autoSyncWalls !== false;
        const previewWallH = computeLabelWallHeight(
          isEditingLabel
            ? activeLabel
            : { elevationOffset: curElevOffset, wallHeightOverride: null },
          baseLevelElev,
          refWallTopY
        );

        const topElevY = baseLevelElev + curElevOffset;
        const deltaYX = Math.tan((curSlopeX * Math.PI) / 180) * targetW;
        const deltaYZ = Math.tan((curSlopeZ * Math.PI) / 180) * targetD;

        const commitFloorWithWallSync = (floorPatch, desc, syncOptions = {}) => {
          const storeState = useBimStore.getState();
          const curEls = storeState.elements;
          const updatedFloor = { ...selected, ...floorPatch };
          const baseList = curEls.map((el) => (el.id === selected.id ? updatedFloor : el));
          const syncRes = syncWallsToFloorLabels(baseList, updatedFloor, baseLevelElev, {
            syncFullSlab: updatedFloor.autoSyncWalls !== false,
            ...syncOptions,
          });
          storeState._commitElements(syncRes.elements, desc);
        };

        const patchActiveLabel = (patch, desc = 'Edit Label Lantai') => {
          if (!activeLabel) return;
          const nextLabels = floorLabels.map((l) => (l.id === activeLabel.id ? { ...l, ...patch } : l));
          commitFloorWithWallSync({ floorLabels: nextLabels }, desc);
        };

        const handleAddFloorLabel = () => {
          const nextLbl = createFloorLabel(selected, floorLabels.length, {
            name: `Label ${floorLabels.length + 1}`,
          });
          const nextLabels = [...floorLabels, nextLbl];
          setActiveFloorLabelId(nextLbl.id);
          commitFloorWithWallSync(
            { floorLabels: nextLabels, activeFloorLabelId: nextLbl.id },
            `Tambah ${nextLbl.name} pada ${selected.name}`
          );
        };

        const handleDeleteFloorLabel = () => {
          if (!activeLabel) return;
          const nextLabels = floorLabels.filter((l) => l.id !== activeLabel.id);
          setActiveFloorLabelId('__full__');
          commitFloorWithWallSync(
            { floorLabels: nextLabels, activeFloorLabelId: '__full__' },
            `Hapus ${activeLabel.name} dari ${selected.name}`
          );
        };

        const applyElevOffset = (val) => {
          const clamped = Number(Math.max(-5, Math.min(10, Number(val) || 0)).toFixed(3));
          if (isEditingLabel) {
            patchActiveLabel({ elevationOffset: clamped }, `Elevasi ${activeLabel.name} (${clamped >= 0 ? '+' : ''}${clamped}m)`);
          } else {
            commitFloorWithWallSync(
              {
                elevationOffset: clamped,
                position: [
                  selected.position[0],
                  Number((baseLevelElev - slabH / 2 + clamped).toFixed(3)),
                  selected.position[2],
                ],
              },
              `Elevasi ${selected.name} (${clamped >= 0 ? '+' : ''}${clamped}m)`
            );
          }
        };

        const applySlope = (nextXDeg, nextZDeg) => {
          const sx = Number(Math.max(-30, Math.min(30, Number(nextXDeg) || 0)).toFixed(2));
          const sz = Number(Math.max(-30, Math.min(30, Number(nextZDeg) || 0)).toFixed(2));
          if (isEditingLabel) {
            patchActiveLabel({ slopeXDeg: sx, slopeZDeg: sz }, `Kemiringan ${activeLabel.name}`);
          } else {
            updateElement(selected.id, {
              slopeXDeg: sx,
              slopeZDeg: sz,
              rotation: [
                Number(((-sz * Math.PI) / 180).toFixed(4)),
                currentYaw,
                Number(((sx * Math.PI) / 180).toFixed(4)),
              ],
            });
          }
        };

        return (
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/50 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-amber-300">
                Elevasi &amp; Kemiringan Tanah / Pelat
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] font-mono font-bold text-amber-200 whitespace-nowrap">
                Top {topElevY >= 0 ? '+' : ''}{topElevY.toFixed(2)}m
              </span>
            </div>

            {/* Dropdown Label Lantai (1 Pelat -> Banyak Part Label) */}
            <div className="p-2 rounded-lg bg-slate-950/75 border border-emerald-500/40 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold text-emerald-300 uppercase">
                  Label Lantai ({floorLabels.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleAddFloorLabel}
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[9.5px] font-bold text-white transition"
                  >
                    + Tambah Label
                  </button>
                  {isEditingLabel && (
                    <button
                      type="button"
                      onClick={handleDeleteFloorLabel}
                      className="px-1.5 py-0.5 rounded bg-rose-900/70 hover:bg-rose-800 border border-rose-500/50 text-[9.5px] font-bold text-rose-200 transition"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <select
                value={activeLabel ? activeLabel.id : '__full__'}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setActiveFloorLabelId(nextId);
                  updateElement(selected.id, { activeFloorLabelId: nextId });
                }}
                className="w-full px-2 py-1 rounded bg-slate-900 border border-emerald-500/40 text-[11px] font-semibold text-emerald-100 focus:outline-none focus:border-emerald-400"
              >
                <option value="__full__">Pelat Penuh (Default — {slabW.toFixed(1)}×{slabD.toFixed(1)}m)</option>
                {floorLabels.map((lbl) => (
                  <option key={lbl.id} value={lbl.id}>
                    {lbl.name} ({Number(lbl.widthM).toFixed(1)}×{Number(lbl.depthM).toFixed(1)}m • {(Number(lbl.elevationOffset) || 0) >= 0 ? '+' : ''}{(Number(lbl.elevationOffset) || 0).toFixed(2)}m)
                  </option>
                ))}
              </select>

              {isEditingLabel && (
                <div className="space-y-1.5 pt-1 border-t border-emerald-500/20">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[9.5px] text-slate-400 shrink-0">Nama</label>
                    <input
                      type="text"
                      value={activeLabel.name}
                      onChange={(e) => patchActiveLabel({ name: e.target.value }, 'Ubah Nama Label Lantai')}
                      className="flex-1 min-w-0 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[9px] text-slate-400 block">
                      Offset X (m)
                      <input
                        type="number"
                        step="0.1"
                        value={activeLabel.offsetX}
                        onChange={(e) => patchActiveLabel({ offsetX: Number(e.target.value) || 0 }, 'Geser X Label Lantai')}
                        className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                      />
                    </label>
                    <label className="text-[9px] text-slate-400 block">
                      Offset Z (m)
                      <input
                        type="number"
                        step="0.1"
                        value={activeLabel.offsetZ}
                        onChange={(e) => patchActiveLabel({ offsetZ: Number(e.target.value) || 0 }, 'Geser Z Label Lantai')}
                        className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                      />
                    </label>
                    <label className="text-[9px] text-slate-400 block">
                      Lebar W (m)
                      <input
                        type="number"
                        min="0.4"
                        step="0.1"
                        value={activeLabel.widthM}
                        onChange={(e) => patchActiveLabel({ widthM: Math.max(0.4, Number(e.target.value) || 1) }, 'Ubah Lebar Label Lantai')}
                        className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                      />
                    </label>
                    <label className="text-[9px] text-slate-400 block">
                      Panjang D (m)
                      <input
                        type="number"
                        min="0.4"
                        step="0.1"
                        value={activeLabel.depthM}
                        onChange={(e) => patchActiveLabel({ depthM: Math.max(0.4, Number(e.target.value) || 1) }, 'Ubah Panjang Label Lantai')}
                        className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <label className="text-[9px] text-slate-300 flex-1">
                      Override Tinggi Tembok (m, opsional)
                      <input
                        type="number"
                        min="0.5"
                        max="12"
                        step="0.1"
                        placeholder={`Auto (${previewWallH.toFixed(2)}m)`}
                        value={activeLabel.wallHeightOverride ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          patchActiveLabel(
                            { wallHeightOverride: raw === '' ? null : Math.max(0.5, Math.min(12, Number(raw) || 0.5)) },
                            'Override Tinggi Tembok Label'
                          );
                        }}
                        className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-cyan-200 placeholder:text-slate-500"
                      />
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                <label className="flex items-center gap-1.5 text-[9.5px] text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoSyncWallsFlag}
                    onChange={(e) => {
                      const nextVal = e.target.checked;
                      if (isEditingLabel) {
                        patchActiveLabel({ autoSyncWalls: nextVal }, 'Toggle Kunci Puncak Tembok');
                      } else {
                        commitFloorWithWallSync({ autoSyncWalls: nextVal }, 'Toggle Kunci Puncak Tembok');
                      }
                    }}
                    className="accent-emerald-400"
                  />
                  <span>Tembok Ikut Otomatis (Kunci Puncak)</span>
                </label>
                <span className="text-[9px] font-mono font-bold text-cyan-300 whitespace-nowrap">
                  T.Tembok {previewWallH.toFixed(2)}m
                </span>
              </div>
              <p className="text-[9px] text-slate-400 leading-snug">
                Lantai turun → tembok memanjang ke bawah (tanpa celah). Lantai naik → puncak tembok tetap terkunci rata di {refWallTopY.toFixed(2)}m.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-300">
                  Beda Level {isEditingLabel ? `(${activeLabel.name})` : '(Pelat Penuh)'}
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.05"
                    min="-5"
                    max="10"
                    value={curElevOffset}
                    onChange={(e) => applyElevOffset(e.target.value)}
                    className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-right font-mono text-[10px] text-amber-200"
                  />
                  <span className="text-slate-400 font-mono">m</span>
                </div>
              </div>
              <input
                type="range"
                min="-2"
                max="4"
                step="0.05"
                value={Math.max(-2, Math.min(4, curElevOffset))}
                onChange={(e) => applyElevOffset(e.target.value)}
                className="w-full accent-amber-400"
              />
              <div className="grid grid-cols-6 gap-1">
                {[-0.3, -0.15, 0, 0.15, 0.3, 0.5].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyElevOffset(preset)}
                    className={`py-0.5 rounded border text-[9px] font-mono transition ${
                      Math.abs(curElevOffset - preset) < 0.01
                        ? 'bg-amber-600 border-amber-300 text-white font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-500/60'
                    }`}
                  >
                    {preset > 0 ? `+${preset}` : preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-amber-800/40">
              <div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-300">Kemiringan X (Kiri ↔ Kanan)</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[9px] font-mono text-cyan-300">
                      ΔY {deltaYX >= 0 ? '+' : ''}{deltaYX.toFixed(2)}m
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="-30"
                      max="30"
                      value={curSlopeX}
                      onChange={(e) => applySlope(e.target.value, curSlopeZ)}
                      className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-right font-mono text-[10px] text-cyan-200"
                    />
                    <span className="text-slate-400">°</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="-25"
                  max="25"
                  step="0.5"
                  value={Math.max(-25, Math.min(25, curSlopeX))}
                  onChange={(e) => applySlope(e.target.value, curSlopeZ)}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-300">Kemiringan Z (Belakang ↔ Depan)</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[9px] font-mono text-emerald-300">
                      ΔY {deltaYZ >= 0 ? '+' : ''}{deltaYZ.toFixed(2)}m
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="-30"
                      max="30"
                      value={curSlopeZ}
                      onChange={(e) => applySlope(curSlopeX, e.target.value)}
                      className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-right font-mono text-[10px] text-emerald-200"
                    />
                    <span className="text-slate-400">°</span>
                  </div>
                </div>
                <input
                  type="range"
                  min="-25"
                  max="25"
                  step="0.5"
                  value={Math.max(-25, Math.min(25, curSlopeZ))}
                  onChange={(e) => applySlope(curSlopeX, e.target.value)}
                  className="w-full accent-emerald-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => applySlope(0, 0)}
                  className="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] font-semibold text-slate-200"
                >
                  Datar (0°)
                </button>
                <button
                  type="button"
                  onClick={() => applySlope(0, -8)}
                  className="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] font-semibold text-emerald-200"
                >
                  Ramp Depan (-8°)
                </button>
                <button
                  type="button"
                  onClick={() => applySlope(0, 8)}
                  className="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] font-semibold text-emerald-200"
                >
                  Ramp Naik (+8°)
                </button>
                <button
                  type="button"
                  onClick={() => applySlope(-5, 0)}
                  className="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] font-semibold text-cyan-200"
                >
                  Miring Kiri (-5°)
                </button>
                <button
                  type="button"
                  onClick={() => applySlope(5, 0)}
                  className="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] font-semibold text-cyan-200"
                >
                  Miring Kanan (+5°)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingLabel) {
                      patchActiveLabel(
                        { elevationOffset: 0, slopeXDeg: 0, slopeZDeg: 0, wallHeightOverride: null },
                        `Reset Rata ${activeLabel.name}`
                      );
                    } else {
                      commitFloorWithWallSync(
                        {
                          elevationOffset: 0,
                          slopeXDeg: 0,
                          slopeZDeg: 0,
                          position: [
                            selected.position[0],
                            Number((baseLevelElev - slabH / 2).toFixed(3)),
                            selected.position[2],
                          ],
                          rotation: [0, currentYaw, 0],
                        },
                        `Reset Rata ${selected.name}`
                      );
                    }
                  }}
                  className="py-1 rounded bg-amber-900/50 hover:bg-amber-800/60 border border-amber-500/40 text-[9px] font-bold text-amber-200"
                >
                  Reset Rata
                </button>
              </div>
              <p className="text-[9.5px] text-slate-400 leading-snug">
                Tips: Gunakan <strong className="text-emerald-300">+ Tambah Label</strong> untuk membagi 1 pelat lantai menjadi beberapa kotak elevasi/kemiringan terpisah (teras, kamar mandi turun, ramp carport) tanpa perlu menggambar pelat baru.
              </p>
            </div>
          </div>
        );
      })()}

      {/* Custom Grid Lantai & Elevasi Per Sisi (Meter) */}
      {selected.type === 'floor' && (() => {
        const fw = Math.max(1, Number(selected.dimensions?.[0]) || 6);
        const fd = Math.max(1, Number(selected.dimensions?.[2]) || 6);
        const stepX = Number(selected.gridStepX) || 1.0;
        const stepZ = Number(selected.gridStepZ) || 1.0;
        const zones = Array.isArray(selected.elevationZones) ? selected.elevationZones : [];

        const upsertSideZone = (side, widthM, deltaY) => {
          const maxSpan = side === 'north' || side === 'south' ? fd : fw;
          const cleanW = Math.max(0.2, Math.min(maxSpan, Number(widthM) || 1.5));
          const cleanD = Math.max(-1.5, Math.min(2.5, Number(deltaY) || 0));
          const sideLabel =
            side === 'north' ? 'Belakang (-Z)' : side === 'south' ? 'Depan (+Z)' : side === 'west' ? 'Kiri (-X)' : 'Kanan (+X)';
          const existingIdx = zones.findIndex((z) => z.side === side);
          const next = [...zones];
          const item = {
            id: existingIdx >= 0 ? zones[existingIdx].id : `ez_${side}_${Date.now().toString(36)}`,
            side,
            widthM: Number(cleanW.toFixed(2)),
            deltaY: Number(cleanD.toFixed(2)),
            label: sideLabel,
          };
          if (existingIdx >= 0) next[existingIdx] = item;
          else next.push(item);
          updateElement(selected.id, { elevationZones: next, showCustomGrid: true });
        };

        const removeZone = (id) => {
          updateElement(selected.id, { elevationZones: zones.filter((z) => z.id !== id) });
        };

        return (
          <div className="p-2.5 rounded-lg bg-sky-950/30 border border-sky-500/45 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-sky-200">Grid Lantai &amp; Elevasi Sisi (Meter)</div>
              <label className="flex items-center gap-1 text-[9.5px] text-sky-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(selected.showCustomGrid)}
                  onChange={(e) => updateElement(selected.id, { showCustomGrid: e.target.checked })}
                  className="accent-sky-400"
                />
                <span>Tampil</span>
              </label>
            </div>

            {/* Per-axis Grid Spacing */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9.5px] text-slate-300 block mb-0.5">Jarak Grid X (m)</label>
                <input
                  type="number"
                  min={0.25}
                  max={20}
                  step={0.25}
                  value={stepX}
                  onChange={(e) =>
                    updateElement(selected.id, {
                      gridStepX: Math.max(0.25, Math.min(20, Number(e.target.value) || 1)),
                      showCustomGrid: true,
                    })
                  }
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[9.5px] text-slate-300 block mb-0.5">Jarak Grid Z (m)</label>
                <input
                  type="number"
                  min={0.25}
                  max={20}
                  step={0.25}
                  value={stepZ}
                  onChange={(e) =>
                    updateElement(selected.id, {
                      gridStepZ: Math.max(0.25, Math.min(20, Number(e.target.value) || 1)),
                      showCustomGrid: true,
                    })
                  }
                  className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-white"
                />
              </div>
            </div>

            {/* Quick preset side elevation buttons */}
            <div className="space-y-1">
              <div className="text-[9.5px] text-slate-400">Pilih Sisi untuk Elevasi (+0.15 m default):</div>
              <div className="grid grid-cols-2 gap-1">
                {[
                  { id: 'north', label: 'Belakang (-Z)' },
                  { id: 'south', label: 'Depan (+Z)' },
                  { id: 'west', label: 'Kiri (-X)' },
                  { id: 'east', label: 'Kanan (+X)' },
                ].map((s) => {
                  const active = zones.some((z) => z.side === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        active
                          ? removeZone(zones.find((z) => z.side === s.id).id)
                          : upsertSideZone(s.id, s.id === 'north' || s.id === 'south' ? Math.min(2.0, fd * 0.35) : Math.min(2.0, fw * 0.35), 0.15)
                      }
                      className={`py-1 px-2 rounded border text-[9.5px] font-semibold transition ${
                        active
                          ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Elevation Zones Editor */}
            {zones.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-sky-500/25">
                {zones.map((z) => {
                  const maxSpan = z.side === 'north' || z.side === 'south' ? fd : fw;
                  return (
                    <div key={z.id} className="p-2 rounded bg-slate-950/85 border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-emerald-300">{z.label || z.side}</span>
                        <button
                          type="button"
                          onClick={() => removeZone(z.id)}
                          className="text-rose-300 hover:text-rose-200 font-bold"
                        >
                          Hapus
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="text-[9px] text-slate-400 block">
                          Lebar Sisi (m)
                          <input
                            type="number"
                            min={0.2}
                            max={maxSpan}
                            step={0.1}
                            value={z.widthM}
                            onChange={(e) => upsertSideZone(z.side, e.target.value, z.deltaY)}
                            className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                          />
                        </label>
                        <label className="text-[9px] text-slate-400 block">
                          Elevasi ± (m)
                          <input
                            type="number"
                            min={-1.5}
                            max={2.5}
                            step={0.05}
                            value={z.deltaY}
                            onChange={(e) => upsertSideZone(z.side, z.widthM, e.target.value)}
                            className="mt-0.5 w-full px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10.5px] font-mono text-white"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => updateElement(selected.id, { elevationZones: [] })}
                  className="w-full py-1 rounded bg-slate-900 hover:bg-rose-950/70 border border-slate-700 text-[9.5px] font-semibold text-rose-200"
                >
                  Reset Semua Zona Elevasi
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* v30.0: STUDIO KERAMIK, MARMER, GRANIT & RESIN LANTAI (14 JENIS + 7 BENTUK POLA) */}
      {selected.type === 'floor' && (() => {
        const curTileId = selected.floorTileType || '';
        const tileMeta = curTileId ? getFloorTileMeta(curTileId) : null;
        const curShape = selected.floorTileShape || tileMeta?.defaultShape || 'square_grid';
        const tileScale = Number(selected.floorTileScale || 1.0);
        const curGrout = selected.floorGroutColor || tileMeta?.groutColor || '#cbd5e1';
        const curRough = selected.floorRoughness !== undefined ? Number(selected.floorRoughness) : tileMeta?.roughness ?? 0.2;
        return (
          <div className="p-3 rounded-xl bg-teal-950/35 border border-teal-600/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-teal-300">
                Keramik, Marmer, Granit &amp; Resin
              </span>
              {tileMeta && (
                <span className="px-1.5 py-0.5 rounded bg-teal-500/20 border border-teal-400/50 text-[9px] font-bold text-teal-200">
                  {tileMeta.group}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
              {FLOOR_TILE_CATALOG.map((ft) => {
                const active = curTileId === ft.id;
                const thumb = getFloorTilePreviewDataUrl(ft.id, active ? curShape : ft.defaultShape);
                return (
                  <button
                    key={ft.id}
                    onClick={() =>
                      updateElement(selected.id, {
                        floorTileType: ft.id,
                        floorTileShape: selected.floorTileShape || ft.defaultShape,
                        floorGroutColor: ft.groutColor,
                        floorRoughness: ft.roughness,
                        customColor: null,
                      })
                    }
                    className={`rounded-lg border overflow-hidden text-left transition ${
                      active
                        ? 'border-teal-400 ring-1 ring-teal-400 bg-teal-950/70'
                        : 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                    }`}
                    title={`${ft.name} — Rp ${ft.pricePerM2.toLocaleString('id-ID')}/m²`}
                  >
                    <div className="h-10 w-full bg-slate-950 relative overflow-hidden">
                      {thumb && <img src={thumb} alt={ft.name} className="w-full h-full object-cover" />}
                      <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/75 text-[8px] font-bold text-teal-200">
                        {ft.group}
                      </span>
                    </div>
                    <div className="px-1.5 py-1 text-[9px] font-bold text-slate-100 truncate">
                      {ft.name}
                    </div>
                  </button>
                );
              })}
            </div>

            {tileMeta && (
              <div className="space-y-2 pt-1.5 border-t border-teal-800/60">
                <p className="text-[10px] text-teal-200/80 leading-snug">{tileMeta.description}</p>

                <div>
                  <span className="text-[10px] text-slate-300 block mb-1">Bentuk / Pola Keramik (7 Bentuk)</span>
                  <div className="grid grid-cols-2 gap-1">
                    {FLOOR_TILE_SHAPES.map((sh) => (
                      <button
                        key={sh.id}
                        onClick={() => updateElement(selected.id, { floorTileShape: sh.id })}
                        className={`px-2 py-1 rounded border text-[10px] font-bold text-left truncate transition ${
                          curShape === sh.id
                            ? 'bg-teal-600 border-teal-300 text-white shadow'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {sh.shortName}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Ukuran Pola</span>
                      <span className="font-mono text-cyan-300">{tileScale.toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.4"
                      max="3.2"
                      step="0.1"
                      value={tileScale}
                      onChange={(e) => updateElement(selected.id, { floorTileScale: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-300">Kilap (Gloss)</span>
                      <span className="font-mono text-amber-300">{Math.round((1 - curRough) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="0.85"
                      step="0.03"
                      value={curRough}
                      onChange={(e) => updateElement(selected.id, { floorRoughness: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-300">Warna Nat Keramik:</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={curGrout}
                      onChange={(e) => updateElement(selected.id, { floorGroutColor: e.target.value })}
                      className="w-7 h-5 rounded border border-slate-600 bg-transparent cursor-pointer"
                    />
                    <button
                      onClick={() => updateElement(selected.id, { floorTileType: null, floorTileShape: null })}
                      className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9px] text-slate-300"
                    >
                      Lepas Keramik
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* v20.0: Engine Plafon Penutup Sebelum Atap (4 Variasi 3D + Downlight + Cove LED) */}
      {selected.type === 'ceiling' && (() => {
        const cStyle = selected.ceilingStyle || 'drop_led';
        const cMeta = CEILING_STYLES_META.find((m) => m.id === cStyle) || CEILING_STYLES_META[1];
        const topElev = Number((selected.position[1] + selected.dimensions[1] / 2).toFixed(2));
        return (
          <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-700/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-cyan-300">
                Plafon Penutup Sebelum Atap
              </span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-mono font-bold text-cyan-200">
                +{topElev.toFixed(2)}m
              </span>
            </div>

            <select
              value={cStyle}
              onChange={(e) => updateElement(selected.id, { ceilingStyle: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              {CEILING_STYLES_META.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.name}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-cyan-200/80 leading-snug">{cMeta.description}</p>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => fitSelectedCeilingToWalls(selected.id)}
                className="py-1.5 px-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-[10px] font-bold text-white shadow"
                title="Sesuaikan ukuran plafon menutup semua dinding ruangan secara rapat"
              >
                Pas Ruangan / Dinding
              </button>
              <button
                onClick={() => snapCeilingBelowRoof(selected.id)}
                className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white shadow"
                title="Tempatkan ketinggian plafon tepat di bawah dasar atap"
              >
                Pas di Bawah Atap
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 text-[10px] pt-1">
              <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasDownlights !== false}
                  onChange={(e) => updateElement(selected.id, { hasDownlights: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>Downlight</span>
              </label>
              <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasCornice !== false}
                  onChange={(e) => updateElement(selected.id, { hasCornice: e.target.checked })}
                  className="accent-cyan-400"
                />
                <span>Cornice</span>
              </label>
              <label className="flex items-center gap-1 text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.hasCoveLed !== undefined ? Boolean(selected.hasCoveLed) : cStyle === 'drop_led'}
                  onChange={(e) => updateElement(selected.id, { hasCoveLed: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>Cove LED</span>
              </label>
            </div>
          </div>
        );
      })()}

      {/* Custom Roof Engine Controls */}
      {selected.type === 'roof' && (
        <div className="p-3 rounded bg-rose-950/35 border border-rose-800/60 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-rose-300">Properti Atap &amp; Bahan Penutup</span>
            <button
              onClick={() => autoAlignRoofToWalls(selected.id)}
              className="flex items-center gap-1 px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-[10px] font-bold text-white"
            >
              <Compass size={11} /> Auto-Align
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={snapSelectedRoofCornersToWalls}
              className="py-1 px-2 rounded bg-amber-600/85 hover:bg-amber-500 text-[10px] font-bold text-white"
            >
              Snap Sudut Tembok
            </button>
            <button
              onClick={() => autoAddCeilingBeforeRoof('L1')}
              className="py-1 px-2 rounded bg-cyan-600/90 hover:bg-cyan-500 text-[10px] font-bold text-white"
              title="Pasang elemen Plafon penutup tepat di bawah atap"
            >
              + Plafon Bawah Atap
            </button>
          </div>
          {selected.corners && (
            <button
              onClick={resetSelectedRoofToRect}
              className="w-full py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700"
            >
              Reset Sudut Kustom → Persegi
            </button>
          )}
          {selected.roofStyle === 'flat' ? (
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-600 text-[10px] text-slate-300">
              Dak beton ditampilkan sebagai beton abu-abu polos, tanpa penutup genteng atau seng. Pengaturan lama tidak dihapus dan dapat digunakan kembali bila tipe atap diubah.
            </div>
          ) : (
          <div className="p-2.5 rounded-lg bg-slate-950/80 border border-rose-700/60 space-y-2.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold uppercase text-amber-300">Penutup &amp; Finishing Atap</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 font-bold">
                {selected.roofCoveringType === 'seng' ? 'Seng Kaku 3D' : getSengRoofMeta(selected.tileStyle || 'genteng_morando').shortName}
              </span>
            </div>

            {/* 1. Switcher Utama: Genteng (Doff/Glazur) vs Atap Seng / Spandek 3D */}
            <div className="grid grid-cols-2 gap-1 text-[10px]">
              <button
                onClick={() => {
                  const tm = getSengRoofMeta(selected.tileStyle || 'genteng_morando');
                  updateElement(selected.id, {
                    roofCoveringType: 'tile',
                    tileStyle: tm.id,
                    roofFinishMode: tm.finishDefault || 'doff',
                    material: 'roofTile',
                    customColor: tm.defaultColor,
                  });
                }}
                className={`py-1.5 px-2 rounded font-bold border transition ${
                  selected.roofCoveringType !== 'seng'
                    ? 'bg-rose-600 border-rose-300 text-white shadow'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Genteng Susun (8 Jenis)
              </button>
              <button
                onClick={() => applySengToRoof(selected.id, selected.sengStyle || 'spandek_gelombang_5')}
                className={`py-1.5 px-2 rounded font-bold border transition ${
                  selected.roofCoveringType === 'seng'
                    ? 'bg-cyan-600 border-cyan-300 text-white shadow'
                    : 'bg-slate-900 border-slate-700 text-cyan-200 hover:bg-slate-800'
                }`}
              >
                Atap Seng (10 Jenis)
              </button>
            </div>

            {/* 2. Pemilih Jenis Spesifik (10 Seng vs 6 Genteng) */}
            {selected.roofCoveringType === 'seng' ? (
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Jenis Atap Seng / Spandek Kaku 3D</span>
                <select
                  value={selected.sengStyle || 'spandek_gelombang_5'}
                  onChange={(e) => applySengToRoof(selected.id, e.target.value)}
                  className="w-full bg-slate-900 border border-cyan-600/60 rounded px-2 py-1 text-xs text-white"
                >
                  {SENG_ROOF_CATALOG.map((sg) => (
                    <option key={sg.id} value={sg.id}>
                      [{sg.finishDefault === 'glossy' ? 'GLOSSY' : 'DOFF'}] {sg.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Jenis Genteng / Penutup Arsitektur</span>
                <select
                  value={selected.tileStyle || 'genteng_morando'}
                  onChange={(e) => {
                    const tm = getSengRoofMeta(e.target.value);
                    updateElement(selected.id, {
                      roofCoveringType: 'tile',
                      tileStyle: tm.id,
                      roofFinishMode: tm.finishDefault || 'doff',
                      customColor: tm.defaultColor,
                    });
                  }}
                  className="w-full bg-slate-900 border border-rose-600/60 rounded px-2 py-1 text-xs text-white"
                >
                  {GENTENG_ROOF_CATALOG.map((gt) => (
                    <option key={gt.id} value={gt.id}>
                      [{gt.finishDefault === 'glossy' ? 'GLOSSY' : 'DOFF'}] {gt.name}
                    </option>
                  ))}
                </select>

                {/* v35.2: Kontroler Pola Susunan Genteng Satu-Persatu 3D */}
                {(() => {
                  const tm = getSengRoofMeta(selected.tileStyle || 'genteng_morando');
                  return (
                    <div className="mt-2 p-2 rounded-lg bg-slate-900/80 border border-rose-800/40 space-y-1.5">
                      <div className="flex items-center justify-between text-[9.5px] font-mono text-amber-200">
                        <span>{tm.lenCm || 33}x{tm.widCm || 23}cm • Reng {tm.rengCm || 27}cm</span>
                        <span className="text-emerald-300 font-bold">{tm.pcsPerM2 || 18} pcs/m2</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                        {[
                          { id: 'auto', label: 'Auto' },
                          { id: 'grid', label: 'Lurus (Grid)' },
                          { id: 'staggered', label: 'Susun Bata' },
                        ].map((pm) => (
                          <button key={pm.id} onClick={() => updateElement(selected.id, { tilePattern: pm.id })} className={'py-1 rounded font-bold border transition ' + ((selected.tilePattern || 'auto') === pm.id ? 'bg-rose-600 border-rose-300 text-white' : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800')}>
                            {pm.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2 items-center text-[9.5px]">
                        <div>
                          <span className="text-slate-400 block">Celah ({selected.tileGapMm ?? 0} mm)</span>
                          <input type="range" min="0" max="25" step="1" value={selected.tileGapMm ?? 0} onChange={(e) => updateElement(selected.id, { tileGapMm: parseInt(e.target.value, 10) })} className="w-full accent-amber-400 mt-0.5" />
                        </div>
                        <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer pt-2">
                          <input type="checkbox" checked={selected.tileTonalVariation !== false} onChange={(e) => updateElement(selected.id, { tileTonalVariation: e.target.checked })} className="accent-amber-400" />
                          <span>Variasi Warna</span>
                        </label>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* 3. Finishing Glossy (Seng/Glazur) vs Doff (Genteng Matte) */}
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 block">Finishing Permukaan (Glossy = Seng | Doff = Genteng)</span>
              <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                {[
                  { id: 'auto', label: 'Auto' },
                  { id: 'glossy', label: '✦ Glossy' },
                  { id: 'doff', label: '◐ Doff' },
                ].map((fm) => (
                  <button
                    key={fm.id}
                    onClick={() => updateElement(selected.id, { roofFinishMode: fm.id })}
                    className={`py-1 rounded font-bold border transition ${
                      (selected.roofFinishMode || 'auto') === fm.id
                        ? fm.id === 'glossy'
                          ? 'bg-sky-600 border-sky-300 text-white'
                          : fm.id === 'doff'
                          ? 'bg-amber-600 border-amber-300 text-white'
                          : 'bg-emerald-600 border-emerald-300 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {fm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. 12 Preset Warna Atap + Color Picker */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Warna Atap</span>
                <input
                  type="color"
                  value={
                    selected.customColor ||
                    getSengRoofMeta(
                      selected.roofCoveringType === 'seng'
                        ? selected.sengStyle || 'spandek_gelombang_5'
                        : selected.tileStyle || 'genteng_morando'
                    ).defaultColor
                  }
                  onChange={(e) => updateElement(selected.id, { customColor: e.target.value })}
                  className="w-6 h-4 rounded border border-slate-600 bg-transparent cursor-pointer"
                />
              </div>
              <div className="grid grid-cols-6 gap-1">
                {SENG_ROOF_COLORS.map((col) => (
                  <button
                    key={col.id}
                    onClick={() => updateElement(selected.id, { customColor: col.hex })}
                    className={`h-4 rounded border transition ${
                      selected.customColor === col.hex ? 'border-white ring-2 ring-amber-400 scale-105' : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: col.hex }}
                    title={col.name}
                  />
                ))}
              </div>
            </div>

            {/* 5. Struktur Rangka Kuda-Kuda Atap (3 Pilihan Material: Baja Ringan / Kayu / Baja WF) */}
            <div className="pt-1.5 border-t border-slate-800 space-y-1.5">
              <div>
                <span className="text-[10px] text-amber-300 font-bold block mb-1">Material Struktur Rangka Atap</span>
                <select
                  value={selected.roofTrussType || 'baja_ringan'}
                  onChange={(e) => updateElement(selected.id, { roofTrussType: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                >
                  {ROOF_TRUSS_MATERIALS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 6. Mode Inspeksi Rangka Atap (Solid Tertutup / Cutaway 50% / X-Ray / Rangka Saja) */}
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Mode Inspeksi Rangka &amp; Penutup</span>
                <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                  {[
                    { id: 'solid', label: 'Solid (Tertutup)' },
                    { id: 'cutaway', label: '✂ Cutaway 50%' },
                    { id: 'xray', label: '👁 X-Ray Atap' },
                    { id: 'frame_only', label: '🦴 Rangka Saja' },
                  ].map((im) => (
                    <button
                      key={im.id}
                      onClick={() => updateElement(selected.id, { roofInspectMode: im.id })}
                      className={`py-1 px-1.5 rounded font-bold border transition ${
                        (selected.roofInspectMode || 'solid') === im.id
                          ? 'bg-indigo-600 border-indigo-300 text-white shadow'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {im.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7. Skala Gelombang, BMT & Bovenlight Depan (Khusus Miring 1 Sisi) */}
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div>
                  <span className="text-slate-400 block">Skala Gelombang ({(selected.waveScale || 1).toFixed(1)}×)</span>
                  <input
                    type="range"
                    min="0.6"
                    max="2.0"
                    step="0.1"
                    value={selected.waveScale || 1}
                    onChange={(e) => updateElement(selected.id, { waveScale: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400 mt-1"
                  />
                </div>
                {selected.roofCoveringType === 'seng' ? (
                  <div>
                    <span className="text-slate-400 block">Ketebalan BMT</span>
                    <select
                      value={selected.sengBmt || '0.35'}
                      onChange={(e) => updateElement(selected.id, { sengBmt: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                    >
                      <option value="0.25">0.25 mm</option>
                      <option value="0.30">0.30 mm</option>
                      <option value="0.35">0.35 mm (SNI)</option>
                      <option value="0.45">0.45 mm</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-end pb-1">
                    {selected.roofStyle === 'shed' ? (
                      <label className="flex items-center gap-1.5 text-cyan-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected.hasBovenlight !== false}
                          onChange={(e) => updateElement(selected.id, { hasBovenlight: e.target.checked })}
                          className="accent-cyan-400"
                        />
                        <span>Bovenlight Depan</span>
                      </label>
                    ) : (
                      <span className="text-[9px] text-slate-400 leading-tight">Rangka 100% tertutup di mode Solid</span>
                    )}
                  </div>
                )}
              </div>
              {selected.roofStyle === 'shed' && selected.roofCoveringType === 'seng' && (
                <label className="flex items-center justify-between text-[10px] text-cyan-200 cursor-pointer pt-0.5">
                  <span>Jendela Bovenlight Depan (+Z)</span>
                  <input
                    type="checkbox"
                    checked={selected.hasBovenlight !== false}
                    onChange={(e) => updateElement(selected.id, { hasBovenlight: e.target.checked })}
                    className="accent-cyan-400"
                  />
                </label>
              )}
            </div>
          </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Tipe Atap</span>
              <select
                value={selected.roofStyle || 'hip'}
                onChange={(e) => updateRoofParams(selected.id, { roofStyle: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              >
                {ROOF_STYLES_META.map((rs) => (
                  <option key={rs.id} value={rs.id}>
                    {rs.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Arah Bubungan</span>
              <select
                value={selected.ridgeAxis || 'x'}
                onChange={(e) => updateRoofParams(selected.id, { ridgeAxis: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              >
                <option value="x">Sumbu X</option>
                <option value="z">Sumbu Z</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Kemiringan (°)</span>
              <input
                type="number"
                min="5"
                max="55"
                step="1"
                value={selected.pitchDeg ?? 28}
                onChange={(e) => updateRoofParams(selected.id, { pitchDeg: parseFloat(e.target.value) || 25 })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Tritisan (m)</span>
              <input
                type="number"
                min="0"
                max="2.5"
                step="0.1"
                value={selected.overhang ?? 0.6}
                onChange={(e) =>
                  autoAlignRoofToWalls(selected.id, { overhang: Math.max(0, parseFloat(e.target.value) || 0) })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
          </div>

          {/* v14.0: 7 Objek Tambahan Atap (Dormer, Skylight, Cerobong, Solar, Cupola, Talang, Clerestory) */}
          <div className="pt-2 border-t border-rose-800/50 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-amber-300">Objek Tambahan Atap</span>
              <span className="text-[9px] text-slate-400">Sinkron RAB</span>
            </div>
            <div className="space-y-1">
              {ROOF_ADDONS_META.map((addon) => {
                const active = Boolean(selected.roofAddons?.[addon.id]);
                return (
                  <label
                    key={addon.id}
                    className={`flex items-center justify-between px-2 py-1 rounded border text-[11px] cursor-pointer transition ${
                      active
                        ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-100'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title={addon.description}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleRoofAddon(selected.id, addon.id)}
                        className="accent-emerald-500"
                      />
                      <span className="truncate">{addon.name}</span>
                    </span>
                    <span className="font-mono text-[9px] text-emerald-300 shrink-0 ml-1">
                      +{(addon.price / 1000000).toFixed(1)}Jt
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* v13.0: Kemiringan Logika & Tinggi Puncak Independen (Cross-Gable Gables.jpg) */}
          {(selected.roofStyle === 'gable' || selected.roofStyle === 'hip' || !selected.roofStyle) && (
            <div className="pt-2 border-t border-rose-800/50 space-y-2">
              <div className="text-[10px] font-bold uppercase text-orange-300">
                Puncak Ujung & Kemiringan Logika
              </div>
              <div className="space-y-1.5">
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-cyan-300">
                      {selected.connectedEnd === 'start' ? 'Puncak Sambung Atas (R_in)' : 'Tinggi Puncak Ujung 1'}
                    </span>
                    <span className="font-mono text-white">
                      {(selected.ridgeHeightStart ?? selected.dimensions[1]).toFixed(2)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.08"
                    max="5.0"
                    step="0.05"
                    value={selected.ridgeHeightStart ?? selected.dimensions[1]}
                    onChange={(e) =>
                      updateRoofRidgeHeights(selected.id, { ridgeHeightStart: parseFloat(e.target.value) })
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-orange-300">
                      {selected.connectedEnd === 'end' ? 'Puncak Sambung Atas (R_in)' : 'Tinggi Puncak Ujung 2'}
                    </span>
                    <span className="font-mono text-white">
                      {(selected.ridgeHeightEnd ?? selected.dimensions[1]).toFixed(2)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.08"
                    max="5.0"
                    step="0.05"
                    value={selected.ridgeHeightEnd ?? selected.dimensions[1]}
                    onChange={(e) =>
                      updateRoofRidgeHeights(selected.id, { ridgeHeightEnd: parseFloat(e.target.value) })
                    }
                    className="w-full accent-orange-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <button
                  onClick={() => applyRoofSlopePreset(selected.id, 'gablesEqual')}
                  className="py-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700"
                >
                  Sejajar Gables
                </button>
                <button
                  onClick={() => applyRoofSlopePreset(selected.id, 'tipDrop')}
                  className="py-1 rounded bg-slate-900 hover:bg-orange-600 text-orange-200 border border-slate-700"
                >
                  Ujung Turun
                </button>
                <button
                  onClick={() => applyRoofSlopePreset(selected.id, 'tipEave')}
                  className="py-1 rounded bg-slate-900 hover:bg-amber-600 text-amber-200 border border-slate-700"
                >
                  Ujung Rata Eave
                </button>
                <button
                  onClick={() => applyRoofSlopePreset(selected.id, 'lowJoin')}
                  className="py-1 rounded bg-slate-900 hover:bg-cyan-600 text-cyan-200 border border-slate-700"
                >
                  Sambung Rendah
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* v31.0: Inspector Lis Bangunan (12 Jenis + Flip Arah + Skala Profil) */}
      {selected.type === 'moulding' && (() => {
        const meta = getMouldingMeta(selected.mouldingStyle);
        return (
          <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-600/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-emerald-300">Lis Bangunan (Auto-Miter)</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[9px] font-bold text-emerald-200 uppercase">
                {meta.scope}
              </span>
            </div>
            <select
              value={meta.id}
              onChange={(e) => {
                const nm = getMouldingMeta(e.target.value);
                updateElement(selected.id, { mouldingStyle: nm.id, name: `${nm.shortName} (${selected.dimensions[0]}m)` });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
            >
              {MOULDING_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>[{m.scope.toUpperCase()}] {m.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="text-slate-400 block">Skala Profil ({(selected.mouldingScale || 1).toFixed(1)}×)</span>
                <input
                  type="range"
                  min="0.6"
                  max="2.2"
                  step="0.1"
                  value={selected.mouldingScale || 1}
                  onChange={(e) => updateElement(selected.id, { mouldingScale: parseFloat(e.target.value) })}
                  className="w-full accent-emerald-400"
                />
              </div>
              <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={Boolean(selected.flipOutward)}
                  onChange={(e) => updateElement(selected.id, { flipOutward: e.target.checked })}
                  className="accent-emerald-400"
                />
                <span>Balik Sisi Profil</span>
              </label>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-300">Warna Lis ({meta.defaultMount === 'floor' ? 'Kaki Dinding' : meta.defaultMount === 'mid' ? 'Tengah Dinding' : 'Pertemuan Plafon/Fasad'}):</span>
              <input
                type="color"
                value={selected.customColor || meta.color}
                onChange={(e) => updateElement(selected.id, { customColor: e.target.value })}
                className="w-7 h-5 rounded border border-slate-600 bg-transparent cursor-pointer"
              />
            </div>
          </div>
        );
      })()}

      {/* v31.0: Inspector ELECTRICITY (Lampu Neon / LED / MCB / Saklar Multi-Tombol & Auto-Kabel) */}
      {selected.type === 'electricity' && (() => {
        const meta = getElectricityMeta(selected.mepItemId);
        const cableInfo = buildAutoElectricityCables(elements, levels);
        const rab = calculateElementQuantity(selected, elements, materials, families, levels);
        const isSwitch = meta.id === 'elec_switch_socket';
        const isLamp = (selected.watts ?? meta.watts) > 0;
        const gangs = Math.max(1, Math.min(4, Number(selected.switchGangs) || 1));
        return (
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-amber-300">⚡ ELECTRICITY</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[9px] font-mono font-bold text-amber-200">
                {selected.watts ?? meta.watts}W • {cableInfo.mcbAmpere}A MCB
              </span>
            </div>
            <select
              value={meta.id}
              onChange={(e) => {
                const ne = getElectricityMeta(e.target.value);
                updateElement(selected.id, {
                  mepItemId: ne.id,
                  dimensions: [...ne.defaultDimensions],
                  watts: ne.watts,
                  name: ne.shortName,
                });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
            >
              {ELECTRICITY_CATALOG.map((ec) => (
                <option key={ec.id} value={ec.id}>{ec.name}</option>
              ))}
            </select>

            {isSwitch && (
              <div className="space-y-1 p-2 rounded-lg bg-slate-950/75 border border-amber-500/35">
                <span className="text-[9.5px] font-bold text-amber-200 block">
                  Jumlah Tombol Saklar (1 Saklar Multi-Tombol)
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        updateElement(selected.id, {
                          switchGangs: g,
                          name: g > 1 ? `Saklar Seri (${g} Tombol)` : 'Saklar (1 Tombol)',
                        })
                      }
                      className={`py-1 rounded border text-[10px] font-bold transition ${
                        gangs === g
                          ? 'bg-amber-500 border-amber-200 text-slate-950'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400'
                      }`}
                    >
                      {g} Tbl
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div>
                <span className="text-slate-400 block mb-0.5">Lokasi Penempatan</span>
                <select
                  value={selected.mountPlane || meta.defaultHost || 'wall'}
                  onChange={(e) => updateElement(selected.id, { mountPlane: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                >
                  <option value="ceiling">Menempel Plafon</option>
                  <option value="wall">Menempel Dinding</option>
                </select>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Kabel (PUIL 2011)</span>
                <select
                  value={selected.cableType || 'NYM 3×1.5mm²'}
                  onChange={(e) => updateElement(selected.id, { cableType: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                >
                  <option value="NYM 3×1.5mm²">NYM 3×1.5mm² (Lampu)</option>
                  <option value="NYM 3×2.5mm²">NYM 3×2.5mm² (Stop Kontak)</option>
                  <option value="NYM 3×4mm²">NYM 3×4mm² (Main MCB)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10px]">
              <button
                onClick={toggleLightsEnabled}
                className={`py-1 rounded font-bold border ${lightsEnabled ? 'bg-amber-400 border-amber-200 text-slate-950' : 'bg-slate-900 border-slate-700 text-slate-300'}`}
              >
                ⚡ Lampu: {lightsEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={toggleConcealedCables}
                className={`py-1 rounded font-bold border ${concealedCables ? 'bg-slate-900 border-cyan-500/60 text-cyan-200' : 'bg-sky-600 border-sky-300 text-white'}`}
              >
                Kabel: {concealedCables ? 'Inbow Plafon' : 'Outbow'}
              </button>
            </div>
            {isLamp && (
              <button
                type="button"
                onClick={() => useBimStore.getState().addSeparateSwitchForLamp?.(selected.id)}
                className="w-full py-1 rounded bg-emerald-700/80 hover:bg-emerald-600 border border-emerald-400/60 text-[10px] font-bold text-white transition"
              >
                + Tambah Saklar Terpisah (Pakai MCB Utama)
              </button>
            )}
            <div className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-0.5 text-[10px] font-mono">
              {Number(rab.cableMeters) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Kabel Item Ini:</span>
                  <span className="text-amber-300 font-bold">
                    {Number(rab.cableMeters).toFixed(2)} m&apos; (Rp {Math.round(rab.cableCost || 0).toLocaleString('id-ID')})
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">RAB Item + Kabel:</span>
                <span className="text-emerald-300 font-bold">Rp {Math.round(rab.totalCost).toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Kabel Auto:</span>
                <span className="text-cyan-300 font-bold">{cableInfo.totalCableMeters} m&apos;</span>
              </div>
            </div>
            <p className="text-[9.5px] text-amber-200/80 leading-snug">{meta.description}</p>
          </div>
        );
      })()}

      {/* v31.0: Inspector PIPA PERALON PVC (Perpanjang, Sambungan T/Elbow/Cross & Auto-RAB) */}
      {selected.type === 'pvcPipe' && (() => {
        const meta = getPvcPipeMeta(selected.mepItemId);
        const isVert = Boolean(meta.isVertical);
        const curLen = Number((isVert ? selected.dimensions?.[1] : selected.dimensions?.[0]) || 1.6);
        const curFitting = selected.pipeFitting || 'straight';
        const rab = calculateElementQuantity(selected, elements, materials, families, levels);

        const setPipeLength = (val) => {
          const clamped = Number(Math.max(0.2, Math.min(20, Number(val) || 0.2)).toFixed(2));
          const nextDims = [...(selected.dimensions || meta.defaultDimensions)];
          if (isVert) nextDims[1] = clamped;
          else nextDims[0] = clamped;
          updateElement(selected.id, {
            dimensions: nextDims,
            name: `${meta.shortName} (${clamped}m)`,
          });
        };

        return (
          <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-500/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-sky-300">🔧 PIPA PERALON PVC</span>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-[9px] font-mono font-bold text-sky-200">
                Ø{Math.round(meta.pipeDiameter * 1000)}mm
              </span>
            </div>
            <select
              value={meta.id}
              onChange={(e) => {
                const np = getPvcPipeMeta(e.target.value);
                updateElement(selected.id, {
                  mepItemId: np.id,
                  dimensions: [...np.defaultDimensions],
                  name: np.shortName,
                });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
            >
              {PVC_PIPE_CATALOG.map((pc) => (
                <option key={pc.id} value={pc.id}>{pc.name}</option>
              ))}
            </select>

            {/* Perpanjang / Atur Panjang Pipa */}
            <div className="space-y-1 p-2 rounded-lg bg-slate-950/75 border border-sky-500/35">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-300 font-semibold">
                  Panjang Pipa ({isVert ? 'Vertikal' : 'Horizontal'})
                </span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0.2"
                    max="20"
                    step="0.1"
                    value={curLen}
                    onChange={(e) => setPipeLength(e.target.value)}
                    className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-right font-mono text-[10.5px] text-cyan-200"
                  />
                  <span className="text-slate-400 font-mono">m</span>
                </div>
              </div>
              <input
                type="range"
                min="0.2"
                max="12"
                step="0.1"
                value={Math.min(12, curLen)}
                onChange={(e) => setPipeLength(e.target.value)}
                className="w-full accent-sky-400"
              />
              <div className="grid grid-cols-3 gap-1">
                <button type="button" onClick={() => setPipeLength(curLen - 0.5)} className="py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9.5px] font-mono text-slate-200">−0.5m</button>
                <button type="button" onClick={() => setPipeLength(curLen + 0.5)} className="py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[9.5px] font-mono text-sky-200">+0.5m</button>
                <button type="button" onClick={() => setPipeLength(curLen + 1.0)} className="py-0.5 rounded bg-sky-700/70 hover:bg-sky-600 border border-sky-400/60 text-[9.5px] font-mono font-bold text-white">+1.0m</button>
              </div>
            </div>

            {/* Jenis Sambungan / Fitting */}
            <div>
              <label className="text-[9.5px] font-bold text-slate-300 block mb-0.5">
                Sambungan / Fitting pada Pipa
              </label>
              <select
                value={curFitting}
                onChange={(e) => updateElement(selected.id, { pipeFitting: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
              >
                {PIPE_FITTING_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}{f.extraCost > 0 ? ` (+Rp ${f.extraCost.toLocaleString('id-ID')})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Tambah Cabang / Sambungan Terkoneksi */}
            <div className="grid grid-cols-2 gap-1 text-[9.5px]">
              <button type="button" onClick={() => useBimStore.getState().addConnectedPipeBranch?.(selected.id, 'pvc_tee')} className="py-1 rounded bg-sky-800/80 hover:bg-sky-700 border border-sky-400/50 font-bold text-white">
                + Sambung T (Tee)
              </button>
              <button type="button" onClick={() => useBimStore.getState().addConnectedPipeBranch?.(selected.id, 'pvc_elbow_90')} className="py-1 rounded bg-sky-800/80 hover:bg-sky-700 border border-sky-400/50 font-bold text-white">
                + Elbow 90°
              </button>
              <button type="button" onClick={() => useBimStore.getState().addConnectedPipeBranch?.(selected.id, isVert ? 'pvc_pipe_waste' : 'pvc_pipe_clean')} className="py-1 rounded bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-400/50 font-bold text-white">
                + Lanjut Pipa
              </button>
              <button type="button" onClick={() => useBimStore.getState().addConnectedPipeBranch?.(selected.id, 'pvc_valve')} className="py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold text-amber-200">
                + Stop Kran
              </button>
            </div>

            <div className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 space-y-0.5 text-[10px] font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Panjang / Qty RAB:</span>
                <span className="text-cyan-300 font-bold">{rab.quantity} {rab.unit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Estimasi Biaya:</span>
                <span className="text-emerald-300 font-bold">Rp {Math.round(rab.totalCost).toLocaleString('id-ID')}</span>
              </div>
            </div>
            <p className="text-[9.5px] text-sky-200/80 leading-snug">{meta.description}</p>
          </div>
        );
      })()}

      {/* v34.0: Inspector Atap Seng / Spandek / Galvalum / Genteng Metal 3D */}
      {selected.type === 'sengRoof' && (() => {
        const sm = getSengRoofMeta(selected.sengStyle);
        return (
          <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-500/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-rose-300">Atap Seng Gelombang 3D</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-[9px] font-bold text-rose-200 uppercase">
                EXTERIOR
              </span>
            </div>
            <select
              value={sm.id}
              onChange={(e) => {
                const ns = getSengRoofMeta(e.target.value);
                updateElement(selected.id, {
                  sengStyle: ns.id,
                  customColor: ns.defaultColor,
                  name: `${ns.shortName} (${selected.dimensions[0]}×${selected.dimensions[2]}m)`,
                });
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
            >
              {SENG_ROOF_CATALOG.map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.name}</option>
              ))}
            </select>
            <p className="text-[10px] text-rose-200/80 leading-snug">{sm.description}</p>
            <div className="grid grid-cols-8 gap-1">
              {SENG_ROOF_COLORS.map((col) => (
                <button
                  key={col.id}
                  onClick={() => updateElement(selected.id, { customColor: col.hex })}
                  className={`h-5 rounded border transition ${
                    (selected.customColor || sm.defaultColor) === col.hex ? 'border-white ring-2 ring-amber-400 scale-105' : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: col.hex }}
                  title={col.name}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="text-slate-400 block">Kemiringan ({selected.pitchDeg ?? 22}°)</span>
                <input
                  type="range"
                  min="5"
                  max="42"
                  step="1"
                  value={selected.pitchDeg ?? 22}
                  onChange={(e) => updateElement(selected.id, { pitchDeg: parseInt(e.target.value, 10) })}
                  className="w-full accent-rose-400"
                />
              </div>
              <div>
                <span className="text-slate-400 block">Skala Gelombang ({(selected.waveScale || 1).toFixed(1)}×)</span>
                <input
                  type="range"
                  min="0.6"
                  max="2.0"
                  step="0.1"
                  value={selected.waveScale || 1}
                  onChange={(e) => updateElement(selected.id, { waveScale: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
            <div className="flex items-center gap-1 text-[10px]">
              <button
                onClick={() => updateElement(selected.id, { sengSlopeMode: 'gable' })}
                className={`flex-1 py-1 rounded font-bold border ${
                  (selected.sengSlopeMode || 'gable') === 'gable' ? 'bg-rose-600 border-rose-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Pelana + Nok
              </button>
              <button
                onClick={() => updateElement(selected.id, { sengSlopeMode: 'mono' })}
                className={`flex-1 py-1 rounded font-bold border ${
                  selected.sengSlopeMode === 'mono' ? 'bg-rose-600 border-rose-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Miring 1 Sisi
              </button>
            </div>
          </div>
        );
      })()}

      {/* v34.2: Properti Struktur Sipil (Kolom & Balok — SNI 2847:2019) */}
      {(selected.type === 'column' || selected.type === 'beam') && (
        <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-600/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-amber-300">
              Properti Struktur {selected.type === 'column' ? 'Kolom' : 'Balok / Sloof'} (SNI)
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[9px] font-mono font-bold text-amber-200">
              {selected.concreteGrade || 'K-250'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div>
              <span className="text-slate-400 block mb-0.5">Mutu Beton</span>
              <select
                value={selected.concreteGrade || 'K-250'}
                onChange={(e) => updateElement(selected.id, { concreteGrade: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
              >
                <option value="K-225">K-225 (f&apos;c 18.7 MPa)</option>
                <option value="K-250">K-250 (f&apos;c 21.7 MPa)</option>
                <option value="K-300">K-300 (f&apos;c 24.9 MPa)</option>
                <option value="K-350">K-350 (Gedung)</option>
              </select>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Besi Tulangan Utama</span>
              <select
                value={selected.rebarMain || '4D13'}
                onChange={(e) => updateElement(selected.id, { rebarMain: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
              >
                <option value="4D13">4 D13 Ulir (Rumah 1–2 Lt)</option>
                <option value="6D13">6 D13 Ulir (2 Lt)</option>
                <option value="6D16">6 D16 Ulir (Berat)</option>
                <option value="8D16">8 D16 Ulir (Gedung)</option>
                <option value="IWF-200">Profil Baja IWF 200</option>
              </select>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Sengkang / Begel</span>
              <select
                value={selected.stirrupSpec || 'Ø8-150'}
                onChange={(e) => updateElement(selected.id, { stirrupSpec: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
              >
                <option value="Ø8-150">Ø8 - 150 mm (Standar)</option>
                <option value="Ø8-100">Ø8 - 100 mm (Tumpuan)</option>
                <option value="Ø10-150">Ø10 - 150 mm (Berat)</option>
              </select>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Warna Beton/Cat</span>
              <input
                type="color"
                value={selected.customColor || '#94a3b8'}
                onChange={(e) => updateElement(selected.id, { customColor: e.target.value })}
                className="w-full h-7 rounded bg-slate-900 border border-slate-700 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* v34.2: Properti MEP Pipa Plumbing & Ducting HVAC */}
      {(selected.type === 'pipe' || selected.type === 'duct') && (
        <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-600/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-sky-300">
              Properti MEP {selected.type === 'pipe' ? 'Plumbing Pipa' : 'Ducting HVAC'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div>
              <span className="text-slate-400 block mb-0.5">Sistem / Jalur</span>
              <select
                value={selected.mepSystem || (selected.type === 'pipe' ? 'air_bersih' : 'supply_air')}
                onChange={(e) => updateElement(selected.id, { mepSystem: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-xs text-white"
              >
                {selected.type === 'pipe' ? (
                  <>
                    <option value="air_bersih">Air Bersih (PVC AW)</option>
                    <option value="air_panas">Air Panas (PPR PN20)</option>
                    <option value="air_kotor">Air Kotor / Limbah (PVC D)</option>
                    <option value="air_hujan">Talang Air Hujan</option>
                  </>
                ) : (
                  <>
                    <option value="supply_air">Supply Air AC (BJLS)</option>
                    <option value="return_air">Return Air / Exhaust</option>
                    <option value="kitchen_hood">Exhaust Dapur</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Warna Jalur</span>
              <input
                type="color"
                value={selected.customColor || (selected.type === 'pipe' ? '#0ea5e9' : '#a855f7')}
                onChange={(e) => updateElement(selected.id, { customColor: e.target.value })}
                className="w-full h-7 rounded bg-slate-900 border border-slate-700 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* v34.2+: Properti Zona Ruang & Koneksi Pelat Lantai (Elevasi / Kemiringan Langsung!) */}
      {selected.type === 'room' && (() => {
        const sameLevelFloors = elements.filter((e) => e.type === 'floor' && e.levelId === selected.levelId);
        // Auto-detect parent floor underneath room center if not explicitly assigned
        const autoParent = sameLevelFloors.find((fl) => {
          const fw = (fl.dimensions?.[0] || 4) / 2;
          const fd = (fl.dimensions?.[2] || 4) / 2;
          return (
            Math.abs((selected.position?.[0] || 0) - (fl.position?.[0] || 0)) <= fw + 0.5 &&
            Math.abs((selected.position?.[2] || 0) - (fl.position?.[2] || 0)) <= fd + 0.5
          );
        });
        const activeParent =
          sameLevelFloors.find((fl) => fl.id === selected.parentFloorId) || autoParent || sameLevelFloors[0] || null;
        const elevOff = Number(selected.elevationOffset ?? 0);
        const slopeX = Number(selected.slopeXDeg ?? 0);
        const slopeZ = Number(selected.slopeZDeg ?? 0);
        const baseTopY = activeParent
          ? (activeParent.position?.[1] || 0) + (activeParent.dimensions?.[1] || 0.2) / 2
          : (levels.find((l) => l.id === selected.levelId)?.elevation ?? 0);
        const slabThick = Math.max(0.04, Number(selected.slabThickness || 0.08));

        const applyRoomElev = (nextElev, nextSX = slopeX, nextSZ = slopeZ, parentId = activeParent?.id || null) => {
          const ce = Math.max(-1.5, Math.min(2.5, Number(nextElev) || 0));
          const sx = Math.max(-25, Math.min(25, Number(nextSX) || 0));
          const sz = Math.max(-25, Math.min(25, Number(nextSZ) || 0));
          const hasElevOrSlope = Math.abs(ce) > 0.005 || Math.abs(sx) > 0.05 || Math.abs(sz) > 0.05;
          updateElement(selected.id, {
            parentFloorId: parentId,
            elevationOffset: Number(ce.toFixed(3)),
            slopeXDeg: Number(sx.toFixed(1)),
            slopeZDeg: Number(sz.toFixed(1)),
            slabThickness: slabThick,
            showAsRealSlab: hasElevOrSlope,
            position: [
              selected.position[0],
              Number((baseTopY + (hasElevOrSlope ? ce / 2 : 0.04)).toFixed(3)),
              selected.position[2],
            ],
            dimensions: [
              selected.dimensions[0],
              Number((hasElevOrSlope ? Math.max(slabThick, Math.abs(ce)) : 0.05).toFixed(3)),
              selected.dimensions[2],
            ],
            rotation: [
              Number(((sz * Math.PI) / 180).toFixed(4)),
              selected.rotation?.[1] || 0,
              Number(((sx * Math.PI) / 180).toFixed(4)),
            ],
          });
        };

        const snapRoomToParentGrid = () => {
          if (!activeParent) return;
          const gx = Math.max(0.25, Number(activeParent.gridStepX) || 1.0);
          const gz = Math.max(0.25, Number(activeParent.gridStepZ) || 1.0);
          const sx = Math.round(selected.position[0] / gx) * gx;
          const sz = Math.round(selected.position[2] / gz) * gz;
          const sw = Math.max(gx, Math.round(selected.dimensions[0] / gx) * gx);
          const sd = Math.max(gz, Math.round(selected.dimensions[2] / gz) * gz);
          updateElement(selected.id, {
            parentFloorId: activeParent.id,
            position: [Number(sx.toFixed(3)), selected.position[1], Number(sz.toFixed(3))],
            dimensions: [Number(sw.toFixed(3)), selected.dimensions[1], Number(sd.toFixed(3))],
          });
        };

        return (
          <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-600/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-emerald-300">Zona Ruang &amp; Elevasi Lantai</span>
              <span className="font-mono text-[10px] font-bold text-emerald-200">
                {(selected.dimensions[0] * selected.dimensions[2]).toFixed(1)} m²
              </span>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block mb-1">Fungsi Ruangan</span>
              <select
                value={selected.roomFunction || 'Ruang Tamu / Keluarga'}
                onChange={(e) =>
                  updateElement(selected.id, {
                    roomFunction: e.target.value,
                    name: `${e.target.value} (${selected.dimensions[0]}×${selected.dimensions[2]}m)`,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              >
                {['Ruang Tamu / Keluarga', 'Kamar Tidur Utama', 'Kamar Tidur Anak', 'Dapur & Ruang Makan', 'Kamar Mandi / WC', 'Teras / Balkon', 'Garasi / Carport', 'Ruang Kerja / Kantor'].map((fn) => (
                  <option key={fn} value={fn}>{fn}</option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-emerald-200">Pelat Lantai Induk</span>
                {activeParent && (
                  <button
                    type="button"
                    onClick={snapRoomToParentGrid}
                    className="px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 text-[9px] font-bold text-white"
                  >
                    Snap Grid ({activeParent.gridStepX || 1}×{activeParent.gridStepZ || 1}m)
                  </button>
                )}
              </div>
              <select
                value={activeParent?.id || ''}
                onChange={(e) => applyRoomElev(elevOff, slopeX, slopeZ, e.target.value || null)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
              >
                <option value="">— Tanpa tautan pelat —</option>
                {sameLevelFloors.map((fl) => (
                  <option key={fl.id} value={fl.id}>{fl.name}</option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-1.5">
                <label className="text-[9px] text-slate-300 block">
                  Elevasi ± (m)
                  <input
                    type="number"
                    step={0.05}
                    min={-1.5}
                    max={2.5}
                    value={elevOff}
                    onChange={(e) => applyRoomElev(e.target.value, slopeX, slopeZ)}
                    className="mt-0.5 w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-mono text-white"
                  />
                </label>
                <label className="text-[9px] text-slate-300 block">
                  Miring X (°)
                  <input
                    type="number"
                    step={0.5}
                    min={-25}
                    max={25}
                    value={slopeX}
                    onChange={(e) => applyRoomElev(elevOff, e.target.value, slopeZ)}
                    className="mt-0.5 w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-mono text-white"
                  />
                </label>
                <label className="text-[9px] text-slate-300 block">
                  Miring Z (°)
                  <input
                    type="number"
                    step={0.5}
                    min={-25}
                    max={25}
                    value={slopeZ}
                    onChange={(e) => applyRoomElev(elevOff, slopeX, e.target.value)}
                    className="mt-0.5 w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-mono text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {[
                  { label: '-0.10m', val: -0.1 },
                  { label: 'Rata 0m', val: 0 },
                  { label: '+0.15m', val: 0.15 },
                  { label: '+0.30m', val: 0.3 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => applyRoomElev(q.val, slopeX, slopeZ)}
                    className="py-1 rounded bg-slate-900 hover:bg-emerald-900/60 border border-slate-700 text-[9px] font-mono text-emerald-200"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <p className="text-[9px] text-slate-400 leading-snug">
                Label hijau ini otomatis terhubung ke pelat lantai di bawahnya. Ubah Elevasi/Miring untuk langsung membuat panggung, teras turun, carport miring, atau kontur tanah tepat seukuran kotak ini.
              </p>
            </div>
          </div>
        );
      })()}

      {/* Custom Family Selector */}
      {selected.type === 'family' && (
        <div className="p-3 rounded bg-indigo-950/40 border border-indigo-800/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-indigo-300">Parametric Family</span>
            <button
              onClick={() => openPropertyStudio(selected.familyId || null)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-bold text-white"
            >
              <Boxes size={11} /> Edit Parts
            </button>
          </div>
          <select
            value={selected.familyId}
            onChange={(e) => updateElement(selected.id, { familyId: e.target.value })}
            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} (Rp {Math.round(f.pricePerUnit).toLocaleString('id-ID')})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Dimensions */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold text-slate-400">Dimensions (Meter)</h3>
        <div className="grid grid-cols-3 gap-2">
          {['Width', 'Height', 'Depth'].map((label, idx) => (
            <div key={label}>
              <span className="text-[10px] text-slate-500 block mb-1">{label}</span>
              <input
                type="number"
                step="0.05"
                value={selected.dimensions[idx]}
                onChange={(e) => updateDim(idx, e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Coordinates or Host Constraints */}
      {hostWall ? (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-400">Wall Opening Constraints (m)</h3>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[10px] text-slate-500 block mb-1">Offset Along Wall</span>
              <input
                type="number"
                step="0.1"
                value={selected.offsetAlongWall ?? 0}
                onChange={(e) => updateElement(selected.id, { offsetAlongWall: parseFloat(e.target.value) || 0 })}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block mb-1">Sill Height</span>
              <input
                type="number"
                step="0.05"
                min="0"
                value={selected.sillHeight ?? 0}
                onChange={(e) => updateElement(selected.id, { sillHeight: Math.max(0, parseFloat(e.target.value) || 0) })}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-400">Coordinates (X, Y, Z)</h3>
            <div className="grid grid-cols-3 gap-2">
              {['X', 'Y', 'Z'].map((axis, idx) => (
                <div key={axis}>
                  <span className="text-[10px] text-slate-500 block mb-1">Pos {axis}</span>
                  <input
                    type="number"
                    step="0.25"
                    value={Number(selected.position[idx].toFixed(2))}
                    onChange={(e) => updatePos(idx, e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-400">Building Angle / Rotation Y</span>
              <span className="font-mono text-sky-400">{rotDeg}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              step="5"
              value={rotDeg}
              onChange={(e) => updateRotDeg(e.target.value)}
              className="w-full accent-sky-500"
            />
          </div>
        </>
      )}

      {/* v13.0: Rata Sejajar & Luruskan Elemen Tunggal ke Objek Terdekat */}
      {!hostWall && (
        <div className="p-2.5 rounded bg-slate-800/60 border border-slate-700 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-cyan-300">Rata Sejajar & Luruskan</span>
            <button
              onClick={straightenSelectedElements}
              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-[10px] font-bold text-white"
            >
              Luruskan
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            <button onClick={() => alignSelectedElements('left')} className="py-0.5 rounded bg-slate-900 hover:bg-sky-600 text-slate-300 border border-slate-700">Kiri</button>
            <button onClick={() => alignSelectedElements('centerX')} className="py-0.5 rounded bg-slate-900 hover:bg-sky-600 text-slate-300 border border-slate-700">Tengah X</button>
            <button onClick={() => alignSelectedElements('right')} className="py-0.5 rounded bg-slate-900 hover:bg-sky-600 text-slate-300 border border-slate-700">Kanan</button>
            <button onClick={() => alignSelectedElements('top')} className="py-0.5 rounded bg-slate-900 hover:bg-emerald-600 text-slate-300 border border-slate-700">Atas</button>
            <button onClick={() => alignSelectedElements('centerZ')} className="py-0.5 rounded bg-slate-900 hover:bg-emerald-600 text-slate-300 border border-slate-700">Tengah Z</button>
            <button onClick={() => alignSelectedElements('bottom')} className="py-0.5 rounded bg-slate-900 hover:bg-emerald-600 text-slate-300 border border-slate-700">Bawah</button>
          </div>
        </div>
      )}

      {/* v21.0: STUDIO FINISHING — CAT WARNA, ACIAN SEMEN & TEKSTUR PBR 3D */}
      {selected.type === 'wall' && !isGlassWall(selected) && (() => {
        const fMode = selected.finishMode || 'material';
        const curCement = selected.cementTone || 'standar';
        const curSheen = selected.paintSheen || 'matte';
        const curColor =
          selected.customColor ||
          (fMode === 'aci' ? getCementHexByTone(curCement) : materials[selected.material]?.color || '#f5f2ea');
        const curPbrId = selected.pbrTextureId || 'bata_merah';
        const texScale = Number(selected.textureScale || 1.0);
        const bumpPct = Math.round((selected.bumpIntensity ?? 1.0) * 100);

        return (
          <div className="p-3 rounded-xl bg-gradient-to-br from-slate-900 via-indigo-950/35 to-cyan-950/30 border border-cyan-700/60 space-y-2.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase text-cyan-300">
                Cat, Aci Semen &amp; Tekstur PBR 3D
              </span>
              <span
                className="w-4 h-4 rounded-full border border-white/60 shadow shrink-0"
                style={{ backgroundColor: curColor }}
                title={`Warna aktif: ${curColor}`}
              />
            </div>

            {/* 4 Tab Mode Finishing */}
            <div className="grid grid-cols-4 gap-1 bg-slate-950/80 p-1 rounded-lg border border-slate-800 text-[10px]">
              {[
                { id: 'material', label: 'Bawaan' },
                { id: 'aci', label: 'Aci' },
                { id: 'paint', label: 'Cat' },
                { id: 'pbr', label: 'PBR 3D' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    if (m.id === 'aci') {
                      updateElement(selected.id, {
                        finishMode: 'aci',
                        cementTone: curCement,
                        pbrTextureId: 'aci_semen',
                        customColor: null,
                      });
                    } else if (m.id === 'paint') {
                      updateElement(selected.id, {
                        finishMode: 'paint',
                        customColor: selected.customColor || '#f5f2ea',
                        paintSheen: curSheen,
                      });
                    } else if (m.id === 'pbr') {
                      updateElement(selected.id, {
                        finishMode: 'pbr',
                        pbrTextureId: selected.pbrTextureId || 'bata_merah',
                      });
                    } else {
                      updateElement(selected.id, {
                        finishMode: 'material',
                        customColor: null,
                        pbrTextureId: null,
                      });
                    }
                  }}
                  className={`py-1 rounded font-bold transition ${
                    fMode === m.id
                      ? 'bg-cyan-600 text-white shadow'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* MODE A: ACI / ACIAN SEMEN HALUS (+ Opsi Langsung Cat Warna!) */}
            {fMode === 'aci' && (
              <div className="space-y-2 pt-1">
                <div className="text-[10px] text-slate-300 leading-snug">
                  Permukaan dilapisi <strong>Acian Semen Halus</strong> (warna semen asli bertekstur roskam). Pilih tone semen atau langsung ubah warna cat di bawah:
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {CEMENT_TONES.map((ct) => {
                    const active = !selected.customColor && curCement === ct.id;
                    return (
                      <button
                        key={ct.id}
                        onClick={() =>
                          updateElement(selected.id, {
                            finishMode: 'aci',
                            cementTone: ct.id,
                            customColor: null,
                            pbrTextureId: 'aci_semen',
                          })
                        }
                        className={`p-1.5 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 transition ${
                          active
                            ? 'bg-slate-800 border-cyan-400 text-white'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span className="w-full h-3 rounded border border-black/30" style={{ backgroundColor: ct.hex }} />
                        <span>{ct.name.replace('Semen ', '')}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
                  <span className="text-[10px] text-amber-300 font-semibold">Cat langsung di atas Aci:</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={curColor}
                      onChange={(e) =>
                        updateElement(selected.id, {
                          finishMode: 'aci',
                          customColor: e.target.value,
                          pbrTextureId: 'aci_semen',
                        })
                      }
                      className="w-7 h-6 rounded border border-slate-600 bg-transparent cursor-pointer"
                      title="Ubah warna acian / langsung beri warna cat"
                    />
                    {selected.customColor && (
                      <button
                        onClick={() => updateElement(selected.id, { customColor: null })}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-300"
                      >
                        Warna Semen
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* MODE B: CAT WARNA (16 Swatches + Color Picker Bebas + Matte/Satin/Glossy) */}
            {fMode === 'paint' && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-8 gap-1">
                  {ARCHITECTURAL_PAINT_SWATCHES.map((sw) => {
                    const active = curColor.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        onClick={() => updateElement(selected.id, { finishMode: 'paint', customColor: sw.hex })}
                        className={`h-5 rounded border transition ${
                          active ? 'border-cyan-300 ring-2 ring-cyan-400 scale-110 z-10' : 'border-slate-600 hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                        title={`${sw.name} (${sw.hex})`}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={curColor}
                    onChange={(e) => updateElement(selected.id, { finishMode: 'paint', customColor: e.target.value })}
                    className="w-9 h-7 rounded border border-slate-600 bg-transparent cursor-pointer shrink-0"
                    title="Pilih warna cat kustom bebas"
                  />
                  <input
                    type="text"
                    value={curColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                        updateElement(selected.id, { finishMode: 'paint', customColor: val });
                      }
                    }}
                    className="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-mono text-white"
                  />
                  <select
                    value={curSheen}
                    onChange={(e) => updateElement(selected.id, { finishMode: 'paint', paintSheen: e.target.value })}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[10px] text-white"
                  >
                    {PAINT_SHEEN_OPTIONS.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* MODE C: TEKSTUR PBR 3D (14 Pilihan Visual Identik dengan Hasil 3D + Skala + Bump + Tint!) */}
            {fMode === 'pbr' && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                  {PBR_3D_CATALOG.map((tex) => {
                    const active = curPbrId === tex.id;
                    const thumbUrl = getPbrPreviewDataUrl(tex.id);
                    return (
                      <button
                        key={tex.id}
                        onClick={() =>
                          updateElement(selected.id, {
                            finishMode: 'pbr',
                            pbrTextureId: tex.id,
                            customColor: null,
                          })
                        }
                        className={`rounded-lg border overflow-hidden text-left transition ${
                          active
                            ? 'border-cyan-400 ring-1 ring-cyan-400 bg-cyan-950/60'
                            : 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                        }`}
                        title={tex.description}
                      >
                        <div className="h-11 w-full bg-slate-950 overflow-hidden relative">
                          {thumbUrl && (
                            <img src={thumbUrl} alt={tex.name} className="w-full h-full object-cover" />
                          )}
                          {active && (
                            <span className="absolute top-0.5 right-0.5 px-1 rounded bg-cyan-500 text-[8px] font-black text-slate-950">
                              AKTIF
                            </span>
                          )}
                        </div>
                        <div className="px-1.5 py-1 text-[9px] font-bold text-slate-100 truncate">
                          {tex.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Kontrol Skala, Kedalaman 3D Bump, & Tint Warna */}
                <div className="space-y-1.5 pt-1.5 border-t border-slate-800">
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">Skala / Kepadatan Tekstur</span>
                      <span className="font-mono text-cyan-300">{texScale.toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min="0.4"
                      max="3.5"
                      step="0.1"
                      value={texScale}
                      onChange={(e) => updateElement(selected.id, { textureScale: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">Relief 3D (Bump Depth)</span>
                      <span className="font-mono text-amber-300">{bumpPct}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={selected.bumpIntensity ?? 1.0}
                      onChange={(e) => updateElement(selected.id, { bumpIntensity: parseFloat(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-300">Ubah Warna / Tint PBR:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={curColor}
                        onChange={(e) => updateElement(selected.id, { finishMode: 'pbr', pbrTextureId: curPbrId, customColor: e.target.value })}
                        className="w-7 h-5 rounded border border-slate-600 bg-transparent cursor-pointer"
                      />
                      {selected.customColor && (
                        <button
                          onClick={() => updateElement(selected.id, { customColor: null })}
                          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-300"
                        >
                          Asli
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MODE D: BAWAAN MATERIAL (Quick shortcut warna & Aci) */}
            {fMode === 'material' && (
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 pt-0.5">
                <span>Mengikuti tekstur PBR bawaan material.</span>
                <button
                  onClick={() =>
                    updateElement(selected.id, {
                      finishMode: 'aci',
                      cementTone: 'standar',
                      customColor: null,
                      pbrTextureId: 'aci_semen',
                    })
                  }
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-700 border border-slate-600 text-cyan-200 font-bold whitespace-nowrap"
                >
                  Aci Semen →
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* v4.0 + v6.0: Budget-Limited Material Selector & PBR Texture Switch */}
      {((selected.type === 'wall' && !isGlassWall(selected)) || selected.type === 'floor' || selected.type === 'door' || selected.type === 'window') && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-400">Material & Harga</label>
            <button
              onClick={() => setShowMaterialPriceModal(true)}
              className="flex items-center gap-1 text-[10px] text-amber-300 hover:underline font-semibold"
            >
              <Tags size={11} /> Edit Harga
            </button>
          </div>
          <select
            value={selected.material}
            onChange={(e) => updateElement(selected.id, { material: e.target.value })}
            className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
          >
            {materialOptions.map(([key, val]) => {
              const info = affordabilityMap[key];
              const locked = budgetConfig.mode === 'capped' && budgetConfig.strictLock && !info?.affordable;
              const priceVal = getMaterialPriceValue(val);
              return (
                <option key={key} value={key} disabled={locked}>
                  {locked ? '[TERKUNCI - Over Budget] ' : ''}
                  {val.name} — Rp {Math.round(priceVal).toLocaleString('id-ID')}
                </option>
              );
            })}
          </select>
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-1.5 text-[10px] text-cyan-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enablePbrTextures}
                onChange={togglePbrTextures}
                className="accent-cyan-400"
              />
              <span>Tekstur PBR 3D</span>
            </label>
            <button
              onClick={() => setShowSampleAssetsModal(true)}
              className="text-[10px] text-sky-400 hover:underline font-semibold"
            >
              Ganti Tekstur PBR →
            </button>
          </div>
          {budgetConfig.mode === 'capped' && (
            <div className="flex items-center gap-1 text-[10px] text-emerald-400">
              <Lock size={10} /> Material melebihi sisa pagu otomatis dikunci.
            </div>
          )}
        </div>
      )}

      {/* Quantity & RAB Card */}
      <div className="p-3 rounded bg-slate-800/80 border border-slate-700 space-y-1.5">
        <h4 className="text-[11px] font-bold uppercase text-emerald-400">
          Net Quantity & RAB Sync
        </h4>
        {q.deductedVolume > 0 && (
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Potongan Bukaan:</span>
            <span className="font-mono text-amber-300">−{q.deductedVolume.toFixed(2)} m³</span>
          </div>
        )}
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Kuantitas Netto:</span>
          <span className="font-mono text-white">
            {q.quantity.toFixed(2)} {q.unit}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Harga Satuan:</span>
          <span className="font-mono text-slate-300">
            Rp {Math.round(q.unitPrice).toLocaleString('id-ID')}
          </span>
        </div>
        <div className="flex justify-between text-xs pt-1 border-t border-slate-700">
          <span className="text-slate-300 font-semibold">Est. Biaya:</span>
          <span className="font-mono text-emerald-300 font-bold">
            Rp {Math.round(q.totalCost).toLocaleString('id-ID')}
          </span>
        </div>
      </div>
    </aside>
  );
}
