import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptHouseSpecTo3dPr4y,
  autoFurnishRooms,
  autoCeilingAndLighting,
  autoMepLayout,
  normalizeAndTrimWalls,
} from '../src/utils/housePlanAutoDesigner.js';
import {
  LOCAL_DEV_UNLOCK_ALL,
  getEditionEntitlements,
  getOfflineAiEntitlement,
} from '../src/enterprise/licenseVerifier.js';
import { validateAndSnapAiProject, resolveAiOutputProject } from '../src/utils/aiArchitectRouter.js';
import { INTERIOR_STYLE_PRESETS, applyStylePresetToElements } from '../src/engine/interiorStylePresets.js';
import { buildDeterministicFloorplanFromBlueprint } from '../src/engine/aiConstraintEngine.js';
import {
  createFloorLabel,
  syncWallsToFloorLabels,
  computeFloorLabelDistances,
  formatFloorLabelSummary,
} from '../src/engine/floorLabelEngine.js';

test('Production license lock enforces signed Pro/Enterprise/Offline AI licenses when LOCAL_DEV_UNLOCK_ALL is false', () => {
  assert.equal(LOCAL_DEV_UNLOCK_ALL, false);
  const ent = getEditionEntitlements(null);
  assert.equal(ent.editionTier, 'offline');
  assert.equal(ent.proActive, false);
  assert.equal(ent.enterpriseActive, false);
  assert.equal(ent.canUseR2, false);
  assert.equal(ent.canUseCloudSync, false);

  const ai = getOfflineAiEntitlement(null);
  assert.equal(ai.allowed, false);
});

test('adaptHouseSpecTo3dPr4y builds walls, hosted openings, furniture, ceilings, lights, MEP & audit', () => {
  const spec = {
    source: 'python-opencv-cad',
    widthM: 8,
    lengthM: 10,
    wallHeightM: 3.2,
    coveragePct: 95,
    walls: [
      { id: 'cw-1', x1: -4, z1: 5, x2: 4, z2: 5, thickness: 0.2 },
      { id: 'cw-2', x1: 4, z1: 5, x2: 4, z2: -5, thickness: 0.2 },
      { id: 'cw-3', x1: 4, z1: -5, x2: -4, z2: -5, thickness: 0.2 },
      { id: 'cw-4', x1: -4, z1: -5, x2: -4, z2: 5, thickness: 0.2 },
    ],
    doors: [
      { id: 'cd-1', wallId: 'cw-1', offsetAlongWall: -1.5, width: 0.95, height: 2.1, swing: 'in_right', label: 'Pintu Utama' },
    ],
    windows: [
      { id: 'cwin-1', wallId: 'cw-1', offsetAlongWall: 1.8, width: 1.4, height: 1.2, sillHeight: 0.9, label: 'Jendela Depan' },
    ],
    rooms: [
      { id: 'rm-1', name: 'Ruang Tamu', kind: 'living', cx: -1.9, cz: 1.5, width: 3.8, depth: 5.0 },
      { id: 'rm-2', name: 'Kamar Tidur', kind: 'bedroom', cx: 2.0, cz: -1.5, width: 3.6, depth: 4.5 },
      { id: 'rm-3', name: 'Dapur', kind: 'kitchen', cx: -1.9, cz: -2.8, width: 3.6, depth: 3.0 },
      { id: 'rm-4', name: 'Kamar Mandi', kind: 'bathroom', cx: 2.0, cz: 2.6, width: 2.2, depth: 2.4 },
    ],
  };

  const built = adaptHouseSpecTo3dPr4y(spec, {
    projectName: 'Uji Plan ke 3D',
    autoFurnish: true,
    autoCeilingLights: true,
    autoMep: true,
  });

  assert.equal(built.audit.wallCount, 4);
  assert.equal(built.audit.doorCount, 1);
  assert.equal(built.audit.windowCount, 1);
  assert.equal(built.audit.roomCount, 4);
  assert.equal(built.audit.furnitureClashes, 0, 'Furniture must have ZERO AABB clashes');
  assert.equal(built.audit.doorIssues, 0, 'Door swing clearances must have ZERO clashes');
  assert.ok(built.audit.furnitureCount >= 6);
  assert.ok(built.audit.lightCount >= 4);
  assert.ok(built.mepLayers.lighting.some((p) => p.kind === 'switch'));
  assert.ok(built.mepLayers.cold_water.length >= 2);
  assert.ok(built.mepLayers.drainage.length >= 2);

  // Verify ceilings use exact ceiling_gypsum material & downlights sit cleanly below slab
  const ceils = built.elements.filter((e) => e.type === 'ceiling');
  const lights = built.elements.filter((e) => e.category === 'lighting');
  assert.ok(ceils.every((c) => c.material === 'ceiling_gypsum'));
  assert.ok(lights.every((l) => l.position[1] < 3.1));

  // Verify double-line duplicate walls collapse to single clean wall & vertical ends trim at corner inner face
  const dupWalls = normalizeAndTrimWalls([
    { id: 'h1', x1: -4, z1: 5, x2: 4, z2: 5, thickness: 0.2 },
    { id: 'h1_dup', x1: -4, z1: 4.82, x2: 4, z2: 4.82, thickness: 0.2 },
    { id: 'v1', x1: 4, z1: -5, x2: 4, z2: 5, thickness: 0.2 },
    { id: 'h2', x1: -4, z1: -5, x2: 4, z2: -5, thickness: 0.2 },
  ]);
  assert.equal(dupWalls.length, 3, 'Double-line horizontal wall must collapse into 1');
  const trimmedV = dupWalls.find((w) => w.id === 'v1');
  assert.ok(trimmedV.z1 > -5 && trimmedV.z2 < 4.91, 'Vertical wall must trim cleanly inside horizontal corners');

  // Also test sub-engines directly
  assert.ok(autoFurnishRooms(spec.rooms).length >= 6);
  const cl = autoCeilingAndLighting(spec.rooms);
  assert.equal(cl.ceilings.length, 4);
  assert.ok(cl.lights.length >= 4);
  const mep = autoMepLayout(spec.rooms, spec.walls, spec.doors);
  assert.ok(mep.power_sockets.length === 4);
});

test('validateAndSnapAiProject auto-adds roof when omitted by AI and preserves custom floor grid/elevationZones', () => {
  const raw = {
    projectName: 'Uji Auto Roof',
    levels: [
      { id: 'L1', name: 'Level 1', elevation: 0 },
      { id: 'L2', name: 'Level 2', elevation: 3.2 },
    ],
    elements: [
      {
        id: 'fl-1',
        type: 'floor',
        name: 'Pelat Lantai 1',
        levelId: 'L1',
        position: [0, -0.1, 0],
        dimensions: [8, 0.2, 10],
        rotation: [0, 0, 0],
        material: 'tile',
        gridStepX: 1.5,
        gridStepZ: 2.0,
        showCustomGrid: true,
        elevationZones: [{ id: 'ez-1', side: 'south', widthM: 2, deltaY: 0.15, label: 'Depan (+Z)' }],
      },
      { id: 'w-1', type: 'wall', name: 'Dinding 1', levelId: 'L1', position: [0, 1.6, 5], dimensions: [8, 3.2, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'w-2', type: 'wall', name: 'Dinding 2', levelId: 'L1', position: [4, 1.6, 0], dimensions: [9.8, 3.2, 0.2], rotation: [0, 1.5708, 0], material: 'aci_plaster' },
      { id: 'w-3', type: 'wall', name: 'Dinding 3', levelId: 'L1', position: [0, 1.6, -5], dimensions: [8, 3.2, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'w-4', type: 'wall', name: 'Dinding 4', levelId: 'L1', position: [-4, 1.6, 0], dimensions: [9.8, 3.2, 0.2], rotation: [0, 1.5708, 0], material: 'aci_plaster' },
    ],
  };

  const out = validateAndSnapAiProject(raw);
  const roofs = out.elements.filter((e) => e.type === 'roof');
  assert.equal(roofs.length, 1, 'Validator must auto-add roof when AI omits it');
  assert.ok(roofs[0].position[1] > 3.2, 'Auto roof must sit cleanly above top wall height');
  assert.ok(roofs[0].dimensions[0] >= 8.5 && roofs[0].dimensions[2] >= 10.5, 'Auto roof must cover perimeter + overhang');

  const fl = out.elements.find((e) => e.id === 'fl-1');
  assert.equal(fl.gridStepX, 1.5);
  assert.equal(fl.gridStepZ, 2.0);
  assert.equal(fl.elevationZones.length, 1);
});

test('validateAndSnapAiProject filters orphan center columns and style presets update finishes safely', () => {
  const raw = {
    projectName: 'Uji Kolom Yatim',
    levels: [{ id: 'L1', name: 'Level 1', elevation: 0 }],
    elements: [
      { id: 'w-1', type: 'wall', name: 'D1', levelId: 'L1', position: [0, 1.6, 5], dimensions: [8, 3.2, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'w-2', type: 'wall', name: 'D2', levelId: 'L1', position: [4, 1.6, 0], dimensions: [9.8, 3.2, 0.2], rotation: [0, 1.5708, 0], material: 'aci_plaster' },
      { id: 'w-3', type: 'wall', name: 'D3', levelId: 'L1', position: [0, 1.6, -5], dimensions: [8, 3.2, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
      { id: 'w-4', type: 'wall', name: 'D4', levelId: 'L1', position: [-4, 1.6, 0], dimensions: [9.8, 3.2, 0.2], rotation: [0, 1.5708, 0], material: 'aci_plaster' },
      { id: 'col-ok', type: 'column', name: 'K Corner', levelId: 'L1', position: [4, 1.6, 5], dimensions: [0.25, 3.2, 0.25], rotation: [0, 0, 0], material: 'concrete' },
      { id: 'col-orphan', type: 'column', name: 'K Floating', levelId: 'L1', position: [0, 1.6, 0], dimensions: [0.25, 3.2, 0.25], rotation: [0, 0, 0], material: 'concrete' },
      { id: 'fl-1', type: 'floor', name: 'F1', levelId: 'L1', position: [0, -0.1, 0], dimensions: [8, 0.2, 10], rotation: [0, 0, 0], material: 'tile' },
    ],
  };

  const out = validateAndSnapAiProject(raw);
  assert.ok(out.elements.some((e) => e.id === 'col-ok'), 'Corner column must be kept');
  assert.ok(!out.elements.some((e) => e.id === 'col-orphan'), 'Orphan center column must be removed');

  assert.equal(INTERIOR_STYLE_PRESETS.length, 4);
  const styled = applyStylePresetToElements(out.elements, 'industrial');
  assert.equal(styled.elements.find((e) => e.id === 'w-1').material, 'concrete');
  assert.equal(styled.elements.find((e) => e.id === 'fl-1').floorTileType, 'concrete_polished');
});

test('AI Full Smart Blueprint mode builds airtight walls, exterior windows, roof & high layout score', () => {
  const bp = {
    mode: 'blueprint',
    projectName: 'Blueprint Rumah Tropis',
    widthM: 8,
    lengthM: 10,
    wallHeightM: 3.2,
    floorCount: 1,
    roofStyle: 'hip',
    hasTerrace: true,
    rows: [
      [
        { name: 'KT Utama', kind: 'bedroom', ratio: 0.42 },
        { name: 'KM/WC', kind: 'bathroom', ratio: 0.2 },
        { name: 'Dapur', kind: 'kitchen', ratio: 0.38 },
      ],
      [
        { name: 'KT 2', kind: 'bedroom', ratio: 0.42 },
        { name: 'Ruang Keluarga', kind: 'living', ratio: 0.58 },
      ],
    ],
  };

  const built = resolveAiOutputProject(bp);
  assert.ok(built.layoutScore.score >= 90, `Expected grade A score, got ${built.layoutScore.score}`);
  assert.equal(built.layoutScore.grade, 'A');
  assert.ok(built.elements.some((e) => e.type === 'roof'), 'Must include seated roof');
  assert.ok(built.elements.some((e) => e.type === 'floor' && e.elevationZones?.length === 1), 'Must include front terrace elevation zone');

  // Every window must be hosted on an exterior wall (rear z = -5 or front z = +5)
  const wallById = new Map(built.elements.filter((e) => e.type === 'wall').map((w) => [w.id, w]));
  const windows = built.elements.filter((e) => e.type === 'window');
  assert.ok(windows.length >= 2);
  for (const wn of windows) {
    const host = wallById.get(wn.hostId);
    assert.ok(host && Math.abs(Math.abs(host.position[2]) - 5) < 0.25, `Window ${wn.name} must be on exterior wall`);
  }

  // Bathroom bovenlight sill height >= 1.45m
  const bathWin = windows.find((w) => /km|wc|bovenlight/i.test(w.name));
  assert.ok(bathWin && bathWin.sillHeight >= 1.45, 'Bathroom window must be high bovenlight');
  assert.ok(buildDeterministicFloorplanFromBlueprint(bp).elements.length > 20);
});

test('3x3 blueprint guarantees ZERO doorless rooms and ZERO doors blocked by T-junction walls', () => {
  const bp3x3 = {
    mode: 'blueprint',
    projectName: 'Uji Grid 3x3 Ketat',
    widthM: 9,
    lengthM: 12,
    wallHeightM: 3.2,
    floorCount: 1,
    roofStyle: 'hip',
    rows: [
      [
        { name: 'KT Belakang', kind: 'bedroom', ratio: 0.4 },
        { name: 'KM/WC', kind: 'bathroom', ratio: 0.2 },
        { name: 'Dapur', kind: 'kitchen', ratio: 0.4 },
      ],
      [
        { name: 'KT Tengah', kind: 'bedroom', ratio: 0.35 },
        { name: 'Ruang Keluarga', kind: 'living', ratio: 0.35 },
        { name: 'Mushola', kind: 'prayer', ratio: 0.3 },
      ],
      [
        { name: 'Ruang Tamu', kind: 'living', ratio: 0.45 },
        { name: 'KT Depan', kind: 'bedroom', ratio: 0.55 },
      ],
    ],
  };

  const built = resolveAiOutputProject(bp3x3);
  assert.equal(built.layoutScore.doorlessRooms.length, 0, 'Every single room in 3x3 grid must have a door');
  assert.ok(built.layoutScore.score >= 90, `Expected score >= 90, got ${built.layoutScore.score}`);

  // Verify NO door overlaps ANY perpendicular T-junction wall!
  const walls = built.elements.filter((e) => e.type === 'wall');
  const doors = built.elements.filter((e) => e.type === 'door');
  for (const d of doors) {
    const dIsH = Math.abs(Math.sin(d.rotation[1] || 0)) < 0.35;
    for (const w of walls) {
      if (w.id === d.hostId) continue;
      const wIsH = Math.abs(Math.sin(w.rotation[1] || 0)) < 0.35;
      if (wIsH === dIsH) continue;
      // Check if perpendicular wall center cuts inside door span
      const dHalfW = (d.dimensions[0] || 0.8) / 2;
      const wHalfL = (w.dimensions[0] || 1) / 2;
      if (dIsH) {
        const cutsZ = d.position[2] >= w.position[2] - wHalfL - 0.1 && d.position[2] <= w.position[2] + wHalfL + 0.1;
        const cutsX = Math.abs(w.position[0] - d.position[0]) < dHalfW + 0.08;
        assert.ok(!(cutsZ && cutsX), `Door "${d.name}" collides with perpendicular wall "${w.name}"`);
      } else {
        const cutsX = d.position[0] >= w.position[0] - wHalfL - 0.1 && d.position[0] <= w.position[0] + wHalfL + 0.1;
        const cutsZ = Math.abs(w.position[2] - d.position[2]) < dHalfW + 0.08;
        assert.ok(!(cutsX && cutsZ), `Door "${d.name}" collides with perpendicular wall "${w.name}"`);
      }
    }
  }
});

test('syncWallsToFloorLabels keeps wall top locked when floor label is lowered, raised, overridden, or removed', () => {
  const floor = {
    id: 'fl-main',
    type: 'floor',
    name: 'Pelat Lantai Utama',
    levelId: 'L1',
    position: [0, -0.1, 0],
    dimensions: [10, 0.2, 8],
    rotation: [0, 0, 0],
    elevationOffset: 0,
    floorLabels: [],
  };
  const lblLow = createFloorLabel(floor, 0, {
    id: 'lbl-low',
    name: 'KM/WC Turun',
    offsetX: -3,
    offsetZ: 0,
    widthM: 2.5,
    depthM: 3,
    elevationOffset: -0.3,
    slopeXDeg: 0,
    slopeZDeg: 0,
    autoSyncWalls: true,
  });
  const lblHigh = createFloorLabel(floor, 1, {
    id: 'lbl-high',
    name: 'Panggung Naik',
    offsetX: 2.5,
    offsetZ: 0,
    widthM: 3,
    depthM: 3,
    elevationOffset: 0.3,
    slopeXDeg: 5,
    slopeZDeg: 0,
    autoSyncWalls: true,
  });
  const floorWithLabels = { ...floor, floorLabels: [lblLow, lblHigh] };

  const wallLow = { id: 'w-low', type: 'wall', levelId: 'L1', position: [-3, 1.6, 0], dimensions: [2.0, 3.2, 0.15], rotation: [0, 0, 0] };
  const wallHigh = { id: 'w-high', type: 'wall', levelId: 'L1', position: [2.5, 1.6, 0], dimensions: [2.2, 3.2, 0.15], rotation: [0, 0, 0] };
  const wallNeutral = { id: 'w-mid', type: 'wall', levelId: 'L1', position: [0, 1.6, 3.5], dimensions: [3.0, 3.2, 0.15], rotation: [0, 0, 0] };

  const synced = syncWallsToFloorLabels([floorWithLabels, wallLow, wallHigh, wallNeutral], floorWithLabels, 0);
  const resLow = synced.elements.find((e) => e.id === 'w-low');
  const resHigh = synced.elements.find((e) => e.id === 'w-high');
  const resMid = synced.elements.find((e) => e.id === 'w-mid');

  // Lowered floor (-0.30m): wall extends DOWN to -0.30m, top stays LOCKED at 3.20m (h = 3.50m)
  assert.equal(resLow.dimensions[1], 3.5);
  assert.equal(Number((resLow.position[1] - resLow.dimensions[1] / 2).toFixed(3)), -0.3);
  assert.equal(Number((resLow.position[1] + resLow.dimensions[1] / 2).toFixed(3)), 3.2);

  // Raised floor (+0.30m): wall trims from bottom to +0.30m, top stays LOCKED at 3.20m (h = 2.90m)
  assert.equal(resHigh.dimensions[1], 2.9);
  assert.equal(Number((resHigh.position[1] - resHigh.dimensions[1] / 2).toFixed(3)), 0.3);
  assert.equal(Number((resHigh.position[1] + resHigh.dimensions[1] / 2).toFixed(3)), 3.2);

  // Neutral sibling wall untouched
  assert.equal(resMid.dimensions[1], 3.2);
  assert.equal(resMid.position[1], 1.6);

  // Explicit wallHeightOverride = 2.8m on raised label
  const floorWithOverride = {
    ...floorWithLabels,
    floorLabels: [lblLow, { ...lblHigh, wallHeightOverride: 2.8 }],
  };
  const syncedOv = syncWallsToFloorLabels(synced.elements, floorWithOverride, 0);
  const resOv = syncedOv.elements.find((e) => e.id === 'w-high');
  assert.equal(resOv.dimensions[1], 2.8);
  assert.equal(Number((resOv.position[1] - resOv.dimensions[1] / 2).toFixed(3)), 0.3);
  assert.equal(Number((resOv.position[1] + resOv.dimensions[1] / 2).toFixed(3)), 3.1);

  // Deleting lowered label restores its wall back to 0m -> 3.20m
  const floorRemoved = { ...floorWithLabels, floorLabels: [lblHigh] };
  const syncedRem = syncWallsToFloorLabels(syncedOv.elements, floorRemoved, 0);
  const resRestored = syncedRem.elements.find((e) => e.id === 'w-low');
  assert.equal(resRestored.dimensions[1], 3.2);
  assert.equal(resRestored.position[1], 1.6);

  // Clear distance between sibling labels: (-3 + 1.25 = -1.75) to (2.5 - 1.5 = +1.0) => 2.75 m
  const dists = computeFloorLabelDistances(floorWithLabels);
  assert.equal(dists.length, 1);
  assert.equal(dists[0].distM, 2.75);
  assert.equal(dists[0].axis, 'x');

  // Formatted summary
  const sum = formatFloorLabelSummary(lblHigh, 0, 3.2);
  assert.equal(sum.sizeText, '3×3m');
  assert.equal(sum.elevText, '+0.30m');
  assert.equal(sum.slopeText, '∠5°/0°');
  assert.equal(sum.wallText, 'T.2.90m');
});
