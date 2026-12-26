import test from 'node:test';
import assert from 'node:assert/strict';
import { scanVectorFloorplan, detectFootprintRoofShape } from '../src/utils/floorplanVisionEngine.js';
import { buildProjectFromScannedFloorplans } from '../src/utils/offlineArchitectBrain.js';
import { applyOfflineRevisionPrompt } from '../src/utils/aiArchitectRouter.js';

test('scanVectorFloorplan parses SVG walls and scales cleanly to target meters', async () => {
  const svg = `<svg viewBox="0 0 800 1000"><rect x="0" y="0" width="800" height="1000"/><line x1="0" y1="500" x2="800" y2="500"/></svg>`;
  const scan = await scanVectorFloorplan({ text: svg, fileName: 'floor1.svg', levelIndex: 0, widthM: 8, lengthM: 10, wallHeightM: 3.2 });
  assert.equal(scan.levelId, 'L1');
  assert.ok(scan.walls.length >= 4, 'Expected at least 4 walls');
  assert.equal(scan.widthM, 8);
  assert.equal(scan.lengthM, 10);
});

test('scanVectorFloorplan parses DXF LINE entities accurately', async () => {
  const dxf = [
    '0', 'LINE', '10', '0', '20', '0', '11', '8', '21', '0',
    '0', 'LINE', '10', '8', '20', '0', '11', '8', '21', '6',
    '0', 'LINE', '10', '8', '20', '6', '11', '0', '21', '6',
    '0', 'LINE', '10', '0', '20', '6', '11', '0', '21', '0',
    '0', 'ENDSEC',
  ].join('\n');
  const scan = await scanVectorFloorplan({ text: dxf, fileName: 'plan.dxf', levelIndex: 0, widthM: 8, lengthM: 6, wallHeightM: 3.2 });
  assert.equal(scan.sourceType, 'dxf');
  assert.equal(scan.walls.length, 4);
});

test('detectFootprintRoofShape distinguishes rectangular hip vs L-shape l_hip', () => {
  const rectWalls = [
    { x1: -4, z1: -4, x2: 4, z2: -4, length: 8 },
    { x1: 4, z1: -4, x2: 4, z2: 4, length: 8 },
    { x1: 4, z1: 4, x2: -4, z2: 4, length: 8 },
    { x1: -4, z1: 4, x2: -4, z2: -4, length: 8 },
  ];
  assert.equal(detectFootprintRoofShape(rectWalls, 8, 8), 'hip');

  const lWalls = [
    { x1: -5, z1: -5, x2: 5, z2: -5, length: 10 },
    { x1: -5, z1: -5, x2: -5, z2: 5, length: 10 },
    { x1: -5, z1: 5, x2: 0, z2: 5, length: 5 },
    { x1: 0, z1: 5, x2: 0, z2: 0, length: 5 },
    { x1: 0, z1: 0, x2: 5, z2: 0, length: 5 },
    { x1: 5, z1: 0, x2: 5, z2: -5, length: 5 },
  ];
  assert.equal(detectFootprintRoofShape(lWalls, 10, 10), 'l_hip');
});

test('buildProjectFromScannedFloorplans builds multi-floor BIM with white walls, stair & auto lamps', async () => {
  const svg = `<svg viewBox="0 0 800 1000"><rect x="0" y="0" width="800" height="1000"/><line x1="0" y1="500" x2="800" y2="500"/></svg>`;
  const l1 = await scanVectorFloorplan({ text: svg, fileName: 'L1.svg', levelIndex: 0, widthM: 8, lengthM: 10, wallHeightM: 3.2 });
  const l2 = await scanVectorFloorplan({ text: svg, fileName: 'L2.svg', levelIndex: 1, widthM: 8, lengthM: 10, wallHeightM: 3.2 });
  const proj = buildProjectFromScannedFloorplans({ projectName: 'Test Scan 2 Lt', floors: [l1, l2], wallHeightM: 3.2 });

  assert.equal(proj.levels.length, 3); // L1, L2, L3 roof
  const walls = proj.elements.filter((e) => e.type === 'wall');
  assert.ok(walls.length >= 8);
  assert.ok(walls.every((w) => w.finishMode === 'paint' && w.customColor === '#f8fafc'));
  assert.ok(proj.elements.some((e) => e.type === 'stair'));
  assert.ok(proj.elements.some((e) => e.type === 'roof'));
  assert.ok(proj.elements.filter((e) => e.type === 'electricity').length >= 2);
});

test('applyOfflineRevisionPrompt updates only wall paint, roof style, and shifts doors safely', () => {
  const base = {
    levels: [{ id: 'L1', elevation: 0 }, { id: 'L2', elevation: 3.2 }],
    elements: [
      { id: 'w1', type: 'wall', levelId: 'L1', position: [0, 1.6, 3], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0], material: 'brick' },
      { id: 'd1', type: 'door', levelId: 'L1', hostId: 'w1', offsetAlongWall: 0, position: [0, 1.05, 3], dimensions: [1, 2.1, 0.24], rotation: [0, 0, 0], material: 'wood' },
      { id: 'win1', type: 'window', levelId: 'L1', hostId: 'w1', offsetAlongWall: 1.8, position: [1.8, 1.5, 3], dimensions: [1.2, 1.2, 0.22], rotation: [0, 0, 0], material: 'glass' },
      { id: 'r1', type: 'roof', levelId: 'L2', roofStyle: 'hip', position: [0, 4.2, 0], dimensions: [7, 2, 7], rotation: [0, 0, 0], material: 'roofTile' },
    ],
  };

  const painted = applyOfflineRevisionPrompt(base, 'ubah dinding ke cat krem');
  assert.equal(painted.elements.find((e) => e.id === 'w1').customColor, '#f3ead8');
  assert.equal(painted.elements.find((e) => e.id === 'win1').material, 'glass');

  const gable = applyOfflineRevisionPrompt(painted, 'ganti atap pelana');
  assert.equal(gable.elements.find((e) => e.id === 'r1').roofStyle, 'gable');

  const shifted = applyOfflineRevisionPrompt(gable, 'geser pintu ke kiri 0.8m');
  assert.equal(shifted.elements.find((e) => e.id === 'd1').offsetAlongWall, -0.8);
});
