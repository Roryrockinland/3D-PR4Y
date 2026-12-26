import * as THREE from 'three';

/**
 * Katalog 8 Jenis Atap Arsitektur (Sesuai Referensi Roof Styles)
 */
export const ROOF_STYLES_META = [
  {
    id: 'gable',
    number: 1,
    name: '1. Gable (Pelana)',
    shortName: 'Gable',
    description: 'Dua bidang miring bertemu di bubungan tengah + dinding sopi-sopi segitiga. Mendukung Cross-Gable & Kemiringan Logika.',
    recommendedAddons: ['dormer', 'chimney', 'gutter', 'clerestory'],
  },
  {
    id: 'hip',
    number: 2,
    name: '2. Hip (Limas)',
    shortName: 'Hip',
    description: 'Empat bidang miring ke semua sisi bangunan, kokoh terhadap angin kencang dan cocok untuk tropis.',
    recommendedAddons: ['dormer', 'skylight', 'chimney', 'gutter'],
  },
  {
    id: 'mansard',
    number: 3,
    name: '3. Mansard (Perancis)',
    shortName: 'Mansard',
    description: 'Atap klasik dua tingkat kemiringan di 4 sisi (bawah curam, mahkota atas landai) untuk ruang loteng lega.',
    recommendedAddons: ['dormer', 'chimney', 'gutter'],
  },
  {
    id: 'gambrel',
    number: 4,
    name: '4. Gambrel (Barn)',
    shortName: 'Gambrel',
    description: 'Dua sudut kemiringan pada 2 sisi simetris (bawah curam, atas landai) + sopi-sopi 5 titik.',
    recommendedAddons: ['clerestory', 'dormer', 'cupola', 'gutter'],
  },
  {
    id: 'butterfly',
    number: 5,
    name: '5. Butterfly (Kupu-Kupu)',
    shortName: 'Butterfly',
    description: 'Dua sayap atap miring terbalik membentuk lembah talang air di tengah (V-Valley) + jendela clerestory tinggi.',
    recommendedAddons: ['clerestory', 'gutter', 'solar'],
  },
  {
    id: 'flat',
    number: 6,
    name: '6. Flat (Dak Parapet)',
    shortName: 'Flat',
    description: 'Atap dak beton datar minimalis modern dengan dinding parapet keliling untuk rooftop/panel surya.',
    recommendedAddons: ['skylight', 'solar', 'gutter'],
  },
  {
    id: 'shed',
    number: 7,
    name: '7. Shed (Miring 1 Arah)',
    shortName: 'Shed',
    description: 'Satu bidang miring kontemporer (monopitch), efisien untuk panel surya & bukaan cahaya atas.',
    recommendedAddons: ['clerestory', 'solar', 'skylight', 'gutter'],
  },
  {
    id: 'dome',
    number: 8,
    name: '8. Dome (Kubah)',
    shortName: 'Dome',
    description: 'Atap kubah hemisfer berusuk struktural dengan cincin drum dasar & lentera puncak (Cupola).',
    recommendedAddons: ['cupola', 'clerestory'],
  },
  {
    id: 'l_gable',
    number: 9,
    name: '9. L-Gable (Pelana L)',
    shortName: 'L-Gable',
    description: 'Atap pelana huruf L tersambung 90° dengan sopi-sopi ujung & talang jurai dalam (valley) mulus.',
    recommendedAddons: ['gutter', 'dormer', 'skylight'],
  },
  {
    id: 'l_hip',
    number: 10,
    name: '10. L-Hip (Perisai L)',
    shortName: 'L-Hip',
    description: 'Atap perisai/limas huruf L tersambung 90° lengkap dengan jurai luar, talang jurai dalam & nok 3 arah (KE-8B/KE-8C).',
    recommendedAddons: ['gutter', 'skylight', 'solar'],
  },
  {
    id: 'u_hip',
    number: 11,
    name: '11. U-Hip (Perisai U)',
    shortName: 'U-Hip',
    description: 'Atap perisai huruf U tersambung mulus dengan halaman tengah terbuka, 2 talang jurai dalam & 4 nok 3 arah.',
    recommendedAddons: ['gutter', 'skylight', 'solar'],
  },
  {
    id: 't_hip',
    number: 12,
    name: '12. T-Hip (Perisai T)',
    shortName: 'T-Hip',
    description: 'Atap perisai huruf T simetris dengan 2 sudut depan terbuka, 2 talang jurai dalam & nok pertemuan T.',
    recommendedAddons: ['gutter', 'skylight', 'solar'],
  },
];

/**
 * Menghitung geometri & sambungan presisi atap huruf U (U-Hip):
 * Sayap belakang menghubungkan dua sayap kiri/kanan dengan courtyard tengah terbuka.
 */
export function getUShapeRoofSpec(width, height, depth, options = {}) {
  const hw = width / 2;
  const hd = depth / 2;
  const hh = height / 2;
  const wingW = Math.min(width * 0.44, Math.max(1.2, width * (Number(options.wingWidthRatio) || 0.34)));
  const wingD = Math.min(depth * 0.65, Math.max(1.2, depth * (Number(options.wingDepthRatio) || 0.44)));

  const P0 = [-hw, -hd];
  const P1 = [hw, -hd];
  const P2 = [hw, hd];
  const P3 = [hw - wingW, hd];
  const P4 = [hw - wingW, -hd + wingD];
  const P5 = [-hw + wingW, -hd + wingD];
  const P6 = [-hw + wingW, hd];
  const P7 = [-hw, hd];

  const ey = -hh;
  const ry = hh;
  const rBackZ = -hd + wingD / 2;
  const rLeftX = -hw + wingW / 2;
  const rRightX = hw - wingW / 2;
  const hipZ = Math.min(wingW * 0.5, Math.max(0.3, (depth - wingD) * 0.68));

  const R0 = [rLeftX, ry, rBackZ];
  const R1 = [rRightX, ry, rBackZ];
  const R2 = [rLeftX, ry, hd - hipZ];
  const R3 = [rRightX, ry, hd - hipZ];

  return {
    style: 'u_hip',
    ey,
    ry,
    cornersXZ: [P0, P1, P2, P3, P4, P5, P6, P7],
    R0,
    R1,
    R2,
    R3,
    ridgeSegments: [
      [R0, R1],
      [R0, R2],
      [R1, R3],
    ],
    hipSegments: [
      [[P0[0], ey, P0[1]], R0],
      [[P1[0], ey, P1[1]], R1],
      [[P2[0], ey, P2[1]], R3],
      [[P3[0], ey, P3[1]], R3],
      [[P6[0], ey, P6[1]], R2],
      [[P7[0], ey, P7[1]], R2],
    ],
    valleySegments: [
      [[P4[0], ey, P4[1]], R1],
      [[P5[0], ey, P5[1]], R0],
    ],
    nokCaps: [
      { code: 'KE-8C', pos: R0 },
      { code: 'KE-8C', pos: R1 },
      { code: 'KE-8B', pos: R2 },
      { code: 'KE-8B', pos: R3 },
    ],
  };
}

/**
 * Menghitung geometri & sambungan presisi atap huruf T (T-Hip):
 * Sayap utama melintang di belakang & sayap tengah menjorok ke depan.
 */
export function getTShapeRoofSpec(width, height, depth, options = {}) {
  const hw = width / 2;
  const hd = depth / 2;
  const hh = height / 2;
  const stemW = Math.min(width * 0.65, Math.max(1.4, width * (Number(options.wingWidthRatio) || 0.44)));
  const topD = Math.min(depth * 0.65, Math.max(1.4, depth * (Number(options.wingDepthRatio) || 0.46)));
  const hs = stemW / 2;

  const P0 = [-hw, -hd];
  const P1 = [hw, -hd];
  const P2 = [hw, -hd + topD];
  const P3 = [hs, -hd + topD];
  const P4 = [hs, hd];
  const P5 = [-hs, hd];
  const P6 = [-hs, -hd + topD];
  const P7 = [-hw, -hd + topD];

  const ey = -hh;
  const ry = hh;
  const rTopZ = -hd + topD / 2;
  const hipX = Math.min(topD * 0.5, Math.max(0.3, (width - stemW) * 0.35));
  const hipZ = Math.min(stemW * 0.5, Math.max(0.3, (depth - topD) * 0.68));

  const R0 = [0, ry, rTopZ];
  const R1 = [-hw + hipX, ry, rTopZ];
  const R2 = [hw - hipX, ry, rTopZ];
  const R3 = [0, ry, hd - hipZ];

  return {
    style: 't_hip',
    ey,
    ry,
    cornersXZ: [P0, P1, P2, P3, P4, P5, P6, P7],
    R0,
    R1,
    R2,
    R3,
    ridgeSegments: [
      [R1, R0],
      [R0, R2],
      [R0, R3],
    ],
    hipSegments: [
      [[P0[0], ey, P0[1]], R1],
      [[P7[0], ey, P7[1]], R1],
      [[P1[0], ey, P1[1]], R2],
      [[P2[0], ey, P2[1]], R2],
      [[P4[0], ey, P4[1]], R3],
      [[P5[0], ey, P5[1]], R3],
    ],
    valleySegments: [
      [[P3[0], ey, P3[1]], R0],
      [[P6[0], ey, P6[1]], R0],
    ],
    nokCaps: [
      { code: 'KE-8C', pos: R0 },
      { code: 'KE-8B', pos: R1 },
      { code: 'KE-8B', pos: R2 },
      { code: 'KE-8B', pos: R3 },
    ],
  };
}

/**
 * Menghitung geometri & sambungan presisi atap huruf L (L-Gable & L-Hip):
 * Sudut luar L berada di Back-Left P0 = (-hw, -hd), sayap horizontal memanjang ke +X,
 * sayap vertikal memanjang ke +Z, sudut dalam cekung (valley base) berada di P3.
 */
export function getLShapeRoofSpec(width, height, depth, options = {}) {
  const hw = width / 2;
  const hd = depth / 2;
  const hh = height / 2;
  const style = options.roofStyle === 'l_gable' ? 'l_gable' : 'l_hip';

  const wRatio = Math.max(0.28, Math.min(0.75, Number(options.wingWidthRatio) || 0.5));
  const dRatio = Math.max(0.28, Math.min(0.75, Number(options.wingDepthRatio) || 0.5));
  const wingW = width * wRatio;
  const wingD = depth * dRatio;

  const P0 = [-hw, -hd]; // Outer L corner (back-left)
  const P1 = [hw, -hd]; // Right wing back end
  const P2 = [hw, -hd + wingD]; // Right wing front end
  const P3 = [-hw + wingW, -hd + wingD]; // Concave inner corner (valley base)
  const P4 = [-hw + wingW, hd]; // Front wing right end
  const P5 = [-hw, hd]; // Front wing left end

  const ey = -hh;
  const ry = hh;
  const ridgeX = -hw + wingW / 2;
  const ridgeZ = -hd + wingD / 2;

  const R0 = [ridgeX, ry, ridgeZ]; // Main 90° ridge junction (KE-8C)
  let R1;
  let R2;
  if (style === 'l_gable') {
    R1 = [hw, ry, ridgeZ];
    R2 = [ridgeX, ry, hd];
  } else {
    const hipX = Math.min(wingD * 0.5, Math.max(0.3, (width - wingW) * 0.68));
    const hipZ = Math.min(wingW * 0.5, Math.max(0.3, (depth - wingD) * 0.68));
    R1 = [hw - hipX, ry, ridgeZ];
    R2 = [ridgeX, ry, hd - hipZ];
  }

  const ridgeSegments = [
    [R0, R1],
    [R0, R2],
  ];
  const valleySegment = [[P3[0], ey, P3[1]], R0];
  const hipSegments =
    style === 'l_hip'
      ? [
          [[P0[0], ey, P0[1]], R0],
          [[P1[0], ey, P1[1]], R1],
          [[P2[0], ey, P2[1]], R1],
          [[P4[0], ey, P4[1]], R2],
          [[P5[0], ey, P5[1]], R2],
        ]
      : [];
  const nokCaps =
    style === 'l_hip'
      ? [
          { code: 'KE-8C', label: 'Nok 3 Arah 90°', pos: R0 },
          { code: 'KE-8B', label: 'Nok 3 Arah Kanan', pos: R1 },
          { code: 'KE-8B', label: 'Nok 3 Arah Depan', pos: R2 },
        ]
      : [{ code: 'KE-8C', label: 'Nok Siku L 90°', pos: R0 }];

  return {
    style,
    wingW,
    wingD,
    ey,
    ry,
    cornersXZ: [P0, P1, P2, P3, P4, P5],
    R0,
    R1,
    R2,
    ridgeSegments,
    hipSegments,
    valleySegment,
    nokCaps,
  };
}

/**
 * Katalog 7 Objek Tambahan Atap Parametrik (Terintegrasi 3D, RAB, & HTML5 Export)
 */
export const ROOF_ADDONS_META = [
  { id: 'dormer', name: 'Dormer (Jendela Atap)', price: 4850000, description: 'Jendela menjorok keluar dari bidang atap untuk cahaya & ruang loteng.' },
  { id: 'skylight', name: 'Skylight (Kaca Atap)', price: 3400000, description: 'Panel kaca atap kedap air untuk pencahayaan alami ruang bawah.' },
  { id: 'chimney', name: 'Cerobong Asap', price: 2950000, description: 'Cerobong bata/beton vertikal lengkap dengan topi pelindung hujan.' },
  { id: 'solar', name: 'Panel Surya (Solar)', price: 12500000, description: 'Rangkaian panel fotovoltaik surya terpasang mengikuti kemiringan atap.' },
  { id: 'cupola', name: 'Cupola / Lentera Puncak', price: 5200000, description: 'Menara ventilasi & cahaya kecil di puncak kubah/atap.' },
  { id: 'gutter', name: 'Talang Air & Downspout', price: 1850000, description: 'Sistem talang tepi (atau lembah tengah Butterfly) + pipa turun.' },
  { id: 'clerestory', name: 'Jendela Loteng / Clerestory', price: 3150000, description: 'Jendela tinggi pada dinding sopi-sopi atau bawah sayap atap.' },
];

export function computeRoofAddonsTotalCost(roofAddons) {
  if (!roofAddons || typeof roofAddons !== 'object') return 0;
  return ROOF_ADDONS_META.reduce((sum, item) => (roofAddons[item.id] ? sum + item.price : sum), 0);
}


/**
 * Mengembalikan 4 titik sudut lokal XZ atap [FL, FR, BR, BL]:
 * 0: Front-Left  (-hw, +hd)
 * 1: Front-Right (+hw, +hd)
 * 2: Back-Right  (+hw, -hd)
 * 3: Back-Left   (-hw, -hd)
 */
export function getRoofLocalCorners(roof) {
  if (Array.isArray(roof?.corners) && roof.corners.length === 4) {
    return roof.corners.map(([x, z]) => [Number(x) || 0, Number(z) || 0]);
  }
  const w = roof?.dimensions?.[0] || 6;
  const d = roof?.dimensions?.[2] || 5;
  const hw = w / 2;
  const hd = d / 2;
  return [
    [-hw, hd],
    [hw, hd],
    [hw, -hd],
    [-hw, -hd],
  ];
}

/**
 * Konversi titik lokal atap [lx, lz] -> koordinat dunia {x, z}.
 */
export function roofLocalToWorldXZ(lx, lz, roof) {
  const [cx, , cz] = roof.position;
  const rotY = roof.rotation?.[1] || 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return {
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos,
  };
}

/**
 * Konversi koordinat dunia (wx, wz) -> koordinat lokal atap [lx, lz].
 */
export function worldToRoofLocalXZ(wx, wz, roof) {
  const [cx, , cz] = roof.position;
  const rotY = roof.rotation?.[1] || 0;
  const dx = wx - cx;
  const dz = wz - cz;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}

/**
 * Mengembalikan 4 titik sudut dunia [{x, z}, ...] dari sebuah atap.
 */
export function getRoofWorldCorners(roof) {
  return getRoofLocalCorners(roof).map(([lx, lz]) => roofLocalToWorldXZ(lx, lz, roof));
}

/**
 * Menghitung luas poligon 2D (Shoelace formula) dari 4 sudut atap [x, z] untuk akurasi RAB.
 */
export function computeRoofFootprintArea(corners) {
  if (!Array.isArray(corners) || corners.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < corners.length; i++) {
    const [x1, z1] = corners[i];
    const [x2, z2] = corners[(i + 1) % corners.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) / 2;
}

/**
 * Menghitung dua titik garis bubungan (ridge) lokal XZ untuk 3D & 2D FloorPlan
 * agar bentuk Limas (Hip) dan Pelana (Gable) tetap proporsional pada poligon/trapesium apa pun.
 */
export function computeRoofRidgeLocalPoints(corners, roofStyle = 'hip', ridgeAxis = 'x', options = {}) {
  const [c0, c1, c2, c3] = corners; // FL, FR, BR, BL
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  const extStart = Math.max(0, Number(options.valleyExtendStart) || 0);
  const extEnd = Math.max(0, Number(options.valleyExtendEnd) || 0);

  if (roofStyle === 'l_gable' || roofStyle === 'l_hip') {
    const xs = corners.map((c) => c[0]);
    const zs = corners.map((c) => c[1]);
    const w = Math.max(1, Math.max(...xs) - Math.min(...xs));
    const d = Math.max(1, Math.max(...zs) - Math.min(...zs));
    const spec = getLShapeRoofSpec(w, 2, d, { roofStyle, ...options });
    return [
      [spec.R0[0], spec.R0[2]],
      [spec.R1[0], spec.R1[2]],
      [spec.R2[0], spec.R2[2]],
    ];
  }

  if (roofStyle === 'gable' || roofStyle === 'gambrel' || roofStyle === 'butterfly') {
    if (ridgeAxis === 'x') {
      const p0 = mid(c0, c3); // Left (-X)
      const p1 = mid(c1, c2); // Right (+X)
      const len = Math.max(0.1, dist(p0, p1));
      const ux = (p1[0] - p0[0]) / len;
      const uz = (p1[1] - p0[1]) / len;
      return [
        [p0[0] - ux * extStart, p0[1] - uz * extStart],
        [p1[0] + ux * extEnd, p1[1] + uz * extEnd],
      ];
    }
    const p0 = mid(c0, c1); // Front (+Z)
    const p1 = mid(c3, c2); // Back (-Z)
    const len = Math.max(0.1, dist(p0, p1));
    const ux = (p1[0] - p0[0]) / len;
    const uz = (p1[1] - p0[1]) / len;
    return [
      [p0[0] - ux * extStart, p0[1] - uz * extStart],
      [p1[0] + ux * extEnd, p1[1] + uz * extEnd],
    ];
  }

  if (roofStyle === 'hip') {
    if (ridgeAxis === 'x') {
      const ml = mid(c0, c3);
      const mr = mid(c1, c2);
      const len = Math.max(0.1, dist(ml, mr));
      const cross = (dist(c0, c3) + dist(c1, c2)) / 2;
      const inset = Math.max(0.08, Math.min(0.48, (cross * 0.42) / len));
      return [lerp(ml, mr, inset), lerp(mr, ml, inset)];
    }
    const mf = mid(c0, c1);
    const mb = mid(c3, c2);
    const len = Math.max(0.1, dist(mf, mb));
    const cross = (dist(c0, c1) + dist(c3, c2)) / 2;
    const inset = Math.max(0.08, Math.min(0.48, (cross * 0.42) / len));
    return [lerp(mf, mb, inset), lerp(mb, mf, inset)];
  }

  return null;
}

/**
 * Mengembalikan posisi 3D lokal kedua titik puncak bubungan [R0, R1] untuk handle vertikal di Canvas 3D.
 * Memungkinkan menurunkan/menaikkan HANYA satu ujung atap (kemiringan logika seperti Gables.jpg).
 */
export function getRoofRidge3DLocalHandles(roof) {
  const style = roof.roofStyle || 'hip';
  if (style !== 'gable' && style !== 'hip') return null;
  const [w, h, d] = roof.dimensions;
  const corners = getRoofLocalCorners(roof);
  const ridgeAxis = roof.ridgeAxis || (w >= d ? 'x' : 'z');
  const ridgePts = computeRoofRidgeLocalPoints(corners, style, ridgeAxis, {
    valleyExtendStart: roof.valleyExtendStart || 0,
    valleyExtendEnd: roof.valleyExtendEnd || 0,
  });
  if (!ridgePts) return null;

  const hh = h / 2;
  const h0 = roof.ridgeHeightStart !== undefined && roof.ridgeHeightStart !== null ? roof.ridgeHeightStart : h;
  const h1 = roof.ridgeHeightEnd !== undefined && roof.ridgeHeightEnd !== null ? roof.ridgeHeightEnd : h;

  const isStartConnected = (roof.valleyExtendStart || 0) > 0.05 || roof.connectedEnd === 'start';
  const isEndConnected = (roof.valleyExtendEnd || 0) > 0.05 || roof.connectedEnd === 'end';

  return [
    {
      index: 0,
      pos: [ridgePts[0][0], -hh + h0, ridgePts[0][1]],
      height: h0,
      isConnected: isStartConnected,
      label: isStartConnected ? 'R_in (Sambung)' : 'R1 (Ujung 1)',
    },
    {
      index: 1,
      pos: [ridgePts[1][0], -hh + h1, ridgePts[1][1]],
      height: h1,
      isConnected: isEndConnected,
      label: isEndConnected ? 'R_in (Sambung)' : 'R2 (Ujung 2)',
    },
  ];
}

/**
 * Membangun geometri Atap Parametrik 3D presisi tinggi (mendukung persegi maupun 4 sudut kustom trapesium/miring):
 * - 'hip'   : Atap Limas 4 bidang miring dengan garis bubungan proporsional
 * - 'gable' : Atap Pelana 2 bidang miring + sopi-sopi
 * - 'shed'  : Atap Miring 1 arah
 * - 'flat'  : Atap Dak Datar solid
 * Dilengkapi UV planar agar tekstur PBR genteng/sirap tampil rapi.
 */
export function buildParametricRoofGeometry(width, height, depth, options = {}) {
  const style = options.roofStyle || 'hip';
  const ridgeAxis = options.ridgeAxis || (width >= depth ? 'x' : 'z');

  const hw = width / 2;
  const hh = (style === 'flat' ? Math.max(0.25, height) : height) / 2;
  const hd = depth / 2;

  const corners =
    Array.isArray(options.corners) && options.corners.length === 4
      ? options.corners
      : [
          [-hw, hd],
          [hw, hd],
          [hw, -hd],
          [-hw, -hd],
        ];

  const [c0, c1, c2, c3] = corners; // FL, FR, BR, BL

  const FL = [c0[0], -hh, c0[1]];
  const FR = [c1[0], -hh, c1[1]];
  const BR = [c2[0], -hh, c2[1]];
  const BL = [c3[0], -hh, c3[1]];

  const positions = [];
  const uvs = [];

  const uvScale = 0.25;
  const pushVertex = (v) => {
    positions.push(v[0], v[1], v[2]);
    uvs.push(v[0] * uvScale + 0.5, v[2] * uvScale + 0.5);
  };
  const pushTri = (a, b, c) => {
    pushVertex(a);
    pushVertex(b);
    pushVertex(c);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };
  // Slope-aligned UV helpers: U runs along eave edge (a->b), V runs straight uphill along slope
  const pushSlopeVertex = (v, origin, ux, uy, uz, vx, vy, vz) => {
    const dx = v[0] - origin[0];
    const dy = v[1] - origin[1];
    const dz = v[2] - origin[2];
    positions.push(v[0], v[1], v[2]);
    uvs.push((dx * ux + dy * uy + dz * uz) * uvScale, (dx * vx + dy * vy + dz * vz) * uvScale);
  };
  const computeSlopeBasis = (a, b, c) => {
    const ex = b[0] - a[0], ey0 = b[1] - a[1], ez = b[2] - a[2];
    const elen = Math.hypot(ex, ey0, ez) || 1;
    const ux = ex / elen, uy = ey0 / elen, uz = ez / elen;
    const fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    const dot = fx * ux + fy * uy + fz * uz;
    const px = fx - dot * ux, py = fy - dot * uy, pz = fz - dot * uz;
    const plen = Math.hypot(px, py, pz) || 1;
    return [ux, uy, uz, px / plen, py / plen, pz / plen];
  };
  const pushSlopeTri = (a, b, c) => {
    const basis = computeSlopeBasis(a, b, c);
    pushSlopeVertex(a, a, ...basis);
    pushSlopeVertex(b, a, ...basis);
    pushSlopeVertex(c, a, ...basis);
  };
  const pushSlopeQuad = (a, b, c, d) => {
    const basis = computeSlopeBasis(a, b, c);
    pushSlopeVertex(a, a, ...basis);
    pushSlopeVertex(b, a, ...basis);
    pushSlopeVertex(c, a, ...basis);
    pushSlopeVertex(a, a, ...basis);
    pushSlopeVertex(c, a, ...basis);
    pushSlopeVertex(d, a, ...basis);
  };

  // Alas bawah atap (untuk bentuk L/U/T dibuat tepat mengikuti siluet — sudut/courtyard kosong terbuka!)
  if (style !== 'l_gable' && style !== 'l_hip' && style !== 'u_hip' && style !== 't_hip') {
    pushQuad(FL, BL, BR, FR);
  }

  // Helper interpolasi bilinear pada poligon 4 sudut (u: -1..1 kiri->kanan, v: -1..1 belakang->depan)
  const bilerpXZ = (u, v) => {
    const tu = (u + 1) / 2;
    const tv = (v + 1) / 2;
    const frontX = c0[0] + (c1[0] - c0[0]) * tu;
    const frontZ = c0[1] + (c1[1] - c0[1]) * tu;
    const backX = c3[0] + (c2[0] - c3[0]) * tu;
    const backZ = c3[1] + (c2[1] - c3[1]) * tu;
    return [backX + (frontX - backX) * tv, backZ + (frontZ - backZ) * tv];
  };
  const centroidXZ = [
    (c0[0] + c1[0] + c2[0] + c3[0]) / 4,
    (c0[1] + c1[1] + c2[1] + c3[1]) / 4,
  ];
  const scaleTowardCenter = (pt, factor) => [
    centroidXZ[0] + (pt[0] - centroidXZ[0]) * factor,
    centroidXZ[1] + (pt[1] - centroidXZ[1]) * factor,
  ];

  if (style === 'flat') {
    // 6. Flat Roof dengan Dak Beton + Dinding Parapet Keliling
    const slabTopY = -hh + Math.min(0.24, Math.max(0.14, height * 0.45));
    const parapetTopY = hh;
    const insetF = 0.88;
    const ic = [c0, c1, c2, c3].map((p) => scaleTowardCenter(p, insetF));

    const S0 = [c0[0], slabTopY, c0[1]];
    const S1 = [c1[0], slabTopY, c1[1]];
    const S2 = [c2[0], slabTopY, c2[1]];
    const S3 = [c3[0], slabTopY, c3[1]];

    const P0 = [c0[0], parapetTopY, c0[1]];
    const P1 = [c1[0], parapetTopY, c1[1]];
    const P2 = [c2[0], parapetTopY, c2[1]];
    const P3 = [c3[0], parapetTopY, c3[1]];

    const IP0 = [ic[0][0], parapetTopY, ic[0][1]];
    const IP1 = [ic[1][0], parapetTopY, ic[1][1]];
    const IP2 = [ic[2][0], parapetTopY, ic[2][1]];
    const IP3 = [ic[3][0], parapetTopY, ic[3][1]];

    const IS0 = [ic[0][0], slabTopY, ic[0][1]];
    const IS1 = [ic[1][0], slabTopY, ic[1][1]];
    const IS2 = [ic[2][0], slabTopY, ic[2][1]];
    const IS3 = [ic[3][0], slabTopY, ic[3][1]];

    // Dinding luar parapet
    pushQuad(FL, FR, P1, P0);
    pushQuad(FR, BR, P2, P1);
    pushQuad(BR, BL, P3, P2);
    pushQuad(BL, FL, P0, P3);
    // Bibir atas parapet (coping)
    pushQuad(P0, P1, IP1, IP0);
    pushQuad(P1, P2, IP2, IP1);
    pushQuad(P2, P3, IP3, IP2);
    pushQuad(P3, P0, IP0, IP3);
    // Dinding dalam parapet
    pushQuad(IP0, IP1, IS1, IS0);
    pushQuad(IP1, IP2, IS2, IS1);
    pushQuad(IP2, IP3, IS3, IS2);
    pushQuad(IP3, IP0, IS0, IS3);
    // Lantai dak dalam
    pushQuad(IS0, IS1, IS2, IS3);
    // Tutup jika slab hampir setinggi parapet
    if (parapetTopY - slabTopY < 0.02) {
      pushQuad(S0, S1, S2, S3);
    }
  } else if (style === 'mansard') {
    // 3. Mansard (Perancis): Rok bawah curam 4 sisi + mahkota atas landai
    const skirtY = -hh + height * 0.78;
    const topY = hh;
    const midRing = [c0, c1, c2, c3].map((p) => scaleTowardCenter(p, 0.7));
    const topRing = [c0, c1, c2, c3].map((p) => scaleTowardCenter(p, 0.48));

    const M = midRing.map((p) => [p[0], skirtY, p[1]]);
    const T = topRing.map((p) => [p[0], topY, p[1]]);

    // 4 sisi rok curam bawah
    pushQuad(FL, FR, M[1], M[0]);
    pushQuad(FR, BR, M[2], M[1]);
    pushQuad(BR, BL, M[3], M[2]);
    pushQuad(BL, FL, M[0], M[3]);
    // 4 sisi lereng atas landai
    pushQuad(M[0], M[1], T[1], T[0]);
    pushQuad(M[1], M[2], T[2], T[1]);
    pushQuad(M[2], M[3], T[3], T[2]);
    pushQuad(M[3], M[0], T[0], T[3]);
    // Dek puncak datar
    pushQuad(T[0], T[1], T[2], T[3]);
  } else if (style === 'gambrel') {
    // 4. Gambrel (Barn / Gudang): 2 kemiringan simetris (bawah curam, atas landai) + sopi-sopi 5 titik
    const breakY = -hh + height * 0.64;
    const ridgeY = hh;
    if (ridgeAxis === 'x') {
      // Bubungan sepanjang X (-1..1), profil 5-titik sepanjang Z (v = +1, +0.62, 0, -0.62, -1)
      const L0 = FL;
      const L1 = [...bilerpXZ(-1, 0.62)]; const PL1 = [L1[0], breakY, L1[1]];
      const L2 = [...bilerpXZ(-1, 0)];    const PL2 = [L2[0], ridgeY, L2[1]];
      const L3 = [...bilerpXZ(-1, -0.62)]; const PL3 = [L3[0], breakY, L3[1]];
      const L4 = BL;

      const R0 = FR;
      const R1 = [...bilerpXZ(1, 0.62)];  const PR1 = [R1[0], breakY, R1[1]];
      const R2 = [...bilerpXZ(1, 0)];     const PR2 = [R2[0], ridgeY, R2[1]];
      const R3 = [...bilerpXZ(1, -0.62)]; const PR3 = [R3[0], breakY, R3[1]];
      const R4 = BR;

      // 4 bidang atap (depan bawah, depan atas, belakang atas, belakang bawah)
      pushQuad(L0, R0, PR1, PL1);
      pushQuad(PL1, PR1, PR2, PL2);
      pushQuad(PL2, PR2, PR3, PL3);
      pushQuad(PL3, PR3, R4, L4);
      // Sopi-sopi kiri (5 titik -> 3 segitiga)
      pushTri(L4, L0, PL1);
      pushTri(L4, PL1, PL3);
      pushTri(PL3, PL1, PL2);
      // Sopi-sopi kanan
      pushTri(R0, R4, PR3);
      pushTri(R0, PR3, PR1);
      pushTri(PR1, PR3, PR2);
    } else {
      // Bubungan sepanjang Z, profil 5-titik sepanjang X (u = -1, -0.62, 0, +0.62, +1)
      const F0 = FL;
      const F1 = [...bilerpXZ(-0.62, 1)]; const PF1 = [F1[0], breakY, F1[1]];
      const F2 = [...bilerpXZ(0, 1)];     const PF2 = [F2[0], ridgeY, F2[1]];
      const F3 = [...bilerpXZ(0.62, 1)];  const PF3 = [F3[0], breakY, F3[1]];
      const F4 = FR;

      const B0 = BL;
      const B1 = [...bilerpXZ(-0.62, -1)]; const PB1 = [B1[0], breakY, B1[1]];
      const B2 = [...bilerpXZ(0, -1)];     const PB2 = [B2[0], ridgeY, B2[1]];
      const B3 = [...bilerpXZ(0.62, -1)];  const PB3 = [B3[0], breakY, B3[1]];
      const B4 = BR;

      pushQuad(B0, F0, PF1, PB1);
      pushQuad(PB1, PF1, PF2, PB2);
      pushQuad(PB2, PF2, PF3, PB3);
      pushQuad(PB3, PF3, F4, B4);
      // Sopi-sopi depan
      pushTri(F0, F4, PF3);
      pushTri(F0, PF3, PF1);
      pushTri(PF1, PF3, PF2);
      // Sopi-sopi belakang
      pushTri(B4, B0, PB1);
      pushTri(B4, PB1, PB3);
      pushTri(PB3, PB1, PB2);
    }
  } else if (style === 'butterfly') {
    // 5. Butterfly (Kupu-Kupu): 2 sayap terbalik tinggi di tepi luar, lembah talang di tengah
    const valleyY = -hh + Math.min(0.28, Math.max(0.14, height * 0.22));
    const wingY = hh;
    if (ridgeAxis === 'x') {
      // Lembah tengah berjalan sepanjang X (v = 0), sayap depan (v=+1) & belakang (v=-1) naik ke wingY
      const vl = bilerpXZ(-1, 0);
      const vr = bilerpXZ(1, 0);
      const VL = [vl[0], valleyY, vl[1]];
      const VR = [vr[0], valleyY, vr[1]];
      const TFL = [c0[0], wingY, c0[1]];
      const TFR = [c1[0], wingY, c1[1]];
      const TBR = [c2[0], wingY, c2[1]];
      const TBL = [c3[0], wingY, c3[1]];

      // 2 sayap atap miring ke dalam
      pushQuad(TFL, TFR, VR, VL);
      pushQuad(VL, VR, TBR, TBL);
      // Dinding samping depan & belakang tinggi
      pushQuad(FL, FR, TFR, TFL);
      pushQuad(BR, BL, TBL, TBR);
      // Sisi kiri (terbelah 2 bidang di lembah)
      pushQuad(BL, [vl[0], -hh, vl[1]], VL, TBL);
      pushQuad([vl[0], -hh, vl[1]], FL, TFL, VL);
      // Sisi kanan
      pushQuad(FR, [vr[0], -hh, vr[1]], VR, TFR);
      pushQuad([vr[0], -hh, vr[1]], BR, TBR, VR);
    } else {
      // Lembah tengah berjalan sepanjang Z (u = 0), sayap kiri & kanan naik ke wingY
      const vf = bilerpXZ(0, 1);
      const vb = bilerpXZ(0, -1);
      const VF = [vf[0], valleyY, vf[1]];
      const VB = [vb[0], valleyY, vb[1]];
      const TFL = [c0[0], wingY, c0[1]];
      const TFR = [c1[0], wingY, c1[1]];
      const TBR = [c2[0], wingY, c2[1]];
      const TBL = [c3[0], wingY, c3[1]];

      pushQuad(TBL, TFL, VF, VB);
      pushQuad(VB, VF, TFR, TBR);
      pushQuad(BL, FL, TFL, TBL);
      pushQuad(FR, BR, TBR, TFR);
      pushQuad(FL, [vf[0], -hh, vf[1]], VF, TFL);
      pushQuad([vf[0], -hh, vf[1]], FR, TFR, VF);
      pushQuad(BR, [vb[0], -hh, vb[1]], VB, TBR);
      pushQuad([vb[0], -hh, vb[1]], BL, TBL, VB);
    }
  } else if (style === 'dome') {
    // 8. Dome (Kubah): Hemisfer kubah penuh di atas cincin drum dasar
    positions.length = 0;
    uvs.length = 0;
    const rx = Math.max(0.5, width / 2);
    const rz = Math.max(0.5, depth / 2);
    const drumH = Math.min(0.32, height * 0.2);
    const domeH = Math.max(0.4, height - drumH);
    const segsU = 28;
    const segsV = 12;

    // Drum cincin dasar + tutup bawah
    for (let i = 0; i < segsU; i++) {
      const a0 = (i / segsU) * Math.PI * 2;
      const a1 = ((i + 1) / segsU) * Math.PI * 2;
      const p00 = [Math.cos(a0) * rx, -hh, Math.sin(a0) * rz];
      const p10 = [Math.cos(a1) * rx, -hh, Math.sin(a1) * rz];
      const p11 = [Math.cos(a1) * rx, -hh + drumH, Math.sin(a1) * rz];
      const p01 = [Math.cos(a0) * rx, -hh + drumH, Math.sin(a0) * rz];
      pushQuad(p00, p10, p11, p01);
      pushTri([0, -hh, 0], p10, p00);
    }

    // Lapisan hemisfer kubah
    for (let v = 0; v < segsV; v++) {
      const phi0 = (v / segsV) * (Math.PI / 2);
      const phi1 = ((v + 1) / segsV) * (Math.PI / 2);
      const r0 = Math.cos(phi0);
      const r1 = Math.cos(phi1);
      const y0 = -hh + drumH + Math.sin(phi0) * domeH;
      const y1 = -hh + drumH + Math.sin(phi1) * domeH;

      for (let i = 0; i < segsU; i++) {
        const a0 = (i / segsU) * Math.PI * 2;
        const a1 = ((i + 1) / segsU) * Math.PI * 2;
        const v00 = [Math.cos(a0) * rx * r0, y0, Math.sin(a0) * rz * r0];
        const v10 = [Math.cos(a1) * rx * r0, y0, Math.sin(a1) * rz * r0];
        const v11 = [Math.cos(a1) * rx * r1, y1, Math.sin(a1) * rz * r1];
        const v01 = [Math.cos(a0) * rx * r1, y1, Math.sin(a0) * rz * r1];
        if (v < segsV - 1) {
          pushQuad(v00, v10, v11, v01);
        } else {
          pushTri(v00, v10, [0, -hh + drumH + domeH, 0]);
        }
      }
    }
  } else if (style === 'l_gable' || style === 'l_hip') {
    const spec = getLShapeRoofSpec(width, height, depth, { roofStyle: style, ...options });
    const [p0, p1, p2, p3, p4, p5] = spec.cornersXZ;
    const ey = spec.ey;
    const P0 = [p0[0], ey, p0[1]];
    const P1 = [p1[0], ey, p1[1]];
    const P2 = [p2[0], ey, p2[1]];
    const P3 = [p3[0], ey, p3[1]];
    const P4 = [p4[0], ey, p4[1]];
    const P5 = [p5[0], ey, p5[1]];
    const { R0, R1, R2 } = spec;

    // 0. Alas bawah tepat berbentuk huruf L (sudut halaman kosong tidak tertutup, normal menghadap bawah!)
    pushQuad(P0, P1, P2, P3);
    pushQuad(P0, P3, P4, P5);
    // 1. Bidang miring belakang & kiri dengan UV sejajar kemiringan lereng
    pushSlopeQuad(P1, P0, R0, R1);
    pushSlopeQuad(P0, P5, R2, R0);
    // 2. Bidang miring dalam bertemu tepat pada garis talang jurai dalam (valley) P3 -> R0
    pushSlopeQuad(P3, P2, R1, R0);
    pushSlopeQuad(P4, P3, R0, R2);
    // 3. Ujung sopi-sopi (l_gable) atau perisai miring (l_hip)
    pushSlopeTri(P2, P1, R1);
    pushSlopeTri(P5, P4, R2);
  } else if (style === 'u_hip') {
    const spec = getUShapeRoofSpec(width, height, depth, options);
    const pts = spec.cornersXZ.map(([x, z]) => [x, spec.ey, z]);
    const [P0, P1, P2, P3, P4, P5, P6, P7] = pts;
    const { R0, R1, R2, R3 } = spec;

    // 0. Alas bawah tepat berbentuk huruf U (courtyard tengah terbuka, normal -Y!)
    pushQuad(P0, P1, P4, P5);
    pushQuad(P0, P5, P6, P7);
    pushQuad(P4, P1, P2, P3);
    // 1. Bidang miring luar & dalam dengan UV sejajar kemiringan lereng
    pushSlopeQuad(P1, P0, R0, R1); // Belakang
    pushSlopeQuad(P0, P7, R2, R0); // Kiri luar
    pushSlopeQuad(P2, P1, R1, R3); // Kanan luar
    pushSlopeQuad(P5, P4, R1, R0); // Dalam belakang
    pushSlopeQuad(P6, P5, R0, R2); // Dalam kiri
    pushSlopeQuad(P4, P3, R3, R1); // Dalam kanan
    pushSlopeTri(P3, P2, R3); // Perisai depan kanan
    pushSlopeTri(P7, P6, R2); // Perisai depan kiri
  } else if (style === 't_hip') {
    const spec = getTShapeRoofSpec(width, height, depth, options);
    const pts = spec.cornersXZ.map(([x, z]) => [x, spec.ey, z]);
    const [P0, P1, P2, P3, P4, P5, P6, P7] = pts;
    const { R0, R1, R2, R3 } = spec;

    // 0. Alas bawah tepat berbentuk huruf T (2 sudut depan terbuka, normal -Y!)
    pushQuad(P0, P1, P2, P7);
    pushQuad(P6, P3, P4, P5);
    // 1. Bidang miring luar & dalam dengan UV sejajar kemiringan lereng
    pushSlopeQuad(P1, P0, R1, R2); // Belakang penuh
    pushSlopeQuad(P3, P2, R2, R0); // Depan kanan palang
    pushSlopeQuad(P7, P6, R0, R1); // Depan kiri palang
    pushSlopeQuad(P4, P3, R0, R3); // Sisi kanan batang
    pushSlopeQuad(P6, P5, R3, R0); // Sisi kiri batang
    pushSlopeTri(P2, P1, R2); // Perisai kanan
    pushSlopeTri(P0, P7, R1); // Perisai kiri
    pushSlopeTri(P5, P4, R3); // Perisai depan batang
  } else if (style === 'gable') {
    const ridgePts = computeRoofRidgeLocalPoints(corners, 'gable', ridgeAxis, options);
    const h0 = options.ridgeHeightStart !== undefined && options.ridgeHeightStart !== null ? Math.max(0.02, options.ridgeHeightStart) : height;
    const h1 = options.ridgeHeightEnd !== undefined && options.ridgeHeightEnd !== null ? Math.max(0.02, options.ridgeHeightEnd) : height;
    const y0 = -hh + h0;
    const y1 = -hh + h1;
    const extStart = Math.max(0, Number(options.valleyExtendStart) || 0);
    const extEnd = Math.max(0, Number(options.valleyExtendEnd) || 0);

    if (ridgeAxis === 'x') {
      const RL = [ridgePts[0][0], y0, ridgePts[0][1]];
      const RR = [ridgePts[1][0], y1, ridgePts[1][1]];
      // Dua bidang miring utama (jika y0 != y1, bubungan otomatis miring logika!)
      pushQuad(FL, FR, RR, RL);
      pushQuad(BR, BL, RL, RR);
      // Segitiga sopi-sopi (jika ujung tidak masuk ke jurai dalam atap utama, tutup sopi-sopinya)
      if (extStart <= 0.02) pushTri(BL, FL, RL);
      if (extEnd <= 0.02) pushTri(FR, BR, RR);
    } else {
      const RF = [ridgePts[0][0], y0, ridgePts[0][1]];
      const RB = [ridgePts[1][0], y1, ridgePts[1][1]];
      pushQuad(BL, FL, RF, RB);
      pushQuad(FR, BR, RB, RF);
      if (extStart <= 0.02) pushTri(FL, FR, RF);
      if (extEnd <= 0.02) pushTri(BR, BL, RB);
    }
  } else if (style === 'shed') {
    const lowH = -hh + Math.min(0.25, Math.max(0.15, height * 0.2));
    if (ridgeAxis === 'x') {
      const TFL = [c0[0], hh, c0[1]];
      const TFR = [c1[0], hh, c1[1]];
      const TBR = [c2[0], lowH, c2[1]];
      const TBL = [c3[0], lowH, c3[1]];
      pushQuad(TFL, TFR, TBR, TBL);
      pushQuad(FL, FR, TFR, TFL);
      pushQuad(BR, BL, TBL, TBR);
      pushQuad(BL, FL, TFL, TBL);
      pushQuad(FR, BR, TBR, TFR);
    } else {
      const TFL = [c0[0], hh, c0[1]];
      const TBL = [c3[0], hh, c3[1]];
      const TFR = [c1[0], lowH, c1[1]];
      const TBR = [c2[0], lowH, c2[1]];
      pushQuad(TFL, TFR, TBR, TBL);
      pushQuad(BL, FL, TFL, TBL);
      pushQuad(FR, BR, TBR, TFR);
      pushQuad(FL, FR, TFR, TFL);
      pushQuad(BR, BL, TBL, TBR);
    }
  } else {
    // 'hip' (Atap Limas proporsional mendukung bentuk poligon 4 sudut & tinggi puncak independen!)
    const ridgePts = computeRoofRidgeLocalPoints(corners, 'hip', ridgeAxis, options);
    const h0 = options.ridgeHeightStart !== undefined && options.ridgeHeightStart !== null ? Math.max(0.05, options.ridgeHeightStart) : height;
    const h1 = options.ridgeHeightEnd !== undefined && options.ridgeHeightEnd !== null ? Math.max(0.05, options.ridgeHeightEnd) : height;
    const y0 = -hh + h0;
    const y1 = -hh + h1;
    if (ridgeAxis === 'x') {
      const RL = [ridgePts[0][0], y0, ridgePts[0][1]];
      const RR = [ridgePts[1][0], y1, ridgePts[1][1]];
      pushQuad(FL, FR, RR, RL);
      pushQuad(BR, BL, RL, RR);
      pushTri(BL, FL, RL);
      pushTri(FR, BR, RR);
    } else {
      const RF = [ridgePts[0][0], y0, ridgePts[0][1]];
      const RB = [ridgePts[1][0], y1, ridgePts[1][1]];
      pushQuad(BL, FL, RF, RB);
      pushQuad(FR, BR, RB, RF);
      pushTri(FL, FR, RF);
      pushTri(BR, BL, RB);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Menghitung tinggi atap dari sudut kemiringan (pitch dalam derajat) dan bentang terpendek.
 */
export function computeRoofHeightFromPitch(width, depth, pitchDeg, roofStyle = 'hip', ridgeAxis = 'x', options = {}) {
  if (roofStyle === 'flat') return 0.48;
  if (roofStyle === 'dome') return Math.max(1.2, Math.min(width, depth) * 0.42);
  const rad = (Math.max(5, Math.min(60, pitchDeg)) * Math.PI) / 180;
  let run;
  if (roofStyle === 'l_gable' || roofStyle === 'l_hip') {
    const wingW = width * Math.max(0.28, Math.min(0.75, Number(options.wingWidthRatio) || 0.5));
    const wingD = depth * Math.max(0.28, Math.min(0.75, Number(options.wingDepthRatio) || 0.5));
    run = Math.min(wingW, wingD) / 2;
  } else if (roofStyle === 'shed') {
    run = ridgeAxis === 'x' ? depth : width;
  } else {
    run = (ridgeAxis === 'x' ? depth : width) / 2;
  }
  if (roofStyle === 'mansard' || roofStyle === 'gambrel') {
    return Math.max(1.3, run * Math.tan(rad) * 1.15);
  }
  if (roofStyle === 'butterfly') {
    return Math.max(0.85, run * Math.tan(rad) * 0.82);
  }
  return Math.max(0.3, run * Math.tan(rad));
}

function toLocalUV(x, z, angle) {
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return {
    u: x * c + z * s,
    v: -x * s + z * c,
  };
}

function toWorldXZ(u, v, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: u * c + v * s,
    z: -u * s + v * c,
  };
}

function getElementXZBounds(el) {
  if (el.type === 'roof' && Array.isArray(el.corners) && el.corners.length === 4) {
    const wc = getRoofWorldCorners(el);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of wc) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { minX, maxX, minZ, maxZ };
  }
  const [w, , d] = el.dimensions;
  const [cx, , cz] = el.position;
  const rotY = el.rotation?.[1] || 0;
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (w * cos + d * sin) / 2;
  const halfZ = (w * sin + d * cos) / 2;
  return {
    minX: cx - halfX,
    maxX: cx + halfX,
    minZ: cz - halfZ,
    maxZ: cz + halfZ,
  };
}

function getElementUVBounds(el, angle) {
  const [ww, wh, wd] = el.dimensions;
  const [wx, wy, wz] = el.position;
  const wRot = el.rotation?.[1] || 0;
  const cW = Math.cos(wRot);
  const sW = Math.sin(wRot);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  const corners = [
    [-ww / 2, -wd / 2],
    [ww / 2, -wd / 2],
    [ww / 2, wd / 2],
    [-ww / 2, wd / 2],
  ];

  for (const [lx, lz] of corners) {
    const px = wx + lx * cW + lz * sW;
    const pz = wz - lx * sW + lz * cW;
    const { u, v } = toLocalUV(px, pz, angle);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  return {
    minU,
    maxU,
    minV,
    maxV,
    spanU: maxU - minU,
    spanV: maxV - minV,
    centerU: (minU + maxU) / 2,
    centerV: (minV + maxV) / 2,
    topY: wy + wh / 2,
  };
}

export function getDominantAngleFromWalls(walls) {
  if (!walls || walls.length === 0) return 0;
  let sumCos4 = 0;
  let sumSin4 = 0;
  for (const w of walls) {
    const angle = w.rotation?.[1] || 0;
    const weight = w.dimensions?.[0] || 1;
    sumCos4 += weight * Math.cos(4 * angle);
    sumSin4 += weight * Math.sin(4 * angle);
  }
  return Math.atan2(sumSin4, sumCos4) / 4;
}

/**
 * Menghitung sudut bangunan dominan (Building-Angle Alignment) dan Oriented Bounding Box (OBB)
 * dari kumpulan dinding agar atap menempel presisi mengikuti sudut & denah dinding.
 */
export function computeAlignedRoofFromWalls(allElements, options = {}) {
  const walls = allElements.filter((e) => e.type === 'wall');
  if (walls.length === 0) return null;

  const overhang = options.overhang ?? 0.6;
  const pitchDeg = options.pitchDeg ?? 28;
  const roofStyle = options.roofStyle || 'hip';
  const dominantAngle = getDominantAngleFromWalls(walls);

  const cos = Math.cos(-dominantAngle);
  const sin = Math.sin(-dominantAngle);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  let maxWallTopY = -Infinity;

  for (const wall of walls) {
    const [ww, wh, wd] = wall.dimensions;
    const [wx, wy, wz] = wall.position;
    const wRot = wall.rotation?.[1] || 0;
    const cW = Math.cos(wRot);
    const sW = Math.sin(wRot);

    const topY = wy + wh / 2;
    if (topY > maxWallTopY) maxWallTopY = topY;

    const localCorners = [
      [-ww / 2, -wd / 2],
      [ww / 2, -wd / 2],
      [ww / 2, wd / 2],
      [-ww / 2, wd / 2],
    ];

    for (const [lx, lz] of localCorners) {
      const worldX = wx + lx * cW + lz * sW;
      const worldZ = wz - lx * sW + lz * cW;
      const u = worldX * cos + worldZ * sin;
      const v = -worldX * sin + worldZ * cos;

      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  const footprintW = Math.max(1.0, maxU - minU);
  const footprintD = Math.max(1.0, maxV - minV);
  const centerU = (minU + maxU) / 2;
  const centerV = (minV + maxV) / 2;

  const cosFwd = Math.cos(dominantAngle);
  const sinFwd = Math.sin(dominantAngle);
  const worldCenterX = centerU * cosFwd + centerV * sinFwd;
  const worldCenterZ = -centerU * sinFwd + centerV * cosFwd;

  const finalW = Number((footprintW + overhang * 2).toFixed(2));
  const finalD = Number((footprintD + overhang * 2).toFixed(2));
  const ridgeAxis = options.ridgeAxis || (finalW >= finalD ? 'x' : 'z');
  const finalH = Number(computeRoofHeightFromPitch(finalW, finalD, pitchDeg, roofStyle, ridgeAxis).toFixed(2));

  return {
    position: [
      Number(worldCenterX.toFixed(3)),
      Number((maxWallTopY + finalH / 2 + 0.005).toFixed(3)),
      Number(worldCenterZ.toFixed(3)),
    ],
    dimensions: [finalW, finalH, finalD],
    rotation: [0, Number(dominantAngle.toFixed(5)), 0],
    corners: null,
    roofStyle,
    pitchDeg,
    overhang,
    ridgeAxis,
    alignedAngleDeg: Number(((dominantAngle * 180) / Math.PI).toFixed(1)),
  };
}

/**
 * Menghitung elevasi dasar minimum atap agar ATAP SELALU TAMPIL DI ATAS TEMBOK.
 */
export function getMinimumRoofBaseElevation(roofLike, allElements, fallbackLevelId = 'L1', levels = []) {
  const walls = allElements.filter((e) => e.type === 'wall');
  const levelObj = levels.find((l) => l.id === (roofLike.levelId || fallbackLevelId)) || levels[0] || { elevation: 0 };

  let overlappingWallTop = -Infinity;
  const rBox = getElementXZBounds(roofLike);
  const margin = 0.35;

  for (const wall of walls) {
    const wBox = getElementXZBounds(wall);
    const overlapX = rBox.maxX + margin >= wBox.minX && rBox.minX - margin <= wBox.maxX;
    const overlapZ = rBox.maxZ + margin >= wBox.minZ && rBox.minZ - margin <= wBox.maxZ;
    if (overlapX && overlapZ) {
      const topY = wall.position[1] + wall.dimensions[1] / 2;
      if (topY > overlappingWallTop) overlappingWallTop = topY;
    }
  }

  if (overlappingWallTop > -Infinity) return overlappingWallTop;

  let referenceTop = -Infinity;
  for (const wall of walls) {
    const wLvl = levels.find((l) => l.id === wall.levelId);
    if (!wLvl || wLvl.elevation <= levelObj.elevation + 0.01) {
      const topY = wall.position[1] + wall.dimensions[1] / 2;
      if (topY > referenceTop) referenceTop = topY;
    }
  }

  if (referenceTop > -Infinity) return referenceTop;
  return levelObj.elevation + 3.5;
}

/**
 * Memastikan seluruh elemen atap SELALU berada di atas ujung atas tembok di bawahnya.
 */
export function enforceRoofsAboveWalls(elements, levels = []) {
  const hasRoof = elements.some((e) => e.type === 'roof');
  if (!hasRoof) return elements;

  let changed = false;
  const next = elements.map((el) => {
    if (el.type !== 'roof') return el;
    const h = el.dimensions[1] || 1.6;
    const minBaseY = getMinimumRoofBaseElevation(el, elements, el.levelId, levels);
    const targetCenterY = Number((minBaseY + h / 2 + 0.005).toFixed(3));
    const currentBottomY = el.position[1] - h / 2;

    if (currentBottomY < minBaseY - 0.002) {
      changed = true;
      return {
        ...el,
        position: [el.position[0], targetCenterY, el.position[2]],
      };
    }
    return el;
  });

  return changed ? next : elements;
}

/**
 * Menormalisasi atap dari 4 titik sudut dunia [{x, z}, ...] ke pusat, dimensi bbox, sudut lokal,
 * tinggi proporsional, dan memastikan dasar atap tetap di atas tembok.
 */
export function normalizeRoofFromWorldCorners(roof, worldCorners, allElements, levels = [], options = {}) {
  const cx = worldCorners.reduce((s, p) => s + p.x, 0) / 4;
  const cz = worldCorners.reduce((s, p) => s + p.z, 0) / 4;

  const tempRoof = {
    ...roof,
    position: [Number(cx.toFixed(3)), roof.position[1], Number(cz.toFixed(3))],
  };

  const localCorners = worldCorners.map((p) => {
    const [lx, lz] = worldToRoofLocalXZ(p.x, p.z, tempRoof);
    return [Number(lx.toFixed(3)), Number(lz.toFixed(3))];
  });

  const xs = localCorners.map((c) => c[0]);
  const zs = localCorners.map((c) => c[1]);
  const newW = Math.max(0.8, Number((Math.max(...xs) - Math.min(...xs)).toFixed(3)));
  const newD = Math.max(0.8, Number((Math.max(...zs) - Math.min(...zs)).toFixed(3)));
  const ridgeAxis = roof.ridgeAxis || (newW >= newD ? 'x' : 'z');
  const pitchDeg = roof.pitchDeg ?? 28;
  const roofStyle = roof.roofStyle || 'hip';
  const newH = options.preserveHeight
    ? roof.dimensions[1]
    : Number(computeRoofHeightFromPitch(newW, newD, pitchDeg, roofStyle, ridgeAxis).toFixed(2));

  const candidate = {
    ...tempRoof,
    dimensions: [newW, newH, newD],
    corners: localCorners,
  };

  const minWallTop = getMinimumRoofBaseElevation(candidate, allElements, roof.levelId, levels);
  const targetBaseY = options.forceBaseY !== undefined ? Math.max(options.forceBaseY, minWallTop) : minWallTop;
  candidate.position = [
    Number(cx.toFixed(3)),
    Number((targetBaseY + newH / 2 + 0.005).toFixed(3)),
    Number(cz.toFixed(3)),
  ];

  return {
    position: candidate.position,
    dimensions: candidate.dimensions,
    corners: candidate.corners,
  };
}

/**
 * Mencari titik snap magnetik terbaik untuk penggeseran titik sudut / sisi atap di kanvas:
 * Prioritas 1: Ujung (endpoint) dinding atau sudut dinding
 * Prioritas 2: Sudut atap lain (memudahkan menyambung sudut atap)
 * Prioritas 3: Garis badan dinding (mengikuti sisi tembok)
 * Prioritas 4: Grid presisi (0.25m, atau 0.1m saat tahan Shift)
 */
export function findRoofVertexSnapPoint(rawPoint, roofId, allElements, snapStep = 0.25) {
  const rx = rawPoint.x;
  const rz = rawPoint.z;

  const CORNER_RADIUS = 0.55;
  const EDGE_RADIUS = 0.42;

  let best = null;
  let bestDist = CORNER_RADIUS;

  // 1. Cek ujung & sudut luar dinding
  const walls = allElements.filter((e) => e.type === 'wall');
  for (const w of walls) {
    const [ww, , wd] = w.dimensions;
    const [wx, , wz] = w.position;
    const rot = w.rotation?.[1] || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const ux = cos;
    const uz = -sin;

    // Titik ujung centerline + 4 sudut luar dinding
    const pts = [
      { x: wx - ux * (ww / 2), z: wz - uz * (ww / 2) },
      { x: wx + ux * (ww / 2), z: wz + uz * (ww / 2) },
      { x: wx + (-ww / 2) * cos + (-wd / 2) * sin, z: wz - (-ww / 2) * sin + (-wd / 2) * cos },
      { x: wx + (ww / 2) * cos + (-wd / 2) * sin, z: wz - (ww / 2) * sin + (-wd / 2) * cos },
      { x: wx + (ww / 2) * cos + (wd / 2) * sin, z: wz - (ww / 2) * sin + (wd / 2) * cos },
      { x: wx + (-ww / 2) * cos + (wd / 2) * sin, z: wz - (-ww / 2) * sin + (wd / 2) * cos },
    ];

    for (const p of pts) {
      const d = Math.hypot(rx - p.x, rz - p.z);
      if (d < bestDist) {
        bestDist = d;
        best = { x: Number(p.x.toFixed(3)), z: Number(p.z.toFixed(3)), snapped: true, label: w.name };
      }
    }
  }

  // 2. Cek sudut atap lain
  const otherRoofs = allElements.filter((e) => e.type === 'roof' && e.id !== roofId);
  for (const r of otherRoofs) {
    for (const p of getRoofWorldCorners(r)) {
      const d = Math.hypot(rx - p.x, rz - p.z);
      if (d < bestDist) {
        bestDist = d;
        best = { x: Number(p.x.toFixed(3)), z: Number(p.z.toFixed(3)), snapped: true, label: r.name };
      }
    }
  }

  if (best) return best;

  // 3. Cek garis badan dinding (supaya titik sudut/sisi bisa meluncur rapi di sepanjang tembok)
  let edgeBest = null;
  let edgeDist = EDGE_RADIUS;
  for (const w of walls) {
    const [ww] = w.dimensions;
    const [wx, , wz] = w.position;
    const rot = w.rotation?.[1] || 0;
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    const halfL = ww / 2;
    const projT = Math.max(-halfL, Math.min(halfL, (rx - wx) * ux + (rz - wz) * uz));
    const px = wx + ux * projT;
    const pz = wz + uz * projT;
    const d = Math.hypot(rx - px, rz - pz);
    if (d < edgeDist) {
      edgeDist = d;
      edgeBest = { x: Number(px.toFixed(3)), z: Number(pz.toFixed(3)), snapped: true, label: `Tembok ${w.name}` };
    }
  }

  if (edgeBest) return edgeBest;

  // 4. Grid snap
  return {
    x: Number((Math.round(rx / snapStep) * snapStep).toFixed(3)),
    z: Number((Math.round(rz / snapStep) * snapStep).toFixed(3)),
    snapped: false,
    label: null,
  };
}

/**
 * Menyelaraskan 4 titik sudut atap langsung menempel pada sudut/garis tembok terdekat
 * agar atap mengikuti bentuk dinding trapesium/miring secara otomatis (1-klik).
 */
export function snapRoofCornersToWalls(roof, allElements, levels = []) {
  const walls = allElements.filter((e) => e.type === 'wall');
  if (walls.length === 0) return null;

  const worldCorners = getRoofWorldCorners(roof);
  const overhang = roof.overhang ?? 0;

  // Kumpulkan semua sudut luar dinding
  const wallOuterPts = [];
  for (const w of walls) {
    const [ww, , wd] = w.dimensions;
    const [wx, , wz] = w.position;
    const rot = w.rotation?.[1] || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    for (const [lx, lz] of [
      [-ww / 2, -wd / 2],
      [ww / 2, -wd / 2],
      [ww / 2, wd / 2],
      [-ww / 2, wd / 2],
    ]) {
      wallOuterPts.push({
        x: wx + lx * cos + lz * sin,
        z: wz - lx * sin + lz * cos,
      });
    }
  }

  const center = {
    x: worldCorners.reduce((s, p) => s + p.x, 0) / 4,
    z: worldCorners.reduce((s, p) => s + p.z, 0) / 4,
  };

  let snappedCount = 0;
  const nextCorners = worldCorners.map((c) => {
    let bestPt = null;
    let bestD = 2.4;
    for (const wp of wallOuterPts) {
      const d = Math.hypot(c.x - wp.x, c.z - wp.z);
      if (d < bestD) {
        bestD = d;
        bestPt = wp;
      }
    }
    if (!bestPt) return c;
    snappedCount++;
    // Opsional tambahkan tritisan ke arah luar dari pusat ruangan
    if (overhang > 0.01) {
      const vx = bestPt.x - center.x;
      const vz = bestPt.z - center.z;
      const vLen = Math.hypot(vx, vz) || 1;
      return {
        x: bestPt.x + (vx / vLen) * overhang,
        z: bestPt.z + (vz / vLen) * overhang,
      };
    }
    return bestPt;
  });

  if (snappedCount === 0) return null;

  return {
    snappedCount,
    ...normalizeRoofFromWorldCorners(roof, nextCorners, allElements, levels),
  };
}

/**
 * Mengecilkan atau membesarkan ukuran atap (mempertahankan bentuk sudut kustomnya).
 */
export function scaleRoofCorners(roof, scaleFactor, allElements, levels = []) {
  const wc = getRoofWorldCorners(roof);
  const cx = wc.reduce((s, p) => s + p.x, 0) / 4;
  const cz = wc.reduce((s, p) => s + p.z, 0) / 4;

  const scaled = wc.map((p) => ({
    x: cx + (p.x - cx) * scaleFactor,
    z: cz + (p.z - cz) * scaleFactor,
  }));

  // Pastikan dimensi tidak terlalu kecil (< 1.0m)
  const xs = scaled.map((p) => p.x);
  const zs = scaled.map((p) => p.z);
  if (Math.max(...xs) - Math.min(...xs) < 1.0 || Math.max(...zs) - Math.min(...zs) < 1.0) {
    return null;
  }

  return normalizeRoofFromWorldCorners(roof, scaled, allElements, levels);
}

/**
 * Mesin Sambung Atap (Roof Join):
 * Menyambungkan sisi & titik sudut terdekat Atap A agar bertemu rapat (seamless flush seam)
 * dengan sisi terdekat Atap B, menyamakan ketinggian eave/dasar atap di atas tembok.
 */

/**
 * Menghitung sambungan Cross-Gable (seperti Gables.jpg) antara atap ruangan baru (roofA)
 * dan atap bangunan utama (roofB):
 * - Menyambungkan sisi terdekat roofA rapat ke sisi roofB
 * - Mengubah roofA menjadi Pelana ('gable') dengan bubungan tegak lurus masuk ke lereng roofB
 * - Memperpanjang titik puncak dalam (valleyExtendStart atau valleyExtendEnd) tepat menyentuh bidang miring roofB
 * - Menyelaraskan tinggi puncak dalam (`R_in`) mengikuti tinggi atap utama, sementara ujung luar (`R_out`) bebas diturunkan membentuk kemiringan logika!
 */
export function computeCrossGableConnection(roofA, roofB, allElements, levels = []) {
  const cA = getRoofWorldCorners(roofA);
  const cB = getRoofWorldCorners(roofB);

  const getEdges = (pts) =>
    [0, 1, 2, 3].map((i) => {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % 4];
      return {
        i,
        j: (i + 1) % 4,
        p1,
        p2,
        mid: { x: (p1.x + p2.x) / 2, z: (p1.z + p2.z) / 2 },
      };
    });

  const edgesA = getEdges(cA);
  const edgesB = getEdges(cB);

  let bestPair = null;
  let minMidDist = Infinity;
  for (const eA of edgesA) {
    for (const eB of edgesB) {
      const d = Math.hypot(eA.mid.x - eB.mid.x, eA.mid.z - eB.mid.z);
      if (d < minMidDist) {
        minMidDist = d;
        bestPair = { eA, eB };
      }
    }
  }

  if (!bestPair || minMidDist > 25) {
    return { ok: false, reason: 'Jarak kedua atap terlalu jauh untuk disambungkan (>25m).' };
  }

  const { eA, eB } = bestPair;
  const bdx = eB.p2.x - eB.p1.x;
  const bdz = eB.p2.z - eB.p1.z;
  const bLen = Math.hypot(bdx, bdz);
  if (bLen < 0.1) return { ok: false, reason: 'Sisi atap target tidak valid.' };
  const bux = bdx / bLen;
  const buz = bdz / bLen;

  const projectOntoB = (pt) => {
    const d1 = Math.hypot(pt.x - eB.p1.x, pt.z - eB.p1.z);
    const d2 = Math.hypot(pt.x - eB.p2.x, pt.z - eB.p2.z);
    if (d1 < 0.75 && d1 <= d2) return { x: eB.p1.x, z: eB.p1.z };
    if (d2 < 0.75 && d2 < d1) return { x: eB.p2.x, z: eB.p2.z };
    const t = (pt.x - eB.p1.x) * bux + (pt.z - eB.p1.z) * buz;
    return {
      x: eB.p1.x + bux * t,
      z: eB.p1.z + buz * t,
    };
  };

  const nextCornersA = cA.map((p) => ({ ...p }));
  nextCornersA[eA.i] = projectOntoB(cA[eA.i]);
  nextCornersA[eA.j] = projectOntoB(cA[eA.j]);

  if (Math.hypot(nextCornersA[eA.i].x - nextCornersA[eA.j].x, nextCornersA[eA.i].z - nextCornersA[eA.j].z) < 0.4) {
    nextCornersA[eA.i] = { x: eB.p1.x, z: eB.p1.z };
    nextCornersA[eA.j] = { x: eB.p2.x, z: eB.p2.z };
  }

  // Tentukan arah bubungan Cross-Gable agar tegak lurus sisi sambungan eA:
  // Edge 0 (FL-FR, sisi +Z) atau Edge 2 (BR-BL, sisi -Z) -> bubungan berjalan di sumbu Z ('z')
  // Edge 1 (FR-BR, sisi +X) atau Edge 3 (BL-FL, sisi -X) -> bubungan berjalan di sumbu X ('x')
  const isZAxis = eA.i === 0 || eA.i === 2;
  const ridgeAxis = isZAxis ? 'z' : 'x';

  // Tentukan ujung bubungan mana yang menempel ke atap utama roofB ('start' atau 'end'):
  // Untuk ridgeAxis='x': start = Left (edge 3, BL-FL), end = Right (edge 1, FR-BR)
  // Untuk ridgeAxis='z': start = Front (edge 0, FL-FR), end = Back (edge 2, BR-BL)
  const connectedEnd =
    ridgeAxis === 'x'
      ? eA.i === 3
        ? 'start'
        : 'end'
      : eA.i === 0
      ? 'start'
      : 'end';

  // Hitung tinggi puncak dalam (R_in) & panjang penetrasi jurai dalam (valleyExtend) agar tepat menempel pada kemiringan roofB
  const mainH = roofB.dimensions[1] || 1.9;
  const mainHalfSpan = Math.min(roofB.dimensions[0], roofB.dimensions[2]) / 2;
  const roofBBaseY = roofB.position[1] - mainH / 2;

  // Normalisasi footprint roofA dengan ketinggian dasar sama dengan roofB (tetap di atas tembok)
  const normalized = normalizeRoofFromWorldCorners(
    { ...roofA, roofStyle: 'gable', ridgeAxis },
    nextCornersA,
    allElements,
    levels,
    { forceBaseY: roofBBaseY }
  );

  // Tinggi puncak dalam menyamai puncak atap utama (atau proporsional tidak lebih tinggi dari atap utama)
  const wingH = Number(Math.min(mainH, Math.max(1.1, normalized.dimensions[1])).toFixed(2));
  const innerRidgeH = Number(Math.min(mainH, Math.max(wingH, mainH * 0.96)).toFixed(2));
  const outerRidgeH = wingH;

  // Rumus penetrasi jurai dalam: seberapa jauh R_in masuk ke lereng atap utama agar menyentuh lerengnya tanpa celah!
  const valleyRatio = Math.min(1.0, innerRidgeH / Math.max(0.25, mainH));
  const valleyExtend = Number(Math.max(0.4, mainHalfSpan * valleyRatio).toFixed(2));

  const maxH = Math.max(innerRidgeH, outerRidgeH, normalized.dimensions[1]);
  const finalBaseY = Math.max(roofBBaseY, getMinimumRoofBaseElevation(
    { ...roofA, position: normalized.position, dimensions: [normalized.dimensions[0], maxH, normalized.dimensions[2]], corners: normalized.corners },
    allElements,
    roofA.levelId,
    levels
  ));

  return {
    ok: true,
    joinType: 'Cross-Gable Menyambung',
    patch: {
      position: [
        normalized.position[0],
        Number((finalBaseY + maxH / 2 + 0.005).toFixed(3)),
        normalized.position[2],
      ],
      dimensions: [normalized.dimensions[0], Number(maxH.toFixed(2)), normalized.dimensions[2]],
      corners: normalized.corners,
      roofStyle: 'gable',
      ridgeAxis,
      connectedToRoofId: roofB.id,
      connectedEnd,
      ridgeHeightStart: connectedEnd === 'start' ? innerRidgeH : outerRidgeH,
      ridgeHeightEnd: connectedEnd === 'end' ? innerRidgeH : outerRidgeH,
      valleyExtendStart: connectedEnd === 'start' ? valleyExtend : 0,
      valleyExtendEnd: connectedEnd === 'end' ? valleyExtend : 0,
    },
  };
}

/**
 * Mendeteksi apakah atap ruangan baru yang sedang ditaruh bersebelahan (< 1.8m) dengan atap utama yang sudah ada.
 * Jika ya, otomatis menyatukannya dengan gaya Cross-Gable (Gables.jpg)!
 */
export function findAdjacentMainRoof(candidateRoof, allElements) {
  const existingRoofs = allElements.filter((e) => e.type === 'roof' && e.id !== candidateRoof.id);
  if (existingRoofs.length === 0) return null;

  const boxA = getElementXZBounds(candidateRoof);
  let best = null;
  let bestGap = 1.85; // maksimal jarak 1.85m antar tepi atap agar dianggap menyambung

  for (const r of existingRoofs) {
    const boxB = getElementXZBounds(r);
    const gapX = Math.max(0, Math.max(boxA.minX - boxB.maxX, boxB.minX - boxA.maxX));
    const gapZ = Math.max(0, Math.max(boxA.minZ - boxB.maxZ, boxB.minZ - boxA.maxZ));
    const edgeGap = Math.hypot(gapX, gapZ);

    // Pastikan bukan atap yang persis menumpuk identik di titik pusat yang sama
    const centerDist = Math.hypot(
      candidateRoof.position[0] - r.position[0],
      candidateRoof.position[2] - r.position[2]
    );
    if (centerDist < 0.8) continue;

    if (edgeGap < bestGap) {
      bestGap = edgeGap;
      best = r;
    }
  }
  return best;
}

export function computeRoofJoin(roofA, roofB, allElements, levels = []) {
  return computeCrossGableConnection(roofA, roofB, allElements, levels);
}

export function computeRoomRoofAtPoint(clickPoint, allElements, activeLevel, levels = [], options = {}) {
  const overhang = options.overhang ?? 0.5;
  const pitchDeg = options.pitchDeg ?? 28;
  const roofStyle = options.roofStyle || 'hip';
  const levelObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };

  let candidateWalls = allElements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
  if (candidateWalls.length === 0) {
    const lowerLevels = levels
      .filter((l) => l.elevation <= levelObj.elevation)
      .sort((a, b) => b.elevation - a.elevation);
    for (const lvl of lowerLevels) {
      const wList = allElements.filter((e) => e.type === 'wall' && e.levelId === lvl.id);
      if (wList.length > 0) {
        candidateWalls = wList;
        break;
      }
    }
  }
  if (candidateWalls.length === 0) {
    candidateWalls = allElements.filter((e) => e.type === 'wall');
  }

  const angle = getDominantAngleFromWalls(candidateWalls);
  const { u: u0, v: v0 } = toLocalUV(clickPoint.x, clickPoint.z, angle);

  let leftHit = null;
  let rightHit = null;
  let topHit = null;
  let bottomHit = null;

  for (const w of candidateWalls) {
    const b = getElementUVBounds(w, angle);
    if (b.spanU >= b.spanV) {
      if (u0 >= b.minU - 0.45 && u0 <= b.maxU + 0.45) {
        if (b.centerV < v0) {
          const dist = v0 - b.centerV;
          if (!topHit || dist < topHit.dist) topHit = { dist, bound: b.minV, topY: b.topY, bounds: b };
        } else if (b.centerV > v0) {
          const dist = b.centerV - v0;
          if (!bottomHit || dist < bottomHit.dist) bottomHit = { dist, bound: b.maxV, topY: b.topY, bounds: b };
        }
      }
    } else {
      if (v0 >= b.minV - 0.45 && v0 <= b.maxV + 0.45) {
        if (b.centerU < u0) {
          const dist = u0 - b.centerU;
          if (!leftHit || dist < leftHit.dist) leftHit = { dist, bound: b.minU, topY: b.topY, bounds: b };
        } else if (b.centerU > u0) {
          const dist = b.centerU - u0;
          if (!rightHit || dist < rightHit.dist) rightHit = { dist, bound: b.maxU, topY: b.topY, bounds: b };
        }
      }
    }
  }

  let detected = null;
  const hitCount = [leftHit, rightHit, topHit, bottomHit].filter(Boolean).length;

  if (hitCount === 4) {
    const minU = leftHit.bound;
    const maxU = rightHit.bound;
    const minV = topHit.bound;
    const maxV = bottomHit.bound;
    if (maxU - minU >= 0.8 && maxV - minV >= 0.8) {
      detected = {
        minU,
        maxU,
        minV,
        maxV,
        angle,
        wallTopY: Math.max(leftHit.topY, rightHit.topY, topHit.topY, bottomHit.topY),
        sourceLabel: 'Ruangan Tertutup (4 Dinding)',
      };
    }
  } else if (hitCount === 3) {
    let minU = leftHit?.bound ?? null;
    let maxU = rightHit?.bound ?? null;
    let minV = topHit?.bound ?? null;
    let maxV = bottomHit?.bound ?? null;

    if (minU === null && topHit && bottomHit) minU = Math.min(topHit.bounds.minU, bottomHit.bounds.minU);
    if (maxU === null && topHit && bottomHit) maxU = Math.max(topHit.bounds.maxU, bottomHit.bounds.maxU);
    if (minV === null && leftHit && rightHit) minV = Math.min(leftHit.bounds.minV, rightHit.bounds.minV);
    if (maxV === null && leftHit && rightHit) maxV = Math.max(leftHit.bounds.maxV, rightHit.bounds.maxV);

    if (minU !== null && maxU !== null && minV !== null && maxV !== null && maxU - minU >= 0.8 && maxV - minV >= 0.8) {
      const tops = [leftHit, rightHit, topHit, bottomHit].filter(Boolean).map((h) => h.topY);
      detected = {
        minU,
        maxU,
        minV,
        maxV,
        angle,
        wallTopY: Math.max(...tops),
        sourceLabel: 'Ruangan 3 Dinding',
      };
    }
  }

  if (!detected) {
    const rooms = allElements.filter((e) => e.type === 'room');
    for (const room of rooms) {
      const rAng = room.rotation?.[1] || 0;
      const b = getElementUVBounds(room, rAng);
      const pLocal = toLocalUV(clickPoint.x, clickPoint.z, rAng);
      if (pLocal.u >= b.minU - 0.25 && pLocal.u <= b.maxU + 0.25 && pLocal.v >= b.minV - 0.25 && pLocal.v <= b.maxV + 0.25) {
        detected = {
          minU: b.minU - 0.15,
          maxU: b.maxU + 0.15,
          minV: b.minV - 0.15,
          maxV: b.maxV + 0.15,
          angle: rAng,
          wallTopY: null,
          sourceLabel: `Zona ${room.name}`,
        };
        break;
      }
    }
  }

  if (!detected) {
    const floors = allElements.filter((e) => e.type === 'floor');
    for (const fl of floors) {
      const fAng = fl.rotation?.[1] || 0;
      const b = getElementUVBounds(fl, fAng);
      const pLocal = toLocalUV(clickPoint.x, clickPoint.z, fAng);
      if (pLocal.u >= b.minU && pLocal.u <= b.maxU && pLocal.v >= b.minV && pLocal.v <= b.maxV) {
        detected = {
          minU: b.minU,
          maxU: b.maxU,
          minV: b.minV,
          maxV: b.maxV,
          angle: fAng,
          wallTopY: null,
          sourceLabel: `Pelat ${fl.name}`,
        };
        break;
      }
    }
  }

  let finalW = 6.0;
  let finalD = 5.0;
  let worldCx = Math.round(clickPoint.x * 2) / 2;
  let worldCz = Math.round(clickPoint.z * 2) / 2;
  let finalRotY = angle;
  let sourceLabel = 'Area Bebas (Di Atas Tembok)';
  let explicitWallTop = null;

  if (detected) {
    finalW = Number((detected.maxU - detected.minU + overhang * 2).toFixed(2));
    finalD = Number((detected.maxV - detected.minV + overhang * 2).toFixed(2));
    const centerUV = {
      u: (detected.minU + detected.maxU) / 2,
      v: (detected.minV + detected.maxV) / 2,
    };
    const worldCenter = toWorldXZ(centerUV.u, centerUV.v, detected.angle);
    worldCx = Number(worldCenter.x.toFixed(3));
    worldCz = Number(worldCenter.z.toFixed(3));
    finalRotY = Number(detected.angle.toFixed(5));
    sourceLabel = detected.sourceLabel;
    explicitWallTop = detected.wallTopY;
  }

  const ridgeAxis = options.ridgeAxis || (finalW >= finalD ? 'x' : 'z');
  const finalH = Number(computeRoofHeightFromPitch(finalW, finalD, pitchDeg, roofStyle, ridgeAxis).toFixed(2));

  const pseudoRoof = {
    levelId: activeLevel,
    position: [worldCx, levelObj.elevation + 3.5 + finalH / 2, worldCz],
    dimensions: [finalW, finalH, finalD],
    rotation: [0, finalRotY, 0],
  };
  const minWallTop = getMinimumRoofBaseElevation(pseudoRoof, allElements, activeLevel, levels);
  const wallTopY = explicitWallTop !== null ? Math.max(explicitWallTop, minWallTop) : minWallTop;
  const centerY = Number((wallTopY + finalH / 2 + 0.005).toFixed(3));

  return {
    position: [worldCx, centerY, worldCz],
    dimensions: [finalW, finalH, finalD],
    rotation: [0, finalRotY, 0],
    corners: null,
    roofStyle,
    pitchDeg,
    overhang,
    ridgeAxis,
    wallTopY: Number(wallTopY.toFixed(3)),
    detectedRoom: Boolean(detected),
    sourceLabel,
  };
}
