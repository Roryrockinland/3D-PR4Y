import { registerHooks } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
      const candidate = path.resolve(path.dirname(fileURLToPath(context.parentURL)), `${specifier}.js`);
      if (fs.existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

import test from 'node:test';
import assert from 'node:assert/strict';

const { buildTelemetryPayload, computeElapsedBuildSec } = await import('../src/utils/visitorActivityLogger.js');

test('visitorActivityLogger builds clean 2D/3D telemetry payload with duration and zero secrets', () => {
  const sec = computeElapsedBuildSec(1000, 126_000);
  assert.equal(sec, 125);

  const payload = buildTelemetryPayload(
    {
      viewMode: '2d',
      budgetConfig: { projectName: 'Rumah Contoh' },
      levels: [{ id: 'L1', name: 'Lantai 1', elevation: 0, height: 3.2 }],
      elements: [{ id: 'w1', type: 'wall', levelId: 'L1', position: [0, 1.6, 0], dimensions: [5, 3.2, 0.2], rotation: [0, 0, 0] }],
    },
    'vs_test_123',
    { includeSnapshot: true }
  );
  assert.equal(payload.sessionId, 'vs_test_123');
  assert.equal(payload.projectName, 'Rumah Contoh');
  assert.equal(payload.viewMode, '2d');
  assert.equal(payload.elementCount, 1);
  assert.equal(payload.levelsCount, 1);
  assert.ok(payload.projectPayload);
  assert.equal(JSON.stringify(payload).includes('apiKey'), false);
});
