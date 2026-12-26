import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRenderVideoNow,
  recordVideoRenderUsed,
  DAILY_FREE_VIDEO_LIMIT,
} from '../src/utils/videoQuota.js';
import { generateProjectViaAi } from '../src/utils/aiArchitectRouter.js';

function createMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('videoQuota allows 1 video render per day for non-Pro / other APIs and resets next day', () => {
  const store = createMemStorage();
  const day1 = new Date('2026-12-27T09:00:00Z');
  const day2 = new Date('2026-12-28T09:00:00Z');

  assert.equal(DAILY_FREE_VIDEO_LIMIT, 1);
  assert.equal(canRenderVideoNow({ isProMode: false, storage: store, now: day1 }).allowed, true);

  recordVideoRenderUsed({ isProMode: false, storage: store, now: day1 });
  const blocked = canRenderVideoNow({ isProMode: false, storage: store, now: day1 });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  // Next calendar day resets automatically
  const nextDay = canRenderVideoNow({ isProMode: false, storage: store, now: day2 });
  assert.equal(nextDay.allowed, true);
  assert.equal(nextDay.remaining, 1);
});

test('videoQuota grants unlimited video renders in Mode Pro', () => {
  const store = createMemStorage();
  const day1 = new Date('2026-12-27T09:00:00Z');

  recordVideoRenderUsed({ isProMode: false, storage: store, now: day1 });
  assert.equal(canRenderVideoNow({ isProMode: false, storage: store, now: day1 }).allowed, false);

  const proCheck = canRenderVideoNow({ isProMode: true, storage: store, now: day1 });
  assert.equal(proCheck.allowed, true);
  assert.equal(proCheck.unlimited, true);
});

test('generateProjectViaAi blocks non-NVIDIA-NIM providers when isProMode is true', async () => {
  for (const provider of ['gemini', 'claude', 'openai', 'proxy']) {
    await assert.rejects(
      () =>
        generateProjectViaAi({
          config: { provider, apiKey: 'test-key-not-real', model: 'm' },
          prompt: 'Rumah 8x6m',
          isProMode: true,
        }),
      /NVIDIA NIM/i
    );
  }
});
