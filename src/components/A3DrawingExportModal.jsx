import React, { useState, useMemo } from 'react';
import { X, Printer, Download, FileCode2, FileText, Check, Square, Ruler } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  A3_SHEET_DEFINITIONS,
  generateA3SheetSVG,
  openA3PrintPreview,
  downloadA3HtmlPackage,
  downloadSingleA3Svg,
} from '../utils/a3SheetExporter';
import {
  DRAWING_VIEW_TYPES,
  exportOrthographicViewToDXF,
} from '../engine/orthographicSectionEngine';

export default function A3DrawingExportModal() {
  const show = useBimStore((s) => s.showA3ExportModal);
  const setShow = useBimStore((s) => s.setShowA3ExportModal);
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const materials = useBimStore((s) => s.materials);
  const families = useBimStore((s) => s.families);
  const clashes = useBimStore((s) => s.clashes);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const measurements = useBimStore((s) => s.measurements);

  const [previewSheetId, setPreviewSheetId] = useState('ARS-02');
  const [selectedSheets, setSelectedSheets] = useState(() => A3_SHEET_DEFINITIONS.map((s) => s.id));
  const [dxfViewType, setDxfViewType] = useState('front');
  const [meta, setMeta] = useState({
    projectName: budgetConfig.projectName || 'Proyek Rumah Tinggal Modern',
    clientName: 'Developer / Pemilik Proyek',
    location: 'Wonosobo, Jawa Tengah',
    firmName: '3D-PR4Y Architectural Studio',
    architectName: 'Rory Prayana (System Architect)',
    revision: 'REV-00',
    unit: 'mm',
    colorMode: 'grayscale',
    scaleOverride: 0, // 0 = Auto Fit Standar
    landWidth: Math.max(12, Math.ceil(Number(budgetConfig.siteConfig?.widthM) || (budgetConfig.buildingLength || 8) + 6)),
    landDepth: Math.max(14, Math.ceil(Number(budgetConfig.siteConfig?.depthM) || (budgetConfig.buildingWidth || 6) + 8)),
    frontSetback: 4.0,
    roadWidth: Number(budgetConfig.siteConfig?.roadWidthM) || 4.0,
  });

  const exportContext = useMemo(
    () => ({
      elements,
      levels,
      activeLevel,
      materials,
      families,
      clashes,
      budgetConfig,
      measurements,
      fullState: useBimStore.getState(),
      meta: {
        ...meta,
        siteConfig: budgetConfig.siteConfig || null,
        projectName: meta.projectName || budgetConfig.projectName || 'Proyek BIM',
      },
    }),
    [elements, levels, activeLevel, materials, families, clashes, budgetConfig, measurements, meta]
  );

  const previewIndex = A3_SHEET_DEFINITIONS.findIndex((s) => s.id === previewSheetId);
  const previewSvg = useMemo(() => {
    if (!show) return '';
    return generateA3SheetSVG(
      previewSheetId,
      exportContext,
      Math.max(0, previewIndex),
      A3_SHEET_DEFINITIONS.length
    );
  }, [show, previewSheetId, exportContext, previewIndex]);

  if (!show) return null;

  const toggleSheet = (id) => {
    setSelectedSheets((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllSheets = () => setSelectedSheets(A3_SHEET_DEFINITIONS.map((s) => s.id));
  const sheetsToExport = selectedSheets.length > 0 ? selectedSheets : [previewSheetId];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-[96vw] h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-600/20 border border-sky-500/50 flex items-center justify-center text-sky-400">
              <FileText size={19} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Studio Export Gambar Kerja Arsitektur (DED) — Kertas A3 Landscape (420 × 297 mm)
              </h2>
              <p className="text-[11px] text-slate-400">
                Denah Halaman, Denah Lantai 3-Lapis Dimensi, Tampak 4 Sisi, Potongan A-A/B-B, Struktur, Atap, Kusen &amp; MEP/RAB siap cetak PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* v32.0: Toggle Hitam Putih / Grayscale (Default Civil Eng.) vs Berwarna */}
            <div className="flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMeta({ ...meta, colorMode: 'grayscale' })}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  meta.colorMode === 'grayscale'
                    ? 'bg-slate-200 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Standar cetak teknis hitam putih / grayscale profesional untuk Civil Engineering"
              >
                Hitam Putih (CAD)
              </button>
              <button
                type="button"
                onClick={() => setMeta({ ...meta, colorMode: 'color' })}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  meta.colorMode === 'color'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Mode presentasi berwarna lengkap dengan swatch warna 3D"
              >
                Berwarna
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-lg p-0.5">
              <select
                value={dxfViewType}
                onChange={(e) => setDxfViewType(e.target.value)}
                className="bg-slate-900 text-[11px] text-slate-200 px-1.5 py-1 rounded outline-none"
                title="Pilih arah Tampak / Potongan untuk ekspor AutoCAD .DXF"
              >
                {(DRAWING_VIEW_TYPES || []).map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => exportOrthographicViewToDXF(elements, levels, dxfViewType)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold"
                title="Ekspor Tampak / Potongan 2D ke format AutoCAD .DXF"
              >
                <Download size={12} /> .DXF
              </button>
            </div>

            <button
              onClick={() => downloadSingleA3Svg(previewSheetId, exportContext, Math.max(0, previewIndex), A3_SHEET_DEFINITIONS.length)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300"
              title="Unduh lembar aktif sebagai file SVG vektor A3 (bisa dibuka di CorelDraw/Illustrator/CAD)"
            >
              <FileCode2 size={14} /> SVG Lembar Ini
            </button>

            <button
              onClick={() => downloadA3HtmlPackage(sheetsToExport, exportContext)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
              title="Unduh paket HTML A3 siap kirim ke kontraktor/developer"
            >
              <Download size={14} /> Download HTML A3 ({sheetsToExport.length} Lembar)
            </button>

            <button
              onClick={() => openA3PrintPreview(sheetsToExport, exportContext)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg"
              title="Buka tampilan cetak PDF A3 Landscape presisi"
            >
              <Printer size={14} /> Cetak / PDF A3 ({sheetsToExport.length} Lembar)
            </button>

            <button
              onClick={() => setShow(false)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Main 3-Column Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* LEFT: Daftar 8 Lembar Gambar Kerja DED */}
          <div className="w-72 bg-slate-950/70 border-r border-slate-800 p-3 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-sky-400">
                  Daftar Lembar A3 ({selectedSheets.length}/{A3_SHEET_DEFINITIONS.length})
                </span>
                <button
                  onClick={selectAllSheets}
                  className="text-[10px] text-emerald-400 hover:underline font-semibold"
                >
                  Pilih Semua
                </button>
              </div>

              <div className="space-y-1.5">
                {A3_SHEET_DEFINITIONS.map((sh) => {
                  const isPreview = previewSheetId === sh.id;
                  const isChecked = selectedSheets.includes(sh.id);
                  return (
                    <div
                      key={sh.id}
                      onClick={() => setPreviewSheetId(sh.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition space-y-1 ${
                        isPreview
                          ? 'bg-sky-950/70 border-sky-400 text-white'
                          : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-300 font-mono">{sh.code}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSheet(sh.id);
                          }}
                          className="text-emerald-400 hover:text-emerald-300"
                          title="Sertakan lembar ini saat export PDF/HTML"
                        >
                          {isChecked ? <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-emerald-600 text-white"><Check size={11} /></span> : <Square size={15} className="text-slate-600" />}
                        </button>
                      </div>
                      <div className="text-[11px] font-bold leading-snug">{sh.title}</div>
                      <div className="text-[10px] text-slate-400 leading-snug">{sh.subtitle}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-800/60 text-[10px] text-emerald-200 leading-relaxed">
              <strong>Tips Cetak PDF A3:</strong> Klik <strong>Cetak / PDF A3</strong> → di dialog Print browser pilih <strong>Save as PDF</strong>, Paper Size <strong>A3</strong>, Orientation <strong>Landscape</strong>, Margins <strong>None</strong>.
            </div>
          </div>

          {/* CENTER: Live Vector A3 Sheet Preview */}
          <div className="flex-1 bg-slate-800/80 p-4 overflow-auto flex flex-col items-center justify-start">
            <div className="w-full flex items-center justify-between mb-2 px-1 text-xs text-slate-300">
              <span className="font-bold text-white">
                Preview Kertas A3 (420 × 297 mm) — {previewSheetId}
              </span>
              <span className="font-mono text-[11px] text-amber-300 flex items-center gap-1.5">
                <Ruler size={12} /> {meta.colorMode === 'grayscale' ? 'Hitam Putih / Grayscale' : 'Berwarna'} • {measurements.length} Garis Ukur • Satuan {meta.unit}
              </span>
            </div>
            <div
              className="w-full max-w-[1050px] aspect-[420/297] bg-white rounded shadow-2xl border border-slate-600 overflow-hidden"
              dangerouslySetInnerHTML={{
                __html: previewSvg.replace('width="420mm" height="297mm"', 'width="100%" height="100%"'),
              }}
            />
          </div>

          {/* RIGHT: Metadata Kop Gambar & Pengaturan Kavling Siteplan */}
          <div className="w-72 bg-slate-900 border-l border-slate-800 p-4 overflow-y-auto space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase text-amber-400 mb-2">Pengaturan Kop Gambar A3</h3>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Nama Proyek</label>
                  <input
                    type="text"
                    value={meta.projectName}
                    onChange={(e) => setMeta({ ...meta, projectName: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Pemilik / Developer</label>
                  <input
                    type="text"
                    value={meta.clientName}
                    onChange={(e) => setMeta({ ...meta, clientName: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Lokasi Proyek</label>
                  <input
                    type="text"
                    value={meta.location}
                    onChange={(e) => setMeta({ ...meta, location: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Arsitek Penanggung Jawab</label>
                  <input
                    type="text"
                    value={meta.architectName}
                    onChange={(e) => setMeta({ ...meta, architectName: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Satuan Dimensi</label>
                    <select
                      value={meta.unit}
                      onChange={(e) => setMeta({ ...meta, unit: e.target.value })}
                      className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                    >
                      <option value="mm">Milimeter (mm)</option>
                      <option value="cm">Sentimeter (cm)</option>
                      <option value="m">Meter (m)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Skala Gambar</label>
                    <select
                      value={meta.scaleOverride}
                      onChange={(e) => setMeta({ ...meta, scaleOverride: Number(e.target.value) })}
                      className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                    >
                      <option value={0}>Auto Fit Standar</option>
                      <option value={50}>1 : 50</option>
                      <option value={75}>1 : 75</option>
                      <option value={100}>1 : 100</option>
                      <option value={150}>1 : 150</option>
                      <option value={200}>1 : 200</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Mode Warna Lembar Kerja</label>
                  <select
                    value={meta.colorMode}
                    onChange={(e) => setMeta({ ...meta, colorMode: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="grayscale">Hitam Putih / Grayscale (Default Civil Eng.)</option>
                    <option value="color">Berwarna (Presentasi Arsitektur)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Kode Revisi</label>
                  <input
                    type="text"
                    value={meta.revision}
                    onChange={(e) => setMeta({ ...meta, revision: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Pengaturan Kavling & Halaman (ARS-01) */}
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <h3 className="text-xs font-bold uppercase text-emerald-400">
                Parameter Denah Halaman (ARS-01)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Lebar Lahan (m)</label>
                  <input
                    type="number"
                    min="6"
                    step="0.5"
                    value={meta.landWidth}
                    onChange={(e) => setMeta({ ...meta, landWidth: Math.max(6, parseFloat(e.target.value) || 12) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Panjang Lahan (m)</label>
                  <input
                    type="number"
                    min="8"
                    step="0.5"
                    value={meta.landDepth}
                    onChange={(e) => setMeta({ ...meta, landDepth: Math.max(8, parseFloat(e.target.value) || 15) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">GSB Depan (m)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={meta.frontSetback}
                    onChange={(e) => setMeta({ ...meta, frontSetback: Math.max(1, parseFloat(e.target.value) || 3) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Lebar Jalan (m)</label>
                  <input
                    type="number"
                    min="2"
                    step="0.5"
                    value={meta.roadWidth}
                    onChange={(e) => setMeta({ ...meta, roadWidth: Math.max(2, parseFloat(e.target.value) || 4) })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
