import React, { useEffect, useRef, useState, Suspense } from 'react';
import { createPortal } from 'react-dom';
const EnterpriseWarningModal = React.lazy(() => import('../enterprise/EnterpriseWarningModal'));
import {
  FilePlus2, Tags, ScanEye, Download, Upload, FileJson, Table2,
  Undo2, Redo2, History, ShieldAlert, LayoutGrid, Box, Columns2,
  FileCode2, BookOpen, Copy, RotateCw, FlipHorizontal2, Sparkles, Printer, Award, Save, FolderOpen, ChevronDown, Wand2, Bot, Crown, Lock, Check, X, ScanLine, Home, ClipboardCheck
} from 'lucide-react';
import StructuralAuditModal from './StructuralAuditModal';
import { syncProjectToPortalServer } from '../utils/portalCloudSync';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from '../utils/projectThumbnails';
import { saveAutoSaveSnapshot } from '../utils/indexedDbStorage';
import { useBimStore } from '../store/useBimStore';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import LanguageSwitcher from './LanguageSwitcher';
import UnifiedStudioMenu from './UnifiedStudioMenu';
import { exportToStandaloneHTML } from '../utils/htmlExporter';
import { exportToIFC4, parseIFCString } from '../engine/ifcEngine';
import { exportLevelToDXF } from '../utils/dxfExporter';
import {
  exportToGLB,
  exportToBlenderPython,
  exportToSketchUpDAE,
  exportToSketchUpRuby,
} from '../utils/export3dFormats';
import BrandLogo3DPr4y from './BrandLogo3DPr4y';
import { SUPPORTED_IMPORT_ACCEPT } from '../utils/universalProjectImporter';
import {
  exportCompressedProjectBundle,
  importCompressedProjectBundle,
  isCompressedProjectBundleFile,
} from '../utils/projectBundle';

export default function RibbonToolbar() {
  const ifcInputRef = useRef(null);
  const jsonInputRef = useRef(null);
  const modeMenuRef = useRef(null);
  const historyMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const [showHistoryPopover, setShowHistoryPopover] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showModeMenu, setShowModeMenu] = useState(false);
  const [showEnterpriseModal, setShowEnterpriseModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [enterpriseCheck, setEnterpriseCheck] = useState({ status: 'idle', manifest: null, message: '' });
  const [enterpriseKeyInput, setEnterpriseKeyInput] = useState('');

  useEffect(() => {
    if (!showModeMenu && !showHistoryPopover && !showExportMenu) return;
    const onDocClick = (e) => {
      if (showModeMenu && modeMenuRef.current && !modeMenuRef.current.contains(e.target)) {
        setShowModeMenu(false);
      }
      if (showHistoryPopover && historyMenuRef.current && !historyMenuRef.current.contains(e.target)) {
        setShowHistoryPopover(false);
      }
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [showModeMenu, showHistoryPopover, showExportMenu]);

  const handleOpenEnterprise = async () => {
    setShowModeMenu(false);
    setShowEnterpriseModal(true);
    setEnterpriseCheck({ status: 'checking', manifest: null, message: 'Memeriksa paket plugin /enterprise/manifest.json ...' });
    try {
      const res = await fetch('/enterprise/manifest.json', { cache: 'no-store' });
      if (!res.ok) {
        setEnterpriseCheck({
          status: 'missing',
          manifest: null,
          message: 'Plugin Enterprise belum ditemukan di public/enterprise/. Letakkan paket ZIP Enterprise Anda atau gunakan jalur import.',
        });
        return;
      }
      const manifest = await res.json();
      setEnterpriseCheck({
        status: 'found',
        manifest,
        message: `Paket terdeteksi: ${manifest?.name || 'PR4Y Enterprise'} v${manifest?.version || '1.0.0'}. Masukkan lisensi tunggal untuk mengaktifkan.`,
      });
    } catch {
      setEnterpriseCheck({
        status: 'missing',
        manifest: null,
        message: 'Plugin Enterprise belum ditemukan di public/enterprise/. Letakkan paket plugin untuk mengaktifkan mode ini.',
      });
    }
  };

  const activeTool = useBimStore((s) => s.activeTool);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const activeFamilyId = useBimStore((s) => s.activeFamilyId);
  const setActiveFamilyId = useBimStore((s) => s.setActiveFamilyId);
  const families = useBimStore((s) => s.families);
  const viewMode = useBimStore((s) => s.viewMode);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const openPropertyStudio = useBimStore((s) => s.openPropertyStudio);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const elements = useBimStore((s) => s.elements);
  const materials = useBimStore((s) => s.materials);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const toggleXrayMode = useBimStore((s) => s.toggleXrayMode);
  const renderQualityMode = useBimStore((s) => s.renderQualityMode);
  const setRenderQualityMode = useBimStore((s) => s.setRenderQualityMode);
  const setShowEnterpriseWarning = useBimStore((s) => s.setShowEnterpriseWarning);
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const editionEnt = getEditionEntitlements(licenseInfo);
  const clashes = useBimStore((s) => s.clashes);

  // History Timeline State & Actions
  const historyStack = useBimStore((s) => s.historyStack);
  const historyIndex = useBimStore((s) => s.historyIndex);
  const undo = useBimStore((s) => s.undo);
  const redo = useBimStore((s) => s.redo);
  const jumpToHistoryIndex = useBimStore((s) => s.jumpToHistoryIndex);
  const clearHistoryTimeline = useBimStore((s) => s.clearHistoryTimeline);

  // Modify Actions
  const duplicateSelectedElement = useBimStore((s) => s.duplicateSelectedElement);
  const rotateSelected90 = useBimStore((s) => s.rotateSelected90);
  const mirrorSelectedX = useBimStore((s) => s.mirrorSelectedX);

  const refreshClashes = useBimStore((s) => s.refreshClashes);
  const setShowNewProjectModal = useBimStore((s) => s.setShowNewProjectModal);
  const setShowMaterialPriceModal = useBimStore((s) => s.setShowMaterialPriceModal);
  const setShowScheduleModal = useBimStore((s) => s.setShowScheduleModal);
  const setShowToolsGuideModal = useBimStore((s) => s.setShowToolsGuideModal);
  const setShowSampleAssetsModal = useBimStore((s) => s.setShowSampleAssetsModal);
  const setShowA3ExportModal = useBimStore((s) => s.setShowA3ExportModal);
  const setShowAboutModal = useBimStore((s) => s.setShowAboutModal);
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const setShowRenderModal = useBimStore((s) => s.setShowRenderModal);
  const setShowLevelManagerModal = useBimStore((s) => s.setShowLevelManagerModal);
  const saveFullProjectToFile = useBimStore((s) => s.saveFullProjectToFile);
  const importAnyProjectFileAction = useBimStore((s) => s.importAnyProjectFileAction);
  const importElementsBatch = useBimStore((s) => s.importElementsBatch);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < historyStack.length - 1;
  const currentLevelObj = levels.find((l) => l.id === activeLevel) || levels[0];

  const handleSaveProject = async () => {
    const st = useBimStore.getState();
    setStatusMessage('Mengemas desain + seluruh model GLB ke file .3dpr4y...');
    try {
      const bundleInfo = await exportCompressedProjectBundle(st);
      const thumb2d = render2dPlanThumbDataUrl(st.elements);
      const thumb3d = await capture3dThumbDataUrl().catch(() => '');
      await saveAutoSaveSnapshot(st, { thumb3d, thumb2d }, 'manual_save').catch(() => {});
      const sizeKb = (bundleInfo.compressedBytes / 1024).toFixed(0);
      setStatusMessage(
        `Tersimpan portabel: ${bundleInfo.filename} (${sizeKb} KB, ${bundleInfo.glbCount} GLB tertanam • 0 beban server).`
      );
    } catch (err) {
      saveFullProjectToFile();
      setStatusMessage(`Fallback simpan .JSON (gagal kemas .3dpr4y: ${err?.message || 'Error'})`);
    }
  };

  const handleLoadProject = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isCompressedProjectBundleFile(file)) {
      setStatusMessage(`Membuka paket "${file.name}" & memulihkan model GLB...`);
      try {
        const res = await importCompressedProjectBundle(file);
        const st = useBimStore.getState();
        st.loadFullProjectState(res.payload, `${file.name} (Paket .3dpr4y)`);
        setStatusMessage(
          `Berhasil memuat "${file.name}" (+${res.glbCount} model GLB otomatis dipulihkan ke browser).`
        );
      } catch (err) {
        setStatusMessage(`Gagal memuat paket "${file.name}": ${err?.message || 'File rusak'}`);
      }
    } else {
      await importAnyProjectFileAction(file);
    }
    e.target.value = '';
  };

  const handleExportGLB = async () => {
    setShowExportMenu(false);
    setStatusMessage('Sedang mengekspor model 3D ke format binary GLB...');
    try {
      const res = await exportToGLB(elements, materials, families, budgetConfig.projectName, levels, useBimStore.getState());
      setStatusMessage(`Berhasil export 3D GLB: ${res.filename}`);
    } catch (err) {
      setStatusMessage(`Gagal export GLB: ${err?.message || 'Error'}`);
    }
  };

  const handleExportBlenderPy = () => {
    setShowExportMenu(false);
    const res = exportToBlenderPython(elements, materials, families, budgetConfig.projectName, levels, useBimStore.getState());
    setStatusMessage(`Berhasil export Blender Python (.py): ${res.filename} (${res.meshCount} mesh)`);
  };

  const handleExportSketchUpDAE = () => {
    setShowExportMenu(false);
    const res = exportToSketchUpDAE(elements, materials, families, budgetConfig.projectName, levels, useBimStore.getState());
    setStatusMessage(`Berhasil export SketchUp 3D (.dae): ${res.filename} — Buka di SketchUp via File → Import.`);
  };

  const handleExportSketchUpRB = () => {
    setShowExportMenu(false);
    const res = exportToSketchUpRuby(elements, materials, families, budgetConfig.projectName, levels, useBimStore.getState());
    setStatusMessage(`Berhasil export SketchUp Ruby (.rb): ${res.filename} — Jalankan di Ruby Console lalu Save As .skp.`);
  };

  const handleImportIFC = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseIFCString(String(reader.result));
      if (parsed.length > 0) {
        importElementsBatch(parsed, false);
      } else {
        setStatusMessage('File IFC dibaca, tetapi tidak ada geometri rektangular yang dikenali parser ringan.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="relative z-40 bg-slate-900 border-b border-slate-800/90 select-none">
      {/* Hidden file inputs */}
      <input ref={jsonInputRef} type="file" accept={`.3dpr4y,${SUPPORTED_IMPORT_ACCEPT}`} onChange={handleLoadProject} className="hidden" />
      <input ref={ifcInputRef} type="file" accept=".ifc" onChange={handleImportIFC} className="hidden" />

      {/* ==================== BARIS 1: BRAND, FILE, HISTORY & SYSTEM ==================== */}
      <div className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-slate-800/70">
        {/* Kiri: Brand + File + Capture + Undo/Redo/History */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {/* Brand */}
          <button
            onClick={() => setShowAboutModal(true)}
            className="flex items-center gap-2 text-left group focus:outline-none pr-2 border-r border-slate-800 shrink-0"
            title="3D-PR4Y — Klik untuk info Developer & Credit (Rory Prayana)"
          >
            <BrandLogo3DPr4y size={28} animated={true} />
            <div className="leading-none">
              <h1 className="text-[11px] font-black tracking-wider bg-gradient-to-r from-cyan-200 via-sky-400 to-amber-300 bg-clip-text text-transparent">
                3D-PR4Y
              </h1>
              <p className="text-[9.5px] text-slate-400 group-hover:text-cyan-300 font-medium truncate max-w-[116px] mt-0.5 transition">
                {budgetConfig.projectName || (budgetConfig.mode === 'capped' ? 'Limit Anggaran Aktif' : 'Mode Total Kerja')}
              </p>
            </div>
          </button>

          {/* Project File Group */}
          <div className="flex items-center gap-1 pr-2 border-r border-slate-800">
            <button
              onClick={() => setShowNewProjectModal(true)}
              className="h-7 flex items-center gap-1 px-2.5 rounded-md bg-sky-600 hover:bg-sky-500 text-[11px] font-bold text-white shadow-sm whitespace-nowrap transition"
              title="Mulai Project Baru (2 Pilihan Anggaran)"
            >
              <FilePlus2 size={12} />
              <span>Baru</span>
            </button>
            <button
              onClick={handleSaveProject}
              className="h-7 flex items-center gap-1 px-2.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-[11px] font-bold text-white shadow-sm whitespace-nowrap transition"
              title="Simpan 1 file paket terkompresi (.3dpr4y) berisi desain lengkap + semua model GLB (0 beban server)"
            >
              <Save size={12} />
              <span>Save</span>
            </button>
            <button
              onClick={() => jsonInputRef.current?.click()}
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-emerald-500/45 text-[11px] font-bold text-emerald-300 whitespace-nowrap transition"
              title="Load Project dari paket .3dpr4y (termasuk GLB) maupun .3dpr4y.json, .glb, .py, .dae, .rb, .ifc, .dxf, .html, .svg, .csv"
            >
              <FolderOpen size={12} />
              <span>Load</span>
            </button>
          </div>

          {/* Undo / Redo / History Popover */}
          <div ref={historyMenuRef} className="relative flex items-center gap-1">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-[11px] font-semibold text-slate-200 whitespace-nowrap transition"
              title={canUndo ? `Undo: ${historyStack[historyIndex]?.label} (Ctrl+Z)` : 'Tidak ada aksi untuk Undo'}
            >
              <Undo2 size={12} />
              <span>Undo</span>
              {canUndo && (
                <span className="text-[9.5px] font-mono bg-slate-900 px-1 rounded text-sky-400">{historyIndex}</span>
              )}
            </button>

            <button
              onClick={redo}
              disabled={!canRedo}
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-[11px] font-semibold text-slate-200 whitespace-nowrap transition"
              title={canRedo ? `Redo: ${historyStack[historyIndex + 1]?.label} (Ctrl+Y)` : 'Tidak ada aksi untuk Redo'}
            >
              <Redo2 size={12} />
              <span>Redo</span>
            </button>

            <button
              onClick={() => setShowHistoryPopover((v) => !v)}
              className={`h-7 flex items-center gap-1 px-2 rounded-md text-[11px] font-semibold border whitespace-nowrap transition ${
                showHistoryPopover
                  ? 'bg-amber-600 border-amber-400 text-white'
                  : 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
              }`}
              title="Buka Timeline Riwayat Aksi (Time-Travel)"
            >
              <History size={12} />
              <span>History ({historyStack.length})</span>
            </button>

            {/* Dropdown History Timeline */}
            {showHistoryPopover && (
              <div className="absolute top-9 left-0 z-50 w-80 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
                <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-amber-400">
                    History Timeline ({historyIndex + 1}/{historyStack.length})
                  </span>
                  <button
                    onClick={clearHistoryTimeline}
                    className="text-[10px] text-slate-400 hover:text-rose-400 underline"
                  >
                    Reset Log
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                  {[...historyStack].reverse().map((item, revIdx) => {
                    const realIdx = historyStack.length - 1 - revIdx;
                    const isCurrent = realIdx === historyIndex;
                    const isFuture = realIdx > historyIndex;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          jumpToHistoryIndex(realIdx);
                          setShowHistoryPopover(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition ${
                          isCurrent
                            ? 'bg-sky-600/25 text-white border-l-2 border-sky-400'
                            : isFuture
                            ? 'bg-slate-950/60 text-slate-500 hover:bg-slate-800/70'
                            : 'text-slate-300 hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {isCurrent ? '● ' : isFuture ? '↷ ' : '↺ '}
                            {item.label}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {item.time} • {item.elementCount} objek
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                          Rp {Math.round(item.totalCost / 1000000)}Jt
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Kanan: AI, Mode, Language, Pro Menu & About */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* AI & Scanner */}
          <div className="flex items-center gap-1 pr-1.5 border-r border-slate-800">
            <button
              onClick={() => setCommercialModal('aiArchitect', true)}
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-gradient-to-r from-cyan-600/90 to-indigo-600/90 hover:from-cyan-500 hover:to-indigo-500 border border-cyan-400/60 text-[11px] font-bold text-white shadow-sm shadow-cyan-500/20 whitespace-nowrap transition"
              title="Buka AI Architect & Plan → 3D Auto Designer (Hosted AI, Gemini, Claude, GPT, Custom, Offline)"
            >
              <Bot size={12} />
              <span>AI Architect</span>
            </button>

            <button
              onClick={() => setCommercialModal('floorplanScanner', true)}
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-gradient-to-r from-emerald-600/90 to-teal-600/90 hover:from-emerald-500 hover:to-teal-500 border border-emerald-400/60 text-[11px] font-bold text-white shadow-sm shadow-emerald-500/20 whitespace-nowrap transition"
              title="Scan Denah 2D Multi-Lantai L1/L2/L3 (100% Offline → Auto-Build 3D + Underlay 2D)"
            >
              <ScanLine size={12} />
              <span>Scan Denah</span>
            </button>

            <a
              href="/studio/index.html"
              target="_blank"
              rel="noopener noreferrer"
              className="h-7 flex items-center gap-1 px-2 rounded-md bg-violet-700/80 hover:bg-violet-600 border border-violet-400/70 text-[11px] font-bold text-white whitespace-nowrap transition shadow-sm"
              title="Buka PR4Y Prop Studio mandiri (Editor 3D+2D Prop / Family di tab baru — sinkron ke tab ini + R2)"
            >
              <Wand2 size={12} className="text-violet-100" />
              <span>Prop Studio</span>
            </a>
          </div>

          {/* Dropdown Mode: 3D Biasa | V-Ray | Enterprise */}
          <div ref={modeMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowModeMenu((v) => !v)}
              className={`h-7 flex items-center gap-1.5 px-2.5 rounded-md text-[11px] font-bold border transition whitespace-nowrap ${
                renderQualityMode === 'enterprise'
                  ? 'bg-gradient-to-r from-violet-500/30 to-cyan-500/25 border-violet-400 text-violet-100 shadow-sm shadow-violet-500/20'
                  : renderQualityMode === 'cinema_vray'
                  ? 'bg-gradient-to-r from-amber-500/25 to-indigo-500/25 border-amber-400 text-amber-200 shadow-sm shadow-amber-500/20'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
              title="Pilih Mode Tampilan 3D (3D Biasa / V-Ray / Enterprise)"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  renderQualityMode === 'enterprise'
                    ? 'bg-violet-400'
                    : renderQualityMode === 'cinema_vray'
                    ? 'bg-amber-400'
                    : 'bg-sky-400'
                }`}
              />
              <span>Mode</span>
              {editionEnt.enterpriseActive ? (
                <span className="px-1 py-0.2 rounded bg-violet-500/35 text-[8.5px] font-black text-violet-100">
                  ENT
                </span>
              ) : editionEnt.proActive ? (
                <span className="px-1 py-0.2 rounded bg-sky-500/35 text-[8.5px] font-black text-sky-100">
                  PRO
                </span>
              ) : null}
              <ChevronDown size={11} className={`transition-transform ${showModeMenu ? 'rotate-180' : ''}`} />
            </button>

            {showModeMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-56 rounded-xl bg-slate-950/96 border border-slate-700/90 shadow-2xl backdrop-blur-md p-1.5 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setRenderQualityMode('standard');
                    setShowModeMenu(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left transition ${
                    renderQualityMode !== 'cinema_vray' && renderQualityMode !== 'enterprise'
                      ? 'bg-sky-500/20 border border-sky-400/50 text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                  }`}
                >
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Box size={13} className="text-sky-400" /> 3D Biasa
                    </div>
                    <div className="text-[10px] text-slate-400">Ringan &amp; cepat untuk gambar kerja</div>
                  </div>
                  {renderQualityMode !== 'cinema_vray' && renderQualityMode !== 'enterprise' && (
                    <Check size={13} className="text-sky-300 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRenderQualityMode('cinema_vray');
                    setShowModeMenu(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left transition ${
                    renderQualityMode === 'cinema_vray'
                      ? 'bg-amber-500/20 border border-amber-400/50 text-amber-100'
                      : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                  }`}
                >
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Sparkles size={13} className="text-amber-300" /> V-Ray
                    </div>
                    <div className="text-[10px] text-slate-400">Cinema V-Ray • Arsitektur &amp; Struktur</div>
                  </div>
                  {renderQualityMode === 'cinema_vray' && <Check size={13} className="text-amber-300 shrink-0" />}
                </button>

                <div className="border-t border-slate-800 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    setShowModeMenu(false);
                    setShowEnterpriseWarning(true);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left transition ${
                    renderQualityMode === 'enterprise'
                      ? 'bg-violet-500/25 border border-violet-400/60 text-white'
                      : 'text-violet-200 hover:bg-violet-950/60 border border-violet-500/30'
                  }`}
                >
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Crown size={13} className="text-violet-300" /> Enterprise
                      {editionEnt.enterpriseActive ? (
                        <span className="px-1 py-0.2 rounded bg-emerald-500/30 text-[8.5px] font-black text-emerald-200">
                          ENT
                        </span>
                      ) : editionEnt.proActive ? (
                        <span className="px-1 py-0.2 rounded bg-sky-500/30 text-[8.5px] font-black text-sky-200 flex items-center gap-0.5">
                          <Lock size={8} /> PRO
                        </span>
                      ) : (
                        <span className="px-1 py-0.2 rounded bg-amber-500/25 text-[8.5px] font-black text-amber-200 flex items-center gap-0.5">
                          <Lock size={8} /> KEY
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-violet-300/80">
                      {editionEnt.enterpriseActive
                        ? licenseInfo?.companyName || 'Enterprise Aktif'
                        : editionEnt.proActive
                        ? 'Lisensi Pro Web aktif (upgrade ENT)'
                        : 'Aktivasi license.json / token'}
                    </div>
                  </div>
                  {renderQualityMode === 'enterprise' && <Check size={13} className="text-violet-300 shrink-0" />}
                </button>
              </div>
            )}
          </div>

          <LanguageSwitcher />
          <UnifiedStudioMenu />

          <button
            onClick={() => setShowAboutModal(true)}
            className="h-7 flex items-center gap-1 px-2 rounded-md bg-slate-800 hover:bg-cyan-950/80 border border-cyan-500/45 hover:border-cyan-400 text-[11px] font-bold text-cyan-200 whitespace-nowrap transition"
            title="About 3D-PR4Y — Developer & System Architect by Rory Prayana"
          >
            <Award size={12} className="text-amber-300" />
            <span>About</span>
          </button>
        </div>
      </div>

      {/* ==================== BARIS 2: VIEW, EDIT, LIBRARY, AI, BIM & OUTPUT ==================== */}
      <div className="bg-slate-950/65 px-2 py-1 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
        {/* Kiri: View + Prop + Level + Modify + Assets + Tools */}
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {/* View Mode Switcher */}
          <div className="h-7 flex items-center bg-slate-800/90 rounded-md p-0.5 border border-slate-700/80">
            {[
              { id: '3d', label: '3D', icon: Box, title: 'Tampilan 3D Penuh' },
              { id: '2d', label: '2D', icon: LayoutGrid, title: 'Tampilan Denah 2D Penuh' },
              { id: 'split', label: 'Split', icon: Columns2, title: 'Split 2D + 3D Berdampingan' },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  onClick={() => setViewMode(v.id)}
                  className={`h-full flex items-center gap-0.5 px-1.5 rounded text-[10.5px] font-semibold transition whitespace-nowrap ${
                    viewMode === v.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                  title={v.title}
                >
                  <Icon size={11} />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          {/* Level Selector + + Lantai */}
          <div className="h-7 flex items-center bg-slate-800 border border-slate-700 rounded-md overflow-hidden shrink-0">
            <select
              value={activeLevel}
              onChange={(e) => setActiveLevel(e.target.value)}
              className="h-full bg-transparent px-1.5 text-[10.5px] font-semibold text-white leading-none whitespace-nowrap focus:outline-none"
            >
              {levels.map((lvl) => (
                <option key={lvl.id} value={lvl.id} className="bg-slate-900">
                  {lvl.name} (+{lvl.elevation}m)
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowLevelManagerModal(true)}
              className="h-full px-1.5 bg-sky-600 hover:bg-sky-500 text-[10px] font-bold text-white border-l border-slate-700 whitespace-nowrap transition"
              title="Buat Lantai 2 / Lantai Baru, Salin Denah & Geser Lantai"
            >
              + Lantai
            </button>
          </div>

          {/* Modify Quick Tools (Duplicate, Rotate 90°, Mirror X) */}
          <div className="flex items-center gap-0.5 px-1 border-x border-slate-800">
            <button
              onClick={duplicateSelectedElement}
              disabled={!selectedId && selectedIds.length === 0}
              className="h-7 w-6 flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 transition"
              title="Duplicate Elemen Terpilih (CO)"
            >
              <Copy size={11} />
            </button>
            <button
              onClick={rotateSelected90}
              disabled={!selectedId && selectedIds.length === 0}
              className="h-7 w-6 flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 transition"
              title="Putar 90° Elemen Terpilih (RO)"
            >
              <RotateCw size={11} />
            </button>
            <button
              onClick={mirrorSelectedX}
              disabled={!selectedId && selectedIds.length === 0}
              className="h-7 w-6 flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 transition"
              title="Mirror X Elemen Terpilih (MM)"
            >
              <FlipHorizontal2 size={11} />
            </button>
          </div>

          {/* Assets & Inspection */}
          <button
            onClick={() => setShowSampleAssetsModal(true)}
            className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 text-[10.5px] font-bold text-white shadow-sm whitespace-nowrap transition"
            title="Buka library Property: Interior, Exterior, Family, model 3D & tekstur"
          >
            <Sparkles size={11} />
            <span>Property</span>
          </button>

          <button
            onClick={() => setShowMaterialPriceModal(true)}
            className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-amber-950/70 hover:bg-amber-900 border border-amber-700/70 text-[10.5px] font-semibold text-amber-200 whitespace-nowrap transition"
            title="Katalog & Editor Harga Material"
          >
            <Tags size={11} />
            <span>Material</span>
          </button>

          <button
            onClick={toggleXrayMode}
            className={`h-7 flex items-center gap-1 px-1.5 rounded-md text-[10.5px] font-bold border whitespace-nowrap transition ${
              xrayConfig.enabled
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title="Mode X-Ray Canvas tersinkronisasi RAB"
          >
            <ScanEye size={11} />
            <span>X-Ray</span>
          </button>

          <button
            onClick={() => setShowToolsGuideModal(true)}
            className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-slate-800/90 border border-slate-700 hover:bg-slate-700 text-[10.5px] font-semibold text-sky-300 whitespace-nowrap transition"
            title="Annotate / Deskripsi Tools — Daftar tools & aset 2D/3D"
          >
            <BookOpen size={11} />
            <span>Annotate</span>
          </button>
        </div>

        {/* Kanan: Clash, RAB, Render & Export */}
        <div className="flex flex-wrap items-center gap-1">
          {/* BIM Clash & RAB */}
          <div className="flex items-center gap-1 pr-1 border-r border-slate-800">
            <button
              onClick={refreshClashes}
              className={`h-7 flex items-center gap-1 px-1.5 rounded-md text-[10.5px] font-semibold border whitespace-nowrap transition ${
                clashes.length > 0
                  ? 'bg-rose-950/80 border-rose-700 text-rose-300 hover:bg-rose-900'
                  : 'bg-slate-800 border-slate-700 text-emerald-400 hover:bg-slate-700'
              }`}
              title="Clash Detection"
            >
              <ShieldAlert size={11} />
              <span>{clashes.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAuditModal(true)}
              className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-[10.5px] font-bold text-white whitespace-nowrap transition"
              title="Cek Layak & Inspeksi Standarisasi Bangunan + Auto-Repair Struktur (tambah tiang/pondasi otomatis)"
            >
              <ClipboardCheck size={11} />
              <span>Cek Layak</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const st = useBimStore.getState();
                const turningOn = !st.xrayConfig?.enabled;
                st.updateXrayConfig?.({
                  enabled: turningOn,
                  showAnatomy: true,
                  showCostLabels: true,
                  labelMode: 'ringkas',
                });
                st.setVisualStyle?.(turningOn ? 'xray' : 'shaded');
                (st.elements || []).forEach((el) => {
                  if (el?.type === 'roof' || el?.type === 'sengRoof') {
                    st.updateElement?.(el.id, { roofCoveringVisible: !turningOn });
                  }
                });
                st.setStatusMessage?.(
                  turningOn
                    ? 'Mode Inspeksi Struktur aktif: Genteng disembunyikan, beton transparan, besi/plat/rangka menyala (Label: Ringkas).'
                    : 'Mode Inspeksi Struktur dimatikan — kembali ke tampilan normal.'
                );
              }}
              className={`h-7 flex items-center gap-1 px-1.5 rounded-md text-[10.5px] font-bold border whitespace-nowrap transition ${
                xrayConfig?.enabled
                  ? 'bg-cyan-600 border-cyan-300 text-white shadow'
                  : 'bg-slate-800 border-cyan-500/40 text-cyan-200 hover:bg-slate-700'
              }`}
              title="1-Klik Inspeksi Struktur: sembunyikan genteng, beton kaca, besi/cakar ayam/wiremesh/rangka atap menyala, label Ringkas"
            >
              <ScanEye size={11} />
              <span>Inspeksi</span>
            </button>

            <button
              onClick={() => setShowScheduleModal(true)}
              className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-[10.5px] font-semibold text-white whitespace-nowrap transition"
            >
              <Table2 size={11} />
              <span>RAB</span>
            </button>
          </div>

          {/* Render & Output */}
          <button
            onClick={() => setShowRenderModal(true)}
            className="h-7 flex items-center gap-1 px-2 rounded-md bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:from-violet-500 hover:to-amber-400 text-[10.5px] font-black text-white shadow-sm whitespace-nowrap transition"
            title="Render ke Real-Life Fotorealistis + Auto Prompt & Copy ke Google Gemini / ChatGPT"
          >
            <Wand2 size={11} />
            <span>Render Real-Life</span>
          </button>

          <button
            onClick={() => setShowA3ExportModal(true)}
            className="h-7 flex items-center gap-1 px-1.5 rounded-md bg-gradient-to-r from-sky-600 to-emerald-600 hover:from-sky-500 hover:to-emerald-500 text-[10.5px] font-bold text-white shadow-sm whitespace-nowrap transition"
            title="Export Gambar Kerja DED Lengkap & Denah Halaman Kertas A3 (8 Lembar)"
          >
            <Printer size={11} />
            <span>DED A3 (Gambar Kerja)</span>
          </button>

          {/* Export 3D & CAD Dropdown Menu (GLB, Blender .py, SketchUp .dae / .rb, IFC4, DXF, HTML5) */}
          <div ref={exportMenuRef} className="relative">
            <button
              onClick={() => setShowExportMenu((v) => !v)}
              className={`h-7 flex items-center gap-1 px-1.5 rounded-md text-[10.5px] font-bold border transition whitespace-nowrap ${
                showExportMenu
                  ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                  : 'bg-slate-800 border-sky-500/50 text-sky-200 hover:bg-slate-700'
              }`}
              title="Export GLB, Blender Python (.py), SketchUp (.dae / .rb), IFC4, DXF, & HTML5 3D"
            >
              <Download size={12} />
              <span>Export 3D</span>
              <ChevronDown size={11} className={`transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-9 z-50 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-xs">
                <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                    Export 3D, CAD &amp; BIM
                  </span>
                  <button
                    onClick={() => setShowExportMenu(false)}
                    className="text-[10px] text-slate-400 hover:text-white"
                  >
                    Tutup
                  </button>
                </div>
                <div className="p-1.5 space-y-1">
                  <button
                    onClick={handleExportGLB}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-sky-950/70 flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-bold text-white group-hover:text-cyan-300">Export GLB (.glb)</div>
                      <div className="text-[10px] text-slate-400">Binary glTF 2.0 (Blender, Unity, Unreal, 3D Viewer)</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px] font-bold">.GLB</span>
                  </button>

                  <button
                    onClick={handleExportBlenderPy}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-orange-950/60 flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-bold text-white group-hover:text-orange-300">Export Python Blender (.py)</div>
                      <div className="text-[10px] text-slate-400">Script bpy + Collections, BSDF, Sun &amp; Camera</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-orange-950 text-orange-300 font-mono text-[10px] font-bold">.PY</span>
                  </button>

                  <button
                    onClick={handleExportSketchUpDAE}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-950/60 flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-bold text-white group-hover:text-rose-300">Export SketchUp 3D (.dae)</div>
                      <div className="text-[10px] text-slate-400">COLLADA 1:1 — Langsung File → Import di SketchUp</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 font-mono text-[10px] font-bold">SKP/.DAE</span>
                  </button>

                  <button
                    onClick={handleExportSketchUpRB}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-rose-950/60 flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-bold text-white group-hover:text-rose-300">Export SketchUp Ruby (.rb)</div>
                      <div className="text-[10px] text-slate-400">Native SketchUp Groups &amp; Tags → Save As .skp</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950 text-amber-300 font-mono text-[10px] font-bold">.RB</span>
                  </button>

                  <div className="border-t border-slate-800 my-1" />

                  <button
                    onClick={() => {
                      setShowExportMenu(false);
                      exportToIFC4(elements, levels, materials, budgetConfig.projectName, useBimStore.getState());
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between text-amber-200"
                  >
                    <span className="font-semibold">Export BIM IFC4 (.ifc)</span>
                    <span className="font-mono text-[10px] text-amber-400">.IFC</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowExportMenu(false);
                      ifcInputRef.current?.click();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between text-slate-300"
                  >
                    <span>Import File IFC (.ifc)</span>
                    <Upload size={12} />
                  </button>

                  <button
                    onClick={() => {
                      setShowExportMenu(false);
                      exportLevelToDXF(elements, currentLevelObj, useBimStore.getState());
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between text-cyan-200"
                  >
                    <span className="font-semibold">Export Denah 2D AutoCAD (.dxf)</span>
                    <span className="font-mono text-[10px] text-cyan-400">.DXF</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowExportMenu(false);
                      exportToStandaloneHTML(elements, levels, materials, families, budgetConfig, useBimStore.getState());
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-950/60 flex items-center justify-between text-emerald-300"
                  >
                    <span className="font-semibold">Export HTML5 3D Standalone (.html)</span>
                    <span className="font-mono text-[10px] text-emerald-400">.HTML</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dialog Peringatan & Cek WebGPU Enterprise (Stage A) */}
      <Suspense fallback={null}>
        <EnterpriseWarningModal />
      </Suspense>

      {/* Modal Kerangka Aktivasi Enterprise (deteksi otomatis public/enterprise/) */}
      {showEnterpriseModal &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-violet-500/45 shadow-2xl overflow-hidden text-slate-100">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-gradient-to-r from-violet-950/70 to-slate-900">
                <div className="flex items-center gap-2">
                  <Crown size={18} className="text-amber-300" />
                  <div>
                    <h3 className="text-sm font-bold text-white">3D-PR4Y Enterprise Mode</h3>
                    <p className="text-[10px] text-violet-300">Plugin Edition • Lisensi Tunggal Perusahaan</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEnterpriseModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <div
                  className={`p-3 rounded-xl border leading-snug ${
                    enterpriseCheck.status === 'found'
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                      : 'bg-slate-950/80 border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="font-bold mb-1">
                    {enterpriseCheck.status === 'checking'
                      ? 'Memeriksa Plugin...'
                      : enterpriseCheck.status === 'found'
                      ? 'Paket Enterprise Terdeteksi'
                      : 'Paket Plugin Belum Terpasang'}
                  </div>
                  <p className="text-[11px] opacity-90">{enterpriseCheck.message}</p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300 block">
                    Kode Lisensi Enterprise (per perusahaan)
                  </label>
                  <input
                    type="text"
                    value={enterpriseKeyInput}
                    onChange={(e) => setEnterpriseKeyInput(e.target.value)}
                    placeholder="ENT-XXXX-XXXX-XXXX"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-violet-400"
                  />
                  <p className="text-[10px] text-slate-400 leading-snug">
                    Letakkan file plugin berlisensi Anda ke folder <code className="text-violet-300">public/enterprise/</code>. Skema validasi tanda tangan digital (ECDSA P-256), pesan sambutan perusahaan, &amp; renderer grafis nyata tercatat di <code className="text-sky-300">docs/ENTERPRISE-ARCHITECTURE.md</code>.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowEnterpriseModal(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    disabled
                    className="px-3 py-1.5 rounded-lg bg-violet-600/40 border border-violet-400/30 text-violet-200/70 font-bold cursor-not-allowed"
                    title="Aktivasi penuh akan dihubungkan setelah skema plugin Enterprise difinalisasi"
                  >
                    Aktifkan (Tahap Berikutnya)
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
      <StructuralAuditModal
        isOpen={showAuditModal}
        onClose={() => setShowAuditModal(false)}
      />
    </header>
  );
}
