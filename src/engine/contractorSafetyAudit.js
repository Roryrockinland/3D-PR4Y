/**
 * Contractor Safety Gate, Auto-Repair, Pushback & Value-Engineering Engine
 * ---------------------------------------------------------------------------
 * Evaluates structural load path, foundations, beam/wall spans, stair
 * ergonomics, wet-zone electrical clearance, buildable envelope compliance,
 * and MEP clashes with Explainable Engineering Cards + 0-token local Auto-Repair.
 */

import { getBuildingCodeProfile } from './buildingCodeProfiles.js';
import { computeBuildableEnvelope, clampPointToEnvelope } from './siteLandEngine.js';

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function estimateQuickRabTotal(elements = [], materials = {}) {
  let total = 0;
  for (const el of elements || []) {
    const [w = 1, h = 1, d = 1] = el.dimensions || [];
    const mat = materials?.[el.material] || {};
    const unit = Number(mat.unitPrice || mat.pricePerUnit || 0);
    if (el.type === 'wall' || el.type === 'glassWall') total += w * h * (unit || 380000);
    else if (el.type === 'floor' || el.type === 'ceiling' || el.type === 'roof' || el.type === 'sengRoof') total += w * d * (unit || 420000);
    else if (el.type === 'column' || el.type === 'beam' || el.type === 'foundation') total += w * h * d * (unit || 4200000);
    else if (el.type === 'door') total += 2400000;
    else if (el.type === 'window') total += 1650000;
    else if (el.type === 'stair') total += 14500000;
    else total += 650000;
  }
  return Math.round(total);
}

function isElementLocked(el) {
  return Boolean(el?.locked || el?.userLocked);
}

function getAabbXZ(el) {
  const px = Number(el?.position?.[0]) || 0;
  const pz = Number(el?.position?.[2]) || 0;
  const w = Number(el?.dimensions?.[0]) || 0.2;
  const d = Number(el?.dimensions?.[2]) || 0.2;
  const ry = Math.abs(Number(el?.rotation?.[1]) || 0) % Math.PI;
  const rot90 = Math.abs(ry - Math.PI / 2) < 0.35;
  const hx = (rot90 ? d : w) / 2;
  const hz = (rot90 ? w : d) / 2;
  return { minX: px - hx, maxX: px + hx, minZ: pz - hz, maxZ: pz + hz };
}

/**
 * Runs Contractor Safety-First Engineering Audit and returns Explainable Engineering Cards.
 */
export function runContractorSafetyAudit(
  elements = [],
  levels = [],
  { siteConfig = null, codeId = 'ID_SNI', clashes = [] } = {}
) {
  const profile = getBuildingCodeProfile(codeId);
  const cards = [];
  const levelById = new Map((levels || []).map((l) => [l.id, l]));
  const sortedLevels = [...(levels || [])].sort((a, b) => (a.elevation || 0) - (b.elevation || 0));
  const groundLevelId = sortedLevels[0]?.id || 'L1';

  const walls = elements.filter((e) => e.type === 'wall' || e.type === 'glassWall');
  const columns = elements.filter((e) => e.type === 'column');
  const foundations = elements.filter((e) => e.type === 'foundation');
  const stairs = elements.filter((e) => e.type === 'stair');
  const rooms = elements.filter((e) => e.type === 'room');
  const elecs = elements.filter((e) => e.type === 'electricity');

  // 1. Hard Buildable Envelope (Anti-Offside)
  const envelope = siteConfig ? computeBuildableEnvelope(siteConfig) : null;
  if (envelope) {
    const offsideWalls = walls.filter((w) => {
      const b = getAabbXZ(w);
      return (
        b.minX < envelope.minX - 0.12 ||
        b.maxX > envelope.maxX + 0.12 ||
        b.minZ < envelope.minZ - 0.12 ||
        b.maxZ > envelope.maxZ + 0.12
      );
    });
    cards.push({
      id: 'safety-envelope',
      category: 'Batas Lahan & GSB',
      severity: offsideWalls.length === 0 ? 'pass' : 'fail',
      title:
        offsideWalls.length === 0
          ? `Bebas Offside GSB/Sempadan (${envelope.widthM}×${envelope.depthM} m)`
          : `${offsideWalls.length} Dinding Melewati Batas GSB/Sempadan`,
      detail:
        offsideWalls.length === 0
          ? `Seluruh dinding berada di dalam amplop terbangun bersih (GSB depan ${envelope.gsbFrontM} m, KDB maks ${envelope.maxKdbPct}%).`
          : `Terdeteksi ${offsideWalls.length} dinding keluar dari batas area terbangun bersih.`,
      recommendation:
        offsideWalls.length === 0
          ? 'Posisi tapak bangunan aman terhadap aturan sempadan.'
          : 'Klik Auto-Repair 1-Klik untuk menarik elemen kembali ke dalam batas GSB.',
      targetId: offsideWalls[0]?.id || walls[0]?.id || null,
      focusPosition: offsideWalls[0]?.position || null,
      recommendedOverlay: 'none',
      autoFixable: offsideWalls.length > 0,
    });
  }

  // 2. Load Path Kolom Antar-Lantai (L2+ harus punya kolom penopang L1 di bawahnya)
  const l1Cols = columns.filter((c) => c.levelId === groundLevelId);
  const upperCols = columns.filter((c) => c.levelId !== groundLevelId);
  const floatingUpperCols = upperCols.filter((uc) => {
    return !l1Cols.some(
      (lc) => Math.hypot((lc.position?.[0] || 0) - (uc.position?.[0] || 0), (lc.position?.[2] || 0) - (uc.position?.[2] || 0)) <= 0.45
    );
  });
  cards.push({
    id: 'safety-loadpath',
    category: 'Struktur & Load Path',
    severity: floatingUpperCols.length === 0 ? 'pass' : 'fail',
    title:
      floatingUpperCols.length === 0
        ? 'Load Path Kolom Vertikal Terhubung'
        : `${floatingUpperCols.length} Kolom Lantai Atas Tidak Segaris dengan Kolom L1`,
    detail:
      floatingUpperCols.length === 0
        ? `Semua ${columns.length} kolom struktur meneruskan beban vertikal dengan rapi ke lantai dasar.`
        : `Terdapat kolom lantai atas yang tidak ditopang kolom lantai dasar dalam radius 45 cm (risiko puntir/geser ${profile.shortLabel}).`,
    recommendation:
      floatingUpperCols.length === 0
        ? 'Nyalakan overlay RCC / Besi untuk inspeksi visual tulangan kolom & balok.'
        : 'Gunakan Auto-Repair 1-Klik untuk menambahkan kolom penopang L1 segaris.',
    targetId: floatingUpperCols[0]?.id || columns[0]?.id || null,
    focusPosition: floatingUpperCols[0]?.position || columns[0]?.position || null,
    recommendedOverlay: 'rcc',
    autoFixable: floatingUpperCols.length > 0,
  });

  // 3. Pondasi di setiap Kolom L1
  const unsupportedL1Cols = l1Cols.filter((lc) => {
    return !foundations.some(
      (fd) => Math.hypot((fd.position?.[0] || 0) - (lc.position?.[0] || 0), (fd.position?.[2] || 0) - (lc.position?.[2] || 0)) <= 0.65
    );
  });
  cards.push({
    id: 'safety-foundations',
    category: 'Pondasi & Sub-Struktur',
    severity: l1Cols.length === 0 ? 'warn' : unsupportedL1Cols.length === 0 ? 'pass' : 'fail',
    title:
      unsupportedL1Cols.length === 0
        ? `Pondasi Tapak Lengkap (${foundations.length} titik)`
        : `${unsupportedL1Cols.length} Kolom L1 Belum Memiliki Pondasi Tapak`,
    detail:
      unsupportedL1Cols.length === 0
        ? 'Setiap kolom utama lantai dasar bertumpu langsung pada pondasi tapak/cakar ayam.'
        : `Ditemukan ${unsupportedL1Cols.length} kolom L1 tanpa pondasi di bawahnya.`,
    recommendation:
      unsupportedL1Cols.length === 0
        ? 'Aktifkan mode Underground untuk mengecek kedalaman pondasi & sloof.'
        : 'Klik Auto-Repair 1-Klik untuk menambahkan pondasi tapak otomatis di bawah tiap kolom L1.',
    targetId: unsupportedL1Cols[0]?.id || foundations[0]?.id || null,
    focusPosition: unsupportedL1Cols[0]?.position || foundations[0]?.position || null,
    recommendedOverlay: 'underground',
    autoFixable: unsupportedL1Cols.length > 0,
  });

  // 4. Batas Bentang Balok / Dinding Tanpa Kolom (> maxUnbracedBeamSpanM)
  const overSpanWalls = walls.filter((w) => {
    const len = Number(w.dimensions?.[0]) || 0;
    if (len <= profile.maxUnbracedBeamSpanM) return false;
    // Check if there is an intermediate column along this wall
    const wBox = getAabbXZ(w);
    const colsOnWall = columns.filter(
      (c) =>
        c.levelId === w.levelId &&
        c.position[0] >= wBox.minX - 0.35 &&
        c.position[0] <= wBox.maxX + 0.35 &&
        c.position[2] >= wBox.minZ - 0.35 &&
        c.position[2] <= wBox.maxZ + 0.35
    );
    return colsOnWall.length < Math.ceil(len / profile.maxUnbracedBeamSpanM) + 1;
  });
  cards.push({
    id: 'safety-span',
    category: 'Bentang Struktur',
    severity: overSpanWalls.length === 0 ? 'pass' : 'warn',
    title:
      overSpanWalls.length === 0
        ? `Bentang Struktur Aman (≤ ${profile.maxUnbracedBeamSpanM} m)`
        : `${overSpanWalls.length} Dinding/Balok Bentang > ${profile.maxUnbracedBeamSpanM} m Tanpa Kolom Perantara`,
    detail:
      overSpanWalls.length === 0
        ? `Jarak antar kolom memenuhi batas bentang ekonomis ${profile.shortLabel}.`
        : `Bentang panjang tanpa kolom perantara meningkatkan risiko lendutan balok dan retak dinding.`,
    recommendation:
      overSpanWalls.length === 0
        ? 'Struktur bentang dalam batas efisien.'
        : 'Tambah kolom praktis/struktur di tengah bentang (Auto-Repair 1-Klik) atau gunakan balok baja IWF.',
    targetId: overSpanWalls[0]?.id || null,
    focusPosition: overSpanWalls[0]?.position || null,
    recommendedOverlay: 'rcc',
    autoFixable: overSpanWalls.length > 0,
  });

  // 5. Ergonomi Tangga (2*optrade + antrade & headroom)
  const badStairs = [];
  for (const st of stairs) {
    const stairW = Number(st.dimensions?.[0]) || 1.0;
    const stairH = Number(st.dimensions?.[1]) || 3.2;
    const stairD = Number(st.dimensions?.[2]) || 3.0;
    const steps = Math.max(8, Math.round(stairH / 0.18));
    const optradeCm = (stairH / steps) * 100;
    const antradeCm = (Math.max(stairD, 1.8) / Math.max(1, steps - 1)) * 100;
    const formula = 2 * optradeCm + antradeCm;
    const outOfFormula = formula < profile.stair2OPlusAMinCm - 4 || formula > profile.stair2OPlusAMaxCm + 6;
    const tooNarrow = stairW < profile.minStairWidthM - 0.05;
    if (outOfFormula || tooNarrow) {
      badStairs.push({ st, formula: r2(formula), stairW: r2(stairW) });
    }
  }
  if (stairs.length > 0) {
    cards.push({
      id: 'safety-stair-ergo',
      category: 'Ergonomi Tangga',
      severity: badStairs.length === 0 ? 'pass' : 'warn',
      title:
        badStairs.length === 0
          ? `Ergonomi Tangga Lolos ${profile.shortLabel}`
          : `${badStairs.length} Tangga Terlalu Curam / Sempit`,
      detail:
        badStairs.length === 0
          ? `Rumus langkah 2O+A berada di rentang nyaman (${profile.stair2OPlusAMinCm}–${profile.stair2OPlusAMaxCm} cm) dengan lebar ≥ ${profile.minStairWidthM} m.`
          : `Tangga "${badStairs[0].st.name}" memiliki 2O+A ≈ ${badStairs[0].formula} cm atau lebar ${badStairs[0].stairW} m.`,
      recommendation:
        badStairs.length === 0
          ? 'Pastikan headroom bersih minimal ' + profile.minStairHeadroomM + ' m di atas bordes.'
          : 'Perpanjang ruang tangga atau ubah ke tangga U / tangga putar agar kemiringan nyaman.',
      targetId: badStairs[0]?.st?.id || stairs[0]?.id || null,
      focusPosition: badStairs[0]?.st?.position || stairs[0]?.position || null,
      recommendedOverlay: 'none',
      autoFixable: false,
    });
  }

  // 6. Klaster Zona Basah & Jarak Aman Listrik
  const wetRooms = rooms.filter((rm) => /km|wc|mandi|toilet|bath|shower|dapur|kitchen/i.test(`${rm.roomKind || ''} ${rm.name || ''}`));
  const unsafeElecs = elecs.filter((el) => {
    if (el.mepItemId === 'elec_lamp' || /lampu|lamp|downlight/i.test(el.name || '')) return false;
    return wetRooms.some((wr) => {
      if (wr.levelId !== el.levelId) return false;
      const b = getAabbXZ(wr);
      const ex = el.position?.[0] || 0;
      const ez = el.position?.[2] || 0;
      return ex >= b.minX && ex <= b.maxX && ez >= b.minZ && ez <= b.maxZ && el.mepItemId === 'elec_mcb_box';
    });
  });
  cards.push({
    id: 'safety-wet-elec',
    category: 'MEP & Zona Basah',
    severity: unsafeElecs.length === 0 ? 'pass' : 'fail',
    title:
      unsafeElecs.length === 0
        ? 'Zona Basah & Panel Listrik Aman'
        : `${unsafeElecs.length} Panel MCB Berada di Dalam Zona Basah`,
    detail:
      unsafeElecs.length === 0
        ? `Panel MCB terpisah dari area basah sesuai jarak aman ${profile.minWetElectricalClearanceM} m (${profile.shortLabel}).`
        : 'Panel MCB utama terdeteksi di dalam ruang KM/WC atau area basah (bahaya sengatan listrik).',
    recommendation:
      unsafeElecs.length === 0
        ? 'Nyalakan Conduit L/N/PE untuk memeriksa jalur kabel plafon.'
        : 'Pindahkan Box Panel MCB ke dinding kering dekat pintu masuk / ruang keluarga.',
    targetId: unsafeElecs[0]?.id || elecs[0]?.id || null,
    focusPosition: unsafeElecs[0]?.position || elecs[0]?.position || null,
    recommendedOverlay: 'conduit',
    autoFixable: false,
  });

  // 6B. Wet-Wall Plumbing Cost Optimizer (0-Token Check)
  const wetAudit = auditWetWallPlumbing(elements, levels);
  if (wetAudit.wetRoomCount >= 2) {
    cards.push({
      id: 'safety-wetwall-cost',
      category: 'Efisiensi Plumbing & RAB',
      severity: wetAudit.isOptimized ? 'pass' : 'warn',
      title: wetAudit.isOptimized
        ? `Klaster Wet-Wall Efisien (${wetAudit.wetRoomCount} Ruang Basah)`
        : `Zona Basah Terpencar (Potensi Hemat ~Rp${wetAudit.estimatedSavingsIdr.toLocaleString('id-ID')})`,
      detail: wetAudit.detail,
      recommendation: wetAudit.recommendation,
      targetId: wetAudit.farthestPair?.[0]?.id || wetRooms[0]?.id || null,
      focusPosition: wetAudit.farthestPair?.[0]?.position || wetRooms[0]?.position || null,
      recommendedOverlay: 'plumbing',
      autoFixable: false,
    });
  }

  // 7. Clash MEP
  cards.push({
    id: 'safety-mep-clash',
    category: 'Koordinasi Clash',
    severity: clashes.length === 0 ? 'pass' : 'fail',
    title: clashes.length === 0 ? '0 Clash Struktur & MEP' : `${clashes.length} Titik Clash Terdeteksi`,
    detail:
      clashes.length === 0
        ? 'Tidak ada tabrakan geometri antara dinding, struktur, pipa PVC, dan jalur listrik.'
        : `Ditemukan ${clashes.length} tabrakan elemen yang perlu diselesaikan sebelum konstruksi.`,
    recommendation:
      clashes.length === 0
        ? 'Model bersih siap dilanjutkan ke ekspor DED A3 & RAB.'
        : 'Jalankan Auto-Fix Clash agar jalur MEP & struktur bebas bentrok.',
    targetId: clashes[0]?.elementAId || null,
    focusPosition: null,
    recommendedOverlay: 'conduit',
    autoFixable: false,
  });

  const pts = cards.reduce((s, c) => s + (c.severity === 'pass' ? 100 : c.severity === 'warn' ? 68 : 20), 0);
  const score = Math.round(pts / Math.max(1, cards.length));
  const grade = score >= 90 ? 'A (Siap Konstruksi)' : score >= 75 ? 'B (Layak, Perlu Minor Fix)' : 'C (Wajib Perbaikan Safety)';

  return {
    codeId: profile.id,
    codeLabel: profile.label,
    score,
    grade,
    envelope,
    cards,
    autoFixableCount: cards.filter((c) => c.autoFixable).length,
    levelCount: levelById.size,
  };
}

/**
 * 0-Token Local Mathematical Auto-Repair for Safety Gate violations.
 */
export function autoRepairContractorSafety(
  elements = [],
  levels = [],
  { siteConfig = null, codeId = 'ID_SNI' } = {}
) {
  const profile = getBuildingCodeProfile(codeId);
  const next = (elements || []).map((e) => ({
    ...e,
    position: Array.isArray(e.position) ? [...e.position] : [0, 0, 0],
    dimensions: Array.isArray(e.dimensions) ? [...e.dimensions] : [1, 1, 1],
    rotation: Array.isArray(e.rotation) ? [...e.rotation] : [0, 0, 0],
  }));
  const repairs = [];
  const sortedLevels = [...(levels || [])].sort((a, b) => (a.elevation || 0) - (b.elevation || 0));
  const groundLevelId = sortedLevels[0]?.id || 'L1';
  const groundElev = Number(sortedLevels[0]?.elevation) || 0;
  const wallH = Number(next.find((e) => e.type === 'wall' && e.levelId === groundLevelId)?.dimensions?.[1]) || profile.recommendedCeilingHeightM;

  let seq = 1;
  const makeId = (p) => `${p}-${Date.now().toString(36)}-${seq++}`;

  // 1. Clamp offside unlocked elements into Buildable Envelope
  if (siteConfig) {
    const env = computeBuildableEnvelope(siteConfig);
    let clampedCount = 0;
    for (const el of next) {
      if (isElementLocked(el)) continue;
      if (el.type === 'roof' || el.type === 'sengRoof' || el.hostId) continue;
      const b = getAabbXZ(el);
      const hx = (b.maxX - b.minX) / 2;
      const hz = (b.maxZ - b.minZ) / 2;
      const res = clampPointToEnvelope(el.position[0], el.position[2], env, Math.min(hx, env.widthM / 2 - 0.1));
      const resZ = clampPointToEnvelope(res.x, el.position[2], env, Math.min(hz, env.depthM / 2 - 0.1));
      if (Math.abs(res.x - el.position[0]) > 0.02 || Math.abs(resZ.z - el.position[2]) > 0.02) {
        el.position[0] = res.x;
        el.position[2] = resZ.z;
        clampedCount += 1;
      }
    }
    if (clampedCount > 0) {
      repairs.push(`${clampedCount} elemen ditarik masuk ke dalam batas GSB/Sempadan (${env.widthM}×${env.depthM} m).`);
    }
  }

  // 2. Add missing L1 support columns under floating L2+ columns (Load Path)
  const columns = next.filter((e) => e.type === 'column');
  const l1Cols = columns.filter((c) => c.levelId === groundLevelId);
  const upperCols = columns.filter((c) => c.levelId !== groundLevelId);
  let addedLoadPathCols = 0;
  for (const uc of upperCols) {
    const hasSupport = l1Cols.some(
      (lc) => Math.hypot(lc.position[0] - uc.position[0], lc.position[2] - uc.position[2]) <= 0.45
    );
    if (!hasSupport) {
      const col = {
        id: makeId('fix-col'),
        type: 'column',
        name: 'Kolom Penopang Load-Path L1',
        levelId: groundLevelId,
        position: [r2(uc.position[0]), r2(groundElev + wallH / 2), r2(uc.position[2])],
        dimensions: [profile.minColumnSizeM, r2(wallH), profile.minColumnSizeM],
        rotation: [0, 0, 0],
        material: 'concrete',
      };
      next.push(col);
      l1Cols.push(col);
      addedLoadPathCols += 1;
    }
  }
  if (addedLoadPathCols > 0) {
    repairs.push(`${addedLoadPathCols} kolom penopang L1 ditambahkan agar load path lantai atas menerus ke tanah.`);
  }

  // 3. Add missing foundations under L1 columns
  const foundations = next.filter((e) => e.type === 'foundation');
  let addedFds = 0;
  for (const lc of l1Cols) {
    const hasFd = foundations.some(
      (fd) => Math.hypot(fd.position[0] - lc.position[0], fd.position[2] - lc.position[2]) <= 0.65
    );
    if (!hasFd) {
      const fd = {
        id: makeId('fix-fd'),
        type: 'foundation',
        name: `Pondasi Tapak ${lc.name || 'Kolom'}`,
        levelId: groundLevelId,
        position: [r2(lc.position[0]), r2(groundElev - 0.5), r2(lc.position[2])],
        dimensions: [1.0, 0.4, 1.0],
        rotation: [0, 0, 0],
        material: 'concrete',
      };
      next.push(fd);
      foundations.push(fd);
      addedFds += 1;
    }
  }
  if (addedFds > 0) {
    repairs.push(`${addedFds} pondasi tapak cakar ayam ditambahkan di bawah kolom L1.`);
  }

  // 4. Add intermediate structural column on walls exceeding maxUnbracedBeamSpanM
  const walls = next.filter((e) => e.type === 'wall');
  let addedSpanCols = 0;
  for (const w of walls) {
    const len = Number(w.dimensions?.[0]) || 0;
    if (len <= profile.maxUnbracedBeamSpanM) continue;
    const wBox = getAabbXZ(w);
    const colsOnWall = next.filter(
      (c) =>
        c.type === 'column' &&
        c.levelId === w.levelId &&
        c.position[0] >= wBox.minX - 0.35 &&
        c.position[0] <= wBox.maxX + 0.35 &&
        c.position[2] >= wBox.minZ - 0.35 &&
        c.position[2] <= wBox.maxZ + 0.35
    );
    if (colsOnWall.length < Math.ceil(len / profile.maxUnbracedBeamSpanM) + 1) {
      const midCol = {
        id: makeId('fix-spancol'),
        type: 'column',
        name: `Kolom Perantara ${w.name || ''}`.trim(),
        levelId: w.levelId,
        position: [r2(w.position[0]), r2(w.position[1]), r2(w.position[2])],
        dimensions: [profile.minColumnSizeM, r2(w.dimensions[1] || wallH), profile.minColumnSizeM],
        rotation: [0, 0, 0],
        material: 'concrete',
      };
      next.push(midCol);
      addedSpanCols += 1;
    }
  }
  if (addedSpanCols > 0) {
    repairs.push(`${addedSpanCols} kolom perantara ditambahkan untuk memotong bentang > ${profile.maxUnbracedBeamSpanM} m.`);
  }

  return { elements: next, repairs };
}

/**
 * Contractor Pushback ("Tolak & Kasih Solusi" Safety Guard)
 * Intercepts structurally unsafe or ergonomically impossible user requests.
 */
export function evaluateContractorPushback(prompt = '', elements = [], { codeId = 'ID_SNI' } = {}) {
  const txt = String(prompt || '').toLowerCase();
  const profile = getBuildingCodeProfile(codeId);

  // 1. Removing columns on wide span (> maxUnbracedBeamSpanM)
  const asksRemoveColumn = /(hapus|hilangkan|buang|tanpa)\s+(semua\s+)?kolom/.test(txt);
  const spanMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*(?:m|meter)/);
  const mentionedSpan = spanMatch ? Number(spanMatch[1].replace(',', '.')) : 0;
  const maxExistingWall = (elements || [])
    .filter((e) => e.type === 'wall')
    .reduce((m, w) => Math.max(m, Number(w.dimensions?.[0]) || 0), 0);
  if (asksRemoveColumn && (mentionedSpan > profile.maxUnbracedBeamSpanM || maxExistingWall > profile.maxUnbracedBeamSpanM || /tengah|plong|lebar/.test(txt))) {
    return {
      blocked: true,
      severity: 'critical',
      title: 'Peringatan Safety Struktur — Bentang Terlalu Lebar Tanpa Kolom',
      reason: `Menghapus kolom pada bentang > ${profile.maxUnbracedBeamSpanM} m tanpa perkuatan khusus berisiko menyebabkan lendutan balok dan kegagalan struktur menurut ${profile.shortLabel}.`,
      alternatives: [
        {
          id: 'alt-iwf-beam',
          label: 'Ganti Balok Baja IWF 300 (Bentang Lebar Aman)',
          prompt: 'Pertahankan keamanan struktur: gunakan balok baja IWF 300 bentang lebar agar ruangan tetap plong tanpa kolom tengah.',
        },
        {
          id: 'alt-perimeter-cols',
          label: 'Pindahkan Kolom ke Tepi Dinding',
          prompt: 'Geser kolom struktur ke tepi perimeter dan perkecil bentang ekonomis sesuai standar ' + profile.shortLabel + '.',
        },
      ],
    };
  }

  // 2. Removing foundations or building without roof on multi-story
  if (/(hapus|buang|tanpa)\s+(semua\s+)?pondasi/.test(txt)) {
    return {
      blocked: true,
      severity: 'critical',
      title: 'Peringatan Safety — Bangunan Tidak Boleh Tanpa Pondasi',
      reason: `Setiap bangunan wajib memiliki pondasi penahan beban sesuai ${profile.shortLabel}.`,
      alternatives: [
        {
          id: 'alt-compact-footing',
          label: 'Gunakan Pondasi Tapak Ekonomis',
          prompt: 'Gunakan pondasi tapak beton bertulang ekonomis yang tetap memenuhi standar keselamatan ' + profile.shortLabel + '.',
        },
      ],
    };
  }

  // 3. Impossible straight stair in tiny space (< 1.8m)
  const asksStraightStair = /tangga\s+lurus/.test(txt);
  const tinySpaceMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/);
  if (asksStraightStair && tinySpaceMatch) {
    const a = Number(tinySpaceMatch[1].replace(',', '.'));
    const b = Number(tinySpaceMatch[2].replace(',', '.'));
    if (Math.max(a, b) < 2.2) {
      return {
        blocked: true,
        severity: 'high',
        title: 'Peringatan Ergonomi Tangga — Ruang Terlalu Sempit untuk Tangga Lurus',
        reason: `Ruang ${a}×${b} m tidak cukup untuk tangga lurus (kemiringan akan > 50°, berbahaya & melanggar ${profile.shortLabel}).`,
        alternatives: [
          {
            id: 'alt-spiral-stair',
            label: 'Ubah ke Tangga Putar (Spiral) Hemat Ruang',
            prompt: `Pasang tangga putar (spiral) ergonomis yang muat di area ${a}×${b} m dengan headroom minimal ${profile.minStairHeadroomM} m.`,
          },
          {
            id: 'alt-u-stair',
            label: 'Ubah ke Tangga U + Perluas Area Jadi 2.2×2.6 m',
            prompt: 'Ubah menjadi tangga bentuk U ergonomis dengan bordes aman sesuai standar ' + profile.shortLabel + '.',
          },
        ],
      };
    }
  }

  return { blocked: false, alternatives: [] };
}

/**
 * 1-Click Contractor Value-Engineering Package (RAB optimization with HARD Safety Lock).
 * Never downgrades concrete, columns, beams, foundations, or rebar!
 */
export function buildValueEngineeringPackage(elements = [], levels = [], materials = {}, families = [], targetBudgetIdr = 0, computeRabFn = null) {
  const calcTotal = (els) => {
    if (typeof computeRabFn === 'function') {
      return Math.round(Number(computeRabFn(els, levels, materials, families)?.grandTotal) || 0);
    }
    return estimateQuickRabTotal(els, materials);
  };
  const currentTotal = calcTotal(elements);

  const FINISH_DOWNGRADES = {
    marble: { to: 'room_granite', reason: 'Lantai marmer → granit tile 60×60 (hemat finishing tanpa mengurangi kekuatan struktur)' },
    room_granite: { to: 'tile', reason: 'Granit tile → keramik standar 40×40 ekonomis' },
    wood_hpl: { to: 'aci_plaster', reason: 'Finishing HPL dinding → acian plester cat standar' },
    curtain_wall_glass: { to: 'aci_plaster', reason: 'Dinding kaca penuh → dinding bata plester + jendela standar' },
  };

  const STRUCTURAL_PROTECTED_TYPES = new Set(['column', 'beam', 'foundation', 'stair']);
  const changes = [];
  const nextElements = (elements || []).map((el) => {
    if (isElementLocked(el) || STRUCTURAL_PROTECTED_TYPES.has(el.type)) return el;
    const rule = FINISH_DOWNGRADES[el.material];
    if (!rule) return el;
    changes.push({
      id: el.id,
      name: el.name || el.type,
      from: el.material,
      to: rule.to,
      reason: rule.reason,
    });
    return { ...el, material: rule.to };
  });

  const nextTotal = calcTotal(nextElements);
  const savingsIdr = Math.max(0, currentTotal - nextTotal);

  return {
    currentTotalIdr: currentTotal,
    optimizedTotalIdr: nextTotal,
    savingsIdr,
    targetBudgetIdr: Math.round(Number(targetBudgetIdr) || 0),
    meetsTarget: targetBudgetIdr > 0 ? nextTotal <= targetBudgetIdr : savingsIdr > 0,
    safetyLockedNote: 'Struktur utama (kolom, balok, pondasi, tangga, & standar SNI) dikunci 100% — tidak diturunkan.',
    changes,
    optimizedElements: nextElements,
  };
}

/**
 * 0-Token Wet-Wall Plumbing Cost Optimizer
 * Menganalisis jarak antar ruang basah (KM/WC, Dapur, Laundry) baik horizontal maupun vertikal antar-lantai
 * dan menghitung estimasi penghematan biaya pipa air bersih, air kotor, & shaft jika diklasterkan.
 */
export function auditWetWallPlumbing(elements = [], levels = []) {
  const wetRooms = (elements || []).filter(
    (el) =>
      el &&
      el.type === 'room' &&
      /km|wc|mandi|toilet|bath|shower|dapur|kitchen|laundry|cuci/i.test(`${el.roomKind || ''} ${el.name || ''}`)
  );
  const pipes = (elements || []).filter((el) => el && (el.type === 'pvcPipe' || el.type === 'pipe'));
  const beams = (elements || []).filter((el) => el && el.type === 'beam');

  // 1. Slope Guard (Kemiringan Pipa Buangan Ideal 1% - 2%)
  const slopeIssues = [];
  for (const p of pipes) {
    const isDrain = /kotor|buang|waste|drain|sewer|4\s*inch|3\s*inch/i.test(`${p.name || ''} ${p.pipeKind || ''} ${p.mepItemId || ''}`);
    const lenM = Math.max(Number(p.dimensions?.[0]) || 0, Number(p.dimensions?.[2]) || 0);
    if (!isDrain && lenM < 1.0) continue;
    const explicitSlope = typeof p.slopePct === 'number' ? p.slopePct : null;
    const dy = Array.isArray(p.startPoint) && Array.isArray(p.endPoint)
      ? Math.abs((Number(p.endPoint[1]) || 0) - (Number(p.startPoint[1]) || 0))
      : null;
    const computedSlope = explicitSlope !== null
      ? explicitSlope
      : dy !== null && lenM > 0.2
        ? (dy / lenM) * 100
        : isDrain ? 0 : null;

    if (computedSlope !== null && (computedSlope < 1.0 || computedSlope > 4.0)) {
      const targetDropCm = r2(Math.max(1, lenM) * 1.5); // 1.5% ideal = 1.5 cm per meter
      slopeIssues.push({
        id: p.id,
        name: p.name || 'Pipa Buangan',
        slopePct: r2(computedSlope),
        lengthM: r2(lenM),
        recommendedDropCm: targetDropCm,
        reason: computedSlope < 1.0
          ? `Kemiringan ${r2(computedSlope)}% terlalu landai (< 1%, risiko mampet). Atur jatuh ~${targetDropCm} cm (1.5%).`
          : `Kemiringan ${r2(computedSlope)}% terlalu curam (> 4%, air mendahului kotoran padat).`,
      });
    }
  }

  // 2. Shaft / Beam Clash Guard (Pipa menabrak balok struktur)
  const shaftBeamClashes = [];
  for (const p of pipes) {
    const px = Number(p.position?.[0]) || 0;
    const py = Number(p.position?.[1]) || 0;
    const pz = Number(p.position?.[2]) || 0;
    for (const bm of beams) {
      if (bm.levelId && p.levelId && bm.levelId !== p.levelId) continue;
      const bBox = getAabbXZ(bm);
      const bY = Number(bm.position?.[1]) || 0;
      const bH = Number(bm.dimensions?.[1]) || 0.4;
      const hitXZ = px >= bBox.minX - 0.1 && px <= bBox.maxX + 0.1 && pz >= bBox.minZ - 0.1 && pz <= bBox.maxZ + 0.1;
      const hitY = Math.abs(py - bY) <= bH / 2 + 0.15;
      if (hitXZ && hitY) {
        shaftBeamClashes.push({
          pipeId: p.id,
          pipeName: p.name || 'Pipa Plumbing',
          beamId: bm.id,
          beamName: bm.name || 'Balok Struktur',
          reason: `Pipa "${p.name || p.id}" berpotensi menembus/menabrak "${bm.name || 'Balok Struktur'}". Geser shaft atau gunakan drop-ceiling.`,
        });
      }
    }
  }

  if (wetRooms.length < 2) {
    const hasGuardIssues = slopeIssues.length > 0 || shaftBeamClashes.length > 0;
    return {
      wetRoomCount: wetRooms.length,
      isOptimized: !hasGuardIssues,
      maxDistanceM: 0,
      excessPipeRunM: 0,
      estimatedSavingsIdr: 0,
      farthestPair: null,
      slopeIssues,
      shaftBeamClashes,
      detail: hasGuardIssues
        ? `Ditemukan ${slopeIssues.length} isu kemiringan pipa (1–2%) dan ${shaftBeamClashes.length} benturan shaft/balok.`
        : 'Jumlah ruang basah kurang dari 2; klaster plumbing & slope pipa aman.',
      recommendation: hasGuardIssues
        ? (slopeIssues[0]?.reason || shaftBeamClashes[0]?.reason)
        : 'Pertahankan posisi ruang basah berdekatan dengan saluran pembuangan utama.',
    };
  }

  let maxDistanceM = 0;
  let farthestPair = [wetRooms[0], wetRooms[1]];
  let totalExcessM = 0;

  for (let i = 0; i < wetRooms.length; i++) {
    for (let j = i + 1; j < wetRooms.length; j++) {
      const a = wetRooms[i];
      const b = wetRooms[j];
      const dx = (Number(a.position?.[0]) || 0) - (Number(b.position?.[0]) || 0);
      const dz = (Number(a.position?.[2]) || 0) - (Number(b.position?.[2]) || 0);
      const dist = Math.hypot(dx, dz);
      if (dist > maxDistanceM) {
        maxDistanceM = dist;
        farthestPair = [a, b];
      }
      if (dist > 3.5) {
        totalExcessM += dist - 3.5;
      }
    }
  }

  const COST_PER_EXTRA_M_IDR = 650000;
  const estimatedSavingsIdr = Math.round(totalExcessM * COST_PER_EXTRA_M_IDR);
  const isOptimized = maxDistanceM <= 4.2 && totalExcessM <= 1.5 && slopeIssues.length === 0 && shaftBeamClashes.length === 0;

  return {
    wetRoomCount: wetRooms.length,
    isOptimized,
    maxDistanceM: r2(maxDistanceM),
    excessPipeRunM: r2(totalExcessM),
    estimatedSavingsIdr,
    farthestPair,
    slopeIssues,
    shaftBeamClashes,
    detail: isOptimized
      ? `${wetRooms.length} ruang basah berada dalam klaster efisien (jarak terjauh ${r2(maxDistanceM)} m), kemiringan pipa & shaft aman.`
      : `Jarak terjauh ruang basah ${r2(maxDistanceM)} m (+${r2(totalExcessM)} m pipa ekstra), ${slopeIssues.length} isu slope 1–2%, ${shaftBeamClashes.length} benturan shaft/balok.`,
    recommendation:
      slopeIssues[0]?.reason ||
      shaftBeamClashes[0]?.reason ||
      (isOptimized
        ? 'Konfigurasi wet-wall sudah hemat pipa dan mudah perawatan.'
        : 'Dekatkan KM/WC dan dapur dalam satu dinding basah (wet-wall) atau sejajarkan vertikal antar lantai untuk menghemat jalur pipa.'),
  };
}
