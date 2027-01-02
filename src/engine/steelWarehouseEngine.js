/**
 * Parametric Steel Warehouse / Portal Baja WF Generator (Gelombang 3 foundation!).
 * Ultra-low-token approach: changing span/portals/height rebuilds the ENTIRE structure locally in 0 tokens
 * and computes exact steel tonnage (kg/ton) + paint surface area (m²).
 */

export const WF_PROFILES = [
  { id: 'WF200x100', label: 'WF 200×100×5.5×8', kgPerM: 21.3, paintM2PerM: 0.78, h: 0.2, w: 0.1 },
  { id: 'WF250x125', label: 'WF 250×125×6×9', kgPerM: 29.6, paintM2PerM: 0.98, h: 0.25, w: 0.125 },
  { id: 'WF300x150', label: 'WF 300×150×6.5×9', kgPerM: 36.7, paintM2PerM: 1.18, h: 0.3, w: 0.15 },
];

export function buildSteelWarehouseSpec({
  spanM = 14,
  portalCount = 4,
  portalSpacingM = 4.6,
  columnHeightM = 7.0,
  roofPitchDeg = 14,
  columnProfileId = 'WF300x150',
  rafterProfileId = 'WF250x125',
} = {}) {
  const span = Math.max(6, Math.min(40, Number(spanM) || 14));
  const portals = Math.max(2, Math.min(16, Math.round(Number(portalCount) || 4)));
  const spacing = Math.max(3, Math.min(8, Number(portalSpacingM) || 4.6));
  const colH = Math.max(3.5, Math.min(14, Number(columnHeightM) || 7));
  const pitch = Math.max(5, Math.min(30, Number(roofPitchDeg) || 14));
  const totalLen = spacing * (portals - 1);
  const rise = (span * 0.5) * Math.tan((pitch * Math.PI) / 180);
  const rafterLen = Math.hypot(span * 0.5, rise);

  const colMeta = WF_PROFILES.find((p) => p.id === columnProfileId) || WF_PROFILES[2];
  const rafMeta = WF_PROFILES.find((p) => p.id === rafterProfileId) || WF_PROFILES[1];

  const colCount = portals * 2;
  const rafterCount = portals * 2;
  const gordingLinesPerSide = Math.max(4, Math.ceil(rafterLen / 1.3));
  const gordingCount = gordingLinesPerSide * 2 * (portals - 1);

  const colTotalM = colCount * colH;
  const rafTotalM = rafterCount * rafterLen;
  const gordTotalM = gordingCount * spacing;

  const totalSteelKg = Math.round(colTotalM * colMeta.kgPerM + rafTotalM * rafMeta.kgPerM + gordTotalM * 4.8);
  const totalPaintM2 = Math.round((colTotalM * colMeta.paintM2PerM + rafTotalM * rafMeta.paintM2PerM + gordTotalM * 0.44) * 10) / 10;

  // Ready-to-insert 3D-PR4Y BIM elements
  const elements = [];
  for (let i = 0; i < portals; i++) {
    const z = -totalLen * 0.5 + i * spacing;
    for (const side of [-1, 1]) {
      elements.push({
        id: `wf-col-${i}-${side < 0 ? 'l' : 'r'}`,
        type: 'column',
        name: `Kolom ${colMeta.id} #${i + 1}`,
        levelId: 'L1',
        position: [side * span * 0.5, colH * 0.5, z],
        dimensions: [colMeta.w, colH, colMeta.h],
        rotation: [0, 0, 0],
        material: 'steel',
        steelRole: 'column_wf',
      });
    }
    elements.push({
      id: `wf-beam-${i}`,
      type: 'beam',
      name: `Rafter Portal ${rafMeta.id} #${i + 1}`,
      levelId: 'L1',
      position: [0, colH + rise * 0.5, z],
      dimensions: [span, rafMeta.h, rafMeta.w],
      rotation: [0, 0, 0],
      material: 'steel',
      steelRole: 'rafter_wf',
    });
  }

  return {
    summary: {
      spanM: span,
      totalLengthM: Math.round(totalLen * 100) / 100,
      portalCount: portals,
      columnHeightM: colH,
      roofPitchDeg: pitch,
      columnCount: colCount,
      rafterCount,
      gordingCount,
      totalSteelKg,
      totalSteelTon: Math.round((totalSteelKg / 1000) * 100) / 100,
      totalPaintM2,
      estimatedRabIdr: Math.round(totalSteelKg * 34500),
    },
    elements,
  };
}
