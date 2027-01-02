import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  ShieldCheck,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { BUILDING_CODE_LIST } from '../engine/buildingCodeProfiles';
import {
  autoRepairContractorSafety,
  runContractorSafetyAudit,
} from '../engine/contractorSafetyAudit';
import { buildFullProjectPayload } from '../utils/projectPersistence';

export default function StructuralAuditModal({ isOpen, onClose }) {
  const elements = useBimStore((s) => s.elements || []);
  const levels = useBimStore((s) => s.levels || []);
  const siteConfig = useBimStore((s) => s.siteConfig || s.budgetConfig?.siteConfig || null);
  const clashes = useBimStore((s) => s.clashes || []);
  const selectElement = useBimStore((s) => s.selectElement);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const aiBuildingCodeId = useBimStore((s) => s.aiBuildingCodeId || 'ID_SNI');
  const setAiBuildingCodeId = useBimStore((s) => s.setAiBuildingCodeId);

  const [codeId, setCodeId] = useState(aiBuildingCodeId);
  const [lastRepairs, setLastRepairs] = useState([]);

  const audit = useMemo(() => {
    if (!isOpen) return null;
    return runContractorSafetyAudit(elements, levels, {
      siteConfig,
      codeId,
      clashes,
    });
  }, [isOpen, elements, levels, siteConfig, codeId, clashes]);

  if (!isOpen || !audit) return null;

  const handleChangeCode = (nextId) => {
    setCodeId(nextId);
    setAiBuildingCodeId?.(nextId);
    setLastRepairs([]);
  };

  const handleAutoRepair = () => {
    const st = useBimStore.getState();
    st.pushAiUndoSnapshot?.('Sebelum Auto-Repair Cek Layak');
    const repaired = autoRepairContractorSafety(st.elements || [], st.levels || [], {
      siteConfig,
      codeId,
    });
    const base = buildFullProjectPayload(st);
    loadFullProjectState(
      {
        ...base,
        data: {
          ...base.data,
          elements: repaired.elements,
        },
      },
      'Auto-Repair Struktur (Cek Layak)'
    );
    const msgs =
      repaired.repairs && repaired.repairs.length > 0
        ? repaired.repairs
        : ['Tidak ada perbaikan otomatis yang diperlukan — semua pemeriksaan sudah aman!'];
    setLastRepairs(msgs);
    setStatusMessage?.(msgs[0]);
  };

  const scoreTone =
    audit.score >= 90
      ? 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50'
      : audit.score >= 75
      ? 'text-amber-300 border-amber-500/50 bg-amber-950/50'
      : 'text-rose-300 border-rose-500/50 bg-rose-950/50';

  const modal = (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck size={17} className="text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm font-black text-white">
                Cek Layak &amp; Inspeksi Standarisasi Bangunan
              </h2>
              <p className="text-[10.5px] text-slate-400">
                Periksa kelayakan struktur, kolom penopang (load path), pondasi cakar ayam, bentang &amp; clash — lalu perbaiki otomatis 1-klik.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary & Controls */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-950/75 p-3">
            <div className="flex items-center gap-3">
              <div className={`px-3 py-1.5 rounded-xl border text-center ${scoreTone}`}>
                <div className="text-xl font-black leading-none font-mono">{audit.score}</div>
                <div className="text-[9px] font-bold opacity-80">/ 100</div>
              </div>
              <div>
                <div className="text-[12.5px] font-black text-white">{audit.grade}</div>
                <div className="text-[10.5px] text-slate-400">
                  {audit.cards.filter((c) => c.severity === 'pass').length} lolos •{' '}
                  {audit.cards.filter((c) => c.severity === 'warn').length} peringatan •{' '}
                  {audit.cards.filter((c) => c.severity === 'fail').length} wajib diperbaiki
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={codeId}
                onChange={(e) => handleChangeCode(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200"
                title="Standar kode bangunan negara"
              >
                {BUILDING_CODE_LIST.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={elements.length === 0}
                onClick={handleAutoRepair}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-white shadow disabled:opacity-40"
              >
                <Wrench size={13} /> Auto-Repair 1-Klik
              </button>
            </div>
          </div>

          {lastRepairs.length > 0 && (
            <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/45 p-3 text-[11px] text-emerald-100 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-emerald-300">
                <ShieldCheck size={14} /> Hasil Perbaikan Otomatis:
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[10.5px]">
                {lastRepairs.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {elements.length === 0 ? (
            <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-6 text-center text-slate-400">
              Belum ada elemen bangunan di kanvas. Tambahkan dinding, kolom, lantai, atau gunakan Template Bangunan terlebih dahulu.
            </div>
          ) : (
            <div className="space-y-2">
              {audit.cards.map((card) => {
                const isPass = card.severity === 'pass';
                const isWarn = card.severity === 'warn';
                const tone = isPass
                  ? 'border-emerald-700/45 bg-emerald-950/25'
                  : isWarn
                  ? 'border-amber-600/50 bg-amber-950/25'
                  : 'border-rose-600/55 bg-rose-950/30';
                const Icon = isPass ? CheckCircle2 : isWarn ? AlertTriangle : XCircle;
                const iconCls = isPass ? 'text-emerald-400' : isWarn ? 'text-amber-400' : 'text-rose-400';

                return (
                  <div key={card.id} className={`rounded-xl border p-3 ${tone}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <Icon size={15} className={`${iconCls} shrink-0 mt-0.5`} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[9.5px] uppercase tracking-wider font-bold text-slate-400">
                              {card.category}
                            </span>
                            {card.autoFixable && (
                              <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300">
                                Auto-Fix
                              </span>
                            )}
                          </div>
                          <div className="text-[11.5px] font-bold text-white mt-0.5">
                            {card.title}
                          </div>
                          <p className="text-[10.5px] text-slate-300 mt-0.5">{card.detail}</p>
                          <p className="text-[10px] text-cyan-200/90 mt-1">
                            💡 {card.recommendation}
                          </p>
                        </div>
                      </div>
                      {card.targetId && (
                        <button
                          type="button"
                          onClick={() => {
                            selectElement(card.targetId);
                            onClose?.();
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2 py-1 text-[10px] font-bold text-cyan-200"
                        >
                          <Crosshair size={11} /> Fokus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2 text-[10px] text-slate-400 shrink-0">
          <span>
            Hasil inspeksi otomatis berbasis aturan {audit.codeLabel}; untuk konstruksi nyata tetap verifikasi dengan insinyur struktur.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold shrink-0"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
