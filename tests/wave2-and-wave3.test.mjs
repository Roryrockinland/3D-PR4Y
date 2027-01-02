import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLightSteelRoofBom, computeFinalRabWithMarkup } from '../src/engine/lightSteelRoofCalculator.js';
import { computeFloorPlinthMetrics, resolveEffectiveElevationM } from '../src/engine/floorPlinthEngine.js';
import { computeWallCeramicRab } from '../src/engine/wallCeramicEngine.js';
import { applyWallCornerFillet } from '../src/engine/wallFilletEngine.js';
import { buildSteelWarehouseSpec } from '../src/engine/steelWarehouseEngine.js';

test('calculateLightSteelRoofBom builds 6-item RAB for hip roof and skips flat/dome', () => {
  const hip = calculateLightSteelRoofBom({
    type: 'roof',
    roofStyle: 'hip',
    dimensions: [9, 2.0, 7],
    pitchDeg: 26,
    trussSpacingCm: 120,
    roofTrussProfile: 'C75.75',
    roofRengProfile: 'R32.45',
  });
  assert.equal(hip.applicable, true);
  assert.equal(hip.items.length, 6);
  assert.ok(hip.canalBars6m > 10 && hip.rengBars6m > 10);
  assert.ok(hip.screws > 100 && hip.dynabolts >= 8 && hip.brackets >= 8);
  assert.ok(hip.totalIdr > 1_000_000);

  const flat = calculateLightSteelRoofBom({ type: 'roof', roofStyle: 'flat', dimensions: [8, 0.3, 6] });
  assert.equal(flat.applicable, false);
  assert.equal(flat.items.length, 0);
});

test('computeFinalRabWithMarkup applies overhead and PPN 11% accurately', () => {
  const res = computeFinalRabWithMarkup({ subtotalIdr: 100_000_000, overheadPct: 10, ppnEnabled: true, ppnPct: 11 });
  assert.equal(res.overheadIdr, 10_000_000);
  assert.equal(res.beforeTaxIdr, 110_000_000);
  assert.equal(res.ppnIdr, 12_100_000);
  assert.equal(res.grandTotalIdr, 122_100_000);
});

test('floorPlinthEngine keeps interior relative zoneOffset when basePeil rises', () => {
  assert.equal(resolveEffectiveElevationM(50, -5), 0.45);
  assert.equal(resolveEffectiveElevationM(80, -5), 0.75); // KM offset stays -5 cm!
  const m = computeFloorPlinthMetrics(
    { dimensions: [6, 0.16, 4], plinthEnabled: true, plinthFinish: 'batu_alam', zoneOffsetCm: 0 },
    50
  );
  assert.equal(m.plinthEnabled, true);
  assert.ok(m.stepCount >= 2);
  assert.ok(m.uruganVolM3 > 0 && m.rabatVolM3 > 0 && m.edgeFinishAreaM2 > 0);
  assert.equal(m.rabItems.length, 3);
});

test('computeWallCeramicRab deducts door/window overlap and computes trim & boxes', () => {
  const res = computeWallCeramicRab(
    {
      dimensions: [4, 3.2, 0.15],
      wallCeramic: { enabled: true, side: 'front', startYM: 0, heightM: 1.2, tileId: 'mosaic_grid_white', showTopTrim: true },
    },
    [{ type: 'door', sillHeight: 0, dimensions: [1.0, 2.1, 0.2] }]
  );
  assert.equal(res.enabled, true);
  assert.equal(res.netAreaM2, 3.6); // (4 * 1.2) - (1.0 * 1.2)
  assert.equal(res.trimMeters, 4);
  assert.ok(res.boxes >= 4);
});

test('applyWallCornerFillet trims intersecting 90-degree walls and emits curved arc segment', () => {
  const wallA = { id: 'wa', type: 'wall', levelId: 'L1', position: [2, 1.6, 0], dimensions: [4, 3.2, 0.15], rotation: [0, 0, 0] };
  const wallB = { id: 'wb', type: 'wall', levelId: 'L1', position: [0, 1.6, 2], dimensions: [4, 3.2, 0.15], rotation: [0, Math.PI / 2, 0] };
  const out = applyWallCornerFillet(wallA, wallB, 0.45, 'gypsum_hollow');
  assert.equal(out.ok, true);
  assert.ok(Math.abs(out.patches.wa.dimensions[0] - 3.55) < 0.01);
  assert.ok(Math.abs(out.patches.wb.dimensions[0] - 3.55) < 0.01);
  assert.equal(out.curvedSegment.wallStyle, 'curved');
  assert.ok(out.curvedSegment.curveBulge > 0.15);
});

test('buildSteelWarehouseSpec computes parametric WF portal count, tonnage, and paint m2', () => {
  const spec = buildSteelWarehouseSpec({ spanM: 14, portalCount: 4, portalSpacingM: 4.6, columnHeightM: 7, roofPitchDeg: 14 });
  assert.equal(spec.summary.columnCount, 8);
  assert.equal(spec.summary.rafterCount, 8);
  assert.ok(spec.summary.totalSteelTon > 3 && spec.summary.totalPaintM2 > 100);
  assert.equal(spec.elements.length, 12); // 8 cols + 4 rafters
});
