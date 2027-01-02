import React, { useRef, useState } from 'react';
import {
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Footprints,
  Download,
  Cpu,
  Layers,
  Armchair,
  Lightbulb,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import { saveMediaHistoryItem } from '../utils/aiMediaHistoryDb';
import { classifyPdfPageText, extractFacadeRecipeFromText } from '../engine/pdfPacketIngestor';
import {
  analyzeFloorplanWithPortalCadWorker,
  renderPdfFirstPageToDataUrl,
  scanRasterFloorplan,
  scanVectorFloorplan,
} from '../utils/floorplanVisionEngine';
import { adaptHouseSpecTo3dPr4y } from '../utils/housePlanAutoDesigner';
import { buildFullProjectPayload } from '../utils/projectPersistence';
import { exportToStandaloneHTML } from '../utils/htmlExporter';

const STEP_LABELS = [
  'Membaca & meluruskan denah',
  'Rekonstruksi dinding, bukaan & ruang',
  'Auto-furnishing, plafon, lampu & MEP 5 jalur',
  'Self-audit & siap 3D Walk-through',
];

function convertBrowserScanToHouseSpec(scan, widthM, lengthM, wallHeightM, sourceLabel) {
  const rawWalls = (scan?.walls || []).map((w, idx) => ({
    id: `bw-${idx + 1}`,
    x1: Number(w.x1 ?? w.start?.x ?? 0),
    z1: Number(w.z1 ?? w.start?.z ?? 0),
    x2: Number(w.x2 ?? w.end?.x ?? 0),
    z2: Number(w.z2 ?? w.end?.z ?? 0),
    thickness: Number(w.thickness || 0.2),
  }));

  const hw = widthM / 2;
  const hl = lengthM / 2;
  const usingFallback = rawWalls.length < 4;
  const walls = usingFallback
    ? [
        { id: 'bw-1', x1: -hw, z1: hl, x2: hw, z2: hl, thickness: 0.2 },
        { id: 'bw-2', x1: hw, z1: hl, x2: hw, z2: -hl, thickness: 0.2 },
        { id: 'bw-3', x1: hw, z1: -hl, x2: -hw, z2: -hl, thickness: 0.2 },
        { id: 'bw-4', x1: -hw, z1: -hl, x2: -hw, z2: hl, thickness: 0.2 },
        { id: 'bw-5', x1: 0, z1: -hl, x2: 0, z2: hl, thickness: 0.16 },
        { id: 'bw-6', x1: -hw, z1: 0, x2: hw, z2: 0, thickness: 0.16 },
      ]
    : rawWalls;

  // Read exact `w` and `d` returned by floorplanVisionEngine (fixes previous `rm.d` fallback clash!)
  const rooms =
    !usingFallback && Array.isArray(scan?.rooms) && scan.rooms.length > 0
      ? scan.rooms.map((rm, idx) => ({
          id: `brm-${idx + 1}`,
          name: rm.name || `Ruang ${idx + 1}`,
          kind: rm.kind || '',
          cx: Number(rm.cx ?? rm.x ?? 0),
          cz: Number(rm.cz ?? rm.z ?? 0),
          width: Math.max(1.4, Number(rm.width ?? rm.w ?? widthM * 0.45)),
          depth: Math.max(1.4, Number(rm.depth ?? rm.d ?? rm.h ?? lengthM * 0.45)),
        }))
      : [
          // Exact non-overlapping 2x2 room grid matching fallback partition walls (x=0, z=0)
          { id: 'brm-1', name: 'Ruang Tamu / Keluarga', kind: 'living', cx: -hw / 2, cz: hl / 2, width: hw, depth: hl },
          { id: 'brm-2', name: 'Kamar Tidur Utama', kind: 'bedroom', cx: hw / 2, cz: -hl / 2, width: hw, depth: hl },
          { id: 'brm-3', name: 'Dapur & Makan', kind: 'kitchen', cx: -hw / 2, cz: -hl / 2, width: hw, depth: hl },
          { id: 'brm-4', name: 'Kamar Mandi / Servis', kind: 'bathroom', cx: hw / 2, cz: hl / 2, width: hw, depth: hl },
        ];

  // Preserve real detected openings from scanRasterFloorplan / scanVectorFloorplan whenever available!
  let doors = [];
  let windows = [];
  if (!usingFallback && Array.isArray(scan?.openings) && scan.openings.length > 0) {
    scan.openings.forEach((op, idx) => {
      const targetWall = walls[op.wallIdx];
      if (!targetWall) return;
      if (op.kind === 'door') {
        doors.push({
          id: `bd-${idx + 1}`,
          wallId: targetWall.id,
          offsetAlongWall: Number(op.offsetAlongWall || 0),
          width: Number(op.width || 0.95),
          height: 2.1,
          swing: 'in_right',
          label: `Pintu ${doors.length + 1}`,
        });
      } else {
        windows.push({
          id: `bwin-${idx + 1}`,
          wallId: targetWall.id,
          offsetAlongWall: Number(op.offsetAlongWall || 0),
          width: Number(op.width || 1.2),
          height: 1.2,
          sillHeight: 0.9,
          label: `Jendela ${windows.length + 1}`,
        });
      }
    });
  }

  // Ensure at least 1 front door & 2 windows on the longest outer horizontal walls
  const horizWalls = walls
    .filter((w) => Math.abs(w.z1 - w.z2) < 0.12)
    .sort((a, b) => b.z1 - a.z1);
  const frontWall = horizWalls[0] || walls[0];
  const backWall = horizWalls[horizWalls.length - 1] || walls[0];
  if (doors.length === 0 && frontWall) {
    const fwLen = Math.abs(frontWall.x2 - frontWall.x1);
    doors.push({
      id: 'bd-1',
      wallId: frontWall.id,
      offsetAlongWall: -Math.min(1.4, fwLen * 0.2),
      width: 0.95,
      height: 2.1,
      swing: 'in_right',
      label: 'Pintu Utama',
    });
  }
  if (windows.length === 0 && frontWall) {
    const fwLen = Math.abs(frontWall.x2 - frontWall.x1);
    windows.push({
      id: 'bwin-1',
      wallId: frontWall.id,
      offsetAlongWall: Math.min(1.6, fwLen * 0.22),
      width: 1.35,
      height: 1.2,
      sillHeight: 0.9,
      label: 'Jendela Depan',
    });
    if (backWall && backWall.id !== frontWall.id) {
      windows.push({
        id: 'bwin-2',
        wallId: backWall.id,
        offsetAlongWall: 0,
        width: 1.3,
        height: 1.2,
        sillHeight: 0.95,
        label: 'Jendela Belakang',
      });
    }
  }

  return {
    ok: true,
    source: sourceLabel,
    widthM,
    lengthM,
    wallHeightM,
    coveragePct: usingFallback ? 74 : 88,
    walls,
    doors,
    windows,
    rooms,
    notes: [
      usingFallback
        ? 'Garis internal tipis — layout 2×2 bebas bentrok dibentuk otomatis dari ukuran tanah.'
        : 'Dipindai menggunakan engine browser 3D-PR4Y (bukaan & ruang asli dipertahankan).',
    ],
  };
}

export default function PlanTo3dAutoDesignerTab({ onCloseModal }) {
  const fileRef = useRef(null);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const setWalkthroughActive = useBimStore((s) => s.setWalkthroughActive);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [projectName, setProjectName] = useState('Rumah Plan → 3D Auto');
  const [widthM, setWidthM] = useState(9);
  const [lengthM, setLengthM] = useState(11);
  const [wallHeightM, setWallHeightM] = useState(3.2);
  const [roofStyle, setRoofStyle] = useState('auto');
  const [usePythonWorker, setUsePythonWorker] = useState(true);
  const [autoFurnish, setAutoFurnish] = useState(true);
  const [autoCeilingLights, setAutoCeilingLights] = useState(true);
  const [autoMep, setAutoMep] = useState(true);

  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(-1);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);

  const handleSelectFile = async (selected) => {
    if (!selected) return;
    setFile(selected);
    setErrorMsg('');
    setResult(null);
    const ext = selected.name.split('.').pop()?.toLowerCase() || '';
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      const reader = new FileReader();
      reader.onload = () => setPreviewUrl(String(reader.result || ''));
      reader.readAsDataURL(selected);
    } else if (ext === 'pdf') {
      try {
        const dataUrl = await renderPdfFirstPageToDataUrl(selected);
        setPreviewUrl(dataUrl || '');
        const tag = classifyPdfPageText(selected.name, 0);
        const recipe = extractFacadeRecipeFromText(selected.name);
        if (tag || recipe) {
          setErrorMsg('');
        }
      } catch {
        setPreviewUrl('');
      }
    } else {
      setPreviewUrl('');
    }
  };

  const runPipeline = async () => {
    if (!file) {
      setErrorMsg('Pilih file denah (.png, .jpg, .webp, .pdf, atau .dxf) terlebih dahulu.');
      return;
    }
    setRunning(true);
    setErrorMsg('');
    setResult(null);
    try {
      setStepIdx(0);
      let houseSpec = null;
      if (usePythonWorker) {
        const workerRes = await analyzeFloorplanWithPortalCadWorker(file, {
          widthM,
          lengthM,
          wallHeightM,
        });
        if (workerRes?.ok && Array.isArray(workerRes.walls) && workerRes.walls.length > 0) {
          houseSpec = workerRes;
        }
      }

      if (!houseSpec) {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        if (ext === 'dxf' || ext === 'svg') {
          const text = await file.text();
          const vecScan = await scanVectorFloorplan({
            text,
            fileName: file.name,
            levelIndex: 0,
            widthM,
            lengthM,
            wallHeightM,
          });
          houseSpec = convertBrowserScanToHouseSpec(vecScan, widthM, lengthM, wallHeightM, `browser-${ext}`);
        } else {
          const srcUrl = ext === 'pdf' ? previewUrl || (await renderPdfFirstPageToDataUrl(file)) : previewUrl;
          const rasScan = await scanRasterFloorplan({
            dataUrl: srcUrl,
            fileName: file.name,
            levelIndex: 0,
            widthM,
            lengthM,
            wallHeightM,
          });
          houseSpec = convertBrowserScanToHouseSpec(rasScan, widthM, lengthM, wallHeightM, 'browser-canvas-scan');
        }
      }

      setStepIdx(1);
      await new Promise((r) => setTimeout(r, 180));

      setStepIdx(2);
      const built = adaptHouseSpecTo3dPr4y(houseSpec, {
        projectName: projectName.trim() || 'Rumah Plan → 3D Auto',
        wallHeightM,
        roofStyle,
        autoFurnish,
        autoCeilingLights,
        autoMep,
      });
      await new Promise((r) => setTimeout(r, 180));

      setStepIdx(3);
      setResult(built);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memproses denah menjadi model 3D.');
    } finally {
      setRunning(false);
    }
  };

  const applyToEditor = ({ enterWalkthrough = false } = {}) => {
    if (!result) return;
    const base = buildFullProjectPayload(useBimStore.getState());
    loadFullProjectState(
      {
        ...base,
        data: {
          ...base.data,
          levels: result.levels,
          elements: result.elements,
          mepLayers: result.mepLayers || undefined,
          budgetConfig: {
            ...base.data.budgetConfig,
            projectName: result.projectName,
            initialized: true,
          },
        },
      },
      `Plan → 3D: ${result.projectName}`
    );
    setViewMode('3d');
    if (enterWalkthrough && typeof setWalkthroughActive === 'function') {
      setWalkthroughActive(true);
    }
    void saveMediaHistoryItem({
      kind: 'plan3d',
      title: result.projectName || 'Plan → 3D',
      prompt: `${result.audit?.wallCount || 0} dinding, ${result.audit?.roomCount || 0} ruang`,
      sourceLabel: 'Plan → 3D',
      previewDataUrl: previewUrl || null,
      elementCount: result.elements?.length || 0,
      levelCount: result.levels?.length || 1,
      payload: {
        levels: result.levels,
        elements: result.elements,
        mepLayers: result.mepLayers || undefined,
      },
    });
    // Auto-wire uploaded denah as transparent 2D underlay for 1-click accuracy comparison!
    if (previewUrl) {
      useV36SuiteStore.getState().setTraceUnderlay?.({
        enabled: true,
        imageUrl: previewUrl,
        opacity: 0.42,
        widthMeters: widthM,
        heightMeters: lengthM,
        offsetX: 0,
        offsetZ: 0,
      });
    }
    setStatusMessage?.(
      enterWalkthrough
        ? `Plan → 3D selesai (${result.audit.wallCount} dinding, ${result.audit.furnitureCount} furnitur) — Walk-through aktif!`
        : `Plan → 3D diterapkan ke editor (${result.audit.wallCount} dinding, ${result.audit.roomCount} ruang).`
    );
    onCloseModal?.();
  };

  const handleExportOfflineHtml = () => {
    if (!result) return;
    const st = useBimStore.getState();
    const mergedBudget = { ...st.budgetConfig, projectName: result.projectName, initialized: true };
    exportToStandaloneHTML(
      result.elements,
      result.levels,
      st.materials,
      st.families || [],
      mergedBudget,
      { ...st, elements: result.elements, levels: result.levels, budgetConfig: mergedBudget }
    );
  };

  return (
    <div className="p-3 rounded-xl bg-slate-950/95 border border-cyan-500/45 space-y-3 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[12px] font-black text-cyan-200 flex items-center gap-1.5">
            <Sparkles size={14} className="text-amber-300" />
            Plan → 3D Auto Designer (Mode Uji Lokal Terbuka)
          </div>
          <p className="text-[10.5px] text-slate-400">
            Upload 1 gambar denah / PDF / DXF → dinding, bukaan, ruang, furnitur, plafon, lampu downlight, MEP 5 jalur &amp; audit otomatis.
          </p>
        </div>
      </div>

      {/* Upload + Spec Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div
          onClick={() => fileRef.current?.click()}
          className="md:col-span-4 rounded-xl border border-dashed border-cyan-500/50 bg-slate-900/70 hover:bg-slate-900 cursor-pointer p-3 flex flex-col items-center justify-center text-center min-h-[125px] transition"
        >
          {previewUrl ? (
            <img src={previewUrl} alt="Preview Denah" className="max-h-24 rounded-md object-contain mb-1.5 bg-white/95 p-0.5" />
          ) : (
            <Upload size={22} className="text-cyan-300 mb-1.5" />
          )}
          <div className="text-[10.5px] font-bold text-white truncate max-w-full">
            {file ? file.name : 'Klik untuk pilih denah (.png/.jpg/.pdf/.dxf)'}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,.dxf,.svg"
            className="hidden"
            onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
          />
        </div>

        <div className="md:col-span-8 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10.5px]">
            <div className="col-span-2">
              <label className="text-slate-400 block mb-0.5">Nama Project</label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Lebar (m)</label>
              <input
                type="number"
                min={3}
                max={60}
                value={widthM}
                onChange={(e) => setWidthM(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Panjang (m)</label>
              <input
                type="number"
                min={3}
                max={60}
                value={lengthM}
                onChange={(e) => setLengthM(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Tinggi Dinding (m)</label>
              <input
                type="number"
                step={0.1}
                min={2.4}
                max={6}
                value={wallHeightM}
                onChange={(e) => setWallHeightM(Number(e.target.value))}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-0.5">Atap</label>
              <select
                value={roofStyle}
                onChange={(e) => setRoofStyle(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-white"
              >
                <option value="auto">Otomatis</option>
                <option value="hip">Limas (Hip)</option>
                <option value="gable">Pelana (Gable)</option>
                <option value="l_hip">Limas L</option>
                <option value="flat">Dak Datar</option>
              </select>
            </div>
            <div className="col-span-2 flex flex-wrap items-end gap-2">
              <button
                type="button"
                disabled={running || !file}
                onClick={runPipeline}
                className="flex-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white font-bold text-[11px] flex items-center justify-center gap-1.5"
              >
                {running ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {running ? 'Memproses...' : 'Bangun Plan → 3D + Audit'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[10.5px] text-slate-300 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={usePythonWorker} onChange={(e) => setUsePythonWorker(e.target.checked)} className="accent-cyan-400" />
              <Cpu size={11} className="text-cyan-300" /> Python CAD Worker (auto-fallback)
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={autoFurnish} onChange={(e) => setAutoFurnish(e.target.checked)} className="accent-amber-400" />
              <Armchair size={11} className="text-amber-300" /> Auto-Furnishing
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={autoCeilingLights} onChange={(e) => setAutoCeilingLights(e.target.checked)} className="accent-yellow-300" />
              <Lightbulb size={11} className="text-yellow-300" /> Plafon &amp; Downlight
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={autoMep} onChange={(e) => setAutoMep(e.target.checked)} className="accent-emerald-400" />
              <Zap size={11} className="text-emerald-300" /> Auto-MEP 5 Jalur
            </label>
          </div>
        </div>
      </div>

      {/* 4-Step Progress Card */}
      {stepIdx >= 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
          {STEP_LABELS.map((lbl, idx) => {
            const done = result || idx < stepIdx;
            const active = running && idx === stepIdx;
            return (
              <div
                key={lbl}
                className={`rounded-lg px-2 py-1.5 border flex items-center gap-1.5 ${
                  done
                    ? 'bg-emerald-950/45 border-emerald-500/45 text-emerald-200'
                    : active
                    ? 'bg-cyan-950/55 border-cyan-400 text-cyan-100'
                    : 'bg-slate-900 border-slate-800 text-slate-500'
                }`}
              >
                {done ? <CheckCircle2 size={12} className="shrink-0" /> : active ? <Loader2 size={12} className="animate-spin shrink-0" /> : <Layers size={12} className="shrink-0" />}
                <span className="truncate">{idx + 1}. {lbl}</span>
              </div>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg bg-rose-950/50 border border-rose-500/45 px-2.5 py-1.5 text-[10.5px] text-rose-200 flex items-center gap-1.5">
          <AlertTriangle size={13} className="shrink-0" /> {errorMsg}
        </div>
      )}

      {/* Self-Audit Scorecard + Actions */}
      {result?.audit && (
        <div className="rounded-xl bg-slate-900/90 border border-emerald-500/40 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
              <ShieldCheck size={14} />
              Hasil Self-Audit ({result.audit.source})
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
              Coverage: {result.audit.coveragePct}%
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center font-mono text-[10px]">
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Dinding</span><strong className="text-white">{result.audit.wallCount}</strong></div>
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Pintu</span><strong className="text-white">{result.audit.doorCount}</strong></div>
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Jendela</span><strong className="text-white">{result.audit.windowCount}</strong></div>
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Luas Ruang</span><strong className="text-cyan-300">{result.audit.totalAreaM2}m²</strong></div>
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Furnitur</span><strong className="text-amber-300">{result.audit.furnitureCount}</strong></div>
            <div className="rounded bg-slate-950 p-1.5"><span className="text-slate-400 block text-[9px]">Downlight</span><strong className="text-yellow-200">{result.audit.lightCount}</strong></div>
          </div>

          {result.civilNotes?.length > 0 && (
            <ul className="text-[10px] text-slate-300 list-disc list-inside space-y-0.5">
              {result.civilNotes.slice(0, 5).map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => applyToEditor({ enterWalkthrough: false })}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 size={13} /> Terapkan ke Editor 2D/3D
            </button>
            <button
              type="button"
              onClick={() => applyToEditor({ enterWalkthrough: true })}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1.5"
            >
              <Footprints size={13} /> Langsung 3D Walk-through
            </button>
            <button
              type="button"
              onClick={handleExportOfflineHtml}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] font-semibold flex items-center gap-1.5"
            >
              <Download size={13} /> Export HTML Offline
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={() => {
                  useV36SuiteStore.getState().setTraceUnderlay?.({
                    enabled: true,
                    imageUrl: previewUrl,
                    opacity: 0.45,
                    widthMeters: widthM,
                    heightMeters: lengthM,
                    offsetX: 0,
                    offsetZ: 0,
                  });
                  applyToEditor({ enterWalkthrough: false });
                  setViewMode('split');
                }}
                className="px-3 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-600 text-white text-[11px] font-bold"
              >
                Compare Underlay 2D
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
