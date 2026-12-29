/**
 * PR4Y Semantic Blueprint Engine, Unified Quality Gate & Auto-Repair Helper
 * ---------------------------------------------------------------------------
 * Ensures consistent, high-quality, SNI-checked output across ALL AI models
 * (Gemini, Claude, GPT, Custom/Local small models, and Offline mode) without
 * breaking any existing AI Architect features.
 */
import { runSniDesignAudit } from './sniDesignValidator.js';
import { computeTropicalOrientationAdvice, computeLandBounds } from './siteLandEngine.js';
import {
  INDONESIA_HOUSE_TEMPLATES,
  buildIndonesiaTemplateProject,
} from './indonesiaHouseTemplates.js';

const VALID_ROOM_TYPES = ['living', 'bedroom', 'bath', 'kitchen', 'dining', 'carport', 'terrace', 'workspace', 'prayer', 'storage', 'corridor'];
const VALID_ZONES = ['front', 'middle', 'back', 'left', 'center', 'right'];
const VALID_ROOF_TYPES = ['auto', 'hip', 'gable', 'flat', 'l_hip', 'l_gable', 'u_hip', 't_hip', 'limasan', 'spandek'];

const ROOM_TYPE_ALIASES = {
  tamu: 'living',
  keluarga: 'living',
  ruang_tamu: 'living',
  ruang_keluarga: 'living',
  tidur: 'bedroom',
  kamar: 'bedroom',
  kamar_tidur: 'bedroom',
  master: 'bedroom',
  mandi: 'bath',
  wc: 'bath',
  toilet: 'bath',
  km: 'bath',
  bathroom: 'bath',
  dapur: 'kitchen',
  pantry: 'kitchen',
  makan: 'dining',
  ruang_makan: 'dining',
  garasi: 'carport',
  parkir: 'carport',
  teras: 'terrace',
  balkon: 'terrace',
  kerja: 'workspace',
  kantor: 'workspace',
  studio: 'workspace',
  office: 'workspace',
  mushola: 'prayer',
  ibadah: 'prayer',
  gudang: 'storage',
  laundry: 'storage',
  servis: 'storage',
  lorong: 'corridor',
  hall: 'corridor',
};

const SMALL_MODEL_PATTERN = /mini|flash|lite|nano|haiku|8b|7b|3b|4b|small|turbo|local|ollama/i;

export function normalizeRoomType(raw = '', name = '') {
  const clean = String(raw || '').toLowerCase().trim().replace(/\s+/g, '_');
  if (VALID_ROOM_TYPES.includes(clean)) return clean;
  if (ROOM_TYPE_ALIASES[clean]) return ROOM_TYPE_ALIASES[clean];
  const txt = `${clean} ${String(name || '').toLowerCase()}`;
  for (const [k, v] of Object.entries(ROOM_TYPE_ALIASES)) {
    if (txt.includes(k)) return v;
  }
  return 'living';
}

/**
 * Normalizes a compact semantic Blueprint JSON from ANY AI model into a clean,
 * strictly typed object anchored to the active project's `siteConfig`.
 */
export function normalizeSemanticBlueprint(raw = {}, siteConfig = null) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const widthM = Math.max(4, Number(siteConfig?.widthM || obj.widthM || obj.landWidthM) || 8);
  const depthM = Math.max(4, Number(siteConfig?.depthM || obj.depthM || obj.landLengthM) || 12);
  const roadSide = siteConfig?.roadSide || obj.roadSide || 'south';
  const northAngle = Number.isFinite(Number(siteConfig?.northAngle ?? obj.northAngle))
    ? ((Number(siteConfig?.northAngle ?? obj.northAngle) % 360) + 360) % 360
    : 0;
  const rawRoof = String(obj.roofType || obj.roofStyle || 'auto').toLowerCase().trim();
  const roofType = VALID_ROOF_TYPES.includes(rawRoof) ? rawRoof : 'auto';
  const stories = Math.max(1, Math.min(6, Math.round(Number(obj.stories || obj.floorCount) || 1)));

  const roomsRaw = Array.isArray(obj.rooms) ? obj.rooms : [];
  const rooms = roomsRaw.map((rm, idx) => {
    const name = String(rm?.name || `Ruang ${idx + 1}`).trim();
    const type = normalizeRoomType(rm?.type || rm?.kind, name);
    const zoneRaw = String(rm?.zone || '').toLowerCase().trim();
    const zone = VALID_ZONES.includes(zoneRaw)
      ? zoneRaw
      : type === 'terrace' || type === 'carport'
      ? 'front'
      : type === 'kitchen' || type === 'storage'
      ? 'back'
      : 'middle';
    return {
      id: String(rm?.id || `rm-${idx + 1}`),
      name,
      type,
      targetAreaM2: Math.max(2, Math.min(200, Number(rm?.targetAreaM2 ?? rm?.areaM2) || (type === 'bath' ? 4 : type === 'bedroom' ? 10 : 12))),
      floorIndex: Math.max(0, Math.min(stories - 1, Math.round(Number(rm?.floorIndex) || 0))),
      zone,
      connections: Array.isArray(rm?.connections) ? rm.connections.map(String) : [],
    };
  });

  const budgetTargetIdr = Math.max(0, Number(obj.budgetTargetIdr || obj.budgetIdr) || 0);
  const facadeRecipe = obj.facadeRecipe && typeof obj.facadeRecipe === 'object'
    ? {
        style: String(obj.facadeRecipe.style || obj.style || 'minimalis_tropis'),
        wallPalette: String(obj.facadeRecipe.wallPalette || '#f8fafc'),
        accentMaterial: String(obj.facadeRecipe.accentMaterial || 'cat_acian'),
        roofColor: String(obj.facadeRecipe.roofColor || '#7c3f2c'),
        hasCanopy: obj.facadeRecipe.hasCanopy !== false,
        hasLouver: Boolean(obj.facadeRecipe.hasLouver),
        windowRhythm: String(obj.facadeRecipe.windowRhythm || 'balanced'),
      }
    : null;

  return {
    mode: 'blueprint',
    style: String(obj.style || 'minimalis_tropis'),
    stories,
    roofType,
    widthM,
    depthM,
    roadSide,
    northAngle,
    budgetTargetIdr,
    rooms,
    facadeRecipe,
    lockedIds: Array.isArray(obj.lockedIds) ? obj.lockedIds.map(String) : [],
  };
}

/**
 * Calibrates prompt strictness per model tier so small/fast/local models hit
 * the same structural reliability floor as flagship models.
 */
export function getModelCalibrationHints(providerId = 'gemini', modelName = '') {
  const isSmall = SMALL_MODEL_PATTERN.test(String(modelName || '')) || providerId === 'proxy';
  if (isSmall) {
    return {
      tier: 'compact',
      label: 'Schema Ketat + Few-Shot (Model Cepat/Lokal)',
      promptAddendum: [
        'KALIBRASI MODEL CEPAT (WAJIB IKUTI KETAT):',
        '- Utamakan output ringkas & valid JSON tanpa komentar, tanpa markdown tambahan.',
        '- Gunakan hanya tipe valid: wall, floor, ceiling, roof, door, window, column, beam, foundation, stair, family, room, electricity, pvcPipe, glbmodel.',
        '- Contoh ringkas Blueprint valid:',
        '  {"mode":"blueprint","roofStyle":"hip","rows":[["ruang_tamu","kamar_tidur_1"],["dapur","kamar_mandi"]],"style":"minimalis"}',
        '- Jangan tinggalkan ruangan tanpa pintu dan pastikan selalu ada 1 elemen roof.',
      ].join('\n'),
    };
  }
  return {
    tier: 'full',
    label: 'Schema Terpadu + Detail Fasad (Model Besar)',
    promptAddendum: [
      'KALIBRASI MODEL LENGKAP:',
      '- Ikuti kontrak koordinat & batas tanah yang sama persis; Anda boleh menambahkan variasi fasad, zonasi semi-terbuka, teras, carport, serta pencahayaan & furnitur interior rapi.',
      '- Pertimbangkan kenyamanan tropis (cross ventilation, privasi kamar mandi, cluster zona basah).',
    ].join('\n'),
  };
}

/**
 * Checks privacy, wet-zone clustering, and facade rhythm on the assembled BIM model.
 */
export function runDesignCriticCheck(elements = [], levels = []) {
  const notes = [];
  let penalty = 0;

  const rooms = elements.filter((e) => e.type === 'room');
  const doors = elements.filter((e) => e.type === 'door');
  const windows = elements.filter((e) => e.type === 'window');
  const roofs = elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof');

  const bathRooms = rooms.filter((r) => /km|wc|mandi|toilet|bath/i.test(String(r.name || '')));
  const kitchens = rooms.filter((r) => /dapur|kitchen|pantry/i.test(String(r.name || '')));

  if (bathRooms.length > 0 && kitchens.length > 0) {
    const b = bathRooms[0].position || [0, 0, 0];
    const k = kitchens[0].position || [0, 0, 0];
    const dist = Math.hypot((b[0] || 0) - (k[0] || 0), (b[2] || 0) - (k[2] || 0));
    if (dist <= 5.5) {
      notes.push({ status: 'pass', text: `Zona basah efisien (jarak KM–Dapur ${dist.toFixed(1)} m)` });
    } else {
      penalty += 5;
      notes.push({ status: 'warn', text: `Jarak KM–Dapur cukup jauh (${dist.toFixed(1)} m) — pertimbangkan satukan jalur pipa.` });
    }
  }

  if (windows.length >= 2) {
    notes.push({ status: 'pass', text: `Pencahayaan & bukaan silang memadai (${windows.length} jendela)` });
  } else if (rooms.length >= 2) {
    penalty += 8;
    notes.push({ status: 'warn', text: `Jumlah jendela minim (${windows.length}) — tambahkan bukaan silang.` });
  }

  if (doors.length === 0) {
    penalty += 20;
    notes.push({ status: 'fail', text: 'Belum ada pintu akses.' });
  }
  if (roofs.length === 0 && levels.length >= 1) {
    penalty += 15;
    notes.push({ status: 'fail', text: 'Atap belum terpasang.' });
  }

  const score = Math.max(0, 100 - penalty);
  return { score, notes };
}

/**
 * Estimates whether assembled BIM area & finishes fit the user's target construction budget.
 */
export function evaluateBudgetFit(elements = [], targetBudgetIdr = 0) {
  const target = Number(targetBudgetIdr) || 0;
  const floors = elements.filter((e) => e.type === 'floor');
  const floorAreaM2 = floors.reduce((s, f) => s + (Number(f.dimensions?.[0]) || 0) * (Number(f.dimensions?.[2]) || 0), 0);
  const safeArea = Math.max(18, Math.round(floorAreaM2 || 36));
  const ratePerM2 = 4_200_000;
  const estimatedRabIdr = Math.round(safeArea * ratePerM2);

  if (target <= 0) {
    return {
      hasTarget: false,
      floorAreaM2: Math.round(safeArea * 10) / 10,
      estimatedRabIdr,
      targetBudgetIdr: 0,
      deltaIdr: 0,
      status: 'info',
      label: `Estimasi kasar: Rp ${Math.round(estimatedRabIdr / 1_000_000)} jt (${safeArea} m²)`,
    };
  }

  const ratio = estimatedRabIdr / target;
  const deltaIdr = estimatedRabIdr - target;
  const status = ratio <= 1.05 ? 'pass' : ratio <= 1.25 ? 'warn' : 'over';
  const recommendedTier =
    ratio <= 0.85 ? 'Mewah / Upgrade Granit' : ratio <= 1.08 ? 'Standar Rapi' : 'Ekonomis (Spandek / Hebel)';

  return {
    hasTarget: true,
    floorAreaM2: Math.round(safeArea * 10) / 10,
    estimatedRabIdr,
    targetBudgetIdr: target,
    deltaIdr,
    status,
    recommendedTier,
    label:
      status === 'pass'
        ? `Sesuai Budget (est. Rp ${Math.round(estimatedRabIdr / 1_000_000)} jt ≤ Rp ${Math.round(target / 1_000_000)} jt)`
        : `Melebihi Budget (est. Rp ${Math.round(estimatedRabIdr / 1_000_000)} jt vs target Rp ${Math.round(target / 1_000_000)} jt)`,
  };
}

/**
 * Unifies SNI/PBG audit, site-boundary checks, roof presence, Design Critic,
 * Budget-Aware fit, and Tropical orientation into one Quality Gate report
 * plus human-readable `traceLog` pills for the AI chat message.
 */
export function runUnifiedAiQualityGate(elements = [], levels = [], options = {}) {
  const siteConfig = options.siteConfig || null;
  const clashes = Array.isArray(options.clashes) ? options.clashes : [];
  const budgetTargetIdr = Number(options.budgetTargetIdr) || 0;
  const lockedIds = Array.isArray(options.lockedIds) ? options.lockedIds : [];

  const sniAudit = runSniDesignAudit(elements, levels, clashes);
  const critic = runDesignCriticCheck(elements, levels);
  const budgetFit = evaluateBudgetFit(elements, budgetTargetIdr);
  const tropical = computeTropicalOrientationAdvice(
    Number(siteConfig?.northAngle) || 0,
    siteConfig?.roadSide || 'south'
  );

  const errors = [];
  const warnings = [];
  const traceLog = [];

  // 1) Boundary check against active siteConfig
  if (siteConfig && Number(siteConfig.widthM) > 0 && Number(siteConfig.depthM) > 0) {
    const bounds = Array.isArray(siteConfig.points) && siteConfig.points.length >= 3
      ? computeLandBounds(siteConfig.points)
      : {
          minX: -Number(siteConfig.widthM) / 2,
          maxX: Number(siteConfig.widthM) / 2,
          minZ: -Number(siteConfig.depthM) / 2,
          maxZ: Number(siteConfig.depthM) / 2,
        };
    const structural = elements.filter((e) => e.type === 'wall' || e.type === 'floor');
    const outOfBounds = structural.filter((el) => {
      const px = Number(el.position?.[0]) || 0;
      const pz = Number(el.position?.[2]) || 0;
      return px < bounds.minX - 1.2 || px > bounds.maxX + 1.2 || pz < bounds.minZ - 1.2 || pz > bounds.maxZ + 1.2;
    });
    if (outOfBounds.length === 0) {
      traceLog.push({ status: 'pass', text: `Batas tanah ${siteConfig.widthM}×${siteConfig.depthM}m aman` });
    } else {
      warnings.push(`${outOfBounds.length} elemen struktur mendekati/melewati batas tanah.`);
      traceLog.push({ status: 'warn', text: `${outOfBounds.length} elemen dekat batas tanah` });
    }
  }

  // 2) Roof & Door check
  const roofs = elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof');
  const doors = elements.filter((e) => e.type === 'door');
  if (roofs.length > 0) {
    traceLog.push({ status: 'pass', text: `Atap terpasang (${roofs.length})` });
  } else {
    errors.push('Belum ada elemen roof/atap.');
    traceLog.push({ status: 'fail', text: 'Atap belum terpasang' });
  }
  if (doors.length > 0) {
    traceLog.push({ status: 'pass', text: `${doors.length} pintu akses valid` });
  } else {
    errors.push('Belum ada pintu akses.');
    traceLog.push({ status: 'fail', text: '0 pintu akses' });
  }

  // 3) SNI & PUIL summary
  const ventItem = sniAudit.items.find((i) => i.id === 'sni-vent');
  if (ventItem) {
    traceLog.push({ status: ventItem.status, text: ventItem.title });
    if (ventItem.status === 'fail') errors.push(ventItem.recommendation);
  }
  const elecItem = sniAudit.items.find((i) => i.id === 'sni-elec');
  if (elecItem) {
    traceLog.push({ status: elecItem.status, text: elecItem.status === 'pass' ? 'MCB & Listrik PUIL OK' : 'Cek MCB/Listrik' });
  }

  // 4) Clashes
  if (clashes.length === 0) {
    traceLog.push({ status: 'pass', text: '0 clash geometri' });
  } else {
    warnings.push(`${clashes.length} titik clash terdeteksi.`);
    traceLog.push({ status: 'warn', text: `${clashes.length} clash` });
  }

  // 5) Locked anchors preservation
  if (lockedIds.length > 0) {
    const present = lockedIds.filter((id) => elements.some((e) => e.id === id)).length;
    if (present === lockedIds.length) {
      traceLog.push({ status: 'pass', text: `${present} elemen terkunci aman` });
    } else {
      warnings.push(`${lockedIds.length - present} elemen terkunci hilang — perlu dicek.`);
      traceLog.push({ status: 'warn', text: `${present}/${lockedIds.length} anchor terkunci` });
    }
  }

  // 6) Budget fit
  if (budgetFit.hasTarget) {
    traceLog.push({
      status: budgetFit.status === 'pass' ? 'pass' : 'warn',
      text: budgetFit.label,
    });
  }

  // 7) Critic note
  for (const n of critic.notes.slice(0, 2)) {
    traceLog.push(n);
  }

  const combinedScore = Math.round(
    sniAudit.score * 0.65 + critic.score * 0.25 + (errors.length === 0 ? 10 : 0)
  );
  const grade =
    combinedScore >= 88 ? 'A (Siap Presentasi & PBG)' : combinedScore >= 72 ? 'B (Layak & Rapi)' : 'C (Perlu Perbaikan)';

  return {
    score: Math.max(0, Math.min(100, combinedScore)),
    grade,
    errors,
    warnings,
    traceLog,
    sniAudit,
    critic,
    budgetFit,
    tropical,
  };
}

/**
 * Generates a tiny targeted repair prompt listing ONLY failing rules so 1× retry
 * fixes issues cheaply across all model sizes.
 */
export function buildTargetedRepairPrompt(qualityGate, previousProjectName = 'Proyek AI') {
  const issues = [...(qualityGate?.errors || []), ...(qualityGate?.warnings || [])].slice(0, 6);
  if (issues.length === 0) return '';
  return [
    `Perbaiki HANYA masalah berikut pada "${previousProjectName}" (kembalikan mode "patch" atau JSON lengkap yang sudah rapi):`,
    ...issues.map((it, idx) => `${idx + 1}. ${it}`),
    'Pertahankan semua elemen yang sudah benar & elemen terkunci (locked).',
  ].join('\n');
}

/**
 * Guarantees a zero-dead-end fallback template from `INDONESIA_HOUSE_TEMPLATES`
 * when a weak/free AI model still fails to return usable JSON after auto-repair.
 */
export function buildFallbackTemplateProject(promptText = '', siteConfig = null) {
  const txt = String(promptText || '').toLowerCase();
  const area = Number(siteConfig?.widthM && siteConfig?.depthM ? siteConfig.widthM * siteConfig.depthM : 72);

  let chosenId = 'tipe_36_72';
  if (/ruko|toko|kios/.test(txt)) chosenId = 'ruko_3lt_komersial';
  else if (/kos|kontrakan/.test(txt)) chosenId = 'kos_8pintu_2lt';
  else if (/villa|kolam|mewah/.test(txt)) chosenId = 'tipe_160_216_villa';
  else if (/joglo|limasan/.test(txt)) chosenId = 'tipe_85_168_joglo';
  else if (/2\s*lantai|dua\s*lantai/.test(txt)) chosenId = 'tipe_90_120_2lt';
  else if (area <= 65) chosenId = 'tipe_30_60';
  else if (area <= 95) chosenId = 'tipe_45_90';
  else if (area <= 125) chosenId = 'tipe_60_120';
  else chosenId = 'tipe_70_126_japandi';

  if (!INDONESIA_HOUSE_TEMPLATES.some((t) => t.id === chosenId)) {
    chosenId = INDONESIA_HOUSE_TEMPLATES[0].id;
  }
  const built = buildIndonesiaTemplateProject(chosenId);
  return {
    projectName: built.template?.name || 'Fallback Template Rumah',
    levels: built.levels,
    elements: built.elements,
    civilNotes: [
      `Fallback cerdas aktif menggunakan template "${built.template?.name}" karena respons AI gagal diparsing.`,
      'Silakan edit bebas atau kirim ulang prompt revisi.',
    ],
    usedFallbackTemplateId: chosenId,
  };
}
