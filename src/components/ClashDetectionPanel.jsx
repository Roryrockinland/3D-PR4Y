import React, { useEffect } from 'react';
import { X, AlertTriangle, Crosshair, RefreshCw, CheckCircle2, Eye } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';

export default function ClashDetectionPanel() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.clashPanel));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const mepClashes = useBimStore((s) => s.mepClashes || []);
  const showMepClashMarkers = useBimStore((s) => s.showMepClashMarkers);
  const runMepClashCheck = useBimStore((s) => s.runMepClashCheck);
  const toggleMepClashMarkers = useBimStore((s) => s.toggleMepClashMarkers);
  const focusCameraOnPoint = useBimStore((s) => s.focusCameraOnPoint);
  const selectElement = useBimStore((s) => s.selectElement);
  const setViewMode = useBimStore((s) => s.setViewMode);

  useEffect(() => {
    if (isOpen) {
      runMepClashCheck();
    }
  }, [isOpen, runMepClashCheck]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed top-16 right-4 z-50 w-80 max-w-[calc(100vw-24px)] rounded-2xl bg-slate-900/95 backdrop-blur-md border border-rose-500/60 shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle size={15} className="text-rose-400" />
          <span className="text-xs font-black text-white">Clash Detection MEP (2 cm)</span>
        </div>
        <button onClick={() => setCommercialModal('clashPanel', false)} className="text-slate-400 hover:text-white">
          <X size={15} />
        </button>
      </div>

      <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={runMepClashCheck}
            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1"
          >
            <RefreshCw size={11} /> Pindai Ulang
          </button>
          <button
            type="button"
            onClick={() => {
              const st = useBimStore.getState();
              if (typeof st.clearAllClashes === 'function') st.clearAllClashes();
              else useBimStore.setState({ clashes: [], mepClashes: [], statusMessage: 'Semua peringatan clash telah dihapus.' });
            }}
            className="px-2 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 font-bold"
            title="Hapus semua peringatan clash"
          >
            Hapus Semua
          </button>
        </div>
        <button
          onClick={toggleMepClashMarkers}
          className={
            'px-2.5 py-1 rounded-lg font-bold border flex items-center gap-1 ' +
            (showMepClashMarkers
              ? 'bg-rose-600/30 border-rose-400 text-rose-200'
              : 'bg-slate-800 border-slate-700 text-slate-400')
          }
        >
          <Eye size={11} /> Sorotan 3D: {showMepClashMarkers ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="p-3 overflow-y-auto space-y-2 text-xs">
        {mepClashes.length === 0 ? (
          <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-center space-y-1">
            <CheckCircle2 size={22} className="mx-auto text-emerald-400" />
            <div className="font-bold text-emerald-300">0 Tabrakan MEP Terdeteksi</div>
            <p className="text-[10.5px] text-slate-300">
              Jalur pipa &amp; ducting aman terhadap kolom, balok, pondasi, dan bukaan (toleransi 2 cm).
            </p>
          </div>
        ) : (
          mepClashes.map((c) => (
            <div key={c.id} className="p-2.5 rounded-xl bg-slate-950/90 border border-rose-500/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                  {c.category}
                </span>
                <span className="font-mono text-[9.5px] text-slate-400">
                  ({c.point[0]}, {c.point[1]}, {c.point[2]})
                </span>
              </div>
              <div className="text-[11px] font-semibold text-white leading-snug">{c.description}</div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  onClick={() => {
                    setViewMode('3d');
                    focusCameraOnPoint(c.point);
                    selectElement(c.elementAId);
                  }}
                  className="flex-1 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1"
                >
                  <Crosshair size={11} /> Fokus Kamera 3D
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
