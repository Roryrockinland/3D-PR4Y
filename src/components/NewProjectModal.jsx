import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, Wallet, Calculator, ShieldCheck, Layers,
  X, CheckCircle2, Sparkles, FolderOpen, History, Ruler, Grid2x2, Upload, Loader2, Trash2, Download, Box, ScanLine
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import BrandLogo3DPr4y from './BrandLogo3DPr4y';
import LanguageSwitcher from './LanguageSwitcher';
import { readProjectAutoBackup } from '../utils/projectPersistence';
import { listRecentGalleryProjects, deleteProjectFromDb, saveAutoSaveSnapshot } from '../utils/indexedDbStorage';
import { render2dPlanThumbDataUrl, capture3dThumbDataUrl, formatRelativeTimeId } from '../utils/projectThumbnails';
import { SUPPORTED_IMPORT_FORMATS, SUPPORTED_IMPORT_ACCEPT } from '../utils/universalProjectImporter';
import LandBlueprintEditor from './LandBlueprintEditor';
import { createDefaultSiteConfig } from '../engine/siteLandEngine';

const BUDGET_PRESETS = [
  { label: 'Rp 50 Jt', value: 50000000 },
  { label: 'Rp 100 Jt', value: 100000000 },
  { label: 'Rp 150 Jt', value: 150000000 },
  { label: 'Rp 250 Jt', value: 250000000 },
  { label: 'Rp 500 Jt', value: 500000000 },
];

const BUILDING_SIZE_PRESETS = [
  { label: '6×5m (Tipe 30)', length: 6, width: 5 },
  { label: '6×6m (Tipe 36)', length: 6, width: 6 },
  { label: '7.5×6m (Tipe 45)', length: 7.5, width: 6 },
  { label: '8×6m (Tipe 48)', length: 8, width: 6 },
  { label: '10×7m (Tipe 70)', length: 10, width: 7 },
  { label: '12×8m (Tipe 96)', length: 12, width: 8 },
  { label: '15×10m (Tipe 150)', length: 15, width: 10 },
];

export default function NewProjectModal() {
  const show = useBimStore((s) => s.showNewProjectModal);
  const setShow = useBimStore((s) => s.setShowNewProjectModal);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const elements = useBimStore((s) => s.elements);
  const storeRenderQuality = useBimStore((s) => s.renderQualityMode);
  const startNewProject = useBimStore((s) => s.startNewProject);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const importAnyProjectFileAction = useBimStore((s) => s.importAnyProjectFileAction);
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);

  const [projectName, setProjectName] = useState(budgetConfig.projectName || '3D-PR4Y Project 01');
  const [selectedMode, setSelectedMode] = useState(budgetConfig.mode || 'capped');
  const [maxBudget, setMaxBudget] = useState(budgetConfig.maxBudget || 100000000);
  const [strictLock, setStrictLock] = useState(budgetConfig.strictLock ?? true);
  const [autoDowngradeMaterial, setAutoDowngradeMaterial] = useState(budgetConfig.autoDowngradeMaterial ?? true);
  const [starterTemplate, setStarterTemplate] = useState('house'); // 'house' | 'slab' | 'blank'
  const [buildingLength, setBuildingLength] = useState(budgetConfig.buildingLength || 8);
  const [buildingWidth, setBuildingWidth] = useState(budgetConfig.buildingWidth || 6);
  const [wallHeight, setWallHeight] = useState(budgetConfig.wallHeight || 3.5);
  const [siteConfig, setSiteConfig] = useState(() =>
    budgetConfig.siteConfig
      ? createDefaultSiteConfig(budgetConfig.siteConfig)
      : createDefaultSiteConfig({
          widthM: Math.max(12, (Number(budgetConfig.buildingLength) || 8) + 4),
          depthM: Math.max(15, (Number(budgetConfig.buildingWidth) || 6) + 6),
          roadSide: 'south',
          roadWidthM: 5,
        })
  );
  const [renderQualityMode, setRenderQualityMode] = useState(storeRenderQuality || 'standard');
  const [confirmedOverwrite, setConfirmedOverwrite] = useState(!budgetConfig.initialized);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [loadErrorMsg, setLoadErrorMsg] = useState('');
  const [recentProjects, setRecentProjects] = useState([]);
  const [thumbViewModes, setThumbViewModes] = useState({}); // { [id]: '3d' | '2d' }

  useEffect(() => {
    if (!show) return;
    let alive = true;
    listRecentGalleryProjects(6).then((rows) => {
      if (!alive) return;
      setRecentProjects(rows);
    });
    return () => {
      alive = false;
    };
  }, [show]);

  if (!show) return null;

  const parsedL = Math.max(3, Math.min(60, parseFloat(buildingLength) || 8));
  const parsedW = Math.max(3, Math.min(60, parseFloat(buildingWidth) || 6));
  const parsedH = Math.max(2.4, Math.min(6.0, parseFloat(wallHeight) || 3.5));
  const footprintArea = Number((parsedL * parsedW).toFixed(1));

  // Skala proporsi mini blueprint preview (di dalam box 116×72)
  const previewScale = Math.min(86 / parsedL, 48 / parsedW);
  const rectW = Math.max(18, parsedL * previewScale);
  const rectH = Math.max(14, parsedW * previewScale);

  const autoBackup = readProjectAutoBackup();
  const processUploadedProjectFile = async (file) => {
    if (!file) return;
    setIsLoadingFile(true);
    setLoadErrorMsg('');
    try {
      const res = await importAnyProjectFileAction(file);
      if (!res?.ok) {
        setLoadErrorMsg(res?.error || 'Gagal membaca file project.');
      }
    } catch (err) {
      setLoadErrorMsg(err?.message || 'Gagal membaca file project.');
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleLoadFromSplash = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await processUploadedProjectFile(file);
  };

  const handleDropProjectFile = async (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) await processUploadedProjectFile(file);
  };

  const isReplacingActive = budgetConfig.initialized && elements.length > 0;
  const canSubmit = !isReplacingActive || confirmedOverwrite;

  const handleStart = async () => {
    if (!canSubmit) return;
    // Save current active project into a recovery slot before resetting canvas!
    if (isReplacingActive) {
      const curState = useBimStore.getState();
      const thumb2d = render2dPlanThumbDataUrl(curState.elements);
      const thumb3d = await capture3dThumbDataUrl().catch(() => '');
      await saveAutoSaveSnapshot(curState, { thumb3d, thumb2d }, 'before_new').catch(() => {});
    }
    startNewProject({
      projectName,
      mode: selectedMode,
      maxBudget: Number(maxBudget) || 100000000,
      strictLock,
      autoDowngradeMaterial,
      starterTemplate,
      buildingLength: parsedL,
      buildingWidth: parsedW,
      wallHeight: parsedH,
      siteConfig,
      renderQualityMode,
    });
  };

  const handleOpenRecent = (rec) => {
    if (!rec?.data) return;
    loadFullProjectState(
      {
        format: '3D-PR4Y-PROJECT',
        version: '16.0',
        savedAt: rec.updatedAt,
        summary: {
          projectName: rec.name,
          elementCount: rec.elementCount,
        },
        data: rec.data,
      },
      rec.isAutoSave ? 'Auto-Save Terakhir' : rec.name
    );
  };

  const handleDeleteRecent = async (id) => {
    await deleteProjectFromDb(id).catch(() => {});
    setRecentProjects((prev) => prev.filter((r) => r.id !== id));
  };

  const handleDownloadRecentJson = (rec) => {
    try {
      const payload = {
        format: '3D-PR4Y-PROJECT',
        version: '16.0',
        savedAt: rec.updatedAt,
        summary: { projectName: rec.name, elementCount: rec.elementCount },
        data: rec.data,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${String(rec.name || 'project').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}.3dpr4y.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/60 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo3DPr4y size={44} animated={true} />
            <div>
              <h2 className="text-base font-black tracking-wide text-white flex items-center gap-2">
                <span className="bg-gradient-to-r from-cyan-200 via-sky-400 to-amber-300 bg-clip-text text-transparent">
                  3D-PR4Y
                </span>
                <span className="text-slate-400 font-semibold text-sm">— Mulai Project BIM Baru</span>
              </h2>
              <p className="text-xs text-slate-400">
                System Architect by Rory Prayana • Tentukan ukuran bangunan &amp; strategi anggaran proyek
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            {budgetConfig.initialized && (
              <button
                onClick={() => setShow(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Tutup"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* v24.0: LOAD PROJECT UNIVERSAL — BACA SEMUA FORMAT FILE HASIL EXPORT 3D-PR4Y! */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDropProjectFile}
            className={`p-4 rounded-xl border-2 border-dashed transition space-y-3 ${
              isDragOver
                ? 'bg-emerald-900/50 border-emerald-400 shadow-lg'
                : 'bg-emerald-950/30 border-emerald-600/55 hover:border-emerald-500/80'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <FolderOpen size={15} /> Load Project dari Semua File Export 3D-PR4Y (100% Utuh)
                </div>
                <p className="text-[11px] text-slate-300">
                  Pilih atau tarik-lepas (drag &amp; drop) file hasil export apa saja — seluruh model 3D, atap, tangga, kolam, cat/PBR, &amp; terrain otomatis pulih sempurna.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {autoBackup && (
                  <button
                    type="button"
                    onClick={() => loadFullProjectState(autoBackup.raw, 'Auto-Save Browser')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white shadow"
                  >
                    <History size={13} />
                    Lanjutkan: {autoBackup.summary.projectName} ({autoBackup.summary.elementCount} obj)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCommercialModal('floorplanScanner', true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-xs font-bold text-white shadow"
                  title="Pindai gambar denah 2D (.PNG/.JPG/.WEBP/.DXF/.SVG) multi-lantai L1/L2/L3 menjadi 3D otomatis 100% offline"
                >
                  <ScanLine size={14} />
                  <span>Scan Denah 2D (L1–L3)</span>
                </button>
                <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer shadow">
                  {isLoadingFile ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>{isLoadingFile ? 'Membaca File...' : 'Pilih File Project / Export'}</span>
                  <input
                    type="file"
                    accept={SUPPORTED_IMPORT_ACCEPT}
                    onChange={handleLoadFromSplash}
                    disabled={isLoadingFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SUPPORTED_IMPORT_FORMATS.map((fmt) => (
                <span
                  key={fmt.ext}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${fmt.color}`}
                  title={`Mendukung load file ${fmt.label} (${fmt.ext})`}
                >
                  {fmt.ext}
                </span>
              ))}
            </div>

            {loadErrorMsg && (
              <div className="p-2 rounded-lg bg-rose-950/70 border border-rose-600/70 text-[11px] text-rose-200">
                {loadErrorMsg}
              </div>
            )}
          </div>

          {/* AUTO-SAVE & PROYEK TERAKHIR GALLERY (3D / 2D Thumbnail Toggle!) */}
          {recentProjects.length > 0 && (
            <div className="p-4 rounded-xl bg-slate-950/75 border border-sky-700/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <History size={14} /> Proyek Terakhir &amp; Auto-Save (Preview 3D / 2D)
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {recentProjects.length} tersimpan (IndexedDB)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {recentProjects.map((rec) => {
                  const viewModePref = thumbViewModes[rec.id] || (rec.thumb3d ? '3d' : '2d');
                  const fallback2d = rec.thumb2d || (rec.data?.elements?.length ? render2dPlanThumbDataUrl(rec.data.elements, 360, 225) : '');
                  const activeImg = viewModePref === '3d' && rec.thumb3d ? rec.thumb3d : fallback2d;
                  const modeLabel =
                    rec.renderQualityMode === 'enterprise'
                      ? 'Enterprise'
                      : rec.renderQualityMode === 'cinema_vray'
                      ? 'V-Ray'
                      : '3D Biasa';
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl bg-slate-900 border border-slate-700/80 hover:border-sky-500/80 overflow-hidden flex flex-col transition group"
                    >
                      <div className="relative h-28 bg-slate-950 overflow-hidden">
                        {activeImg ? (
                          <img
                            src={activeImg}
                            alt={rec.name}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-600">
                            <Box size={24} />
                          </div>
                        )}
                        {/* Small 2D | 3D toggle pill in top-right corner of preview */}
                        <div className="absolute top-1.5 right-1.5 flex rounded-md overflow-hidden border border-slate-700/90 bg-slate-950/90 text-[9px] font-black shadow">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setThumbViewModes((m) => ({ ...m, [rec.id]: '2d' }));
                            }}
                            className={`px-1.5 py-0.5 transition ${
                              viewModePref === '2d' || !rec.thumb3d
                                ? 'bg-sky-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            2D
                          </button>
                          <button
                            type="button"
                            disabled={!rec.thumb3d}
                            onClick={(e) => {
                              e.stopPropagation();
                              setThumbViewModes((m) => ({ ...m, [rec.id]: '3d' }));
                            }}
                            className={`px-1.5 py-0.5 transition disabled:opacity-35 ${
                              viewModePref === '3d' && rec.thumb3d
                                ? 'bg-amber-400 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            3D
                          </button>
                        </div>
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 border border-slate-700/80 text-[9px] font-bold text-cyan-200">
                          {modeLabel}
                        </span>
                        {rec.isAutoSave && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-[8.5px] font-black text-white">
                            AUTO-SAVE
                          </span>
                        )}
                      </div>
                      <div className="p-2 flex-1 flex flex-col gap-1.5">
                        <div className="text-[11px] font-bold text-white truncate" title={rec.name}>
                          {rec.name}
                        </div>
                        <div className="text-[9.5px] text-slate-400 flex items-center justify-between">
                          <span>{rec.elementCount || rec.data?.elements?.length || 0} obj</span>
                          <span>{formatRelativeTimeId(rec.updatedAt)}</span>
                        </div>
                        <div className="flex items-center gap-1 pt-0.5 mt-auto">
                          <button
                            type="button"
                            onClick={() => handleOpenRecent(rec)}
                            className="flex-1 py-1 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-[10px] font-black text-white transition"
                          >
                            Lanjutkan
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadRecentJson(rec)}
                            title="Unduh .3dpr4y.json"
                            className="p-1 rounded-lg bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white transition"
                          >
                            <Download size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecent(rec.id)}
                            title="Hapus snapshot"
                            className="p-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PERINGATAN PROJECT BARU */}
          <div className="p-3.5 rounded-xl bg-amber-950/45 border border-amber-600/60 flex gap-3 items-start">
            <AlertTriangle className="text-amber-400 shrink-0 mt-0.5" size={18} />
            <div className="space-y-1.5 text-xs">
              <div className="font-bold text-amber-300 uppercase tracking-wide">
                Peringatan Memulai Project Baru
              </div>
              <p className="text-amber-100/85 leading-relaxed">
                {isReplacingActive
                  ? `Anda saat ini memiliki ${elements.length} elemen aktif di kanvas. Memulai project baru akan mereset kanvas, history Undo, dan konfigurasi RAB saat ini. Pastikan Anda sudah menyimpan file project terlebih dahulu.`
                  : 'Tentukan ukuran Panjang × Lebar bangunan dan skema anggaran di bawah untuk memulai pemodelan 3D/2D & sinkronisasi RAB.'}
              </p>
              {isReplacingActive && (
                <label className="flex items-center gap-2 pt-1 cursor-pointer text-amber-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={confirmedOverwrite}
                    onChange={(e) => setConfirmedOverwrite(e.target.checked)}
                    className="accent-amber-500 w-3.5 h-3.5"
                  />
                  <span>Saya mengerti dan siap mengganti workspace saat ini dengan project baru.</span>
                </label>
              )}
            </div>
          </div>

          {/* Nama Project */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Nama Project</label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Contoh: Rumah Minimalis Tipe 70"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          {/* BLUEPRINT TANAH / BENTUK TANAH & LETAK JALAN (DI LUAR & DI ATAS OPSI TEMPLATE) */}
          <LandBlueprintEditor
            siteConfig={siteConfig}
            onChange={setSiteConfig}
            buildingLength={parsedL}
            buildingWidth={parsedW}
          />

          {/* v21.1: TEMPLATE AWAL KANVAS + INPUT MANUAL PANJANG × LEBAR BANGUNAN */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-sky-700/60 space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Ruler size={14} /> Template Awal Kanvas &amp; Ukuran Bangunan (Input Manual)
              </label>
              <span className="px-2 py-0.5 rounded-full bg-sky-950 border border-sky-600/60 text-[11px] font-mono font-bold text-cyan-300">
                {parsedL}m × {parsedW}m = {footprintArea} m²
              </span>
            </div>

            {/* 3 Pilihan Template Awal */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setStarterTemplate('house')}
                className={`flex flex-col items-start gap-0.5 py-2.5 px-3 rounded-xl border text-left transition ${
                  starterTemplate === 'house'
                    ? 'bg-sky-600/25 border-sky-400 text-white shadow'
                    : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <Layers size={14} /> Rumah Lengkap ({parsedL}×{parsedW}m)
                </span>
                <span className="text-[10px] text-slate-400">
                  Dinding, pintu, jendela, plafon &amp; atap otomatis
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStarterTemplate('slab')}
                className={`flex flex-col items-start gap-0.5 py-2.5 px-3 rounded-xl border text-left transition ${
                  starterTemplate === 'slab'
                    ? 'bg-cyan-600/25 border-cyan-400 text-white shadow'
                    : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Grid2x2 size={14} /> Pelat Tapak ({parsedL}×{parsedW}m)
                </span>
                <span className="text-[10px] text-slate-400">
                  Lantai dasar + 4 pondasi sudut siap gambar dinding
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStarterTemplate('blank')}
                className={`flex flex-col items-start gap-0.5 py-2.5 px-3 rounded-xl border text-left transition ${
                  starterTemplate === 'blank'
                    ? 'bg-indigo-600/25 border-indigo-400 text-white shadow'
                    : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                  <Sparkles size={14} /> Kanvas Kosong
                </span>
                <span className="text-[10px] text-slate-400">
                  Mulai dari 0 elemen (grid menyesuaikan {parsedL}×{parsedW}m)
                </span>
              </button>
            </div>

            {/* Input Manual Panjang × Lebar × Tinggi + Mini Blueprint Preview */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-1">
              <div className="md:col-span-8 space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-cyan-300 block mb-1">
                      Panjang (m)
                    </label>
                    <input
                      type="number"
                      min="3"
                      max="60"
                      step="0.5"
                      value={buildingLength}
                      onChange={(e) => setBuildingLength(e.target.value)}
                      className="w-full bg-slate-900 border border-sky-600/70 focus:border-cyan-400 rounded-lg px-2.5 py-2 text-sm font-mono font-bold text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-emerald-300 block mb-1">
                      Lebar (m)
                    </label>
                    <input
                      type="number"
                      min="3"
                      max="60"
                      step="0.5"
                      value={buildingWidth}
                      onChange={(e) => setBuildingWidth(e.target.value)}
                      className="w-full bg-slate-900 border border-emerald-600/70 focus:border-emerald-400 rounded-lg px-2.5 py-2 text-sm font-mono font-bold text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-amber-300 block mb-1">
                      Tinggi Dinding (m)
                    </label>
                    <input
                      type="number"
                      min="2.4"
                      max="6"
                      step="0.1"
                      value={wallHeight}
                      onChange={(e) => setWallHeight(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-lg px-2.5 py-2 text-sm font-mono font-bold text-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Preset Cepat Ukuran Bangunan */}
                <div className="flex flex-wrap gap-1">
                  {BUILDING_SIZE_PRESETS.map((pr) => {
                    const active = Math.abs(parsedL - pr.length) < 0.05 && Math.abs(parsedW - pr.width) < 0.05;
                    return (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => {
                          setBuildingLength(pr.length);
                          setBuildingWidth(pr.width);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition ${
                          active
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pr.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mini Blueprint Proporsi P × L */}
              <div className="md:col-span-4 flex flex-col items-center justify-center p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <svg width="136" height="82" viewBox="0 0 136 82" className="overflow-visible">
                  <rect
                    x={(136 - rectW) / 2}
                    y={(82 - rectH) / 2 - 2}
                    width={rectW}
                    height={rectH}
                    fill={starterTemplate === 'blank' ? 'rgba(99,102,241,0.1)' : 'rgba(14,165,233,0.22)'}
                    stroke={starterTemplate === 'blank' ? '#818cf8' : '#38bdf8'}
                    strokeWidth="1.8"
                    strokeDasharray={starterTemplate === 'blank' ? '4 2' : undefined}
                    rx="2"
                  />
                  {starterTemplate === 'house' && (
                    <line
                      x1={(136 - rectW) / 2 + 5}
                      y1={(82 - rectH) / 2 - 2 + rectH / 2}
                      x2={(136 + rectW) / 2 - 5}
                      y2={(82 - rectH) / 2 - 2 + rectH / 2}
                      stroke="#f87171"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                  )}
                  <text x="68" y={(82 - rectH) / 2 - 6} textAnchor="middle" fill="#67e8f9" fontSize="9" fontFamily="monospace" fontWeight="bold">
                    P: {parsedL}m
                  </text>
                  <text x={(136 + rectW) / 2 + 5} y="41" fill="#6ee7b7" fontSize="9" fontFamily="monospace" fontWeight="bold">
                    L: {parsedW}m
                  </text>
                  <text x="68" y="78" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                    Luas: {footprintArea} m²
                  </text>
                </svg>
              </div>
            </div>
          </div>

          {/* v33.0: PILIHAN MODE GRAFIK 3D (GAMBAR KERJA 3D BIASA vs REALISTIK SINEMATIK CINEMA / V-RAY LOOK) */}
          <div className="p-4 rounded-xl bg-slate-950/85 border border-amber-600/55 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Sparkles size={14} /> Pilihan Kualitas Grafik 3D (2 Mode Render)
              </label>
              <span className="text-[10px] text-slate-400">
                Bisa diganti kapan saja di Toolbar Atas &amp; Panel Kanan
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* OPSI 1: GAMBAR KERJA 3D BIASA */}
              <div
                onClick={() => setRenderQualityMode('standard')}
                className={`p-3.5 rounded-xl border-2 cursor-pointer transition space-y-2 ${
                  renderQualityMode === 'standard'
                    ? 'bg-sky-950/45 border-sky-400 shadow-lg shadow-sky-950/40'
                    : 'bg-slate-900/65 border-slate-700 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sky-300 font-bold text-xs">
                    <Grid2x2 size={16} />
                    <span>1. Gambar Kerja 3D Biasa (Standar)</span>
                  </div>
                  {renderQualityMode === 'standard' && <CheckCircle2 size={16} className="text-sky-400 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Tampilan BIM arsitektur cepat, ringan &amp; responsif tanpa beban *post-processing* berat. Ideal untuk penyusunan denah, struktur, RAB, dan laptop/GPU standar.
                </p>
                <div className="flex flex-wrap gap-1 text-[9.5px] font-semibold">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/60 text-emerald-300">
                    ✓ Ringan &amp; 60 FPS
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                    Cocok Semua Laptop / GPU
                  </span>
                </div>
              </div>

              {/* OPSI 2: REALISTIK TINGKAT SINEMATIK (CINEMA / V-RAY LOOK) */}
              <div
                onClick={() => setRenderQualityMode('cinema_vray')}
                className={`p-3.5 rounded-xl border-2 cursor-pointer transition space-y-2 ${
                  renderQualityMode === 'cinema_vray'
                    ? 'bg-gradient-to-br from-amber-950/55 via-indigo-950/55 to-slate-900 border-amber-400 shadow-lg shadow-amber-950/40'
                    : 'bg-slate-900/65 border-slate-700 hover:border-amber-600/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                    <Sparkles size={16} />
                    <span>2. Realistik Sinematik (Cinema / V-Ray Look)</span>
                  </div>
                  {renderQualityMode === 'cinema_vray' && <CheckCircle2 size={16} className="text-amber-400 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  Render tingkat lanjut dengan <strong>GTAO Ambient Occlusion</strong> sudut ruangan, <strong>Selective Bloom</strong> pendar lampu Neon/LED, <strong>Procedural HDRI Studio &amp; Sky IBL</strong>, bayangan lembut <strong>4K + Contact Shadows</strong>, serta <strong>V-Ray Filmic Color Grading</strong>.
                </p>
                <div className="p-2 rounded-lg bg-amber-950/75 border border-amber-500/70 flex items-start gap-1.5 text-[10px] text-amber-200 leading-snug">
                  <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-amber-300">Peringatan GPU:</strong> Mode ini <strong>memerlukan GPU kinerja lebih tinggi</strong> (disarankan VGA Dedicated &amp; WebGL 2.0). Dapat dikembalikan ke 3D Biasa kapan saja jika frame rate terasa lambat.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2 PILIHAN MODE ANGGARAN */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Pilih Skema Anggaran Project (2 Pilihan)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* PILIHAN 1: ANGGARAN TERSEDIA */}
              <div
                onClick={() => setSelectedMode('capped')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition space-y-2.5 ${
                  selectedMode === 'capped'
                    ? 'bg-emerald-950/35 border-emerald-500 shadow-lg shadow-emerald-950/40'
                    : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <Wallet size={18} />
                    <span>1. Anggaran Tersedia</span>
                  </div>
                  {selectedMode === 'capped' && <CheckCircle2 size={18} className="text-emerald-400" />}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Masukkan pagu dana awal Anda. Project akan <strong>otomatis membatasi bahan &amp; mengunci material</strong> yang melebihi sisa anggaran agar RAB tidak membengkak.
                </p>
                <div className="text-[11px] text-emerald-300/90 flex items-center gap-1.5 font-medium">
                  <ShieldCheck size={13} /> Auto-Limit Bahan &amp; Auto-Downgrade Material Aktif
                </div>
              </div>

              {/* PILIHAN 2: ANGGARAN DARI HASIL KERJA TOTAL */}
              <div
                onClick={() => setSelectedMode('open')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition space-y-2.5 ${
                  selectedMode === 'open'
                    ? 'bg-sky-950/35 border-sky-500 shadow-lg shadow-sky-950/40'
                    : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sky-400 font-bold text-sm">
                    <Calculator size={18} />
                    <span>2. Anggaran dari Hasil Kerja Total</span>
                  </div>
                  {selectedMode === 'open' && <CheckCircle2 size={18} className="text-sky-400" />}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Tanpa batas anggaran di awal. Bebas memilih semua jenis material &amp; elemen 3D/2D — <strong>total anggaran otomatis diakumulasi</strong> dari hasil desain akhir.
                </p>
                <div className="text-[11px] text-sky-300/90 flex items-center gap-1.5 font-medium">
                  <Calculator size={13} /> Mode Cost-Plus / RAB Terbuka Real-Time
                </div>
              </div>
            </div>
          </div>

          {/* KONFIGURASI ANGGARAN TERSEDIA (Tampil saat Pilihan 1 dipilih) */}
          {selectedMode === 'capped' && (
            <div className="p-4 rounded-xl bg-slate-950/80 border border-emerald-800/60 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-emerald-400 uppercase">
                  Input Anggaran Tersedia (IDR / Rupiah)
                </label>
                <span className="text-sm font-mono font-bold text-white">
                  Rp {Math.round(Number(maxBudget) || 0).toLocaleString('id-ID')}
                </span>
              </div>

              <input
                type="number"
                min="5000000"
                step="5000000"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                className="w-full bg-slate-900 border border-emerald-700/70 rounded-lg px-3.5 py-2.5 text-base font-mono font-bold text-emerald-300 focus:outline-none focus:border-emerald-400"
              />

              <div className="flex flex-wrap gap-1.5">
                {BUDGET_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setMaxBudget(p.value)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition ${
                      Number(maxBudget) === p.value
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
                <label className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDowngradeMaterial}
                    onChange={(e) => setAutoDowngradeMaterial(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span className="text-slate-300">
                    <strong className="text-white">Auto-Downgrade Bahan:</strong> Otomatis pilih material ekonomis jika anggaran menipis.
                  </span>
                </label>
                <label className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={strictLock}
                    onChange={(e) => setStrictLock(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span className="text-slate-300">
                    <strong className="text-white">Kunci Pagu Ketat:</strong> Blokir elemen &amp; material yang melebihi batas anggaran.
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Ukuran awal: <strong className="text-cyan-300">{parsedL}×{parsedW}m ({footprintArea} m²)</strong> • Tinggi {parsedH}m
          </span>
          <div className="flex items-center gap-2">
            {budgetConfig.initialized && (
              <button
                onClick={() => setShow(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                Batal
              </button>
            )}
            <button
              onClick={handleStart}
              disabled={!canSubmit}
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 disabled:opacity-40 text-xs font-bold text-white shadow-lg"
            >
              {selectedMode === 'capped'
                ? 'Mulai Project dengan Limit Anggaran'
                : 'Mulai Project (Anggaran Total Kerja)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
