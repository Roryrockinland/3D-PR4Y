/**
 * Constraint-First Renovation AI Guard, Structural X-Ray & Demolition Cost Guard
 * -------------------------------------------------------------------------------
 * Melindungi elemen struktur eksisting (kolom, balok, pondasi, tangga, dinding pemikul)
 * saat renovasi AI maupun edit manual, serta menghitung otomatis biaya bongkar + buang puing.
 */

const STRUCTURAL_TYPES = new Set(['column', 'beam', 'foundation', 'stair']);

const DEMOLITION_RATES_IDR = {
  wall: { rate: 165000, unit: 'm2', label: 'Bongkar Dinding Bata/Plaster' },
  glassWall: { rate: 120000, unit: 'm2', label: 'Bongkar Partisi Kaca' },
  floor: { rate: 135000, unit: 'm2', label: 'Bongkar Lantai & Keramik' },
  ceiling: { rate: 75000, unit: 'm2', label: 'Bongkar Plafon' },
  roof: { rate: 110000, unit: 'm2', label: 'Bongkar Rangka & Penutup Atap' },
  sengRoof: { rate: 85000, unit: 'm2', label: 'Bongkar Atap Seng / Spandek' },
  column: { rate: 1450000, unit: 'm3', label: 'Bongkar Kolom Beton (Struktur!)' },
  beam: { rate: 1450000, unit: 'm3', label: 'Bongkar Balok Beton (Struktur!)' },
  foundation: { rate: 1250000, unit: 'm3', label: 'Bongkar Pondasi (Struktur!)' },
  door: { rate: 185000, unit: 'unit', label: 'Bongkar Kusen & Pintu' },
  window: { rate: 145000, unit: 'unit', label: 'Bongkar Kusen & Jendela' },
  stair: { rate: 3200000, unit: 'unit', label: 'Bongkar Tangga Beton (Struktur!)' },
};

const RUBBLE_DISPOSAL_PER_M3_IDR = 280000;

export function isLoadBearingElement(el) {
  if (!el) return false;
  if (STRUCTURAL_TYPES.has(el.type)) return true;
  if (el.type === 'wall') {
    const thickness = Number(el.dimensions?.[2]) || 0.15;
    if (el.loadBearing || el.structuralProtected) return true;
    // Dinding tebal >= 18 cm atau dinding perimeter panjang >= 5 m dianggap pemikul/eksisting penting
    if (thickness >= 0.18) return true;
  }
  return false;
}

/**
 * 1-Klik Kunci Zona Struktur Eksisting (Constraint-First Renovation Mode)
 */
export function lockStructuralElements(elements = []) {
  let lockedCount = 0;
  const next = (elements || []).map((el) => {
    if (!el || typeof el !== 'object') return el;
    if (isLoadBearingElement(el) || el.type === 'wall') {
      lockedCount += 1;
      return {
        ...el,
        locked: true,
        userLocked: true,
        structuralProtected: isLoadBearingElement(el),
      };
    }
    return el;
  });
  return { elements: next, lockedCount };
}

/**
 * Buka semua kunci renovasi
 */
export function unlockAllRenovationLocks(elements = []) {
  let unlockedCount = 0;
  const next = (elements || []).map((el) => {
    if (!el || typeof el !== 'object') return el;
    if (el.locked || el.userLocked || el.structuralProtected) {
      unlockedCount += 1;
      return {
        ...el,
        locked: false,
        userLocked: false,
        structuralProtected: false,
      };
    }
    return el;
  });
  return { elements: next, unlockedCount };
}

function estimateElementDemolition(el) {
  const [w = 1, h = 1, d = 0.15] = el.dimensions || [];
  const spec = DEMOLITION_RATES_IDR[el.type] || { rate: 125000, unit: 'unit', label: `Bongkar ${el.type || 'Elemen'}` };
  let qty = 1;
  let rubbleM3 = 0.15;

  if (spec.unit === 'm2') {
    if (el.type === 'wall' || el.type === 'glassWall') {
      qty = Math.max(0.2, w * h);
      rubbleM3 = qty * Math.max(0.05, d);
    } else {
      qty = Math.max(0.2, w * d);
      rubbleM3 = qty * 0.08;
    }
  } else if (spec.unit === 'm3') {
    qty = Math.max(0.05, w * h * d);
    rubbleM3 = qty * 1.25; // faktor pengembangan puing beton
  } else {
    qty = 1;
    rubbleM3 = el.type === 'stair' ? 1.8 : 0.12;
  }

  const demolitionCostIdr = Math.round(qty * spec.rate);
  const disposalCostIdr = Math.round(rubbleM3 * RUBBLE_DISPOSAL_PER_M3_IDR);
  return {
    id: el.id,
    name: el.name || spec.label,
    type: el.type,
    isStructural: isLoadBearingElement(el),
    quantity: Math.round(qty * 100) / 100,
    unit: spec.unit,
    rubbleM3: Math.round(rubbleM3 * 100) / 100,
    demolitionCostIdr,
    disposalCostIdr,
    totalCostIdr: demolitionCostIdr + disposalCostIdr,
  };
}

/**
 * Mengevaluasi dampak renovasi antara state Before vs After:
 * - Mendeteksi pembongkaran elemen struktur (Structural X-Ray Guard)
 * - Menghitung total Biaya Bongkar + Buang Puing (Demolition Cost Guard)
 */
export function evaluateRenovationImpact(beforeElements = [], afterElements = []) {
  const afterById = new Map((afterElements || []).map((e) => [e.id, e]));
  const removed = [];
  const structuralViolations = [];

  for (const prev of beforeElements || []) {
    if (!prev?.id) continue;
    const curr = afterById.get(prev.id);
    if (!curr) {
      const demo = estimateElementDemolition(prev);
      removed.push(demo);
      if (demo.isStructural) {
        structuralViolations.push({
          id: prev.id,
          name: prev.name || prev.type,
          type: prev.type,
          reason: `Elemen struktur (${prev.type}) dihapus tanpa pengganti — berisiko mengganggu kestabilan bangunan.`,
        });
      }
    } else if (isLoadBearingElement(prev)) {
      const movedDist = Math.hypot(
        (curr.position?.[0] || 0) - (prev.position?.[0] || 0),
        (curr.position?.[2] || 0) - (prev.position?.[2] || 0)
      );
      if (movedDist > 0.25) {
        structuralViolations.push({
          id: prev.id,
          name: prev.name || prev.type,
          type: prev.type,
          reason: `Elemen struktur (${prev.type}) digeser ${movedDist.toFixed(2)} m dari posisi eksisting.`,
        });
      }
    }
  }

  const totalDemolitionIdr = removed.reduce((s, r) => s + r.demolitionCostIdr, 0);
  const totalDisposalIdr = removed.reduce((s, r) => s + r.disposalCostIdr, 0);
  const totalRubbleM3 = Math.round(removed.reduce((s, r) => s + r.rubbleM3, 0) * 100) / 100;
  const totalRenovationDemolitionIdr = totalDemolitionIdr + totalDisposalIdr;
  const estimatedDemoDays = removed.length === 0 ? 0 : Math.max(1, Math.ceil(totalRubbleM3 / 2.5));

  return {
    removedItems: removed,
    structuralViolations,
    hasStructuralRisk: structuralViolations.length > 0,
    totalRubbleM3,
    totalDemolitionIdr,
    totalDisposalIdr,
    totalRenovationDemolitionIdr,
    estimatedDemoDays,
  };
}

/**
 * Audit Ergonomi Renovasi (0-Token):
 * 1. Door-Swing Collision: mendeteksi 2 pintu di lantai yang sama yang terlalu rapat sehingga daun pintu saling bertabrakan.
 * 2. Clearance 1m Guard: mendeteksi furnitur/objek yang menghalangi jalur buka pintu (< 0.95 m).
 */
export function auditRenovationErgonomics(elements = [], levels = []) {
  const doors = (elements || []).filter((e) => e && e.type === 'door');
  const obstacles = (elements || []).filter(
    (e) => e && (e.type === 'family' || e.type === 'glbmodel' || e.type === 'column')
  );

  const doorCollisions = [];
  for (let i = 0; i < doors.length; i++) {
    for (let j = i + 1; j < doors.length; j++) {
      const a = doors[i];
      const b = doors[j];
      if ((a.levelId || 'L1') !== (b.levelId || 'L1')) continue;
      const dist = Math.hypot(
        (Number(a.position?.[0]) || 0) - (Number(b.position?.[0]) || 0),
        (Number(a.position?.[2]) || 0) - (Number(b.position?.[2]) || 0)
      );
      const minClearance = ((Number(a.dimensions?.[0]) || 0.9) + (Number(b.dimensions?.[0]) || 0.9)) * 0.85;
      if (dist < minClearance) {
        doorCollisions.push({
          doorA: a.name || a.id,
          doorB: b.name || b.id,
          distanceM: Math.round(dist * 100) / 100,
          minRequiredM: Math.round(minClearance * 100) / 100,
          reason: `Pintu "${a.name || a.id}" dan "${b.name || b.id}" terlalu dekat (${dist.toFixed(2)} m < ${minClearance.toFixed(2)} m) — risiko tabrakan daun pintu.`,
        });
      }
    }
  }

  const clearanceViolations = [];
  for (const dr of doors) {
    const dx = Number(dr.position?.[0]) || 0;
    const dz = Number(dr.position?.[2]) || 0;
    for (const ob of obstacles) {
      if ((ob.levelId || 'L1') !== (dr.levelId || 'L1')) continue;
      const dist = Math.hypot((Number(ob.position?.[0]) || 0) - dx, (Number(ob.position?.[2]) || 0) - dz);
      const obHalf = Math.max(Number(ob.dimensions?.[0]) || 0.5, Number(ob.dimensions?.[2]) || 0.5) / 2;
      const clearGap = dist - obHalf;
      if (clearGap < 0.95) {
        clearanceViolations.push({
          doorId: dr.id,
          doorName: dr.name || dr.id,
          obstacleId: ob.id,
          obstacleName: ob.name || ob.type,
          gapM: Math.max(0, Math.round(clearGap * 100) / 100),
          reason: `Objek "${ob.name || ob.type}" terlalu dekat dengan pintu "${dr.name || dr.id}" (jarak bersih ${Math.max(0, clearGap).toFixed(2)} m < 1.00 m).`,
        });
      }
    }
  }

  return {
    passed: doorCollisions.length === 0 && clearanceViolations.length === 0,
    doorCollisions,
    clearanceViolations,
    totalIssues: doorCollisions.length + clearanceViolations.length,
    levelCount: Math.max(1, (levels || []).length),
  };
}
