import React, { useMemo, useRef, useState } from 'react';
import { X, Home, Calculator, ShieldCheck, Image, Layers, Video, Footprints, Download, Lock, Unlock, Eye, EyeOff, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useV36SuiteStore } from '../store/useV36SuiteStore';
import { INDONESIA_HOUSE_TEMPLATES, buildIndonesiaTemplateProject } from '../engine/indonesiaHouseTemplates';
import { buildAhspProcurementReport, downloadAhspCsv } from '../engine/ahspProcurementEngine';
import { runSniDesignAudit } from '../engine/sniDesignValidator';

export default function V36EnterpriseSuite() {
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const materials = useBimStore((s) => s.materials);
  const families = useBimStore((s) => s.families);
  const clashes = useBimStore((s) => s.clashes);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const toggleSegmentVisibility = useBimStore((s) => s.toggleSegmentVisibility);
  const refreshClashes = useBimStore((s) => s.refreshClashes);
  const selectElement = useBimStore((s) => s.selectElement);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const showTemplateModal = useV36SuiteStore((s) => s.showTemplateModal);
  const setShowTemplateModal = useV36SuiteStore((s) => s.setShowTemplateModal);
  const showAhspModal = useV36SuiteStore((s) => s.showAhspModal);
  const setShowAhspModal = useV36SuiteStore((s) => s.setShowAhspModal);
  const showSniModal = useV36SuiteStore((s) => s.showSniModal);
  const setShowSniModal = useV36SuiteStore((s) => s.setShowSniModal);
  const showTracePanel = useV36SuiteStore((s) => s.showTracePanel);
  const setShowTracePanel = useV36SuiteStore((s) => s.setShowTracePanel);
  const showLayerPanel = useV36SuiteStore((s) => s.showLayerPanel);
  const setShowLayerPanel = useV36SuiteStore((s) => s.setShowLayerPanel);
  const walkthrough = useV36SuiteStore((s) => s.walkthrough);
  const updateWalkthrough = useV36SuiteStore((s) => s.updateWalkthrough);
  const traceUnderlay = useV36SuiteStore((s) => s.traceUnderlay);
  const updateTraceUnderlay = useV36SuiteStore((s) => s.updateTraceUnderlay);
  const ahspConfig = useV36SuiteStore((s) => s.ahspConfig);
  const updateAhspConfig = useV36SuiteStore((s) => s.updateAhspConfig);
  const lockedTypes = useV36SuiteStore((s) => s.lockedTypes);
  const toggleLockedType = useV36SuiteStore((s) => s.toggleLockedType);

  const [ahspTab, setAhspTab] = useState('ahsp');
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const ahspReport = useMemo(
    () => (showAhspModal ? buildAhspProcurementReport(elements, levels, materials, families, ahspConfig) : null),
    [showAhspModal, elements, levels, materials, families, ahspConfig]
  );

  const sniAudit = useMemo(
    () => (showSniModal ? runSniDesignAudit(elements, levels, clashes) : null),
    [showSniModal, elements, levels, clashes]
  );

  const handleApplyTemplate = (tplId) => {
    const built = buildIndonesiaTemplateProject(tplId);
    const loadTemplateProject = useBimStore.getState().loadTemplateProject;
    if (typeof loadTemplateProject === 'function') {
      loadTemplateProject(built);
    } else {
      useBimStore.setState((prev) => ({
        levels: built.levels,
        activeLevel: built.levels[0].id,
        activeLevelId: built.levels[0].id,
        elements: built.elements,
        hiddenElementIds: {},
        selectedId: null,
        selectedIds: [],
        clashes: [],
        ignoredClashKeys: [],
        budgetConfig: { ...prev.budgetConfig, projectName: built.template.name, initialized: true },
        statusMessage: 'Template ' + built.template.name + ' diterapkan (' + built.elements.length + ' elemen lengkap + furnitur & sanitair)!',
      }));
    }
    setShowTemplateModal(false);
  };

  const handleUploadTraceImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setStatusMessage('Pilih gambar denah JPG atau PNG dengan ukuran maksimal 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateTraceUnderlay({ enabled: true, imageUrl: String(reader.result), fileName: file.name });
      setViewMode('2d');
      setStatusMessage('Denah gambar "' + file.name + '" dimuat di latar 2D! Sesuaikan skala lalu jiplak dengan tool Wall.');
    };
    reader.onerror = () => setStatusMessage('Gagal membaca gambar denah. Coba pilih kembali file tersebut.');
    reader.readAsDataURL(file);
  };

  const handleToggleVideoRecord = () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    const canvas = document.querySelector('canvas');
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setStatusMessage('Browser ini tidak mendukung perekaman video Canvas WebGL.');
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm' });
      chunksRef.current = [];
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '3D-PR4Y-Tour-Video.webm';
        a.click();
        URL.revokeObjectURL(url);
        setStatusMessage('Video Tur 3D berhasil diunduh (3D-PR4Y-Tour-Video.webm)!');
      };
      mr.start();
      recorderRef.current = mr;
      setIsRecording(true);
      setStatusMessage('Merekam Video Tur 3D... Putar kamera atau berjalan dengan WASD, lalu klik Stop untuk menyimpan.');
    } catch (err) {
      setStatusMessage('Gagal memulai perekaman video: ' + (err?.message || 'Error'));
    }
  };

  const LAYER_GROUPS = [
    { key: 'wall', label: 'Dinding & Partisi' },
    { key: 'door', label: 'Pintu' },
    { key: 'window', label: 'Jendela' },
    { key: 'roof', label: 'Atap (Genteng/Seng)' },
    { key: 'floor', label: 'Pelat Lantai' },
    { key: 'ceiling', label: 'Plafon' },
    { key: 'column', label: 'Kolom Struktur' },
    { key: 'beam', label: 'Balok Ring' },
    { key: 'foundation', label: 'Pondasi' },
    { key: 'stair', label: 'Tangga' },
    { key: 'family', label: 'Furnitur, Sanitair & Pagar' },
    { key: 'moulding', label: 'Lis Bangunan' },
    { key: 'electricity', label: 'Listrik & Lampu' },
    { key: 'pvcPipe', label: 'Pipa PVC' },
  ];

  return (
    <>
      {/* 1. FLOATING HUD: FIRST-PERSON WALKTHROUGH & VIDEO RECORDER */}
      {(walkthrough.enabled || isRecording) && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-950/92 border border-cyan-400/60 shadow-2xl backdrop-blur text-xs">
          <Footprints size={14} className="text-cyan-300" />
          <span className="font-bold text-white">
            {walkthrough.enabled ? 'Walkthrough AKTIF: WASD/Panah jalan • Drag lihat • Q/E naik-turun' : 'Sedang Merekam Video Tur 3D'}
          </span>
          <button
            onClick={handleToggleVideoRecord}
            className={'px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 ' + (isRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 text-rose-300 border border-rose-500/50')}
          >
            <Video size={12} />
            <span>{isRecording ? 'Stop & Simpan .webm' : 'Rekam Video'}</span>
          </button>
          {walkthrough.enabled && (
            <button
              onClick={() => updateWalkthrough({ enabled: false })}
              className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold"
            >
              Keluar
            </button>
          )}
        </div>
      )}

      {/* 2. FLOATING PANEL: TRACE-TO-3D (UNDERLAY DENAH GAMBAR) */}
      {showTracePanel && (
        <div className="fixed top-16 right-4 z-50 w-72 rounded-2xl bg-slate-900/95 border border-cyan-500/60 shadow-2xl p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5"><Image size={14} /> Trace-to-3D (Jiplak Denah)</span>
            <button onClick={() => setShowTracePanel(false)} className="text-slate-400 hover:text-white"><X size={14} /></button>
          </div>
          <p className="text-[10px] text-slate-300">Mode ini untuk menjiplak secara manual. Untuk usulan model otomatis dari gambar, gunakan AI Architect dan unggah gambar di sana.</p>
          <button
            type="button"
            onClick={() => { setShowTracePanel(false); useBimStore.getState().setCommercialModal('aiArchitect', true); }}
            className="block w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-center font-bold text-white"
          >
            Analisis Denah dengan AI Architect
          </button>
          <label className="block w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-center font-bold text-white cursor-pointer">
            Unggah Gambar untuk Jiplak Manual (JPG / PNG)
            <input type="file" accept="image/png,image/jpeg" onChange={handleUploadTraceImage} className="hidden" />
          </label>
          {traceUnderlay.imageUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-300 truncate max-w-[160px]">{traceUnderlay.fileName}</span>
                <label className="flex items-center gap-1 cursor-pointer text-slate-200">
                  <input type="checkbox" checked={traceUnderlay.enabled} onChange={(e) => updateTraceUnderlay({ enabled: e.target.checked })} className="accent-cyan-400" />
                  Tampil
                </label>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-slate-400"><span>Lebar Skala Lahan</span><span className="font-mono text-cyan-300">{traceUnderlay.widthMeters} m</span></div>
                <input type="range" min="4" max="40" step="0.5" value={traceUnderlay.widthMeters} onChange={(e) => updateTraceUnderlay({ widthMeters: parseFloat(e.target.value) })} className="w-full accent-cyan-400" />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-slate-400"><span>Panjang Skala Lahan</span><span className="font-mono text-cyan-300">{traceUnderlay.heightMeters} m</span></div>
                <input type="range" min="4" max="40" step="0.5" value={traceUnderlay.heightMeters} onChange={(e) => updateTraceUnderlay({ heightMeters: parseFloat(e.target.value) })} className="w-full accent-cyan-400" />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-slate-400"><span>Transparansi Gambar</span><span className="font-mono text-amber-300">{Math.round(traceUnderlay.opacity * 100)}%</span></div>
                <input type="range" min="0.1" max="0.9" step="0.05" value={traceUnderlay.opacity} onChange={(e) => updateTraceUnderlay({ opacity: parseFloat(e.target.value) })} className="w-full accent-amber-400" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div><span className="text-slate-400 block">Geser X (m)</span><input type="number" step="0.5" value={traceUnderlay.offsetX} onChange={(e) => updateTraceUnderlay({ offsetX: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-white" /></div>
                <div><span className="text-slate-400 block">Geser Z (m)</span><input type="number" step="0.5" value={traceUnderlay.offsetZ} onChange={(e) => updateTraceUnderlay({ offsetZ: parseFloat(e.target.value) || 0 })} className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-white" /></div>
              </div>
              <button onClick={() => setViewMode('split')} className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold border border-slate-700">Buka Mode Split 2D + 3D</button>
            </div>
          )}
        </div>
      )}

      {/* 3. FLOATING PANEL: LAYER & LOCK MANAGER */}
      {showLayerPanel && (
        <div className="fixed top-16 right-4 z-50 w-72 rounded-2xl bg-slate-900/95 border border-indigo-500/60 shadow-2xl p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-indigo-300 flex items-center gap-1.5"><Layers size={14} /> Layer &amp; Lock Manager</span>
            <button onClick={() => setShowLayerPanel(false)} className="text-slate-400 hover:text-white"><X size={14} /></button>
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
            {LAYER_GROUPS.map((lg) => {
              const cnt = elements.filter((e) => e.type === lg.key).length;
              const hidden = Boolean(hiddenSegments[lg.key]);
              const locked = Boolean(lockedTypes[lg.key]);
              return (
                <div key={lg.key} className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
                  <span className={'truncate ' + (hidden ? 'text-slate-500 line-through' : 'text-slate-200')}>{lg.label} <span className="text-[10px] font-mono text-slate-500">({cnt})</span></span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => { if (typeof toggleSegmentVisibility === 'function') toggleSegmentVisibility(lg.key); else useBimStore.setState((st) => ({ hiddenSegments: { ...st.hiddenSegments, [lg.key]: !st.hiddenSegments?.[lg.key] } })); }} className={'p-1 rounded ' + (hidden ? 'bg-slate-800 text-slate-500' : 'bg-sky-900/60 text-sky-300')} title="Tampil/Sembunyi">
                      {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                    <button onClick={() => toggleLockedType(lg.key)} className={'p-1 rounded ' + (locked ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400')} title="Kunci Layer">
                      {locked ? <Lock size={12} /> : <Unlock size={12} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. MODAL: GALERI TEMPLATE RUMAH INDONESIA (12 TIPE LENGKAP + FURNITUR, PAGAR & GERBANG) */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') setShowTemplateModal(false);
          }}
        >
          <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Home size={16} className="text-cyan-400" /> Galeri Template Rumah Lengkap ({INDONESIA_HOUSE_TEMPLATES.length} Tipe + Furnitur, Pagar &amp; Gerbang)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Pilih tipe bangunan populer lengkap dengan sekat, pintu, jendela, sanitair, kitchen set, septic tank, pagar keliling &amp; atap 3D.
                </p>
              </div>
              <button onClick={() => setShowTemplateModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white shrink-0">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto">
              {INDONESIA_HOUSE_TEMPLATES.map((tpl) => {
                const priceLabel = tpl.totalPackagePrice
                  ? 'Rp ' + Math.round(tpl.totalPackagePrice / 1_000_000).toLocaleString('id-ID') + ' jt'
                  : tpl.buildingPrice
                  ? 'Rp ' + Math.round(tpl.buildingPrice / 1_000_000).toLocaleString('id-ID') + ' jt'
                  : 'Paket Lengkap';
                return (
                  <div key={tpl.id} className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-cyan-500/70 transition flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-extrabold text-white leading-snug">{tpl.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 shrink-0">
                          {priceLabel}
                        </span>
                      </div>
                      <div className="text-[10px] font-bold text-cyan-300 mt-1">
                        {tpl.badge} • LB {tpl.buildingAreaM2 || '-'} m² / LT {tpl.landAreaM2 || '-'} m²
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{tpl.description}</p>
                    </div>
                    <button
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow transition"
                    >
                      Gunakan Template Ini →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: RAB AHSP KONTRAKTOR + BELANJA MATERIAL + KURVA-S */}
      {showAhspModal && ahspReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
            <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black text-white flex items-center gap-2"><Calculator size={16} className="text-emerald-400" /> RAB AHSP Kontraktor, Daftar Belanja &amp; Kurva-S</h2>
                <p className="text-[11px] text-slate-400">Pemisahan Bahan, Upah Tukang, Alat, Overhead/PPN + Konversi Belanja Toko Bangunan &amp; Time Schedule.</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => downloadAhspCsv(ahspReport, budgetConfig.projectName)} className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5">
                  <Download size={13} /> Export Excel (CSV)
                </button>
                <button onClick={() => setShowAhspModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"><X size={16} /></button>
              </div>
            </div>

            {/* Tab Switcher + Parameter Bar */}
            <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                {[
                  { id: 'ahsp', label: '1. Breakdown AHSP' },
                  { id: 'buy', label: '2. Daftar Belanja Toko (' + ahspReport.procurement.length + ')' },
                  { id: 'scurve', label: '3. Jadwal & Kurva-S (' + ahspReport.durationWeeks + ' Mgg)' },
                ].map((tb) => (
                  <button key={tb.id} onClick={() => setAhspTab(tb.id)} className={'px-3 py-1.5 rounded-lg font-bold transition ' + (ahspTab === tb.id ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700')}>
                    {tb.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <label className="text-slate-400">Overhead % <input type="number" min="0" max="30" value={ahspConfig.overheadPct} onChange={(e) => updateAhspConfig({ overheadPct: Number(e.target.value) || 0 })} className="w-12 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-white ml-1" /></label>
                <label className="text-slate-400">PPN % <input type="number" min="0" max="20" value={ahspConfig.ppnPct} onChange={(e) => updateAhspConfig({ ppnPct: Number(e.target.value) || 0 })} className="w-12 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-white ml-1" /></label>
                <label className="text-slate-400">Durasi (Mgg) <input type="number" min="4" max="48" value={ahspConfig.durationWeeks} onChange={(e) => updateAhspConfig({ durationWeeks: Number(e.target.value) || 16 })} className="w-12 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-white ml-1" /></label>
              </div>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
              {ahspTab === 'ahsp' && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><div className="text-[10px] text-slate-400">Total Bahan</div><div className="font-mono font-bold text-cyan-300 text-sm">Rp {ahspReport.totals.rawMaterialTotal.toLocaleString('id-ID')}</div></div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><div className="text-[10px] text-slate-400">Upah Tukang ({ahspConfig.laborRatioPct}%)</div><div className="font-mono font-bold text-amber-300 text-sm">Rp {ahspReport.totals.rawLaborTotal.toLocaleString('id-ID')}</div></div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800"><div className="text-[10px] text-slate-400">Alat + Overhead + PPN</div><div className="font-mono font-bold text-indigo-300 text-sm">Rp {(ahspReport.totals.rawToolTotal + ahspReport.totals.overheadCost + ahspReport.totals.ppnCost).toLocaleString('id-ID')}</div></div>
                    <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50"><div className="text-[10px] text-emerald-200">Grand Total Kontrak</div><div className="font-mono font-black text-emerald-300 text-sm">Rp {ahspReport.totals.contractTotal.toLocaleString('id-ID')}</div></div>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead><tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400"><th className="py-2">Tahap Pekerjaan</th><th className="text-right">Bahan</th><th className="text-right">Upah</th><th className="text-right">Alat</th><th className="text-right">Subtotal</th><th className="text-right">Bobot</th></tr></thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                      {ahspReport.phases.map((ph) => (
                        <tr key={ph.id} className="hover:bg-slate-800/40"><td className="py-2 font-sans font-semibold text-white">{ph.name}</td><td className="text-right text-cyan-200">Rp {ph.matCost.toLocaleString('id-ID')}</td><td className="text-right text-amber-200">Rp {ph.laborCost.toLocaleString('id-ID')}</td><td className="text-right text-slate-300">Rp {ph.toolCost.toLocaleString('id-ID')}</td><td className="text-right font-bold text-emerald-300">Rp {ph.subtotal.toLocaleString('id-ID')}</td><td className="text-right text-slate-400">{ph.weightPct}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {ahspTab === 'buy' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {ahspReport.procurement.map((pr) => (
                    <div key={pr.item} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-white">{pr.item}</div>
                        <div className="text-[10px] text-slate-400">{pr.spec}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-base font-black text-amber-300">{pr.qty}</span>
                        <span className="text-[10px] text-slate-300 ml-1">{pr.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {ahspTab === 'scurve' && (
                <div className="space-y-4">
                  {/* SVG S-Curve Graphic */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-[11px] font-bold text-cyan-300 mb-2">Grafik Kurva-S Progres Kumulatif (0% - 100%)</div>
                    <svg viewBox="0 0 640 160" className="w-full h-36">
                      <line x1="36" y1="136" x2="620" y2="136" stroke="#334155" strokeWidth="1" />
                      <line x1="36" y1="16" x2="36" y2="136" stroke="#334155" strokeWidth="1" />
                      {[0, 25, 50, 75, 100].map((pct) => {
                        const y = 136 - (pct / 100) * 120;
                        return <g key={pct}><line x1="36" y1={y} x2="620" y2={y} stroke="#1e293b" strokeDasharray="3 3" /><text x="30" y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="9">{pct}%</text></g>;
                      })}
                      <polyline
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="2.8"
                        points={ahspReport.weeklyCurve.map((pt, idx) => {
                          const x = 36 + ((idx + 1) / ahspReport.durationWeeks) * 580;
                          const y = 136 - (pt.cumPct / 100) * 120;
                          return x.toFixed(1) + ',' + y.toFixed(1);
                        }).join(' ')}
                      />
                    </svg>
                  </div>
                  {/* Gantt Bars */}
                  <div className="space-y-1.5">
                    {ahspReport.phases.map((ph) => {
                      const leftPct = ((ph.startWeek - 1) / ahspReport.durationWeeks) * 100;
                      const widthPct = ((ph.endWeek - ph.startWeek + 1) / ahspReport.durationWeeks) * 100;
                      return (
                        <div key={ph.id} className="grid grid-cols-12 items-center gap-2">
                          <div className="col-span-4 truncate text-[11px] font-semibold text-slate-200">{ph.name}</div>
                          <div className="col-span-7 h-5 rounded bg-slate-950 border border-slate-800 relative overflow-hidden">
                            <div className="absolute top-0.5 bottom-0.5 rounded bg-gradient-to-r from-sky-500 to-emerald-500 text-[9px] font-bold text-slate-950 flex items-center justify-center" style={{ left: leftPct + '%', width: Math.max(6, widthPct) + '%' }}>
                              M{ph.startWeek}-M{ph.endWeek}
                            </div>
                          </div>
                          <div className="col-span-1 text-right font-mono text-[10px] text-amber-300">{ph.weightPct}%</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL: ASISTEN VALIDASI DESAIN SNI & PBG */}
      {showSniModal && sniAudit && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[84vh]">
            <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-white flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-400" /> Asisten Validasi Desain SNI &amp; PBG</h2>
                <p className="text-[11px] text-slate-400">Audit otomatis ventilasi, pintu, tangga multi-lantai, kelistrikan PUIL 2011, sanitasi PBG &amp; Clash.</p>
              </div>
              <button onClick={() => setShowSniModal(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"><X size={16} /></button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Skor Kelayakan Teknis Bangunan</div>
                  <div className="text-sm font-black text-emerald-300">{sniAudit.grade}</div>
                </div>
                <div className="text-3xl font-black font-mono text-white">{sniAudit.score}<span className="text-sm text-slate-400">/100</span></div>
              </div>
              <div className="space-y-2">
                {sniAudit.items.map((it) => (
                  <div key={it.id} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-start justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      {it.status === 'pass' ? <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" /> : it.status === 'warn' ? <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" /> : <XCircle size={16} className="text-rose-400 shrink-0 mt-0.5" />}
                      <div>
                        <div className="font-bold text-white">{it.title} <span className="text-[9px] font-mono text-slate-400 ml-1">[{it.category}]</span></div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{it.detail}</div>
                        <div className="text-[10.5px] text-sky-300 mt-1">Saran: {it.recommendation}</div>
                      </div>
                    </div>
                    {it.targetId && (
                      <button onClick={() => { selectElement(it.targetId); setShowSniModal(false); }} className="shrink-0 px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-600 text-[10px] font-bold text-slate-200 hover:text-white">
                        Pilih
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
