import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inferTemplateCategory,
  cloneBuiltProject,
  mergeTemplateCatalog,
} from '../src/utils/templateCatalogClient.js';

test('inferTemplateCategory classifies rumah, ruko, kos, gedung, komersial cleanly', () => {
  assert.equal(inferTemplateCategory({ id: 'ruko_3lt_5x12', name: 'Ruko 3 Lantai' }), 'ruko');
  assert.equal(inferTemplateCategory({ id: 'kos_8pintu', name: 'Kos Eksklusif 8 Pintu' }), 'kos');
  assert.equal(inferTemplateCategory({ id: 'kantor_2lt', name: 'Gedung Kantor 2 Lantai' }), 'gedung');
  assert.equal(inferTemplateCategory({ id: 'tipe_36', name: 'Rumah Minimalis 36' }), 'rumah');
  assert.equal(inferTemplateCategory({ category: 'komersial', name: 'Studio Foto' }), 'komersial');
});

test('mergeTemplateCatalog combines admin custom templates, overrides, hidden built-ins, and preserves client isolation', () => {
  const houseTemplates = [
    { id: 'tipe_30_60', name: 'Rumah 30/60', stories: 1, buildingAreaM2: 30, landAreaM2: 60 },
    { id: 'kos_eksklusif_8pintu', name: 'Kos 8 Pintu', stories: 2, buildingAreaM2: 168, landAreaM2: 140 },
  ];
  const commercialTemplates = [
    {
      id: 'ruko_komersial_3lt',
      name: 'Ruko Komersial 3 Lantai',
      stories: 3,
      areaM2: 180,
      build: () => ({ projectName: 'Ruko Komersial', levels: [{ id: 'L1' }], elements: [{ id: 'w1', type: 'wall' }] }),
    },
  ];
  const sharedAdminElements = [{ id: 'adm-w1', type: 'wall', position: [0, 1.5, 0] }];
  const remoteData = {
    customTemplates: [
      {
        id: 'tpl_admin_1',
        name: 'Gedung Klinik 2 Lantai',
        category: 'gedung',
        stories: 2,
        areaM2: 240,
        tier: 'FREE',
        enabled: true,
        projectPayload: {
          levels: [{ id: 'L1' }, { id: 'L2' }],
          elements: sharedAdminElements,
        },
      },
    ],
    overrides: {
      tipe_30_60: { hidden: true },
      ruko_komersial_3lt: { name: 'Ruko 3 Lt (Versi Admin Baru)', category: 'ruko' },
    },
  };

  const merged = mergeTemplateCatalog({
    houseTemplates,
    buildHouseTemplate: (id) => ({
      projectName: id,
      levels: [{ id: 'L1' }],
      elements: [{ id: 'h-w1', type: 'wall' }],
    }),
    commercialTemplates,
    remoteData,
  });

  // Hidden built-in excluded
  assert.equal(merged.some((t) => t.id === 'tipe_30_60'), false);
  // Admin custom present
  const klinik = merged.find((t) => t.id === 'tpl_admin_1');
  assert.ok(klinik);
  assert.equal(klinik.source, 'admin');
  assert.equal(klinik.category, 'gedung');
  // Override applied
  const ruko = merged.find((t) => t.id === 'ruko_komersial_3lt');
  assert.equal(ruko.name, 'Ruko 3 Lt (Versi Admin Baru)');

  // Client edit isolation: mutating cloned elements MUST NOT affect source admin template payload
  const built = klinik.build();
  built.elements[0].position[0] = 999;
  assert.equal(sharedAdminElements[0].position[0], 0);
  // cloneBuiltProject also produces independent copies
  const second = cloneBuiltProject(built);
  second.elements[0].position[0] = -55;
  assert.equal(built.elements[0].position[0], 999);
});
