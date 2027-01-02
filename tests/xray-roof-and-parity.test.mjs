import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildRccAnatomyDescriptors } from '../src/engine/rccStructurePreview.js';

test('buildRccAnatomyDescriptors suppresses roof trusses when includeRoofTrusses=false (X-Ray anti-double guard)', () => {
  const res = buildRccAnatomyDescriptors(
    [
      { id: 'c1', type: 'column', position: [0, 1.6, 0], dimensions: [0.3, 3.2, 0.3] },
      { id: 'r1', type: 'roof', roofStyle: 'hip', position: [0, 4.0, 0], dimensions: [10, 2.2, 6] },
    ],
    { includeRoofTrusses: false }
  );
  assert.ok(res.rebarBars.length > 0, 'Column rebar must still build');
  assert.equal(res.roofTrusses.length, 0, 'Roof trusses must NOT duplicate SengRoof3DMesh / StructuralAnatomyMesh');
});

test('hip roof truss ridge stays strictly inside hip roof envelope (no gable overhang)', () => {
  const res = buildRccAnatomyDescriptors([
    { id: 'r-hip', type: 'roof', roofStyle: 'hip', ridgeAxis: 'x', position: [0, 4.0, 0], dimensions: [10, 2.2, 6] },
  ]);
  assert.ok(res.roofTrusses.length >= 6, 'Hip truss must produce ridge + main + hip end rafters');
  // Ridge beam is the highest bar at y = 4 + 2.2 * 0.42 = 4.924
  const ridge = res.roofTrusses.find((b) => Math.abs(b.position[1] - 4.924) < 0.02);
  assert.ok(ridge, 'Ridge beam should exist');
  // Half length = 4.7, half span = 2.82 => hip ridgeHalf = 1.88 => ridge full len = 3.76 (< 5.0, much shorter than full 9.4 gable!)
  assert.ok(ridge.scale[0] < 5.0, `Hip ridge (${ridge.scale[0]}) must taper shorter than gable length`);
});

test('flat, dome, and L/U/T roofs skip generic rectangular truss overlay', () => {
  for (const style of ['flat', 'dome', 'l_hip', 'l_gable', 'u_hip', 't_hip']) {
    const res = buildRccAnatomyDescriptors([
      { id: `r-${style}`, type: 'roof', roofStyle: style, position: [0, 4, 0], dimensions: [10, 2, 8] },
    ]);
    assert.equal(res.roofTrusses.length, 0, `${style} must not receive generic rectangular gable trusses`);
  }
});

test('Enterprise synced core structuralAnatomy.js matches Core engine logic', () => {
  const corePath = new URL('../src/engine/structuralAnatomy.js', import.meta.url);
  const entPath = 'E:/project/3D-PR4Y-Enterprise-WebGPU/src/engine/core/structuralAnatomy.js';
  assert.ok(fs.existsSync(entPath), 'Enterprise core structuralAnatomy.js must exist');
  const core = fs.readFileSync(corePath, 'utf8').replace(/\.\/roofGeometry'/g, "./roofGeometry.js'").replace(/\.\/curvedWallGeometry'/g, "./curvedWallGeometry.js'").replace(/\.\/stairwellEngine'/g, "./stairwellEngine.js'");
  const ent = fs.readFileSync(entPath, 'utf8');
  assert.equal(
    core.replace(/\r\n/g, '\n').trim(),
    ent.replace(/\r\n/g, '\n').trim(),
    'Enterprise structuralAnatomy.js must match Core structuralAnatomy.js 1:1 (only .js import extensions differ)'
  );
});
