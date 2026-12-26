import React from 'react';
import { X, Building2, Layers, ArrowRight } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { COMMERCIAL_PROJECT_TEMPLATES } from '../data/projectTemplates';

export default function TemplateGalleryModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.templateGallery));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const loadTemplateProject = useBimStore((s) => s.loadTemplateProject);

  if (!isOpen) return null;

  const handleSelectTemplate = (tpl) => {
    const built = tpl.build();
    loadTemplateProject(built);
    setCommercialModal('templateGallery', false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Building2 size={17} className="text-sky-400" /> Galeri Template Bangunan Siap Pakai
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Pilih template presisi — seluruh elemen 3D/2D dimuat ke ruang kerja dan RAB dihitung ulang seketika.
            </p>
          </div>
          <button
            onClick={() => setCommercialModal('templateGallery', false)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 overflow-y-auto">
          {COMMERCIAL_PROJECT_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 hover:border-sky-500/70 transition flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{tpl.name}</h3>
                    <div className="text-[11px] font-semibold text-cyan-300 mt-0.5">{tpl.subtitle}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-sky-950 border border-sky-500/40 text-[10px] font-bold text-sky-300 shrink-0">
                    {tpl.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{tpl.description}</p>
                <div className="mt-2.5 flex items-center gap-2 text-[10px] font-mono text-slate-300">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 flex items-center gap-1">
                    <Layers size={10} className="text-amber-400" /> {tpl.stories} Lantai
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                    Luas Total: {tpl.areaM2} m²
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleSelectTemplate(tpl)}
                className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow transition"
              >
                <span>Muat Template &amp; Hitung RAB</span>
                <ArrowRight size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
