import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
      const candidate = fileURLToPath(new URL(specifier + '.js', context.parentURL));
      if (fs.existsSync(candidate)) {
        return nextResolve(specifier + '.js', context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  buildAutoMcbAndSwitchForLamp,
  buildAutoElectricityCables,
  getPipeFittingMeta,
} = await import('../src/engine/mepPropertyCatalog.js');
const { calculateElementQuantity } = await import('../src/utils/rabCalculator.js');
const { validateAndSnapAiProject } = await import('../src/utils/aiArchitectRouter.js');

const LEVELS = [{ id: 'L1', name: 'Lantai 1', elevation: 0 }];
const WALL = {
  id: 'w-1',
  type: 'wall',
  levelId: 'L1',
  position: [0, 1.6, -2],
  dimensions: [6, 3.2, 0.15],
  rotation: [0, 0, 0],
};

test('First lamp auto-creates 1 Main MCB + 1 Switch; second lamp reuses MCB & upgrades switch to 2-gang', () => {
  const lamp1 = {
    id: 'lamp-1',
    type: 'electricity',
    mepItemId: 'elec_neon_t8',
    levelId: 'L1',
    position: [0, 2.9, 0],
    dimensions: [1.2, 0.07, 0.08],
    rotation: [0, 0, 0],
    watts: 18,
  };

  const first = buildAutoMcbAndSwitchForLamp({
    lampEl: lamp1,
    existingElements: [WALL],
    levels: LEVELS,
  });
  assert.equal(first.addedMcb, true);
  assert.equal(first.addedSwitch, true);
  assert.equal(first.switchGangs, 1);

  const afterFirst = [WALL, ...first.addedElements, { ...lamp1, mcbId: first.mcbId, switchId: first.switchId }];
  const mcbsAfter1 = afterFirst.filter((e) => e.mepItemId === 'elec_mcb_box');
  assert.equal(mcbsAfter1.length, 1);

  const lamp2 = { ...lamp1, id: 'lamp-2', position: [2, 2.9, 0] };
  const second = buildAutoMcbAndSwitchForLamp({
    lampEl: lamp2,
    existingElements: afterFirst,
    levels: LEVELS,
  });
  assert.equal(second.addedMcb, false, 'Must NOT add a second MCB!');
  assert.equal(second.addedSwitch, false, 'Should reuse switch and upgrade to 2 buttons');
  assert.equal(second.mcbId, first.mcbId);
  assert.equal(second.switchGangs, 2);

  const afterSecond = afterFirst
    .map((el) => second.updatedElementsMap.get(el.id) || el)
    .concat(second.addedElements, { ...lamp2, mcbId: second.mcbId, switchId: second.switchId });

  const cables = buildAutoElectricityCables(afterSecond, LEVELS);
  assert.ok(cables.totalCableMeters > 1, 'Auto cables should be routed');
  assert.ok(cables.estimatedCableCost > 0);
  assert.equal(cables.totalWatts, 36);

  const sw1 = afterFirst.find((e) => e.mepItemId === 'elec_switch_socket');
  const sw2 = afterSecond.find((e) => e.mepItemId === 'elec_switch_socket');
  const rab1 = calculateElementQuantity(sw1, afterFirst, {}, [], LEVELS);
  const rab2 = calculateElementQuantity(sw2, afterSecond, {}, [], LEVELS);
  assert.equal(rab2.totalCost - rab1.totalCost, 35000);

  // Moving lamp farther away MUST increase live cable meters & RAB cost!
  const lampNear = afterSecond.find((e) => e.id === 'lamp-1');
  const lampFar = { ...lampNear, position: [lampNear.position[0] + 5, lampNear.position[1], lampNear.position[2] + 3] };
  const rabNear = calculateElementQuantity(lampNear, afterSecond, {}, [], LEVELS);
  const rabFar = calculateElementQuantity(lampFar, afterSecond.map((e) => (e.id === 'lamp-1' ? lampFar : e)), {}, [], LEVELS);
  assert.ok(rabFar.cableMeters > rabNear.cableMeters + 7, 'Moving lamp +5m,+3m should add ~8m cable');
  assert.ok(rabFar.totalCost > rabNear.totalCost + 100000, 'Live RAB cost should increase with longer cable');
});

test('PVC pipe extend and Tee/Elbow fitting update RAB automatically', () => {
  const shortPipe = {
    id: 'pvc-1',
    type: 'pvcPipe',
    mepItemId: 'pvc_pipe_clean',
    pipeFitting: 'straight',
    levelId: 'L1',
    position: [0, 0.5, 0],
    dimensions: [1.6, 0.05, 0.055],
    rotation: [0, 0, 0],
  };
  const longPipeWithTee = {
    ...shortPipe,
    pipeFitting: 'tee',
    dimensions: [3.6, 0.05, 0.055],
  };
  const rShort = calculateElementQuantity(shortPipe, [shortPipe], {}, [], LEVELS);
  const rLongTee = calculateElementQuantity(longPipeWithTee, [longPipeWithTee], {}, [], LEVELS);
  assert.equal(rShort.quantity, 1.6);
  assert.equal(rLongTee.quantity, 3.6);
  assert.equal(getPipeFittingMeta('tee').extraCost, 28000);
  assert.ok(rLongTee.totalCost > rShort.totalCost + 28000);
});

test('validateAndSnapAiProject accepts electricity, pvcPipe, glbmodel, and normalizes AI type aliases', () => {
  const res = validateAndSnapAiProject({
    projectName: 'Uji Validasi MEP AI',
    levels: [{ id: 'L1', name: 'Lantai 1', elevation: 0 }],
    elements: [
      { id: 'w1', type: 'wall', name: 'Dinding', levelId: 'L1', position: [0, 1.6, 0], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0] },
      { id: 'e1', type: 'electricity', mepItemId: 'elec_mcb_box', name: 'MCB', levelId: 'L1', position: [0, 1.65, 0.2], dimensions: [0.34, 0.44, 0.13], rotation: [0, 0, 0] },
      { id: 'e2', type: 'lamp', name: 'Lampu Alias', levelId: 'L1', position: [1, 2.9, 1], dimensions: [1.2, 0.05, 0.06], rotation: [0, 0, 0] },
      { id: 'p1', type: 'pvcPipe', mepItemId: 'pvc_pipe_clean', pipeFitting: 'tee', name: 'Pipa', levelId: 'L1', position: [0, 0.5, 0.2], dimensions: [2, 0.05, 0.05], rotation: [0, 0, 0] },
      { id: 'x1', type: 'unknown_ornament_xyz', name: 'Aksesoris Asing', levelId: 'L1', position: [0, 1, 0], dimensions: [0.2, 0.2, 0.2], rotation: [0, 0, 0] },
    ],
  });
  assert.ok(res.elements.some((e) => e.id === 'e1' && e.type === 'electricity' && e.mepItemId === 'elec_mcb_box'));
  assert.ok(res.elements.some((e) => e.id === 'e2' && e.type === 'electricity'));
  assert.ok(res.elements.some((e) => e.id === 'p1' && e.type === 'pvcPipe' && e.pipeFitting === 'tee'));
  assert.ok(!res.elements.some((e) => e.id === 'x1'));
});
