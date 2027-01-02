/**
 * Wall Ceramic / Wainscot / Backsplash Calculator & Presets.
 * Reuses wall openings cutouts so net ceramic area & box count stay accurate.
 */

export const WALL_CERAMIC_PRESETS = [
  { id: 'half', label: 'Setengah (1.2 m)', startYM: 0, heightM: 1.2 },
  { id: 'mid', label: '1.5 m', startYM: 0, heightM: 1.5 },
  { id: 'shower', label: 'Shower (2.1 m)', startYM: 0, heightM: 2.1 },
  { id: 'full', label: 'Full Plafon', startYM: 0, heightM: 99 },
  { id: 'backsplash', label: 'Backsplash Dapur', startYM: 0.85, heightM: 0.65 },
];

export const WALL_CERAMIC_STYLES = [
  { id: 'mosaic_grid_white', label: 'Mosaic Grid Putih (Nat Gelap)', color: '#f8fafc', grout: '#1e293b', pricePerM2: 185000, boxM2: 1.0 },
  { id: 'subway_white', label: 'Subway Tile Putih', color: '#f1f5f9', grout: '#64748b', pricePerM2: 165000, boxM2: 1.0 },
  { id: 'terrazzo_warm', label: 'Terrazzo Hangat', color: '#efe6d8', grout: '#a8a29e', pricePerM2: 245000, boxM2: 1.08 },
  { id: 'marble_carrara', label: 'Marmer Carrara', color: '#e2e8f0', grout: '#94a3b8', pricePerM2: 310000, boxM2: 1.44 },
  { id: 'stone_andesit', label: 'Batu Alam Andesit', color: '#57534e', grout: '#292524', pricePerM2: 275000, boxM2: 1.0 },
];

export function computeWallCeramicRab(wall = {}, hostedOpenings = []) {
  const cfg = wall?.wallCeramic;
  if (!cfg?.enabled) {
    return { enabled: false, sides: 0, netAreaM2: 0, boxes: 0, trimMeters: 0, totalCostIdr: 0, items: [] };
  }
  const [wLen = 4, wH = 3.2] = Array.isArray(wall.dimensions) ? wall.dimensions : [4, 3.2];
  const startY = Math.max(0, Math.min(wH - 0.1, Number(cfg.startYM) || 0));
  const rawHeight = Number(cfg.heightM) || 1.2;
  const effHeight = Math.max(0.1, Math.min(wH - startY, rawHeight));
  const sideMode = cfg.side || 'front';
  const sides = sideMode === 'both' ? 2 : 1;

  // Subtract openings overlapping [startY .. startY + effHeight]
  let cutoutArea = 0;
  for (const op of hostedOpenings || []) {
    if (!op?.dimensions) continue;
    const ow = Number(op.dimensions[0]) || 0;
    const oh = Number(op.dimensions[1]) || 0;
    const opBot = Number(op.sillHeight ?? (op.type === 'window' ? 0.9 : 0));
    const opTop = opBot + oh;
    const ovBot = Math.max(startY, opBot);
    const ovTop = Math.min(startY + effHeight, opTop);
    if (ovTop > ovBot && ow > 0) cutoutArea += ow * (ovTop - ovBot);
  }

  const perSideArea = Math.max(0, wLen * effHeight - cutoutArea);
  const netAreaM2 = Math.round(perSideArea * sides * 100) / 100;
  const meta = WALL_CERAMIC_STYLES.find((s) => s.id === cfg.tileId) || WALL_CERAMIC_STYLES[0];
  const boxes = Math.max(1, Math.ceil((netAreaM2 * 1.1) / meta.boxM2));
  const showTrim = cfg.showTopTrim !== false && startY + effHeight < wH - 0.05;
  const trimMeters = showTrim ? Math.round(wLen * sides * 100) / 100 : 0;
  const laborCost = Math.round(netAreaM2 * 85000);
  const tileCost = Math.round(boxes * meta.boxM2 * meta.pricePerM2);
  const groutCost = Math.round(netAreaM2 * 24000);
  const trimCost = Math.round(trimMeters * 35000);

  return {
    enabled: true,
    sides,
    startYM: startY,
    heightM: effHeight,
    styleId: meta.id,
    styleLabel: meta.label,
    netAreaM2,
    boxes,
    trimMeters,
    totalCostIdr: tileCost + groutCost + trimCost + laborCost,
    items: [
      { name: `Keramik dinding ${meta.label} (+10% waste)`, qty: boxes, unit: 'dos', total: tileCost },
      { name: 'Semen perekat & nat keramik dinding', qty: netAreaM2, unit: 'm²', total: groutCost },
      ...(trimMeters > 0
        ? [{ name: 'List profil penutup atas keramik', qty: trimMeters, unit: 'm\'', total: trimCost }]
        : []),
      { name: 'Upah pasang keramik dinding', qty: netAreaM2, unit: 'm²', total: laborCost },
    ],
  };
}
