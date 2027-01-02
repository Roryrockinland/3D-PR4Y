/**
 * Visual Revision Diff & RAB Delta Viewer Engine
 * -------------------------------------------------------------------------------
 * Membandingkan snapshot proyek Before vs After secara akurat:
 * - Elemen Ditambah (Hijau #22c55e)
 * - Elemen Diubah (Kuning #eab308)
 * - Elemen Dihapus (Merah #ef4444)
 * - Delta Biaya RAB (IDR & %), Estimasi Selisih Hari Kerja, & Biaya Bongkar
 */

import { estimateQuickRabTotal } from './contractorSafetyAudit.js';
import { evaluateRenovationImpact } from './renovationGuardEngine.js';

export const DIFF_COLORS = {
  added: '#22c55e',
  modified: '#eab308',
  removed: '#ef4444',
};

export function captureProjectSnapshot(elements = [], levels = [], materials = {}, label = 'Baseline') {
  const cloned = (elements || []).map((el) => ({
    ...el,
    position: Array.isArray(el.position) ? [...el.position] : [0, 0, 0],
    dimensions: Array.isArray(el.dimensions) ? [...el.dimensions] : [1, 1, 1],
    rotation: Array.isArray(el.rotation) ? [...el.rotation] : [0, 0, 0],
  }));
  return {
    label,
    capturedAt: new Date().toISOString(),
    elementCount: cloned.length,
    estimatedCostIdr: estimateQuickRabTotal(cloned, materials),
    elements: cloned,
    levels: (levels || []).map((l) => ({ ...l })),
  };
}

function elementFingerprint(el) {
  const p = (el.position || []).map((v) => Math.round((Number(v) || 0) * 100)).join(',');
  const d = (el.dimensions || []).map((v) => Math.round((Number(v) || 0) * 100)).join(',');
  const r = (el.rotation || []).map((v) => Math.round((Number(v) || 0) * 100)).join(',');
  return `${el.type}|${el.material || ''}|${el.color || ''}|${el.levelId || ''}|${p}|${d}|${r}`;
}

export function computeRevisionDiff(beforeSnapshot, afterElements = [], materials = {}) {
  const beforeEls = beforeSnapshot?.elements || [];
  const beforeMap = new Map(beforeEls.map((e) => [e.id, e]));
  const afterMap = new Map((afterElements || []).map((e) => [e.id, e]));

  const added = [];
  const modified = [];
  const removed = [];
  let unchangedCount = 0;
  const overlayColorMap = {};

  for (const el of afterElements || []) {
    if (!el?.id) continue;
    const prev = beforeMap.get(el.id);
    if (!prev) {
      added.push({
        id: el.id,
        name: el.name || el.type,
        type: el.type,
        levelId: el.levelId || 'L1',
        costIdr: estimateQuickRabTotal([el], materials),
      });
      overlayColorMap[el.id] = DIFF_COLORS.added;
    } else if (elementFingerprint(prev) !== elementFingerprint(el)) {
      const prevCost = estimateQuickRabTotal([prev], materials);
      const nextCost = estimateQuickRabTotal([el], materials);
      modified.push({
        id: el.id,
        name: el.name || el.type,
        type: el.type,
        levelId: el.levelId || 'L1',
        costDeltaIdr: nextCost - prevCost,
      });
      overlayColorMap[el.id] = DIFF_COLORS.modified;
    } else {
      unchangedCount += 1;
    }
  }

  for (const prev of beforeEls) {
    if (!prev?.id) continue;
    if (!afterMap.has(prev.id)) {
      removed.push({
        id: prev.id,
        name: prev.name || prev.type,
        type: prev.type,
        levelId: prev.levelId || 'L1',
        costIdr: estimateQuickRabTotal([prev], materials),
      });
    }
  }

  const beforeCostIdr = beforeSnapshot?.estimatedCostIdr ?? estimateQuickRabTotal(beforeEls, materials);
  const afterCostIdr = estimateQuickRabTotal(afterElements, materials);
  const costDeltaIdr = afterCostIdr - beforeCostIdr;
  const costDeltaPct = beforeCostIdr > 0 ? Math.round((costDeltaIdr / beforeCostIdr) * 1000) / 10 : 0;

  const renovationImpact = evaluateRenovationImpact(beforeEls, afterElements);
  const netDeltaWithDemolitionIdr = costDeltaIdr + renovationImpact.totalRenovationDemolitionIdr;

  // Estimasi selisih hari kerja konstruksi: ~1 hari per 12 juta perubahan pekerjaan + hari bongkar
  const buildDaysDelta = Math.round(costDeltaIdr / 12000000);
  const estimatedWorkDaysDelta = buildDaysDelta + renovationImpact.estimatedDemoDays;

  return {
    added,
    modified,
    removed,
    unchangedCount,
    beforeCostIdr,
    afterCostIdr,
    costDeltaIdr,
    costDeltaPct,
    demolitionCostIdr: renovationImpact.totalRenovationDemolitionIdr,
    netDeltaWithDemolitionIdr,
    estimatedWorkDaysDelta,
    structuralViolations: renovationImpact.structuralViolations,
    overlayColorMap,
  };
}
