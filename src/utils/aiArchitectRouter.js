/**
 * AI Architect & Civil Engine Router (3D-PR4Y v37.5)
 * - Multi-Provider: Gemini, Claude, OpenAI, atau Custom Proxy Server
 * - Multi-Image Upload (Denah L1, Denah L2, Tampak/Atap, Catatan Bahan)
 * - Client-Side Validator & Auto-Snapper
 */

import {
  repairJsonString,
  applyAiPatchToProject,
  enforceArchitecturalLayoutRules,
} from '../engine/aiLayoutValidator.js';

export { repairJsonString, applyAiPatchToProject };

const AI_CFG_KEY = 'pr4y_ai_router_config';
const AI_SESSION_KEY = 'pr4y_ai_session_api_key';

export const AI_PROVIDERS = [
  { id: 'gemini', name: 'Google Gemini (2.5 Flash Vision)', defaultModel: 'gemini-2.5-flash' },
  { id: 'claude', name: 'Anthropic Claude (Sonnet Vision)', defaultModel: 'claude-3-7-sonnet-latest' },
  { id: 'openai', name: 'OpenAI GPT-4o Vision', defaultModel: 'gpt-4o-mini' },
  { id: 'nvidia_nim', name: 'NVIDIA NIM (build.nvidia.com)', defaultModel: 'meta/llama-3.2-11b-vision-instruct' },
  { id: 'proxy', name: 'Custom Proxy Server', defaultModel: 'default' },
];

export function loadAiConfig() {
  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const def = {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    proxyUrl: '',
    proxyAuthHeader: 'bearer', // 'bearer' | 'x-api-key'
    proxyFormat: 'auto', // 'auto' | 'openai' | 'custom'
    useDevProxy: isLocalHost,
    sessionOnlyKey: false,
  };
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(AI_CFG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const sessionKey = window.sessionStorage?.getItem(AI_SESSION_KEY) || '';
    const merged = { ...def, ...parsed };
    if (merged.sessionOnlyKey || (!merged.apiKey && sessionKey)) {
      merged.apiKey = sessionKey || merged.apiKey || '';
    }
    return merged;
  } catch {
    return def;
  }
}

export function saveAiConfig(cfg) {
  if (typeof window === 'undefined') return;
  try {
    if (cfg?.sessionOnlyKey) {
      window.sessionStorage?.setItem(AI_SESSION_KEY, String(cfg.apiKey || ''));
      const sanitized = { ...cfg, apiKey: '' };
      window.localStorage.setItem(AI_CFG_KEY, JSON.stringify(sanitized));
    } else {
      window.sessionStorage?.removeItem(AI_SESSION_KEY);
      window.localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Abaikan jika storage diblokir
  }
}

export const PR4Y_AI_SYSTEM_PROMPT = [
  'Anda adalah Arsitek Senior & Insinyur Teknik Sipil (Civil AI) untuk aplikasi BIM 3D-PR4Y.',
  'Tugas Anda: menerjemahkan brief/chat pengguna, ukuran tanah (Lebar X × Panjang Z), bentuk bangunan, jumlah lantai, gaya atap, dan/atau gambar denah',
  'menjadi SATU objek JSON BIM 3D yang lengkap, proporsional, rapi, tanpa markdown berlebih.',
  'Aturan Sistem Koordinat (WAJIB):',
  '- Satuan: METER. Sumbu Y adalah vertikal (elevasi). Lantai 1 dasar pada Y = 0.',
  '- Tanah berpusat di titik (0, 0): rentang X = [-lebarTanah/2, +lebarTanah/2], rentang Z = [-panjangTanah/2, +panjangTanah/2].',
  '- Pastikan SEMUA elemen bangunan muat di dalam batas tanah (sisakan sempadan/halaman bila relevan).',
  '- Dinding (wall): dimensions = [panjang, tinggi, tebal=0.2]. Posisi Y dinding L1 = tinggi/2. Dinding sejajar sumbu Z memakai rotation [0, 1.5708, 0].',
  '- Sambungan dinding sudut harus rapat di koordinat corner TANPA duplikat dinding segaris (collinear) dan TANPA overlap. Dinding sekat dalam WAJIB berhenti tepat di muka dalam dinding luar (panjang = jarak antar dinding - 0.2m).',
  '- Setiap lantai bertingkat memiliki floor (tebal 0.16–0.2), ceiling (di bagian atas ruang), dinding eksterior + sekat ruangan, column di sudut struktur (0.25–0.35m), beam ring atas, foundation di bawah kolom/sudut.',
  '- Jika >= 2 lantai, tambahkan elemen stair yang menghubungkan L1 ke L2 (dan seterusnya).',
  '- Pintu (door) & Jendela (window): WAJIB memiliki hostId merujuk ke id dinding pada levelId yang SAMA, rotation sama dengan dinding host, offsetAlongWall diukur dari pusat dinding pada sumbu X lokal, sillHeight dari dasar dinding (pintu = 0, jendela = 0.9–1.0). Pastikan |offsetAlongWall| + lebar/2 <= panjangDinding/2, sillHeight + tinggi <= tinggiDinding, DAN beri jarak bersih minimal 0.30 m antar tepi pintu & jendela pada dinding yang sama (JANGAN menempel/overlap).',
  '- Atap (roof): ditempatkan di level atap paling atas, duduk rapi di atas puncak dinding dengan overhang 0.5–0.8 m. Jika bangunan berbentuk huruf L gunakan "l_hip" / "l_gable"; huruf U gunakan "u_hip"; huruf T gunakan "t_hip".',
  '- Gunakan ruangan (room) untuk tiap zona ruang agar label & luas terhitung.',
  '- MATERIAL LOGIS (WAJIB): Jika user meminta "full acian", "plester", atau "cat", terapkan material aci_plaster/hebel HANYA pada elemen wall (dinding). JANGAN PERNAH memberi material aci_plaster/brick/concrete/cat pada window (WAJIB "glass"), glassWall (WAJIB "curtain_wall_glass"), door (WAJIB "wood"/"wood_hpl"), pool ("pool_mosaic"), atau roof ("roofTile"/"metalRoof").',
  'Format JSON WAJIB:',
  '{',
  '  "projectName": "string",',
  '  "levels": [{ "id": "L1", "name": "Level 1 - Lantai Dasar", "elevation": 0 }, { "id": "L2", "name": "Level 2 - Atap", "elevation": 3.2 }],',
  '  "elements": [',
  '    { "id": "fl-1", "type": "floor", "name": "Pelat Lantai 1", "levelId": "L1", "position": [0, -0.1, 0], "dimensions": [6.4, 0.2, 6.4], "rotation": [0, 0, 0], "material": "concrete" },',
  '    { "id": "w-1", "type": "wall", "name": "Dinding Depan", "levelId": "L1", "position": [0, 1.6, 3], "dimensions": [6, 3.2, 0.2], "rotation": [0, 0, 0], "material": "brick" },',
  '    { "id": "d-1", "type": "door", "name": "Pintu Utama", "levelId": "L1", "position": [-1, 1.05, 3], "dimensions": [1, 2.1, 0.24], "rotation": [0, 0, 0], "material": "wood", "hostId": "w-1", "offsetAlongWall": -1, "sillHeight": 0 },',
  '    { "id": "r-1", "type": "roof", "name": "Atap Utama", "levelId": "L2", "position": [0, 4.2, 0], "dimensions": [7.2, 2.0, 7.2], "rotation": [0, 0, 0], "material": "roofTile", "roofStyle": "hip", "roofCoveringType": "tile", "tileStyle": "genteng_morando", "pitchDeg": 26, "overhang": 0.6 }',
  '  ],',
  '  "civilNotes": ["Ringkasan tata ruang, struktur, sirkulasi udara & saran teknis singkat"]',
  '}',
  'Tipe elemen valid: wall, door, window, floor, ceiling, roof, sengRoof, stair, column, beam, foundation, family, room, pool.',
  'Pastikan semua angka koordinat finite (bukan NaN), semua dimensions > 0, semua id unik, dan levelId merujuk ke level yang tersedia.',
].join('\n');

function extractJsonObject(rawText) {
  const repaired = repairJsonString(rawText);
  if (!repaired || !repaired.includes('{')) {
    throw new Error('Respons AI tidak mengandung JSON bangunan yang valid.');
  }
  return JSON.parse(repaired);
}

function snapAngleToRightAngles(rad) {
  const n = Number(rad) || 0;
  const step = Math.PI / 2;
  const nearest = Math.round(n / step) * step;
  return Math.abs(n - nearest) < 0.12 ? Number(nearest.toFixed(4)) : Number(n.toFixed(4));
}

function safeVec3(arr, fallback = [0, 0, 0]) {
  if (!Array.isArray(arr) || arr.length < 3) return [...fallback];
  return [
    Number.isFinite(Number(arr[0])) ? Number(Number(arr[0]).toFixed(3)) : fallback[0],
    Number.isFinite(Number(arr[1])) ? Number(Number(arr[1]).toFixed(3)) : fallback[1],
    Number.isFinite(Number(arr[2])) ? Number(Number(arr[2]).toFixed(3)) : fallback[2],
  ];
}

function isExteriorFamilyElement(el) {
  const txt = `${el?.name || ''} ${el?.familyId || ''}`.toLowerCase();
  return /pagar|gerbang|gate|fence|kanopi|canopy|mobil|car|motor|toren|septic|taman|pohon/.test(txt);
}

function getWorldFootprintHalfXZ(el) {
  const [w, , d] = el.dimensions || [1, 1, 1];
  const rotY = Number(el.rotation?.[1]) || 0;
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  return {
    hx: (w * c + d * s) / 2,
    hz: (w * s + d * c) / 2,
  };
}

/**
 * Spatial Grounding & Clearance Solver untuk seluruh hasil AI:
 * - Menempelkan semua furnitur (kasur/sofa/lemari/meja), tangga, dinding, dan kolom tepat ke elevasi lantai (0mm melayang).
 * - Memastikan tangga & furnitur interior berada di dalam batas dinding dengan jarak aman & tidak menabrak tembok.
 * - Mencegah furnitur bertumpuk dengan tangga atau furnitur lainnya.
 * - Memposisikan plafon tepat di bawah puncak dinding & atap tepat di atas dinding.
 */
function autoSeatAndClearAiElements(elements, levels) {
  const elevMap = new Map(levels.map((l) => [l.id, Number(l.elevation) || 0]));
  const wallsByLevel = new Map();
  let maxWallTopY = 0;

  for (const el of elements) {
    const baseElev = elevMap.get(el.levelId) ?? 0;
    const h = el.dimensions[1];

    // 1. Exact vertical grounding per element type
    if (el.type === 'floor' || el.type === 'pool') {
      el.position[1] = Number((baseElev - h / 2).toFixed(3));
    } else if (el.type === 'room') {
      el.position[1] = Number((baseElev + 0.025).toFixed(3));
    } else if (el.type === 'foundation') {
      if (el.position[1] + h / 2 > baseElev) {
        el.position[1] = Number((baseElev - h / 2 - 0.1).toFixed(3));
      }
    } else if (el.type === 'wall' || el.type === 'column' || el.type === 'stair' || el.type === 'family' || el.type === 'glbmodel') {
      el.position[1] = Number((baseElev + h / 2).toFixed(3));
      if (el.type === 'wall') {
        const wallTop = el.position[1] + h / 2;
        if (wallTop > maxWallTopY) maxWallTopY = wallTop;
        if (!wallsByLevel.has(el.levelId)) wallsByLevel.set(el.levelId, []);
        wallsByLevel.get(el.levelId).push(el);
      }
    }
  }

  // 2. Seat beams & ceilings directly beneath walls top & roof cleanly above walls
  for (const el of elements) {
    const baseElev = elevMap.get(el.levelId) ?? 0;
    if (el.type === 'beam') {
      const lvlWalls = wallsByLevel.get(el.levelId) || [];
      const wallH = lvlWalls.length > 0 ? Math.max(...lvlWalls.map((w) => w.dimensions[1])) : 3.2;
      el.position[1] = Number((baseElev + wallH - el.dimensions[1] / 2).toFixed(3));
    } else if (el.type === 'ceiling') {
      const lvlWalls = wallsByLevel.get(el.levelId) || [];
      const wallH = lvlWalls.length > 0 ? Math.max(...lvlWalls.map((w) => w.dimensions[1])) : 3.2;
      el.position[1] = Number((baseElev + wallH - el.dimensions[1] / 2).toFixed(3));
    } else if (el.type === 'roof' || el.type === 'sengRoof') {
      const seatBase = Math.max(baseElev, maxWallTopY);
      el.position[1] = Number((seatBase + el.dimensions[1] / 2 + 0.005).toFixed(3));
    }
  }

  // 3. Keep stairs & interior furniture clear of exterior/partition walls
  const clearance = 0.14;
  const floorItemsByLevel = new Map();

  for (const el of elements) {
    if (el.type !== 'stair' && el.type !== 'family' && el.type !== 'glbmodel') continue;
    if ((el.type === 'family' || el.type === 'glbmodel') && isExteriorFamilyElement(el)) continue;

    const lvlWalls = wallsByLevel.get(el.levelId) || [];
    if (lvlWalls.length === 0) continue;

    const { hx, hz } = getWorldFootprintHalfXZ(el);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const w of lvlWalls) {
      const wh = getWorldFootprintHalfXZ(w);
      minX = Math.min(minX, w.position[0] - wh.hx);
      maxX = Math.max(maxX, w.position[0] + wh.hx);
      minZ = Math.min(minZ, w.position[2] - wh.hz);
      maxZ = Math.max(maxZ, w.position[2] + wh.hz);
    }

    // Clamp inside exterior walls (inner face = +0.10m from wall center line + clearance)
    const wallPad = el.type === 'stair' ? 0.24 : 0.18;
    const innerMinX = minX + wallPad;
    const innerMaxX = maxX - wallPad;
    const innerMinZ = minZ + wallPad;
    const innerMaxZ = maxZ - wallPad;

    if (innerMaxX - innerMinX > hx * 2 + 0.04) {
      el.position[0] = Number(Math.max(innerMinX + hx, Math.min(innerMaxX - hx, el.position[0])).toFixed(3));
    }
    if (innerMaxZ - innerMinZ > hz * 2 + 0.04) {
      el.position[2] = Number(Math.max(innerMinZ + hz, Math.min(innerMaxZ - hz, el.position[2])).toFixed(3));
    }

    // Push clear of overlapping interior partition walls
    for (const w of lvlWalls) {
      const wh = getWorldFootprintHalfXZ(w);
      const isOuter =
        Math.abs(w.position[0] - wh.hx - minX) < 0.15 ||
        Math.abs(w.position[0] + wh.hx - maxX) < 0.15 ||
        Math.abs(w.position[2] - wh.hz - minZ) < 0.15 ||
        Math.abs(w.position[2] + wh.hz - maxZ) < 0.15;
      if (isOuter) continue;

      const ox = hx + wh.hx + clearance - Math.abs(el.position[0] - w.position[0]);
      const oz = hz + wh.hz + clearance - Math.abs(el.position[2] - w.position[2]);
      if (ox > 0 && oz > 0) {
        if (ox < oz) {
          const dir = el.position[0] >= w.position[0] ? 1 : -1;
          el.position[0] = Number((el.position[0] + dir * ox).toFixed(3));
        } else {
          const dir = el.position[2] >= w.position[2] ? 1 : -1;
          el.position[2] = Number((el.position[2] + dir * oz).toFixed(3));
        }
        // Re-clamp inside outer bounds
        if (innerMaxX - innerMinX > hx * 2 + 0.04) {
          el.position[0] = Number(Math.max(innerMinX + hx, Math.min(innerMaxX - hx, el.position[0])).toFixed(3));
        }
        if (innerMaxZ - innerMinZ > hz * 2 + 0.04) {
          el.position[2] = Number(Math.max(innerMinZ + hz, Math.min(innerMaxZ - hz, el.position[2])).toFixed(3));
        }
      }
    }

    if (!floorItemsByLevel.has(el.levelId)) floorItemsByLevel.set(el.levelId, []);
    floorItemsByLevel.get(el.levelId).push({ el, hx, hz, innerMinX, innerMaxX, innerMinZ, innerMaxZ });
  }

  // 4. Separate overlapping floor furniture / stairs on same level (stairs anchored first)
  for (const [, items] of floorItemsByLevel.entries()) {
    items.sort((a, b) => (a.el.type === 'stair' ? -1 : b.el.type === 'stair' ? 1 : 0));
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const pad = 0.12;
        const ox = a.hx + b.hx + pad - Math.abs(b.el.position[0] - a.el.position[0]);
        const oz = a.hz + b.hz + pad - Math.abs(b.el.position[2] - a.el.position[2]);
        if (ox > 0 && oz > 0) {
          if (ox < oz) {
            const dir = b.el.position[0] >= a.el.position[0] ? 1 : -1;
            b.el.position[0] = Number((b.el.position[0] + dir * ox).toFixed(3));
          } else {
            const dir = b.el.position[2] >= a.el.position[2] ? 1 : -1;
            b.el.position[2] = Number((b.el.position[2] + dir * oz).toFixed(3));
          }
          if (b.innerMaxX - b.innerMinX > b.hx * 2 + 0.04) {
            b.el.position[0] = Number(Math.max(b.innerMinX + b.hx, Math.min(b.innerMaxX - b.hx, b.el.position[0])).toFixed(3));
          }
          if (b.innerMaxZ - b.innerMinZ > b.hz * 2 + 0.04) {
            b.el.position[2] = Number(Math.max(b.innerMinZ + b.hz, Math.min(b.innerMaxZ - b.hz, b.el.position[2])).toFixed(3));
          }
        }
      }
    }
  }
}

/**
 * Wall De-Overlap, Deduplication & Clean Joint Solver untuk output AI:
 * - Menghapus/menggabungkan dinding duplikat atau segaris (collinear) yang overlap pada level yang sama
 *   (serta memindahkan seluruh pintu/jendela host ke dinding hasil gabungan dengan offset presisi).
 * - Memotong ujung dinding sekat interior agar berhenti rapi di muka dalam dinding luar (0 tembus).
 * - Merapikan pertemuan sudut L antara dinding horizontal & vertikal sehingga 0 overlap & 0 celah.
 */
function cleanAndDeOverlapAiWalls(elements) {
  const isHoriz = (w) => Math.abs(Math.sin(w.rotation?.[1] || 0)) < 0.05;
  const isVert = (w) => Math.abs(Math.cos(w.rotation?.[1] || 0)) < 0.05;
  const wallRedirect = new Map();
  const droppedIds = new Set();

  const resolveRedirect = (id) => {
    let cur = id;
    const seen = new Set();
    while (wallRedirect.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = wallRedirect.get(cur);
    }
    return cur;
  };

  const countHosted = (wallId) =>
    elements.filter((e) => (e.type === 'door' || e.type === 'window') && resolveRedirect(e.hostId) === wallId).length;

  const wallsByLevel = new Map();
  for (const el of elements) {
    if (el.type !== 'wall') continue;
    if (!wallsByLevel.has(el.levelId)) wallsByLevel.set(el.levelId, []);
    wallsByLevel.get(el.levelId).push(el);
  }

  for (const [, lvlWalls] of wallsByLevel.entries()) {
    // 1. Deduplicate / Merge collinear overlapping walls (horizontal & vertical)
    for (const axis of ['H', 'V']) {
      const axisWalls = lvlWalls.filter((w) => !droppedIds.has(w.id) && (axis === 'H' ? isHoriz(w) : isVert(w)));
      for (let i = 0; i < axisWalls.length; i++) {
        const wA = axisWalls[i];
        if (droppedIds.has(wA.id)) continue;
        for (let j = i + 1; j < axisWalls.length; j++) {
          const wB = axisWalls[j];
          if (droppedIds.has(wB.id)) continue;
          const perpDist = axis === 'H'
            ? Math.abs(wA.position[2] - wB.position[2])
            : Math.abs(wA.position[0] - wB.position[0]);
          const maxPerp = (wA.dimensions[2] + wB.dimensions[2]) * 0.5 + 0.08;
          if (perpDist > maxPerp) continue;

          const aC = axis === 'H' ? wA.position[0] : wA.position[2];
          const bC = axis === 'H' ? wB.position[0] : wB.position[2];
          const aMin = aC - wA.dimensions[0] / 2;
          const aMax = aC + wA.dimensions[0] / 2;
          const bMin = bC - wB.dimensions[0] / 2;
          const bMax = bC + wB.dimensions[0] / 2;
          const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
          if (overlap <= 0.25) continue;

          // Choose keeper: longer wall, or more hosted openings on tie
          const aScore = wA.dimensions[0] + countHosted(wA.id) * 0.5;
          const bScore = wB.dimensions[0] + countHosted(wB.id) * 0.5;
          const keep = aScore >= bScore ? wA : wB;
          const drop = keep === wA ? wB : wA;
          const kMin = keep === wA ? aMin : bMin;
          const kMax = keep === wA ? aMax : bMax;
          const dMin = drop === wA ? aMin : bMin;
          const dMax = drop === wA ? aMax : bMax;
          const dFullyInside = dMin >= kMin - 0.15 && dMax <= kMax + 0.15;
          const sameHeight = Math.abs(keep.dimensions[1] - drop.dimensions[1]) < 0.25;

          if (dFullyInside || (sameHeight && keep.material === drop.material)) {
            // Merge union span into `keep`
            const uMin = Math.min(kMin, dMin);
            const uMax = Math.max(kMax, dMax);
            const uLen = Number((uMax - uMin).toFixed(3));
            const uMid = Number(((uMin + uMax) / 2).toFixed(3));
            if (axis === 'H') {
              keep.position[0] = uMid;
            } else {
              keep.position[2] = uMid;
            }
            keep.dimensions[0] = Math.max(0.4, uLen);
            droppedIds.add(drop.id);
            wallRedirect.set(drop.id, keep.id);
          } else {
            // Trim non-overlapping remainder of `drop`
            let newMin = dMin;
            let newMax = dMax;
            if (dMin < kMin) {
              newMax = Math.min(dMax, kMin);
            } else {
              newMin = Math.max(dMin, kMax);
            }
            const newLen = newMax - newMin;
            if (newLen < 0.4) {
              droppedIds.add(drop.id);
              wallRedirect.set(drop.id, keep.id);
            } else {
              drop.dimensions[0] = Number(newLen.toFixed(3));
              const newMid = Number(((newMin + newMax) / 2).toFixed(3));
              if (axis === 'H') drop.position[0] = newMid;
              else drop.position[2] = newMid;
            }
          }
        }
      }
    }

    // 2. Clamp interior partition walls to inner faces of perpendicular outer walls (no poke-through!)
    const activeWalls = lvlWalls.filter((w) => !droppedIds.has(w.id));
    if (activeWalls.length >= 4) {
      const hAll = activeWalls.filter(isHoriz);
      const vAll = activeWalls.filter(isVert);
      const minX = vAll.length >= 2 ? Math.min(...vAll.map((w) => w.position[0])) : Infinity;
      const maxX = vAll.length >= 2 ? Math.max(...vAll.map((w) => w.position[0])) : -Infinity;
      const minZ = hAll.length >= 2 ? Math.min(...hAll.map((w) => w.position[2])) : Infinity;
      const maxZ = hAll.length >= 2 ? Math.max(...hAll.map((w) => w.position[2])) : -Infinity;
      if (maxX - minX > 1.0 && maxZ - minZ > 1.0) {
        const minXHalfT = vAll.find((w) => Math.abs(w.position[0] - minX) < 0.05)?.dimensions[2] / 2 || 0.1;
        const maxXHalfT = vAll.find((w) => Math.abs(w.position[0] - maxX) < 0.05)?.dimensions[2] / 2 || 0.1;
        const minZHalfT = hAll.find((w) => Math.abs(w.position[2] - minZ) < 0.05)?.dimensions[2] / 2 || 0.1;
        const maxZHalfT = hAll.find((w) => Math.abs(w.position[2] - maxZ) < 0.05)?.dimensions[2] / 2 || 0.1;
        for (const w of activeWalls) {
          if (isHoriz(w)) {
            const isOuterH = Math.abs(w.position[2] - minZ) < 0.2 || Math.abs(w.position[2] - maxZ) < 0.2;
            if (!isOuterH) {
              const x0 = Math.max(minX + minXHalfT, w.position[0] - w.dimensions[0] / 2);
              const x1 = Math.min(maxX - maxXHalfT, w.position[0] + w.dimensions[0] / 2);
              if (x1 - x0 >= 0.4) {
                w.position[0] = Number(((x0 + x1) / 2).toFixed(3));
                w.dimensions[0] = Number((x1 - x0).toFixed(3));
              }
            }
          } else if (isVert(w)) {
            const isOuterV = Math.abs(w.position[0] - minX) < 0.2 || Math.abs(w.position[0] - maxX) < 0.2;
            if (!isOuterV) {
              const z0 = Math.max(minZ + minZHalfT, w.position[2] - w.dimensions[0] / 2);
              const z1 = Math.min(maxZ - maxZHalfT, w.position[2] + w.dimensions[0] / 2);
              if (z1 - z0 >= 0.4) {
                w.position[2] = Number(((z0 + z1) / 2).toFixed(3));
                w.dimensions[0] = Number((z1 - z0).toFixed(3));
              }
            }
          }
        }
      }
    }

    // 3. Clean L-corner & T-junction butt joints between perpendicular walls (vertical walls butt cleanly against horizontal walls -> 0 overlap!)
    const hWalls = activeWalls.filter(isHoriz);
    const vWalls = activeWalls.filter(isVert);
    for (const vw of vWalls) {
      let z0 = vw.position[2] - vw.dimensions[0] / 2;
      let z1 = vw.position[2] + vw.dimensions[0] / 2;
      const vx = vw.position[0];
      for (const hw of hWalls) {
        const hz = hw.position[2];
        const hx0 = hw.position[0] - hw.dimensions[0] / 2;
        const hx1 = hw.position[0] + hw.dimensions[0] / 2;
        const hHalfT = hw.dimensions[2] / 2;
        const vHalfT = vw.dimensions[2] / 2;
        if (vx < hx0 - vHalfT - 0.05 || vx > hx1 + vHalfT + 0.05) continue;

        // Check if vw start (z0) overlaps hw thickness
        if (z0 <= hz + hHalfT - 0.005 && z0 >= hz - hHalfT - 0.15) {
          z0 = hz + hHalfT;
          // Ensure outer corner on hw covers vx flush
          if (Math.abs(vx - hx0) < 0.2 && hx0 > vx - vHalfT) {
            const nextHx0 = vx - vHalfT;
            hw.position[0] = Number(((nextHx0 + hx1) / 2).toFixed(3));
            hw.dimensions[0] = Number((hx1 - nextHx0).toFixed(3));
          } else if (Math.abs(vx - hx1) < 0.2 && hx1 < vx + vHalfT) {
            const nextHx1 = vx + vHalfT;
            hw.position[0] = Number(((hx0 + nextHx1) / 2).toFixed(3));
            hw.dimensions[0] = Number((nextHx1 - hx0).toFixed(3));
          }
        }
        // Check if vw end (z1) overlaps hw thickness
        if (z1 >= hz - hHalfT + 0.005 && z1 <= hz + hHalfT + 0.15) {
          z1 = hz - hHalfT;
          if (Math.abs(vx - hx0) < 0.2 && hx0 > vx - vHalfT) {
            const nextHx0 = vx - vHalfT;
            hw.position[0] = Number(((nextHx0 + hx1) / 2).toFixed(3));
            hw.dimensions[0] = Number((hx1 - nextHx0).toFixed(3));
          } else if (Math.abs(vx - hx1) < 0.2 && hx1 < vx + vHalfT) {
            const nextHx1 = vx + vHalfT;
            hw.position[0] = Number(((hx0 + nextHx1) / 2).toFixed(3));
            hw.dimensions[0] = Number((nextHx1 - hx0).toFixed(3));
          }
        }
      }
      if (z1 - z0 >= 0.35 && (Math.abs(z0 - (vw.position[2] - vw.dimensions[0] / 2)) > 0.004 || Math.abs(z1 - (vw.position[2] + vw.dimensions[0] / 2)) > 0.004)) {
        vw.position[2] = Number(((z0 + z1) / 2).toFixed(3));
        vw.dimensions[0] = Number((z1 - z0).toFixed(3));
      }
    }
  }

  // Remove merged/duplicate walls & redirect any hosted openings cleanly
  if (droppedIds.size === 0) return elements;
  const cleaned = elements.filter((e) => !droppedIds.has(e.id));
  for (const el of cleaned) {
    if (el.hostId && wallRedirect.has(el.hostId)) {
      el.hostId = resolveRedirect(el.hostId);
      // Clear stale offsetAlongWall so validateAndSnapAiProject recomputes it from world position
      el.offsetAlongWall = null;
    }
  }
  return cleaned;
}

export function validateAndSnapAiProject(rawData) {
  const VALID_TYPES = new Set([
    'wall', 'door', 'window', 'floor', 'ceiling', 'roof', 'sengRoof',
    'stair', 'column', 'beam', 'foundation', 'family', 'room', 'pool',
  ]);

  if (!rawData || typeof rawData !== 'object' || !Array.isArray(rawData.levels) || !rawData.levels.length || !Array.isArray(rawData.elements) || !rawData.elements.length) {
    throw new Error('Proyek AI kosong atau tidak valid: level dan elemen wajib tersedia.');
  }
  const levelIds = new Set();
  const levels = rawData.levels.map((lv, idx) => {
    if (!lv || typeof lv !== 'object' || typeof lv.id !== 'string' || !lv.id.trim() || levelIds.has(lv.id)) {
      throw new Error('Level AI memiliki ID kosong atau duplikat.');
    }
    levelIds.add(lv.id);
    return { id: lv.id, name: String(lv.name || ('Level ' + (idx + 1))), elevation: Number.isFinite(Number(lv.elevation)) ? Number(lv.elevation) : idx * 3.2 };
  });

  const elements = [];
  const elementIds = new Set();
  let seq = 1;

  const allowedFields = ['id', 'type', 'name', 'levelId', 'position', 'dimensions', 'rotation', 'material', 'hostId', 'offsetAlongWall', 'sillHeight', 'swingDirection', 'roofStyle', 'roofCoveringType', 'tileStyle', 'sengStyle', 'pitchDeg', 'overhang', 'wingWidthRatio', 'wingDepthRatio'];
  for (const el of rawData.elements) {
    if (!el || !VALID_TYPES.has(el.type)) throw new Error('Proyek AI mengandung tipe elemen tidak valid.');
    if (['pitchDeg', 'overhang'].some((key) => el[key] != null && (typeof el[key] !== 'number' || !Number.isFinite(el[key])))) throw new Error('Parameter atap AI tidak valid.');
    if (['roofStyle', 'roofCoveringType', 'tileStyle', 'sengStyle'].some((key) => el[key] != null && typeof el[key] !== 'string')) throw new Error('Jenis atap AI tidak valid.');
    if (typeof el.id !== 'string' || !el.id.trim() || elementIds.has(el.id)) throw new Error('Elemen AI memiliki ID kosong atau duplikat.');
    if (!levelIds.has(el.levelId)) throw new Error('Elemen AI merujuk level yang tidak ada.');
    if (![el.position, el.dimensions, el.rotation].every((v) => Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((n) => typeof n === 'number' && Number.isFinite(n))) || el.dimensions.slice(0, 3).some((n) => n <= 0)) {
      throw new Error('Geometri elemen AI tidak valid.');
    }
    elementIds.add(el.id);
    const dims = safeVec3(el.dimensions, [1, 2.5, 0.2]).map((v) => Math.max(0.05, Math.abs(v)));
    const pos = safeVec3(el.position, [0, dims[1] / 2, 0]);
    const rot = safeVec3(el.rotation, [0, 0, 0]);
    rot[1] = snapAngleToRightAngles(rot[1]);

    elements.push({
      ...Object.fromEntries(allowedFields.filter((key) => Object.hasOwn(el, key)).map((key) => [key, el[key]])),
      type: el.type,
      id: String(el.id || ('ai-' + el.type + '-' + (seq++))),
      name: String(el.name || (el.type.toUpperCase() + ' #' + seq)),
      levelId: String(el.levelId || levels[0].id),
      position: pos,
      dimensions: dims,
      rotation: rot,
      material: String(el.material || (el.type === 'wall' ? 'brick' : el.type === 'roof' ? 'roofTile' : 'concrete')),
      hostId: el.hostId || null,
    });
  }

  // Deduplikasi dinding segaris, potong dinding sekat di muka dalam dinding luar, & rapikan sudut L (0 overlap!)
  const dedupedElements = cleanAndDeOverlapAiWalls(elements);
  if (dedupedElements !== elements) {
    elements.length = 0;
    elements.push(...dedupedElements);
  }

  const byId = new Map(elements.map((e) => [e.id, e]));
  const walls = elements.filter((e) => e.type === 'wall');
  for (const op of elements) {
    if (op.type !== 'door' && op.type !== 'window') {
      if (op.hostId && !byId.has(op.hostId)) throw new Error('Elemen AI merujuk host yang tidak ada.');
      continue;
    }
    let wall = op.hostId ? byId.get(op.hostId) : null;
    if (op.hostId && (!wall || wall.type !== 'wall' || wall.levelId !== op.levelId)) throw new Error('Host pintu/jendela harus dinding pada level yang sama.');
    if (!wall) {
      let bestDist = Infinity;
      for (const w of walls) {
        if (w.levelId !== op.levelId) continue;
        const dx = op.position[0] - w.position[0];
        const dz = op.position[2] - w.position[2];
        const c = Math.cos(w.rotation[1]);
        const s = Math.sin(w.rotation[1]);
        const along = dx * c - dz * s;
        const perpendicular = dx * s + dz * c;
        const d = Math.hypot(perpendicular, Math.max(0, Math.abs(along) - w.dimensions[0] / 2));
        if (d < bestDist) { bestDist = d; wall = w; }
      }
      if (bestDist >= 0.5) wall = null;
    }
    if (!wall) throw new Error('Pintu/jendela AI tidak memiliki dinding host yang valid.');
    const dx = op.position[0] - wall.position[0];
    const dz = op.position[2] - wall.position[2];
    const wallLen = Math.max(0.6, wall.dimensions[0]);
    const wallH = Math.max(1.2, wall.dimensions[1]);
    const maxOpW = Math.max(0.45, wallLen - 0.24);
    if (op.dimensions[0] > maxOpW) {
      op.dimensions[0] = Number(maxOpW.toFixed(3));
    }
    const maxOpH = Math.max(0.5, wallH - (op.type === 'window' ? 0.35 : 0.1));
    if (op.dimensions[1] > maxOpH) {
      op.dimensions[1] = Number(maxOpH.toFixed(3));
    }
    const rawOffset = op.offsetAlongWall == null ? dx * Math.cos(wall.rotation[1]) - dz * Math.sin(wall.rotation[1]) : Number(op.offsetAlongWall);
    const rawSill = op.sillHeight == null ? op.position[1] - op.dimensions[1] / 2 - (wall.position[1] - wallH / 2) : Number(op.sillHeight);
    const maxOffset = Math.max(0, wallLen / 2 - op.dimensions[0] / 2 - 0.1);
    const offset = Number.isFinite(rawOffset) ? Math.max(-maxOffset, Math.min(maxOffset, rawOffset)) : 0;
    const maxSill = Math.max(0, wallH - op.dimensions[1] - 0.05);
    const sill = Number.isFinite(rawSill)
      ? Math.max(0, Math.min(maxSill, op.type === 'door' ? 0 : rawSill))
      : op.type === 'door'
      ? 0
      : Math.min(0.9, maxSill);
    op.hostId = wall.id;
    op.offsetAlongWall = Number(offset.toFixed(3));
    op.sillHeight = Number(sill.toFixed(3));
    op.position = [
      Number((wall.position[0] + op.offsetAlongWall * Math.cos(wall.rotation[1])).toFixed(3)),
      Number((wall.position[1] - wallH / 2 + op.sillHeight + op.dimensions[1] / 2).toFixed(3)),
      Number((wall.position[2] - op.offsetAlongWall * Math.sin(wall.rotation[1])).toFixed(3)),
    ];
    op.rotation = [...wall.rotation];
  }

  // Anti-overlap pintu & jendela pada dinding host yang sama (jaga jarak bersih minimal 0.25 m)
  const openingsByWall = new Map();
  for (const op of elements) {
    if (op.type !== 'door' && op.type !== 'window') continue;
    if (!op.hostId || !byId.has(op.hostId)) continue;
    if (!openingsByWall.has(op.hostId)) openingsByWall.set(op.hostId, []);
    openingsByWall.get(op.hostId).push(op);
  }
  const openingVerticalOverlap = (a, b) => {
    const aBot = a.sillHeight ?? (a.type === 'window' ? 0.9 : 0);
    const aTop = aBot + a.dimensions[1];
    const bBot = b.sillHeight ?? (b.type === 'window' ? 0.9 : 0);
    const bTop = bBot + b.dimensions[1];
    return aBot < bTop - 0.02 && bBot < aTop - 0.02;
  };
  for (const [wallId, ops] of openingsByWall.entries()) {
    if (ops.length < 2) continue;
    const wall = byId.get(wallId);
    const wallLen = wall.dimensions[0];
    const edgeMargin = Math.min(0.12, Math.max(0.04, wallLen * 0.03));
    const minGap = 0.25;
    ops.sort((a, b) => (a.offsetAlongWall || 0) - (b.offsetAlongWall || 0));

    // Pass 1: pisahkan pasangan yang beririsan secara horizontal & vertikal (prioritaskan posisi pintu tetap stabil)
    for (let iter = 0; iter < 6; iter++) {
      let moved = false;
      for (let i = 0; i < ops.length - 1; i++) {
        const a = ops[i];
        const b = ops[i + 1];
        if (!openingVerticalOverlap(a, b)) continue;
        const need = (a.dimensions[0] + b.dimensions[0]) / 2 + minGap;
        const cur = b.offsetAlongWall - a.offsetAlongWall;
        if (cur < need - 0.001) {
          const push = need - cur;
          if (a.type === 'door' && b.type === 'window') {
            b.offsetAlongWall += push;
          } else if (a.type === 'window' && b.type === 'door') {
            a.offsetAlongWall -= push;
          } else {
            a.offsetAlongWall -= push * 0.5;
            b.offsetAlongWall += push * 0.5;
          }
          moved = true;
        }
      }
      for (const op of ops) {
        const limit = Math.max(0, wallLen / 2 - edgeMargin - op.dimensions[0] / 2);
        op.offsetAlongWall = Math.max(-limit, Math.min(limit, op.offsetAlongWall));
      }
      if (!moved) break;
    }

    // Pass 2: jika dinding sempit sehingga masih bersentuhan, perkecil lebar jendela & pack ulang dari kiri ke kanan
    const hasOverlap = () => {
      for (let i = 0; i < ops.length - 1; i++) {
        if (!openingVerticalOverlap(ops[i], ops[i + 1])) continue;
        const need = (ops[i].dimensions[0] + ops[i + 1].dimensions[0]) / 2 + minGap - 0.005;
        if (ops[i + 1].offsetAlongWall - ops[i].offsetAlongWall < need) return true;
      }
      return false;
    };
    if (hasOverlap()) {
      const avail = Math.max(0.5, wallLen - edgeMargin * 2);
      const totalGap = minGap * (ops.length - 1);
      const totalW = ops.reduce((sum, op) => sum + op.dimensions[0], 0);
      if (totalW + totalGap > avail) {
        const doorW = ops.filter((o) => o.type === 'door').reduce((sum, o) => sum + o.dimensions[0], 0);
        const winOps = ops.filter((o) => o.type === 'window');
        const winSum = winOps.reduce((sum, o) => sum + o.dimensions[0], 0);
        const targetWinTotal = avail - totalGap - doorW;
        if (winOps.length > 0 && winSum > 0 && targetWinTotal > 0) {
          const scale = Math.min(1, targetWinTotal / winSum);
          for (const w of winOps) {
            w.dimensions[0] = Number(Math.max(0.55, w.dimensions[0] * scale).toFixed(3));
          }
        }
      }
      const effGap = Math.max(
        0.08,
        Math.min(minGap, (avail - ops.reduce((s, o) => s + o.dimensions[0], 0)) / Math.max(1, ops.length - 1))
      );
      const finalTotal = ops.reduce((s, o) => s + o.dimensions[0], 0) + effGap * (ops.length - 1);
      let cursor = -finalTotal / 2;
      for (const op of ops) {
        const limit = Math.max(0, wallLen / 2 - edgeMargin - op.dimensions[0] / 2);
        op.offsetAlongWall = Number(Math.max(-limit, Math.min(limit, cursor + op.dimensions[0] / 2)).toFixed(3));
        cursor += op.dimensions[0] + effGap;
      }
    } else {
      for (const op of ops) {
        op.offsetAlongWall = Number(op.offsetAlongWall.toFixed(3));
      }
    }
  }

  const ALLOWED_WINDOW_MATS = new Set(['glass', 'glass_alum']);
  const ALLOWED_DOOR_MATS = new Set(['wood', 'wood_hpl', 'glass', 'glass_alum']);
  const ALLOWED_WALL_MATS = new Set(['brick', 'hebel', 'aci_plaster', 'gypsum', 'precast_wall', 'concrete', 'curtain_wall_glass']);
  const ALLOWED_STRUCT_MATS = new Set(['concrete', 'concrete_k225', 'concrete_k175']);
  const ALLOWED_ROOF_MATS = new Set(['roofTile', 'metalRoof', 'roof_bitumen', 'concrete']);

  for (const el of elements) {
    if (el.type === 'window') {
      if (!ALLOWED_WINDOW_MATS.has(el.material)) el.material = 'glass';
    } else if (el.type === 'glassWall') {
      el.material = 'curtain_wall_glass';
    } else if (el.type === 'door') {
      if (!ALLOWED_DOOR_MATS.has(el.material)) el.material = 'wood';
    } else if (el.type === 'wall') {
      const matStr = String(el.material || '').toLowerCase();
      if (/aci|plester|plaster|mortar/.test(matStr)) el.material = 'aci_plaster';
      else if (/hebel|bata\s*ringan/.test(matStr)) el.material = 'hebel';
      else if (/cat|paint|stucco|putih|white/.test(matStr)) el.material = 'aci_plaster';
      else if (!ALLOWED_WALL_MATS.has(el.material)) el.material = 'brick';
    } else if (el.type === 'floor' || el.type === 'column' || el.type === 'beam' || el.type === 'foundation') {
      if (!ALLOWED_STRUCT_MATS.has(el.material)) el.material = 'concrete';
    } else if (el.type === 'ceiling') {
      if (el.material !== 'ceiling_gypsum' && el.material !== 'ceiling_pvc') el.material = 'ceiling_gypsum';
    } else if (el.type === 'roof' || el.type === 'sengRoof') {
      if (!ALLOWED_ROOF_MATS.has(el.material)) {
        el.material = el.roofStyle === 'flat' ? 'concrete' : el.roofCoveringType === 'seng' ? 'metalRoof' : 'roofTile';
      }
    } else if (el.type === 'pool') {
      if (!String(el.material || '').includes('pool') && !String(el.material || '').includes('water')) {
        el.material = 'pool_mosaic';
      }
    }
  }

  // Penyelarasan & ukuran presisi atap ke dinding lantai teratas (baik persegi maupun huruf L)
  const roofs = elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof');
  const sortedLevels = [...levels].sort((a, b) => (Number(a.elevation) || 0) - (Number(b.elevation) || 0));
  let topWallLevelId = sortedLevels[0].id;
  for (let i = sortedLevels.length - 1; i >= 0; i--) {
    if (elements.some((e) => e.type === 'wall' && e.levelId === sortedLevels[i].id)) {
      topWallLevelId = sortedLevels[i].id;
      break;
    }
  }
  const topWalls = elements.filter((e) => e.type === 'wall' && e.levelId === topWallLevelId);

  if (roofs.length === 1 && topWalls.length >= 3) {
    const r = roofs[0];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxWallTopY = -Infinity;
    for (const w of topWalls) {
      const wh = getWorldFootprintHalfXZ(w);
      minX = Math.min(minX, w.position[0] - wh.hx);
      maxX = Math.max(maxX, w.position[0] + wh.hx);
      minZ = Math.min(minZ, w.position[2] - wh.hz);
      maxZ = Math.max(maxZ, w.position[2] + wh.hz);
      maxWallTopY = Math.max(maxWallTopY, w.position[1] + w.dimensions[1] / 2);
    }
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    const ov = Math.max(0.5, Math.min(1.0, Number(r.overhang) || 0.6));
    const totalW = Number((spanX + ov * 2).toFixed(2));
    const totalD = Number((spanZ + ov * 2).toFixed(2));
    const centerX = Number(((minX + maxX) / 2).toFixed(3));
    const centerZ = Number(((minZ + maxZ) / 2).toFixed(3));
    const roofH = r.roofStyle === 'flat' ? Math.max(0.35, Math.min(0.6, r.dimensions[1])) : Math.max(1.2, Math.min(4.2, r.dimensions[1] || 2.1));

    let matchedL = false;
    if (topWalls.length >= 6 && spanX >= 3.5 && spanZ >= 3.5) {
      const midX = (minX + maxX) / 2;
      const midZ = (minZ + maxZ) / 2;
      const isQuadOccupied = (qx, qz) => {
        const x0 = qx < 0 ? minX : midX;
        const x1 = qx < 0 ? midX : maxX;
        const z0 = qz < 0 ? minZ : midZ;
        const z1 = qz < 0 ? midZ : maxZ;
        return elements.some((el) => {
          if (el.levelId !== topWallLevelId) return false;
          if (!['wall', 'floor', 'ceiling', 'room'].includes(el.type)) return false;
          const { hx, hz } = getWorldFootprintHalfXZ(el);
          const ox = Math.min(el.position[0] + hx, x1) - Math.max(el.position[0] - hx, x0);
          const oz = Math.min(el.position[2] + hz, z1) - Math.max(el.position[2] - hz, z0);
          return ox > 0.12 && oz > 0.12;
        });
      };
      const quads = [
        { id: 'FR', qx: 1, qz: 1, empty: !isQuadOccupied(1, 1), rot: 0 },
        { id: 'BR', qx: 1, qz: -1, empty: !isQuadOccupied(1, -1), rot: Math.PI / 2 },
        { id: 'BL', qx: -1, qz: -1, empty: !isQuadOccupied(-1, -1), rot: Math.PI },
        { id: 'FL', qx: -1, qz: 1, empty: !isQuadOccupied(-1, 1), rot: -Math.PI / 2 },
      ];
      const emptyQuads = quads.filter((q) => q.empty);
      if ((emptyQuads.length === 1 || r.roofStyle === 'l_hip' || r.roofStyle === 'l_gable') && !['flat', 'dome'].includes(r.roofStyle)) {
        const origStyle = r.roofStyle;
        const rotY = emptyQuads.length === 1 ? emptyQuads[0].rot : (r.rotation?.[1] || 0);
        const candW = Math.abs(Math.sin(rotY)) > 0.5 ? totalD : totalW;
        const candD = Math.abs(Math.sin(rotY)) > 0.5 ? totalW : totalD;
        // Hitung rasio sayap dari bounding box dinding sebenarnya di kuadran terisi (+ overhang di kedua sisi!)
        const cR = Math.cos(-rotY);
        const sR = Math.sin(-rotY);
        const toRoofLocal = (wx, wz) => {
          const dx = wx - centerX;
          const dz = wz - centerZ;
          return [dx * cR + dz * sR, -dx * sR + dz * cR];
        };
        const coverTargets = elements.filter(
          (el) => el.levelId === topWallLevelId && ['wall', 'floor', 'ceiling', 'room'].includes(el.type)
        );
        const localBoxes = coverTargets.map((el) => {
          const wh = getWorldFootprintHalfXZ(el);
          const pts = [
            toRoofLocal(el.position[0] - wh.hx, el.position[2] - wh.hz),
            toRoofLocal(el.position[0] + wh.hx, el.position[2] - wh.hz),
            toRoofLocal(el.position[0] + wh.hx, el.position[2] + wh.hz),
            toRoofLocal(el.position[0] - wh.hx, el.position[2] + wh.hz),
          ];
          return {
            lx0: Math.min(...pts.map((p) => p[0])),
            lx1: Math.max(...pts.map((p) => p[0])),
            lz0: Math.min(...pts.map((p) => p[1])),
            lz1: Math.max(...pts.map((p) => p[1])),
          };
        });
        const lhw = candW / 2;
        const lhd = candD / 2;
        const frontBoxes = localBoxes.filter((lb) => lb.lz1 > 0.25);
        const rightBoxes = localBoxes.filter((lb) => lb.lx1 > 0.25);
        const vertInnerX = frontBoxes.length > 0 ? Math.max(...frontBoxes.map((lb) => lb.lx1)) : 0;
        const horizInnerZ = rightBoxes.length > 0 ? Math.max(...rightBoxes.map((lb) => lb.lz1)) : 0;
        const wRatio = Math.max(0.32, Math.min(0.75, r.wingWidthRatio ?? (vertInnerX + ov + lhw) / candW));
        const dRatio = Math.max(0.32, Math.min(0.75, r.wingDepthRatio ?? (horizInnerZ + ov + lhd) / candD));
        const cutX = -lhw + candW * wRatio;
        const cutZ = -lhd + candD * dRatio;

        // Hard guarantee: jangan biarkan SATU PUN sudut dinding/pelat/plafon/ruang nongol keluar ke sudut kosong atap L!
        const hasExposedPart = localBoxes.some(
          (lb) => lb.lx1 > cutX + 0.15 && lb.lz1 > cutZ + 0.15
        );
        if (!hasExposedPart) {
          matchedL = true;
          r.roofStyle = origStyle === 'gable' || origStyle === 'l_gable' ? 'l_gable' : 'l_hip';
          r.position[0] = centerX;
          r.position[2] = centerZ;
          r.rotation = [0, rotY, 0];
          r.dimensions = [candW, roofH, candD];
          r.wingWidthRatio = Number(wRatio.toFixed(3));
          r.wingDepthRatio = Number(dRatio.toFixed(3));
          r.position[1] = Number((maxWallTopY + roofH / 2 + 0.005).toFixed(3));
        } else {
          // Kembalikan ke atap penuh jika seluruh area lantai atas butuh tertutup rapat (mis. balkoni/ruang penuh)
          r.roofStyle = origStyle === 'l_gable' || origStyle === 'gable' ? 'gable' : 'hip';
          delete r.wingWidthRatio;
          delete r.wingDepthRatio;
        }
      }
    }

    if (!matchedL) {
      // Pastikan atap persegi/standar selalu tepat di tengah & menutupi penuh dinding teratas + overhang!
      r.position[0] = centerX;
      r.position[2] = centerZ;
      r.dimensions[0] = Number(Math.max(r.dimensions[0], totalW).toFixed(2));
      r.dimensions[2] = Number(Math.max(r.dimensions[2], totalD).toFixed(2));
      r.dimensions[1] = roofH;
      r.position[1] = Number((maxWallTopY + roofH / 2 + 0.005).toFixed(3));
    }
  }

  // Auto-ground seluruh elemen (tanpa kasur/furnitur melayang), bebaskan tangga & furnitur dari tembok, dan rapikan atap/plafon
  autoSeatAndClearAiElements(elements, levels);

  // Aturan tata ruang praktis arsitektur Indonesia (bovenlight KM, arah bukaan pintu, kasur rapat dinding)
  const layoutNotes = enforceArchitecturalLayoutRules(elements, levels);

  // Sinkronkan ulang posisi pintu/jendela ke dinding host setelah grounding & layout rules
  for (const op of elements) {
    if (op.type !== 'door' && op.type !== 'window') continue;
    const wall = byId.get(op.hostId);
    if (!wall) continue;
    op.position = [
      Number((wall.position[0] + op.offsetAlongWall * Math.cos(wall.rotation[1])).toFixed(3)),
      Number((wall.position[1] - wall.dimensions[1] / 2 + op.sillHeight + op.dimensions[1] / 2).toFixed(3)),
      Number((wall.position[2] - op.offsetAlongWall * Math.sin(wall.rotation[1])).toFixed(3)),
    ];
    op.rotation = [...wall.rotation];
  }

  return {
    projectName: String(rawData?.projectName || 'Proyek AI 3D-PR4Y'),
    levels,
    elements,
    civilNotes: [
      ...(Array.isArray(rawData?.civilNotes) ? rawData.civilNotes : []),
      ...layoutNotes,
    ],
  };
}

export function buildOfflineAiSampleProject(promptText = '', widthMeters = 7.0, specs = {}) {
  const landW = Math.max(4.5, Math.min(40, Number(specs.landWidthM ?? widthMeters) || 7.0));
  const landL = Math.max(4.5, Math.min(50, Number(specs.landLengthM ?? landW * 1.1) || landW));
  const L = Number(Math.max(4.0, landW - 1.0).toFixed(2));
  const W = Number(Math.max(4.0, landL - 2.0).toFixed(2));
  const H = 3.3;
  const hL = L / 2;
  const hW = W / 2;
  const requestedFloors = Number(specs.floorCount) || (/3\s*lantai|tiga\s*lantai/i.test(promptText) ? 3 : /2\s*lantai|tingkat|dua\s*lantai/i.test(promptText) ? 2 : 1);
  const floorCount = Math.max(1, Math.min(3, requestedFloors));
  const shapeKey = String(specs.buildingShape || '');
  const isLShape = shapeKey === 'l_shape' || /letter\s*l|bentuk\s*l|l-shape/i.test(promptText);
  const rawRoof = String(specs.roofStyle || 'auto');
  const resolvedRoofStyle =
    rawRoof !== 'auto'
      ? rawRoof
      : /miring|spandek|industrial/i.test(promptText)
      ? 'shed'
      : /datar|dak|flat/i.test(promptText)
      ? 'flat'
      : /pelana|gable/i.test(promptText)
      ? 'gable'
      : 'hip';
  const isShed = resolvedRoofStyle === 'shed';
  const hasPool = /kolam|pool/i.test(promptText);

  const levels = [{ id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 }];
  for (let i = 2; i <= floorCount; i++) {
    levels.push({ id: 'L' + i, name: 'Level ' + i + ' - Lantai ' + i, elevation: Number((H * (i - 1)).toFixed(2)) });
  }
  const roofLevelId = 'LR';
  const roofBaseElev = Number((H * floorCount).toFixed(2));
  levels.push({ id: roofLevelId, name: 'Level Atap', elevation: roofBaseElev });

  const elements = [
    { id: 'ai-fl-1', type: 'floor', name: 'Pelat Lantai 1', levelId: 'L1', position: [0, -0.08, 0], dimensions: [Number((L + 0.3).toFixed(2)), 0.16, Number((W + 0.3).toFixed(2))], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'ai-w-f', type: 'wall', name: 'Dinding Depan L1', levelId: 'L1', position: [0, H / 2, hW], dimensions: [L, H, 0.2], rotation: [0, 0, 0], material: 'brick' },
    { id: 'ai-w-b', type: 'wall', name: 'Dinding Belakang L1', levelId: 'L1', position: [0, H / 2, -hW], dimensions: [L, H, 0.2], rotation: [0, 0, 0], material: 'brick' },
    { id: 'ai-w-l', type: 'wall', name: 'Dinding Kiri L1', levelId: 'L1', position: [-hL, H / 2, 0], dimensions: [W, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' },
    { id: 'ai-w-r', type: 'wall', name: 'Dinding Kanan L1', levelId: 'L1', position: [hL, H / 2, 0], dimensions: [W, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' },
    { id: 'ai-w-part', type: 'wall', name: 'Sekat Ruang L1', levelId: 'L1', position: [0, H / 2, 0], dimensions: [Number(Math.max(1.0, L - 0.2).toFixed(2)), H, 0.15], rotation: [0, 0, 0], material: 'brick' },
    { id: 'ai-dr-1', type: 'door', name: 'Pintu Utama', levelId: 'L1', position: [Number((-L * 0.18).toFixed(3)), 1.05, hW], dimensions: [1.0, 2.1, 0.24], rotation: [0, 0, 0], material: 'wood', hostId: 'ai-w-f', offsetAlongWall: Number((-L * 0.18).toFixed(2)), sillHeight: 0 },
    { id: 'ai-wn-1', type: 'window', name: 'Jendela Depan', levelId: 'L1', position: [Number((L * 0.22).toFixed(3)), 1.55, hW], dimensions: [Math.min(1.5, Number((L * 0.28).toFixed(2))), 1.3, 0.24], rotation: [0, 0, 0], material: 'glass', hostId: 'ai-w-f', offsetAlongWall: Number((L * 0.22).toFixed(2)), sillHeight: 0.9 },
    { id: 'ai-wn-2', type: 'window', name: 'Jendela Belakang', levelId: 'L1', position: [0, 1.55, -hW], dimensions: [Math.min(1.5, Number((L * 0.3).toFixed(2))), 1.3, 0.24], rotation: [0, 0, 0], material: 'glass', hostId: 'ai-w-b', offsetAlongWall: 0, sillHeight: 0.9 },
    { id: 'ai-col-1', type: 'column', name: 'Kolom K1', levelId: 'L1', position: [-hL, H / 2, -hW], dimensions: [0.3, H, 0.3], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'ai-col-2', type: 'column', name: 'Kolom K2', levelId: 'L1', position: [hL, H / 2, -hW], dimensions: [0.3, H, 0.3], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'ai-col-3', type: 'column', name: 'Kolom K3', levelId: 'L1', position: [-hL, H / 2, hW], dimensions: [0.3, H, 0.3], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'ai-col-4', type: 'column', name: 'Kolom K4', levelId: 'L1', position: [hL, H / 2, hW], dimensions: [0.3, H, 0.3], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'ai-ceil-1', type: 'ceiling', name: 'Plafon L1', levelId: 'L1', position: [0, Number((H - 0.06).toFixed(2)), 0], dimensions: [L, 0.12, W], rotation: [0, 0, 0], material: 'ceiling_gypsum' },
  ];

  if (isLShape) {
    const wingW = Number(Math.max(2.6, L * 0.48).toFixed(2));
    const wingD = Number(Math.max(2.4, W * 0.48).toFixed(2));
    const wingCx = Number((-hL + wingW / 2).toFixed(2));
    const wingCz = Number((hW + wingD / 2).toFixed(2));
    const wingFlZ = Number((hW + 0.15 + wingD / 2).toFixed(2));
    const wingWallD = Number(Math.max(0.8, wingD - 0.2).toFixed(2));
    const totalL = Number((L + 1.2).toFixed(2));
    const totalW = Number((W + wingD + 1.2).toFixed(2));
    const lRoofStyle = resolvedRoofStyle === 'gable' ? 'l_gable' : 'l_hip';
    const roofCenterZ = Number((wingD / 2).toFixed(2));
    elements.push(
      { id: 'ai-fl-wing', type: 'floor', name: 'Pelat Sayap L-Shape', levelId: 'L1', position: [wingCx, -0.08, wingFlZ], dimensions: [Number((wingW + 0.15).toFixed(2)), 0.16, wingD], rotation: [0, 0, 0], material: 'concrete' },
      { id: 'ai-w-wing-f', type: 'wall', name: 'Dinding Depan Sayap', levelId: 'L1', position: [wingCx, H / 2, Number((hW + wingD).toFixed(2))], dimensions: [Number((wingW + 0.2).toFixed(2)), H, 0.2], rotation: [0, 0, 0], material: 'brick' },
      { id: 'ai-w-wing-l', type: 'wall', name: 'Dinding Kiri Sayap', levelId: 'L1', position: [-hL, H / 2, wingCz], dimensions: [wingWallD, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' },
      { id: 'ai-w-wing-r', type: 'wall', name: 'Dinding Kanan Sayap', levelId: 'L1', position: [Number((-hL + wingW).toFixed(2)), H / 2, wingCz], dimensions: [wingWallD, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' },
      {
        id: 'ai-roof',
        type: 'roof',
        name: lRoofStyle === 'l_gable' ? 'Atap Pelana L-Shape Tersambung' : 'Atap Perisai L-Shape Tersambung (Nok 3 Arah)',
        levelId: roofLevelId,
        position: [0, Number((roofBaseElev + 1.05).toFixed(2)), roofCenterZ],
        dimensions: [totalL, 2.1, totalW],
        rotation: [0, 0, 0],
        material: 'roofTile',
        roofStyle: lRoofStyle,
        roofCoveringType: 'tile',
        tileStyle: 'genteng_morando',
        pitchDeg: 28,
        overhang: 0.6,
        wingWidthRatio: Number(((wingW + 1.2) / totalL).toFixed(3)),
        wingDepthRatio: Number(((W + 1.2) / totalW).toFixed(3)),
      }
    );
  }

  if (hasPool && landL >= 8) {
    elements.push({
      id: 'ai-pool-1',
      type: 'pool',
      name: 'Kolam Renang Belakang',
      levelId: 'L1',
      position: [0, -0.6, Number((-hW - 1.6).toFixed(2))],
      dimensions: [Number(Math.min(4.5, L * 0.65).toFixed(2)), 1.2, 2.2],
      rotation: [0, 0, 0],
      material: 'pool_mosaic',
    });
  }

  if (floorCount >= 2) {
    const stW = Math.min(1.8, Math.max(1.3, Number((L * 0.28).toFixed(2))));
    const stD = Math.min(2.6, Math.max(2.0, Number((W * 0.34).toFixed(2))));
    const stX = Number((hL - stW / 2 - 0.3).toFixed(2));
    const stZ = Number((-hW + stD / 2 + 0.3).toFixed(2));
    elements.push({
      id: 'ai-stair-1',
      type: 'stair',
      name: 'Tangga Utama',
      levelId: 'L1',
      baseLevelId: 'L1',
      topLevelId: 'L2',
      stairStyle: 'u_shape',
      position: [stX, H / 2, stZ],
      dimensions: [stW, H, stD],
      rotation: [0, 0, 0],
      material: 'stair_concrete',
      autoVoidCutout: true,
      voidMargin: 0.1,
      hasVoidRailing: true,
    });
    for (let fl = 2; fl <= floorCount; fl++) {
      const lvId = 'L' + fl;
      const elev = Number((H * (fl - 1)).toFixed(2));
      const wallY = Number((elev + H / 2).toFixed(2));
      elements.push(
        { id: 'ai-fl-' + fl, type: 'floor', name: 'Pelat Lantai ' + fl, levelId: lvId, position: [0, Number((elev - 0.08).toFixed(2)), 0], dimensions: [Number((L + 0.3).toFixed(2)), 0.16, Number((W + 0.3).toFixed(2))], rotation: [0, 0, 0], material: 'concrete' },
        { id: 'ai-w-' + fl + '-f', type: 'wall', name: 'Dinding Depan L' + fl, levelId: lvId, position: [0, wallY, hW], dimensions: [L, H, 0.2], rotation: [0, 0, 0], material: 'brick' },
        { id: 'ai-w-' + fl + '-b', type: 'wall', name: 'Dinding Belakang L' + fl, levelId: lvId, position: [0, wallY, -hW], dimensions: [L, H, 0.2], rotation: [0, 0, 0], material: 'brick' },
        { id: 'ai-w-' + fl + '-l', type: 'wall', name: 'Dinding Kiri L' + fl, levelId: lvId, position: [-hL, wallY, 0], dimensions: [W, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' },
        { id: 'ai-w-' + fl + '-r', type: 'wall', name: 'Dinding Kanan L' + fl, levelId: lvId, position: [hL, wallY, 0], dimensions: [W, H, 0.2], rotation: [0, Math.PI / 2, 0], material: 'brick' }
      );
    }
  }

  if (!isLShape) {
    elements.push({
      id: 'ai-roof',
      type: 'roof',
      name: 'Atap AI Utama',
      levelId: roofLevelId,
      position: [0, Number((roofBaseElev + (resolvedRoofStyle === 'flat' ? 0.2 : 1.0)).toFixed(2)), 0],
      dimensions: [Number((L + 1.2).toFixed(2)), resolvedRoofStyle === 'flat' ? 0.4 : 2.0, Number((W + 1.2).toFixed(2))],
      rotation: [0, 0, 0],
      material: resolvedRoofStyle === 'flat' ? 'concrete' : 'roofTile',
      roofStyle: resolvedRoofStyle,
      roofCoveringType: isShed ? 'seng' : 'tile',
      tileStyle: 'genteng_morando',
      sengStyle: 'spandek_pasir',
      pitchDeg: isShed ? 14 : resolvedRoofStyle === 'flat' ? 0 : 26,
      overhang: 0.6,
    });
  }

  return validateAndSnapAiProject({
    projectName: 'Desain AI (' + landW + 'x' + landL + 'm • ' + floorCount + ' Lt)',
    levels,
    elements,
    civilNotes: [
      'Mode Demo Lokal: gambar tidak dianalisis; contoh parametrik dibuat untuk tanah ' + landW + 'm × ' + landL + 'm (' + floorCount + ' lantai, atap ' + resolvedRoofStyle + ').',
      'Demo konseptual ini bukan perhitungan struktur; ukuran dan keamanan struktur perlu diverifikasi tenaga profesional.',
    ],
  });
}

function extractProxyResponsePayload(data) {
  if (typeof data === 'string') return extractJsonObject(data);
  if (data?.project) return data.project;
  if (Array.isArray(data?.levels) && Array.isArray(data?.elements)) return data;
  const openAiText = data?.choices?.[0]?.message?.content;
  if (typeof openAiText === 'string' && openAiText.trim()) return extractJsonObject(openAiText);
  const claudeText = data?.content?.[0]?.text;
  if (typeof claudeText === 'string' && claudeText.trim()) return extractJsonObject(claudeText);
  const geminiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof geminiText === 'string' && geminiText.trim()) return extractJsonObject(geminiText);
  return data;
}

function resolveProxyRequestTarget(rawUrl, proxyFormat = 'auto') {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  let pathname = '';
  try {
    pathname = new URL(trimmed).pathname.replace(/\/+$/, '').toLowerCase();
  } catch {
    pathname = '';
  }

  const isChatEndpoint = pathname.endsWith('/chat/completions');
  const isBaseV1 = /\/v\d+(?:beta)?$/i.test(pathname);
  const useOpenAiFormat =
    proxyFormat === 'openai' || (proxyFormat !== 'custom' && (isChatEndpoint || isBaseV1));

  const endpointUrl =
    useOpenAiFormat && !isChatEndpoint
      ? trimmed + '/chat/completions'
      : trimmed;

  return { endpointUrl, useOpenAiFormat };
}

function formatUpstreamError(status, rawText) {
  let detail = '';
  try {
    const j = JSON.parse(rawText);
    detail = j?.error?.message || j?.error || j?.message || '';
  } catch {
    detail = String(rawText || '').slice(0, 220);
  }
  const cleanDetail = typeof detail === 'string' ? detail.trim() : JSON.stringify(detail).slice(0, 220);
  return 'Proxy AI error (HTTP ' + status + ')' + (cleanDetail ? ': ' + cleanDetail : '.');
}

/**
 * Offline Architectural Revision Parser (zero API key required!).
 * Supports direct Indonesian/English edits to an existing project:
 * - "ubah dinding ke cat putih / krem / abu / acian / bata ekspos"
 * - "ganti atap limas / pelana / datar / miring"
 * - "geser pintu ke kanan 1m" / "geser jendela ke kiri 0.5m"
 * - "hapus kolam / kanopi / ..."
 * - "tambah lampu" / "naikkan tinggi dinding 3.5m"
 */
export function applyOfflineRevisionPrompt(baseProject, promptText = '') {
  const p = String(promptText || '').toLowerCase();
  if (!baseProject || !Array.isArray(baseProject.elements)) return null;
  const cloned = JSON.parse(JSON.stringify(baseProject));
  const notes = [];
  let changed = false;

  // 1. Wall finish / paint color revisions (ONLY on wall elements!)
  if (/(dinding|tembok|wall)/.test(p)) {
    const colorMap = [
      { re: /putih|white/, hex: '#f8fafc', label: 'Putih' },
      { re: /krem|cream|ivory|gading/, hex: '#f3ead8', label: 'Krem' },
      { re: /abu|grey|gray|beton/, hex: '#94a3b8', label: 'Abu-Abu' },
      { re: /sage|hijau/, hex: '#9db4a0', label: 'Sage' },
      { re: /terakota|coklat|warm/, hex: '#c8a88d', label: 'Warm Sand' },
    ];
    if (/bata\s*ekspos|raw\s*brick|tanpa\s*acian/.test(p)) {
      cloned.elements.forEach((el) => {
        if (el.type === 'wall') {
          el.material = 'brick';
          el.finishMode = 'material';
          el.hasPlaster = false;
          el.hasPaint = false;
          delete el.customColor;
        }
      });
      notes.push('Seluruh dinding diubah ke bata ekspos (tanpa acian & cat).');
      changed = true;
    } else if (/acian|aci\s*semen|plester/.test(p) && !/cat|paint/.test(p)) {
      cloned.elements.forEach((el) => {
        if (el.type === 'wall') {
          el.material = 'aci_plaster';
          el.finishMode = 'aci';
          el.hasPlaster = true;
          el.hasPaint = false;
          el.customColor = '#d1d5db';
        }
      });
      notes.push('Seluruh dinding diubah ke acian semen halus (hanya dinding, jendela tetap kaca).');
      changed = true;
    } else {
      const matched = colorMap.find((c) => c.re.test(p));
      if (matched || /cat|paint/.test(p)) {
        const col = matched?.hex || '#f8fafc';
        cloned.elements.forEach((el) => {
          if (el.type === 'wall') {
            el.material = 'aci_plaster';
            el.finishMode = 'paint';
            el.hasPlaster = true;
            el.hasPaint = true;
            el.customColor = col;
          }
        });
        notes.push(`Seluruh dinding dicat warna ${matched?.label || 'Putih'} (jendela & pintu tidak terpengaruh).`);
        changed = true;
      }
    }
  }

  // 2. Roof style revision
  if (/atap|roof/.test(p)) {
    let nextStyle = null;
    if (/limas|hip/.test(p) && !/l_hip|u_hip/.test(p)) nextStyle = 'hip';
    else if (/pelana|gable/.test(p)) nextStyle = 'gable';
    else if (/datar|flat|dak/.test(p)) nextStyle = 'flat';
    else if (/miring|shed/.test(p)) nextStyle = 'shed';
    if (nextStyle) {
      cloned.elements.forEach((el) => {
        if (el.type === 'roof' || el.type === 'sengRoof') el.roofStyle = nextStyle;
      });
      notes.push(`Tipe atap diubah menjadi ${nextStyle.toUpperCase()}.`);
      changed = true;
    }
  }

  // 3. Shift door / window along host wall ("geser pintu ke kanan 1m")
  const shiftMatch = p.match(/geser\s+(pintu|jendela|door|window)(?:\s+ke\s+)?(kanan|kiri|right|left)(?:\s+([0-9]+(?:[.,][0-9]+)?))?/);
  if (shiftMatch) {
    const kind = /jendela|window/.test(shiftMatch[1]) ? 'window' : 'door';
    const dir = /kiri|left/.test(shiftMatch[2]) ? -1 : 1;
    const dist = Math.max(0.1, Math.min(3.0, parseFloat(String(shiftMatch[3] || '0.5').replace(',', '.'))));
    const target = cloned.elements.find((e) => e.type === kind);
    if (target) {
      const host = cloned.elements.find((w) => w.id === target.hostId);
      const maxOff = host ? Math.max(0, host.dimensions[0] * 0.5 - target.dimensions[0] * 0.5 - 0.2) : 2.5;
      const cur = Number(target.offsetAlongWall || 0);
      target.offsetAlongWall = Number(Math.max(-maxOff, Math.min(maxOff, cur + dir * dist)).toFixed(2));
      notes.push(`${kind === 'door' ? 'Pintu' : 'Jendela'} digeser ${dir > 0 ? 'ke kanan' : 'ke kiri'} sebesar ${dist}m.`);
      changed = true;
    }
  }

  // 4. Delete optional elements ("hapus kolam / kanopi")
  if (/hapus|hilangkan|delete|remove/.test(p)) {
    const before = cloned.elements.length;
    if (/kolam|pool/.test(p)) cloned.elements = cloned.elements.filter((e) => e.type !== 'pool');
    if (/kanopi|canopy/.test(p)) cloned.elements = cloned.elements.filter((e) => !/kanopi|canopy/i.test(e.name || ''));
    if (cloned.elements.length < before) {
      notes.push(`Menghapus ${before - cloned.elements.length} elemen sesuai perintah.`);
      changed = true;
    }
  }

  // 5. Add wall height ("tinggi dinding 3.5m")
  const hMatch = p.match(/tinggi(?:\s+dinding|\s+tembok)?\s+([2-5](?:[.,][0-9]+)?)/);
  if (hMatch) {
    const newH = Math.max(2.6, Math.min(5.2, parseFloat(hMatch[1].replace(',', '.'))));
    cloned.elements.forEach((el) => {
      if (el.type === 'wall' || el.type === 'column') {
        el.dimensions[1] = newH;
        el.position[1] = Number((newH * 0.5).toFixed(2));
      }
    });
    notes.push(`Tinggi dinding & kolom disesuaikan menjadi ${newH}m.`);
    changed = true;
  }

  if (!changed) return null;
  cloned.civilNotes = [...(cloned.civilNotes || []), ...notes];
  return cloned;
}

export async function generateProjectViaAi({
  config,
  prompt,
  images = [],
  scaleWidthM = 8,
  landLengthM = null,
  floorCount = null,
  buildingShape = '',
  roofStyle = 'auto',
  chatHistory = [],
  previousProject = null,
  isProMode = false,
}) {
  const cfg = config || loadAiConfig();
  if (isProMode && cfg.provider !== 'nvidia_nim') {
    throw new Error(
      'Mode Pro (Enterprise) hanya mengizinkan provider NVIDIA NIM (build.nvidia.com). Provider lain hanya tersedia di luar Mode Pro dengan batas 1 render video/hari.'
    );
  }
  const widthM = Number(scaleWidthM) || 8;
  const lengthM = Number(landLengthM) || null;
  const specLines = [
    'Acuan lebar tanah (sumbu X): ' + widthM + ' meter.',
    lengthM ? 'Acuan panjang tanah (sumbu Z): ' + lengthM + ' meter.' : '',
    floorCount ? 'Target jumlah lantai: ' + floorCount + ' lantai.' : '',
    buildingShape ? 'Bentuk / konsep bangunan: ' + buildingShape + '.' : '',
    roofStyle && roofStyle !== 'auto' ? 'Tipe atap diinginkan: ' + roofStyle + '.' : '',
    'Jumlah gambar terlampir: ' + images.length + (images.length > 0 ? ' (' + images.map((im) => im.tag + ': ' + im.name).join(', ') + ').' : '.'),
  ].filter(Boolean);

  const historyLines = Array.isArray(chatHistory) && chatHistory.length > 0
    ? '\nRiwayat percakapan sebelumnya:\n' +
      chatHistory
        .slice(-8)
        .map((m) => (m.role === 'user' ? 'Client: ' : 'AI Architect: ') + String(m.text || '').slice(0, 500))
        .join('\n')
    : '';

  const previousJsonNote = previousProject
    ? '\nModel JSON proyek saat ini (jadikan acuan jika prompt adalah revisi):\n' + JSON.stringify(previousProject).slice(0, 24000)
    : '';

  const userMessage =
    specLines.join('\n') +
    historyLines +
    previousJsonNote +
    '\nPermintaan terbaru client: ' + (prompt || 'Baca spesifikasi/denah dan bangun model BIM 3D-PR4Y lengkap.');

  if (cfg.provider === 'proxy') {
    if (!cfg.proxyUrl || !String(cfg.proxyUrl).trim()) {
      throw new Error('Masukkan URL Proxy Server AI terlebih dahulu.');
    }
    const cleanProxyUrl = String(cfg.proxyUrl).trim();
    if (!/^https?:\/\/.+/i.test(cleanProxyUrl)) {
      throw new Error('URL Proxy Server harus diawali http:// atau https://.');
    }
    if (!cfg.apiKey || !String(cfg.apiKey).trim()) {
      throw new Error('API Key Custom Proxy Server wajib diisi.');
    }
    const cleanApiKey = String(cfg.apiKey).trim();
    const authHeader =
      cfg.proxyAuthHeader === 'x-api-key'
        ? { 'x-api-key': cleanApiKey }
        : { Authorization: 'Bearer ' + cleanApiKey };

    const { endpointUrl, useOpenAiFormat } = resolveProxyRequestTarget(
      cleanProxyUrl,
      cfg.proxyFormat || 'auto'
    );

    const requestBody = useOpenAiFormat
      ? {
          model: cfg.model && cfg.model !== 'default' ? cfg.model : 'gpt-4o-mini',
          messages: [
            { role: 'system', content: PR4Y_AI_SYSTEM_PROMPT },
            ...chatHistory
              .slice(-8)
              .map((m) => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: String(m.text || ''),
              })),
            {
              role: 'user',
              content:
                images.length > 0
                  ? [
                      { type: 'text', text: userMessage },
                      ...images.map((im) => ({
                        type: 'image_url',
                        image_url: { url: 'data:' + (im.mimeType || 'image/png') + ';base64,' + im.base64 },
                      })),
                    ]
                  : userMessage,
            },
          ],
          temperature: 0.2,
        }
      : {
          model: cfg.model || 'default',
          systemPrompt: PR4Y_AI_SYSTEM_PROMPT,
          prompt: userMessage,
          images,
          history: chatHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        };

    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const shouldUseDevProxy = Boolean(cfg.useDevProxy && isLocalHost);

    let res;
    try {
      if (shouldUseDevProxy) {
        res = await fetch('/__pr4y_ai_proxy__', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetUrl: endpointUrl,
            headers: authHeader,
            body: requestBody,
          }),
        });
      } else {
        res = await fetch(endpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeader,
          },
          body: JSON.stringify(requestBody),
        });
      }
    } catch (netErr) {
      const msg = netErr?.message || String(netErr);
      throw new Error(
        `Gagal terhubung ke ${endpointUrl} (${msg}). ` +
          (isLocalHost && !shouldUseDevProxy
            ? 'Aktifkan opsi "Gunakan Proxy Dev Lokal (anti-CORS)" di Provider AI lalu coba lagi.'
            : 'Periksa koneksi internet, URL endpoint, atau dukungan CORS server proxy.')
      );
    }

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(formatUpstreamError(res.status, rawText));
    }
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
    return validateAndSnapAiProject(extractProxyResponsePayload(data));
  }

  if (!cfg.apiKey) {
    throw new Error('API Key belum diisi. Isi API Key provider atau gunakan tombol "Uji Demo Offline".');
  }

  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-2.5-flash';
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(cfg.apiKey);
    const parts = [{ text: PR4Y_AI_SYSTEM_PROMPT + '\n\n' + userMessage }];
    for (const im of images) {
      parts.push({ inline_data: { mime_type: im.mimeType || 'image/png', data: im.base64 } });
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!res.ok) throw new Error('Gemini API error (HTTP ' + res.status + ').');
    const json = await res.json();
    const outText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return validateAndSnapAiProject(extractJsonObject(outText));
  }

  if (cfg.provider === 'claude') {
    const content = [];
    for (const im of images) {
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: im.mimeType || 'image/png', data: im.base64 },
      });
    }
    content.push({ type: 'text', text: userMessage });

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: cfg.model || 'claude-3-7-sonnet-latest',
        max_tokens: 4096,
        system: PR4Y_AI_SYSTEM_PROMPT,
        messages: [{ role: 'user', content }],
      }),
    });
    if (!res.ok) throw new Error('Claude API error (HTTP ' + res.status + ').');
    const json = await res.json();
    const outText = json?.content?.[0]?.text || '';
    return validateAndSnapAiProject(extractJsonObject(outText));
  }

  if (cfg.provider === 'nvidia_nim') {
    const endpointUrl = 'https://integrate.api.nvidia.com/v1/chat/completions';
    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const shouldUseDevProxy = cfg.useDevProxy !== false && isLocalHost;
    const model = String(cfg.model || 'meta/llama-3.2-11b-vision-instruct').trim();
    const isVisionModel = /vision|vl|pixtral|llava|neva|gemma-3|phi-3\.5-vision|maverick/i.test(model);

    const content =
      images.length > 0 && isVisionModel
        ? [
            { type: 'text', text: userMessage },
            ...images.map((im) => ({
              type: 'image_url',
              image_url: { url: 'data:' + (im.mimeType || 'image/png') + ';base64,' + im.base64 },
            })),
          ]
        : userMessage;

    const reqBody = {
      model,
      messages: [
        { role: 'system', content: PR4Y_AI_SYSTEM_PROMPT },
        ...chatHistory.slice(-8).map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: String(m.text || ''),
        })),
        { role: 'user', content },
      ],
      temperature: 0.2,
      max_tokens: 4096,
    };

    const headers = { Authorization: 'Bearer ' + String(cfg.apiKey).trim() };
    let res;
    try {
      res = shouldUseDevProxy
        ? await fetch('/__pr4y_ai_proxy__', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetUrl: endpointUrl, headers, body: reqBody }),
          })
        : await fetch(endpointUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(reqBody),
          });
    } catch (netErr) {
      throw new Error(
        `Gagal terhubung ke NVIDIA NIM (${netErr?.message || netErr}). ` +
          'Jika terkena blokir CORS di browser, aktifkan "Gunakan Proxy Dev Lokal" atau jalankan lewat Custom Proxy Server.'
      );
    }
    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`NVIDIA NIM API error (HTTP ${res.status}): ${rawText.slice(0, 260)}`);
    }
    const json = JSON.parse(rawText);
    const outText = json?.choices?.[0]?.message?.content || '';
    return validateAndSnapAiProject(extractJsonObject(outText));
  }

  const content = [{ type: 'text', text: userMessage }];
  for (const im of images) {
    content.push({ type: 'image_url', image_url: { url: 'data:' + (im.mimeType || 'image/png') + ';base64,' + im.base64 } });
  }
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.apiKey },
    body: JSON.stringify({
      model: cfg.model || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: PR4Y_AI_SYSTEM_PROMPT },
        { role: 'user', content },
      ],
    }),
  });
  if (!res.ok) throw new Error('OpenAI API error (HTTP ' + res.status + ').');
  const json = await res.json();
  const outText = json?.choices?.[0]?.message?.content || '';
  return validateAndSnapAiProject(extractJsonObject(outText));
}
