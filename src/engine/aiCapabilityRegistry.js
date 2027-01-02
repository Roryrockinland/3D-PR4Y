/**
 * AI Feature & Capability Registry + Smart Asset Matcher (3D-PR4Y Agentic BIM)
 * ---------------------------------------------------------------------------
 * Exposes a structured, token-efficient capability index covering:
 * - Core BIM element types & materials
 * - All 28 built-in `familyId`s from `familyEngine.js`
 * - MEP catalogs (`ELECTRICITY_CATALOG`, `PVC_PIPE_CATALOG`)
 * - Portal/IndexedDB GLB catalog (tier-aware: FREE / PRO / ENTERPRISE)
 * - Direct viewport & tool commands
 * - Scoped Capability Injection (only injects relevant slices per intent!)
 * - Ecosystem Bridge unmet asset demand logger for Portal Admin analytics
 */

import { DEFAULT_FAMILIES } from './familyEngine.js';
import { ELECTRICITY_CATALOG, PVC_PIPE_CATALOG } from './mepPropertyCatalog.js';

const UNMET_DEMAND_KEY = 'pr4y_ai_unmet_asset_demand_v1';

export const CORE_ELEMENT_TYPES = [
  'wall',
  'glassWall',
  'door',
  'window',
  'floor',
  'ceiling',
  'roof',
  'sengRoof',
  'stair',
  'column',
  'beam',
  'foundation',
  'family',
  'room',
  'pool',
  'electricity',
  'pvcPipe',
  'glbmodel',
];

export const VIEWPORT_CAPABILITIES = [
  { action: 'toggle_rcc', description: 'Tampilkan/sembunyikan overlay tulangan besi & kuda-kuda (RCC / Besi)' },
  { action: 'toggle_conduit', description: 'Tampilkan/sembunyikan overlay pipa conduit listrik L/N/PE' },
  { action: 'toggle_underground', description: 'Tampilkan/sembunyikan mode bawah tanah (pondasi, sloof, pipa Y<0)' },
  { action: 'toggle_line_art', description: 'Tampilkan/sembunyikan gaya Line-Art / Hidden Line' },
  { action: 'toggle_xray', description: 'Aktifkan/matikan mode X-Ray transparan' },
  { action: 'toggle_sun_path', description: 'Aktifkan/matikan simulasi arah matahari pagi-sore (Sun Path)' },
  { action: 'toggle_walkthrough', description: 'Masuk/keluar mode Walkthrough jalan dalam ruangan' },
  { action: 'focus_element', description: 'Fokuskan kamera 3D ke elemen tertentu berdasarkan id atau nama' },
  { action: 'jump_camera', description: 'Pindah kamera ke preset (front/side/top/iso) atau Scene tersimpan' },
  { action: 'connect_pipes', description: 'Sambungkan dua pipa PVC otomatis (auto/align/elbow90/tee/offset45)' },
  { action: 'place_family', description: 'Pasang properti/furnitur/utilitas dari katalog family atau GLB' },
  { action: 'run_clash_audit', description: 'Jalankan deteksi clash 3D & audit safety kontraktor' },
  { action: 'start_swarm', description: 'Putar animasi konstruksi 2D→3D Maket / AI Build Swarm' },
  { action: 'export_pitch_package', description: 'Siapkan paket presentasi klien (Proposal PDF + RAB Excel + DED A3)' },
];

function isTierAllowed(itemTier = 'FREE', userTier = 'FREE', freeAllModels = false) {
  if (freeAllModels) return true;
  const rank = { FREE: 0, PRO: 1, ENTERPRISE: 2 };
  const req = rank[String(itemTier || 'FREE').toUpperCase()] ?? 0;
  const cur = rank[String(userTier || 'FREE').toUpperCase()] ?? 0;
  return cur >= req;
}

/**
 * Builds the live capability registry combining built-in families, MEP catalogs,
 * and optional Portal/IndexedDB GLB catalog entries.
 */
export function buildCapabilityRegistry({
  customFamilies = null,
  glbCatalog = [],
  userTier = 'FREE',
  freeAllModels = false,
} = {}) {
  const families = (Array.isArray(customFamilies) && customFamilies.length > 0 ? customFamilies : DEFAULT_FAMILIES).map(
    (f) => ({
      id: f.id,
      name: f.name,
      category: f.category || 'furniture',
      dimensions: f.dimensions || [1, 1, 1],
    })
  );

  const electricity = ELECTRICITY_CATALOG.map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category || 'lighting',
    watts: e.watts || 0,
  }));

  const pipes = PVC_PIPE_CATALOG.map((p) => ({
    id: p.id,
    name: p.name,
    diameterMm: p.diameterMm || 50,
    system: p.system || 'clean',
  }));

  const eligibleGlb = (Array.isArray(glbCatalog) ? glbCatalog : [])
    .filter((g) => g && g.enabled !== false && isTierAllowed(g.tier || g.accessTier, userTier, freeAllModels))
    .map((g) => ({
      id: g.id || g.slug,
      name: g.name || g.title || g.id,
      category: g.category || 'furniture',
      tier: String(g.tier || g.accessTier || 'FREE').toUpperCase(),
      source: g.source || 'portal',
    }));

  return {
    elementTypes: CORE_ELEMENT_TYPES,
    families,
    electricity,
    pipes,
    glbModels: eligibleGlb,
    viewportActions: VIEWPORT_CAPABILITIES,
    userTier: String(userTier || 'FREE').toUpperCase(),
  };
}

/**
 * Smart Asset Matcher (Tier-Aware):
 * Priority 1: Matching GLB from Portal/IndexedDB catalog
 * Priority 2: Matching built-in Family (28 families)
 * Priority 3: Parametric fallback + unmet demand log for Portal Admin & Prop Studio handoff
 */
export function matchAssetForIntent(query = '', registry = null) {
  const reg = registry || buildCapabilityRegistry();
  const q = String(query || '').toLowerCase().trim();
  if (!q) return { source: 'none', item: null, offerPropStudio: false };

  const tokens = q.split(/[\s,._/-]+/).filter((t) => t.length >= 2);
  const scoreMatch = (text = '') => {
    const lower = String(text || '').toLowerCase();
    if (lower === q) return 100;
    if (lower.includes(q)) return 80;
    let hits = 0;
    for (const tk of tokens) {
      if (lower.includes(tk)) hits += 1;
    }
    return tokens.length > 0 ? Math.round((hits / tokens.length) * 60) : 0;
  };

  // 1. Check GLB catalog first
  let bestGlb = null;
  let bestGlbScore = 0;
  for (const g of reg.glbModels || []) {
    const sc = Math.max(scoreMatch(g.name), scoreMatch(g.id), scoreMatch(`${g.category} ${g.name}`));
    if (sc > bestGlbScore) {
      bestGlbScore = sc;
      bestGlb = g;
    }
  }
  if (bestGlb && bestGlbScore >= 40) {
    return { source: 'glb', item: bestGlb, score: bestGlbScore, offerPropStudio: false };
  }

  // 2. Check built-in 28 families
  let bestFam = null;
  let bestFamScore = 0;
  for (const f of reg.families || []) {
    const sc = Math.max(scoreMatch(f.name), scoreMatch(f.id), scoreMatch(`${f.category} ${f.name}`));
    if (sc > bestFamScore) {
      bestFamScore = sc;
      bestFam = f;
    }
  }
  if (bestFam && bestFamScore >= 35) {
    return { source: 'family', item: bestFam, score: bestFamScore, offerPropStudio: false };
  }

  // 3. Fallback parametric + log unmet demand for Portal Admin analytics
  recordUnmetAssetDemand(q);
  return {
    source: 'parametric',
    item: { name: query, category: 'custom_prop' },
    score: 0,
    offerPropStudio: true,
    propStudioHint: `Aset "${query}" belum ada di katalog. Anda bisa membuatnya 1-klik di Prop Studio.`,
  };
}

export function recordUnmetAssetDemand(query = '') {
  const clean = String(query || '').trim().toLowerCase().slice(0, 80);
  if (!clean || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(UNMET_DEMAND_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[clean] = (Number(map[clean]) || 0) + 1;
    window.localStorage.setItem(UNMET_DEMAND_KEY, JSON.stringify(map));
    return Object.entries(map).map(([term, count]) => ({ term, count }));
  } catch {
    return [];
  }
}

export function getUnmetAssetDemandLog() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(UNMET_DEMAND_KEY);
    const map = raw ? JSON.parse(raw) : {};
    return Object.entries(map)
      .map(([term, count]) => ({ term, count: Number(count) || 0 }))
      .sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

/**
 * Scoped Capability Injection (Token-Saving Strategy #4):
 * Only injects the exact subset of 3D-PR4Y capabilities needed for the detected intent.
 */
export function buildScopedCapabilityPrompt(intent = 'build_new', registry = null) {
  const reg = registry || buildCapabilityRegistry();

  if (intent === 'direct_action') {
    const actionsList = reg.viewportActions.map((a) => `${a.action} (${a.description})`).join('; ');
    return `KONTROL LANGSUNG 3D-PR4Y (kembalikan { "mode": "actions", "actions": [...], "answer": "..." }): ${actionsList}.`;
  }

  if (intent === 'consult_audit') {
    return 'MODE AUDIT KONTRAKTOR: fokus pada analisis SNI/kode bangunan, struktur, RAB, dan clash; kembalikan mode "answer" atau "patch" perbaikan ringan.';
  }

  const famCompact = reg.families.map((f) => `${f.id}:${f.name}`).join(', ');
  const mepCompact = [
    ...reg.electricity.slice(0, 8).map((e) => e.id),
    ...reg.pipes.slice(0, 6).map((p) => p.id),
  ].join(', ');
  const glbCompact =
    reg.glbModels.length > 0
      ? `\n- Katalog GLB Aktif (${reg.userTier}): ${reg.glbModels.slice(0, 12).map((g) => `${g.id}:${g.name}`).join(', ')}.`
      : '';

  return [
    'KATALOG KEMAMPUAN TERINTEGRASI 3D-PR4Y:',
    `- Family bawaan (${reg.families.length}): ${famCompact}.`,
    `- MEP Listrik & Pipa PVC: ${mepCompact}.` + glbCompact,
    '- Protokol Multi-Intent: Anda boleh mengembalikan mode "blueprint" (bangunan baru), "patch" (revisi elemen tertentu), "actions" (kontrol viewport/alat langsung), atau "answer" (konsultasi).',
  ].join('\n');
}
