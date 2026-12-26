import React, { useMemo, useState } from 'react';
import { X, Printer, Download, FileCode2 } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  DRAWING_VIEW_TYPES,
  buildOrthographicSheetSVG,
  exportOrthographicViewToDXF,
} from '../engine/orthographicSectionEngine';

export default function DrawingSheetModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.drawingSheet));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const companyName = useBimStore((s) => s.companyName);

  const [viewType, setViewType] = useState('front');
  const [paperSize, setPaperSize] = useState('A3');
  const [scaleDenom, setScaleDenom] = useState(100);

  const svgMarkup = useMemo(() => {
    if (!isOpen) return '';
    return buildOrthographicSheetSVG({
      elements,
      levels,
      viewType,
      paperSize,
      scaleDenom,
      companyName: companyName || '3D-PR4Y Commercial BIM Studio',
      projectName: budgetConfig?.projectName || 'Proyek Bangunan BIM',
    });
  }, [isOpen, elements, levels, viewType, paperSize, scaleDenom, companyName, budgetConfig?.projectName]);

  if (!isOpen) return null;

  const handlePrintPdf = () => {
    const html = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8" /><title>Gambar Kerja ${paperSize}</title><style>@page{size:${paperSize} landscape;margin:0;}body{margin:0;padding:0;background:#fff;display:flex;justify-content:center;align-items:center;}svg{width:100vw;height:100vh;display:block;}</style></head><body>${svgMarkup}<script>window.onload=function(){window.print();};<\/script></body></html>`;
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-6xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-5 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <FileCode2 size={16} className="text-sky-400" /> Lembar Gambar Kerja Tampak &amp; Potongan 2D (Ortografis)
            </h2>
            <p className="text-[11px] text-slate-400">
              Title Block ${paperSize} • Kop: {companyName || '3D-PR4Y Studio'} • Elevasi otomatis + Ekspor PDF &amp; DXF.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
            >
              <option value="A3">Kertas A3 Landscape</option>
              <option value="A4">Kertas A4 Landscape</option>
            </select>
            <select
              value={scaleDenom}
              onChange={(e) => setScaleDenom(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
            >
              <option value={50}>Skala 1 : 50</option>
              <option value={100}>Skala 1 : 100</option>
            </select>
            <button
              onClick={() => exportOrthographicViewToDXF(elements, levels, viewType)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
            >
              <Download size={13} /> Export .DXF
            </button>
            <button
              onClick={handlePrintPdf}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1"
            >
              <Printer size={13} /> Cetak PDF
            </button>
            <button
              onClick={() => setCommercialModal('drawingSheet', false)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap gap-1.5">
          {DRAWING_VIEW_TYPES.map((vt) => (
            <button
              key={vt.id}
              onClick={() => setViewType(vt.id)}
              className={
                'px-3 py-1.5 rounded-lg text-xs font-bold transition ' +
                (viewType === vt.id
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700')
              }
            >
              {vt.code} • {vt.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-4 bg-slate-800/80 flex items-center justify-center">
          <div
            className="bg-white shadow-2xl border border-slate-600 max-w-full"
            style={{ width: '100%', maxWidth: '960px' }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>
      </div>
    </div>
  );
}
