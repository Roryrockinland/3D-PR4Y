import { calculateElementQuantity, generateRABSummary } from '../utils/rabCalculator';

export const DEFAULT_MATERIALS = {
  // --- STRUKTUR (Lantai, Kolom, Balok, Pondasi) ---
  concrete: {
    name: 'Beton Bertulang K-300',
    category: 'structure',
    tier: 'premium',
    unitType: 'm3',
    color: '#94a3b8',
    pricePerM3: 1450000,
    pbrTextureId: 'beton_ekspos',
    fallbackPattern: 'concrete',
    textureRepeat: [2, 2],
  },
  concrete_k225: {
    name: 'Beton Struktural K-225',
    category: 'structure',
    tier: 'standard',
    unitType: 'm3',
    color: '#a1a1aa',
    pricePerM3: 1150000,
  },
  concrete_k175: {
    name: 'Beton Praktis K-175 (Ekonomis)',
    category: 'structure',
    tier: 'economy',
    unitType: 'm3',
    color: '#cbd5e1',
    pricePerM3: 880000,
  },

  // --- DINDING ---
  precast_wall: {
    name: 'Dinding Panel Beton Precast',
    category: 'wall',
    tier: 'premium',
    unitType: 'm3',
    color: '#64748b',
    pricePerM3: 1250000,
  },
  brick: {
    name: 'Dinding Bata Merah + Plester',
    category: 'wall',
    tier: 'standard',
    unitType: 'm3',
    color: '#c2410c',
    pricePerM3: 850000,
    pbrTextureId: 'bata_merah',
    fallbackPattern: 'brick',
    textureRepeat: [2, 2],
  },
  hebel: {
    name: 'Dinding Bata Ringan + Acian Semen',
    category: 'wall',
    tier: 'economy',
    unitType: 'm3',
    color: '#91979c',
    pbrTextureId: 'aci_semen',
    fallbackPattern: 'plaster',
    pricePerM3: 640000,
  },
  aci_plaster: {
    name: 'Dinding Plester Acian Semen Halus',
    category: 'wall',
    tier: 'standard',
    unitType: 'm3',
    color: '#91979c',
    pbrTextureId: 'aci_semen',
    fallbackPattern: 'plaster',
    pricePerM3: 760000,
  },
  gypsum: {
    name: 'Partisi Gypsum Double (Ekonomis)',
    category: 'wall',
    tier: 'economy',
    unitType: 'm3',
    color: '#f1f5f9',
    pricePerM3: 460000,
  },
  curtain_wall_glass: {
    name: 'Dinding Kaca Tempered 12mm + Aluminium',
    category: 'wall',
    tier: 'premium',
    unitType: 'm2',
    color: '#38bdf8',
    opacity: 0.42,
    pricePerM2: 1850000,
    pricePerM3: 15400000,
  },

  // --- PLAFON & FINISHING RUANG ---
  ceiling_gypsum: {
    name: 'Plafon Gypsum Rangka Hollow',
    category: 'ceiling',
    tier: 'standard',
    unitType: 'm2',
    color: '#f8fafc',
    pricePerM2: 145000,
    pricePerM3: 1450000,
  },
  ceiling_pvc: {
    name: 'Plafon PVC Anti Rayap (Ekonomis)',
    category: 'ceiling',
    tier: 'economy',
    unitType: 'm2',
    color: '#e0f2fe',
    pricePerM2: 115000,
    pricePerM3: 1150000,
  },
  room_granite: {
    name: 'Finishing Lantai Granit 60x60',
    category: 'room',
    tier: 'premium',
    unitType: 'm2',
    color: '#10b981',
    opacity: 0.25,
    pricePerM2: 285000,
  },
  room_ceramic: {
    name: 'Finishing Lantai Keramik 40x40 (Ekonomis)',
    category: 'room',
    tier: 'economy',
    unitType: 'm2',
    color: '#34d399',
    opacity: 0.25,
    pricePerM2: 165000,
  },

  // --- BUKAAN ---
  wood: {
    name: 'Pintu Kayu Jati Solid',
    category: 'door',
    tier: 'premium',
    unitType: 'unit',
    color: '#854d0e',
    pricePerM3: 2400000,
    pricePerUnit: 2850000,
    pbrTextureId: 'kayu_jati',
    fallbackPattern: 'wood',
    textureRepeat: [1, 1],
  },
  wood_hpl: {
    name: 'Pintu Engineering HPL (Ekonomis)',
    category: 'door',
    tier: 'economy',
    unitType: 'unit',
    color: '#a16207',
    pricePerM3: 1400000,
    pricePerUnit: 1350000,
  },
  glass: {
    name: 'Jendela Kaca Tempered 12mm',
    category: 'window',
    tier: 'premium',
    unitType: 'unit',
    color: '#38bdf8',
    pricePerM3: 3200000,
    pricePerUnit: 1950000,
    opacity: 0.45,
  },
  glass_alum: {
    name: 'Jendela Aluminium Kaca 5mm (Ekonomis)',
    category: 'window',
    tier: 'economy',
    unitType: 'unit',
    color: '#7dd3fc',
    pricePerM3: 1850000,
    pricePerUnit: 1050000,
    opacity: 0.45,
  },

  // --- ATAP ---
  roof_bitumen: {
    name: 'Atap Aspal Bitumen Premium',
    category: 'roof',
    tier: 'premium',
    unitType: 'm3',
    color: '#334155',
    pricePerM3: 1650000,
  },
  roofTile: {
    name: 'Atap Genteng Keramik',
    category: 'roof',
    tier: 'standard',
    unitType: 'm3',
    color: '#991b1b',
    pricePerM3: 1100000,
    pbrTextureId: 'genteng_terakota',
    fallbackPattern: 'roof',
    textureRepeat: [2, 2],
  },
  metalRoof: {
    name: 'Atap Spandek Zincalume (Ekonomis)',
    category: 'roof',
    tier: 'economy',
    unitType: 'm3',
    color: '#475569',
    pricePerM3: 680000,
  },

  // --- MEP ---
  pprPipe: {
    name: 'Pipa PPR Air Panas/Tekanan',
    category: 'pipe',
    tier: 'premium',
    unitType: 'meter',
    color: '#0284c7',
    pricePerMeter: 310000,
  },
  pvcPipe: {
    name: 'Pipa PVC AW 4" (Ekonomis)',
    category: 'pipe',
    tier: 'economy',
    unitType: 'meter',
    color: '#0ea5e9',
    pricePerMeter: 185000,
  },
  steelDuct: {
    name: 'Ducting BJLS HVAC',
    category: 'duct',
    tier: 'standard',
    unitType: 'meter',
    color: '#a855f7',
    pricePerMeter: 420000,
  },
  stair_concrete: {
    name: 'Tangga Beton Bertulang + Granit',
    category: 'stair',
    tier: 'standard',
    unitType: 'm3',
    color: '#cbd5e1',
    pricePerM3: 3250000,
    textureUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_diff_1k.jpg',
    pbrTextureId: 'beton_ekspos',
    fallbackPattern: 'concrete',
    textureRepeat: [2, 2],
  },
  stair_wood: {
    name: 'Tangga Kayu Jati / Merbau Solid',
    category: 'stair',
    tier: 'premium',
    unitType: 'm3',
    color: '#92400e',
    pricePerM3: 4850000,
    textureUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/hardwood2_diffuse.jpg',
    bumpUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/hardwood2_bump.jpg',
    pbrTextureId: 'kayu_jati',
    fallbackPattern: 'wood',
    textureRepeat: [1, 1],
  },
  pool_mosaic: {
    name: 'Kolam Renang Beton + Mozaik',
    category: 'pool',
    tier: 'standard',
    unitType: 'm2',
    color: '#0284c7',
    pricePerM2: 4650000,
    pricePerM3: 4650000,
  },
  stair_steel: {
    name: 'Tangga Baja IWF Minimalis (Ekonomis)',
    category: 'stair',
    tier: 'economy',
    unitType: 'm3',
    color: '#475569',
    pricePerM3: 2450000,
  },
};

export const ELEMENT_TYPE_TO_CATEGORY = {
  wall: 'wall',
  column: 'structure',
  beam: 'structure',
  foundation: 'structure',
  floor: 'structure',
  ceiling: 'ceiling',
  room: 'room',
  door: 'door',
  window: 'window',
  roof: 'roof',
  pipe: 'pipe',
  duct: 'duct',
  stair: 'stair',
  pool: 'pool',
};

export const SEGMENT_META = [
  { type: 'wall', label: 'Dinding', color: '#ea580c' },
  { type: 'floor', label: 'Pelat Lantai', color: '#94a3b8' },
  { type: 'ceiling', label: 'Plafon', color: '#e2e8f0' },
  { type: 'column', label: 'Kolom Struktur', color: '#64748b' },
  { type: 'beam', label: 'Balok Struktur', color: '#f59e0b' },
  { type: 'foundation', label: 'Pondasi Tapak', color: '#78716c' },
  { type: 'roof', label: 'Atap', color: '#dc2626' },
  { type: 'stair', label: 'Tangga', color: '#f59e0b' },
  { type: 'pool', label: 'Kolam Renang', color: '#06b6d4' },
  { type: 'door', label: 'Pintu', color: '#ca8a04' },
  { type: 'window', label: 'Jendela', color: '#38bdf8' },
  { type: 'room', label: 'Zona Ruangan', color: '#10b981' },
  { type: 'pipe', label: 'Pipa MEP', color: '#0ea5e9' },
  { type: 'duct', label: 'Duct HVAC', color: '#a855f7' },
  { type: 'family', label: 'Custom Family', color: '#818cf8' },
  { type: 'glbmodel', label: 'Sample 3D GLB', color: '#22d3ee' },
];

export function getMaterialPriceValue(mat) {
  if (!mat) return 0;
  if (mat.unitType === 'unit') return mat.pricePerUnit ?? 0;
  if (mat.unitType === 'meter') return mat.pricePerMeter ?? 0;
  if (mat.unitType === 'm2') return mat.pricePerM2 ?? 0;
  return mat.pricePerM3 ?? 0;
}

export function getSortedMaterialsForElementType(elementType, materials) {
  const cat = ELEMENT_TYPE_TO_CATEGORY[elementType];
  const entries = Object.entries(materials).filter(([, m]) => !cat || m.category === cat);
  const list = entries.length > 0 ? entries : Object.entries(materials);
  return list.sort((a, b) => getMaterialPriceValue(a[1]) - getMaterialPriceValue(b[1]));
}

export function evaluateBudgetStatus(elements, levels, materials, families, budgetConfig) {
  const { rows, grandTotal, totalNetVolume } = generateRABSummary(elements, levels, materials, families);

  const segmentBreakdown = SEGMENT_META.map((meta) => {
    const segRows = rows.filter((r) => r.type.toLowerCase() === meta.type);
    const totalCost = segRows.reduce((s, r) => s + r.totalCost, 0);
    const totalQty = segRows.reduce((s, r) => s + r.quantity, 0);
    const unit = segRows[0]?.unit || (meta.type === 'room' || meta.type === 'ceiling' ? 'm²' : 'm³');
    return {
      ...meta,
      count: segRows.length,
      totalCost,
      totalQty,
      unit,
    };
  });

  const isCapped = budgetConfig?.mode === 'capped';
  const maxBudget = isCapped ? Math.max(0, Number(budgetConfig.maxBudget) || 0) : null;
  const remaining = isCapped ? maxBudget - grandTotal : null;
  const usagePercent = isCapped && maxBudget > 0 ? (grandTotal / maxBudget) * 100 : 0;
  const isOverBudget = isCapped && grandTotal > maxBudget + 1;
  const isNearLimit = isCapped && !isOverBudget && usagePercent >= 85;

  return {
    totalCost: grandTotal,
    totalNetVolume,
    maxBudget,
    remaining,
    usagePercent,
    isCapped,
    isOverBudget,
    isNearLimit,
    segmentBreakdown,
    rows,
  };
}

export function checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig) {
  const { grandTotal } = generateRABSummary(nextElements, levels, materials, families);
  if (budgetConfig?.mode !== 'capped') {
    return { allowed: true, projectedTotal: grandTotal, excess: 0, remainingAfter: null };
  }
  const maxBudget = Math.max(0, Number(budgetConfig.maxBudget) || 0);
  const excess = Math.max(0, grandTotal - maxBudget);
  return {
    allowed: grandTotal <= maxBudget + 1,
    projectedTotal: grandTotal,
    excess,
    remainingAfter: maxBudget - grandTotal,
  };
}

export function pickAffordableMaterial(candidateElement, existingElements, levels, materials, families, budgetConfig) {
  const preferred = candidateElement.material;
  if (budgetConfig?.mode !== 'capped') {
    return { materialKey: preferred, downgraded: false, fitsBudget: true, projectedTotal: 0, excess: 0 };
  }

  const checkPref = checkBudgetAllowance([...existingElements, candidateElement], levels, materials, families, budgetConfig);
  if (checkPref.allowed) {
    return {
      materialKey: preferred,
      downgraded: false,
      fitsBudget: true,
      projectedTotal: checkPref.projectedTotal,
      excess: 0,
    };
  }

  if (!budgetConfig.autoDowngradeMaterial) {
    return {
      materialKey: preferred,
      downgraded: false,
      fitsBudget: false,
      projectedTotal: checkPref.projectedTotal,
      excess: checkPref.excess,
    };
  }

  const candidates = getSortedMaterialsForElementType(candidateElement.type, materials).reverse();
  for (const [matKey] of candidates) {
    const testEl = { ...candidateElement, material: matKey };
    const testCheck = checkBudgetAllowance([...existingElements, testEl], levels, materials, families, budgetConfig);
    if (testCheck.allowed) {
      return {
        materialKey: matKey,
        downgraded: matKey !== preferred,
        fitsBudget: true,
        projectedTotal: testCheck.projectedTotal,
        excess: 0,
      };
    }
  }

  const cheapestKey = getSortedMaterialsForElementType(candidateElement.type, materials)[0]?.[0] || preferred;
  const cheapestCheck = checkBudgetAllowance(
    [...existingElements, { ...candidateElement, material: cheapestKey }],
    levels,
    materials,
    families,
    budgetConfig
  );
  return {
    materialKey: cheapestKey,
    downgraded: cheapestKey !== preferred,
    fitsBudget: false,
    projectedTotal: cheapestCheck.projectedTotal,
    excess: cheapestCheck.excess,
  };
}

export function getMaterialAffordabilityMap(element, allElements, levels, materials, families, budgetConfig) {
  const map = {};
  const isCapped = budgetConfig?.mode === 'capped';
  const maxBudget = isCapped ? Math.max(0, Number(budgetConfig.maxBudget) || 0) : Infinity;

  const currentTotal = generateRABSummary(allElements, levels, materials, families).grandTotal;
  const currentElCost = calculateElementQuantity(element, allElements, materials, families, levels).totalCost;

  for (const [key] of Object.entries(materials)) {
    const testEl = { ...element, material: key };
    const newElCost = calculateElementQuantity(testEl, allElements, materials, families, levels).totalCost;
    const projectedTotal = currentTotal - currentElCost + newElCost;
    const deltaCost = newElCost - currentElCost;
    const affordable = !isCapped || projectedTotal <= maxBudget + 1 || key === element.material;
    map[key] = {
      affordable,
      projectedTotal,
      deltaCost,
      excess: Math.max(0, projectedTotal - maxBudget),
    };
  }
  return map;
}

export function optimizeElementsToBudget(elements, levels, materials, families, maxBudget) {
  let working = elements.map((e) => ({ ...e }));
  const initialTotal = generateRABSummary(working, levels, materials, families).grandTotal;

  if (initialTotal <= maxBudget) {
    return { optimizedElements: working, initialTotal, finalTotal: initialTotal, changedCount: 0, fitsBudget: true };
  }

  let changedCount = 0;
  const scoredIndices = working
    .map((el, idx) => ({
      idx,
      cost: calculateElementQuantity(el, working, materials, families, levels).totalCost,
    }))
    .sort((a, b) => b.cost - a.cost);

  for (const { idx } of scoredIndices) {
    const currentTotal = generateRABSummary(working, levels, materials, families).grandTotal;
    if (currentTotal <= maxBudget) break;

    const el = working[idx];
    if (el.type === 'family') continue;

    const sortedMats = getSortedMaterialsForElementType(el.type, materials);
    if (sortedMats.length === 0) continue;

    const cheapestKey = sortedMats[0][0];
    if (el.material !== cheapestKey) {
      working[idx] = { ...el, material: cheapestKey };
      changedCount++;
    }
  }

  const finalTotal = generateRABSummary(working, levels, materials, families).grandTotal;
  return {
    optimizedElements: working,
    initialTotal,
    finalTotal,
    changedCount,
    fitsBudget: finalTotal <= maxBudget + 1,
  };
}
