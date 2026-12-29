import React, { useState } from 'react';
import {
  ShieldAlert, Layers, CheckCircle2, Wallet, Calculator,
  Plus, Trash2, Wrench, AlertTriangle, Sparkles, ChevronLeft, ChevronRight,
  Tags, ScanEye, Eye, EyeOff, ChevronDown, ChevronUp, Sun, Sunrise, Sunset, Moon, Trees, Play, Pause
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import ActiveSegmentsDropdown from './ActiveSegmentsDropdown';
import { evaluateBudgetStatus } from '../engine/budgetEngine';
import { SUN_TIME_PRESETS, TERRAIN_PRESETS, formatHourClock } from '../engine/environmentEngine';

export default function ProjectBrowser() {
  const [showAddLevel, setShowAddLevel] = useState(false);
  const [showInjectForm, setShowInjectForm] = useState(false);
  const [injectAmount, setInjectAmount] = useState(25000000);
  const [injectNote, setInjectNote] = useState('');
  const [newLevelName, setNewLevelName] = useState('');
  const [newLevelElev, setNewLevelElev] = useState('');
  const [autoExtendStairs, setAutoExtendStairs] = useState(true);
  const [segmentsOpen, setSegmentsOpen] = useState(true);
  const [roomLabelsMenuOpen, setRoomLabelsMenuOpen] = useState(false);

  const tab = useBimStore((s) => s.activeBrowserTab);
  const setTab = useBimStore((s) => s.setActiveBrowserTab);
  const rightPanelCollapsed = useBimStore((s) => s.rightPanelCollapsed);
  const toggleRightPanel = useBimStore((s) => s.toggleRightPanel);
  const autoFixClash = useBimStore((s) => s.autoFixClash);
  const autoFixAllClashes = useBimStore((s) => s.autoFixAllClashes);
  const dismissClashWarning = useBimStore((s) => s.dismissClashWarning);
  const ignoredClashKeys = useBimStore((s) => s.ignoredClashKeys);
  const restoreDismissedClashes = useBimStore((s) => s.restoreDismissedClashes);

  const levels = useBimStore((s) => s.levels);
  const addLevel = useBimStore((s) => s.addLevel);
  const addFullTowerStair = useBimStore((s) => s.addFullTowerStair);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const setShowLevelManagerModal = useBimStore((s) => s.setShowLevelManagerModal);
  const elements = useBimStore((s) => s.elements);
  const families = useBimStore((s) => s.families);
  const clashes = useBimStore((s) => s.clashes);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const selectElement = useBimStore((s) => s.selectElement);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const materials = useBimStore((s) => s.materials);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const environmentConfig = useBimStore((s) => s.environmentConfig);
  const updateEnvironmentConfig = useBimStore((s) => s.updateEnvironmentConfig);
  const setSunTimePreset = useBimStore((s) => s.setSunTimePreset);
  const setTerrainType = useBimStore((s) => s.setTerrainType);
  const toggleXrayMode = useBimStore((s) => s.toggleXrayMode);
  const updateXrayConfig = useBimStore((s) => s.updateXrayConfig);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const hiddenElementIds = useBimStore((s) => s.hiddenElementIds);
  const toggleElementVisibility = useBimStore((s) => s.toggleElementVisibility);
  const toggleSegmentVisibility = useBimStore((s) => s.toggleSegmentVisibility);
  const autoOptimizeMaterialsForBudget = useBimStore((s) => s.autoOptimizeMaterialsForBudget);
  const injectBudget = useBimStore((s) => s.injectBudget);
  const showRoomLabels = useBimStore((s) => s.showRoomLabels);
  const showElectricityLabels = useBimStore((s) => s.showElectricityLabels);
  const toggleElectricityLabels = useBimStore((s) => s.toggleElectricityLabels);
  const toggleRoomLabels = useBimStore((s) => s.toggleRoomLabels);
  const renderQualityMode = useBimStore((s) => s.renderQualityMode);
  const setRenderQualityMode = useBimStore((s) => s.setRenderQualityMode);
  const cinemaConfig = useBimStore((s) => s.cinemaConfig);
  const updateCinemaConfig = useBimStore((s) => s.updateCinemaConfig);
  const setShowMaterialPriceModal = useBimStore((s) => s.setShowMaterialPriceModal);
  const setShowScheduleModal = useBimStore((s) => s.setShowScheduleModal);
  const setShowNewProjectModal = useBimStore((s) => s.setShowNewProjectModal);

  const budgetStatus = evaluateBudgetStatus(elements, levels, materials, families, budgetConfig);

  const barColor = budgetStatus.isOverBudget
    ? 'bg-rose-500'
    : budgetStatus.isNearLimit
    ? 'bg-amber-400'
    : 'bg-emerald-400';

  // v16.1: Tombol panah kiri kecil saat panel kanan disembunyikan
  if (rightPanelCollapsed) {
    return (
      <button
        onClick={toggleRightPanel}
        className="absolute top-1/2 -translate-y-1/2 right-0 z-30 flex flex-col items-center justify-center gap-1.5 pl-2 pr-1.5 py-3.5 rounded-l-xl bg-slate-900/82 hover:bg-sky-600 border border-r-0 border-slate-700/85 hover:border-sky-400 text-sky-300 hover:text-white shadow-2xl backdrop-blur-md transition"
        title="Tampilkan kembali panel Model, Clash & Limit Anggaran"
      >
        <ChevronLeft size={16} />
        {clashes.length > 0 && (
          <span className="px-1 py-0.5 rounded bg-rose-600 text-[9px] font-black text-white leading-none">
            {clashes.length}
          </span>
        )}
      </button>
    );
  }

  const handleCreateLevel = (e) => {
    e.preventDefault();
    addLevel(newLevelName, newLevelElev, autoExtendStairs);
    setNewLevelName('');
    setNewLevelElev('');
    setShowAddLevel(false);
  };

  // State lama 'prop' diarahkan ke model; tab lama lainnya ke anggaran.
  const activeTab = tab === 'prop' ? 'model' : tab === 'model' || tab === 'clashes' || tab === 'budget' ? tab : 'budget';

  return (
    <aside className="absolute top-3 right-3 bottom-3 z-30 w-80 bg-slate-900/78 border border-slate-700/85 rounded-2xl shadow-2xl backdrop-blur-md p-3 flex flex-col justify-between overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0 space-y-2.5">
        {/* Top Bar: 3 Tabs (Model | Clash | Anggaran) + Tombol Minimize Panah Kanan */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex-1 grid grid-cols-3 gap-0.5 bg-slate-950/75 border border-slate-700/70 p-1 rounded-xl">
            <button
              onClick={() => setTab('model')}
              className={`flex items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-bold transition ${
                activeTab === 'model'
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
              title="Segmen Aktif & Visibilitas Elemen"
            >
              <Layers size={11} /> Segmen
            </button>
            <button
              onClick={() => setTab('clashes')}
              className={`flex items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-bold transition ${
                activeTab === 'clashes'
                  ? 'bg-rose-600 text-white shadow'
                  : clashes.length > 0
                  ? 'text-rose-300 hover:text-white hover:bg-rose-950/60'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
              title="Peringatan Clash Detection"
            >
              <ShieldAlert size={11} /> {clashes.length}
            </button>
            <button
              onClick={() => setTab('budget')}
              className={`flex items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-bold transition ${
                activeTab === 'budget'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-emerald-300 hover:text-white hover:bg-slate-800/70'
              }`}
              title="Limit Anggaran, X-Ray & Matahari"
            >
              <Wallet size={11} /> Dana
            </button>
          </div>

          <button
            onClick={toggleRightPanel}
            className="p-2 rounded-xl bg-slate-950/75 hover:bg-sky-600 border border-slate-700/80 hover:border-sky-400 text-slate-300 hover:text-white transition shrink-0"
            title="Sembunyikan panel kanan agar canvas lebih lega"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto pr-0.5 space-y-3">
          {/* TAB 1: ACTIVE SEGMENTS (MENGGANTIKAN TREE MODEL LAMA) */}
          {activeTab === 'model' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-300">
                  Segmen Aktif ({elements.length})
                </span>
                <button
                  onClick={() => setShowLevelManagerModal(true)}
                  className="flex items-center gap-0.5 px-2 py-0.5 rounded bg-sky-600/25 hover:bg-sky-600 border border-sky-500/50 text-[10px] text-sky-300 hover:text-white font-bold transition"
                >
                  <Plus size={11} /> Buat / Geser Lantai
                </button>
              </div>

              {(() => {
                const roomEls = elements.filter((e) => e && e.type === 'room');
                const hiddenRoomCount = roomEls.filter((e) => hiddenElementIds?.[e.id]).length;
                const setManyRoomVisibility = (hide) => {
                  const nextHidden = { ...(hiddenElementIds || {}) };
                  for (const rm of roomEls) {
                    if (hide) nextHidden[rm.id] = true;
                    else delete nextHidden[rm.id];
                  }
                  useBimStore.setState({
                    hiddenElementIds: nextHidden,
                    showRoomLabels: !hide,
                  });
                };
                return (
                  <div className="rounded-lg border border-emerald-500/45 overflow-hidden bg-slate-950/50">
                    <div className="flex items-stretch">
                      <button
                        type="button"
                        onClick={toggleRoomLabels}
                        className={`flex-1 py-1.5 px-2.5 text-[11px] font-bold flex items-center justify-between transition ${
                          showRoomLabels
                            ? 'bg-emerald-950/70 hover:bg-emerald-900/75 text-emerald-200'
                            : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400'
                        }`}
                        title="Tampilkan atau sembunyikan semua label ruang hijau di 3D/2D"
                      >
                        <span className="flex items-center gap-1.5">
                          {showRoomLabels ? <Eye size={13} className="text-emerald-400" /> : <EyeOff size={13} />}
                          <span>Label Ruang Hijau ({roomEls.length})</span>
                        </span>
                        <span className="font-mono text-[10px]">
                          {showRoomLabels ? (hiddenRoomCount > 0 ? `${roomEls.length - hiddenRoomCount}/${roomEls.length}` : 'ON') : 'OFF'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomLabelsMenuOpen((v) => !v)}
                        className="px-2 bg-slate-900/90 hover:bg-emerald-900/60 border-l border-emerald-500/35 text-emerald-300 flex items-center justify-center transition"
                        title="Buka dropdown untuk sembunyikan/tampilkan tiap label ruang satu per satu"
                      >
                        {roomLabelsMenuOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    </div>

                    {roomLabelsMenuOpen && (
                      <div className="p-2 border-t border-emerald-500/30 space-y-1.5 bg-slate-950/90">
                        {roomEls.length === 0 ? (
                          <div className="text-[10px] text-slate-400 text-center py-1">
                            Belum ada label ruang di kanvas.
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-1 pb-0.5">
                              <button
                                type="button"
                                onClick={() => setManyRoomVisibility(false)}
                                className="flex-1 py-0.5 rounded bg-emerald-700/70 hover:bg-emerald-600 text-[9.5px] font-bold text-white"
                              >
                                Tampil Semua
                              </button>
                              <button
                                type="button"
                                onClick={() => setManyRoomVisibility(true)}
                                className="flex-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9.5px] font-bold text-slate-200"
                              >
                                Sembunyi Semua
                              </button>
                            </div>
                            <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                              {roomEls.map((rm) => {
                                const isRmHidden = Boolean(hiddenElementIds?.[rm.id]) || !showRoomLabels;
                                const area = ((Number(rm.dimensions?.[0]) || 1) * (Number(rm.dimensions?.[2]) || 1)).toFixed(1);
                                return (
                                  <div
                                    key={rm.id}
                                    className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded border text-[10px] transition ${
                                      selectedId === rm.id
                                        ? 'bg-emerald-900/50 border-emerald-400 text-white'
                                        : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:border-emerald-600/60'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => selectElement(rm.id)}
                                      className={`flex-1 text-left truncate ${isRmHidden ? 'line-through text-slate-500' : ''}`}
                                      title={`Pilih ${rm.name} (${area} m²)`}
                                    >
                                      {rm.name} <span className="text-[9px] text-slate-400 font-mono">({area}m²)</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!showRoomLabels && hiddenElementIds?.[rm.id]) {
                                          useBimStore.setState({ showRoomLabels: true });
                                        }
                                        toggleElementVisibility(rm.id);
                                      }}
                                      className={`p-1 rounded transition ${
                                        Boolean(hiddenElementIds?.[rm.id])
                                          ? 'bg-rose-950/70 text-rose-300 hover:bg-rose-900'
                                          : 'bg-emerald-950/80 text-emerald-300 hover:bg-emerald-900'
                                      }`}
                                      title={Boolean(hiddenElementIds?.[rm.id]) ? 'Tampilkan label ini' : 'Sembunyikan label ini'}
                                    >
                                      {Boolean(hiddenElementIds?.[rm.id]) ? <EyeOff size={11} /> : <Eye size={11} />}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Toggle Label Listrik / MCB */}
              <button
                type="button"
                onClick={toggleElectricityLabels}
                className={`w-full py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-between transition ${
                  showElectricityLabels !== false
                    ? 'bg-amber-950/60 border-amber-500/50 text-amber-200 hover:bg-amber-900/60'
                    : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'
                }`}
                title="Tampilkan atau sembunyikan badge ELECTRICITY / MCB di tampilan 3D"
              >
                <span className="flex items-center gap-1.5">
                  {showElectricityLabels !== false ? (
                    <Eye size={13} className="text-amber-300" />
                  ) : (
                    <EyeOff size={13} className="text-slate-500" />
                  )}
                  <span>Label Listrik / MCB</span>
                </span>
                <span className="font-mono text-[10px] uppercase">
                  {showElectricityLabels !== false ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Tombol Cepat Menara Tangga jika ada Lantai 2 s/d Lantai N */}
              {levels.length >= 2 && (
                <button
                  onClick={() => addFullTowerStair()}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/50 text-[11px] font-bold text-amber-200 flex items-center justify-between transition"
                  title="Pasang tangga multi-lantai otomatis dari Lantai 1 sampai Lantai tertinggi"
                >
                  <span>+ Pasang Tangga (L1 → L{levels.length})</span>
                  <span className="font-mono text-[10px] text-amber-400">{levels.length} Lt</span>
                </button>
              )}

              {/* Daftar Active Segments lengkap (visibilitas, jumlah, RAB & sub-elemen) */}
              <div className="space-y-1">
                <ActiveSegmentsDropdown />
              </div>
            </div>
          )}

          {/* TAB 2: SMART CLASH DETECTION + VERIFIED AUTO-FIX + HAPUS OBJEK WARNING */}
          {activeTab === 'clashes' && (
            <div className="space-y-2.5">
              {clashes.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-700/60 text-center space-y-1.5">
                  <CheckCircle2 size={28} className="mx-auto text-emerald-400" />
                  <p className="text-xs font-bold text-emerald-300">0 Clash — Model Aman!</p>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Semua elemen Arsitektur, Struktur, &amp; MEP sudah bebas tabrakan.
                  </p>
                  {ignoredClashKeys.length > 0 && (
                    <button
                      onClick={restoreDismissedClashes}
                      className="mt-2 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300 font-semibold"
                    >
                      Pulihkan {ignoredClashKeys.length} peringatan tersembunyi
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="p-2.5 rounded-xl bg-rose-950/65 border border-rose-600/70 space-y-2">
                    <div className="flex items-center gap-1.5 text-rose-200 text-xs font-bold">
                      <AlertTriangle size={14} className="text-rose-400 shrink-0" />
                      <span>Peringatan: {clashes.length} Tabrakan Terdeteksi</span>
                    </div>
                    <p className="text-[10px] text-rose-100/85 leading-snug">
                      Klik <strong>Auto-Fix</strong> untuk merelokasi objek bebas tabrakan, atau klik <strong>Hapus</strong> untuk menghapus peringatannya saja (elemen &amp; properti tetap utuh).
                    </p>
                    <button
                      onClick={autoFixAllClashes}
                      className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow"
                    >
                      <Sparkles size={13} /> Auto-Fix Semua Clash ({clashes.length})
                    </button>
          <button
            type="button"
            onClick={() => {
              const st = useBimStore.getState();
              if (typeof st.clearAllClashes === 'function') {
                st.clearAllClashes();
              } else {
                useBimStore.setState({
                  clashes: [],
                  mepClashes: [],
                  statusMessage: 'Semua peringatan & daftar clash telah dihapus.',
                });
              }
            }}
            className="w-full mt-1.5 py-1.5 px-2.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
            title="Hapus semua peringatan & daftar clash saat ini"
          >
            Hapus Semua
          </button>
                  </div>

                  {clashes.map((c) => {
                    const badgeStyle =
                      c.severity === 'CRITICAL'
                        ? 'bg-rose-600 text-white'
                        : c.severity === 'MAJOR'
                        ? 'bg-orange-600 text-white'
                        : 'bg-amber-500 text-slate-950';
                    const borderStyle =
                      c.severity === 'CRITICAL'
                        ? 'border-rose-700/80 bg-rose-950/45'
                        : c.severity === 'MAJOR'
                        ? 'border-orange-700/80 bg-orange-950/40'
                        : 'border-amber-700/70 bg-amber-950/35';
                    const warningTargetName = c.recommendedFix?.targetName || c.elementBName;

                    return (
                      <div key={c.id} className={`p-2.5 rounded-xl border space-y-2 ${borderStyle}`}>
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${badgeStyle}`}>
                            {c.severity}
                          </span>
                          <span className="text-[10px] text-slate-300 font-mono">{c.disciplines}</span>
                        </div>

                        <div className="text-xs text-white font-bold leading-snug">
                          {c.elementAName} × {c.elementBName}
                        </div>

                        <div className="text-[10px] text-rose-200/95 leading-snug">
                          <strong className="text-rose-300">Peringatan:</strong> {c.cause}
                        </div>

                        <div className="p-2 rounded-lg bg-slate-950/75 border border-emerald-700/60 text-[10px] text-emerald-200 leading-snug">
                          <strong className="text-emerald-400">Saran Perbaikan:</strong> {c.suggestion}
                        </div>

                        <div className="flex items-center justify-between text-[9px] font-mono text-slate-300">
                          <span>Overlap: {c.overlapVolume.toFixed(3)} m³</span>
                          {c.overlapDims && <span>({c.overlapDims.join('×')}m)</span>}
                        </div>

                        <div className="grid grid-cols-3 gap-1 pt-0.5">
                          <button
                            onClick={() => selectElement(c.recommendedFix?.targetId || c.elementBId)}
                            className="py-1 px-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-semibold text-sky-300"
                            title={`Pilih ${warningTargetName} di kanvas`}
                          >
                            Pilih
                          </button>
                          <button
                            onClick={() => autoFixClash(c.id)}
                            className="py-1 px-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white flex items-center justify-center gap-0.5 shadow"
                            title={c.recommendedFix?.actionLabel || 'Perbaiki otomatis bebas clash'}
                          >
                            <Wrench size={10} /> Auto-Fix
                          </button>
                          <button
                            onClick={() => dismissClashWarning(c.id)}
                            className="py-1 px-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center gap-0.5 shadow"
                            title="Hapus peringatan clash ini saja (elemen & properti tetap utuh)"
                          >
                            <Trash2 size={10} /> Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {ignoredClashKeys.length > 0 && (
                    <button
                      onClick={restoreDismissedClashes}
                      className="w-full py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-[10px] text-slate-300 font-semibold"
                    >
                      Pulihkan {ignoredClashKeys.length} peringatan yang telah dihapus
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: LIMIT ANGGARAN TERSEDIA + X-RAY + SEGMEN AKTIF (Dipindahkan dari Canvas agar rapi!) */}
          {activeTab === 'budget' && (
            <div className="space-y-3">
              {/* Kartu Limit Anggaran / Hasil Kerja Total */}
              <div className="p-3 rounded-xl bg-slate-950/65 border border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {budgetStatus.isCapped ? (
                      <Wallet size={14} className="text-emerald-400 shrink-0" />
                    ) : (
                      <Calculator size={14} className="text-sky-400 shrink-0" />
                    )}
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-200 truncate">
                      {budgetStatus.isCapped ? 'Limit Anggaran Tersedia' : 'Anggaran Hasil Kerja Total'}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowMaterialPriceModal(true)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/80 hover:bg-amber-900 border border-amber-700/60 text-[10px] font-semibold text-amber-200 shrink-0"
                  >
                    <Tags size={11} /> Harga
                  </button>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-base font-black font-mono text-white">
                    Rp {Math.round(budgetStatus.totalCost).toLocaleString('id-ID')}
                  </span>
                  <button
                    onClick={() => setShowScheduleModal(true)}
                    className="text-[10px] text-sky-400 hover:underline font-semibold"
                  >
                    RAB Sync ({budgetStatus.totalNetVolume.toFixed(1)} m³)
                  </button>
                </div>

                {budgetStatus.isCapped && (
                  <div className="space-y-1.5">
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${Math.min(100, budgetStatus.usagePercent)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-400">
                        Pagu: Rp {Math.round(budgetStatus.maxBudget).toLocaleString('id-ID')}
                      </span>
                      <span className={budgetStatus.isOverBudget ? 'text-rose-400 font-bold' : 'text-emerald-300 font-semibold'}>
                        {budgetStatus.isOverBudget
                          ? `Over: Rp ${Math.round(Math.abs(budgetStatus.remaining)).toLocaleString('id-ID')}`
                          : `Sisa: Rp ${Math.round(budgetStatus.remaining).toLocaleString('id-ID')}`}
                      </span>
                    </div>
                    {(() => {
                      const injections = Array.isArray(budgetConfig.budgetInjections) ? budgetConfig.budgetInjections : [];
                      const totalInjected = injections.reduce((s, it) => s + (Number(it.amount) || 0), 0);
                      const exactDeficit = budgetStatus.isOverBudget
                        ? Math.max(1000000, Math.ceil(Math.abs(budgetStatus.remaining) / 1000000) * 1000000)
                        : 0;
                      return (
                        <div className="space-y-1.5 pt-1">
                          {totalInjected > 0 && (
                            <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300 bg-cyan-950/40 border border-cyan-800/50 px-2 py-1 rounded-md">
                              <span>Total Suntikan ({injections.length}×):</span>
                              <span className="font-bold">+Rp {Math.round(totalInjected).toLocaleString('id-ID')}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={() => setShowInjectForm((v) => !v)}
                              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] font-bold border transition shadow ${
                                budgetStatus.isOverBudget || budgetStatus.isNearLimit
                                  ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950'
                                  : 'bg-sky-600/90 hover:bg-sky-500 border-sky-400/70 text-white'
                              }`}
                              title="Tambahkan suntikan dana ke Pagu Anggaran Tersedia"
                            >
                              <Plus size={12} /> Suntik Dana
                            </button>
                            {(budgetStatus.isOverBudget || budgetStatus.isNearLimit) ? (
                              <button
                                onClick={autoOptimizeMaterialsForBudget}
                                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-[10px] font-bold text-white shadow"
                                title="Otomatis turunkan bahan agar masuk pagu"
                              >
                                <Sparkles size={11} /> Optimasi
                              </button>
                            ) : (
                              <button
                                onClick={() => setShowScheduleModal(true)}
                                className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-slate-200"
                              >
                                Rincian RAB
                              </button>
                            )}
                          </div>

                          {/* Form Suntikan Anggaran */}
                          {(showInjectForm || budgetStatus.isOverBudget) && (
                            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/55 space-y-2">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="font-bold uppercase text-amber-300">Suntikan Anggaran (Top-Up)</span>
                                {showInjectForm && !budgetStatus.isOverBudget && (
                                  <button onClick={() => setShowInjectForm(false)} className="text-slate-400 hover:text-white">
                                    Tutup
                                  </button>
                                )}
                              </div>

                              {/* Preset Cepat Suntikan */}
                              <div className="grid grid-cols-4 gap-1 text-[9px]">
                                {[
                                  { lbl: '+10 Jt', val: 10000000 },
                                  { lbl: '+25 Jt', val: 25000000 },
                                  { lbl: '+50 Jt', val: 50000000 },
                                  { lbl: '+100 Jt', val: 100000000 },
                                ].map((p) => (
                                  <button
                                    key={p.val}
                                    type="button"
                                    onClick={() => injectBudget(p.val, `Suntikan Cepat ${p.lbl}`)}
                                    className="py-1 rounded bg-slate-800 hover:bg-emerald-600 border border-slate-700 hover:border-emerald-400 text-emerald-300 hover:text-white font-bold transition"
                                  >
                                    {p.lbl}
                                  </button>
                                ))}
                              </div>

                              {exactDeficit > 0 && (
                                <button
                                  type="button"
                                  onClick={() => injectBudget(exactDeficit, 'Suntikan Penutup Kekurangan Anggaran')}
                                  className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white shadow"
                                >
                                  + Suntik Pas Kekurangan (Rp {exactDeficit.toLocaleString('id-ID')})
                                </button>
                              )}

                              {/* Input Nominal Suntikan Bebas */}
                              <div className="space-y-1">
                                <input
                                  type="number"
                                  min="1000000"
                                  step="1000000"
                                  value={injectAmount}
                                  onChange={(e) => setInjectAmount(e.target.value)}
                                  placeholder="Nominal Rp..."
                                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-emerald-300"
                                />
                                <input
                                  type="text"
                                  value={injectNote}
                                  onChange={(e) => setInjectNote(e.target.value)}
                                  placeholder="Keterangan (opsional, misal: Dana Tahap 2)"
                                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[10px] text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    injectBudget(injectAmount, injectNote);
                                    setInjectNote('');
                                    setShowInjectForm(false);
                                  }}
                                  className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[11px] font-black text-slate-950 shadow"
                                >
                                  + Tambahkan Suntikan Rp {Math.round(Number(injectAmount) || 0).toLocaleString('id-ID')}
                                </button>
                              </div>

                              {injections.length > 0 && (
                                <div className="pt-1 border-t border-slate-800 space-y-0.5 max-h-20 overflow-y-auto">
                                  {injections.slice(0, 4).map((it) => (
                                    <div key={it.id} className="flex justify-between text-[9px] text-slate-400 font-mono">
                                      <span className="truncate pr-1">{it.time} • {it.note}</span>
                                      <span className="text-emerald-300 shrink-0">+{(it.amount / 1000000).toFixed(1)}Jt</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Kontrol X-Ray Canvas + Label Rp */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      onClick={toggleXrayMode}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
                        xrayConfig.enabled
                          ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow shadow-cyan-500/20'
                          : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <ScanEye size={13} />
                      <span>{xrayConfig.enabled ? 'X-Ray + RAB: ON' : 'X-Ray Canvas'}</span>
                    </button>
                    <label className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-[10px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={xrayConfig.showCostLabels}
                        onChange={(e) => updateXrayConfig({ showCostLabels: e.target.checked })}
                        className="accent-cyan-400"
                      />
                      <span>Label Rp</span>
                    </label>
                  </div>

                  <label className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-900/75 border border-slate-700/80 text-[10px] text-emerald-200 cursor-pointer">
                    <span className="font-semibold">Tampilkan Label Ruang (3D)</span>
                    <input
                      type="checkbox"
                      checked={showRoomLabels}
                      onChange={toggleRoomLabels}
                      className="accent-emerald-400"
                    />
                  </label>
                  {/* v33.0: Pengaturan Mode Grafik 3D (3D Biasa vs Sinematik Cinema / V-Ray Look + Peringatan GPU) */}
                  <div className="p-2 rounded-xl bg-slate-900/85 border border-amber-600/50 space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold uppercase text-amber-300 flex items-center gap-1">
                        <Sparkles size={11} /> Kualitas Grafik 3D
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold ${renderQualityMode === 'cinema_vray' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-sky-300'}`}>
                        {renderQualityMode === 'cinema_vray' ? 'CINEMA / V-RAY' : '3D BIASA'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px]">
                      <button
                        onClick={() => setRenderQualityMode('standard')}
                        className={`py-1 rounded font-bold transition ${
                          renderQualityMode === 'standard' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        3D Biasa (Ringan)
                      </button>
                      <button
                        onClick={() => setRenderQualityMode('cinema_vray')}
                        className={`py-1 rounded font-bold transition ${
                          renderQualityMode === 'cinema_vray' ? 'bg-amber-500 text-slate-950 shadow' : 'text-amber-300 hover:bg-slate-800'
                        }`}
                      >
                        Cinema / V-Ray
                      </button>
                    </div>

                    {renderQualityMode === 'cinema_vray' && (
                      <div className="space-y-1.5 pt-1 border-t border-amber-800/50">
                        <div className="px-2 py-1 rounded bg-amber-950/75 border border-amber-500/60 text-[9px] text-amber-200 leading-snug">
                          <strong>⚠ Memerlukan GPU kinerja lebih:</strong> GTAO Ambient Occlusion, Selective Bloom, HDRI Studio &amp; Shadow 4K sedang aktif.
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                          <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                            <input type="checkbox" checked={cinemaConfig.enableAo !== false} onChange={(e) => updateCinemaConfig({ enableAo: e.target.checked })} className="accent-amber-400" />
                            <span>AO Sudut (GTAO)</span>
                          </label>
                          <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                            <input type="checkbox" checked={cinemaConfig.enableBloom !== false} onChange={(e) => updateCinemaConfig({ enableBloom: e.target.checked })} className="accent-amber-400" />
                            <span>Bloom Lampu</span>
                          </label>
                          <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                            <input type="checkbox" checked={cinemaConfig.enableContactShadows !== false} onChange={(e) => updateCinemaConfig({ enableContactShadows: e.target.checked })} className="accent-amber-400" />
                            <span>Contact Shadow</span>
                          </label>
                          <label className="flex items-center gap-1 text-slate-200 cursor-pointer">
                            <input type="checkbox" checked={cinemaConfig.enableColorGrade !== false} onChange={(e) => updateCinemaConfig({ enableColorGrade: e.target.checked })} className="accent-amber-400" />
                            <span>V-Ray Grading</span>
                          </label>
                        </div>
                        <div className="space-y-1 text-[9.5px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400 w-14">Bloom:</span>
                            <input type="range" min="0" max="1.0" step="0.04" value={cinemaConfig.bloomStrength ?? 0.36} onChange={(e) => updateCinemaConfig({ bloomStrength: parseFloat(e.target.value) })} className="flex-1 accent-amber-400 h-1" />
                            <span className="font-mono text-amber-300 w-7 text-right">{(cinemaConfig.bloomStrength ?? 0.36).toFixed(2)}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400 w-14">AO Sudut:</span>
                            <input type="range" min="0.1" max="1.0" step="0.05" value={cinemaConfig.aoStrength ?? 0.58} onChange={(e) => updateCinemaConfig({ aoStrength: parseFloat(e.target.value) })} className="flex-1 accent-cyan-400 h-1" />
                            <span className="font-mono text-cyan-300 w-7 text-right">{(cinemaConfig.aoStrength ?? 0.58).toFixed(2)}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400 w-14">Exposure:</span>
                            <input type="range" min="0.8" max="1.55" step="0.05" value={cinemaConfig.exposure ?? 1.15} onChange={(e) => updateCinemaConfig({ exposure: parseFloat(e.target.value) })} className="flex-1 accent-emerald-400 h-1" />
                            <span className="font-mono text-emerald-300 w-7 text-right">{(cinemaConfig.exposure ?? 1.15).toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {xrayConfig.enabled && (
                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-center justify-between px-2 py-1 rounded-lg bg-amber-950/45 border border-amber-600/50 text-[10px] text-amber-200 cursor-pointer">
                        <span className="font-bold">Anatomi Besi &amp; Kerangka Rumah</span>
                        <input
                          type="checkbox"
                          checked={xrayConfig.showAnatomy !== false}
                          onChange={(e) => updateXrayConfig({ showAnatomy: e.target.checked })}
                          className="accent-amber-400"
                        />
                      </label>
                      {xrayConfig.showAnatomy !== false && (
                        <div className="flex items-center justify-between text-[9px] px-1 text-slate-300">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                            Besi Utama / Kuda-Kuda
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                            Sengkang / Wiremesh
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-[10px] text-cyan-300">
                        <span className="shrink-0">Transparansi:</span>
                        <input
                          type="range"
                          min="0.08"
                          max="0.55"
                          step="0.02"
                          value={xrayConfig.opacity}
                          onChange={(e) => updateXrayConfig({ opacity: parseFloat(e.target.value) })}
                          className="flex-1 accent-cyan-400"
                        />
                        <span className="font-mono w-8 text-right">{Math.round(xrayConfig.opacity * 100)}%</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* v24.0: Toggle Matahari (Pagi / Siang / Sore / Malam) & Terrain Alam 3D — Rapi tepat di bawah X-Ray Canvas */}
                <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Sun size={12} /> Matahari &amp; Alam 3D
                    </span>
                    <button
                      onClick={() => updateEnvironmentConfig({ showTerrain: !environmentConfig.showTerrain })}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                        environmentConfig.showTerrain
                          ? 'bg-emerald-600/80 border-emerald-400 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                      title="Tampilkan / Sembunyikan Terrain Alam, Jalan, Pohon & Gunung"
                    >
                      <Trees size={11} />
                      <span>{environmentConfig.showTerrain ? 'Alam: ON' : 'Alam: OFF'}</span>
                    </button>
                  </div>

                  {/* 4 Toggle Pagi / Siang / Sore / Malam */}
                  <div className="grid grid-cols-4 gap-1">
                    {SUN_TIME_PRESETS.map((p) => {
                      const Icon = p.id === 'morning' ? Sunrise : p.id === 'noon' ? Sun : p.id === 'evening' ? Sunset : Moon;
                      const active = environmentConfig.timePreset === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => setSunTimePreset(p.id)}
                          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[10px] font-bold border transition ${
                            active
                              ? p.id === 'night'
                                ? 'bg-indigo-600 border-indigo-400 text-white shadow'
                                : p.id === 'evening'
                                ? 'bg-orange-500 border-orange-300 text-white shadow'
                                : 'bg-amber-400 border-amber-200 text-slate-950 shadow'
                              : 'bg-slate-900/80 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                          title={`Atur Matahari: ${p.label} (${p.timeStr})`}
                        >
                          <Icon size={12} />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Auto-Siklus + Slider Jam 24H */}
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button
                      onClick={() => updateEnvironmentConfig({ autoCycle: !environmentConfig.autoCycle })}
                      className={`p-1 rounded border transition ${
                        environmentConfig.autoCycle
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                      }`}
                      title="Auto-siklus matahari Pagi → Siang → Sore → Malam"
                    >
                      {environmentConfig.autoCycle ? <Pause size={10} /> : <Play size={10} />}
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="23.9"
                      step="0.25"
                      value={environmentConfig.sunHour}
                      onChange={(e) => {
                        const hVal = parseFloat(e.target.value);
                        const preset =
                          hVal >= 5.5 && hVal < 9
                            ? 'morning'
                            : hVal >= 9 && hVal < 15.5
                            ? 'noon'
                            : hVal >= 15.5 && hVal < 18.8
                            ? 'evening'
                            : 'night';
                        updateEnvironmentConfig({ sunHour: hVal, timePreset: preset, autoCycle: false });
                      }}
                      className="flex-1 accent-amber-400 h-1.5"
                    />
                    <span className="font-mono text-amber-300 font-bold w-10 text-right">
                      {formatHourClock(environmentConfig.sunHour)}
                    </span>
                  </div>

                  {/* Pilih Lokasi Terrain (Default Kosong Hitam + 6 Preset Alam/Kota) + Transparansi Tanah */}
                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="text-emerald-300 font-semibold shrink-0">Terrain:</span>
                      <select
                        value={environmentConfig.terrainType || 'empty_dark'}
                        onChange={(e) => setTerrainType(e.target.value)}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-md px-1.5 py-1 text-[10px] font-semibold text-white focus:outline-none focus:border-emerald-400"
                        title="Ganti terrain: Kosong Hitam (Default) atau 6 konteks alam & kota"
                      >
                        {TERRAIN_PRESETS.map((tp) => (
                          <option key={tp.id} value={tp.id} className="bg-slate-900">
                            {tp.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(environmentConfig.terrainType || 'empty_dark') === 'empty_dark' || !environmentConfig.showTerrain ? (
                      <div className="px-2 py-1 rounded-lg bg-slate-900/75 border border-slate-700/70 text-[9.5px] text-slate-300">
                        Kanvas hitam kosong aktif — hanya menampilkan kotak-kotak lembar kerja yang terang.
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-slate-900/75 border border-cyan-700/45 space-y-1.5">
                        <label className="flex items-center justify-between text-[10px] text-cyan-200 cursor-pointer">
                          <span className="font-bold">Tanah Transparan (Lihat Bawah)</span>
                          <input
                            type="checkbox"
                            checked={environmentConfig.terrainTransparent !== false}
                            onChange={(e) => updateEnvironmentConfig({ terrainTransparent: e.target.checked })}
                            className="accent-cyan-400"
                          />
                        </label>
                        {environmentConfig.terrainTransparent !== false && (
                          <div className="flex items-center gap-2 text-[10px] text-slate-300">
                            <span className="shrink-0">Opasitas:</span>
                            <input
                              type="range"
                              min="0.1"
                              max="0.95"
                              step="0.02"
                              value={environmentConfig.terrainOpacity ?? 0.42}
                              onChange={(e) => updateEnvironmentConfig({ terrainOpacity: parseFloat(e.target.value) })}
                              className="flex-1 accent-cyan-400 h-1.5"
                            />
                            <span className="font-mono text-cyan-300 w-8 text-right">
                              {Math.round((environmentConfig.terrainOpacity ?? 0.42) * 100)}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Footer Ringkas di Bawah Panel Kanan */}
      <div
        className={`mt-2.5 p-2.5 rounded-xl border space-y-1.5 shrink-0 ${
          budgetStatus.isOverBudget
            ? 'bg-rose-950/50 border-rose-700/70'
            : 'bg-emerald-950/45 border-emerald-800/60'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase font-bold text-emerald-300 flex items-center gap-1">
            {budgetStatus.isCapped ? <Wallet size={12} /> : <Calculator size={12} />}
            {budgetStatus.isCapped ? 'RAB vs Pagu' : 'Total RAB Kerja'}
          </span>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="text-[10px] text-sky-300 hover:underline font-semibold"
          >
            Detail →
          </button>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-sm font-black font-mono text-white">
            Rp {Math.round(budgetStatus.totalCost).toLocaleString('id-ID')}
          </div>
          {budgetStatus.isCapped && (
            <span className={`text-[10px] font-mono font-bold ${budgetStatus.isOverBudget ? 'text-rose-400' : 'text-emerald-300'}`}>
              {budgetStatus.usagePercent.toFixed(0)}%
            </span>
          )}
        </div>
        <button
          onClick={() => setShowNewProjectModal(true)}
          className="w-full py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-[10px] font-semibold text-slate-200 border border-slate-700/80"
        >
          Ubah Mode / Project Baru
        </button>
      </div>
    </aside>
  );
}
