import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./extless-loader.mjs', import.meta.url);

const { summarizeProjectMaterialNeeds, buildSupplierRfqPayload } = await import('../src/utils/rfqBuilder.js');
const { buildWhiteLabelAuditHtml } = await import('../src/utils/tahap8AuditPdfExporter.js');
const { buildProjectSnapshotPayload } = await import('../src/enterprise/bridgeProtocol.js');

test('Tahap 8 RFQ 1-Klik builds accurate material summary & WhatsApp/Email links', () => {
  const elements = [
    { id: 'w1', type: 'wall', dimensions: [5, 3, 0.15] },
    { id: 'd1', type: 'door', dimensions: [0.9, 2.1, 0.1] },
    { id: 'd2', type: 'door', dimensions: [0.8, 2.1, 0.1] },
    { id: 'win1', type: 'window', dimensions: [1.5, 1.2, 0.1] },
    { id: 'c1', type: 'column', dimensions: [0.3, 3, 0.3] },
    { id: 'f1', type: 'floor', dimensions: [6, 0.15, 8] },
  ];
  const summary = summarizeProjectMaterialNeeds(elements, [{ id: 'L1' }, { id: 'L2' }]);
  assert.equal(summary.doorCount, 2);
  assert.equal(summary.windowCount, 1);
  assert.equal(summary.glassAreaM2, 1.8);
  assert.equal(summary.floorAreaM2, 48);

  const rfq = buildSupplierRfqPayload({
    company: {
      companyName: 'PT Pintu Nusantara',
      specialty: 'Produsen Pintu',
      phone: '0812-3456-7890',
      email: 'sales@pintunusantara.co.id',
    },
    projectName: 'Villa Tropis Wonosobo',
    elements,
    levels: [{ id: 'L1' }, { id: 'L2' }],
    rabTotal: 450000000,
    companySender: 'PT Rory Konstruksi',
  });

  assert.ok(rfq.whatsappUrl.includes('6281234567890?text='));
  assert.ok(rfq.mailtoUrl.startsWith('mailto:sales%40pintunusantara.co.id?'));
  assert.ok(rfq.message.includes('2 Pintu'));
  assert.ok(rfq.message.includes('PT Rory Konstruksi'));
});

test('Tahap 8 White-Label Audit PDF embeds Enterprise license branding & metrics cleanly', () => {
  const html = buildWhiteLabelAuditHtml({
    title: 'Addendum Visual Revision Diff',
    projectName: 'Kantor Cabang Semarang',
    licenseInfo: {
      companyName: 'PT Arsitek Mandiri',
      edition: 'Enterprise Studio',
      contactInfo: '024-777888',
      welcomeMessage: 'Standar Mutu ISO 9001',
    },
    metrics: [{ label: 'Delta RAB', value: '+Rp12.500.000' }],
    sections: [{ heading: 'Penambahan', items: ['Dinding Partisi Ruang Rapat'] }],
  });

  assert.ok(html.includes('ENTERPRISE WHITE-LABEL'));
  assert.ok(html.includes('PT Arsitek Mandiri'));
  assert.ok(html.includes('024-777888'));
  assert.ok(html.includes('Dinding Partisi Ruang Rapat'));
});

test('Tahap 8 Bridge Protocol syncs revisionOverlayById, renovationOverlayById & comfortSummary to Enterprise WebGPU', () => {
  const payload = buildProjectSnapshotPayload({
    elements: [
      { id: 'col_1', type: 'column', locked: true, dimensions: [0.3, 3, 0.3] },
      { id: 'wall_old', type: 'wall', renovationRole: 'demolish', dimensions: [3, 3, 0.15] },
      { id: 'wall_new', type: 'wall', dimensions: [4, 3, 0.15] },
    ],
    levels: [{ id: 'L1', elevation: 0, height: 3 }],
    materials: {},
    families: [],
    enterpriseOverlay: {
      revisionOverlayById: { wall_new: '#22c55e' },
      comfortSummary: { comfortScore: 86, thermalGrade: 'A', lockedCount: 1 },
    },
  });

  assert.equal(payload.revisionOverlayById.wall_new, '#22c55e');
  assert.equal(payload.renovationOverlayById.col_1.status, 'locked');
  assert.equal(payload.renovationOverlayById.wall_old.status, 'demolish');
  assert.equal(payload.comfortSummary.comfortScore, 86);
});
