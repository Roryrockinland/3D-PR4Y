import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  ChevronDown,
  Database,
  Building2,
  FileSpreadsheet,
  FileText,
  Box,
  FileCode2,
  AlertTriangle,
  Sun,
  Footprints,
  Gauge,
  Image,
  Calculator,
  ShieldCheck,
  Layers,
  Globe,
  Upload,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import { GRAPHICS_QUALITY_PRESETS } from './GraphicsQualitySelector';
import { INTERIOR_STYLE_PRESETS, applyStylePresetToElements } from '../engine/interiorStylePresets';
import { exportClientProposalPrint } from '../utils/clientProposalExporter';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from '../utils/projectThumbnails';
import Tahap6StudioSuiteModal from './Tahap6StudioSuiteModal';

/**
 * Menu Terpadu Header Atas (3D-PR4Y)
 * Menggabungkan Kualitas Grafis, Proyek & Template, Ekspor Komersial, Gambar Kerja,
 * Analisis BIM/SNI, & Visualisasi 3D ke dalam 1 dropdown Portal yang tidak pernah terpotong.
 */
export default function UnifiedStudioMenu() {
  const [open, setOpen] = useState(false);
  const [tahap6Modal, setTahap6Modal] = useState({ open: false, tab: 'renovation' });
  const [coords, setCoords] = useState({ top: 56, left: 16, maxHeight: 520 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const excelInputRef = useRef(null);

  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const setWalkthroughActive = useBimStore((s) => s.setWalkthroughActive);
  const walkthroughActive = useBimStore((s) => Boolean(s.walkthroughActive));
  const setViewMode = useBimStore((s) => s.setViewMode);
  const graphicsQuality = useBimStore((s) => s.graphicsQuality || 'low');
  const setGraphicsQuality = useBimStore((s) => s.setGraphicsQuality);
  const realisticRenderEnabled = useBimStore((s) => Boolean(s.realisticRenderEnabled));
  const setRealisticRenderEnabled = useBimStore((s) => s.setRealisticRenderEnabled);
  const companyName = useBimStore((s) => s.companyName);

  const setShowTemplateModal = useV36SuiteStore((s) => s.setShowTemplateModal);
  const setShowAhspModal = useV36SuiteStore((s) => s.setShowAhspModal);
  const setShowSniModal = useV36SuiteStore((s) => s.setShowSniModal);
  const setShowTracePanel = useV36SuiteStore((s) => s.setShowTracePanel);
  const setShowLayerPanel = useV36SuiteStore((s) => s.setShowLayerPanel);

  const updateMenuPosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const menuWidth = Math.min(340, window.innerWidth - 16);
    const idealLeft = rect.right - menuWidth;
    const clampedLeft = Math.max(8, Math.min(idealLeft, window.innerWidth - menuWidth - 8));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 160);
    const maxHeight = Math.max(220, window.innerHeight - top - 16);
    setCoords({ top, left: clampedLeft, maxHeight, width: menuWidth });
  };

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handleOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        btnRef.current &&
        !btnRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleResize = () => updateMenuPosition();

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
    };
  }, [open]);

  const closeAndRun = (fn) => {
    setOpen(false);
    if (typeof fn === 'function') fn();
  };

  const handleExportExcel = () => {
    const st = useBimStore.getState();
    st.setStatusMessage('Menyiapkan Excel RAB (.xlsx)...');
    import('../utils/excelRabExporter')
      .then(({ exportRabToExcelXlsx }) => {
        exportRabToExcelXlsx({
          elements: st.elements,
          levels: st.levels,
          materials: st.materials,
          families: st.families,
          budgetConfig: st.budgetConfig,
          companyName: st.companyName,
        });
        st.setStatusMessage('Excel RAB (.xlsx) 3-Sheet berhasil diekspor!');
      })
      .catch((e) => st.setStatusMessage('Gagal ekspor Excel: ' + (e?.message || 'Error')));
  };

  const handleImportExcelFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const st = useBimStore.getState();
    st.setStatusMessage('Membaca & menyinkronkan Excel RAB (.xlsx)...');
    try {
      const buf = await file.arrayBuffer();
      const { importRabFromExcelXlsx } = await import('../utils/excelRabExporter');
      const result = importRabFromExcelXlsx(buf, st.materials || {});
      useBimStore.setState({ materials: result.updatedMaterials });
      st.setStatusMessage(
        `Sinkron Excel RAB selesai: ${result.materialChangesCount} harga material diperbarui dari "${file.name}".`
      );
    } catch (err) {
      st.setStatusMessage('Gagal impor Excel RAB: ' + (err?.message || 'Format file tidak dikenali'));
    }
  };

  const handleExportPdf = () => {
    const st = useBimStore.getState();
    import('../utils/pdfReportExporter')
      .then(({ openPdfRabReport }) => {
        openPdfRabReport({
          elements: st.elements,
          levels: st.levels,
          materials: st.materials,
          families: st.families,
          budgetConfig: st.budgetConfig,
          companyName: st.companyName,
        });
      })
      .catch((e) => st.setStatusMessage('Gagal membuat PDF: ' + (e?.message || 'Error')));
  };

  const handleExportGlb = () => {
    import('../utils/model3dExporter')
      .then(({ exportSceneToGLB }) => exportSceneToGLB(window.__PR4Y_THREE_SCENE__))
      .then(() => useBimStore.getState().setStatusMessage('Model 3D .GLB bersih berhasil diekspor!'))
      .catch((e) => useBimStore.getState().setStatusMessage(e?.message || 'Gagal ekspor GLB'));
  };

  const handleExportObj = () => {
    import('../utils/model3dExporter')
      .then(({ exportSceneToOBJ }) => {
        exportSceneToOBJ(window.__PR4Y_THREE_SCENE__);
        useBimStore.getState().setStatusMessage('Model 3D .OBJ bersih berhasil diekspor!');
      })
      .catch((e) => useBimStore.getState().setStatusMessage(e?.message || 'Gagal ekspor OBJ'));
  };

  const itemClass =
    'w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-800/90 transition flex items-start gap-2.5 text-xs leading-snug whitespace-normal';

  return (
    <>
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleImportExcelFile}
        style={{ display: 'none' }}
      />
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap shrink-0 ' +
          (open
            ? 'bg-emerald-600 border-emerald-300 text-white shadow-lg'
            : 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200 hover:bg-emerald-900')
        }
        title="Menu Terpadu: Grafis, Proyek IndexedDB, Template, Ekspor RAB/3D, Gambar Kerja, Clash MEP, Sun Path & Walkthrough"
      >
        <Sparkles size={13} />
        <span>Menu Pro</span>
        <ChevronDown size={12} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: coords.top + 'px',
              left: coords.left + 'px',
              width: (coords.width || 340) + 'px',
              maxHeight: coords.maxHeight + 'px',
              zIndex: 9999,
            }}
            className="bg-slate-900/98 backdrop-blur-xl border border-slate-600/80 rounded-2xl shadow-2xl overflow-y-auto p-2 space-y-2 text-slate-100"
          >
            {/* Header Kop */}
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Studio &amp; Fitur Pro
              </span>
              <span className="text-[10px] text-slate-400 truncate max-w-[170px]" title={companyName || '3D-PR4Y Studio'}>
                {companyName || '3D-PR4Y Studio'}
              </span>
            </div>

            {/* 1. KUALITAS GRAFIS */}
            <div className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-sky-300">
                <span className="flex items-center gap-1.5">
                  <Gauge size={12} /> Kualitas Grafis 3D
                </span>
                <span className="font-mono text-slate-400">{String(graphicsQuality).toUpperCase()}</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['low', 'medium', 'high']).map((q) => {
                  const spec = GRAPHICS_QUALITY_PRESETS[q];
                  const active = graphicsQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGraphicsQuality(q)}
                      title={spec.description}
                      className={
                        'py-1 rounded-lg text-[11px] font-bold border transition ' +
                        (active
                          ? 'bg-sky-600 border-sky-300 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {spec.label}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center justify-between pt-1.5 border-t border-slate-800 text-[10.5px] cursor-pointer text-slate-200">
                <span>Efek Fotorealistis (Opt-In, berat di laptop ringan)</span>
                <input
                  type="checkbox"
                  checked={realisticRenderEnabled}
                  onChange={(e) => setRealisticRenderEnabled && setRealisticRenderEnabled(e.target.checked)}
                  className="accent-amber-400"
                />
              </label>
            </div>

            {/* 1B. 1-KLIK TEMA ARSITEKTUR & PROPOSAL KLIEN PDF */}
            <div className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="text-[10px] font-bold uppercase text-amber-300">
                Tema Bangunan 1-Klik
              </div>
              <div className="grid grid-cols-2 gap-1">
                {INTERIOR_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.subtitle}
                    onClick={() => {
                      const st = useBimStore.getState();
                      const res = applyStylePresetToElements(st.elements || [], preset.id);
                      useBimStore.setState({ elements: res.elements });
                      st.setStatusMessage?.(`Tema "${preset.name}" diterapkan ke seluruh bangunan.`);
                      setOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-slate-100 flex items-center gap-1.5"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-500 shrink-0"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span className="truncate">{preset.name.replace(' (Default)', '')}</span>
                  </button>
                ))}
              </div>

              {/* Pintasan ke Galeri Template & Gaya Bangunan Multi-Negara (dikelola di Galeri + Admin Panel) */}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setCommercialModal?.('templateGallery', true);
                }}
                className="w-full py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Globe size={12} /> Gaya Multi-Negara &amp; Galeri Template
              </button>

              <button
                type="button"
                onClick={async () => {
                  const st = useBimStore.getState();
                  setOpen(false);
                  const [t3d, t2d] = await Promise.all([
                    capture3dThumbDataUrl().catch(() => ''),
                    Promise.resolve(render2dPlanThumbDataUrl(st)).catch(() => ''),
                  ]);
                  exportClientProposalPrint({
                    projectName: st.budgetConfig?.projectName || '3D-PR4Y Project',
                    elements: st.elements || [],
                    levels: st.levels || [],
                    budgetConfig: st.budgetConfig,
                    licenseInfo: st.licenseInfo,
                    thumb3d: t3d,
                    thumb2d: t2d,
                  });
                }}
                className="w-full py-1.5 px-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5"
              >
                <FileText size={12} /> Proposal Klien PDF (1-Klik + Logo &amp; RAB)
              </button>
            </div>

            {/* 2. PROYEK & TEMPLATE */}
            <div className="space-y-0.5">
              <div className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Proyek &amp; Template Bangunan
              </div>
              <button onClick={() => closeAndRun(() => setCommercialModal('aiArchitect', true))} className={itemClass}>
                <Sparkles size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-200">AI Architect &amp; Multi-Denah → 3D</div>
                  <div className="text-[10px] text-slate-400">Gemini / Claude / OpenAI baca denah L1-L2 &amp; bahan</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setCommercialModal('projectDb', true))} className={itemClass}>
                <Database size={14} className="text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Proyek Lokal IndexedDB (Auto-Save)</div>
                  <div className="text-[10px] text-slate-400">Simpan, muat, duplikasi &amp; hapus proyek offline</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setCommercialModal('templateGallery', true))} className={itemClass}>
                <Building2 size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-200">Galeri Template Bangunan (Rumah / Toko / Kos / Gedung)</div>
                  <div className="text-[10px] text-slate-400">19+ template siap pakai &amp; katalog admin — salinan bebas edit</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setShowTracePanel(true))} className={itemClass}>
                <Image size={14} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-200">Trace-to-3D (Jiplak Gambar Denah)</div>
                  <div className="text-[10px] text-slate-400">Unggah foto denah JPG/PNG sebagai latar 2D</div>
                </div>
              </button>
            </div>

            {/* 3. EKSPOR KOMERSIAL */}
            <div className="space-y-0.5 border-t border-slate-800 pt-1.5">
              <div className="px-2.5 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ekspor Dokumen &amp; Model 3D
              </div>
              <button onClick={() => closeAndRun(handleExportExcel)} className={itemClass}>
                <FileSpreadsheet size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-emerald-300">Ekspor Excel RAB (.XLSX 3-Sheet)</div>
                  <div className="text-[10px] text-slate-400">Rekap RAB rumus aktif, rincian BoQ &amp; analisa satuan</div>
                </div>
              </button>
              <button
                onClick={() => {
                  setOpen(false);
                  excelInputRef.current?.click();
                }}
                className={itemClass}
              >
                <Upload size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-300">Impor &amp; Sinkron Excel RAB (.XLSX)</div>
                  <div className="text-[10px] text-slate-400">Two-Way Sync: perbarui harga material langsung dari Excel</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(handleExportPdf)} className={itemClass}>
                <FileText size={14} className="text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-200">Cetak Laporan RAB &amp; Daftar Belanja PDF</div>
                  <div className="text-[10px] text-slate-400">Format siap cetak dengan kop &amp; tanda tangan</div>
                </div>
              </button>
              <div className="grid grid-cols-2 gap-1.5 px-2 pt-1">
                <button
                  onClick={() => closeAndRun(handleExportGlb)}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-sky-700 text-sky-200 font-bold text-[11px] flex items-center justify-center gap-1.5"
                >
                  <Box size={12} /> Ekspor .GLB
                </button>
                <button
                  onClick={() => closeAndRun(handleExportObj)}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-sky-700 text-sky-200 font-bold text-[11px] flex items-center justify-center gap-1.5"
                >
                  <Box size={12} /> Ekspor .OBJ
                </button>
              </div>
            </div>

            {/* 4. RAB AHSP & VALIDASI BIM */}
            <div className="space-y-0.5 border-t border-slate-800 pt-1.5">
              <div className="px-2.5 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                RAB &amp; Pemeriksaan BIM
              </div>
              <button onClick={() => closeAndRun(() => setCommercialModal('clashPanel', true))} className={itemClass}>
                <AlertTriangle size={14} className="text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-rose-300">Clash Detection MEP (Toleransi 2 cm)</div>
                  <div className="text-[10px] text-slate-400">Deteksi tabrakan pipa/duct vs struktur &amp; bukaan</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setShowAhspModal(true))} className={itemClass}>
                <Calculator size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-emerald-200">RAB AHSP Kontraktor, Belanja &amp; Kurva-S</div>
                  <div className="text-[10px] text-slate-400">Bahan, upah tukang, jadwal mingguan &amp; CSV</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setShowSniModal(true))} className={itemClass}>
                <ShieldCheck size={14} className="text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-sky-200">Asisten Validasi Desain SNI &amp; PBG</div>
                  <div className="text-[10px] text-slate-400">Cek ventilasi 10%, akses pintu, PUIL &amp; sanitasi</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setTahap6Modal({ open: true, tab: 'renovation' }))} className={itemClass}>
                <ShieldCheck size={14} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-200">Renovation Guard &amp; Biaya Bongkar</div>
                  <div className="text-[10px] text-slate-400">Kunci struktur eksisting + Demolition Cost Guard</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setTahap6Modal({ open: true, tab: 'diff' }))} className={itemClass}>
                <Layers size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-emerald-200">Visual Revision Diff &amp; RAB Delta</div>
                  <div className="text-[10px] text-slate-400">Bandingkan Before vs After (Hijau/Kuning/Merah + Rp)</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setTahap6Modal({ open: true, tab: 'comfort' }))} className={itemClass}>
                <Sun size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-200">Ventilation &amp; Traffic Heatmap (Skor 0–100)</div>
                  <div className="text-[10px] text-slate-400">Analisis angin silang, daylight WWR &amp; sirkulasi ruang</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setTahap6Modal({ open: true, tab: 'suppliers' }))} className={itemClass}>
                <Globe size={14} className="text-purple-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-purple-200">Direktori Supplier &amp; Industrial Contact</div>
                  <div className="text-[10px] text-slate-400">Cari produsen pintu, kaca, baja &amp; kontraktor per negara</div>
                </div>
              </button>
            </div>

            {/* 5. VISUALISASI 3D & LAYER */}
            <div className="space-y-0.5 border-t border-slate-800 pt-1.5">
              <div className="px-2.5 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Visualisasi 3D &amp; Kontrol Layer
              </div>
              <button onClick={() => closeAndRun(() => setCommercialModal('sunPathHud', true))} className={itemClass}>
                <Sun size={14} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-200">Simulasi Matahari (Sun Path &amp; Sky)</div>
                  <div className="text-[10px] text-slate-400">Atur jam 06:00–18:00 &amp; arah utara real-time</div>
                </div>
              </button>
              <button
                onClick={() =>
                  closeAndRun(() => {
                    setViewMode('3d');
                    setWalkthroughActive(!walkthroughActive);
                  })
                }
                className={itemClass}
              >
                <Footprints size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-cyan-200">
                    {walkthroughActive ? 'Keluar Mode Walkthrough' : 'Mode Walkthrough 1.65m (WASD)'}
                  </div>
                  <div className="text-[10px] text-slate-400">Jalan kaki di dalam bangunan + putar kamera 360°</div>
                </div>
              </button>
              <button onClick={() => closeAndRun(() => setShowLayerPanel(true))} className={itemClass}>
                <Layers size={14} className="text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-indigo-200">Layer &amp; Lock Manager</div>
                  <div className="text-[10px] text-slate-400">Tampil/sembunyi &amp; kunci elemen per kategori</div>
                </div>
              </button>
            </div>
          </div>,
          document.body
        )}
      <Tahap6StudioSuiteModal
        open={tahap6Modal.open}
        initialTab={tahap6Modal.tab}
        onClose={() => setTahap6Modal((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
