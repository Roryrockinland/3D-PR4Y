import React, { useState } from 'react';
import { X, BookOpen, CheckCircle2, MousePointerClick } from 'lucide-react';
import { BIM_TOOL_CATALOG, BIM_ACTION_CATALOG } from '../engine/toolCatalog';
import { useBimStore } from '../store/useBimStore';

const CATEGORIES = ['Semua', 'Architecture', 'Structure', 'MEP', 'Modify', 'Annotate'];

export default function ToolsGuideModal() {
  const show = useBimStore((s) => s.showToolsGuideModal);
  const setShow = useBimStore((s) => s.setShowToolsGuideModal);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const [filterCat, setFilterCat] = useState('Semua');

  if (!show) return null;

  const filteredTools = BIM_TOOL_CATALOG.filter(
    (t) => filterCat === 'Semua' || t.category === filterCat
  );

  const handleUseTool = (toolId) => {
    setActiveTool(toolId);
    setShow(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="text-sky-400" size={20} />
            <div>
              <h2 className="text-sm font-bold text-white">
                Daftar & Deskripsi Lengkap Tools 3D-PR4Y (v36.0)
              </h2>
              <p className="text-[11px] text-slate-400">
                Padanan fungsi Autodesk Revit, shortcut keyboard, serta cara penggunaan tiap tool di kanvas
              </p>
            </div>
          </div>
          <button
            onClick={() => setShow(false)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X size={16} />
          </button>
        </div>

        {/* Category Filters */}
        <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1 rounded text-xs font-semibold transition ${
                filterCat === cat
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Interactive Canvas Modeling Tools */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 mb-3">
              1. Tools Pemodelan & Pengukuran Kanvas ({filteredTools.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredTools.map((tool) => (
                <div
                  key={tool.id}
                  className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 hover:border-sky-500/60 transition flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{tool.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-amber-300">
                          {tool.shortcut}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-950 text-[10px] font-semibold text-sky-300">
                          {tool.category}
                        </span>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Revit Equivalent: {tool.revitEquivalent}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{tool.description}</p>
                    <p className="text-[11px] text-emerald-300/90 bg-emerald-950/30 border border-emerald-900/50 rounded px-2 py-1">
                      <strong>Cara Pakai:</strong> {tool.usage}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => handleUseTool(tool.id)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-[11px] font-semibold text-white"
                    >
                      <MousePointerClick size={12} /> Aktifkan Tool
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* System, Modify, History, Budget & Interop Actions */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-3">
              2. Modul Modify, History, X-Ray, Anggaran & Interoperabilitas ({BIM_ACTION_CATALOG.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {BIM_ACTION_CATALOG.map((act) => (
                <div
                  key={act.name}
                  className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      {act.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-sky-300">
                      {act.shortcut}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{act.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
