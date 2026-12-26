import * as XLSX from 'xlsx';
import { generateRABSummary } from './rabCalculator';

const CATEGORY_LABELS = {
  foundation: 'Pekerjaan Pondasi & Tanah',
  column: 'Pekerjaan Struktur Kolom',
  beam: 'Pekerjaan Balok & Sloof',
  floor: 'Pekerjaan Pelat Lantai & Keramik',
  wall: 'Pekerjaan Pasangan Dinding',
  door: 'Pekerjaan Pintu & Kusen',
  window: 'Pekerjaan Jendela & Kaca',
  ceiling: 'Pekerjaan Plafon',
  roof: 'Pekerjaan Rangka & Penutup Atap',
  sengRoof: 'Pekerjaan Atap Seng / Spandek',
  stair: 'Pekerjaan Tangga Beton',
  pool: 'Pekerjaan Kolam Renang',
  moulding: 'Pekerjaan Lis Bangunan',
  electricity: 'Pekerjaan Instalasi Listrik',
  pvcPipe: 'Pekerjaan Pipa Peralon PVC',
  pipe: 'Pekerjaan Plumbing Pipa',
  duct: 'Pekerjaan Ducting HVAC',
  family: 'Pekerjaan Interior, Sanitair & Eksterior',
  room: 'Pekerjaan Finishing Ruang',
  glbmodel: 'Aset 3D Kustom',
};

function inferTier(price) {
  const p = Number(price) || 0;
  if (p <= 300000) return 'Ekonomis';
  if (p <= 1500000) return 'Standar';
  return 'Premium';
}

/**
 * Ekspor RAB Komersial 3 Sheet ke Excel (.xlsx) dengan rumus Excel aktif (SUM & perkalian sel):
 *  - Sheet 1: Rekapitulasi RAB (Kop Perusahaan, kategori, Margin Jasa %, PPN %, Grand Total formula)
 *  - Sheet 2: Rincian BoQ (Detail seluruh elemen, dimensi, volume netto, harga satuan, total formula)
 *  - Sheet 3: Analisa Harga Satuan (Daftar material aktif dari store beserta tier Ekonomis/Standar/Premium)
 */
export function exportRabToExcelXlsx({
  elements = [],
  levels = [],
  materials = {},
  families = [],
  budgetConfig = {},
  companyName = '3D-PR4Y Commercial BIM Studio',
  contractorMarginPct = 10,
  ppnPct = 11,
}) {
  const { rows } = generateRABSummary(elements, levels, materials, families);
  const projectName = budgetConfig?.projectName || 'Proyek 3D-PR4Y';
  const todayStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

  // Kelompokkan per kategori pekerjaan untuk Sheet 1
  const catMap = new Map();
  for (const r of rows) {
    const label = CATEGORY_LABELS[r.type] || ('Pekerjaan ' + String(r.type || 'Lainnya').toUpperCase());
    if (!catMap.has(label)) {
      catMap.set(label, { label, count: 0, subtotal: 0 });
    }
    const entry = catMap.get(label);
    entry.count += 1;
    entry.subtotal += Math.round(Number(r.totalCost) || 0);
  }
  const catList = Array.from(catMap.values());

  // --- SHEET 1: REKAPITULASI RAB ---
  const ws1Data = [
    [String(companyName).toUpperCase()],
    ['REKAPITULASI RENCANA ANGGARAN BIAYA (RAB) — 3D-PR4Y BIM ENGINE'],
    ['Nama Proyek:', projectName, '', 'Tanggal:', todayStr],
    [],
    ['No', 'Kategori Pekerjaan', 'Jumlah Item', 'Keterangan', 'Subtotal Biaya (IDR)'],
  ];

  catList.forEach((c, idx) => {
    ws1Data.push([idx + 1, c.label, c.count, 'Sinkron Model 3D', c.subtotal]);
  });

  const firstCatRow = 6;
  const lastCatRow = Math.max(firstCatRow, firstCatRow + catList.length - 1);
  const subtotalRowIdx = lastCatRow + 2; // 1-based Excel row
  const marginRowIdx = subtotalRowIdx + 1;
  const ppnRowIdx = subtotalRowIdx + 2;
  const grandRowIdx = subtotalRowIdx + 3;

  ws1Data.push([]);
  ws1Data.push(['', 'SUBTOTAL PEKERJAAN LANGSUNG', '', '', { f: 'SUM(E' + firstCatRow + ':E' + lastCatRow + ')' }]);
  ws1Data.push(['', 'Jasa Kontraktor & Overhead', contractorMarginPct / 100, contractorMarginPct + '%', { f: 'E' + subtotalRowIdx + '*C' + marginRowIdx }]);
  ws1Data.push(['', 'PPN (Pajak Pertambahan Nilai)', ppnPct / 100, ppnPct + '%', { f: '(E' + subtotalRowIdx + '+E' + marginRowIdx + ')*C' + ppnRowIdx }]);
  ws1Data.push(['', 'GRAND TOTAL NILAI KONTRAK (IDR)', '', '', { f: 'E' + subtotalRowIdx + '+E' + marginRowIdx + '+E' + ppnRowIdx }]);

  const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);
  ws1['!cols'] = [{ wch: 6 }, { wch: 42 }, { wch: 14 }, { wch: 20 }, { wch: 24 }];
  ws1['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
  ];

  // --- SHEET 2: RINCIAN BoQ ---
  const ws2Data = [
    [String(companyName).toUpperCase() + ' — RINCIAN BILL OF QUANTITIES (BoQ)'],
    ['Proyek: ' + projectName + ' | Tanggal: ' + todayStr],
    [],
    ['No', 'Kode/ID', 'Nama Elemen', 'Kategori', 'Lantai', 'Dimensi (m)', 'Volume Netto', 'Satuan', 'Harga Satuan (IDR)', 'Total Harga (IDR)'],
  ];

  rows.forEach((r, idx) => {
    const excelRow = 5 + idx;
    const elObj = elements.find((e) => e.id === r.id);
    const dims = elObj?.dimensions ? elObj.dimensions.map((d) => Number(d).toFixed(2)).join(' x ') : '-';
    ws2Data.push([
      idx + 1,
      r.id || '-',
      r.name || 'Elemen',
      CATEGORY_LABELS[r.type] || r.type,
      r.levelId || 'L1',
      dims,
      Number((Number(r.quantity) || 0).toFixed(3)),
      r.unit || 'unit',
      Math.round(Number(r.unitPrice) || 0),
      { f: 'G' + excelRow + '*I' + excelRow },
    ]);
  });

  const boqLastRow = Math.max(5, 4 + rows.length);
  ws2Data.push([]);
  ws2Data.push(['', '', 'TOTAL RINCIAN BoQ', '', '', '', '', '', '', { f: 'SUM(J5:J' + boqLastRow + ')' }]);

  const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
  ws2['!cols'] = [
    { wch: 5 }, { wch: 16 }, { wch: 30 }, { wch: 28 }, { wch: 8 },
    { wch: 18 }, { wch: 14 }, { wch: 9 }, { wch: 18 }, { wch: 22 },
  ];

  // --- SHEET 3: ANALISA HARGA SATUAN ---
  const ws3Data = [
    [String(companyName).toUpperCase() + ' — ANALISA HARGA SATUAN MATERIAL AKTIF'],
    [],
    ['No', 'Kode Material', 'Nama Material', 'Kategori', 'Satuan', 'Harga Satuan (IDR)', 'Tier Kualitas', 'Warna HEX'],
  ];

  Object.entries(materials || {}).forEach(([key, mat], idx) => {
    const price = Number(mat.pricePerM3 ?? mat.pricePerM2 ?? mat.pricePerUnit ?? mat.price ?? 0);
    const unit = mat.pricePerM3 != null ? 'm3' : mat.pricePerM2 != null ? 'm2' : 'unit';
    ws3Data.push([
      idx + 1,
      key,
      mat.name || key,
      mat.category || 'general',
      unit,
      Math.round(price),
      mat.tier || inferTier(price),
      mat.color || '#94a3b8',
    ]);
  });

  const ws3 = XLSX.utils.aoa_to_sheet(ws3Data);
  ws3['!cols'] = [
    { wch: 5 }, { wch: 22 }, { wch: 34 }, { wch: 14 }, { wch: 9 }, { wch: 20 }, { wch: 14 }, { wch: 12 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, 'Rekapitulasi RAB');
  XLSX.utils.book_append_sheet(wb, ws2, 'Rincian BoQ');
  XLSX.utils.book_append_sheet(wb, ws3, 'Analisa Harga Satuan');

  const safeSlug = String(projectName).toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || '3d-pr4y';
  const fileName = safeSlug + '-RAB-Komersial.xlsx';
  XLSX.writeFile(wb, fileName);
  return fileName;
}
