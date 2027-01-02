import * as XLSX from 'xlsx';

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
