import React, { useEffect, useState } from 'react';
import {
  X,
  ScanLine,
  Upload,
  Plus,
  Trash2,
  Layers,
  Ruler,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Loader2,
  Home,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import { buildFullProjectPayload } from '../utils/projectPersistence';
import { scanRasterFloorplan, scanVectorFloorplan, renderPdfFirstPageToDataUrl } from '../utils/floorplanVisionEngine';
import { buildProjectFromScannedFloorplans } from '../utils/offlineArchitectBrain';
import { getOfflineAiEntitlement } from '../enterprise/licenseVerifier';

const ROOF_CHOICES = [
  { id: 'auto', label: 'Otomatis (Limas / Hip)' },
  { id: 'hip', label: 'Limas (Hip)' },
  { id: 'gable', label: 'Pelana (Gable)' },
  { id: 'l_hip', label: 'Perisai L (L-Hip)' },
  { id: 'u_hip', label: 'Perisai U (U-Hip)' },
  { id: 'shed', label: 'Miring (Shed)' },
  { id: 'flat', label: 'Datar / Dak Beton' },
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error(`Gagal membaca file: ${file.name}`));
    r.readAsDataURL(file);
  });
}

function FloorPreviewOverlay({ scan, editTool = 'delete', onDeleteWall, onDeleteOpening, onAddWall, onAddOpening }) {
  const [wallStart, setWallStart] = useState(null);
  if (!scan) {
    return (
      <div className="h-56 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
        <ScanLine size={28} className="text-slate-600" />
        <span>Upload gambar denah (.PNG/.JPG/.PDF) atau vektor (.DXF/.SVG) untuk memindai</span>
      </div>
    );
  }

  const wM = scan.widthM || 8;
  const lM = scan.lengthM || 10;
  const padM = 0.8;
  const vb = `${-wM / 2 - padM} ${-lM / 2 - padM} ${wM + padM * 2} ${lM + padM * 2}`;

  const toWorldPoint = (ev) => {
    const svg = ev.currentTarget.ownerSVGElement || ev.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [Number(loc.x.toFixed(2)), Number(loc.y.toFixed(2))];
  };

  const handleSvgClick = (ev) => {
    if (editTool !== 'addWall') return;
    const [wx, wz] = toWorldPoint(ev);
    if (!wallStart) {
      setWallStart([wx, wz]);
    } else {
      const dx = wx - wallStart[0];
      const dz = wz - wallStart[1];
      if (Math.hypot(dx, dz) >= 0.6) {
        onAddWall?.(wallStart, [wx, wz]);
      }
      setWallStart(null);
    }
  };

  return (
    <div className="relative h-60 rounded-xl border border-emerald-500/40 bg-slate-950 overflow-hidden">
      <svg
        viewBox={vb}
        className={`w-full h-full ${editTool === 'addWall' ? 'cursor-crosshair' : ''}`}
        preserveAspectRatio="xMidYMid meet"
        onClick={handleSvgClick}
      >
        {/* Background uploaded floorplan image */}
        {scan.imageDataUrl && (
          <image
            href={scan.imageDataUrl}
            x={-wM / 2}
            y={-lM / 2}
            width={wM}
            height={lM}
            opacity="0.34"
            preserveAspectRatio="none"
          />
        )}

        {/* Outer scale boundary */}
        <rect
          x={-wM / 2}
          y={-lM / 2}
          width={wM}
          height={lM}
          fill="none"
          stroke="#475569"
          strokeWidth="0.06"
          strokeDasharray="0.22 0.16"
        />

        {/* Room polygons / labels */}
        {(scan.rooms || []).map((r, i) => (
          <g key={`rm-${i}`}>
            <text
              x={r.cx}
              y={r.cz}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#a7f3d0"
              fontSize={Math.max(0.28, Math.min(0.46, wM * 0.045))}
              fontWeight="700"
            >
              {r.name}
            </text>
            <text
              x={r.cx}
              y={r.cz + 0.42}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={Math.max(0.22, Math.min(0.36, wM * 0.036))}
            >
              {r.areaM2} m²
            </text>
          </g>
        ))}

        {/* Detected wall centerlines (clickable to delete or add doors/windows!) */}
        {(scan.walls || []).map((wl, i) => (
          <line
            key={`wl-${i}`}
            x1={wl.x1}
            y1={wl.z1}
            x2={wl.x2}
            y2={wl.z2}
            stroke={wl.orientation === 'd' ? '#a78bfa' : '#10b981'}
            strokeWidth={Math.max(0.2, wl.thickness || 0.18)}
            strokeLinecap="square"
            className="cursor-pointer hover:opacity-75"
            onClick={(ev) => {
              if (editTool === 'delete') {
                ev.stopPropagation();
                onDeleteWall?.(i);
              } else if (editTool === 'addDoor' || editTool === 'addWindow') {
                ev.stopPropagation();
                const [wx, wz] = toWorldPoint(ev);
                const isV = wl.orientation === 'v';
                const cx = (wl.x1 + wl.x2) * 0.5;
                const cz = (wl.z1 + wl.z2) * 0.5;
                const off = isV ? wz - cz : wx - cx;
                onAddOpening?.(i, editTool === 'addDoor' ? 'door' : 'window', Number(off.toFixed(2)));
              }
            }}
          />
        ))}
        {wallStart && (
          <circle cx={wallStart[0]} cy={wallStart[1]} r="0.22" fill="#f59e0b" />
        )}

        {/* Detected doors & windows */}
        {(scan.openings || []).map((op, i) => {
          const wl = scan.walls?.[op.wallIdx];
          if (!wl) return null;
          const isV = wl.orientation === 'v';
          const cx = (wl.x1 + wl.x2) * 0.5 + (isV ? 0 : op.offsetAlongWall || 0);
          const cz = (wl.z1 + wl.z2) * 0.5 + (isV ? op.offsetAlongWall || 0 : 0);
          const hw = (op.width || 1) * 0.5;
          return (
            <line
              key={`op-${i}`}
              x1={isV ? cx : cx - hw}
              y1={isV ? cz - hw : cz}
              x2={isV ? cx : cx + hw}
              y2={isV ? cz + hw : cz}
              stroke={op.kind === 'door' ? '#fbbf24' : '#38bdf8'}
              strokeWidth="0.28"
              className="cursor-pointer hover:opacity-60"
              onClick={(ev) => {
                if (editTool === 'delete') {
                  ev.stopPropagation();
                  onDeleteOpening?.(i);
                }
              }}
            />
          );
        })}

        {/* Scale dimension hint */}
        <text
          x={0}
          y={lM / 2 + 0.46}
          textAnchor="middle"
          fill="#e2e8f0"
          fontSize="0.34"
          fontWeight="700"
        >
          {wM} m × {lM} m
        </text>
      </svg>

      {/* Legend chip */}
      <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-lg bg-slate-900/90 border border-slate-700 px-2 py-1 text-[9.5px] font-semibold">
        <span className="flex items-center gap-1 text-emerald-300">
          <span className="w-2.5 h-1 rounded bg-emerald-400 inline-block" /> Dinding ({scan.stats?.wallCount || 0})
        </span>
        <span className="flex items-center gap-1 text-amber-300">
          <span className="w-2.5 h-1 rounded bg-amber-400 inline-block" /> Pintu ({scan.stats?.doorCount || 0})
        </span>
        <span className="flex items-center gap-1 text-sky-300">
          <span className="w-2.5 h-1 rounded bg-sky-400 inline-block" /> Jendela ({scan.stats?.windowCount || 0})
        </span>
      </div>
    </div>
  );
}

export default function FloorplanScannerModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.floorplanScanner));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const setShowNewProjectModal = useBimStore((s) => s.setShowNewProjectModal);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const updateTraceUnderlay = useV36SuiteStore((s) => s.updateTraceUnderlay);

  const [projectName, setProjectName] = useState('Rumah Hasil Scan Denah');
  const [widthM, setWidthM] = useState(8);
  const [lengthM, setLengthM] = useState(10);
  const [wallHeightM, setWallHeightM] = useState(3.2);
  const [sensitivity, setSensitivity] = useState(1.0);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [previewTool, setPreviewTool] = useState('delete');
  const [roofStyle, setRoofStyle] = useState('auto');
  const [whitePaintFinish, setWhitePaintFinish] = useState(true);
  const [includeAutoLamps, setIncludeAutoLamps] = useState(true);
  const [attachUnderlay, setAttachUnderlay] = useState(true);

  const [slots, setSlots] = useState([
    { levelId: 'L1', fileName: '', fileType: '', dataUrl: '', vectorText: '', scan: null },
  ]);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) setErrorMsg('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => setCommercialModal('floorplanScanner', false);

  const addFloorSlot = () => {
    if (slots.length >= 3) return;
    const nextIdx = slots.length;
    setSlots((prev) => [
      ...prev,
      { levelId: `L${nextIdx + 1}`, fileName: '', fileType: '', dataUrl: '', vectorText: '', scan: null },
    ]);
    setActiveSlotIdx(nextIdx);
  };

  const removeFloorSlot = (idx) => {
    if (idx === 0) return;
    setSlots((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, levelId: `L${i + 1}` })));
    setActiveSlotIdx((cur) => Math.max(0, Math.min(cur, slots.length - 2)));
  };

  const runScanOnSlot = async (slot, idx, overrideParams = {}) => {
    const w = overrideParams.widthM ?? widthM;
    const l = overrideParams.lengthM ?? lengthM;
    const h = overrideParams.wallHeightM ?? wallHeightM;
    const sens = overrideParams.sensitivity ?? sensitivity;

    if (slot.vectorText && /\.(dxf|svg)$/i.test(slot.fileName)) {
      return scanVectorFloorplan({
        text: slot.vectorText,
        fileName: slot.fileName,
        levelIndex: idx,
        widthM: w,
        lengthM: l,
        wallHeightM: h,
      });
    }
    if (slot.dataUrl) {
      return scanRasterFloorplan({
        dataUrl: slot.dataUrl,
        fileName: slot.fileName,
        levelIndex: idx,
        widthM: w,
        lengthM: l,
        wallHeightM: h,
        sensitivity: sens,
        rotationDeg: overrideParams.rotationDeg ?? rotationDeg,
      });
    }
    return null;
  };

  const handleUploadSlot = async (idx, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const lower = file.name.toLowerCase();
      let nextSlot;
      if (lower.endsWith('.dxf') || lower.endsWith('.svg')) {
        const text = await file.text();
        nextSlot = { levelId: `L${idx + 1}`, fileName: file.name, fileType: 'vector', dataUrl: '', vectorText: text, scan: null };
      } else if (lower.endsWith('.pdf')) {
        const pdfPng = await renderPdfFirstPageToDataUrl(file);
        nextSlot = { levelId: `L${idx + 1}`, fileName: file.name, fileType: 'raster', dataUrl: pdfPng, vectorText: '', scan: null };
      } else {
        const dataUrl = await readFileAsDataUrl(file);
        nextSlot = { levelId: `L${idx + 1}`, fileName: file.name, fileType: 'raster', dataUrl, vectorText: '', scan: null };
      }
      const scanned = await runScanOnSlot(nextSlot, idx);
      nextSlot.scan = scanned;
      setSlots((prev) => prev.map((s, i) => (i === idx ? nextSlot : s)));
      setActiveSlotIdx(idx);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memindai denah.');
    } finally {
      setBusy(false);
    }
  };

  const handleRescanAll = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const updated = [];
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (!s.dataUrl && !s.vectorText) {
          updated.push(s);
          continue;
        }
        const sc = await runScanOnSlot(s, i);
        updated.push({ ...s, scan: sc });
      }
      setSlots(updated);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memindai ulang denah.');
    } finally {
      setBusy(false);
    }
  };

  const handleBuild3D = () => {
    const lic = useBimStore.getState().licenseInfo;
    const entStatus = getOfflineAiEntitlement(lic);
    if (!entStatus.allowed) {
      setErrorMsg(entStatus.message);
      return;
    }
    const scannedFloors = slots.map((s) => s.scan).filter(Boolean);
    if (!scannedFloors.length) {
      setErrorMsg('Upload dan pindai minimal Denah L1 terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    try {
      const projectData = buildProjectFromScannedFloorplans({
        projectName: projectName.trim() || 'Rumah Hasil Scan Denah',
        floors: scannedFloors,
        wallHeightM,
        roofStyle,
        applyWhitePaintFinish: whitePaintFinish,
        includeAutoLamps,
      });

      const basePayload = buildFullProjectPayload({
        ...useBimStore.getState(),
        elements: projectData.elements,
        levels: projectData.levels,
        budgetConfig: {
          ...useBimStore.getState().budgetConfig,
          projectName: projectData.projectName,
          buildingLength: Number(lengthM),
          buildingWidth: Number(widthM),
          wallHeight: Number(wallHeightM),
          initialized: true,
        },
        activeLevel: 'L1',
        selectedId: null,
        selectedIds: [],
      });

      loadFullProjectState(basePayload, `Scan Denah 2D (${scannedFloors.length} Lantai)`);

      // Mount L1 image as transparent 2D underlay automatically so user can double check doors/windows!
      const l1 = slots[0];
      if (attachUnderlay && l1?.dataUrl) {
        updateTraceUnderlay({
          enabled: true,
          imageUrl: l1.dataUrl,
          fileName: l1.fileName || 'Denah L1',
          opacity: 0.38,
          widthMeters: Number(widthM),
          heightMeters: Number(lengthM),
          offsetX: 0,
          offsetZ: 0,
          rotationDeg: 0,
        });
      }

      setShowNewProjectModal(false);
      handleClose();
      setViewMode('split');
      setStatusMessage(
        `Scan Denah 2D selesai! ${scannedFloors.length} lantai (${projectData.elements.length} elemen BIM) dibangun otomatis 100% offline.`
      );
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal membangun 3D dari hasil scan denah.');
    }
  };

  const activeSlot = slots[activeSlotIdx] || slots[0];
  const readyCount = slots.filter((s) => s.scan).length;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-slate-900 border border-emerald-500/50 shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-cyan-950/60 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
              <ScanLine size={19} className="text-emerald-300" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                PR4Y Smart Offline Denah 2D Scanner
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/40 text-[9px] font-black text-emerald-200">
                  100% OFFLINE
                </span>
              </h2>
              <p className="text-[10.5px] text-slate-300">
                Pindai gambar denah (.PNG/.JPG/.WEBP) atau vektor (.DXF/.SVG) multi-lantai L1/L2/L3 → langsung bangun 3D + RAB!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3.5 text-xs">
          {/* Top Calibration Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="col-span-2 sm:col-span-2">
              <label className="text-[10px] text-slate-400 block mb-1">Nama Proyek</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Ruler size={10} className="text-emerald-400" /> Lebar X (m)
              </label>
              <input
                type="number"
                step="0.5"
                min="3"
                max="60"
                value={widthM}
                onChange={(e) => setWidthM(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Ruler size={10} className="text-cyan-400" /> Panjang Z (m)
              </label>
              <input
                type="number"
                step="0.5"
                min="3"
                max="60"
                value={lengthM}
                onChange={(e) => setLengthM(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Layers size={10} className="text-amber-400" /> Tinggi/Lt (m)
              </label>
              <input
                type="number"
                step="0.1"
                min="2.6"
                max="5.5"
                value={wallHeightM}
                onChange={(e) => setWallHeightM(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
              />
            </div>
          </div>

          {/* Multi-floor upload slots (L1, L2, L3) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                <Layers size={13} /> Slot Denah Multi-Lantai ({slots.length}/3)
              </div>
              <div className="flex items-center gap-2">
                {slots.some((s) => s.dataUrl || s.vectorText) && (
                  <button
                    type="button"
                    onClick={handleRescanAll}
                    disabled={busy}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold text-[10.5px] flex items-center gap-1"
                  >
                    {busy ? <Loader2 size={11} className="animate-spin" /> : <ScanLine size={11} />}
                    Pindai Ulang Skala
                  </button>
                )}
                {slots.length < 3 && (
                  <button
                    type="button"
                    onClick={addFloorSlot}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white font-bold text-[10.5px] flex items-center gap-1"
                  >
                    <Plus size={11} /> {slots.length === 1 ? 'Tambah Lantai 2' : 'Tambah Lantai 3'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {slots.map((slot, idx) => (
                <div
                  key={slot.levelId}
                  onClick={() => setActiveSlotIdx(idx)}
                  className={`p-2.5 rounded-xl border cursor-pointer transition space-y-2 ${
                    activeSlotIdx === idx
                      ? 'bg-emerald-950/35 border-emerald-400/70'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Home size={12} className="text-emerald-400" />
                      Denah {slot.levelId} {idx === 0 ? '(Wajib)' : '(Opsional)'}
                    </span>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFloorSlot(idx);
                        }}
                        className="p-1 rounded hover:bg-rose-900/50 text-rose-300"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {slot.fileName || 'Belum ada file'}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 text-center px-2 py-1 rounded-lg bg-slate-800 hover:bg-emerald-600 text-[10px] font-bold text-white cursor-pointer flex items-center justify-center gap-1 transition"
                    >
                      <Upload size={11} /> {slot.fileName ? 'Ganti File' : 'Upload Denah'}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.svg,.dxf,.pdf"
                        className="hidden"
                        onChange={(e) => handleUploadSlot(idx, e)}
                      />
                    </label>
                    {slot.scan && (
                      <span className="px-1.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold flex items-center gap-0.5">
                        <CheckCircle2 size={10} /> {slot.scan.stats?.wallCount}W
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Scan Verification Preview + Direct Correction Editor */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                <Eye size={13} className="text-cyan-400" /> Preview &amp; Koreksi — {activeSlot?.levelId}
                {activeSlot?.scan?.detectedRoofStyle && (
                  <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 text-[9px] font-mono">
                    Auto Atap: {activeSlot.scan.detectedRoofStyle.toUpperCase()}
                  </span>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                <div className="flex items-center gap-1">
                  <span className="text-slate-400">Rotasi {rotationDeg}°</span>
                  {[-90, 0, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRotationDeg(d)}
                      className={`px-1.5 py-0.5 rounded border text-[9px] ${rotationDeg === d ? 'bg-cyan-600/40 border-cyan-400 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'}`}
                    >
                      {d > 0 ? `+${d}°` : `${d}°`}
                    </button>
                  ))}
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={1}
                    value={rotationDeg >= -15 && rotationDeg <= 15 ? rotationDeg : 0}
                    onChange={(e) => setRotationDeg(Number(e.target.value))}
                    className="w-16 accent-cyan-400"
                    title="Auto-deskew halus (-15° s/d +15°)"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-slate-400">Sensitivitas: {sensitivity.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0.65}
                    max={1.3}
                    step={0.05}
                    value={sensitivity}
                    onChange={(e) => setSensitivity(Number(e.target.value))}
                    className="w-20 accent-emerald-400"
                  />
                </div>
              </div>
            </div>

            {/* Interactive editor toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              {[
                { id: 'delete', label: 'Klik Hapus Garis' },
                { id: 'addWall', label: '+ Tambah Dinding (2 Klik)' },
                { id: 'addDoor', label: '+ Pintu di Dinding' },
                { id: 'addWindow', label: '+ Jendela di Dinding' },
              ].map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setPreviewTool(tb.id)}
                  className={`px-2 py-0.5 rounded border font-bold ${
                    previewTool === tb.id
                      ? 'bg-emerald-600/40 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            <FloorPreviewOverlay
              scan={activeSlot?.scan}
              editTool={previewTool}
              onDeleteWall={(wIdx) => {
                setSlots((prev) =>
                  prev.map((s, si) => {
                    if (si !== activeSlotIdx || !s.scan) return s;
                    const nextWalls = s.scan.walls.filter((_, idx) => idx !== wIdx);
                    const nextOpenings = s.scan.openings
                      .filter((o) => o.wallIdx !== wIdx)
                      .map((o) => (o.wallIdx > wIdx ? { ...o, wallIdx: o.wallIdx - 1 } : o));
                    return {
                      ...s,
                      scan: {
                        ...s.scan,
                        walls: nextWalls,
                        openings: nextOpenings,
                        stats: {
                          ...s.scan.stats,
                          wallCount: nextWalls.length,
                          doorCount: nextOpenings.filter((o) => o.kind === 'door').length,
                          windowCount: nextOpenings.filter((o) => o.kind === 'window').length,
                        },
                      },
                    };
                  })
                );
              }}
              onDeleteOpening={(oIdx) => {
                setSlots((prev) =>
                  prev.map((s, si) => {
                    if (si !== activeSlotIdx || !s.scan) return s;
                    const nextOpenings = s.scan.openings.filter((_, idx) => idx !== oIdx);
                    return {
                      ...s,
                      scan: {
                        ...s.scan,
                        openings: nextOpenings,
                        stats: {
                          ...s.scan.stats,
                          doorCount: nextOpenings.filter((o) => o.kind === 'door').length,
                          windowCount: nextOpenings.filter((o) => o.kind === 'window').length,
                        },
                      },
                    };
                  })
                );
              }}
              onAddWall={(p1, p2) => {
                const isH = Math.abs(p2[0] - p1[0]) >= Math.abs(p2[1] - p1[1]);
                const dx = Math.abs(p2[0] - p1[0]);
                const dz = Math.abs(p2[1] - p1[1]);
                const isDiag = dx > 0.5 && dz > 0.5 && Math.min(dx, dz) / Math.max(dx, dz) > 0.35;
                const wl = isDiag
                  ? { x1: p1[0], z1: p1[1], x2: p2[0], z2: p2[1], orientation: 'd', length: Number(Math.hypot(dx, dz).toFixed(2)), thickness: 0.18 }
                  : isH
                  ? { x1: Math.min(p1[0], p2[0]), z1: (p1[1] + p2[1]) * 0.5, x2: Math.max(p1[0], p2[0]), z2: (p1[1] + p2[1]) * 0.5, orientation: 'h', length: Number(dx.toFixed(2)), thickness: 0.18 }
                  : { x1: (p1[0] + p2[0]) * 0.5, z1: Math.min(p1[1], p2[1]), x2: (p1[0] + p2[0]) * 0.5, z2: Math.max(p1[1], p2[1]), orientation: 'v', length: Number(dz.toFixed(2)), thickness: 0.18 };
                setSlots((prev) =>
                  prev.map((s, si) => {
                    if (si !== activeSlotIdx || !s.scan) return s;
                    const nextWalls = [...s.scan.walls, wl];
                    return { ...s, scan: { ...s.scan, walls: nextWalls, stats: { ...s.scan.stats, wallCount: nextWalls.length } } };
                  })
                );
              }}
              onAddOpening={(wallIdx, kind, off) => {
                setSlots((prev) =>
                  prev.map((s, si) => {
                    if (si !== activeSlotIdx || !s.scan) return s;
                    const wl = s.scan.walls[wallIdx];
                    if (!wl) return s;
                    const clampedOff = Math.max(-wl.length * 0.4, Math.min(wl.length * 0.4, off));
                    const nextOpenings = [...s.scan.openings, { wallIdx, kind, offsetAlongWall: Number(clampedOff.toFixed(2)), width: kind === 'door' ? 1.0 : 1.3 }];
                    return {
                      ...s,
                      scan: {
                        ...s.scan,
                        openings: nextOpenings,
                        stats: {
                          ...s.scan.stats,
                          doorCount: nextOpenings.filter((o) => o.kind === 'door').length,
                          windowCount: nextOpenings.filter((o) => o.kind === 'window').length,
                        },
                      },
                    };
                  })
                );
              }}
            />
          </div>

          {/* Options row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-950/75 border border-slate-800">
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Gaya Atap Otomatis</label>
              <select
                value={roofStyle}
                onChange={(e) => setRoofStyle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
              >
                {ROOF_CHOICES.map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-center gap-1.5 text-[10.5px]">
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-200">
                <input
                  type="checkbox"
                  checked={whitePaintFinish}
                  onChange={(e) => setWhitePaintFinish(e.target.checked)}
                  className="accent-emerald-400"
                />
                Default dinding putih (full acian &amp; cat)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-200">
                <input
                  type="checkbox"
                  checked={includeAutoLamps}
                  onChange={(e) => setIncludeAutoLamps(e.target.checked)}
                  className="accent-amber-400"
                />
                Pasang lampu glow otomatis di setiap lantai
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-cyan-200">
                <input
                  type="checkbox"
                  checked={attachUnderlay}
                  onChange={(e) => setAttachUnderlay(e.target.checked)}
                  className="accent-cyan-400"
                />
                Tempel gambar denah L1 sebagai underlay transparan di 2D Plan
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/60 text-rose-200 text-[11px] flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="text-[10.5px] text-slate-400">
            {readyCount > 0
              ? `${readyCount} lantai siap dibangun otomatis • Tangga & lubang void lantai atas otomatis aktif.`
              : 'Upload file denah .PNG/.JPG/.WEBP/.DXF/.SVG untuk memulai pemindaian.'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleBuild3D}
              disabled={readyCount === 0 || busy}
              className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles size={14} /> Bangun 3D Otomatis
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
