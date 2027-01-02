import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Shield,
  GitCompare,
  Wind,
  Lock,
  Unlock,
  Camera,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Globe,
  MapPin,
  Phone,
  FileText,
  Send,
  Mail,
  Copy,
  Crown,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  lockStructuralElements,
  unlockAllRenovationLocks,
  evaluateRenovationImpact,
  auditRenovationErgonomics,
} from '../engine/renovationGuardEngine';
import {
  captureProjectSnapshot,
  computeRevisionDiff,
  DIFF_COLORS,
} from '../engine/revisionDiffEngine';
import { analyzeTrafficAndVentilation } from '../engine/comfortVentilationEngine';
import { fetchPortalIndustrialDirectory } from '../utils/portalCloudSync';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import { buildSupplierRfqPayload } from '../utils/rfqBuilder';
import { openWhiteLabelAuditPrint } from '../utils/tahap8AuditPdfExporter';

const fmtIdr = (v) => `Rp${Math.round(Number(v) || 0).toLocaleString('id-ID')}`;

export default function Tahap6StudioSuiteModal({ open, initialTab = 'renovation', onClose }) {
  const [tab, setTab] = useState(initialTab);
  const [heatmapLayer, setHeatmapLayer] = useState('airflow');
  const [snapshot, setSnapshot] = useState(null);
  const [savedOriginalColors, setSavedOriginalColors] = useState(null);
  const [supplierCountry, setSupplierCountry] = useState('ALL');
  const [supplierSpecialty, setSupplierSpecialty] = useState('ALL');
  const [supplierData, setSupplierData] = useState({
    source: 'offline_fallback',
    contacts: [],
    countries: [],
    specialties: [],
  });

  const elements = useBimStore((s) => s.elements || []);
  const levels = useBimStore((s) => s.levels || []);
  const materials = useBimStore((s) => s.materials || {});
  const budgetConfig = useBimStore((s) => s.budgetConfig || {});
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const editionEnt = useMemo(() => getEditionEntitlements(licenseInfo), [licenseInfo]);

  useEffect(() => {
    if (open) setTab(initialTab || 'renovation');
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'suppliers') return;
    fetchPortalIndustrialDirectory({
      country: supplierCountry,
      specialty: supplierSpecialty,
    }).then(setSupplierData);
  }, [open, tab, supplierCountry, supplierSpecialty]);

  const lockedCount = useMemo(
    () => elements.filter((e) => e?.locked || e?.userLocked).length,
    [elements]
  );

  const diffResult = useMemo(() => {
    if (!snapshot) return null;
    return computeRevisionDiff(snapshot, elements, materials);
  }, [snapshot, elements, materials]);

  const renovationImpact = useMemo(() => {
    if (!snapshot) return null;
    return evaluateRenovationImpact(snapshot.elements, elements);
  }, [snapshot, elements]);

  const comfortReport = useMemo(
    () => analyzeTrafficAndVentilation(elements, levels),
    [elements, levels]
  );

  const ergonomicsAudit = useMemo(
    () => auditRenovationErgonomics(elements, levels),
    [elements, levels]
  );

  useEffect(() => {
    if (!open) return;
    useBimStore.setState((prev) => ({
      enterpriseOverlay: {
        ...(prev.enterpriseOverlay || {}),
        comfortSummary: {
          comfortScore: comfortReport.comfortScore,
          thermalGrade: comfortReport.thermalGrade,
          netDeltaIdr: diffResult ? diffResult.netDeltaWithDemolitionIdr : null,
          lockedCount,
        },
      },
    }));
  }, [open, comfortReport.comfortScore, comfortReport.thermalGrade, diffResult, lockedCount]);

  if (!open || typeof document === 'undefined') return null;

  const handleCaptureBaseline = () => {
    const snap = captureProjectSnapshot(elements, levels, materials, 'Baseline Proyek');
    setSnapshot(snap);
    setStatusMessage?.(`Snapshot Baseline tersimpan (${snap.elementCount} elemen · ${fmtIdr(snap.estimatedCostIdr)}).`);
  };

  const handleLockStructure = () => {
    if (!snapshot) {
      setSnapshot(captureProjectSnapshot(elements, levels, materials, 'Sebelum Renovasi'));
    }
    const res = lockStructuralElements(elements);
    useBimStore.setState({ elements: res.elements });
    setStatusMessage?.(`Mode Renovasi Aktif: ${res.lockedCount} elemen struktur & dinding eksisting dikunci.`);
  };

  const handleUnlockAll = () => {
    const res = unlockAllRenovationLocks(elements);
    useBimStore.setState({ elements: res.elements });
    setStatusMessage?.(`${res.unlockedCount} kunci elemen renovasi dibuka kembali.`);
  };

  const handleApplyDiffColors = () => {
    if (!diffResult) return;
    if (!savedOriginalColors) {
      const colorBackup = {};
      for (const el of elements) colorBackup[el.id] = el.color;
      setSavedOriginalColors(colorBackup);
    }
    const colored = elements.map((el) => {
      const diffCol = diffResult.overlayColorMap[el.id];
      return diffCol ? { ...el, color: diffCol } : el;
    });
    useBimStore.setState((prev) => ({
      elements: colored,
      enterpriseOverlay: {
        ...(prev.enterpriseOverlay || {}),
        revisionOverlayById: diffResult.overlayColorMap || {},
      },
    }));
    setStatusMessage?.('Warna Visual Revision Diff (Hijau=Baru, Kuning=Diubah) diterapkan ke Core 3D & Enterprise WebGPU.');
  };

  const handleResetDiffColors = () => {
    if (!savedOriginalColors) return;
    const restored = elements.map((el) =>
      Object.prototype.hasOwnProperty.call(savedOriginalColors, el.id)
        ? { ...el, color: savedOriginalColors[el.id] }
        : el
    );
    useBimStore.setState((prev) => ({
      elements: restored,
      enterpriseOverlay: {
        ...(prev.enterpriseOverlay || {}),
        revisionOverlayById: {},
      },
    }));
    setSavedOriginalColors(null);
    setStatusMessage?.('Warna asli model 3D dikembalikan.');
  };

  const projectName = budgetConfig?.projectName || 'Proyek 3D-PR4Y v38';

  const handlePrintRenovationPdf = () => {
    openWhiteLabelAuditPrint({
      title: 'Laporan Audit Renovasi, Ergonomi 1 m & Biaya Bongkar',
      subtitle: 'Constraint-First Renovation Guard + Demolition Cost Guard + Ergonomi Bukaan Pintu',
      projectName,
      licenseInfo,
      metrics: [
        { label: 'Elemen Terkunci', value: `${lockedCount} unit`, note: 'Struktur & dinding eksisting' },
        { label: 'Isu Ergonomi', value: `${ergonomicsAudit.totalIssues} temuan`, note: `Bentrok pintu: ${ergonomicsAudit.doorCollisionCount}` },
        { label: 'Estimasi Bongkar', value: renovationImpact ? fmtIdr(renovationImpact.totalDemolitionIdr) : 'Rp0', note: renovationImpact ? `${renovationImpact.totalRubbleM3} m3 puing · ~${renovationImpact.estimatedDemoDays} hari` : 'Belum ada bongkaran' },
        { label: 'Pelanggaran Struktur', value: renovationImpact ? `${(renovationImpact.structuralViolations || []).length}` : '0', note: 'Kolom/balok eksisting' },
      ],
      sections: [
        {
          heading: 'Hasil Audit Ergonomi Clearance 1 m & Anti-Tabrak Pintu',
          items: ergonomicsAudit.issues.length
            ? ergonomicsAudit.issues.map((it) => `[${it.severity?.toUpperCase() || 'WARN'}] ${it.message}`)
            : ['Semua bukaan pintu memenuhi jarak bebas >= 1,0 m dan tidak saling bertabrakan.'],
        },
        {
          heading: 'Ringkasan Dampak Bongkaran',
          items: renovationImpact?.removedElements?.length
            ? renovationImpact.removedElements.map((r) => `${r.name || r.type} (${r.id}) — estimasi volume puing`)
            : ['Belum ada elemen yang dibongkar dibanding baseline saat ini.'],
        },
      ],
    });
  };

  const handlePrintDiffPdf = () => {
    if (!diffResult) return;
    openWhiteLabelAuditPrint({
      title: 'Addendum Visual Revision Diff & Delta RAB',
      subtitle: 'Perbandingan Baseline vs Kondisi Terkini untuk Persetujuan Change Order Klien',
      projectName,
      licenseInfo,
      metrics: [
        { label: 'Elemen Baru', value: `+${diffResult.added.length}`, note: 'Hijau di 3D' },
        { label: 'Elemen Diubah', value: `~${diffResult.modified.length}`, note: 'Kuning di 3D' },
        { label: 'Elemen Dihapus', value: `-${diffResult.removed.length}`, note: 'Merah / Bongkar' },
        { label: 'Delta RAB + Bongkar', value: `${diffResult.netDeltaWithDemolitionIdr >= 0 ? '+' : ''}${fmtIdr(diffResult.netDeltaWithDemolitionIdr)}`, note: `Delta waktu: ${diffResult.estimatedWorkDaysDelta >= 0 ? '+' : ''}${diffResult.estimatedWorkDaysDelta} hari` },
      ],
      sections: [
        { heading: 'Penambahan Elemen (+)', items: diffResult.added.map((i) => i.name) },
        { heading: 'Perubahan Elemen (~)', items: diffResult.modified.map((i) => i.name) },
        { heading: 'Penghapusan / Bongkaran (-)', items: diffResult.removed.map((i) => i.name) },
      ],
    });
  };

  const handlePrintComfortPdf = () => {
    openWhiteLabelAuditPrint({
      title: 'Laporan Analisis Kenyamanan Termal & Ventilasi Tropis',
      subtitle: 'Simulasi Angin Silang 4 Sisi, Rasio Pencahayaan Alami (WWR) & Sirkulasi Traffic',
      projectName,
      licenseInfo,
      metrics: [
        { label: 'Comfort Score', value: `${comfortReport.comfortScore}/100`, note: `Grade ${comfortReport.thermalGrade}` },
        { label: 'Cross-Ventilation', value: `${comfortReport.ventilationScore}`, note: comfortReport.hasCrossVentilation ? 'Aktif' : 'Belum Silang' },
        { label: 'Daylight (WWR)', value: `${comfortReport.wwrPct}%`, note: `Skor ${comfortReport.daylightScore}` },
        { label: 'Traffic Circulation', value: `${comfortReport.circulationScore}`, note: `Ruang terisolasi: ${comfortReport.isolatedRoomCount}` },
      ],
      sections: [
        {
          heading: 'Distribusi Bukaan 4 Arah Mata Angin',
          items: [
            `Utara: ${comfortReport.openingsBySide.north} bukaan`,
            `Selatan: ${comfortReport.openingsBySide.south} bukaan`,
            `Timur: ${comfortReport.openingsBySide.east} bukaan`,
            `Barat: ${comfortReport.openingsBySide.west} bukaan`,
          ],
        },
        { heading: 'Rekomendasi Optimasi (0-Token Lokal)', items: comfortReport.recommendations },
      ],
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white">3D-PR4Y Engineering &amp; Analytics Suite</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-200 border border-violet-400/30">
                <Crown size={10} /> {editionEnt.enterpriseActive ? `Enterprise White-Label (${licenseInfo?.companyName || 'Aktif'})` : editionEnt.proActive ? 'Pro Aktif' : 'Semua Mode Terbuka (Tahap Uji)'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Renovation Guard · Revision Diff &amp; RAB Delta · Tropical Comfort Heatmap · RFQ Supplier Lokal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setTab('renovation')}
            className={
              'py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ' +
              (tab === 'renovation'
                ? 'bg-amber-600/25 border-amber-400 text-amber-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white')
            }
          >
            <Shield size={14} /> Renovation Guard
          </button>
          <button
            type="button"
            onClick={() => setTab('diff')}
            className={
              'py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ' +
              (tab === 'diff'
                ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white')
            }
          >
            <GitCompare size={14} /> Revision Diff
          </button>
          <button
            type="button"
            onClick={() => setTab('comfort')}
            className={
              'py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ' +
              (tab === 'comfort'
                ? 'bg-cyan-600/25 border-cyan-400 text-cyan-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white')
            }
          >
            <Wind size={14} /> Heatmap &amp; Comfort
          </button>
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className={
              'py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ' +
              (tab === 'suppliers'
                ? 'bg-purple-600/25 border-purple-400 text-purple-200'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white')
            }
          >
            <Globe size={14} /> Supplier Lokal
          </button>
        </div>

        {tab === 'renovation' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-amber-300">Constraint-First Renovation &amp; Structural X-Ray</div>
                  <div className="text-xs text-slate-400">
                    Elemen terkunci saat ini: <span className="font-bold text-white">{lockedCount}</span> / {elements.length} elemen
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleLockStructure}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Lock size={13} /> Kunci Semua Struktur Eksisting
                  </button>
                  <button
                    type="button"
                    onClick={handleUnlockAll}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Unlock size={13} /> Buka Kunci
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintRenovationPdf}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileText size={13} /> PDF Audit
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Saat dikunci, kolom, balok, pondasi, tangga, dan dinding eksisting terlindungi dari penghapusan otomatis oleh AI Architect maupun revisi massal.
              </p>
            </div>

            {renovationImpact ? (
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Demolition Cost Guard (Dari Snapshot)
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    Puing: {renovationImpact.totalRubbleM3} m³ · ~{renovationImpact.estimatedDemoDays} hari
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Biaya Bongkar</div>
                    <div className="text-sm font-bold text-white">{fmtIdr(renovationImpact.totalDemolitionIdr)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Buang Puing</div>
                    <div className="text-sm font-bold text-amber-300">{fmtIdr(renovationImpact.totalDisposalIdr)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-rose-500/40">
                    <div className="text-[10px] text-slate-400">Total Bongkar</div>
                    <div className="text-sm font-bold text-rose-300">{fmtIdr(renovationImpact.totalRenovationDemolitionIdr)}</div>
                  </div>
                </div>
                {renovationImpact.structuralViolations.length > 0 ? (
                  <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 space-y-1">
                    <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle size={14} /> Peringatan Struktur ({renovationImpact.structuralViolations.length})
                    </div>
                    {renovationImpact.structuralViolations.map((v) => (
                      <div key={v.id} className="text-xs text-rose-100">• {v.name}: {v.reason}</div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> Tidak ada pelanggaran pembongkaran elemen struktur eksisting.
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950/60 border border-dashed border-slate-700 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Ambil Snapshot Baseline terlebih dahulu untuk menghitung biaya bongkar &amp; mendeteksi perubahan struktur selama renovasi.
                </p>
                <button
                  type="button"
                  onClick={handleCaptureBaseline}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Camera size={13} /> Ambil Snapshot Baseline
                </button>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Ergonomi Clearance 1 m &amp; Anti-Tabrak Pintu
              </div>
              {ergonomicsAudit.passed ? (
                <div className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Seluruh jarak bukaan pintu (&ge; 1 m) dan jalur ayun daun pintu aman.
                </div>
              ) : (
                <div className="space-y-1">
                  {ergonomicsAudit.doorCollisions.map((c, idx) => (
                    <div key={`dc-${idx}`} className="text-xs text-amber-200">• {c.reason}</div>
                  ))}
                  {ergonomicsAudit.clearanceViolations.map((v, idx) => (
                    <div key={`cv-${idx}`} className="text-xs text-rose-200">• {v.reason}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'diff' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-xs text-slate-300">
                {snapshot
                  ? `Baseline aktif: ${snapshot.elementCount} elemen (${fmtIdr(snapshot.estimatedCostIdr)})`
                  : 'Belum ada Snapshot Baseline untuk dibandingkan.'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCaptureBaseline}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Camera size={13} /> {snapshot ? 'Perbarui Baseline' : 'Ambil Snapshot Before'}
                </button>
                {diffResult && (
                  <button
                    type="button"
                    onClick={handleApplyDiffColors}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
                  >
                    Highlight di 3D
                  </button>
                )}
                {savedOriginalColors && (
                  <button
                    type="button"
                    onClick={handleResetDiffColors}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw size={12} /> Reset Warna
                  </button>
                )}
                {diffResult && (
                  <button
                    type="button"
                    onClick={handlePrintDiffPdf}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <FileText size={12} /> PDF Addendum
                  </button>
                )}
              </div>
            </div>

            {diffResult && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/30">
                    <div className="text-[10px] text-emerald-300">Ditambah (Hijau)</div>
                    <div className="text-lg font-bold text-white">{diffResult.added.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/30">
                    <div className="text-[10px] text-amber-300">Diubah (Kuning)</div>
                    <div className="text-lg font-bold text-white">{diffResult.modified.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-rose-500/30">
                    <div className="text-[10px] text-rose-300">Dihapus (Merah)</div>
                    <div className="text-lg font-bold text-white">{diffResult.removed.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30">
                    <div className="text-[10px] text-cyan-300">Selisih RAB + Bongkar</div>
                    <div className="text-sm font-bold text-white">
                      {diffResult.netDeltaWithDemolitionIdr >= 0 ? '+' : ''}
                      {fmtIdr(diffResult.netDeltaWithDemolitionIdr)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Δ Hari Kerja: {diffResult.estimatedWorkDaysDelta >= 0 ? '+' : ''}{diffResult.estimatedWorkDaysDelta} hari
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-44 overflow-y-auto">
                    <div className="font-bold mb-1.5" style={{ color: DIFF_COLORS.added }}>+ Elemen Baru</div>
                    {diffResult.added.length === 0 ? <div className="text-slate-500">Tidak ada</div> : diffResult.added.map((i) => (
                      <div key={i.id} className="py-0.5 text-slate-200 truncate">• {i.name}</div>
                    ))}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-44 overflow-y-auto">
                    <div className="font-bold mb-1.5" style={{ color: DIFF_COLORS.modified }}>~ Elemen Diubah</div>
                    {diffResult.modified.length === 0 ? <div className="text-slate-500">Tidak ada</div> : diffResult.modified.map((i) => (
                      <div key={i.id} className="py-0.5 text-slate-200 truncate">• {i.name}</div>
                    ))}
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-44 overflow-y-auto">
                    <div className="font-bold mb-1.5" style={{ color: DIFF_COLORS.removed }}>- Elemen Dihapus</div>
                    {diffResult.removed.length === 0 ? <div className="text-slate-500">Tidak ada</div> : diffResult.removed.map((i) => (
                      <div key={i.id} className="py-0.5 text-slate-200 truncate">• {i.name}</div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'comfort' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/40 text-center">
                <div className="text-[10px] text-cyan-300 uppercase font-bold">Comfort Score</div>
                <div className="text-2xl font-extrabold text-white">{comfortReport.comfortScore}/100</div>
                <div className="text-[11px] font-bold text-emerald-300">Grade {comfortReport.thermalGrade}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">Cross-Ventilation</div>
                <div className="text-lg font-bold text-white">{comfortReport.ventilationScore}</div>
                <div className="text-[10px] text-slate-400">{comfortReport.hasCrossVentilation ? 'Aktif' : 'Belum Silang'}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">Daylight (WWR)</div>
                <div className="text-lg font-bold text-white">{comfortReport.wwrPct}%</div>
                <div className="text-[10px] text-slate-400">Skor {comfortReport.daylightScore}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">Traffic Circulation</div>
                <div className="text-lg font-bold text-white">{comfortReport.circulationScore}</div>
                <div className="text-[10px] text-slate-400">Isolasi: {comfortReport.isolatedRoomCount} ruang</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">
                  Peta Panas 2D ({heatmapLayer === 'airflow' ? 'Aliran Udara Tropis' : 'Kepadatan Sirkulasi Pintu'})
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHeatmapLayer('airflow')}
                    className={
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold ' +
                      (heatmapLayer === 'airflow' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300')
                    }
                  >
                    Aliran Udara
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeatmapLayer('traffic')}
                    className={
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold ' +
                      (heatmapLayer === 'traffic' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300')
                    }
                  >
                    Sirkulasi Traffic
                  </button>
                </div>
              </div>
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: `repeat(${comfortReport.grid.cols}, minmax(0, 1fr))` }}
              >
                {comfortReport.grid.cells.map((cell) => {
                  const val = heatmapLayer === 'airflow' ? cell.airflow : cell.traffic;
                  const bg =
                    heatmapLayer === 'airflow'
                      ? `rgba(6, 182, 212, ${0.12 + val * 0.78})`
                      : `rgba(245, 158, 11, ${0.12 + val * 0.78})`;
                  return (
                    <div
                      key={`${cell.row}-${cell.col}`}
                      className="h-7 rounded flex items-center justify-center text-[10px] font-mono text-white/90 border border-white/5"
                      style={{ backgroundColor: bg }}
                      title={`Intensitas: ${Math.round(val * 100)}%`}
                    >
                      {Math.round(val * 100)}
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-400 pt-1">
                <span>Utara: {comfortReport.openingsBySide.north} bukaan</span>
                <span>Selatan: {comfortReport.openingsBySide.south} bukaan</span>
                <span>Timur: {comfortReport.openingsBySide.east} bukaan</span>
                <span>Barat: {comfortReport.openingsBySide.west} bukaan</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-300">Rekomendasi Optimasi (0-Token Lokal)</div>
                <button
                  type="button"
                  onClick={handlePrintComfortPdf}
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <FileText size={11} /> Cetak Laporan PDF
                </button>
              </div>
              {comfortReport.recommendations.map((rec, idx) => (
                <div key={idx} className="text-xs text-slate-300">• {rec}</div>
              ))}
            </div>
          </div>
        )}

        {tab === 'suppliers' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-xs text-slate-300">
                Sumber Direktori:{' '}
                <span className="font-bold text-purple-300">
                  {supplierData.source === 'portal_live' ? 'Live 3D-PR4Y Portal' : 'Katalog Offline Bawaan'}
                </span>
              </div>
              <div className="flex gap-2">
                <select
                  value={supplierCountry}
                  onChange={(e) => setSupplierCountry(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">Semua Negara</option>
                  {supplierData.countries.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={supplierSpecialty}
                  onChange={(e) => setSupplierSpecialty(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">Semua Bidang</option>
                  {supplierData.specialties.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {supplierData.contacts.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-xs text-white">{item.companyName}</div>
                    <span className="px-2 py-0.5 rounded-full bg-purple-600/25 text-purple-200 text-[10px] shrink-0">
                      {item.specialty}
                    </span>
                  </div>
                  <div className="text-[11px] text-sky-300">{item.country} · {item.region}</div>
                  {item.address && <div className="text-[11px] text-slate-400">{item.address}</div>}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                    {item.phone && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Phone size={11} /> {item.phone}
                      </span>
                    )}
                    {item.mapsUrl && (
                      <a
                        href={item.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                      >
                        <MapPin size={11} /> Google Maps
                      </a>
                    )}
                  </div>
                  {(() => {
                    const rfq = buildSupplierRfqPayload({
                      company: item,
                      projectName,
                      elements,
                      levels,
                      companySender: licenseInfo?.companyName || '',
                    });
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800/80">
                        <a
                          href={rfq.whatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded-md bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Send size={10} /> RFQ WhatsApp
                        </a>
                        {rfq.mailtoUrl && (
                          <a
                            href={rfq.mailtoUrl}
                            className="px-2 py-1 rounded-md bg-sky-600/25 hover:bg-sky-600/40 text-sky-200 text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <Mail size={10} /> RFQ Email
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText?.(rfq.message);
                            setStatusMessage?.(`Draf RFQ untuk ${item.companyName} disalin ke clipboard.`);
                          }}
                          className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Copy size={10} /> Salin RFQ
                        </button>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
