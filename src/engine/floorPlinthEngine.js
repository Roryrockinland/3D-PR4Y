/**
 * Raised Floor / Peil / Plinth ("Tembok Tidur") & Split-Level Elevation Engine.
 * Supports 2-layer relative elevations: basePeilCm (whole building) + zoneOffsetCm (per room/terrace).
 */

export const PEIL_PRESETS = [
  { id: 'flat', label: 'Ratakan (±0 cm)', cm: 0 },
  { id: 'terrace', label: 'Teras (+20 cm)', cm: 20 },
  { id: 'flood_safe', label: 'Bebas Banjir (+50 cm)', cm: 50 },
  { id: 'raised', label: 'Panggung / Split (+100 cm)', cm: 100 },
];

export const PLINTH_FINISHES = [
  { id: 'acian', label: 'Acian / Cat Dinding', color: '#cbd5e1', pricePerM2: 95000 },
  { id: 'batu_alam', label: 'Batu Alam Andesit / Templek', color: '#57534e', pricePerM2: 285000 },
  { id: 'beton_ekspos', label: 'Beton Ekspos', color: '#94a3b8', pricePerM2: 145000 },
];

export function resolveEffectiveElevationM(basePeilCm = 0, zoneOffsetCm = 0) {
  return ((Number(basePeilCm) || 0) + (Number(zoneOffsetCm) || 0)) / 100;
}

export function computeFloorPlinthMetrics(element = {}, basePeilCm = 0) {
  const [w = 4, slabThick = 0.16, d = 4] = Array.isArray(element.dimensions) ? element.dimensions : [4, 0.16, 4];
  const zoneOffsetCm = Number(element.zoneOffsetCm) || 0;
  const effectivePeilM = Math.max(0, resolveEffectiveElevationM(basePeilCm, zoneOffsetCm));
  const plinthEnabled = Boolean(element.plinthEnabled && effectivePeilM > 0.04);
  const plinthHeightM = plinthEnabled ? Math.max(0, effectivePeilM - slabThick * 0.5) : 0;

  const finishMeta = PLINTH_FINISHES.find((f) => f.id === element.plinthFinish) || PLINTH_FINISHES[0];
  const areaM2 = Math.max(0, w * d);
  const perimeterM = Math.max(0, (w + d) * 2);

  // Volumes for Indonesian RAB (urugan tanah/sirtu, pasir urug + rabat, batu alam pinggir)
  const uruganVolM3 = plinthEnabled ? Math.round(areaM2 * Math.max(0, plinthHeightM - 0.1) * 100) / 100 : 0;
  const rabatVolM3 = plinthEnabled ? Math.round(areaM2 * 0.1 * 100) / 100 : 0;
  const edgeFinishAreaM2 = plinthEnabled ? Math.round(perimeterM * plinthHeightM * 100) / 100 : 0;

  // Auto-step suggestion when elevation delta >= 15 cm
  const stepCount = effectivePeilM >= 0.15 ? Math.max(1, Math.min(8, Math.round(effectivePeilM / 0.18))) : 0;
  const stepRiseM = stepCount > 0 ? effectivePeilM / stepCount : 0;

  const uruganCostIdr = Math.round(uruganVolM3 * 220000);
  const rabatCostIdr = Math.round(rabatVolM3 * 950000);
  const edgeCostIdr = Math.round(edgeFinishAreaM2 * finishMeta.pricePerM2);

  return {
    plinthEnabled,
    effectivePeilM,
    plinthHeightM,
    finishId: finishMeta.id,
    finishColor: finishMeta.color,
    areaM2,
    perimeterM,
    stepCount,
    stepRiseM,
    uruganVolM3,
    rabatVolM3,
    edgeFinishAreaM2,
    totalCostIdr: uruganCostIdr + rabatCostIdr + edgeCostIdr,
    rabItems: plinthEnabled
      ? [
          { name: 'Urugan tanah / sirtu bawah lantai', qty: uruganVolM3, unit: 'm³', total: uruganCostIdr },
          { name: 'Pasir urug & rabat beton (10 cm)', qty: rabatVolM3, unit: 'm³', total: rabatCostIdr },
          { name: `Finishing sisi plinth (${finishMeta.label})`, qty: edgeFinishAreaM2, unit: 'm²', total: edgeCostIdr },
        ]
      : [],
  };
}
