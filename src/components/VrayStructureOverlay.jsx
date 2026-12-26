import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Download, FileSpreadsheet, AlertTriangle, X } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { computeStructureSummaryAndBBS, exportBbsCsv } from '../engine/structureAnalytics';

/**
 * Glassmorphism Structural Engineering HUD + BBS Table drawer
 * visible ONLY when Cinema V-Ray + workspaceMode === 'structure' is active.
 */
export default function VrayStructureOverlay() {
  const [showBbs, setShowBbs] = useState(false);

  const active = useBimStore(
    (s) =>
      s.renderQualityMode !== 'enterprise' &&
      (s.renderQualityMode === 'cinema_vray' || Boolean(s.realisticRenderEnabled)) &&
      s.cinemaConfig?.workspaceMode === 'structure'
  );
  const structureView = useBimStore((s) => s.cinemaConfig?.structureView || 'concrete');
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const projectName = useBimStore((s) => s.budgetConfig?.projectName || '3d-pr4y');
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const summary = useMemo(
    () => (active ? computeStructureSummaryAndBBS(elements, levels) : null),
    [active, elements, levels]
  );

  if (!active || !summary) return null;

  const handleExport = () => {
    exportBbsCsv(summary.bbsRows, projectName);
    setStatusMessage(`Tabel BBS (draft indikatif) diekspor: ${summary.bbsRows.length} baris.`);
  };

  return (
    <>
      {/* Docked inline inside top-left Modify/Info card (zero overlap with Tool Dock or canvas!) */}
      <div className="mt-2 pt-2 border-t border-cyan-400/35 text-slate-100 space-y-2 text-[10.5px]">
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <div className="text-[9.5px] font-black tracking-wider uppercase text-cyan-300 flex items-center gap-1">
              <Building2 size={11} /> Ringkasan Struktur
            </div>
            <div className="text-[9px] text-amber-300/90 flex items-center gap-1 mt-0.5">
              <AlertTriangle size={10} /> DRAFT — Estimasi Indikatif
            </div>
          </div>
        </div>

        {/* 3 Hero Metrics (m3, kg, kg/m3) */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-1.5">
            <div className="text-[9px] text-slate-400">Beton</div>
            <div className="font-mono font-bold text-white text-[11.5px]">{summary.totalConcreteM3.toFixed(1)}</div>
            <div className="text-[8.5px] text-slate-400">m³</div>
          </div>
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-1.5">
            <div className="text-[9px] text-slate-400">Besi</div>
            <div className="font-mono font-bold text-cyan-300 text-[11.5px]">{summary.totalSteelKg.toLocaleString('id-ID')}</div>
            <div className="text-[8.5px] text-slate-400">kg</div>
          </div>
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-1.5">
            <div className="text-[9px] text-slate-400">Rasio</div>
            <div className="font-mono font-bold text-emerald-300 text-[11.5px]">{summary.steelRatioKgM3}</div>
            <div className="text-[8.5px] text-slate-400">kg/m³</div>
          </div>
        </div>

        {/* Element counts */}
        <div className="space-y-1 text-[10px] border-t border-slate-800 pt-2">
          <div className="flex justify-between"><span className="text-slate-400">Kolom</span><span className="font-mono font-bold">{summary.counts.column}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Balok / Ring</span><span className="font-mono font-bold">{summary.counts.beam}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Pelat Lantai</span><span className="font-mono font-bold">{summary.counts.floor}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Pondasi / Poer</span><span className="font-mono font-bold">{summary.counts.foundation}</span></div>
        </div>

        {/* Ratio Heatmap Legend */}
        {structureView === 'ratio' && (
          <div className="border-t border-slate-800 pt-2 space-y-1 text-[9.5px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-semibold">Rasio Maks (Indikatif)</span>
              <span className="font-mono font-bold text-amber-300">{summary.maxRatio.toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-4 gap-0.5 h-2 rounded overflow-hidden">
              <div className="bg-emerald-500" title="< 0.50" />
              <div className="bg-yellow-500" title="0.50 - 0.80" />
              <div className="bg-orange-500" title="0.80 - 0.90" />
              <div className="bg-red-500" title="> 0.90" />
            </div>
            <div className="flex justify-between text-[8.5px] text-slate-400 font-mono">
              <span>&lt;.50 ({summary.bucket.green})</span>
              <span>.5-.8 ({summary.bucket.yellow})</span>
              <span>.8-.9 ({summary.bucket.orange})</span>
              <span>&gt;.9 ({summary.bucket.red})</span>
            </div>
          </div>
        )}

        {/* Load path legend */}
        {structureView === 'load_path' && (
          <div className="border-t border-slate-800 pt-2 text-[9.5px] space-y-1 text-slate-300">
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-400" /> Balok → Kolom</div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" /> Kolom → Pondasi</div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500" /> Pondasi → Tanah</div>
          </div>
        )}

        {/* BBS Trigger */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setShowBbs(true)}
            className="py-1.5 px-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 font-bold text-[10px] flex items-center justify-center gap-1 transition"
          >
            <FileSpreadsheet size={11} /> Tabel BBS
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 transition"
          >
            <Download size={11} /> CSV
          </button>
        </div>
      </div>

      {/* Modal Tabel BBS (rendered via portal to escape backdrop-blur containing block!) */}
      {showBbs &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[82vh] rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl flex flex-col overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileSpreadsheet size={15} className="text-cyan-400" /> Daftar Pembengkokan Besi (BBS) — Draft Indikatif
                </h3>
                <p className="text-[10.5px] text-amber-300 mt-0.5">
                  Acuan estimasi pra-desain (bukan hasil FEA/ETABS tersertifikasi). Wajib diperiksa Insinyur Sipil berlisensi sebelum konstruksi.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download size={13} /> Ekspor CSV
                </button>
                <button
                  type="button"
                  onClick={() => setShowBbs(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 bg-slate-950 text-slate-300">
                  <tr>
                    <th className="p-2 border-b border-slate-800">Kode</th>
                    <th className="p-2 border-b border-slate-800">Elemen</th>
                    <th className="p-2 border-b border-slate-800">Lt</th>
                    <th className="p-2 border-b border-slate-800">Tul.</th>
                    <th className="p-2 border-b border-slate-800 text-right">Jml</th>
                    <th className="p-2 border-b border-slate-800 text-right">Pjg (mm)</th>
                    <th className="p-2 border-b border-slate-800">Sengkang</th>
                    <th className="p-2 border-b border-slate-800 text-right">Besi (kg)</th>
                    <th className="p-2 border-b border-slate-800 text-right">Beton (m³)</th>
                    <th className="p-2 border-b border-slate-800">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.bbsRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-800/50 border-b border-slate-800/60">
                      <td className="p-2 font-mono font-bold text-cyan-300">{row.code}</td>
                      <td className="p-2 font-semibold">{row.element}</td>
                      <td className="p-2 font-mono text-slate-400">{row.levelId}</td>
                      <td className="p-2 font-mono">{row.dia}</td>
                      <td className="p-2 font-mono text-right">{row.qty}</td>
                      <td className="p-2 font-mono text-right">{row.cutLengthMm}</td>
                      <td className="p-2 font-mono text-slate-300">{row.stirrup}</td>
                      <td className="p-2 font-mono text-right font-bold text-emerald-300">{row.steelKg}</td>
                      <td className="p-2 font-mono text-right text-slate-300">{row.concreteM3}</td>
                      <td className="p-2 text-[10px] text-slate-400">{row.note}</td>
                    </tr>
                  ))}
                  {summary.bbsRows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-400">
                        Belum ada elemen struktur (kolom, balok, pondasi, pelat) pada proyek ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
