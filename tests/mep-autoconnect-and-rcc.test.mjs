import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePipeCenterline,
  smartConnectTwoPipes,
  buildConduitNetworkFromLines,
  routeColorWiresAlongConduits,
  summarizeMepAutoConnectRab,
} from '../src/engine/mepAutoConnect.js';
import { buildRccAnatomyDescriptors } from '../src/engine/rccStructurePreview.js';

test('smartConnectTwoPipes aligns coaxial pipes and trims overlap in mm', () => {
  const pipeA = { id: 'pA', type: 'pvcPipe', position: [1, 1, 0.04], dimensions: [2.4, 0.06, 0.06], rotation: [0, 0, 0] };
  const pipeB = { id: 'pB', type: 'pvcPipe', position: [3, 1, 0], dimensions: [2.0, 0.06, 0.06], rotation: [0, 0, 0] };
  const res = smartConnectTwoPipes(pipeA, pipeB, 'auto');
  assert.equal(res.ok, true);
  assert.equal(res.mode, 'align');
  assert.ok(res.message.includes('segaris'));
  assert.ok(res.patches.pA);
  // Overlap was 0.2m (200mm), so trimmed pipeA length should be 2.2m
  assert.ok(Math.abs(res.patches.pA.dimensions[0] - 2.2) < 0.05);
});

test('smartConnectTwoPipes creates 1 Elbow 90 for perpendicular overshot pipes', () => {
  const pipeA = { id: 'pA', type: 'pvcPipe', position: [0, 1, 0], dimensions: [4, 0.06, 0.06], rotation: [0, 0, 0] };
  const pipeB = { id: 'pB', type: 'pvcPipe', position: [1.5, 1, 1.5], dimensions: [4, 0.06, 0.06], rotation: [0, Math.PI / 2, 0] };
  const res = smartConnectTwoPipes(pipeA, pipeB, 'elbow90');
  assert.equal(res.ok, true);
  assert.equal(res.fittings.length, 1);
  assert.equal(res.fittings[0].type, 'elbow90');
  assert.ok(res.patches.pA && res.patches.pB);
});

test('smartConnectTwoPipes snaps branch pipe coaxial as Tee onto main pipe', () => {
  const main = { id: 'main', type: 'pvcPipe', position: [0, 1, 0], dimensions: [6, 0.08, 0.08], rotation: [0, 0, 0] };
  const branch = { id: 'br', type: 'pvcPipe', position: [0.5, 1, 1.5], dimensions: [2.8, 0.06, 0.06], rotation: [0, Math.PI / 2, 0] };
  const res = smartConnectTwoPipes(branch, main, 'tee');
  assert.equal(res.ok, true);
  assert.equal(res.fittings.length, 1);
  assert.equal(res.fittings[0].type, 'tee');
  assert.ok(computePipeCenterline(main).length > 5.5);
});

test('smartConnectTwoPipes bridges parallel offset pipes with 2x Elbow 45', () => {
  const pipeA = { id: 'pA', type: 'pvcPipe', position: [0, 1, 0], dimensions: [2, 0.06, 0.06], rotation: [0, 0, 0] };
  const pipeB = { id: 'pB', type: 'pvcPipe', position: [2.6, 1, 0.35], dimensions: [2, 0.06, 0.06], rotation: [0, 0, 0] };
  const res = smartConnectTwoPipes(pipeA, pipeB, 'auto');
  assert.equal(res.ok, true);
  assert.equal(res.mode, 'offset45');
  assert.equal(res.fittings.length, 2);
  assert.equal(res.newSegments.length, 1);
  assert.ok(res.fittings.every((f) => f.type === 'elbow45'));
});

test('buildConduitNetworkFromLines detects Tee/Cross and routes L/N/PE wires strictly inside conduit', () => {
  const net = buildConduitNetworkFromLines([
    { id: 'c1', start: [0, 2.95, 0], end: [4, 2.95, 0] },
    { id: 'c2', start: [4, 2.95, 0], end: [8, 2.95, 0] },
    { id: 'c3', start: [4, 2.95, 0], end: [4, 2.95, 3] },
    { id: 'c4', start: [4, 2.95, 0], end: [4, 2.95, -3] },
  ]);
  assert.equal(net.runs.length, 4);
  assert.ok(net.junctions.some((j) => j.type === 'cross'));

  const wires = routeColorWiresAlongConduits(net, [0, 2.95, 0], [4, 2.95, 3], ['L', 'N', 'PE']);
  assert.equal(wires.length, 3);
  assert.ok(wires.every((w) => Math.abs(w.lengthM - 7) < 0.05));

  const rab = summarizeMepAutoConnectRab({ fittings: net.junctions, conduitRuns: net.runs, wirePaths: wires });
  assert.equal(rab.cross, 1);
  assert.equal(rab.tdos, 1);
  assert.ok(Math.abs(rab.conduitLengthM - 14) < 0.05);
  assert.ok(Math.abs(rab.totalWireLengthM - 21) < 0.05);
});

test('buildRccAnatomyDescriptors builds footing pads, 4-bar column rebar + stek, stirrups, and roof trusses', () => {
  const data = buildRccAnatomyDescriptors([
    { id: 'c1', type: 'column', position: [0, 1.6, 0], dimensions: [0.25, 3.2, 0.25] },
    { id: 'b1', type: 'beam', position: [2, 3.2, 0], dimensions: [4, 0.3, 0.2], rotation: [0, 0, 0] },
    { id: 'r1', type: 'roof', position: [2, 4.2, 0], dimensions: [8, 1.6, 6], rotation: [0, 0, 0] },
  ]);
  assert.equal(data.footings.length, 1);
  assert.equal(data.rebarBars.length, 8); // 4 column + 4 beam
  assert.ok(data.stirrups.length >= 4);
  assert.ok(data.roofTrusses.length >= 10);
  assert.ok(data.totalInstances > 20);
});
