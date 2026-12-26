import * as THREE from 'three';

/**
 * 12 Jenis Lis Bangunan Arsitektural (6 Property Interior + 6 Property Exterior)
 * Lengkap dengan penampang 2D presisi (meter), LED Cove, Dentil 3D, & Auto-Miter Sudut 0 Celah / 0 Overlap!
 */
export const MOULDING_CATALOG = [
  // ===================== 6 LIS INTERIOR =====================
  {
    id: 'lis_crown',
    name: 'Lis Plafon Mahkota (Crown)',
    shortName: 'Lis Crown',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.0,
    widthMm: 120,
    heightMm: 135,
    color: '#f8fafc',
    roughness: 0.36,
    metalness: 0.04,
    pricePerM: 68000,
    profile: [
      [0.0, 0.0],
      [0.12, 0.0],
      [0.12, -0.022],
      [0.095, -0.028],
      [0.082, -0.055],
      [0.052, -0.088],
      [0.028, -0.108],
      [0.022, -0.135],
      [0.0, -0.135],
    ],
    description: 'Lis gypsum mahkota bertingkat klasik-modern untuk pertemuan dinding & plafon interior.',
  },
  {
    id: 'lis_cove_led',
    name: 'Lis Plafon Cekung + Cove LED',
    shortName: 'Lis Cove LED',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.04,
    widthMm: 140,
    heightMm: 110,
    color: '#f1f5f9',
    roughness: 0.34,
    metalness: 0.05,
    hasLed: true,
    ledColor: '#fde68a',
    pricePerM: 125000,
    profile: [
      [0.0, -0.11],
      [0.025, -0.11],
      [0.14, -0.088],
      [0.14, -0.032],
      [0.115, -0.032],
      [0.115, -0.068],
      [0.028, -0.08],
      [0.0, -0.045],
    ],
    description: 'Lis plafon cekung modern dengan jalur lampu strip LED warm-white menyala memantul ke plafon.',
  },
  {
    id: 'lis_shadowline',
    name: 'Lis Plafon Shadowline Aluminium',
    shortName: 'Shadowline',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.0,
    widthMm: 35,
    heightMm: 42,
    color: '#334155',
    roughness: 0.25,
    metalness: 0.84,
    pricePerM: 55000,
    profile: [
      [0.0, 0.0],
      [0.035, 0.0],
      [0.035, -0.012],
      [0.014, -0.012],
      [0.014, -0.032],
      [0.028, -0.032],
      [0.028, -0.042],
      [0.0, -0.042],
    ],
    description: 'Profil tali air aluminium tipis bergaya minimalis modern menciptakan efek plafon melayang.',
  },
  {
    id: 'lis_plint',
    name: 'Lis Plint Lantai (Baseboard)',
    shortName: 'Lis Plint',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'floor',
    mountOffsetFromFloor: 0.0,
    widthMm: 22,
    heightMm: 115,
    color: '#e2e8f0',
    roughness: 0.32,
    metalness: 0.06,
    pricePerM: 48000,
    profile: [
      [0.0, 0.0],
      [0.022, 0.0],
      [0.022, 0.082],
      [0.014, 0.098],
      [0.01, 0.115],
      [0.0, 0.115],
    ],
    description: 'Lis skirting / plint PVC & kayu pelindung kaki dinding dari benturan dan air pel lantai.',
  },
  {
    id: 'lis_chair_rail',
    name: 'Lis Tengah Dinding (Chair Rail)',
    shortName: 'Chair Rail',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'mid',
    mountHeight: 1.05,
    widthMm: 45,
    heightMm: 78,
    color: '#f8fafc',
    roughness: 0.35,
    metalness: 0.04,
    pricePerM: 58000,
    profile: [
      [0.0, -0.039],
      [0.024, -0.039],
      [0.034, -0.022],
      [0.045, -0.008],
      [0.045, 0.016],
      [0.03, 0.028],
      [0.018, 0.039],
      [0.0, 0.039],
    ],
    description: 'Lis pembatas horizontal tengah dinding (+1.05m) khas interior American Classic & hotel.',
  },
  {
    id: 'lis_wainscoting',
    name: 'Wall Moulding / Panel Wainscoting',
    shortName: 'Wainscoting',
    scope: 'interior',
    category: 'Lis Interior',
    defaultMount: 'mid',
    mountHeight: 1.55,
    widthMm: 34,
    heightMm: 52,
    color: '#f1f5f9',
    roughness: 0.32,
    metalness: 0.04,
    pricePerM: 52000,
    profile: [
      [0.0, -0.026],
      [0.016, -0.026],
      [0.028, -0.014],
      [0.034, 0.0],
      [0.028, 0.014],
      [0.016, 0.026],
      [0.0, 0.026],
    ],
    description: 'Profil moulding bingkai dekoratif untuk hiasan kotak-kotak dinding ruang tamu & kamar.',
  },

  // ===================== 6 LIS EXTERIOR =====================
  {
    id: 'lis_cornice_grc',
    name: 'Lis Kornis Beton / GRC Eksterior',
    shortName: 'Kornis GRC',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.0,
    widthMm: 220,
    heightMm: 240,
    color: '#e2e8f0',
    roughness: 0.62,
    metalness: 0.04,
    pricePerM: 185000,
    profile: [
      [0.0, 0.0],
      [0.22, 0.0],
      [0.22, -0.045],
      [0.185, -0.055],
      [0.165, -0.105],
      [0.115, -0.145],
      [0.08, -0.19],
      [0.045, -0.215],
      [0.04, -0.24],
      [0.0, -0.24],
    ],
    description: 'Kornis GRC cetak tegas tahan cuaca untuk mahkota fasad atas rumah klasik & mediterania.',
  },
  {
    id: 'lis_dentil',
    name: 'Lis Kornis Klasik Dentil 3D',
    shortName: 'Kornis Dentil',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.0,
    widthMm: 210,
    heightMm: 220,
    color: '#f1ece1',
    roughness: 0.58,
    metalness: 0.04,
    hasDentils: true,
    pricePerM: 235000,
    profile: [
      [0.0, 0.0],
      [0.21, 0.0],
      [0.21, -0.052],
      [0.155, -0.068],
      [0.125, -0.11],
      [0.078, -0.15],
      [0.065, -0.22],
      [0.0, -0.22],
    ],
    description: 'Kornis GRC klasik Eropa lengkap dengan deretan blok gigi dentil 3D timbul di bawah mahkota.',
  },
  {
    id: 'lis_belt_course',
    name: 'Lis Ban-Banan Pemisah Lantai',
    shortName: 'Ban-Banan',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: 0.12,
    widthMm: 110,
    heightMm: 165,
    color: '#cbd5e1',
    roughness: 0.65,
    metalness: 0.04,
    pricePerM: 145000,
    profile: [
      [0.0, 0.08],
      [0.065, 0.08],
      [0.11, 0.052],
      [0.11, -0.052],
      [0.075, -0.075],
      [0.045, -0.085],
      [0.0, -0.085],
    ],
    description: 'Sabuk profil beton pemisah lantai 1 & lantai 2 dengan alur tetesan air hujan (drip edge).',
  },
  {
    id: 'lis_architrave',
    name: 'Lis Bingkai Kusen (Architrave)',
    shortName: 'Lis Kusen',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'mid',
    mountHeight: 2.25,
    widthMm: 75,
    heightMm: 110,
    color: '#f8fafc',
    roughness: 0.52,
    metalness: 0.04,
    pricePerM: 98000,
    profile: [
      [0.0, -0.055],
      [0.04, -0.055],
      [0.075, -0.032],
      [0.075, 0.032],
      [0.05, 0.048],
      [0.025, 0.055],
      [0.0, 0.055],
    ],
    description: 'Lis bingkai keliling kusen pintu & jendela eksterior agar bukaan fasad tampil tebal & megah.',
  },
  {
    id: 'lis_water_table',
    name: 'Lis Kaki Dinding (Water Table)',
    shortName: 'Water Table',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'floor',
    mountOffsetFromFloor: 0.0,
    widthMm: 105,
    heightMm: 220,
    color: '#94a3b8',
    roughness: 0.72,
    metalness: 0.05,
    pricePerM: 155000,
    profile: [
      [0.0, 0.0],
      [0.105, 0.0],
      [0.105, 0.16],
      [0.07, 0.195],
      [0.025, 0.22],
      [0.0, 0.22],
    ],
    description: 'Profil kaki dinding batu/beton miring di bagian dasar fasad untuk mengalirkan cipratan air hujan.',
  },
  {
    id: 'lis_lisplang',
    name: 'Lisplang Atap Bertingkat (GRC Fascia)',
    shortName: 'Lisplang GRC',
    scope: 'exterior',
    category: 'Lis Exterior',
    defaultMount: 'ceiling',
    mountOffsetFromTop: -0.05,
    widthMm: 95,
    heightMm: 260,
    color: '#e2e8f0',
    roughness: 0.55,
    metalness: 0.05,
    pricePerM: 135000,
    profile: [
      [0.0, 0.0],
      [0.095, 0.0],
      [0.095, -0.075],
      [0.068, -0.095],
      [0.068, -0.185],
      [0.042, -0.205],
      [0.042, -0.26],
      [0.0, -0.26],
    ],
    description: 'Lisplang GRC bertingkat 3 trap untuk pinggir dak beton & tepi atap eksterior tahan air.',
  },
];

export function getMouldingMeta(styleId = 'lis_crown') {
  return MOULDING_CATALOG.find((m) => m.id === styleId) || MOULDING_CATALOG[0];
}

export function computeMouldingPathLength(points = []) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    total += Math.hypot((b[0] || 0) - (a[0] || 0), (b[1] || 0) - (a[1] || 0));
  }
  return Number(total.toFixed(2));
}

/**
 * Membangun Three.js BufferGeometry Lis 3D yang diekstrusi sepanjang polyline 2D `pointsXZ` (koordinat lokal `[x, z]`)
 * dengan SAMBUNGAN SUDUT MITER OTOMATIS (0 celah, 0 overlap — mendukung sudut 45°, 90°, 120°, loop tertutup)!
 * Juga mengembalikan `ledGeometry` (untuk Lis Cove LED) dan `dentilTransforms` (untuk Lis Kornis Dentil 3D).
 */
export function buildMouldingRunGeometries(pointsXZ = [], profileMeta, { flipOutward = false, scale = 1, closed = false } = {}) {
  const meta = typeof profileMeta === 'string' ? getMouldingMeta(profileMeta) : profileMeta || MOULDING_CATALOG[0];
  const pts = Array.isArray(pointsXZ) && pointsXZ.length >= 2 ? pointsXZ : [[-1.5, 0], [1.5, 0]];
  const prof = meta.profile.map(([px, py]) => [px * scale, py * scale]);
  const sign = flipOutward ? -1 : 1;

  // Hitung arah segmen & miter normal di tiap titik vertex
  const segCount = closed ? pts.length : pts.length - 1;
  const segDirs = [];
  for (let i = 0; i < segCount; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz) || 1;
    segDirs.push({ dx: dx / len, dz: dz / len, nx: (-dz / len) * sign, nz: (dx / len) * sign, len });
  }

  // Hitung miter vector di setiap titik (untuk sambungan sudut tajam 0 gap & 0 overlap!)
  const vertexNormals = [];
  for (let i = 0; i < pts.length; i++) {
    if (!closed && i === 0) {
      vertexNormals.push({ x: segDirs[0].nx, z: segDirs[0].nz });
    } else if (!closed && i === pts.length - 1) {
      const last = segDirs[segDirs.length - 1];
      vertexNormals.push({ x: last.nx, z: last.nz });
    } else {
      const prevDir = segDirs[(i - 1 + segCount) % segCount];
      const nextDir = segDirs[i % segCount];
      let mx = prevDir.nx + nextDir.nx;
      let mz = prevDir.nz + nextDir.nz;
      const mLen = Math.hypot(mx, mz);
      if (mLen < 1e-4) {
        vertexNormals.push({ x: nextDir.nx, z: nextDir.nz });
      } else {
        mx /= mLen;
        mz /= mLen;
        const dot = mx * nextDir.nx + mz * nextDir.nz;
        const miterScale = Math.min(2.6, 1 / Math.max(0.32, dot));
        vertexNormals.push({ x: mx * miterScale, z: mz * miterScale });
      }
    }
  }

  const positions = [];
  const uvs = [];
  const pushTri = (a, b, c, ua, ub, uc) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  const pushQuad = (a, b, c, d, u0, u1, v0, v1) => {
    pushTri(a, b, c, [u0, v0], [u1, v0], [u1, v1]);
    pushTri(a, c, d, [u0, v0], [u1, v1], [u0, v1]);
  };

  let accDist = 0;
  for (let s = 0; s < segCount; s++) {
    const i0 = s;
    const i1 = (s + 1) % pts.length;
    const p0 = pts[i0];
    const p1 = pts[i1];
    const n0 = vertexNormals[i0];
    const n1 = vertexNormals[i1];
    const dLen = segDirs[s].len;

    const ring0 = prof.map(([px, py]) => [p0[0] + n0.x * px, py, p0[1] + n0.z * px]);
    const ring1 = prof.map(([px, py]) => [p1[0] + n1.x * px, py, p1[1] + n1.z * px]);

    const u0 = accDist;
    const u1 = accDist + dLen;
    accDist = u1;

    for (let k = 0; k < prof.length; k++) {
      const kn = (k + 1) % prof.length;
      const v0 = k / prof.length;
      const v1 = (k + 1) / prof.length;
      pushQuad(ring0[k], ring1[k], ring1[kn], ring0[kn], u0, u1, v0, v1);
    }
  }

  // Tutup ujung awal & akhir bila bukan loop tertutup
  if (!closed && pts.length >= 2) {
    const pStart = pts[0];
    const nStart = vertexNormals[0];
    const ringStart = prof.map(([px, py]) => [pStart[0] + nStart.x * px, py, pStart[1] + nStart.z * px]);
    for (let k = 1; k < ringStart.length - 1; k++) {
      pushTri(ringStart[0], ringStart[k + 1], ringStart[k], [0, 0], [0, 1], [1, 1]);
    }

    const pEnd = pts[pts.length - 1];
    const nEnd = vertexNormals[pts.length - 1];
    const ringEnd = prof.map(([px, py]) => [pEnd[0] + nEnd.x * px, py, pEnd[1] + nEnd.z * px]);
    for (let k = 1; k < ringEnd.length - 1; k++) {
      pushTri(ringEnd[0], ringEnd[k], ringEnd[k + 1], [0, 0], [1, 1], [0, 1]);
    }
  }

  const mainGeom = new THREE.BufferGeometry();
  mainGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mainGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  mainGeom.computeVertexNormals();

  // Pita LED Glow untuk Lis Plafon Cekung + Cove LED
  let ledGeom = null;
  if (meta.hasLed) {
    const ledPos = [];
    const ledOff = 0.088 * scale;
    const ledY0 = -0.064 * scale;
    const ledY1 = -0.044 * scale;
    for (let s = 0; s < segCount; s++) {
      const i0 = s;
      const i1 = (s + 1) % pts.length;
      const p0 = pts[i0];
      const p1 = pts[i1];
      const n0 = vertexNormals[i0];
      const n1 = vertexNormals[i1];
      const a = [p0[0] + n0.x * ledOff, ledY0, p0[1] + n0.z * ledOff];
      const b = [p1[0] + n1.x * ledOff, ledY0, p1[1] + n1.z * ledOff];
      const c = [p1[0] + n1.x * ledOff, ledY1, p1[1] + n1.z * ledOff];
      const d = [p0[0] + n0.x * ledOff, ledY1, p0[1] + n0.z * ledOff];
      ledPos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    ledGeom = new THREE.BufferGeometry();
    ledGeom.setAttribute('position', new THREE.Float32BufferAttribute(ledPos, 3));
    ledGeom.computeVertexNormals();
  }

  // Deretan Blok Gigi Dentil 3D untuk Lis Kornis Klasik Dentil
  const dentils = [];
  if (meta.hasDentils) {
    const step = 0.14 * scale;
    const offOut = 0.135 * scale;
    const dy = -0.102 * scale;
    for (let s = 0; s < segCount; s++) {
      const p0 = pts[s];
      const sd = segDirs[s];
      const yaw = Math.atan2(-sd.dz, sd.dx);
      const count = Math.floor((sd.len - 0.12) / step);
      for (let k = 0; k < count; k++) {
        const dist = 0.08 + k * step;
        dentils.push({
          pos: [p0[0] + sd.dx * dist + sd.nx * offOut, dy, p0[1] + sd.dz * dist + sd.nz * offOut],
          rotY: yaw,
          size: [0.055 * scale, 0.062 * scale, 0.058 * scale],
        });
      }
    }
  }

  return { mainGeom, ledGeom, dentils, meta };
}
