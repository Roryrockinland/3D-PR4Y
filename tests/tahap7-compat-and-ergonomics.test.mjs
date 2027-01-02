import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./extless-loader.mjs', import.meta.url);

const {
  CURRENT_SCHEMA_VERSION,
  buildFullProjectPayload,
  parseProjectPayload,
  migrateProjectPayload,
} = await import('../src/utils/projectPersistence.js');
const { auditRenovationErgonomics } = await import('../src/engine/renovationGuardEngine.js');
const { fetchPortalIndustrialDirectory } = await import('../src/utils/portalCloudSync.js');

test('Backward compatibility: legacy v1/v12 root-level save with alias types & {x,y,z} vectors opens cleanly', () => {
  const legacySave = {
    version: '1.0',
    elements: [
      { id: 'w-old', type: 'walls', pos: { x: 2, y: 1.5, z: -1 }, size: { x: 5, y: 3, z: 0.15 }, rot: { x: 0, y: 0, z: 0 } },
      { id: 'c-old', type: 'pillar', position: [0, 1.5, 0], dimensions: [0.3, 3, 0.3], rotation: [0, 0, 0] },
    ],
  };

  const restored = parseProjectPayload(legacySave);
  assert.equal(restored.elements.length, 2);
  assert.equal(restored.elements[0].type, 'wall');
  assert.deepEqual(restored.elements[0].position, [2, 1.5, -1]);
  assert.equal(restored.elements[1].type, 'column');
  assert.equal(restored.migrationInfo.sourceVersion, 1);
  assert.equal(restored.migrationInfo.targetVersion, CURRENT_SCHEMA_VERSION);
});

test('Forward compatibility: future v99 save opens without crashing and preserves unknownExtensions round-trip', () => {
  const futureSave = {
    format: '3D-PR4Y-PROJECT',
    schemaVersion: 99,
    version: '99.0',
    data: {
      levels: [{ id: 'L1', name: 'Ground', elevation: 0 }],
      elements: [
        {
          id: 'fut-1',
          type: 'wall',
          levelId: 'L1',
          position: [0, 1.5, 0],
          dimensions: [6, 3, 0.15],
          rotation: [0, 0, 0],
          quantumInsulationRating: 9.8,
        },
      ],
      futureHologramLayer: { enabled: true, preset: 'holo-pro-v99' },
      smartSolarGridV99: { kWp: 12.5 },
    },
  };

  const { migrationInfo } = migrateProjectPayload(futureSave);
  assert.equal(migrationInfo.isFutureVersion, true);
  assert.ok(migrationInfo.preservedExtensionKeys.includes('futureHologramLayer'));

  const restored = parseProjectPayload(futureSave);
  assert.equal(restored.elements[0].quantumInsulationRating, 9.8);
  assert.deepEqual(restored.unknownExtensions.futureHologramLayer, { enabled: true, preset: 'holo-pro-v99' });

  // Round-trip save ulang tidak menghilangkan ekstensi masa depan
  const resaved = buildFullProjectPayload(restored);
  assert.equal(resaved.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.deepEqual(resaved.data.unknownExtensions.smartSolarGridV99, { kWp: 12.5 });
});

test('Renovation Ergonomics detects door-swing collision and < 1m clearance obstacle', () => {
  const els = [
    { id: 'd1', type: 'door', name: 'Pintu Kamar 1', levelId: 'L1', position: [0, 1.05, 0], dimensions: [0.9, 2.1, 0.1] },
    { id: 'd2', type: 'door', name: 'Pintu KM', levelId: 'L1', position: [0.8, 1.05, 0.2], dimensions: [0.8, 2.1, 0.1] },
    { id: 'f1', type: 'family', name: 'Lemari Pakaian', levelId: 'L1', position: [0.2, 0.9, 0.6], dimensions: [1.0, 2.0, 0.6] },
  ];
  const audit = auditRenovationErgonomics(els, [{ id: 'L1', elevation: 0 }]);
  assert.equal(audit.passed, false);
  assert.equal(audit.doorCollisions.length, 1);
  assert.ok(audit.clearanceViolations.length >= 1);
});

test('Industrial Contact Directory lookup works offline with country & specialty filtering', async () => {
  const all = await fetchPortalIndustrialDirectory();
  assert.ok(all.contacts.length >= 3);
  assert.ok(all.countries.includes('Indonesia'));

  const idDoors = await fetchPortalIndustrialDirectory({ country: 'Indonesia', specialty: 'Produsen Pintu' });
  assert.ok(idDoors.contacts.length >= 1);
  assert.equal(idDoors.contacts[0].country, 'Indonesia');
});
