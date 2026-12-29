import { getWallEndpoints2D } from './wallGeometry.js';

export const ELECTRICITY_CATALOG = [
  {
    id: 'elec_neon_t8',
    defaultHost: 'ceiling',
    name: 'Lampu Neon Putih Lurus TL T8 (120cm)',
    shortName: 'Neon TL T8',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 18,
    defaultDimensions: [1.22, 0.07, 0.08],
    defaultMountHeight: 2.65,
    pricePerUnit: 145000,
    emissiveColor: '#f8fafc',
    lightColor: '#f0f9ff',
    lightIntensity: 1.5,
    lightDistance: 6.5,
    description: 'Lampu neon tabung TL T8 putih terang lurus 120cm lengkap kap aluminium & end-cap, menempel rata pada dinding.',
  },
  {
    id: 'elec_neon_double',
    defaultHost: 'ceiling',
    name: 'Lampu Neon Double TL 2×18W Reflektor',
    shortName: 'Neon Double',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 36,
    defaultDimensions: [1.24, 0.1, 0.18],
    defaultMountHeight: 2.75,
    pricePerUnit: 285000,
    emissiveColor: '#ffffff',
    lightColor: '#f8fafc',
    lightIntensity: 2.1,
    lightDistance: 8.5,
    description: 'Armatur lampu neon ganda 2 tabung TL 18W dengan reflektor stainless kilap untuk garasi, kantor & ruang kerja.',
  },
  {
    id: 'elec_led_batten',
    defaultHost: 'ceiling',
    name: 'Lampu LED Batten Slim Putih (20W)',
    shortName: 'LED Batten',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 20,
    defaultDimensions: [1.2, 0.045, 0.06],
    defaultMountHeight: 2.6,
    pricePerUnit: 165000,
    emissiveColor: '#f8fafc',
    lightColor: '#e0f2fe',
    lightIntensity: 1.65,
    lightDistance: 7.0,
    description: 'Lampu LED batang ramping modern dengan diffuser opal merata bebas silau — cocok untuk ruang keluarga & dapur.',
  },
  {
    id: 'elec_led_cove',
    defaultHost: 'ceiling',
    name: 'Strip LED Cove Warm White (14W)',
    shortName: 'LED Cove',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 14,
    defaultDimensions: [1.4, 0.035, 0.04],
    defaultMountHeight: 2.95,
    pricePerUnit: 195000,
    emissiveColor: '#fde68a',
    lightColor: '#fef08a',
    lightIntensity: 1.35,
    lightDistance: 5.5,
    description: 'Profil aluminium ramping dengan pita LED warm-white 3000K untuk pencahayaan aksen dinding & plafon mewah.',
  },
  {
    id: 'elec_mcb_box',
    defaultHost: 'wall',
    name: 'Box Panel MCB Listrik Utama',
    shortName: 'Box MCB',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 0,
    isMcbSource: true,
    defaultDimensions: [0.34, 0.44, 0.13],
    defaultMountHeight: 1.65,
    pricePerUnit: 685000,
    description: 'Panel MCB distribusi 4–8 grup bertanda ELECTRICITY — otomatis menarik jalur kabel ortogonal ke seluruh lampu & saklar!',
  },
  {
    id: 'elec_switch_socket',
    defaultHost: 'wall',
    name: 'Saklar Ganda & Stop Kontak Tembok',
    shortName: 'Saklar / Stop',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 0,
    defaultDimensions: [0.16, 0.095, 0.038],
    defaultMountHeight: 1.2,
    pricePerUnit: 95000,
    description: 'Kombinasi saklar lampu 2-gang dan stop kontak arde kuningan yang menempel presisi pada permukaan dinding.',
  },
  {
    id: 'elec_tdus',
    defaultHost: 'ceiling',
    name: 'Kotak Sambungan T-Dus Listrik',
    shortName: 'T-Dus Kabel',
    scope: 'interior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 0,
    defaultDimensions: [0.09, 0.09, 0.055],
    defaultMountHeight: 2.85,
    pricePerUnit: 35000,
    description: 'Kotak percabangan kabel listrik PVC (T-Dus) tempel tembok untuk pembagian instalasi lampu & saklar.',
  },
  {
    id: 'elec_led_sconce',
    defaultHost: 'wall',
    name: 'Lampu Dinding LED Sconce Up-Down',
    shortName: 'LED Sconce',
    scope: 'exterior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 12,
    defaultDimensions: [0.12, 0.28, 0.11],
    defaultMountHeight: 2.15,
    pricePerUnit: 245000,
    emissiveColor: '#fde68a',
    lightColor: '#fcd34d',
    lightIntensity: 1.45,
    lightDistance: 6.0,
    description: 'Lampu dinding fasad waterproof IP65 bodi aluminium hitam dengan sorot cahaya LED ganda atas-bawah.',
  },
  {
    id: 'elec_flood_led',
    defaultHost: 'wall',
    name: 'Lampu Sorot LED Eksterior / Taman (24W)',
    shortName: 'Sorot LED',
    scope: 'exterior',
    category: 'Electricity',
    badge: 'ELECTRICITY',
    watts: 24,
    defaultDimensions: [0.24, 0.19, 0.14],
    defaultMountHeight: 2.85,
    pricePerUnit: 320000,
    emissiveColor: '#f8fafc',
    lightColor: '#fffbeb',
    lightIntensity: 2.2,
    lightDistance: 10.0,
    description: 'Lampu sorot LED IP66 dengan bracket baja tempel tembok untuk teras, carport & taman malam hari.',
  },
];

export const PVC_PIPE_CATALOG = [
  {
    id: 'pvc_pipe_clean',
    name: 'Pipa Peralon PVC Air Bersih 3/4"',
    shortName: 'Pipa 3/4"',
    scope: 'interior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.036,
    pipeColor: '#94a3b8',
    defaultDimensions: [1.6, 0.05, 0.055],
    defaultMountHeight: 0.45,
    pricePerUnit: 75000,
    pricePerM: 48000,
    description: 'Pipa peralon PVC AW abu-abu 3/4 inci lengkap dengan klem besi pengikat tempel tembok (horizontal/vertikal).',
  },
  {
    id: 'pvc_elbow_90',
    name: 'Fitting Elbow 90° PVC (Belokan L)',
    shortName: 'Elbow 90°',
    scope: 'interior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.044,
    pipeColor: '#7c8ea3',
    defaultDimensions: [0.14, 0.14, 0.06],
    defaultMountHeight: 0.45,
    pricePerUnit: 24000,
    description: 'Sambungan siku 90° (Keni/Elbow) PVC abu-abu untuk belokan pipa peralon di sudut tembok.',
  },
  {
    id: 'pvc_tee',
    name: 'Fitting Tee Cabang-3 PVC',
    shortName: 'Tee PVC',
    scope: 'interior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.044,
    pipeColor: '#7c8ea3',
    defaultDimensions: [0.18, 0.14, 0.06],
    defaultMountHeight: 0.45,
    pricePerUnit: 28000,
    description: 'Sambungan cabang tiga (Tee) PVC untuk membagi jalur pipa air bersih ke keran / kamar mandi.',
  },
  {
    id: 'pvc_pipe_waste',
    name: 'Pipa Peralon Air Kotor / Talang 3"–4"',
    shortName: 'Pipa 4" Talang',
    scope: 'exterior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.105,
    pipeColor: '#64748b',
    defaultDimensions: [0.14, 3.2, 0.14],
    defaultMountHeight: 1.65,
    isVertical: true,
    pricePerUnit: 195000,
    pricePerM: 88000,
    description: 'Pipa peralon PVC kelas D diameter 4 inci vertikal lengkap 3 klem tembok besi untuk talang hujan & pembuangan.',
  },
  {
    id: 'pvc_valve',
    name: 'Stop Kran / Ball Valve PVC',
    shortName: 'Stop Kran',
    scope: 'exterior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.048,
    pipeColor: '#64748b',
    defaultDimensions: [0.16, 0.14, 0.08],
    defaultMountHeight: 0.85,
    pricePerUnit: 65000,
    description: 'Katup buka-tutup aliran air (Ball Valve PVC) bertuas merah kontras yang menempel langsung pada jalur pipa tembok.',
  },
  {
    id: 'pvc_faucet',
    name: 'Keran Air Tembok Stainless + Nepel PVC',
    shortName: 'Keran Air',
    scope: 'exterior',
    category: 'Pipa PVC',
    badge: 'PIPA PVC',
    pipeDiameter: 0.032,
    pipeColor: '#cbd5e1',
    defaultDimensions: [0.09, 0.12, 0.16],
    defaultMountHeight: 0.72,
    pricePerUnit: 125000,
    description: 'Keran air tembok stainless steel kilap lengkap dengan drat nepel PVC untuk taman, carport & area cuci.',
  },
];

export const PIPE_FITTING_OPTIONS = [
  { id: 'straight', label: 'Lurus (Tanpa Cabang)', extraCost: 0 },
  { id: 'elbow_90', label: 'Elbow / Siku 90°', extraCost: 24000 },
  { id: 'tee', label: 'Sambungan T (Tee)', extraCost: 28000 },
  { id: 'cross', label: 'Sambungan + (Cross)', extraCost: 38000 },
  { id: 'reducer', label: 'Reducer / Sock Sambung', extraCost: 18000 },
];

export function getPipeFittingMeta(fittingId = 'straight') {
  return PIPE_FITTING_OPTIONS.find((f) => f.id === fittingId) || PIPE_FITTING_OPTIONS[0];
}

export function getElectricityMeta(itemId = 'elec_neon_t8') {
  return ELECTRICITY_CATALOG.find((e) => e.id === itemId) || ELECTRICITY_CATALOG[0];
}

export function getPvcPipeMeta(itemId = 'pvc_pipe_clean') {
  return PVC_PIPE_CATALOG.find((p) => p.id === itemId) || PVC_PIPE_CATALOG[0];
}

/**
 * Automatically ensures 1 Main MCB Panel (reused for every lamp on the project/level)
 * and 1 Switch (upgraded to multi-gang 2/3/4 buttons when additional lamps are added,
 * unless `createNewSwitch: true` is passed).
 *
 * Returns `{ addedElements, updatedElementsMap, mcbId, switchId, switchGangs, addedMcb, addedSwitch }`.
 */
export function buildAutoMcbAndSwitchForLamp({
  lampEl,
  existingElements = [],
  levels = [],
  createNewSwitch = false,
}) {
  const levelId = lampEl?.levelId || 'L1';
  const lvlObj = levels.find((l) => l.id === levelId) || levels[0] || { elevation: 0 };
  const lvlElev = Number(lvlObj?.elevation) || 0;
  const lampPos = lampEl?.position || [0, lvlElev + 2.8, 0];

  const addedElements = [];
  const updatedElementsMap = new Map();

  // Nearest wall on the same level (for clean flush mount of MCB / Switch)
  const levelWalls = existingElements.filter((e) => e && e.type === 'wall' && e.levelId === levelId);
  const nearestWall = levelWalls.length
    ? [...levelWalls].sort(
        (a, b) =>
          Math.hypot(a.position[0] - lampPos[0], a.position[2] - lampPos[2]) -
          Math.hypot(b.position[0] - lampPos[0], b.position[2] - lampPos[2])
      )[0]
    : null;

  const snapOrOffset = (meta, offsetX, offsetZ, mountH) => {
    if (nearestWall) {
      const snapped = computeWallSurfaceSnap(
        { x: lampPos[0] + offsetX, y: lvlElev + mountH, z: lampPos[2] + offsetZ },
        nearestWall,
        meta.defaultDimensions,
        levels,
        mountH
      );
      if (snapped) return snapped;
    }
    return {
      position: [Number((lampPos[0] + offsetX).toFixed(3)), Number((lvlElev + mountH).toFixed(3)), Number((lampPos[2] + offsetZ).toFixed(3))],
      rotation: [0, 0, 0],
      hostWallId: null,
    };
  };

  // 1. Main MCB Panel — ONLY create if none exists on the project/level yet!
  let mcbEl = existingElements.find((e) => e && e.type === 'electricity' && e.mepItemId === 'elec_mcb_box');
  let addedMcb = false;
  if (!mcbEl) {
    const mcbMeta = getElectricityMeta('elec_mcb_box');
    const mcbSnap = snapOrOffset(mcbMeta, -1.1, 0.8, 1.65);
    mcbEl = {
      id: `el-mcb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
      type: 'electricity',
      mepItemId: 'elec_mcb_box',
      mountPlane: 'wall',
      hostWallId: mcbSnap.hostWallId,
      name: 'Box MCB Utama',
      levelId,
      position: mcbSnap.position,
      dimensions: [...mcbMeta.defaultDimensions],
      rotation: mcbSnap.rotation,
      watts: 0,
      cableType: 'NYM 3×4mm²',
      material: 'pvcPipe',
      hostId: null,
      autoCreated: true,
    };
    addedElements.push(mcbEl);
    addedMcb = true;
  }

  // 2. Switch (Saklar) — reuse existing switch & upgrade button count (1 → 2 → 3 → 4 tombol) OR create separate switch
  const existingSwitches = existingElements.filter(
    (e) => e && e.type === 'electricity' && e.mepItemId === 'elec_switch_socket' && e.levelId === levelId
  );
  let switchEl = null;
  let addedSwitch = false;
  let switchGangs = 1;

  if (!createNewSwitch && existingSwitches.length > 0) {
    // Pick nearest switch with < 4 gangs, otherwise fallback to nearest switch
    const available = existingSwitches
      .filter((sw) => (Number(sw.switchGangs) || 1) < 4)
      .sort(
        (a, b) =>
          Math.hypot(a.position[0] - lampPos[0], a.position[2] - lampPos[2]) -
          Math.hypot(b.position[0] - lampPos[0], b.position[2] - lampPos[2])
      );
    switchEl = available[0] || existingSwitches[0];
    const prevLinks = Array.isArray(switchEl.linkedLampIds) ? switchEl.linkedLampIds : [];
    const nextLinks = lampEl?.id && !prevLinks.includes(lampEl.id) ? [...prevLinks, lampEl.id] : prevLinks;
    switchGangs = Math.min(4, Math.max(Number(switchEl.switchGangs) || 1, nextLinks.length || 2));
    const upgraded = {
      ...switchEl,
      switchGangs,
      linkedLampIds: nextLinks,
      mcbId: switchEl.mcbId || mcbEl.id,
      name: switchGangs > 1 ? `Saklar Seri (${switchGangs} Tombol)` : 'Saklar (1 Tombol)',
    };
    updatedElementsMap.set(switchEl.id, upgraded);
    switchEl = upgraded;
  } else {
    const swMeta = getElectricityMeta('elec_switch_socket');
    const swOffsetX = addedMcb ? -0.45 : 0.45 * (existingSwitches.length + 1);
    const swSnap = snapOrOffset(swMeta, swOffsetX, 0.8, 1.2);
    switchGangs = 1;
    switchEl = {
      id: `el-sw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
      type: 'electricity',
      mepItemId: 'elec_switch_socket',
      mountPlane: 'wall',
      hostWallId: swSnap.hostWallId,
      mcbId: mcbEl.id,
      switchGangs: 1,
      linkedLampIds: lampEl?.id ? [lampEl.id] : [],
      name: existingSwitches.length > 0 ? `Saklar (${existingSwitches.length + 1}) - 1 Tombol` : 'Saklar (1 Tombol)',
      levelId,
      position: swSnap.position,
      dimensions: [...swMeta.defaultDimensions],
      rotation: swSnap.rotation,
      watts: 0,
      cableType: 'NYM 3×1.5mm²',
      material: 'pvcPipe',
      hostId: null,
      autoCreated: true,
    };
    addedElements.push(switchEl);
    addedSwitch = true;
  }

  return {
    addedElements,
    updatedElementsMap,
    mcbId: mcbEl.id,
    switchId: switchEl.id,
    switchGangs,
    addedMcb,
    addedSwitch,
  };
}

/**
 * Menghitung posisi & rotasi menempel RATA (flush) pada salah satu permukaan dinding
 * ketika pengguna mengklik dinding di 3D maupun 2D!
 */
export function computeWallSurfaceSnap(worldPoint, wall, itemDims, levels = [], forcedMountHeight = null) {
  if (!wall || wall.type !== 'wall') return null;
  const info = getWallEndpoints2D(wall);
  const [iw, ih, id] = itemDims || [1.0, 0.1, 0.08];
  const wallLvl = levels.find((l) => l.id === wall.levelId) || levels[0] || { elevation: 0 };
  const wallBaseY = wall.position[1] - wall.dimensions[1] / 2;
  const wallTopY = wall.position[1] + wall.dimensions[1] / 2;

  // Proyeksi titik klik ke sumbu panjang dinding (clamp agar tetap berada di badan dinding)
  const vx = worldPoint.x - info.center.x;
  const vz = worldPoint.z - info.center.z;
  const halfSpan = Math.max(0.1, info.length / 2 - Math.min(iw / 2, info.length * 0.35));
  const tAlong = Math.max(-halfSpan, Math.min(halfSpan, vx * info.dir.x + vz * info.dir.z));

  // Tentukan sisi muka dinding (+1 atau -1 terhadap normal dinding)
  const signedDist = vx * info.normal.x + vz * info.normal.z;
  const sideSign = signedDist >= -0.001 ? 1 : -1;

  // Posisi keluar tepat dari muka dinding sejauh setengah tebal dinding + setengah kedalaman objek
  const outDist = info.thickness / 2 + id / 2 + 0.004;
  const px = info.center.x + info.dir.x * tAlong + info.normal.x * sideSign * outDist;
  const pz = info.center.z + info.dir.z * tAlong + info.normal.z * sideSign * outDist;

  // Elevasi Y: gunakan elevasi klik 3D (jika valid di rentang tinggi dinding), atau default mountHeight
  let py;
  if (Number.isFinite(worldPoint.y) && worldPoint.y > wallBaseY + 0.15 && worldPoint.y < wallTopY - 0.12 && forcedMountHeight === null) {
    py = worldPoint.y;
  } else {
    const mh = forcedMountHeight ?? 2.2;
    py = Math.max(wallBaseY + ih / 2 + 0.04, Math.min(wallTopY - ih / 2 - 0.04, (wallLvl.elevation ?? wallBaseY) + mh));
  }

  // Rotasi Y agar bagian depan objek (+Z lokal) menghadap lurus keluar dari permukaan dinding!
  const rotY = sideSign >= 0 ? info.rotY : info.rotY + Math.PI;

  return {
    position: [Number(px.toFixed(4)), Number(py.toFixed(4)), Number(pz.toFixed(4))],
    rotation: [0, Number(rotY.toFixed(6)), 0],
    hostWallId: wall.id,
    wallSide: sideSign,
    offsetAlongWall: Number(tAlong.toFixed(3)),
    mountHeight: Number((py - wallBaseY).toFixed(3)),
  };
}

/**
 * Membangun jalur kabel listrik ortogonal 90° (`ELECTRICITY`) secara otomatis yang menempel rapi di tembok
 * dari Box Panel MCB menuju seluruh lampu Neon/LED, Saklar, & Stop Kontak pada lantai yang sama!
 * Mengembalikan { cableSegments, clamps, tdusPoints, totalCableMeters, totalWatts, mcbAmpere }
 */

/**
 * Menghitung posisi & orientasi menempel RATA di BAWAH PLAFON (menghadap ke bawah -Y)
 * sesuai standar arsitektur & PUIL 2011 untuk Lampu Neon TL T8, Neon Double, LED Batten, Cove LED, & T-Dus!
 */
export function computeCeilingSurfaceSnap(worldPoint, ceiling, itemDims, levels = [], activeLevel = 'L1') {
  const [iw, ih, id] = itemDims || [1.2, 0.07, 0.08];
  const lvlObj = levels.find((l) => l.id === (ceiling?.levelId || activeLevel)) || levels[0] || { elevation: 0 };

  let px = Number((Math.round((worldPoint?.x ?? 0) * 4) / 4).toFixed(3));
  let pz = Number((Math.round((worldPoint?.z ?? 0) * 4) / 4).toFixed(3));
  let ceilingBottomY = (lvlObj.elevation ?? 0) + 3.38;
  let rotY = 0;

  if (ceiling && ceiling.type === 'ceiling') {
    const [cw, ch, cd] = ceiling.dimensions || [6, 0.12, 6];
    ceilingBottomY = ceiling.position[1] - ch / 2;
    rotY = ceiling.rotation?.[1] || 0;
    // Clamp agar lampu berada rapi di dalam bidang plafon
    const marginX = Math.max(0.25, iw / 2 + 0.12);
    const marginZ = Math.max(0.25, id / 2 + 0.12);
    const dx = px - ceiling.position[0];
    const dz = pz - ceiling.position[2];
    const clampedDx = Math.max(-(cw / 2 - marginX), Math.min(cw / 2 - marginX, dx));
    const clampedDz = Math.max(-(cd / 2 - marginZ), Math.min(cd / 2 - marginZ, dz));
    px = Number((ceiling.position[0] + (cw > marginX * 2 ? clampedDx : 0)).toFixed(3));
    pz = Number((ceiling.position[2] + (cd > marginZ * 2 ? clampedDz : 0)).toFixed(3));
  }

  // Tempel tepat di muka bawah plafon (y = ceilingBottomY - setengah kedalaman armatur)
  const py = Number((ceilingBottomY - id / 2 - 0.004).toFixed(4));

  return {
    position: [px, py, pz],
    rotation: [0, Number(rotY.toFixed(6)), 0],
    mountPlane: 'ceiling',
    hostCeilingId: ceiling?.id || null,
    hostWallId: null,
  };
}

export const CABLE_PRICE_PER_M = 14000;

/**
 * Computes the orthogonal Manhattan cable run length (in meters) allocated to a single
 * `electricity` element (Lamp -> its Switch, Switch -> Main MCB).
 * When the user moves ANY lamp, switch, or MCB, this updates immediately for live RAB sync!
 */
export function computeElementCableShareMeters(element, elements = [], levels = []) {
  if (!element || element.type !== 'electricity') return 0;
  const list = Array.isArray(elements) ? elements : [];
  const sameLevel = list.filter((e) => e && e.type === 'electricity' && (e.levelId || 'L1') === (element.levelId || 'L1'));
  if (sameLevel.length < 2) return 0;

  const isMcb = element.mepItemId === 'elec_mcb_box';
  if (isMcb) return 0; // MCB is the distribution origin

  const isSwitch = element.mepItemId === 'elec_switch_socket';
  const lvlObj = (Array.isArray(levels) ? levels : []).find((l) => l.id === (element.levelId || 'L1')) || { elevation: 0 };
  const lvlCeil = list.find((e) => e && e.type === 'ceiling' && e.levelId === (element.levelId || 'L1'));
  const trunkY = lvlCeil
    ? Number((lvlCeil.position[1] + (lvlCeil.dimensions?.[1] || 0.12) / 2 + 0.03).toFixed(3))
    : Number(((lvlObj.elevation ?? 0) + 3.38).toFixed(3));

  const mcb =
    (element.mcbId && list.find((e) => e && e.id === element.mcbId)) ||
    list.find((e) => e && e.type === 'electricity' && e.mepItemId === 'elec_mcb_box') ||
    sameLevel[0];

  let source = mcb;
  if (!isSwitch) {
    // Lamps route to their linked Switch first (or nearest switch on the same level)
    const assignedSwitch = element.switchId && sameLevel.find((e) => e.id === element.switchId);
    if (assignedSwitch) {
      source = assignedSwitch;
    } else {
      const switches = sameLevel.filter((e) => e.mepItemId === 'elec_switch_socket');
      if (switches.length > 0) {
        source = [...switches].sort(
          (a, b) =>
            Math.hypot((a.position[0] || 0) - (element.position[0] || 0), (a.position[2] || 0) - (element.position[2] || 0)) -
            Math.hypot((b.position[0] || 0) - (element.position[0] || 0), (b.position[2] || 0) - (element.position[2] || 0))
        )[0];
      }
    }
  }

  if (!source || source.id === element.id) return 0;
  const pA = source.position || [0, 0, 0];
  const pB = element.position || [0, 0, 0];
  // Orthogonal Manhattan route: riser from source -> trunkY -> X/Z orthogonal run -> drop down to element
  const riserA = Math.abs(trunkY - (Number(pA[1]) || 0));
  const runXZ = Math.abs((Number(pB[0]) || 0) - (Number(pA[0]) || 0)) + Math.abs((Number(pB[2]) || 0) - (Number(pA[2]) || 0));
  const dropB = Math.abs(trunkY - (Number(pB[1]) || 0));
  return Number(Math.max(0.2, riserA + runXZ + dropB).toFixed(2));
}

export function buildAutoElectricityCables(elements = [], levels = []) {
  const elecEls = elements.filter((e) => e.type === 'electricity');
  if (elecEls.length === 0) {
    return { cableSegments: [], clamps: [], tdusPoints: [], totalCableMeters: 0, totalWatts: 0, mcbAmpere: 2 };
  }

  let totalWatts = 0;
  for (const el of elecEls) {
    const meta = getElectricityMeta(el.mepItemId);
    totalWatts += Number(el.watts ?? meta.watts) || 0;
  }
  const mcbAmpere = Math.max(2, Math.ceil((totalWatts / 220) * 1.35 / 2) * 2);

  const cableSegments = [];
  const clamps = [];
  const tdusPoints = [];
  let totalCableMeters = 0;

  const pushSeg = (pA, pB, color = '#0ea5e9') => {
    const dx = pB[0] - pA[0];
    const dy = pB[1] - pA[1];
    const dz = pB[2] - pA[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.04) return;
    totalCableMeters += len;
    cableSegments.push({ a: pA, b: pB, len, color });

    // Tambahkan klem pengikat kabel setiap ~0.85m
    const nClamp = Math.floor(len / 0.85);
    for (let k = 1; k <= nClamp; k++) {
      const t = k / (nClamp + 1);
      clamps.push([pA[0] + dx * t, pA[1] + dy * t, pA[2] + dz * t]);
    }
  };

  // Kelompokkan per level
  const byLevel = new Map();
  for (const el of elecEls) {
    const lid = el.levelId || 'L1';
    if (!byLevel.has(lid)) byLevel.set(lid, []);
    byLevel.get(lid).push(el);
  }

  for (const [lvlId, list] of byLevel.entries()) {
    if (list.length < 2) continue;
    const lvlObj = levels.find((l) => l.id === lvlId) || { elevation: 0 };
    // Cari plafon pada lantai ini agar kabel utama (inbow) disembunyikan rapi DI DALAM / ATAS PLAFON!
    const lvlCeil = elements.find((e) => e.type === 'ceiling' && e.levelId === lvlId);
    const trunkY = lvlCeil
      ? Number((lvlCeil.position[1] + (lvlCeil.dimensions?.[1] || 0.12) / 2 + 0.03).toFixed(3))
      : Number(((lvlObj.elevation ?? 0) + 3.38).toFixed(3));

    const mcb = list.find((e) => e.mepItemId === 'elec_mcb_box') || list[0];
    const targets = list.filter((e) => e.id !== mcb.id);
    if (targets.length === 0) continue;

    // Riser vertikal dari atas Box MCB menuju garis trunk kabel atas
    const mcbTop = [mcb.position[0], mcb.position[1] + (mcb.dimensions?.[1] || 0.4) / 2, mcb.position[2]];
    const mcbTrunk = [mcb.position[0], trunkY, mcb.position[2]];
    pushSeg(mcbTop, mcbTrunk, '#38bdf8');
    tdusPoints.push(mcbTrunk);

    // Urutkan target berdasarkan jarak terdekat dari MCB (jalur kabel berantai rapi di dinding)
    const sortedTargets = [...targets].sort(
      (a, b) =>
        Math.hypot(a.position[0] - mcb.position[0], a.position[2] - mcb.position[2]) -
        Math.hypot(b.position[0] - mcb.position[0], b.position[2] - mcb.position[2])
    );

    let prevTrunk = mcbTrunk;
    for (const tgt of sortedTargets) {
      const tPos = tgt.position;
      const tTrunk = [tPos[0], trunkY, tPos[2]];

      // Rute siku 90° di sepanjang sumbu X lalu Z (ortogonal bersih menempel garis dinding!)
      const dx = Math.abs(tTrunk[0] - prevTrunk[0]);
      const dz = Math.abs(tTrunk[2] - prevTrunk[2]);
      if (dx > 0.08 && dz > 0.08) {
        const corner = [tTrunk[0], trunkY, prevTrunk[2]];
        pushSeg(prevTrunk, corner, '#0ea5e9');
        pushSeg(corner, tTrunk, '#0ea5e9');
      } else {
        pushSeg(prevTrunk, tTrunk, '#0ea5e9');
      }

      // Drop vertikal dari garis trunk menuju titik lampu / saklar
      const dropEnd = [tPos[0], tPos[1] + (tgt.dimensions?.[1] || 0.08) / 2, tPos[2]];
      pushSeg(tTrunk, dropEnd, '#f59e0b');
      tdusPoints.push(tTrunk);
      prevTrunk = tTrunk;
    }
  }

  return {
    cableSegments,
    clamps,
    tdusPoints,
    totalCableMeters: Number(totalCableMeters.toFixed(2)),
    estimatedCableCost: Math.round(totalCableMeters * 14000),
    totalWatts,
    mcbAmpere,
  };
}
