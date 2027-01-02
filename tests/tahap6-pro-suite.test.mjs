import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GLOBAL_ARCHITECTURAL_STYLES,
  STYLE_REGIONS,
  getGlobalArchitecturalStyle,
} from '../src/engine/architecturalStyleCatalog.js';
import { auditWetWallPlumbing } from '../src/engine/contractorSafetyAudit.js';
import {
  lockStructuralElements,
  unlockAllRenovationLocks,
  evaluateRenovationImpact,
} from '../src/engine/renovationGuardEngine.js';
import {
  captureProjectSnapshot,
  computeRevisionDiff,
  DIFF_COLORS,
} from '../src/engine/revisionDiffEngine.js';
import { analyzeTrafficAndVentilation } from '../src/engine/comfortVentilationEngine.js';

test('Global Architectural Catalog includes Amerika Latin & recommended building code', () => {
  assert.ok(STYLE_REGIONS.includes('Amerika Latin'));
  const br = getGlobalArchitecturalStyle('la_brazilian_modern');
  assert.equal(br.region, 'Amerika Latin');
  assert.equal(br.recommendedCodeId, 'ID_SNI');
  const us = getGlobalArchitecturalStyle('us_craftsman');
  assert.equal(us.recommendedCodeId, 'US_IRC');
  assert.ok(GLOBAL_ARCHITECTURAL_STYLES.length >= 14);
});

test('Wet-Wall Plumbing detects drain slope < 1% and pipe-beam shaft clashes', () => {
  const els = [
    { id: 'rm1', type: 'room', name: 'Kamar Mandi', levelId: 'L1', position: [0, 0, 0], dimensions: [2, 3, 2] },
    { id: 'bm1', type: 'beam', name: 'Balok Induk L1', levelId: 'L1', position: [2, 2.8, 0], dimensions: [4, 0.4, 0.25] },
    {
      id: 'pipe1',
      type: 'pvcPipe',
      name: 'Pipa Air Kotor 4 inch',
      levelId: 'L1',
      position: [2, 2.8, 0],
      dimensions: [4, 0.1, 0.1],
      slopePct: 0.3,
    },
  ];
  const res = auditWetWallPlumbing(els, [{ id: 'L1', elevation: 0 }]);
  assert.equal(res.isOptimized, false);
  assert.equal(res.slopeIssues.length, 1);
  assert.equal(res.shaftBeamClashes.length, 1);
});

test('Constraint-First Renovation locks structure and Demolition Cost Guard calculates rubble + cost', () => {
  const before = [
    { id: 'col1', type: 'column', name: 'Kolom Utama', position: [0, 1.5, 0], dimensions: [0.3, 3, 0.3] },
    { id: 'wall1', type: 'wall', name: 'Dinding Partisi', position: [2, 1.5, 0], dimensions: [4, 3, 0.15] },
  ];
  const locked = lockStructuralElements(before);
  assert.equal(locked.lockedCount, 2);
  assert.equal(locked.elements[0].locked, true);
  assert.equal(locked.elements[0].structuralProtected, true);

  const unlocked = unlockAllRenovationLocks(locked.elements);
  assert.equal(unlocked.unlockedCount, 2);
  assert.equal(unlocked.elements[0].locked, false);

  // Simulasi penghapusan kolom + dinding
  const impact = evaluateRenovationImpact(before, []);
  assert.equal(impact.hasStructuralRisk, true);
  assert.equal(impact.structuralViolations.length, 1);
  assert.ok(impact.totalRenovationDemolitionIdr > 0);
  assert.ok(impact.totalRubbleM3 > 0);
});

test('Visual Revision Diff & RAB Delta computes Added/Modified/Removed & overlay colors', () => {
  const beforeEls = [
    { id: 'w1', type: 'wall', name: 'Dinding Utara', position: [0, 1.5, -3], dimensions: [6, 3, 0.15], color: '#ffffff' },
    { id: 'w2', type: 'wall', name: 'Dinding Lama', position: [0, 1.5, 3], dimensions: [6, 3, 0.15], color: '#ffffff' },
  ];
  const snap = captureProjectSnapshot(beforeEls, [{ id: 'L1', elevation: 0 }], {}, 'Before');

  const afterEls = [
    { id: 'w1', type: 'wall', name: 'Dinding Utara', position: [0, 1.5, -3], dimensions: [7, 3, 0.15], color: '#e2e8f0' },
    { id: 'd1', type: 'door', name: 'Pintu Baru', position: [1, 1.05, -3], dimensions: [0.9, 2.1, 0.1] },
  ];
  const diff = computeRevisionDiff(snap, afterEls, {});
  assert.equal(diff.added.length, 1);
  assert.equal(diff.modified.length, 1);
  assert.equal(diff.removed.length, 1);
  assert.equal(diff.overlayColorMap['d1'], DIFF_COLORS.added);
  assert.equal(diff.overlayColorMap['w1'], DIFF_COLORS.modified);
  assert.ok(diff.demolitionCostIdr > 0);
});

test('Traffic Flow & Tropical Ventilation Heatmap computes Cross-Ventilation & Comfort Score 0-100', () => {
  const els = [
    { id: 'wN', type: 'wall', position: [0, 1.5, -4], dimensions: [8, 3, 0.15] },
    { id: 'wS', type: 'wall', position: [0, 1.5, 4], dimensions: [8, 3, 0.15] },
    { id: 'winN', type: 'window', position: [0, 1.5, -4], dimensions: [2.4, 1.5, 0.1] },
    { id: 'winS', type: 'window', position: [0, 1.5, 4], dimensions: [2.4, 1.5, 0.1] },
    { id: 'door1', type: 'door', position: [-3, 1.05, 4], dimensions: [0.9, 2.1, 0.1], levelId: 'L1' },
    { id: 'rm1', type: 'room', name: 'Ruang Keluarga', position: [0, 0, 0], dimensions: [6, 3, 6], levelId: 'L1' },
  ];
  const report = analyzeTrafficAndVentilation(els, [{ id: 'L1', elevation: 0 }]);
  assert.equal(report.hasCrossVentilation, true);
  assert.ok(report.comfortScore >= 70 && report.comfortScore <= 100);
  assert.equal(report.grid.cells.length, 48);
  assert.ok(['A', 'B', 'C', 'D'].includes(report.thermalGrade));
});
