import React, { useEffect, useState } from 'react';
import { Play, Pause, Square } from 'lucide-react';
import { getGlbAnimClips, subscribeGlbAnimClips } from '../utils/glbMeshIntegrity';

/**
 * Compact interactive animation & door-swing control card for any clicked GLB element.
 * Stays hidden unless the loaded GLB actually contains animation clips.
 */
export default function GlbAnimControlCard({ element, updateElement }) {
  const elementId = element?.id || '';
  const [clips, setClips] = useState(() => getGlbAnimClips(elementId));

  useEffect(() => {
    setClips(getGlbAnimClips(elementId));
    const unsub = subscribeGlbAnimClips((id, list) => {
      if (id === elementId) setClips(list);
    });
    return unsub;
  }, [elementId]);

  if (!element || clips.length === 0) return null;

  const isPlaying = Boolean(element.glbAnimPlaying);
  const activeIdx = element.glbAnimIndex ?? 0;
  const openRatio = typeof element.openRatio === 'number' ? element.openRatio : 0;
  const swingDir = element.swingDirection || 'outward';
  const speed = Number(element.glbAnimSpeed) || 1;

  return (
    <div className="p-2.5 rounded-lg bg-violet-950/45 border border-violet-500/45 space-y-2 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold uppercase tracking-wide text-violet-300 text-[10px]">
          Kontrol Animasi GLB
        </span>
        <span
          className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${
            isPlaying
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
              : 'bg-slate-800/80 text-slate-300 border-slate-600/50'
          }`}
        >
          {isPlaying ? 'Berjalan' : 'Berhenti'}
        </span>
      </div>

      {clips.length > 1 && (
        <select
          value={activeIdx}
          onChange={(e) => updateElement(element.id, { glbAnimIndex: Number(e.target.value) })}
          className="w-full px-2 py-1 rounded bg-slate-900/90 border border-violet-500/40 text-[10.5px] text-slate-100 outline-none"
        >
          <option value={-1}>Semua Klip ({clips.length})</option>
          {clips.map((name, idx) => (
            <option key={`${name}-${idx}`} value={idx}>
              {name}
            </option>
          ))}
        </select>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => updateElement(element.id, { glbAnimPlaying: !isPlaying })}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[10.5px] font-bold border transition ${
            isPlaying
              ? 'bg-amber-600/85 hover:bg-amber-500 border-amber-400 text-white'
              : 'bg-emerald-600/85 hover:bg-emerald-500 border-emerald-400 text-white'
          }`}
        >
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          onClick={() =>
            updateElement(element.id, {
              glbAnimPlaying: false,
              openRatio: 0,
              glbAnimResetToken: (element.glbAnimResetToken || 0) + 1,
            })
          }
          className="flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[10.5px] font-bold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 transition"
        >
          <Square size={11} />
          Stop
        </button>
      </div>

      {/* Door / Drawer Scrub Slider */}
      <div className="space-y-1 pt-1 border-t border-violet-500/25">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-300 font-semibold">Bukaan / Posisi</span>
          <span className="font-mono text-violet-300 font-bold">{Math.round(openRatio * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={openRatio}
          onChange={(e) =>
            updateElement(element.id, {
              glbAnimPlaying: false,
              openRatio: parseFloat(e.target.value),
            })
          }
          className="w-full accent-violet-400 cursor-pointer"
        />
      </div>

      {/* Outward / Inward Swing Direction */}
      <div className="space-y-1">
        <span className="block text-[10px] text-slate-300 font-semibold">Arah Bukaan</span>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'outward', label: 'Buka ke Luar' },
            { id: 'inward', label: 'Buka ke Dalam' },
          ].map((opt) => {
            const active = swingDir === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateElement(element.id, { swingDirection: opt.id })}
                className={`py-1 rounded text-[10px] font-semibold border transition ${
                  active
                    ? 'bg-violet-600 border-violet-400 text-white'
                    : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Speed control */}
      <div className="flex items-center justify-between gap-1 pt-1 border-t border-violet-500/25">
        <span className="text-[10px] text-slate-300">Kecepatan</span>
        <div className="flex items-center gap-1">
          {[0.5, 1, 1.5, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => updateElement(element.id, { glbAnimSpeed: sp })}
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono border ${
                speed === sp
                  ? 'bg-violet-600 border-violet-400 text-white'
                  : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
