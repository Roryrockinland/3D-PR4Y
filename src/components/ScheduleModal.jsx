import React from 'react';
import { X, Download, Tags } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { generateRABSummary, exportRABToCSV } from '../utils/rabCalculator';

export default function ScheduleModal() {
  const show = useBimStore((s) => s.showScheduleModal);
  const setShow = useBimStore((s) => s.setShowScheduleModal);
  const setShowMaterialPriceModal = useBimStore((s) => s.setShowMaterialPriceModal);
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const materials = useBimStore((s) => s.materials);
  const families = useBimStore((s) => s.families);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const injectBudget = useBimStore((s) => s.injectBudget);

  if (!show) return null;

  const { rows, grandTotal, totalNetVolume } = generateRABSummary(elements, levels, materials, families);
  const isCapped = budgetConfig.mode === 'capped';
  const remaining = isCapped ? budgetConfig.maxBudget - grandTotal : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-5xl max-h-[86vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white">
              BIM Quantity Take-Off & RAB Schedule — {budgetConfig.projectName}
            </h2>
            <p className="text-xs text-slate-400">
              Mode: <strong className="text-sky-400">{isCapped ? 'Anggaran Tersedia (Fixed Cap)' : 'Anggaran dari Hasil Kerja Total (Open RAB)'}</strong> • Volume dinding dihitung netto
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShow(false);
                setShowMaterialPriceModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-950/80 hover:bg-amber-900 border border-amber-700 text-xs font-semibold text-amber-200"
            >
              <Tags size={14} /> Edit Harga Material
            </button>
            <button
              onClick={() => exportRABToCSV(elements, levels, materials, families, budgetConfig, useBimStore.getState())}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
            >
              <Download size={14} /> Export CSV (Excel)
            </button>
            <button
              onClick={() => setShow(false)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-800/90 text-slate-300 border-b border-slate-700">
                <th className="py-2.5 px-3">Elemen</th>
                <th className="py-2.5 px-3">Tipe</th>
                <th className="py-2.5 px-3">Level</th>
                <th className="py-2.5 px-3">Material / Family</th>
                <th className="py-2.5 px-3 text-right">Pot. Bukaan</th>
                <th className="py-2.5 px-3 text-right">Kuantitas Netto</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 text-right">Subtotal (IDR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/40">
                  <td className="py-2 px-3 font-medium text-white">{r.name}</td>
                  <td className="py-2 px-3 text-sky-400 font-semibold">{r.type}</td>
                  <td className="py-2 px-3 text-slate-400">{r.levelName}</td>
                  <td className="py-2 px-3 text-slate-300">{r.materialName}</td>
                  <td className="py-2 px-3 text-right font-mono text-amber-300">
                    {r.deductedVolume > 0 ? `-${r.deductedVolume.toFixed(2)} m³` : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-white">
                    {r.quantity.toFixed(2)} {r.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-slate-400">
                    Rp {Math.round(r.unitPrice).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-emerald-300 font-semibold">
                    Rp {Math.round(r.totalCost).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 rounded-b-xl">
          <div className="text-xs text-slate-400 space-x-4">
            <span>
              Total Volume Netto: <strong className="text-white font-mono">{totalNetVolume.toFixed(2)} m³</strong>
            </span>
            {isCapped && (
              <span>
                Pagu: <strong className="text-amber-300 font-mono">Rp {Math.round(budgetConfig.maxBudget).toLocaleString('id-ID')}</strong>
                {' | '}
                Sisa:{' '}
                <strong className={`font-mono ${remaining < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                  Rp {Math.round(remaining).toLocaleString('id-ID')}
                </strong>
                <button
                  onClick={() =>
                    injectBudget(
                      remaining < 0 ? Math.max(5000000, Math.ceil(Math.abs(remaining) / 1000000) * 1000000) : 25000000,
                      'Suntikan Dana dari Tabel RAB'
                    )
                  }
                  className="ml-2 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold"
                >
                  {remaining < 0 ? '+ Suntik Pas Kekurangan' : '+ Suntik Rp 25 Jt'}
                </button>
              </span>
            )}
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400 mr-3">GRAND TOTAL RAB:</span>
            <span className="text-lg font-bold font-mono text-emerald-400">
              Rp {Math.round(grandTotal).toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
