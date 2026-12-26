import * as THREE from 'three';

export const SUN_TIME_PRESETS = [
  { id: 'morning', label: 'Pagi', hour: 7.5, timeStr: '07:30' },
  { id: 'noon', label: 'Siang', hour: 12.5, timeStr: '12:30' },
  { id: 'evening', label: 'Sore', hour: 17.25, timeStr: '17:15' },
  { id: 'night', label: 'Malam', hour: 21.25, timeStr: '21:15' },
];

/**
 * 6 Pilihan Terrain & Konteks Lokasi Arsitektur 3D (Standar Visualisasi Site Context):
 * Pedesaan (Tanah + Rumput Sedikit), Perumahan/Cluster, Perkotaan/City, Pegunungan, Pantai/Resort, & Lahan Kering.
 */
export const TERRAIN_PRESETS = [
  {
    id: 'empty_dark',
    name: 'Kosong Hitam — Grid Lembar Kerja (Default)',
    shortName: 'Kosong Hitam',
    badge: 'Default',
    isEmpty: true,
    swatchTop: '#050811',
    swatchAccent: '#64748b',
    outerGroundDay: '#050811',
    outerGroundNight: '#050811',
    fogTintDay: null,
    description: 'Kanvas hitam bersih tanpa pemandangan, tanpa tanah, pohon & gunung — hanya kotak-kotak grid lembar kerja yang terang.',
  },
  {
    id: 'rural_village',
    name: 'Pedesaan (Tanah & Rumput Sedikit)',
    shortName: 'Pedesaan',
    badge: 'Tanah Alami',
    swatchTop: '#7c5d41',
    swatchAccent: '#4f7a38',
    outerGroundDay: '#6d563c',
    outerGroundNight: '#211b14',
    fogTintDay: null,
    description: 'Tanah merah-coklat alami dengan bercak rumput liar sedikit, jalan kerikil desa, pepohonan & perbukitan.',
  },
  {
    id: 'suburban_cluster',
    name: 'Perumahan / Cluster Modern',
    shortName: 'Perumahan',
    badge: 'Cluster',
    swatchTop: '#4e7c3b',
    swatchAccent: '#475569',
    outerGroundDay: '#466c36',
    outerGroundNight: '#172318',
    fogTintDay: null,
    description: 'Kavling rapi dengan jalan aspal/paving, trotoar kanstin, lampu jalan, & deretan rumah tetangga sekitar.',
  },
  {
    id: 'urban_city',
    name: 'Perkotaan / City Center',
    shortName: 'Perkotaan',
    badge: 'Kota Besar',
    swatchTop: '#646b73',
    swatchAccent: '#334155',
    outerGroundDay: '#4b525c',
    outerGroundNight: '#111827',
    fogTintDay: '#cbd5e1',
    description: 'Lahan beton/aspal kota, jalan raya 2 lajur bermarka, zebra cross, lampu kota & skyline gedung bertingkat.',
  },
  {
    id: 'highland_mountain',
    name: 'Pegunungan / Villa Dataran Tinggi',
    shortName: 'Pegunungan',
    badge: 'Sejuk & Hijau',
    swatchTop: '#3e7332',
    swatchAccent: '#2b5428',
    outerGroundDay: '#35602c',
    outerGroundNight: '#122114',
    fogTintDay: null,
    description: 'Padang rumput hijau subur, hutan cemara & tropis lebat, batu andesit, serta pegunungan tinggi 360°.',
  },
  {
    id: 'coastal_beach',
    name: 'Pantai / Pesisir Resort',
    shortName: 'Pantai',
    badge: 'Waterfront',
    swatchTop: '#dcc79e',
    swatchAccent: '#0ea5e9',
    outerGroundDay: '#cbb68d',
    outerGroundNight: '#2a261e',
    fogTintDay: '#bae6fd',
    description: 'Hamparan pasir pantai cerah, lautan biru berkilau dengan garis ombak putih, pohon kelapa & pulau jauh.',
  },
  {
    id: 'arid_desert',
    name: 'Lahan Kering / Kavling Siap Bangun',
    shortName: 'Lahan Kering',
    badge: 'Minimalis',
    swatchTop: '#b79772',
    swatchAccent: '#8c6d4c',
    outerGroundDay: '#9e805e',
    outerGroundNight: '#241e17',
    fogTintDay: '#fde6c4',
    description: 'Lahan tanah kering berpasir & berbatu dengan vegetasi sangat minim, ideal untuk studi massa & lahan baru.',
  },
];

export function getTerrainPreset(terrainType = 'empty_dark') {
  return TERRAIN_PRESETS.find((t) => t.id === terrainType) || TERRAIN_PRESETS[0];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpHex(hexA, hexB, t) {
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  return '#' + cA.lerp(cB, Math.max(0, Math.min(1, t))).getHexString();
}

export function formatHourClock(hour) {
  const hNorm = ((Number(hour) || 0) % 24 + 24) % 24;
  const hh = Math.floor(hNorm);
  const mm = Math.floor((hNorm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function computeSunLighting(hour = 12.5) {
  const h = ((Number(hour) || 12.5) % 24 + 24) % 24;
  const sunRad = ((h - 6) / 12) * Math.PI;
  const isDay = h >= 5.7 && h <= 18.4;
  const elevSin = Math.sin(sunRad);
  const dist = 78;

  const sunPos = isDay
    ? [
        Number((Math.cos(sunRad) * dist * -0.95).toFixed(2)),
        Number(Math.max(4.5, elevSin * dist * 0.88).toFixed(2)),
        Number((Math.cos(sunRad * 0.6) * 32 + 18).toFixed(2)),
      ]
    : [
        Number((Math.cos(sunRad + Math.PI) * dist * 0.8).toFixed(2)),
        Number(Math.max(18, Math.abs(Math.sin(sunRad)) * dist * 0.65).toFixed(2)),
        -28,
      ];

  let skyColor = '#7ec8f2';
  let fogColor = '#bae6fd';
  let sunColor = '#fffbeb';
  let sunIntensity = 1.45;
  let hemiSky = '#e0f2fe';
  let hemiGround = '#4d6b3c';
  let hemiIntensity = 0.72;
  let ambientIntensity = 0.45;
  let sunOrbColor = '#fef08a';
  let phaseLabel = 'Siang';

  if (h >= 5.5 && h < 9.0) {
    const t = (h - 5.5) / 3.5;
    skyColor = lerpHex('#fb923c', '#87ceeb', t);
    fogColor = lerpHex('#fed7aa', '#dbeafe', t);
    sunColor = lerpHex('#fdba74', '#fff7ed', t);
    sunIntensity = lerp(0.85, 1.35, t);
    hemiSky = lerpHex('#fde68a', '#e0f2fe', t);
    hemiGround = '#48663a';
    hemiIntensity = lerp(0.55, 0.72, t);
    ambientIntensity = lerp(0.35, 0.48, t);
    sunOrbColor = '#fde047';
    phaseLabel = 'Pagi';
  } else if (h >= 9.0 && h < 15.5) {
    skyColor = '#73bde8';
    fogColor = '#cde8f9';
    sunColor = '#fffef5';
    sunIntensity = 1.5;
    hemiSky = '#e0f2fe';
    hemiGround = '#4b6e3a';
    hemiIntensity = 0.76;
    ambientIntensity = 0.5;
    sunOrbColor = '#fef9c3';
    phaseLabel = 'Siang';
  } else if (h >= 15.5 && h < 18.8) {
    const t = (h - 15.5) / 3.3;
    skyColor = lerpHex('#73bde8', '#c2410c', Math.min(1, t * 1.15));
    if (t > 0.78) skyColor = lerpHex('#c2410c', '#1e1b4b', (t - 0.78) / 0.22);
    fogColor = lerpHex('#cde8f9', '#fb923c', Math.min(1, t * 1.1));
    if (t > 0.8) fogColor = lerpHex('#fb923c', '#1e293b', (t - 0.8) / 0.2);
    sunColor = lerpHex('#fef08a', '#f97316', t);
    sunIntensity = lerp(1.4, 0.65, t);
    hemiSky = lerpHex('#fde68a', '#fb923c', t);
    hemiGround = '#3b4a30';
    hemiIntensity = lerp(0.7, 0.42, t);
    ambientIntensity = lerp(0.45, 0.28, t);
    sunOrbColor = '#fb923c';
    phaseLabel = 'Sore';
  } else {
    skyColor = '#070d1f';
    fogColor = '#0b1530';
    sunColor = '#93c5fd';
    sunIntensity = 0.42;
    hemiSky = '#1e3a8a';
    hemiGround = '#0f172a';
    hemiIntensity = 0.34;
    ambientIntensity = 0.26;
    sunOrbColor = '#e2e8f0';
    phaseLabel = 'Malam';
  }

  const isNight = !isDay;
  const lightsOn = h < 6.4 || h >= 16.9;

  return {
    hour: h,
    phaseLabel,
    isNight,
    lightsOn,
    skyColor,
    fogColor,
    sunPos,
    sunColor,
    sunIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    ambientIntensity,
    sunOrbColor,
  };
}

const surfaceTexCache = new Map();
let soilTexCache = null;

/**
 * Generator Tekstur Permukaan Tanah 512x512 sesuai jenis Terrain:
 * - rural_village     : Tanah merah-coklat alami pedesaan + bercak rumput sedikit (~25%) & kerikil halus
 * - suburban_cluster  : Rumput taman perumahan rapi
 * - urban_city        : Lahan beton/aspal perkotaan dengan garis nat slab
 * - highland_mountain : Padang rumput hijau lebat pegunungan
 * - coastal_beach     : Pasir pantai cerah bergelombang halus
 * - arid_desert       : Tanah kering berpasir & berbatu
 */
export function getTerrainSurfaceTexture(terrainType = 'empty_dark') {
  if (terrainType === 'empty_dark') return null;
  if (surfaceTexCache.has(terrainType)) return surfaceTexCache.get(terrainType);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (terrainType === 'rural_village') {
    // 1. Dasar tanah pedesaan coklat-tanah alami (~75% tanah terbuka)
    ctx.fillStyle = '#7d5e43';
    ctx.fillRect(0, 0, 512, 512);

    // Variasi warna tanah lembap & kering
    for (let i = 0; i < 85; i++) {
      const x = (i * 157) % 512;
      const y = (i * 223) % 512;
      const r = 30 + (i % 5) * 18;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(155,118,82,0.32)' : 'rgba(84,58,36,0.3)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Bercak rumput sedikit / jarang-jarang (sparse organic tufts ~25%)
    for (let p = 0; p < 22; p++) {
      const px = (p * 193 + 41) % 512;
      const py = (p * 139 + 67) % 512;
      const rad = 22 + (p % 4) * 14;
      const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(0, 'rgba(79,122,52,0.78)');
      g.addColorStop(0.6, 'rgba(92,130,58,0.42)');
      g.addColorStop(1, 'rgba(125,94,67,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      // Helai rumput kecil di dalam bercak
      for (let b = 0; b < 34; b++) {
        const ang = (b * 137.5) * (Math.PI / 180);
        const rr = ((b * 19) % Math.max(8, rad - 4));
        ctx.fillStyle = b % 2 === 0 ? 'rgba(65,105,40,0.65)' : 'rgba(118,154,68,0.55)';
        ctx.fillRect(px + Math.cos(ang) * rr, py + Math.sin(ang) * rr, 2, 4);
      }
    }

    // Butiran tanah & kerikil kecil alami
    for (let i = 0; i < 4200; i++) {
      const gx = (i * 83 + (i % 17) * 19) % 512;
      const gy = (i * 149 + (i % 29) * 11) % 512;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(210,185,155,0.28)' : i % 2 === 0 ? 'rgba(52,35,20,0.24)' : 'rgba(145,112,78,0.22)';
      ctx.fillRect(gx, gy, i % 7 === 0 ? 3 : 2, 2);
    }
  } else if (terrainType === 'urban_city') {
    // Beton/aspal perkotaan modern dengan sambungan slab rapi
    ctx.fillStyle = '#687079';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 65; i++) {
      const x = (i * 131) % 512;
      const y = (i * 197) % 512;
      const r = 35 + (i % 4) * 20;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 3800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.09)';
      ctx.fillRect((i * 71) % 512, (i * 173) % 512, 2, 2);
    }
    ctx.strokeStyle = 'rgba(30,41,59,0.34)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= 512; p += 128) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
  } else if (terrainType === 'coastal_beach') {
    // Pasir pantai cerah bergelombang angin
    ctx.fillStyle = '#dec9a1';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(190,162,118,0.35)';
    ctx.lineWidth = 6;
    for (let y = 16; y < 512; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + 9, 340, y - 9, 512, y);
      ctx.stroke();
    }
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,235,0.32)' : 'rgba(148,120,82,0.2)';
      ctx.fillRect((i * 89) % 512, (i * 137) % 512, 2, 2);
    }
  } else if (terrainType === 'arid_desert') {
    // Tanah kering berpasir & berbatu
    ctx.fillStyle = '#b99973';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 80; i++) {
      const x = (i * 149) % 512;
      const y = (i * 211) % 512;
      const r = 28 + (i % 5) * 18;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(218,192,155,0.28)' : 'rgba(130,96,60,0.26)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(240,224,198,0.24)' : 'rgba(92,66,40,0.22)';
      ctx.fillRect((i * 67) % 512, (i * 163) % 512, 2, 2);
    }
  } else {
    // suburban_cluster & highland_mountain — Rumput hijau natural (suburban lebih rapi, highland lebih rimbun)
    const isHighland = terrainType === 'highland_mountain';
    ctx.fillStyle = isHighland ? '#3f7331' : '#4f803c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 95; i++) {
      const x = (i * 137) % 512;
      const y = (i * 211) % 512;
      const r = 34 + (i % 5) * 18;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(110,162,72,0.22)' : 'rgba(42,74,30,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 6500; i++) {
      const gx = (i * 73 + (i % 19) * 17) % 512;
      const gy = (i * 151 + (i % 23) * 13) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(148,196,95,0.28)' : i % 3 === 1 ? 'rgba(34,62,24,0.26)' : 'rgba(92,138,58,0.24)';
      ctx.fillRect(gx, gy, 2, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.26, 0.26);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  surfaceTexCache.set(terrainType, tex);
  return tex;
}

export function getTerrainGrassTexture() {
  return getTerrainSurfaceTexture('highland_mountain');
}

export function getTerrainSoilTexture() {
  if (soilTexCache) return soilTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5c4028');
  grad.addColorStop(0.35, '#714d31');
  grad.addColorStop(0.75, '#593b24');
  grad.addColorStop(1, '#3e2919');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,205,0.1)' : 'rgba(20,10,4,0.2)';
    ctx.fillRect(x, y, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.35, 0.35);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  soilTexCache = tex;
  return tex;
}

/**
 * Membangun Geometri Permukaan & Potongan Tanah dengan LUBANG GALIAN ASLI untuk setiap Kolam Renang!
 */
export function buildExcavatedTerrainGeometries(yardSize = 52, pools = []) {
  const half = yardSize / 2;

  const makeYardShapeWithPoolHoles = () => {
    const shape = new THREE.Shape();
    shape.moveTo(-half, -half);
    shape.lineTo(half, -half);
    shape.lineTo(half, half);
    shape.lineTo(-half, half);
    shape.closePath();

    const acceptedBounds = [];
    for (const pool of pools) {
      if (!pool || pool.type !== 'pool') continue;
      const [l, , w] = pool.dimensions || [6, 1.5, 3.5];
      const [px, , pz] = pool.position || [0, -0.75, 0];
      const rotY = pool.rotation?.[1] || 0;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);

      const hl = Math.max(0.4, l / 2 - 0.02);
      const hw = Math.max(0.4, w / 2 - 0.02);

      if (Math.abs(px) + hl > half - 0.6 || Math.abs(pz) + hw > half - 0.6) continue;

      const rApprox = Math.hypot(hl, hw);
      const overlapsPrev = acceptedBounds.some((b) => Math.hypot(b.px - px, b.pz - pz) < (b.r + rApprox) * 0.72);
      if (overlapsPrev) continue;
      acceptedBounds.push({ px, pz, r: rApprox });

      const localCorners = [
        [-hl, -hw],
        [hl, -hw],
        [hl, hw],
        [-hl, hw],
      ];
      const pts2D = localCorners.map(([lx, lz]) => {
        const wx = px + lx * cos + lz * sin;
        const wz = pz - lx * sin + lz * cos;
        return new THREE.Vector2(wx, -wz);
      });

      if (!THREE.ShapeUtils.isClockWise(pts2D)) {
        pts2D.reverse();
      }

      const hole = new THREE.Path();
      hole.moveTo(pts2D[0].x, pts2D[0].y);
      for (let i = 1; i < pts2D.length; i++) {
        hole.lineTo(pts2D[i].x, pts2D[i].y);
      }
      hole.closePath();
      shape.holes.push(hole);
    }

    return shape;
  };

  const shapeGrass = makeYardShapeWithPoolHoles();
  const grassGeom = new THREE.ExtrudeGeometry(shapeGrass, {
    depth: 0.08,
    bevelEnabled: false,
    curveSegments: 1,
  });
  grassGeom.rotateX(-Math.PI / 2);
  grassGeom.translate(0, -0.125, 0);
  grassGeom.computeVertexNormals();

  const shapeSoil = makeYardShapeWithPoolHoles();
  const soilGeom = new THREE.ExtrudeGeometry(shapeSoil, {
    depth: 2.55,
    bevelEnabled: false,
    curveSegments: 1,
  });
  soilGeom.rotateX(-Math.PI / 2);
  soilGeom.translate(0, -2.685, 0);
  soilGeom.computeVertexNormals();

  return { grassGeom, soilGeom };
}

/**
 * Menghasilkan seluruh properti konteks lingkungan 3D secara deterministik sesuai jenis terrain:
 * - trees, rocks, mountains (alam)
 * - roads, streetLamps (jalan desa / perumahan / kota)
 * - neighborHouses (rumah tetangga cluster perumahan)
 * - cityTowers (gedung bertingkat & pencakar langit perkotaan)
 */
export function generateLandscapeProps(yardSize = 52, elements = [], terrainType = 'empty_dark') {
  if (terrainType === 'empty_dark') {
    return {
      roadZ: 12,
      trees: [],
      rocks: [],
      mountains: [],
      neighborHouses: [],
      cityTowers: [],
      streetLamps: [],
    };
  }
  const halfYard = yardSize / 2;
  const trees = [];
  const rocks = [];
  const mountains = [];
  const neighborHouses = [];
  const cityTowers = [];
  const streetLamps = [];

  const avoidZones = elements
    .filter((e) => !e.hostId && e.type !== 'room')
    .map((e) => ({
      x: e.position[0],
      z: e.position[2],
      r: Math.max(e.dimensions[0], e.dimensions[2]) * 0.65 + 2.8,
    }));

  // Hitung jarak aman depan bangunan untuk jalan (selalu di depan bangunan utama!)
  let maxFrontZ = 6;
  let maxHalfSpanX = 7;
  for (const e of elements) {
    if (e.hostId || e.type === 'room') continue;
    const fz = e.position[2] + e.dimensions[2] / 2;
    const ax = Math.abs(e.position[0]) + e.dimensions[0] / 2;
    if (fz > maxFrontZ) maxFrontZ = fz;
    if (ax > maxHalfSpanX) maxHalfSpanX = ax;
  }
  const roadZ = Math.min(halfYard - 5.5, Math.max(10.5, maxFrontZ + 6.5));

  const isClearOfLot = (x, z, extraR = 0) => {
    if (Math.hypot(x, z) < Math.max(9.8, maxHalfSpanX + 3.2) + extraR) return false;
    return !avoidZones.some((zObj) => Math.hypot(x - zObj.x, z - zObj.z) < zObj.r + extraR);
  };

  // =========================================================================
  // 1. PEPOHONAN & BEBATUAN SESUAI KARAKTER TERRAIN
  // =========================================================================
  if (terrainType === 'rural_village') {
    // Pedesaan: pepohonan tropis tersebar natural (tidak terlalu padat di tengah), semak & batu desa
    for (let i = 0; i < 62; i++) {
      const ring = i < 24 ? 0 : 1;
      const angle = (i / (ring === 0 ? 24 : 38)) * Math.PI * 2 + (i % 5) * 0.12;
      const dist = ring === 0 ? halfYard * 0.72 + ((i * 17) % 9) * 0.8 : halfYard + 8 + ((i * 23) % 24);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.abs(z - roadZ) < 3.6) continue;
      if (!isClearOfLot(x, z)) continue;
      trees.push({
        id: `tr-rv-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        y: -0.02,
        kind: i % 4 === 0 ? 'palm' : 'tropical',
        scale: Number((0.85 + ((i * 11) % 8) * 0.1).toFixed(2)),
        tint: i % 3 === 0 ? '#3a6e2d' : i % 3 === 1 ? '#4d7c34' : '#2f5e28',
      });
    }
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + 0.18;
      const dist = halfYard * 0.56 + (i % 6) * 1.9;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (Math.abs(z - roadZ) < 3.0 || !isClearOfLot(x, z)) continue;
      rocks.push({
        id: `rk-rv-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        scale: [0.42 + (i % 4) * 0.2, 0.22 + (i % 3) * 0.14, 0.38 + ((i + 1) % 4) * 0.18],
        rotY: (i * 0.85) % Math.PI,
      });
    }
  } else if (terrainType === 'suburban_cluster') {
    // Perumahan / Cluster: Pohon peneduh berjajar rapi di pinggir jalan + 6 rumah tetangga + lampu jalan
    const sideOffset = Math.max(15.5, maxHalfSpanX + 9.5);
    const acrossZ = roadZ + 12.5;
    const neighborSpecs = [
      { x: -sideOffset, z: 0, w: 8.2, h: 3.6, d: 7.0, rotY: 0, wall: '#e2e8f0', roof: '#9a3412', stories: 1 },
      { x: sideOffset, z: -0.5, w: 8.6, h: 6.4, d: 7.4, rotY: 0, wall: '#f1f5f9', roof: '#475569', stories: 2 },
      { x: -sideOffset - 13.5, z: 0.2, w: 7.8, h: 3.6, d: 6.8, rotY: 0, wall: '#ede4d3', roof: '#7c2d12', stories: 1 },
      { x: sideOffset + 13.5, z: 0.0, w: 8.0, h: 6.2, d: 7.0, rotY: 0, wall: '#e5e7eb', roof: '#334155', stories: 2 },
      { x: -12.0, z: acrossZ, w: 8.5, h: 6.2, d: 7.2, rotY: Math.PI, wall: '#f5f2ea', roof: '#7f1d1d', stories: 2 },
      { x: 0.5, z: acrossZ, w: 8.2, h: 3.6, d: 6.8, rotY: Math.PI, wall: '#e2e8f0', roof: '#475569', stories: 1 },
      { x: 13.0, z: acrossZ, w: 8.8, h: 6.5, d: 7.2, rotY: Math.PI, wall: '#efe7da', roof: '#991b1b', stories: 2 },
      { x: -8.0, z: -22.5, w: 9.0, h: 6.0, d: 7.2, rotY: 0, wall: '#e2e8f0', roof: '#334155', stories: 2 },
      { x: 9.0, z: -22.5, w: 8.4, h: 3.6, d: 6.8, rotY: 0, wall: '#f1f5f9', roof: '#9a3412', stories: 1 },
    ];
    neighborSpecs.forEach((n, idx) => {
      if (isClearOfLot(n.x, n.z, 3.0)) {
        neighborHouses.push({ id: `nh-${idx}`, ...n });
      }
    });

    // Pohon peneduh pinggir trotoar + lampu jalan cluster
    for (let x = -34; x <= 34; x += 11) {
      streetLamps.push({ id: `sl-cl-${x}`, x, z: roadZ - 3.7, height: 4.6, side: 1 });
      trees.push({ id: `tr-cl-a-${x}`, x: x + 4.5, z: roadZ - 4.1, y: -0.02, kind: 'tropical', scale: 0.82, tint: '#3d7a36' });
      trees.push({ id: `tr-cl-b-${x}`, x: x - 2.5, z: roadZ + 4.2, y: -0.02, kind: 'tropical', scale: 0.85, tint: '#366b30' });
    }
    // Pohon di belakang kompleks perumahan
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = halfYard + 12 + (i % 4) * 5;
      trees.push({
        id: `tr-cl-outer-${i}`,
        x: Number((Math.cos(ang) * dist).toFixed(1)),
        z: Number((Math.sin(ang) * dist).toFixed(1)),
        y: -0.08,
        kind: i % 2 === 0 ? 'tropical' : 'pine',
        scale: 1.05,
        tint: '#356a30',
      });
    }
  } else if (terrainType === 'urban_city') {
    // Perkotaan: 26 Gedung Bertingkat & Pencakar Langit membentuk Skyline Kota + Lampu Jalan Kota + Planter Trees
    const towerSpots = [];
    // Blok kanan & kiri jalan utama + blok belakang + blok seberang jalan raya
    const ringCoords = [
      // Sisi kiri & kanan dekat (mid-rise 4-7 lantai)
      [-24, -4, 10, 16, 10], [-24, -18, 11, 24, 11], [24, -4, 10, 18, 10], [24, -18, 11, 22, 11],
      // Seberang jalan raya (mid-rise & commercial towers)
      [-26, roadZ + 14, 12, 22, 11], [-10, roadZ + 14, 11, 15, 10], [8, roadZ + 14, 12, 26, 11], [24, roadZ + 14, 11, 19, 10],
      // Cincin skyline tinggi di kejauhan (high-rise 10-22 lantai)
      [-44, -22, 14, 42, 14], [-34, -42, 16, 54, 14], [-12, -38, 14, 38, 13], [12, -40, 15, 48, 15], [34, -38, 14, 44, 14], [46, -16, 14, 36, 13],
      [-46, 12, 13, 34, 13], [46, 14, 14, 40, 14], [-38, 36, 15, 46, 14], [-14, 38, 14, 34, 13], [14, 40, 16, 52, 15], [38, 36, 14, 38, 14],
      [-58, -48, 18, 66, 18], [0, -62, 18, 72, 16], [56, -46, 18, 62, 18], [-58, 42, 16, 56, 16], [58, 42, 17, 58, 16],
    ];
    const palette = ['#475569', '#334155', '#64748b', '#3b495e', '#525b68', '#2c3a4b'];
    const glassPalette = ['#38bdf8', '#60a5fa', '#7dd3fc', '#93c5fd'];

    ringCoords.forEach(([x, z, w, h, d], idx) => {
      if (!isClearOfLot(x, z, Math.max(w, d) * 0.45)) return;
      towerSpots.push({
        id: `tw-${idx}`,
        x,
        z,
        w,
        h,
        d,
        bodyColor: palette[idx % palette.length],
        glassColor: glassPalette[idx % glassPalette.length],
        hasSpire: h >= 48,
      });
    });
    cityTowers.push(...towerSpots);

    // Lampu jalan raya tinggi & pohon trotoar kota
    for (let x = -38; x <= 38; x += 12.5) {
      streetLamps.push({ id: `sl-ct-a-${x}`, x, z: roadZ - 4.7, height: 6.2, side: 1 });
      streetLamps.push({ id: `sl-ct-b-${x}`, x: x + 6, z: roadZ + 4.7, height: 6.2, side: -1 });
      trees.push({ id: `tr-ct-${x}`, x: x + 5.5, z: roadZ - 5.1, y: -0.02, kind: 'tropical', scale: 0.78, tint: '#3d7335' });
    }
  } else if (terrainType === 'coastal_beach') {
    // Pantai: Pohon kelapa/palem berderet di sepanjang pesisir & batu karang
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + 0.1;
      const dist = halfYard * 0.62 + (i % 6) * 2.1;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (z < -16.5 || !isClearOfLot(x, z)) continue; // jangan tumbuh di dalam laut!
      trees.push({
        id: `tr-bc-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        y: -0.02,
        kind: 'palm',
        scale: Number((0.92 + (i % 5) * 0.11).toFixed(2)),
        tint: i % 2 === 0 ? '#3f8334' : '#4d913a',
      });
    }
    for (let i = 0; i < 18; i++) {
      const x = -36 + i * 4.2;
      const z = -15.5 + (i % 3) * 1.4;
      if (!isClearOfLot(x, z)) continue;
      rocks.push({
        id: `rk-bc-${i}`,
        x,
        z,
        scale: [0.6 + (i % 3) * 0.35, 0.3 + (i % 2) * 0.2, 0.5 + (i % 4) * 0.25],
        rotY: i * 0.7,
      });
    }
  } else if (terrainType === 'arid_desert') {
    // Lahan kering: hanya sedikit batu & beberapa semak kering jauh
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = halfYard * 0.78 + (i % 4) * 4.5;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!isClearOfLot(x, z)) continue;
      trees.push({
        id: `tr-ar-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        y: -0.02,
        kind: 'shrub',
        scale: 0.75 + (i % 3) * 0.2,
        tint: '#6e7346',
      });
    }
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + 0.3;
      const dist = halfYard * 0.65 + (i % 5) * 2.5;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!isClearOfLot(x, z)) continue;
      rocks.push({
        id: `rk-ar-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        scale: [0.65 + (i % 4) * 0.3, 0.35 + (i % 3) * 0.22, 0.55 + (i % 3) * 0.25],
        rotY: i * 0.6,
      });
    }
  } else {
    // highland_mountain: Hutan cemara & tropis lebat + batu andesit
    for (let i = 0; i < 92; i++) {
      const ring = i < 38 ? 0 : 1;
      const angle = (i / (ring === 0 ? 38 : 54)) * Math.PI * 2 + (i % 7) * 0.08;
      const dist = ring === 0 ? halfYard * 0.66 + ((i * 19) % 10) * 0.85 : halfYard + 6 + ((i * 29) % 24);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (!isClearOfLot(x, z)) continue;
      trees.push({
        id: `tr-hm-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        y: ring === 0 ? -0.02 : -0.1,
        kind: i % 3 === 0 ? 'tropical' : 'pine',
        scale: Number((0.9 + ((i * 13) % 10) * 0.09).toFixed(2)),
        tint: i % 4 === 0 ? '#27592a' : i % 4 === 1 ? '#336e32' : i % 4 === 2 ? '#234c28' : '#407a36',
      });
    }
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + 0.2;
      const dist = halfYard * 0.72 + (i % 5) * 1.4;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (!isClearOfLot(x, z)) continue;
      rocks.push({
        id: `rk-hm-${i}`,
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        scale: [0.45 + (i % 4) * 0.22, 0.25 + (i % 3) * 0.14, 0.4 + ((i + 2) % 4) * 0.2],
        rotY: (i * 0.9) % Math.PI,
      });
    }
  }

  // =========================================================================
  // 2. GUNUNG & PERBUKITAN JAUH SESUAI TERRAIN
  // =========================================================================
  if (terrainType === 'highland_mountain' || terrainType === 'rural_village') {
    const isHighland = terrainType === 'highland_mountain';
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.15;
      const dist = 74 + (i % 4) * 5;
      mountains.push({
        id: `hill-${i}`,
        x: Number((Math.cos(ang) * dist).toFixed(1)),
        z: Number((Math.sin(ang) * dist).toFixed(1)),
        radius: 17 + (i % 4) * 5,
        height: (isHighland ? 13 : 8) + (i % 5) * (isHighland ? 4.5 : 2.8),
        color: isHighland ? (i % 2 === 0 ? '#365e32' : '#2e512d') : (i % 2 === 0 ? '#5c6e44' : '#4e633c'),
        snowCap: false,
        segments: 7,
      });
    }
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 114 + (i % 3) * 10;
      const height = (isHighland ? 30 : 20) + (i % 5) * (isHighland ? 9 : 6);
      mountains.push({
        id: `mnt-${i}`,
        x: Number((Math.cos(ang) * dist).toFixed(1)),
        z: Number((Math.sin(ang) * dist).toFixed(1)),
        radius: 26 + (i % 4) * 7,
        height,
        color: isHighland ? (i % 2 === 0 ? '#445c54' : '#3a4e57') : (i % 2 === 0 ? '#526557' : '#4a5c53'),
        snowCap: isHighland && height >= 44,
        segments: 6,
      });
    }
  } else if (terrainType === 'suburban_cluster') {
    // Perbukitan lembut sangat jauh di belakang kota perumahan
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 122 + (i % 3) * 10;
      mountains.push({
        id: `sub-mnt-${i}`,
        x: Number((Math.cos(ang) * dist).toFixed(1)),
        z: Number((Math.sin(ang) * dist).toFixed(1)),
        radius: 28 + (i % 3) * 7,
        height: 15 + (i % 4) * 4.5,
        color: '#4c6358',
        snowCap: false,
        segments: 7,
      });
    }
  } else if (terrainType === 'coastal_beach') {
    // Pulau-pulau tropis di cakrawala lautan (z < -65)
    [
      [-55, -82, 22, 12],
      [18, -96, 26, 15],
      [68, -78, 19, 10],
    ].forEach(([x, z, r, h], idx) => {
      mountains.push({ id: `isl-${idx}`, x, z, radius: r, height: h, color: '#3b6d3c', snowCap: false, segments: 7 });
    });
  } else if (terrainType === 'arid_desert') {
    // Bukit batu kering / mesa gurun di kejauhan
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 102 + (i % 3) * 12;
      mountains.push({
        id: `mesa-${i}`,
        x: Number((Math.cos(ang) * dist).toFixed(1)),
        z: Number((Math.sin(ang) * dist).toFixed(1)),
        radius: 24 + (i % 4) * 6,
        height: 14 + (i % 5) * 4.5,
        color: i % 2 === 0 ? '#9c7853' : '#856444',
        snowCap: false,
        segments: 5,
      });
    }
  }

  return {
    roadZ,
    trees,
    rocks,
    mountains,
    neighborHouses,
    cityTowers,
    streetLamps,
  };
}
