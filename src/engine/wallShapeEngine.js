/**
 * Mesin Bentuk Ruang Dinding Parametrik 3D-PR4Y (v25.0):
 * Menggambar Rectangle Dinding langsung menjadi 1 bagian utuh (`joinedGroupId`) yang dapat langsung dibentuk menjadi:
 * Persegi (Rectangle), Lingkaran (Circle 360°), Bentuk L, Bentuk U, Bentuk T, Pentagon (Segi-5),
 * Hexagon (Segi-6), Octagon (Segi-8), Trapesium, dan Kapsul (Lurus + 2 Ujung Melengkung 180°).
 */

import { solveMultiWallCornerJoins } from './wallGeometry';

export const WALL_ENCLOSURE_SHAPES = [
  { id: 'rectangle', name: 'Persegi / Kotak', shortName: 'Kotak', sidesLabel: '4 Sisi', hasArms: false },
  { id: 'circle', name: 'Lingkaran Penuh (360°)', shortName: 'Lingkaran', sidesLabel: '360°', hasArms: false },
  { id: 'l_shape', name: 'Bentuk L (L-Shape)', shortName: 'Bentuk L', sidesLabel: '6 Sisi', hasArms: true },
  { id: 'u_shape', name: 'Bentuk U (Courtyard)', shortName: 'Bentuk U', sidesLabel: '8 Sisi', hasArms: true },
  { id: 't_shape', name: 'Bentuk T (T-Shape)', shortName: 'Bentuk T', sidesLabel: '8 Sisi', hasArms: true },
  { id: 'pentagon', name: 'Pentagon (Segi-5)', shortName: 'Pentagon', sidesLabel: '5 Sisi', hasArms: false },
  { id: 'hexagon', name: 'Hexagon (Segi-6)', shortName: 'Hexagon', sidesLabel: '6 Sisi', hasArms: false },
  { id: 'octagon', name: 'Octagon (Segi-8)', shortName: 'Octagon', sidesLabel: '8 Sisi', hasArms: false },
  { id: 'trapezoid', name: 'Trapesium', shortName: 'Trapesium', sidesLabel: '4 Sisi', hasArms: true },
  { id: 'capsule', name: 'Kapsul (Ujung Lengkung)', shortName: 'Kapsul', sidesLabel: '2+2 Busur', hasArms: false },
];

export function getWallShapeMetaInfo(shapeType = 'rectangle') {
  return WALL_ENCLOSURE_SHAPES.find((s) => s.id === shapeType) || WALL_ENCLOSURE_SHAPES[0];
}

function rotatePt2D(x, z, rotY) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [x * cos + z * sin, -x * sin + z * cos];
}

/**
 * Menghasilkan daftar titik sudut lokal `[x, z]` (berurutan keliling tertutup) untuk setiap bentuk geometri.
 */
export function computeLocalShapePolygonPoints(shapeType = 'rectangle', length = 6, width = 5, options = {}) {
  const L = Math.max(1.6, Number(length) || 6);
  const W = Math.max(1.6, Number(width) || 5);
  const hl = L / 2;
  const hw = W / 2;
  const armX = Math.max(0.25, Math.min(0.75, Number(options.armRatioX) || 0.45));
  const armZ = Math.max(0.25, Math.min(0.75, Number(options.armRatioZ) || 0.48));

  if (shapeType === 'rectangle') {
    return [
      [-hl, -hw],
      [hl, -hw],
      [hl, hw],
      [-hl, hw],
    ];
  }

  if (shapeType === 'l_shape') {
    // Bentuk L: bagian penuh di kiri & bawah, terpotong di kanan-atas
    const cutX = -hl + L * armX;
    const cutZ = hw - W * armZ;
    return [
      [-hl, -hw],
      [cutX, -hw],
      [cutX, cutZ],
      [hl, cutZ],
      [hl, hw],
      [-hl, hw],
    ];
  }

  if (shapeType === 'u_shape') {
    // Bentuk U: dua sayap kiri & kanan menghadap depan (+Z), halaman di tengah depan
    const wingW = Math.max(0.8, L * Math.min(0.36, armX * 0.72));
    const backD = Math.max(0.8, W * Math.min(0.6, armZ));
    const innerL = -hl + wingW;
    const innerR = hl - wingW;
    const innerZ = -hw + backD;
    return [
      [-hl, -hw],
      [hl, -hw],
      [hl, hw],
      [innerR, hw],
      [innerR, innerZ],
      [innerL, innerZ],
      [innerL, hw],
      [-hl, hw],
    ];
  }

  if (shapeType === 't_shape') {
    // Bentuk T: kepala lebar di atas (-Z), batang tengah menjulur ke depan (+Z)
    const stemHalfW = Math.max(0.7, (L * Math.min(0.65, armX)) / 2);
    const topBarZ = -hw + W * Math.min(0.6, armZ);
    return [
      [-hl, -hw],
      [hl, -hw],
      [hl, topBarZ],
      [stemHalfW, topBarZ],
      [stemHalfW, hw],
      [-stemHalfW, hw],
      [-stemHalfW, topBarZ],
      [-hl, topBarZ],
    ];
  }

  if (shapeType === 'trapezoid') {
    // Trapesium: sisi atas (-Z) menyempit sesuai armX (0.3..0.95)
    const topHalf = hl * Math.max(0.3, Math.min(0.95, armX + 0.15));
    return [
      [-topHalf, -hw],
      [topHalf, -hw],
      [hl, hw],
      [-hl, hw],
    ];
  }

  if (shapeType === 'pentagon' || shapeType === 'hexagon' || shapeType === 'octagon') {
    const n = shapeType === 'pentagon' ? 5 : shapeType === 'hexagon' ? 6 : 8;
    const startAngle = shapeType === 'pentagon' ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / n;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = startAngle + (i / n) * Math.PI * 2;
      pts.push([Number((Math.cos(a) * hl).toFixed(3)), Number((Math.sin(a) * hw).toFixed(3))]);
    }
    return pts;
  }

  if (shapeType === 'capsule') {
    // Preview outline poligon halus untuk Kapsul (2 sisi lurus + 2 busur setengah lingkaran)
    const r = Math.min(hl * 0.48, hw);
    const flatHalf = Math.max(0.2, hl - r);
    const pts = [];
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / segs;
      pts.push([Number((flatHalf + Math.cos(a) * r).toFixed(3)), Number((Math.sin(a) * r).toFixed(3))]);
    }
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / segs;
      pts.push([Number((-flatHalf + Math.cos(a) * r).toFixed(3)), Number((Math.sin(a) * r).toFixed(3))]);
    }
    return pts;
  }

  // Circle preview (28 segmen)
  const pts = [];
  const segs = 28;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([Number((Math.cos(a) * hl).toFixed(3)), Number((Math.sin(a) * hw).toFixed(3))]);
  }
  return pts;
}

/**
 * Menghasilkan titik-titik dunia `[x, z]` untuk live ghost preview 3D & 2D saat user menarik Drop Rectangle!
 */
export function getWallShapePreviewWorldPoints(draft, shapeType = 'rectangle', options = {}) {
  if (!draft) return [];
  const rawW = Math.abs(draft.currentX - draft.startX);
  const rawD = Math.abs(draft.currentZ - draft.startZ);
  const L = Math.max(1.8, rawW < 0.5 ? 6.0 : rawW);
  const W = Math.max(1.8, rawD < 0.5 ? 5.0 : rawD);
  const cx = rawW < 0.5 && rawD < 0.5 ? draft.startX : (draft.startX + draft.currentX) / 2;
  const cz = rawW < 0.5 && rawD < 0.5 ? draft.startZ : (draft.startZ + draft.currentZ) / 2;
  const local = computeLocalShapePolygonPoints(shapeType, L, W, options);
  return local.map(([lx, lz]) => [Number((cx + lx).toFixed(3)), Number((cz + lz).toFixed(3))]);
}

/**
 * Membangun seluruh elemen BIM nyata (dinding + opsional pelat lantai & dak beton) untuk bentuk ruang tertentu.
 * Seluruh elemen terikat dalam `joinedGroupId` tunggal (1 Bagian Utuh, bebas peringatan clash!)
 * dan menyimpan `wallShapeMeta` agar bisa di-reshape hidup-hidup di Properties Inspector kapan saja!
 */
export function buildWallShapeEnclosureElements({
  shapeType = 'rectangle',
  centerX = 0,
  centerZ = 0,
  length = 6,
  width = 5,
  height = 3.5,
  wallThickness = 0.2,
  rotationY = 0,
  armRatioX = 0.45,
  armRatioZ = 0.48,
  levelId = 'L1',
  baseElevation = 0,
  material = 'brick',
  finishStyle = {},
  includeFloor = true,
  includeDak = false,
  joinedGroupId = null,
}) {
  const L = Number(Math.max(1.6, Math.min(40, Number(length) || 6)).toFixed(2));
  const W = Number(Math.max(1.6, Math.min(40, Number(width) || 5)).toFixed(2));
  const H = Number(Math.max(2.2, Math.min(8, Number(height) || 3.5)).toFixed(2));
  const T = Number(Math.max(0.1, Math.min(0.6, Number(wallThickness) || 0.2)).toFixed(2));
  const rotY = Number(rotationY || 0);
  const grpId = joinedGroupId || `grp-shape-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const ts = Date.now().toString().slice(-4);
  const metaInfo = getWallShapeMetaInfo(shapeType);

  const wallShapeMeta = {
    shapeType,
    centerX: Number(centerX.toFixed(3)),
    centerZ: Number(centerZ.toFixed(3)),
    length: L,
    width: W,
    height: H,
    wallThickness: T,
    rotationY: Number(rotY.toFixed(5)),
    armRatioX: Number(Math.max(0.25, Math.min(0.75, Number(armRatioX) || 0.45)).toFixed(2)),
    armRatioZ: Number(Math.max(0.25, Math.min(0.75, Number(armRatioZ) || 0.48)).toFixed(2)),
    includeFloor: Boolean(includeFloor),
    includeDak: Boolean(includeDak),
  };

  const elements = [];
  const wallY = Number((baseElevation + H / 2).toFixed(3));

  // A. LINGKARAN PENUH 360° -> 1 Dinding Silinder Lengkung 360° Mulus!
  if (shapeType === 'circle') {
    const r = Number((Math.min(L, W) / 2).toFixed(3));
    const circumference = Number((Math.PI * 2 * r).toFixed(2));
    elements.push({
      id: `el-wall-shp-${ts}-1`,
      type: 'wall',
      name: `Dinding Lingkaran Ø${(r * 2).toFixed(1)}m`,
      levelId,
      position: [Number(centerX.toFixed(3)), wallY, Number(centerZ.toFixed(3))],
      dimensions: [circumference, H, T],
      rotation: [0, rotY, 0],
      material,
      wallStyle: 'single_arc',
      curveDrive: 'arc',
      curveArcDeg: 360,
      curveRadius: r,
      curveSegments: 48,
      hasCoping: true,
      hasCurvedBase: false,
      hostId: null,
      joinedGroupId: grpId,
      wallShapeMeta,
      ...finishStyle,
    });
  }

  // B. KAPSUL / STADION -> 2 Dinding Lurus + 2 Dinding Setengah Lingkaran 180° Menyatu Rapat!
  else if (shapeType === 'capsule') {
    const r = Number(Math.min(L * 0.42, W / 2).toFixed(3));
    const flatLen = Number(Math.max(0.8, L - r * 2).toFixed(2));
    const semiArcLen = Number((Math.PI * r).toFixed(2));
    const halfFlat = flatLen / 2;

    const addLocalPart = (lx, lz, dim, localRot, name, extra = {}) => {
      const [rx, rz] = rotatePt2D(lx, lz, rotY);
      elements.push({
        id: `el-wall-shp-${ts}-${elements.length + 1}`,
        type: 'wall',
        name,
        levelId,
        position: [Number((centerX + rx).toFixed(3)), wallY, Number((centerZ + rz).toFixed(3))],
        dimensions: dim,
        rotation: [0, Number((rotY + localRot).toFixed(5)), 0],
        material,
        hostId: null,
        joinedGroupId: grpId,
        wallShapeMeta,
        ...finishStyle,
        ...extra,
      });
    };

    // Sisi lurus utara & selatan
    addLocalPart(0, -r, [flatLen, H, T], 0, 'Dinding Kapsul Utara');
    addLocalPart(0, r, [flatLen, H, T], 0, 'Dinding Kapsul Selatan');
    // Busur 180° ujung timur (+X) & barat (-X)
    const arcZShift = r * 0.45; // kompensasi sagitta sampleWallCurveAtU untuk 180°
    addLocalPart(halfFlat + arcZShift, 0, [semiArcLen, H, T], Math.PI / 2, 'Dinding Busur Timur 180°', {
      wallStyle: 'single_arc',
      curveDrive: 'arc',
      curveArcDeg: 180,
      curveRadius: r,
      curveSegments: 28,
      hasCoping: false,
      hasCurvedBase: false,
    });
    addLocalPart(-(halfFlat + arcZShift), 0, [semiArcLen, H, T], -Math.PI / 2, 'Dinding Busur Barat 180°', {
      wallStyle: 'single_arc',
      curveDrive: 'arc',
      curveArcDeg: 180,
      curveRadius: r,
      curveSegments: 28,
      hasCoping: false,
      hasCurvedBase: false,
    });
  }

  // C. SEMUA BENTUK POLIGON (Persegi, Bentuk L, Bentuk U, Bentuk T, Pentagon, Hexagon, Octagon, Trapesium)
  else {
    const localPts = computeLocalShapePolygonPoints(shapeType, L, W, { armRatioX, armRatioZ });
    for (let i = 0; i < localPts.length; i++) {
      const a = localPts[i];
      const b = localPts[(i + 1) % localPts.length];
      const [ax, az] = rotatePt2D(a[0], a[1], rotY);
      const [bx, bz] = rotatePt2D(b[0], b[1], rotY);
      const dx = bx - ax;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.2) continue;

      // Panjang garis sumbu tepat titik-ke-titik (sudut miter sempurna dihitung presisi tanpa overlap!)
      const wallLen = Number(segLen.toFixed(4));
      const mx = centerX + (ax + bx) / 2;
      const mz = centerZ + (az + bz) / 2;
      const yaw = Math.atan2(-dz, dx);

      elements.push({
        id: `el-wall-shp-${ts}-${i + 1}`,
        type: 'wall',
        name: `Dinding ${metaInfo.shortName} ${i + 1}`,
        levelId,
        position: [Number(mx.toFixed(4)), wallY, Number(mz.toFixed(4))],
        dimensions: [wallLen, H, T],
        rotation: [0, Number(yaw.toFixed(6)), 0],
        material,
        wallStyle: 'straight',
        hostId: null,
        joinedGroupId: grpId,
        wallShapeMeta,
        ...finishStyle,
      });
    }

    // Hitung miter sudut corner-to-corner sempurna untuk seluruh sisi poligon (0 gap, 0 overlap)!
    const wallIds = elements.filter((e) => e.type === 'wall').map((e) => e.id);
    if (wallIds.length >= 2) {
      const mitered = solveMultiWallCornerJoins(wallIds, elements);
      if (mitered.ok) {
        elements.length = 0;
        elements.push(...mitered.elements);
      }
    }
  }

  // D. Opsional Pelat Lantai Dasar & Pelat Dak Penutup Atas (ikut dalam 1 Bagian!)
  if (includeFloor) {
    elements.push({
      id: `el-floor-shp-${ts}`,
      type: 'floor',
      name: `Pelat Lantai ${metaInfo.shortName} (${L}×${W}m)`,
      levelId,
      position: [Number(centerX.toFixed(3)), Number((baseElevation - 0.1).toFixed(3)), Number(centerZ.toFixed(3))],
      dimensions: [Number((L + T).toFixed(2)), 0.2, Number((W + T).toFixed(2))],
      rotation: [0, Number(rotY.toFixed(5)), 0],
      material: 'concrete',
      hostId: null,
      joinedGroupId: grpId,
      wallShapeMeta,
    });
  }

  if (includeDak) {
    elements.push({
      id: `el-dak-shp-${ts}`,
      type: 'floor',
      name: `Dak Beton ${metaInfo.shortName} (${L}×${W}m)`,
      levelId,
      position: [Number(centerX.toFixed(3)), Number((baseElevation + H + 0.08).toFixed(3)), Number(centerZ.toFixed(3))],
      dimensions: [Number((L + T + 0.2).toFixed(2)), 0.16, Number((W + T + 0.2).toFixed(2))],
      rotation: [0, Number(rotY.toFixed(5)), 0],
      material: 'concrete',
      isDakSlab: true,
      hostId: null,
      joinedGroupId: grpId,
      wallShapeMeta,
    });
  }

  return { elements, joinedGroupId: grpId, wallShapeMeta };
}
