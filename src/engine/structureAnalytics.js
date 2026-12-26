/**
 * Pure structural analytics & preliminary Bar Bending Schedule (BBS) engine
 * for Cinema V-Ray "Struktur" workspace (inspired by structural BIM workflow).
 *
 * IMPORTANT: Values are INDICATIVE PRELIMINARY ESTIMATES based on typical SNI 2847:2019
 * reinforcement ratios & tributary gravity loads — NOT a certified FEA/seismic solver.
 */

export const STRUCTURAL_TYPES = new Set(['column', 'beam', 'foundation', 'floor']);

export const VRAY_FACADE_PRESETS = {
  original: {
    id: 'original',
    label: 'Asli',
    wallColor: null,
    roofColor: null,
    trimColor: null,
    colColor: null,
    mood: null,
  },
  classic_ivory: {
    id: 'classic_ivory',
    label: 'Klasik Gading',
    wallColor: '#f3ede0',
    roofColor: '#2d333e',
    trimColor: '#e5dcc8',
    colColor: '#ece4d2',
    mood: 'daylight',
  },
  paris: {
    id: 'paris',
    label: 'Paris',
    wallColor: '#e8e5df',
    roofColor: '#2e3a4a',
    trimColor: '#f4f2ec',
    colColor: '#dcd8cf',
    mood: 'daylight',
  },
  monochrome: {
    id: 'monochrome',
    label: 'Monokrom',
    wallColor: '#d9dde3',
    roofColor: '#232830',
    trimColor: '#eef1f5',
    colColor: '#9aa3b0',
    mood: 'daylight',
  },
  warm: {
    id: 'warm',
    label: 'Hangat',
    wallColor: '#eadbc6',
    roofColor: '#6f3723',
    trimColor: '#f4e9d8',
    colColor: '#cbb69a',
    mood: 'golden',
  },
};

const STEEL_RATIO_KG_PER_M3 = {
  column: 145,
  beam: 125,
  foundation: 110,
  floor: 95,
};

const MAIN_BAR_SPEC = {
  column: { dia: 16, stirrup: 8, count: 6, hookLabel: 'sengkang tertutup kait 135°' },
  beam: { dia: 13, stirrup: 8, count: 4, hookLabel: 'sisi torsi, kait 90° ke kolom' },
  foundation: { dia: 13, stirrup: 10, count: 8, hookLabel: 'besi bawah menerus, kait 90°' },
  floor: { dia: 10, stirrup: 8, count: 6, hookLabel: 'wiremesh / tulangan dua arah' },
};

const UNIT_WEIGHT_KG_PER_M = {
  8: 0.395,
  10: 0.617,
  12: 0.888,
  13: 1.042,
  16: 1.578,
  19: 2.226,
};

export function getRatioHeatColor(ratio = 0.5) {
  const r = Math.max(0, Math.min(1.2, Number(ratio) || 0));
  if (r < 0.5) return '#22c55e'; // Hijau aman (< 0.50)
  if (r < 0.8) return '#eab308'; // Kuning sedang (0.50 - 0.80)
  if (r < 0.9) return '#f97316'; // Oranye tinggi (0.80 - 0.90)
  return '#ef4444'; // Merah kritis (> 0.90)
}

export function getElementVolumeM3(el) {
  if (!el?.dimensions) return 0;
  const w = Math.max(0.02, Number(el.dimensions[0]) || 0);
  const h = Math.max(0.02, Number(el.dimensions[1]) || 0);
  const d = Math.max(0.02, Number(el.dimensions[2]) || 0);
  return w * h * d;
}

/**
 * Estimates indicative demand/capacity ratio (0.25 .. 0.96) per structural element
 * using elevation level rank (lower columns carry more stories) & span/slenderness.
 */
export function computeIndicativeRatios(elements = [], levels = []) {
  const sorted = [...(levels || [])].sort((a, b) => (a.elevation ?? 0) - (b.elevation ?? 0));
  const totalLevels = Math.max(1, sorted.length);
  const rankMap = new Map(sorted.map((l, i) => [l.id, i]));
  const ratioMap = {};

  for (const el of elements) {
    if (!el || !STRUCTURAL_TYPES.has(el.type)) continue;
    const rank = rankMap.get(el.levelId) ?? 0;
    const storiesAbove = Math.max(1, totalLevels - rank);
    const [w = 0.2, h = 0.2, d = 0.2] = (el.dimensions || []).map((v) => Math.max(0.05, Number(v) || 0.2));

    let ratio = 0.42;
    if (el.type === 'column') {
      const area = Math.max(0.02, w * d);
      const slenderness = Math.min(0.25, h / Math.max(0.15, Math.min(w, d)) * 0.014);
      ratio = 0.28 + storiesAbove * 0.14 + (0.04 / Math.sqrt(area)) * 0.45 + slenderness;
    } else if (el.type === 'beam') {
      const span = Math.max(w, d);
      const depth = Math.max(0.15, h);
      ratio = 0.30 + (span / depth) * 0.032;
    } else if (el.type === 'foundation') {
      const footprint = Math.max(0.25, w * d);
      ratio = 0.36 + storiesAbove * 0.15 + (0.65 / Math.sqrt(footprint)) * 0.16;
    } else if (el.type === 'floor') {
      const span = Math.max(w, d);
      const thickness = Math.max(0.08, h);
      ratio = 0.26 + (span / (thickness * 35)) * 0.28;
    }

    // Clamp deterministically so heatmap cleanly spans green -> yellow -> orange
    ratioMap[el.id] = Number(Math.max(0.24, Math.min(0.95, ratio)).toFixed(2));
  }
  return ratioMap;
}

export function computeStructureSummaryAndBBS(elements = [], levels = []) {
  const counts = { column: 0, beam: 0, foundation: 0, floor: 0 };
  const concreteByType = { column: 0, beam: 0, foundation: 0, floor: 0 };
  const steelByType = { column: 0, beam: 0, foundation: 0, floor: 0 };
  const bbsRows = [];
  const ratioMap = computeIndicativeRatios(elements, levels);

  let totalConcreteM3 = 0;
  let totalSteelKg = 0;
  let maxRatio = 0;
  let maxRatioEl = null;

  const bucket = { green: 0, yellow: 0, orange: 0, red: 0 };

  for (const el of elements) {
    if (!el || !STRUCTURAL_TYPES.has(el.type)) continue;
    const vol = getElementVolumeM3(el);
    const kg = vol * (STEEL_RATIO_KG_PER_M3[el.type] || 110);
    counts[el.type] += 1;
    concreteByType[el.type] += vol;
    steelByType[el.type] += kg;
    totalConcreteM3 += vol;
    totalSteelKg += kg;

    const r = ratioMap[el.id] ?? 0.45;
    if (r < 0.5) bucket.green += 1;
    else if (r < 0.8) bucket.yellow += 1;
    else if (r < 0.9) bucket.orange += 1;
    else bucket.red += 1;

    if (r > maxRatio) {
      maxRatio = r;
      maxRatioEl = el;
    }

    const spec = MAIN_BAR_SPEC[el.type] || MAIN_BAR_SPEC.beam;
    const [w = 0.2, h = 0.3, d = 0.2] = (el.dimensions || []).map((v) => Math.max(0.05, Number(v) || 0.2));
    const mainLenMm = Math.round(
      el.type === 'column'
        ? (h + 0.45) * 1000
        : el.type === 'beam'
        ? (Math.max(w, d) + 0.55) * 1000
        : (Math.max(w, d) + 0.35) * 1000
    );
    const unitW = UNIT_WEIGHT_KG_PER_M[spec.dia] || 1.042;
    const mainKg = (mainLenMm / 1000) * spec.count * unitW;
    const stirrupCount = Math.max(
      4,
      Math.round((el.type === 'column' ? h : Math.max(w, d)) / 0.15)
    );
    const codePrefix =
      el.type === 'column' ? 'K' : el.type === 'beam' ? 'B' : el.type === 'foundation' ? 'P' : 'S';

    bbsRows.push({
      id: el.id,
      code: `${codePrefix}-${counts[el.type].toString().padStart(2, '0')}`,
      element: el.name || el.type.toUpperCase(),
      type: el.type,
      levelId: el.levelId || 'L1',
      dia: `D${spec.dia}`,
      qty: spec.count,
      cutLengthMm: mainLenMm,
      stirrup: `Ø${spec.stirrup}-${stirrupCount}`,
      steelKg: Number(Math.max(mainKg, kg * 0.72).toFixed(1)),
      concreteM3: Number(vol.toFixed(2)),
      ratio: r,
      note: spec.hookLabel,
    });
  }

  const steelRatioKgM3 = totalConcreteM3 > 0.001 ? totalSteelKg / totalConcreteM3 : 0;

  return {
    counts,
    concreteByType,
    steelByType,
    totalConcreteM3: Number(totalConcreteM3.toFixed(2)),
    totalSteelKg: Math.round(totalSteelKg),
    steelRatioKgM3: Math.round(steelRatioKgM3),
    maxRatio: Number(maxRatio.toFixed(2)),
    maxRatioElement: maxRatioEl,
    ratioMap,
    bucket,
    bbsRows,
    totalStructuralCount: counts.column + counts.beam + counts.foundation + counts.floor,
  };
}

export function exportBbsCsv(bbsRows = [], projectName = '3d-pr4y') {
  const header = [
    'Kode',
    'Elemen',
    'Tipe',
    'Lantai',
    'Diameter Utama',
    'Jumlah Batang',
    'Panjang Potong (mm)',
    'Sengkang / Jarak',
    'Estimasi Besi (kg)',
    'Volume Beton (m3)',
    'Rasio Indikatif',
    'Catatan Kait',
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.map(esc).join(','),
    ...bbsRows.map((row) =>
      [
        row.code,
        row.element,
        row.type,
        row.levelId,
        row.dia,
        row.qty,
        row.cutLengthMm,
        row.stirrup,
        row.steelKg,
        row.concreteM3,
        row.ratio,
        row.note,
      ]
        .map(esc)
        .join(',')
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slug = String(projectName).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-bbs-draft.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
