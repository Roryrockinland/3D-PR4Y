import { computeRoofFootprintArea, computeRoofAddonsTotalCost } from '../engine/roofGeometry';
import { computeStairMetrics } from '../engine/stairGeometry';
import { WALL_STYLES_META } from '../engine/curvedWallGeometry';
import { DOOR_3D_STYLES, WINDOW_3D_STYLES } from '../engine/sample3dCatalog';
import { CEILING_STYLES_META } from '../engine/ceilingGeometry';
import { computePoolMetrics } from '../engine/poolGeometry';
import { getStairwellCutoutsForSlab, computeStairwellVoidSpec } from '../engine/stairwellEngine';
import { isGlassWall, computeGlassWallMetrics } from '../engine/glassWallGeometry';
import { hasWallTopRailing, getWallRailingParams } from '../engine/wallRailingGeometry';
import { getFloorTileMeta, getFloorShapeMeta } from '../engine/floorTileStudio';
import { getMouldingMeta, computeMouldingPathLength } from '../engine/mouldingCatalog';
import {
  getElectricityMeta,
  getPvcPipeMeta,
  getPipeFittingMeta,
  CABLE_PRICE_PER_M,
  computeElementCableShareMeters,
} from '../engine/mepPropertyCatalog';
import { getSengRoofMeta, getRoofTrussMeta } from '../engine/sengRoofCatalog';
import { encodePr4yProjectBase64, PR4Y_EMBED_START, PR4Y_EMBED_END } from './projectEmbedCodec';

export function calculateElementQuantity(element, allElements, materials, families = [], levels = []) {
  const [w, h, d] = element.dimensions;
  const mat = materials[element.material] || materials.concrete || Object.values(materials)[0];
  const baseMatName = mat?.name || element.material || 'Material';

  if (element.type === 'glbmodel') {
    const unitPrice = element.pricePerUnit || 3500000;
    return {
      grossVolume: w * h * d,
      netVolume: w * h * d,
      deductedVolume: 0,
      area: w * d,
      length: w,
      unit: 'Unit',
      quantity: 1,
      unitPrice,
      totalCost: unitPrice,
      materialName: element.glbSource || 'Sample 3D GLB',
    };
  }

  if (element.type === 'moulding') {
    const mm = getMouldingMeta(element.mouldingStyle);
    const len = Array.isArray(element.mouldingPoints) ? computeMouldingPathLength(element.mouldingPoints) : Math.max(0.5, w);
    const totalCost = Math.round(len * mm.pricePerM);
    return {
      grossVolume: Number((len * (mm.widthMm / 1000) * (mm.heightMm / 1000)).toFixed(4)),
      netVolume: Number((len * (mm.widthMm / 1000) * (mm.heightMm / 1000)).toFixed(4)),
      deductedVolume: 0,
      area: Number((len * (mm.heightMm / 1000)).toFixed(2)),
      length: len,
      unit: "m'",
      quantity: len,
      unitPrice: mm.pricePerM,
      totalCost,
      materialName: `${mm.name} (${mm.scope === 'exterior' ? 'Exterior' : 'Interior'})`,
    };
  }

  if (element.type === 'electricity') {
    const em = getElectricityMeta(element.mepItemId);
    const cableMeters = computeElementCableShareMeters(element, allElements, levels);
    const cableCost = Math.round(cableMeters * CABLE_PRICE_PER_M);
    const extraGangs =
      element.mepItemId === 'elec_switch_socket'
        ? Math.max(0, (Number(element.switchGangs) || 1) - 1)
        : 0;
    const gangExtraCost = extraGangs * 35000;
    const gangLabel = extraGangs > 0 ? ` • ${extraGangs + 1} Tombol` : '';
    const cableLabel = cableMeters > 0 ? ` (+ Kabel ${cableMeters.toFixed(2)}m')` : '';
    return {
      grossVolume: Number((w * h * d).toFixed(4)),
      netVolume: Number((w * h * d).toFixed(4)),
      deductedVolume: 0,
      area: 0,
      length: cableMeters || w,
      cableMeters,
      cableCost,
      unit: 'unit',
      quantity: 1,
      unitPrice: em.pricePerUnit + gangExtraCost + cableCost,
      totalCost: em.pricePerUnit + gangExtraCost + cableCost,
      materialName: `ELECTRICITY • ${em.name}${gangLabel}${cableLabel}`,
    };
  }

  if (element.type === 'pvcPipe') {
    const pm = getPvcPipeMeta(element.mepItemId);
    const fm = getPipeFittingMeta(element.pipeFitting || 'straight');
    const len = pm.isVertical ? h : w;
    const baseCost = pm.pricePerM ? Math.round(len * pm.pricePerM + 25000) : pm.pricePerUnit;
    const totalCost = baseCost + (fm.extraCost || 0);
    const fittingLabel = fm.id !== 'straight' ? ` + ${fm.label}` : '';
    return {
      grossVolume: Number((w * h * d).toFixed(4)),
      netVolume: Number((w * h * d).toFixed(4)),
      deductedVolume: 0,
      area: 0,
      length: Number(len.toFixed(2)),
      unit: pm.pricePerM ? "m'" : 'unit',
      quantity: pm.pricePerM ? Number(len.toFixed(2)) : 1,
      unitPrice: pm.pricePerM || pm.pricePerUnit,
      totalCost,
      materialName: `PIPA PVC • ${pm.name}${fittingLabel}`,
    };
  }

  if (element.type === 'sengRoof' || (element.type === 'roof' && (element.roofCoveringType === 'seng' || element.tileStyle))) {
    const sm = getSengRoofMeta(element.roofCoveringType === 'seng' || element.type === 'sengRoof' ? element.sengStyle : element.tileStyle);
    const tm = getRoofTrussMeta(element.roofTrussType || 'baja_ringan');
    const pitchRad = ((Number(element.pitchDeg) || 26) * Math.PI) / 180;
    const areaM2 = Number(((w * d) / Math.max(0.5, Math.cos(pitchRad))).toFixed(2));
    const combinedUnit = sm.pricePerM2 + tm.pricePerM2;
    return {
      grossVolume: Number((areaM2 * 0.035).toFixed(4)),
      netVolume: Number((areaM2 * 0.035).toFixed(4)),
      deductedVolume: 0,
      area: areaM2,
      length: w,
      unit: 'm²',
      quantity: areaM2,
      unitPrice: combinedUnit,
      totalCost: Math.round(areaM2 * combinedUnit),
      materialName: `${sm.name} + ${tm.shortName}`,
    };
  }

  if (element.type === 'family') {
    const fam = families.find((f) => f.id === element.familyId);
    const unitPrice = fam?.pricePerUnit || 2500000;
    return {
      grossVolume: w * h * d,
      netVolume: w * h * d,
      deductedVolume: 0,
      area: w * d,
      length: w,
      unit: 'Unit',
      quantity: 1,
      unitPrice,
      totalCost: unitPrice,
      materialName: fam ? `Family: ${fam.name}` : 'Custom Family',
    };
  }

  if (element.type === 'room' || element.type === 'ceiling') {
    const grossArea =
      Array.isArray(element.corners) && element.corners.length === 4
        ? computeRoofFootprintArea(element.corners)
        : w * d;
    const voidArea =
      element.type === 'ceiling' && levels.length > 0
        ? getStairwellCutoutsForSlab(element, allElements, levels).reduce((s, c) => s + c.areaM2, 0)
        : 0;
    const area = Math.max(0, grossArea - voidArea);
    const baseUnitPrice = mat?.pricePerM2 || (element.type === 'room' ? 285000 : 145000);
    const ceilMeta = element.type === 'ceiling' ? CEILING_STYLES_META.find((m) => m.id === (element.ceilingStyle || 'drop_led')) : null;
    const mult = ceilMeta?.priceMultiplier || 1.0;
    const unitPrice = baseUnitPrice * mult;
    const dlExtra = element.type === 'ceiling' && element.hasDownlights !== false ? Math.max(4, Math.round(area / 6.5)) * 185000 : 0;
    return {
      grossVolume: w * h * d,
      netVolume: w * h * d,
      deductedVolume: 0,
      area,
      length: w,
      unit: 'm²',
      quantity: area,
      unitPrice,
      totalCost: area * unitPrice + dlExtra,
      materialName: ceilMeta ? `${baseMatName} (${ceilMeta.shortName})` : baseMatName,
    };
  }

  if (element.type === 'door' || element.type === 'window') {
    const area = w * h;
    const catList = element.type === 'door' ? DOOR_3D_STYLES : WINDOW_3D_STYLES;
    const styleKey = element.type === 'door' ? element.doorStyle : element.windowStyle;
    const styleMeta = catList.find((s) => s.id === styleKey);
    const unitPrice = styleMeta?.priceEstimate || mat?.pricePerUnit || (element.type === 'door' ? 2850000 : 1950000);
    return {
      grossVolume: w * h * d,
      netVolume: w * h * d,
      deductedVolume: 0,
      area,
      length: w,
      unit: 'Unit',
      quantity: 1,
      unitPrice,
      totalCost: unitPrice,
      materialName: styleMeta ? `${baseMatName} (${styleMeta.name.split('(')[0].trim()})` : baseMatName,
    };
  }

  if (isGlassWall(element)) {
    const hosted = allElements.filter((e) => e.hostId === element.id && (e.type === 'door' || e.type === 'window'));
    const gm = computeGlassWallMetrics(element, hosted);
    return {
      grossVolume: Number((w * h * d).toFixed(3)),
      netVolume: Number((gm.glassAreaM2 * d).toFixed(3)),
      deductedVolume: Number(Math.max(0, w * h * d - gm.glassAreaM2 * d).toFixed(3)),
      area: gm.glassAreaM2,
      length: gm.aluminumLinearM,
      unit: 'm²',
      quantity: gm.glassAreaM2,
      unitPrice: gm.params.systemSpec.pricePerM2,
      totalCost: gm.totalCost,
      materialName: `${gm.params.systemSpec.shortName} • Kaca ${gm.params.tintSpec.name} + Alum. ${gm.params.alumSpec.name} (${gm.aluminumLinearM} m')`,
    };
  }

  if (element.type === 'pool') {
    const pm = computePoolMetrics(element);
    return {
      grossVolume: pm.waterVolumeM3,
      netVolume: pm.waterVolumeM3,
      deductedVolume: 0,
      area: pm.areaM2,
      length: pm.length,
      unit: 'm²',
      quantity: pm.areaM2,
      unitPrice: pm.styleMeta.pricePerM2,
      totalCost: pm.estimatedCost,
      materialName: `Kolam ${pm.styleMeta.shortName} (${pm.waterLiters.toLocaleString('id-ID')} L)`,
    };
  }

  if (element.type === 'stair') {
    const metrics = levels.length > 0 ? computeStairMetrics(element, levels) : null;
    const totalSteps = metrics ? metrics.totalSteps : Math.max(10, Math.round(h / 0.18));
    const storiesCount = metrics ? metrics.storyPlans.length : Math.max(1, Math.round(h / 3.5));
    const flightW = element.stairWidth || 1.1;
    const treadD = element.treadDepth || 0.28;
    // Volume struktur anak tangga + pelat badan miring + bordes per lantai
    const stepVol = totalSteps * flightW * treadD * 0.16;
    const landingVol = storiesCount * w * Math.min(1.2, flightW) * 0.16;
    const grossVol = Number((stepVol + landingVol).toFixed(3));
    const unitPrice = mat?.pricePerM3 || 3250000;
    const railingLen = element.hasRailing !== false ? storiesCount * 5.2 : 0;
    const railingCost = railingLen * 550000;
    const ledCost = element.hasLed ? totalSteps * 135000 : 0;
    const vSpec = levels.length > 0 ? computeStairwellVoidSpec(element, levels) : null;
    const voidRailCost = vSpec && vSpec.enabled && vSpec.hasRailing ? storiesCount * (vSpec.width + vSpec.length * 1.5) * 620000 : 0;
    return {
      grossVolume: grossVol,
      netVolume: grossVol,
      deductedVolume: 0,
      area: w * d,
      length: railingLen,
      unit: 'm³',
      quantity: grossVol,
      unitPrice,
      totalCost: grossVol * unitPrice + railingCost + ledCost + voidRailCost,
      materialName: `${baseMatName} (${storiesCount} Lt, ${totalSteps} trap${element.hasRailing !== false ? ' + Railing' : ''}${element.hasLed ? ' + LED' : ''})`,
    };
  }

  if (element.type === 'pipe' || element.type === 'duct') {
    const length = Math.max(w, d);
    const crossSection = element.type === 'pipe' ? Math.PI * Math.pow(h / 2, 2) : h * Math.min(w, d);
    const vol = length * crossSection;
    const pricePerMeter = mat?.pricePerMeter || (element.type === 'pipe' ? 185000 : 420000);
    return {
      grossVolume: vol,
      netVolume: vol,
      deductedVolume: 0,
      area: length * h,
      length,
      unit: "m'",
      quantity: length,
      unitPrice: pricePerMeter,
      totalCost: length * pricePerMeter,
      materialName: baseMatName,
    };
  }

  let grossVolume =
    element.type === 'floor' && Array.isArray(element.corners) && element.corners.length === 4
      ? computeRoofFootprintArea(element.corners) * h
      : w * h * d;
  let addonsExtraCost = 0;

  if (element.type === 'roof') {
    const style = element.roofStyle || 'hip';
    const footprintArea =
      Array.isArray(element.corners) && element.corners.length === 4
        ? computeRoofFootprintArea(element.corners)
        : w * d;
    if (style === 'flat') {
      grossVolume = footprintArea * 0.22 + (w + d) * 2 * 0.15 * Math.max(0.25, h);
    } else if (style === 'dome') {
      const rAvg = (w + d) / 4;
      const domeSurface = 2 * Math.PI * rAvg * Math.max(rAvg * 0.6, h);
      grossVolume = domeSurface * 0.16;
    } else if (style === 'mansard' || style === 'gambrel') {
      grossVolume = footprintArea * 1.48 * 0.15;
    } else if (style === 'butterfly') {
      grossVolume = footprintArea * 1.18 * 0.15;
    } else {
      const pitchRad = ((element.pitchDeg ?? 28) * Math.PI) / 180;
      const slopeFactor = 1 / Math.max(0.4, Math.cos(pitchRad));
      const roofSurfaceArea = footprintArea * slopeFactor;
      grossVolume = roofSurfaceArea * 0.15;
    }
    addonsExtraCost = computeRoofAddonsTotalCost(element.roofAddons);
  }

  let deductedVolume = 0;
  if (element.type === 'floor' && levels.length > 0) {
    const cutouts = getStairwellCutoutsForSlab(element, allElements, levels);
    if (cutouts.length > 0) {
      deductedVolume = cutouts.reduce((s, c) => s + c.areaM2 * h, 0);
    }
  }

  if (element.type === 'wall') {
    const hosted = allElements.filter(
      (e) => e.hostId === element.id && (e.type === 'door' || e.type === 'window')
    );
    deductedVolume = hosted.reduce((sum, op) => {
      const [ow, oh] = op.dimensions;
      return sum + ow * oh * d;
    }, 0);
  }

  const wallMeta = element.type === 'wall' ? WALL_STYLES_META.find((m) => m.id === (element.wallStyle || 'straight')) : null;
  const wallFactor = wallMeta?.costFactor || 1.0;
  const netVolume = Math.max(0, grossVolume - deductedVolume);
  const unitPrice = (mat?.pricePerM3 || 1000000) * wallFactor;
  // Biaya finishing tambahan Acian Semen (+Rp 45.000/m2) atau Acian + Cat Warna (+Rp 85.000/m2)
  const surfaceAreaEst = element.type === 'wall' ? w * h * 2 : w * d;
  const finishExtraCost =
    element.finishMode === 'aci'
      ? surfaceAreaEst * 45000
      : element.finishMode === 'paint'
      ? surfaceAreaEst * 85000
      : 0;
  const finishSuffix =
    element.finishMode === 'aci'
      ? ' + Acian Semen'
      : element.finishMode === 'paint'
      ? ` + Acian & Cat (${element.customColor || 'Putih'})`
      : element.finishMode === 'pbr' && element.pbrTextureId
      ? ` + PBR (${element.pbrTextureId})`
      : '';
  const wallRailParams = element.type === 'wall' && hasWallTopRailing(element) ? getWallRailingParams(element) : null;
  const wallRailCost = wallRailParams ? wallRailParams.estimatedCost : 0;
  const wallRailSuffix = wallRailParams ? ` + Railing ${wallRailParams.styleSpec.shortName}` : '';
  const floorTileMeta = element.type === 'floor' && element.floorTileType ? getFloorTileMeta(element.floorTileType) : null;
  const floorTileArea = floorTileMeta ? Math.max(0, w * d - (deductedVolume / Math.max(0.05, h))) : 0;
  const floorTileCost = floorTileMeta ? Math.round(floorTileArea * floorTileMeta.pricePerM2) : 0;
  const floorTileSuffix = floorTileMeta
    ? ` + ${floorTileMeta.name} (${getFloorShapeMeta(element.floorTileShape || floorTileMeta.defaultShape).shortName})`
    : '';
  const totalCost = netVolume * unitPrice + addonsExtraCost + finishExtraCost + wallRailCost + floorTileCost;

  return {
    grossVolume,
    netVolume,
    deductedVolume,
    area: w * h,
    length: w,
    unit: 'm³',
    quantity: netVolume,
    unitPrice,
    totalCost,
    materialName: `${baseMatName}${addonsExtraCost > 0 ? ' + Aksesori Atap' : ''}${finishSuffix}${wallRailSuffix}${floorTileSuffix}`,
  };
}

export function generateRABSummary(elements, levels, materials, families = []) {
  const rows = elements.map((el) => {
    const lvl = levels.find((l) => l.id === el.levelId);
    const q = calculateElementQuantity(el, elements, materials, families, levels);
    return {
      id: el.id,
      name: el.name,
      type: el.type.toUpperCase(),
      levelName: lvl ? lvl.name : el.levelId,
      ...q,
    };
  });

  const grandTotal = rows.reduce((sum, r) => sum + r.totalCost, 0);
  const totalNetVolume = rows.reduce((sum, r) => (r.unit === 'm³' ? sum + r.netVolume : sum), 0);

  return { rows, grandTotal, totalNetVolume };
}

export function exportRABToCSV(elements, levels, materials, families = [], budgetConfig = null, fullState = null) {
  const { rows, grandTotal } = generateRABSummary(elements, levels, materials, families);
  const headers = [
    'ID',
    'Nama Elemen',
    'Kategori',
    'Level',
    'Material / Family',
    'Volume Bruto (m3)',
    'Potongan Bukaan (m3)',
    'Kuantitas Netto',
    'Satuan',
    'Harga Satuan (IDR)',
    'Total Biaya (IDR)',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.id,
        `"${r.name}"`,
        r.type,
        `"${r.levelName}"`,
        `"${r.materialName}"`,
        r.grossVolume.toFixed(3),
        r.deductedVolume.toFixed(3),
        r.quantity.toFixed(3),
        r.unit,
        Math.round(r.unitPrice),
        Math.round(r.totalCost),
      ].join(',')
    ),
    `TOTAL RAB,,,,,,,,,,${Math.round(grandTotal)}`,
  ];

  if (budgetConfig?.mode === 'capped') {
    const maxB = Math.round(Number(budgetConfig.maxBudget) || 0);
    lines.push(`PAGU ANGGARAN TERSEDIA,,,,,,,,,,${maxB}`);
    lines.push(`SISA ANGGARAN,,,,,,,,,,${maxB - Math.round(grandTotal)}`);
  }

  if (fullState) {
    const b64 = encodePr4yProjectBase64(fullState);
    if (b64) lines.push(`# ${PR4Y_EMBED_START}${b64}${PR4Y_EMBED_END}`);
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'RAB-3D-PR4Y-Schedule.csv';
  a.click();
  URL.revokeObjectURL(url);
}
