import * as XLSX from 'xlsx';
import { generateRABSummary } from './rabCalculator.js';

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

/**
 * Two-Way Live Excel Sync:
 * Membaca ulang file Excel (.xlsx) hasil edit kontraktor/klien (Sheet "Analisa Harga Satuan"
 * dan/atau "Rincian BoQ") untuk memperbarui harga satuan & warna material langsung ke store 3D-PR4Y.
 */
export function importRabFromExcelXlsx(binaryOrArrayBuffer, existingMaterials = {}) {
  const wb = XLSX.read(binaryOrArrayBuffer, { type: 'array' });
  const updatedMaterials = {};
  for (const [k, v] of Object.entries(existingMaterials || {})) {
    updatedMaterials[k] = { ...v };
  }

  let materialChangesCount = 0;
  const changedKeys = [];
  const elementPriceOverrides = {};

  // 1. Parse Sheet "Analisa Harga Satuan" (atau sheet ke-3)
  const ahspSheetName =
    wb.SheetNames.find((n) => /analisa|harga\s*satuan|ahsp/i.test(n)) ||
    wb.SheetNames[2] ||
    null;

  if (ahspSheetName && wb.Sheets[ahspSheetName]) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[ahspSheetName], { header: 1, defval: '' });
    let headerIdx = -1;
    let colKey = 1;
    let colName = 2;
    let colUnit = 4;
    let colPrice = 5;
    let colTier = 6;
    let colColor = 7;

    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const row = rows[i].map((c) => String(c || '').toLowerCase());
      const kIdx = row.findIndex((c) => c.includes('kode material') || c === 'kode');
      const pIdx = row.findIndex((c) => c.includes('harga satuan'));
      if (kIdx >= 0 && pIdx >= 0) {
        headerIdx = i;
        colKey = kIdx;
        colPrice = pIdx;
        const nIdx = row.findIndex((c) => c.includes('nama material'));
        const uIdx = row.findIndex((c) => c.includes('satuan') && !c.includes('harga'));
        const tIdx = row.findIndex((c) => c.includes('tier'));
        const cIdx = row.findIndex((c) => c.includes('warna') || c.includes('hex'));
        if (nIdx >= 0) colName = nIdx;
        if (uIdx >= 0) colUnit = uIdx;
        if (tIdx >= 0) colTier = tIdx;
        if (cIdx >= 0) colColor = cIdx;
        break;
      }
    }

    if (headerIdx >= 0) {
      for (let i = headerIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        const key = String(row[colKey] || '').trim();
        if (!key) continue;
        const rawPrice = Number(String(row[colPrice] || '').replace(/[^0-9.-]/g, ''));
        if (!Number.isFinite(rawPrice) || rawPrice < 0) continue;

        const unitStr = String(row[colUnit] || '').trim().toLowerCase();
        const nameStr = String(row[colName] || '').trim();
        const tierStr = String(row[colTier] || '').trim();
        const hexStr = String(row[colColor] || '').trim();

        const prev = updatedMaterials[key] || { name: nameStr || key, category: 'general' };
        const nextMat = { ...prev };
        if (nameStr) nextMat.name = nameStr;
        if (tierStr) nextMat.tier = tierStr;
        if (/^#[0-9a-fA-F]{6}$/.test(hexStr)) nextMat.color = hexStr;

        const prevPrice = Number(prev.pricePerM3 ?? prev.pricePerM2 ?? prev.pricePerUnit ?? prev.price ?? 0);
        if (unitStr === 'm3' || prev.pricePerM3 != null) {
          nextMat.pricePerM3 = Math.round(rawPrice);
        } else if (unitStr === 'm2' || prev.pricePerM2 != null) {
          nextMat.pricePerM2 = Math.round(rawPrice);
        } else {
          nextMat.pricePerUnit = Math.round(rawPrice);
        }
        nextMat.unitPrice = Math.round(rawPrice);

        if (Math.round(prevPrice) !== Math.round(rawPrice) || !existingMaterials?.[key]) {
          materialChangesCount += 1;
          changedKeys.push(key);
        }
        updatedMaterials[key] = nextMat;
      }
    }
  }

  // 2. Parse Sheet "Rincian BoQ" untuk override harga per elemen jika diubah kontraktor
  const boqSheetName = wb.SheetNames.find((n) => /rincian|boq/i.test(n)) || wb.SheetNames[1] || null;
  if (boqSheetName && wb.Sheets[boqSheetName]) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[boqSheetName], { header: 1, defval: '' });
    let headerIdx = -1;
    let colId = 1;
    let colPrice = 8;
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const row = rows[i].map((c) => String(c || '').toLowerCase());
      const idIdx = row.findIndex((c) => c.includes('kode/id') || c === 'id');
      const pIdx = row.findIndex((c) => c.includes('harga satuan'));
      if (idIdx >= 0 && pIdx >= 0) {
        headerIdx = i;
        colId = idIdx;
        colPrice = pIdx;
        break;
      }
    }
    if (headerIdx >= 0) {
      for (let i = headerIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        const elId = String(row[colId] || '').trim();
        if (!elId || elId === '-') continue;
        const rawPrice = Number(String(row[colPrice] || '').replace(/[^0-9.-]/g, ''));
        if (Number.isFinite(rawPrice) && rawPrice > 0) {
          elementPriceOverrides[elId] = Math.round(rawPrice);
        }
      }
    }
  }

  return {
    updatedMaterials,
    materialChangesCount,
    changedKeys,
    elementPriceOverrides,
    sheetNames: wb.SheetNames,
  };
}
