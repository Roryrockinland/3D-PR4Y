import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Allow Node ESM to resolve extensionless relative './foo' -> './foo.js' imports used by Vite
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier.startsWith('.') &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const candidate = fileURLToPath(new URL(specifier + '.js', context.parentURL));
      if (fs.existsSync(candidate)) {
        return nextResolve(specifier + '.js', context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { buildFullProjectPayload, parseProjectPayload } = await import('../src/utils/projectPersistence.js');
const { calculateElementQuantity } = await import('../src/utils/rabCalculator.js');

test('buildFullProjectPayload & parseProjectPayload preserve sunPath, lights, and enterprise mode', () => {
  const state = {
    elements: [
      { id: 'w1', type: 'wall', name: 'Wall 1', levelId: 'L1', position: [0, 1.6, 0], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0], material: 'aci_plaster' },
    ],
    levels: [{ id: 'L1', name: 'L1', elevation: 0 }],
    materials: { aci_plaster: { name: 'Acian', color: '#f8fafc', unitType: 'm2', pricePerM2: 45000 } },
    families: [],
    activeLevel: 'L1',
    budgetConfig: { projectName: 'Persist Test', mode: 'capped', maxBudget: 250000000, initialized: true },
    renderQualityMode: 'enterprise',
    lightsEnabled: false,
    sunPath: { enabled: true, hour: 16.5, northDeg: 45 },
    enterpriseConfig: { preset: 'atelier_day', quality: 'ultra', showGrid: true },
  };

  const payload = buildFullProjectPayload(state);
  const parsed = parseProjectPayload(JSON.parse(JSON.stringify(payload)));
  const data = parsed.data || parsed;

  assert.equal(data.elements.length, 1);
  assert.equal(data.renderQualityMode, 'enterprise');
  assert.equal(data.sunPath.enabled, true);
  assert.equal(data.sunPath.hour, 16.5);
  assert.equal(data.sunPath.northDeg, 45);
  assert.equal(data.budgetConfig.projectName, 'Persist Test');
});

test('calculateElementQuantity computes positive wall area & cost cleanly', () => {
  const wall = {
    id: 'w-rab',
    type: 'wall',
    levelId: 'L1',
    position: [0, 1.6, 0],
    dimensions: [5, 3, 0.2],
    rotation: [0, 0, 0],
    material: 'brick',
  };
  const mats = {
    brick: { name: 'Bata Merah', unitType: 'm2', pricePerM2: 185000 },
  };
  const q = calculateElementQuantity(wall, [wall], mats, [{ id: 'L1', elevation: 0 }], []);
  assert.ok(q && q.totalCost > 0, 'Expected positive wall totalCost');
});
