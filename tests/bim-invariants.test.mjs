import test from 'node:test';
import assert from 'node:assert/strict';
import {
  repairJsonString,
  applyAiPatchToProject,
  enforceArchitecturalLayoutRules,
} from '../src/engine/aiLayoutValidator.js';
import { buildParametricRoofGeometry } from '../src/engine/roofGeometry.js';
import {
  validateAndSnapAiProject,
  buildOfflineAiSampleProject,
} from '../src/utils/aiArchitectRouter.js';

test('repairJsonString strips fences, trailing commas, and closes truncated JSON', () => {
  const broken = '```json\n{"projectName":"Demo","levels":[{"id":"L1","elevation":0},],"elements":[{"id":"w1","type":"wall"';
  const repaired = repairJsonString(broken);
  const parsed = JSON.parse(repaired);
  assert.equal(parsed.projectName, 'Demo');
  assert.equal(parsed.levels[0].id, 'L1');
  assert.equal(parsed.elements[0].type, 'wall');
});

test('applyAiPatchToProject adds, updates, and removes elements + cascades hosted openings', () => {
  const base = {
    projectName: 'Base',
    levels: [{ id: 'L1', name: 'L1', elevation: 0 }],
    elements: [
      { id: 'w1', type: 'wall', levelId: 'L1', name: 'Wall 1', position: [0, 1.6, 3], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0] },
      { id: 'w2', type: 'wall', levelId: 'L1', name: 'Wall 2', position: [0, 1.6, -3], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0] },
      { id: 'd1', type: 'door', levelId: 'L1', hostId: 'w2', name: 'Old Door', position: [0, 1.05, -3], dimensions: [1, 2.1, 0.24], rotation: [0, 0, 0] },
    ],
  };
  const patched = applyAiPatchToProject(base, {
    mode: 'patch',
    add: [{ id: 'wn1', type: 'window', levelId: 'L1', hostId: 'w1', name: 'New Win', position: [1, 1.5, 3], dimensions: [1.2, 1.2, 0.24], rotation: [0, 0, 0] }],
    update: [{ id: 'w1', name: 'Front Wall Renamed' }],
    remove: ['w2'],
  });
  assert.equal(patched.elements.length, 2);
  assert.equal(patched.elements.find((e) => e.id === 'w1').name, 'Front Wall Renamed');
  assert.equal(patched.elements.find((e) => e.id === 'd1'), undefined);
  assert.equal(patched.elements.find((e) => e.id === 'wn1').name, 'New Win');
});

test('enforceArchitecturalLayoutRules raises bathroom window sill and sets door swingDirection', () => {
  const els = [
    { id: 'w1', type: 'wall', levelId: 'L1', position: [0, 1.6, 3], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0] },
    { id: 'wn-km', type: 'window', name: 'Jendela Kamar Mandi', levelId: 'L1', hostId: 'w1', sillHeight: 0.7, position: [1, 1.2, 3], dimensions: [0.8, 0.6, 0.24], rotation: [0, 0, 0] },
    { id: 'dr-ext', type: 'door', name: 'Pintu Utama', levelId: 'L1', hostId: 'w1', sillHeight: 0, position: [-1, 1.05, 3], dimensions: [1, 2.1, 0.24], rotation: [0, 0, 0] },
    { id: 'dr-int', type: 'door', name: 'Pintu Kamar Tidur', levelId: 'L1', hostId: 'w1', sillHeight: 0, position: [0, 1.05, 3], dimensions: [0.9, 2.1, 0.24], rotation: [0, 0, 0] },
  ];
  const notes = enforceArchitecturalLayoutRules(els, [{ id: 'L1', elevation: 0 }]);
  assert.ok(els[1].sillHeight >= 1.35, 'Bathroom window sill should be >= 1.35m');
  assert.equal(els[2].swingDirection, 'outward');
  assert.equal(els[3].swingDirection, 'inward');
  assert.ok(notes.length >= 1);
});

test('L/U/T connected roofs have outward slope normals, downward soffit, and open courtyards', () => {
  for (const style of ['l_gable', 'l_hip', 'u_hip', 't_hip']) {
    const g = buildParametricRoofGeometry(12, 2.4, 10, { roofStyle: style, wingWidthRatio: 0.42, wingDepthRatio: 0.45 });
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    let slopesUp = 0;
    let slopesDown = 0;
    let soffitDown = 0;
    for (let i = 0; i < pos.count; i += 3) {
      const ny = norm.getY(i);
      if (ny > 0.1) slopesUp++;
      else if (ny < -0.9) soffitDown++;
      else if (Math.abs(ny) >= 0.05) slopesDown++;
    }
    assert.ok(slopesUp >= 8, `${style} should have upward slope triangles`);
    assert.equal(slopesDown, 0, `${style} should have zero inverted slope triangles`);
    assert.ok(soffitDown >= 4, `${style} should have downward-facing soffit triangles`);
    assert.ok(Number.isFinite(uv.getX(0)) && Number.isFinite(uv.getY(0)), `${style} UVs must be finite`);
    g.dispose();
  }
});

test('validateAndSnapAiProject deduplicates walls, separates openings, keeps windows glass, and guards L-roof', () => {
  const proj = validateAndSnapAiProject({
    levels: [
      { id: 'L1', name: 'L1', elevation: 0 },
      { id: 'L2', name: 'L2', elevation: 3.3 },
      { id: 'LR', name: 'Atap', elevation: 6.6 },
    ],
    elements: [
      { id: 'wf', type: 'wall', name: 'Front', levelId: 'L1', position: [0, 1.65, 3], dimensions: [6, 3.3, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'wf-dup', type: 'wall', name: 'Front Dup', levelId: 'L1', position: [0.5, 1.65, 3], dimensions: [4, 3.3, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'wb', type: 'wall', name: 'Back', levelId: 'L1', position: [0, 1.65, -3], dimensions: [6, 3.3, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'wl', type: 'wall', name: 'Left', levelId: 'L1', position: [-3, 1.65, 0], dimensions: [6, 3.3, 0.2], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster' },
      { id: 'wr', type: 'wall', name: 'Right', levelId: 'L1', position: [3, 1.65, 0], dimensions: [6, 3.3, 0.2], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster' },
      { id: 'd1', type: 'door', name: 'Pintu Utama', levelId: 'L1', hostId: 'wf-dup', position: [0, 1.05, 3], dimensions: [1, 2.1, 0.24], rotation: [0, 0, 0], material: 'aci_plaster', offsetAlongWall: 0, sillHeight: 0 },
      { id: 'wn1', type: 'window', name: 'Jendela Depan', levelId: 'L1', hostId: 'wf', position: [0.2, 1.55, 3], dimensions: [1.2, 1.3, 0.24], rotation: [0, 0, 0], material: 'aci_plaster', offsetAlongWall: 0.2, sillHeight: 0.9 },
      { id: 'rf', type: 'roof', name: 'Atap', levelId: 'LR', position: [2, 5, -2], dimensions: [3, 2, 3], rotation: [0, 0, 0], material: 'aci_plaster', roofStyle: 'hip' },
    ],
  });

  const walls = proj.elements.filter((e) => e.type === 'wall');
  assert.equal(walls.length, 4, 'Duplicate front wall must be merged');

  const d1 = proj.elements.find((e) => e.id === 'd1');
  const wn1 = proj.elements.find((e) => e.id === 'wn1');
  assert.equal(d1.material, 'wood');
  assert.equal(wn1.material, 'glass');
  assert.equal(d1.hostId, 'wf');
  const gap = Math.abs(wn1.offsetAlongWall - d1.offsetAlongWall) - (d1.dimensions[0] + wn1.dimensions[0]) / 2;
  assert.ok(gap >= 0.24, `Door/window gap must be >= 0.24m, got ${gap}`);

  const rf = proj.elements.find((e) => e.type === 'roof');
  assert.equal(rf.material, 'roofTile');
  assert.ok(rf.dimensions[0] >= 7.0 && rf.dimensions[2] >= 7.0, 'Roof must cover full house + overhang');
});

test('buildOfflineAiSampleProject produces seamless connected L-Hip roof for L-shape', () => {
  const proj = buildOfflineAiSampleProject('rumah letter L', 10, {
    landWidthM: 10,
    landLengthM: 12,
    buildingShape: 'l_shape',
    roofStyle: 'hip',
  });
  const roof = proj.elements.find((e) => e.type === 'roof');
  assert.equal(roof.roofStyle, 'l_hip');
  assert.ok(roof.wingWidthRatio > 0.35 && roof.wingDepthRatio > 0.35);
});
