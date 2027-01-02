import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';

import {
  GLOBAL_ARCHITECTURAL_STYLES,
  STYLE_REGIONS,
  applyGlobalArchitecturalStyle,
} from '../src/engine/architecturalStyleCatalog.js';
import { importRabFromExcelXlsx } from '../src/utils/excelRabImporter.js';
import { auditWetWallPlumbing, runContractorSafetyAudit } from '../src/engine/contractorSafetyAudit.js';

test('Global Multi-Country Architectural Style Catalog covers Indonesia, Amerika, Eropa, Asia & Cross-Climate Morphing', () => {
  assert.ok(GLOBAL_ARCHITECTURAL_STYLES.length >= 10);
  for (const expectedRegion of ['Indonesia', 'Amerika', 'Eropa', 'Asia']) {
    assert.ok(STYLE_REGIONS.includes(expectedRegion), `Region ${expectedRegion} harus ada`);
  }

  const sampleElements = [
    { id: 'w1', type: 'wall', color: '#000000' },
    { id: 'r1', type: 'roof', color: '#111111' },
    { id: 'd1', type: 'door', color: '#222222' },
  ];

  // Terapkan gaya Eropa (Scandinavian) dengan adaptasi Iklim Tropis
  const morphed = applyGlobalArchitecturalStyle(sampleElements, 'eu_scandinavian', { adaptToTropical: true });
  assert.equal(morphed.style.region, 'Eropa');
  assert.ok(morphed.climateAdaptation.effectiveOverhangM >= 1.15);
  assert.ok(morphed.climateAdaptation.effectivePitchDeg >= 28);
  assert.equal(morphed.elements[0].architecturalStyleId, 'eu_scandinavian');
  assert.equal(morphed.elements[1].overhangM, morphed.climateAdaptation.effectiveOverhangM);
});

test('Two-Way Live Excel Sync parses edited AHSP prices back into materials store', () => {
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([['REKAP']]);
  const ws2 = XLSX.utils.aoa_to_sheet([
    ['No', 'Kode/ID', 'Nama Elemen', 'Kategori', 'Lantai', 'Dimensi', 'Volume', 'Satuan', 'Harga Satuan (IDR)', 'Total'],
    [1, 'wall-1', 'Dinding Utama', 'Dinding', 'L1', '4x3x0.15', 12, 'm2', 415000, 4980000],
  ]);
  const ws3 = XLSX.utils.aoa_to_sheet([
    ['ANALISA HARGA SATUAN'],
    [],
    ['No', 'Kode Material', 'Nama Material', 'Kategori', 'Satuan', 'Harga Satuan (IDR)', 'Tier Kualitas', 'Warna HEX'],
    [1, 'brick_red', 'Bata Merah Baru', 'wall', 'm2', 425000, 'Standar', '#b45309'],
    [2, 'concrete', 'Beton K-300', 'structure', 'm3', 4850000, 'Premium', '#64748b'],
  ]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Rekapitulasi RAB');
  XLSX.utils.book_append_sheet(wb, ws2, 'Rincian BoQ');
  XLSX.utils.book_append_sheet(wb, ws3, 'Analisa Harga Satuan');

  const arrayBuf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const existingMaterials = {
    brick_red: { name: 'Bata Merah Lama', pricePerM2: 350000, color: '#999999' },
    concrete: { name: 'Beton K-250', pricePerM3: 4200000, color: '#888888' },
  };

  const synced = importRabFromExcelXlsx(arrayBuf, existingMaterials);
  assert.equal(synced.materialChangesCount, 2);
  assert.equal(synced.updatedMaterials.brick_red.pricePerM2, 425000);
  assert.equal(synced.updatedMaterials.brick_red.color, '#b45309');
  assert.equal(synced.updatedMaterials.concrete.pricePerM3, 4850000);
  assert.equal(synced.elementPriceOverrides['wall-1'], 415000);
});

test('Wet-Wall Plumbing Cost Optimizer detects scattered wet rooms and estimates savings', () => {
  const scatteredElements = [
    { id: 'rm1', type: 'room', name: 'Kamar Mandi Utama', levelId: 'L1', position: [-6, 0, -4], dimensions: [2, 3, 2] },
    { id: 'rm2', type: 'room', name: 'Dapur Bersih', levelId: 'L1', position: [5, 0, 4], dimensions: [3, 3, 3] },
  ];
  const audit = auditWetWallPlumbing(scatteredElements, [{ id: 'L1', elevation: 0 }]);
  assert.equal(audit.wetRoomCount, 2);
  assert.equal(audit.isOptimized, false);
  assert.ok(audit.maxDistanceM > 10);
  assert.ok(audit.estimatedSavingsIdr > 0);

  const safetyResult = runContractorSafetyAudit(scatteredElements, [{ id: 'L1', elevation: 0 }]);
  const wetCard = (safetyResult?.cards || []).find((c) => c.id === 'safety-wetwall-cost');
  assert.ok(wetCard, 'Kartu safety-wetwall-cost harus muncul di runContractorSafetyAudit');
  assert.equal(wetCard.severity, 'warn');
});
