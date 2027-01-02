/**
 * Silent Prompt Enricher, Intent Router, Project DNA & Compact Scene Context
 * ---------------------------------------------------------------------------
 * 0 ms, 0 extra LLM tokens: deterministically enriches short user prompts
 * into structured contractor briefs, builds compact scene summaries (~600-1500
 * tokens instead of raw 28KB JSON dumps), learns recurring user preferences,
 * and offers 3 Quick Clarification Cards when a prompt is too vague.
 */

import { detectBuildingCodeFromText, getBuildingCodeProfile, formatBuildingCodePromptBlock } from './buildingCodeProfiles.js';
import { computeBuildableEnvelope, computeTropicalOrientationAdvice } from './siteLandEngine.js';

const PREF_MEMORY_KEY = 'pr4y_ai_user_preferences_v1';

export const DEFAULT_USER_PREFERENCES = {
  followUserStyle: true,
  preferredCeilingHeightM: null,
  preferredWallMaterial: null,
  preferredFloorMaterial: null,
  preferredWindowStyle: null,
  preferredRoofStyle: null,
  editCounts: {},
};

export function loadAiUserPreferences() {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(PREF_MEMORY_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFERENCES };
    return { ...DEFAULT_USER_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function saveAiUserPreferences(prefs = {}) {
  const merged = { ...loadAiUserPreferences(), ...prefs };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREF_MEMORY_KEY, JSON.stringify(merged));
    } catch { /* ignore */ }
  }
  return merged;
}

/**
 * AI Preference Memory (Tahap 4 #19): learns recurring user corrections locally.
 */
export function recordUserPreferenceCorrection(field, value) {
  if (!field || value === undefined || value === null || value === '') return loadAiUserPreferences();
  const cur = loadAiUserPreferences();
  const key = `${field}:${value}`;
  const counts = { ...(cur.editCounts || {}) };
  counts[key] = (Number(counts[key]) || 0) + 1;
  const next = { ...cur, editCounts: counts };
  // Promote to active preference once user makes the same choice >= 2 times
  if (counts[key] >= 2) {
    if (field === 'ceilingHeightM') next.preferredCeilingHeightM = Number(value);
    if (field === 'wallMaterial') next.preferredWallMaterial = String(value);
    if (field === 'floorMaterial') next.preferredFloorMaterial = String(value);
    if (field === 'windowStyle') next.preferredWindowStyle = String(value);
    if (field === 'roofStyle') next.preferredRoofStyle = String(value);
  }
  return saveAiUserPreferences(next);
}

/**
 * Extracts Project DNA from an active project so future room/floor additions
 * match the exact material palette, ceiling height, roof style, and code profile.
 */
export function extractProjectDna(elements = [], levels = [], extras = {}) {
  const walls = (elements || []).filter((e) => e.type === 'wall');
  const floors = (elements || []).filter((e) => e.type === 'floor');
  const roofs = (elements || []).filter((e) => e.type === 'roof' || e.type === 'sengRoof');
  const doors = (elements || []).filter((e) => e.type === 'door');
  const windows = (elements || []).filter((e) => e.type === 'window');

  const modeOf = (arr, fn, fallback) => {
    const freq = new Map();
    for (const item of arr) {
      const v = fn(item);
      if (v === undefined || v === null || v === '') continue;
      freq.set(v, (freq.get(v) || 0) + 1);
    }
    let best = fallback;
    let bestN = 0;
    for (const [k, n] of freq.entries()) {
      if (n > bestN) {
        best = k;
        bestN = n;
      }
    }
    return best;
  };

  return {
    wallMaterial: modeOf(walls, (w) => w.material, 'aci_plaster'),
    wallThicknessM: Number(modeOf(walls, (w) => w.dimensions?.[2], 0.2)) || 0.2,
    ceilingHeightM: Number(modeOf(walls, (w) => w.dimensions?.[1], 3.2)) || 3.2,
    floorMaterial: modeOf(floors, (f) => f.material, 'room_granite'),
    roofStyle: modeOf(roofs, (r) => r.roofStyle, 'hip'),
    doorStyle: modeOf(doors, (d) => d.doorStyle, 'panel'),
    windowStyle: modeOf(windows, (w) => w.windowStyle, 'casement'),
    levelCount: Array.isArray(levels) ? Math.max(1, levels.length - 1) : 1,
    buildingCodeId: extras.buildingCodeId || 'ID_SNI',
    visionDna: extras.visionDna || null,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Classifies user intent locally (0 ms, 0 tokens).
 */
export function detectUserIntent(prompt = '', { images = [], hasPreviousProject = false, selectedElement = null, workMode = 'continue' } = {}) {
  const txt = String(prompt || '').trim().toLowerCase();

  // Vision scenarios take priority when images are attached
  if (Array.isArray(images) && images.length > 0) {
    const hasFloorplan = images.some((im) => /denah|plan|floor/i.test(`${im.tag || ''} ${im.name || ''}`));
    const hasPhoto = images.some((im) => /tampak|foto|photo|fasad|atap|exterior/i.test(`${im.tag || ''} ${im.name || ''}`));
    if (hasFloorplan && hasPhoto) return 'dual_vision_fusion';
    if (hasPhoto && !hasFloorplan) return 'photo_clone';
    return 'dual_vision_fusion';
  }

  // 1-Click Contractor Pitch & DED Package
  if (/(paket\s+presentasi|pitch\s+klien|ekspor\s+lengkap|proposal\s+rab\s+ded|siapkan\s+presentasi)/.test(txt)) {
    return 'pitch_package';
  }

  // Multi-Option 3 Scenarios Comparison
  if (/(3\s*opsi|tiga\s*opsi|bandingkan\s+desain|opsi\s+skenario|pilihan\s+desain)/.test(txt)) {
    return 'multi_option';
  }

  // Mode Rumah Tumbuh (Phased Construction)
  if (/(rumah\s+tumbuh|tahap\s*1.*tahap\s*2|siap\s+lantai\s*2|phased)/.test(txt)) {
    return 'phased_grow_house';
  }

  // Direct viewport / tool action commands
  if (
    /^(nyalakan|matikan|aktifkan|nonaktifkan|tampilkan|sembunyikan|lihat|fokus|geser\s+kamera|sambung\s+pipa|putar\s+swarm|simulasi\s+matahari|walkthrough|undo\s+ai|mode\s+(underground|xray|x-ray|line[\s-]?art|rcc|besi|conduit))/.test(txt) ||
    /(tampilkan\s+(besi|rcc|tulangan|conduit|bawah\s+tanah|underground|line[\s-]?art)|simulasi\s+matahari|sambung\s+pipa|undo\s+ai)/.test(txt)
  ) {
    return 'direct_action';
  }

  // Audit / consultation only
  if (/(audit|cek\s+(sni|safety|clash|rab|struktur|keamanan)|berapa\s+(biaya|rab|luas)|evaluasi|review\s+desain)/.test(txt) && !/(buat|bangun|ubah|ganti|tambah|hapus)/.test(txt)) {
    return 'consult_audit';
  }

  // Point-to-edit or patch revision on an existing project
  if (selectedElement) return 'revise_patch';
  if (
    hasPreviousProject &&
    workMode === 'continue' &&
    /(ubah|ganti|geser|tambah|hapus|perbesar|perkecil|cat|revisi|perbaiki|pindahkan|naikkan|turunkan|pasang)/.test(txt) &&
    !/(buat\s+baru|mulai\s+dari\s+nol|desain\s+baru)/.test(txt)
  ) {
    return 'revise_patch';
  }

  return 'build_new';
}

/**
 * Generates 3 Quick Option Cards when user prompt is too short/vague (<= 4 words, no dimensions/rooms).
 */
export function buildQuickClarificationCards(prompt = '', { widthM = 8, lengthM = 12 } = {}) {
  const txt = String(prompt || '').trim();
  const words = txt.split(/\s+/).filter(Boolean);
  const hasSpecifics = /(\d+\s*(kamar|lantai|lt|kt|km|juta|jt|m\b)|minimalis|tropis|ruko|villa|klasik|industrial|ubah|ganti|tampilkan|nyalakan)/i.test(txt);
  if (words.length === 0 || words.length > 5 || hasSpecifics) return [];

  return [
    {
      id: 'quick-compact',
      title: 'Minimalis 1 Lantai (Efisien)',
      subtitle: `${widthM}×${lengthM} m • 2 KT, 1 KM, Carport, Atap Limas`,
      prompt: `${txt} — rumah minimalis 1 lantai lahan ${widthM}×${lengthM}m, 2 kamar tidur, ruang tamu & keluarga, dapur, 1 KM/WC, carport depan, atap limas, standar SNI.`,
    },
    {
      id: 'quick-tropical',
      title: 'Tropis Modern 2 Lantai',
      subtitle: `${widthM}×${lengthM} m • 3 KT, 2 KM, Balkon & Ventilasi Silang`,
      prompt: `${txt} — rumah tropis modern 2 lantai lahan ${widthM}×${lengthM}m, 3 kamar tidur, 2 KM/WC, ruang keluarga lega, balkon depan, taman belakang, ventilasi silang optimal.`,
    },
    {
      id: 'quick-grow',
      title: 'Rumah Tumbuh (Tahap 1 Siap L2)',
      subtitle: `${widthM}×${lengthM} m • Bangun L1 dulu, struktur & stek siap L2`,
      prompt: `${txt} — rumah tumbuh lahan ${widthM}×${lengthM}m, Tahap 1 bangun Lantai 1 (2 KT, 1 KM, ruang keluarga, dapur) dengan struktur pondasi & kolom siap Lantai 2 + zona tangga cadangan.`,
    },
  ];
}

/**
 * Silent Prompt Enricher (0 ms, 0 extra LLM tokens):
 * Compiles a short user request + siteConfig + buildingCode + Project DNA + User Preferences
 * into an explicit contractor technical brief sent silently to the LLM.
 */
export function enrichUserPrompt(
  rawPrompt = '',
  {
    scaleWidthM = 8,
    landLengthM = 12,
    floorCount = 1,
    buildingShape = 'minimalis',
    roofStyle = 'auto',
    budgetTargetIdr = 0,
    siteConfig = null,
    buildingCodeId = null,
    projectDna = null,
    userPreferences = null,
    selectedElement = null,
    images = [],
    hasPreviousProject = false,
    workMode = 'continue',
  } = {}
) {
  const cleanPrompt = String(rawPrompt || '').trim();
  const intent = detectUserIntent(cleanPrompt, { images, hasPreviousProject, selectedElement, workMode });
  const resolvedCodeId = buildingCodeId || projectDna?.buildingCodeId || detectBuildingCodeFromText(cleanPrompt);
  const codeProfile = getBuildingCodeProfile(resolvedCodeId);
  const prefs = userPreferences || loadAiUserPreferences();

  // Extract inline dimensions or floor counts if user typed them in prompt
  const dimMatch = cleanPrompt.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i);
  const parsedW = dimMatch ? Number(dimMatch[1].replace(',', '.')) : Number(scaleWidthM) || 8;
  const parsedL = dimMatch ? Number(dimMatch[2].replace(',', '.')) : Number(landLengthM) || 12;
  const floorMatch = cleanPrompt.match(/(\d)\s*(?:lantai|lt|tingkat|story|stories)/i);
  const parsedFloors = floorMatch ? Math.max(1, Math.min(3, Number(floorMatch[1]))) : Number(floorCount) || 1;

  const envelope = computeBuildableEnvelope(siteConfig, {
    widthM: parsedW,
    depthM: parsedL,
    gsbFrontM: siteConfig ? siteConfig.gsbFrontM : 0,
    setbackSideM: siteConfig ? siteConfig.setbackSideM : 0,
    setbackBackM: siteConfig ? siteConfig.setbackBackM : 0,
    maxKdbPct: siteConfig ? siteConfig.maxKdbPct : codeProfile.maxKdbPct,
  });

  const climateAdvice = computeTropicalOrientationAdvice(
    siteConfig?.northAngle ?? 0,
    siteConfig?.roadSide || 'south'
  );

  // Merge Project DNA & learned User Preferences cleanly
  const targetCeilingH =
    (prefs.followUserStyle && prefs.preferredCeilingHeightM) ||
    projectDna?.ceilingHeightM ||
    codeProfile.recommendedCeilingHeightM;
  const targetWallMat =
    (prefs.followUserStyle && prefs.preferredWallMaterial) ||
    projectDna?.wallMaterial ||
    'aci_plaster';
  const targetFloorMat =
    (prefs.followUserStyle && prefs.preferredFloorMaterial) ||
    projectDna?.floorMaterial ||
    'room_granite';
  const targetRoofStyle =
    roofStyle && roofStyle !== 'auto'
      ? roofStyle
      : (prefs.followUserStyle && prefs.preferredRoofStyle) || projectDna?.roofStyle || 'hip';

  const briefLines = [
    `[SILENT CONTRACTOR BRIEF • Intent: ${intent.toUpperCase()}]`,
    `1. Lahan & Amplop Terbangun Bersih (WAJIB ANTI-OFFSIDE): Lahan ${parsedW}×${parsedL} m | Area terbangun bersih X:[${envelope.minX}..${envelope.maxX}] (${envelope.widthM} m), Z:[${envelope.minZ}..${envelope.maxZ}] (${envelope.depthM} m) | GSB depan ${envelope.gsbFrontM} m, KDB maks ${envelope.maxKdbPct}% (maks tapak ${envelope.maxFootprintAreaM2} m²).`,
    `2. Konfigurasi Bangunan: ${parsedFloors} lantai, gaya "${buildingShape}", atap "${targetRoofStyle}", tinggi plafon ${targetCeilingH} m, dinding "${targetWallMat}", lantai "${targetFloorMat}".`,
    `3. Orientasi Iklim & Matahari: ${climateAdvice.note}`,
    formatBuildingCodePromptBlock(resolvedCodeId),
    `4. Aturan Kontraktor Implisit: wajib ada teras/pintu utama menghadap jalan (${envelope.roadSide}), sirkulasi 100% ruangan terhubung pintu (0 ruang buntu), zona basah KM/dapur terklaster, kolom hanya di sudut/pertemuan dinding (load path menerus L2→L1→pondasi), bentang ≤ ${codeProfile.maxUnbracedBeamSpanM} m.`,
  ];

  if (budgetTargetIdr > 0) {
    briefLines.push(`5. Target Budget Klien: Rp ${Math.round(budgetTargetIdr / 1_000_000)} juta (prioritaskan efisiensi bentang & finishing tanpa menurunkan standar safety ${codeProfile.shortLabel}).`);
  }
  if (selectedElement) {
    briefLines.push(
      `6. Mode Point-to-Edit AKTIF: fokus revisi pada elemen "${selectedElement.name}" (id: ${selectedElement.id}, type: ${selectedElement.type}, level: ${selectedElement.levelId}, pos: [${(selectedElement.position || []).join(',')}], dim: [${(selectedElement.dimensions || []).join(',')}]). JANGAN ubah elemen lain!`
    );
  }
  if (projectDna?.visionDna) {
    briefLines.push(`7. Vision Architectural DNA Tersimpan (Cache): ${String(projectDna.visionDna).slice(0, 600)}`);
  }

  const quickCards = buildQuickClarificationCards(cleanPrompt, { widthM: parsedW, lengthM: parsedL });

  return {
    rawPrompt: cleanPrompt,
    intent,
    buildingCodeId: resolvedCodeId,
    codeProfile,
    envelope,
    climateAdvice,
    resolvedSpecs: {
      widthM: parsedW,
      lengthM: parsedL,
      buildableWidthM: envelope.widthM,
      buildableDepthM: envelope.depthM,
      floorCount: parsedFloors,
      ceilingHeightM: targetCeilingH,
      wallMaterial: targetWallMat,
      floorMaterial: targetFloorMat,
      roofStyle: targetRoofStyle,
    },
    technicalBriefText: briefLines.join('\n'),
    quickCards,
  };
}

/**
 * Compact Scene Context Builder (Token-Saving Strategy #2):
 * Compresses the active project into ~300–1,500 tokens (instead of raw 28KB JSON)
 * while preserving exact IDs, levels, room zones, selected element, and site bounds.
 */
export function buildCompactSceneContext(project = null, { selectedElement = null, siteConfig = null, projectDna = null } = {}) {
  if (!project || !Array.isArray(project.elements)) return '';

  const els = project.elements;
  const lvls = Array.isArray(project.levels) ? project.levels : [];

  // Point-to-Edit ultra-compact mode (~300-500 tokens)
  if (selectedElement) {
    const neighbors = els
      .filter((e) => e.id !== selectedElement.id && e.levelId === selectedElement.levelId)
      .filter((e) => {
        const d = Math.hypot((e.position?.[0] || 0) - (selectedElement.position?.[0] || 0), (e.position?.[2] || 0) - (selectedElement.position?.[2] || 0));
        return d <= 4.0 || e.id === selectedElement.hostId || e.hostId === selectedElement.id;
      })
      .slice(0, 12)
      .map((e) => ({ id: e.id, type: e.type, name: e.name, pos: e.position, dim: e.dimensions, mat: e.material, hostId: e.hostId || undefined }));

    return JSON.stringify({
      mode: 'point_to_edit_compact',
      projectName: project.projectName || '3D-PR4Y Project',
      levels: lvls.map((l) => ({ id: l.id, elev: l.elevation })),
      selected: {
        id: selectedElement.id,
        type: selectedElement.type,
        name: selectedElement.name,
        levelId: selectedElement.levelId,
        pos: selectedElement.position,
        dim: selectedElement.dimensions,
        rot: selectedElement.rotation,
        mat: selectedElement.material,
        hostId: selectedElement.hostId || undefined,
      },
      nearbyElements: neighbors,
      totalElements: els.length,
    });
  }

  // Standard compact summary (~600-1,500 tokens)
  const counts = {};
  for (const e of els) counts[e.type] = (counts[e.type] || 0) + 1;

  const rooms = els
    .filter((e) => e.type === 'room')
    .slice(0, 24)
    .map((r) => ({ id: r.id, name: r.name, lvl: r.levelId, pos: r.position, dim: r.dimensions }));

  const keyWalls = els
    .filter((e) => e.type === 'wall' || e.type === 'glassWall')
    .slice(0, 32)
    .map((w) => ({ id: w.id, name: w.name, lvl: w.levelId, pos: w.position, dim: w.dimensions, rotY: w.rotation?.[1] || 0, mat: w.material, locked: Boolean(w.locked || w.userLocked) || undefined }));

  const openings = els
    .filter((e) => e.type === 'door' || e.type === 'window')
    .slice(0, 32)
    .map((o) => ({ id: o.id, type: o.type, name: o.name, hostId: o.hostId, off: o.offsetAlongWall, dim: o.dimensions }));

  const roofs = els
    .filter((e) => e.type === 'roof' || e.type === 'sengRoof')
    .slice(0, 6)
    .map((r) => ({ id: r.id, name: r.name, lvl: r.levelId, style: r.roofStyle, dim: r.dimensions, mat: r.material }));

  return JSON.stringify({
    mode: 'compact_scene_summary',
    projectName: project.projectName || '3D-PR4Y Project',
    counts,
    levels: lvls.map((l) => ({ id: l.id, elev: l.elevation })),
    envelope: siteConfig ? computeBuildableEnvelope(siteConfig) : null,
    projectDna: projectDna ? { wallMat: projectDna.wallMaterial, floorMat: projectDna.floorMaterial, ceilH: projectDna.ceilingHeightM, roof: projectDna.roofStyle, code: projectDna.buildingCodeId } : null,
    rooms,
    walls: keyWalls,
    openings,
    roofs,
  });
}
