import React from 'react';
import { Scissors, Eye, Layers } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';

export default function SectionCutHud() {
  const rawSectionCut = useBimStore((s) => s.sectionCut);
  const sectionCut = rawSectionCut || { enabled: false, x: 10, y: 7.5, z: 10, exploded: false, explodeFactor: 0.65, showStructureInExplode: true, semiTransparentShell: false };
  const updateSectionCut = useBimStore((s) => s.updateSectionCut);
  const visualStyle = useBimStore((s) => s.visualStyle);
  const setVisualStyle = useBimStore((s) => s.setVisualStyle);

  const explodePct = Math.round((sectionCut.explodeFactor ?? 0.65) * 100);

  return (
    <div className="absolute bottom-20 left-3 z-10 bg-slate-900/94 border border-slate-700 rounded-xl p-3 w-64 shadow-2xl backdrop-blur">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5">
          <Eye size={13} className="text-sky-400" /> Style
        </span>
        <select
          value={visualStyle}
          onChange={(e) => setVisualStyle(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-[11px] text-white rounded px-1.5 py-0.5 focus:outline-none"
        >
          <option value="shaded">Shaded w/ Edges</option>
          <option value="rawBrick">Tanpa Acian &amp; Cat (Mentah)</option>
          <option value="hiddenLine">Hidden Line (Tech)</option>
          <option value="wireframe">Wireframe</option>
          <option value="xray">X-Ray + RAB Sync</option>
        </select>
      </div>

      <div className="border-t border-slate-800 pt-2">
        <label className="flex items-center justify-between cursor-pointer mb-2">
          <span className="text-[11px] font-bold uppercase text-slate-300 flex items-center gap-1.5">
            <Scissors size={13} className="text-amber-400" /> 3D Section Cut
          </span>
          <input
            type="checkbox"
            checked={Boolean(sectionCut.enabled)}
            onChange={(e) =>
              updateSectionCut({
                enabled: e.target.checked,
                ...(e.target.checked ? {} : { exploded: false }),
              })
            }
            className="accent-amber-500"
          />
        </label>

        {sectionCut.enabled && (
          <div className="space-y-2 text-[11px]">
            <div>
              <div className="flex justify-between text-slate-400">
                <span>Plan Cut (Y)</span>
                <span className="font-mono text-amber-300">{(Number(sectionCut.y) || 7.5).toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="14.0"
                step="0.1"
                value={sectionCut.y}
                onChange={(e) => updateSectionCut({ y: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400">
                <span>Section X</span>
                <span className="font-mono text-sky-300">{(Number(sectionCut.x) || 10).toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min="-8.0"
                max="14.0"
                step="0.2"
                value={sectionCut.x}
                onChange={(e) => updateSectionCut({ x: parseFloat(e.target.value) })}
                className="w-full accent-sky-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400">
                <span>Section Z</span>
                <span className="font-mono text-emerald-300">{(Number(sectionCut.z) || 10).toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min="-8.0"
                max="14.0"
                step="0.2"
                value={sectionCut.z}
                onChange={(e) => updateSectionCut({ z: parseFloat(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            {/* v35.0: EXPLODED VIEW (BONGKAR LAPISAN BANGUNAN + RANGKA STRUKTUR & SEMUA MATERIAL) */}
            <div className="mt-2 pt-2 border-t border-slate-800 space-y-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-[11px] font-bold uppercase text-cyan-300 flex items-center gap-1.5">
                  <Layers size={13} className="text-cyan-400" /> Exploded View
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(sectionCut.exploded)}
                  onChange={(e) =>
                    updateSectionCut({
                      exploded: e.target.checked,
                      y: e.target.checked ? Math.max(12.5, sectionCut.y) : sectionCut.y,
                      showStructureInExplode: sectionCut.showStructureInExplode !== false,
                    })
                  }
                  className="accent-cyan-400"
                />
              </label>

              {sectionCut.exploded && (
                <div className="p-2 rounded-lg bg-cyan-950/35 border border-cyan-700/60 space-y-1.5">
                  <div>
                    <div className="flex justify-between text-[10px] text-cyan-200">
                      <span>Jarak Bongkar Lapisan</span>
                      <span className="font-mono font-bold text-amber-300">{explodePct}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={sectionCut.explodeFactor ?? 0.65}
                      onChange={(e) => updateSectionCut({ explodeFactor: parseFloat(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                    <div className="grid grid-cols-3 gap-1 mt-1 text-[9.5px]">
                      {[
                        { lbl: 'Rapat', val: 0 },
                        { lbl: '50%', val: 0.5 },
                        { lbl: 'Penuh', val: 1.0 },
                      ].map((pr) => (
                        <button
                          key={pr.lbl}
                          type="button"
                          onClick={() => updateSectionCut({ explodeFactor: pr.val })}
                          className={`py-0.5 rounded font-bold border transition ${
                            Math.abs((sectionCut.explodeFactor ?? 0.65) - pr.val) < 0.06
                              ? 'bg-cyan-600 border-cyan-300 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {pr.lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between text-[10px] text-amber-200 cursor-pointer pt-0.5">
                    <span>Rangka Atap &amp; Besi Struktur</span>
                    <input
                      type="checkbox"
                      checked={sectionCut.showStructureInExplode !== false}
                      onChange={(e) => updateSectionCut({ showStructureInExplode: e.target.checked })}
                      className="accent-amber-400"
                    />
                  </label>

                  <label className="flex items-center justify-between text-[10px] text-slate-200 cursor-pointer">
                    <span>Kulit Beton Semi-Transparan</span>
                    <input
                      type="checkbox"
                      checked={Boolean(sectionCut.semiTransparentShell)}
                      onChange={(e) => updateSectionCut({ semiTransparentShell: e.target.checked })}
                      className="accent-sky-400"
                    />
                  </label>

                  <p className="text-[9px] text-slate-300 leading-snug pt-0.5">
                    Pondasi, lantai, dinding, kolom, balok, plafon, rangka kuda-kuda &amp; penutup atap dipisah bertingkat dengan seluruh material tetap terlihat.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
