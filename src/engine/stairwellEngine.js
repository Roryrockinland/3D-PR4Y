import * as THREE from 'three';
import { computeStairMetrics, getStairTopArrivalInfo } from './stairGeometry';

export const VOID_RAILING_STYLES = [
  { id: 'glass_steel', name: 'Kaca Tempered + Stainless (Modern)' },
  { id: 'steel_bars', name: 'Besi Hollow Minimalis (3 Bar)' },
  { id: 'wood_glass', name: 'Handrail Kayu Jati + Kaca' },
];

/**
 * Menghitung spesifikasi lubang tangga (stairwell void) untuk sebuah elemen Tangga:
 * - Ukuran pas mengikuti dimensi tangga + margin kelonggaran (default 0.08m) atau override manual (`voidWidth`, `voidLength`).
 * - Posisi geser lokal (`voidOffsetX`, `voidOffsetZ`).
 * - Sisi akses keluar terbuka (tanpa railing penghalang) otomatis mengikuti arah kedatangan tangga.
 */
export function computeStairwellVoidSpec(stair, levels = []) {
  const metrics = computeStairMetrics(stair, levels);
  const [stW, stH, stD] = metrics.dimensions;
  const enabled = stair?.autoVoidCutout !== false;
  const margin = Math.max(0, Math.min(0.8, Number(stair?.voidMargin ?? 0.08)));

  const autoW = Number((stW + margin * 2).toFixed(2));
  const autoD = Number((stD + margin * 2).toFixed(2));

  const voidWidth =
    Number.isFinite(Number(stair?.voidWidth)) && Number(stair?.voidWidth) >= 0.9
      ? Number(Math.max(0.9, Math.min(12, Number(stair.voidWidth))).toFixed(2))
      : autoW;
  const voidLength =
    Number.isFinite(Number(stair?.voidLength)) && Number(stair?.voidLength) >= 0.9
      ? Number(Math.max(0.9, Math.min(14, Number(stair.voidLength))).toFixed(2))
      : autoD;

  const offsetX = Number((Number(stair?.voidOffsetX) || 0).toFixed(3));
  const offsetZ = Number((Number(stair?.voidOffsetZ) || 0).toFixed(3));
  const areaM2 = Number((voidWidth * voidLength).toFixed(2));

  const storyOpenings = metrics.storyPlans.map((sp) => {
    const arrival = getStairTopArrivalInfo(stair, levels, sp.storyIndex);
    const chosenExitSide =
      stair?.voidExitSide && stair.voidExitSide !== 'auto'
        ? stair.voidExitSide
        : arrival.exitSide;
    const usesAutoPartialGap =
      (!stair?.voidExitSide || stair.voidExitSide === 'auto') &&
      (metrics.style === 'u_shape' || metrics.style === 'cantilever');

    return {
      storyIndex: sp.storyIndex,
      fromLevelId: sp.fromLevel.id,
      toLevelId: sp.toLevel.id,
      baseY: sp.baseY,
      arrivalY: sp.topY,
      localArrivalY: sp.topY - metrics.span.baseElev - stH / 2,
      exitSide: chosenExitSide,
      exitCenterOffset: usesAutoPartialGap ? arrival.exitCenterOffset : 0,
      exitOpeningSpan: usesAutoPartialGap ? arrival.exitOpeningSpan : Math.max(1.1, metrics.flightWidth + 0.2),
    };
  });

  return {
    enabled,
    margin,
    autoWidth: autoW,
    autoLength: autoD,
    width: voidWidth,
    length: voidLength,
    offsetX,
    offsetZ,
    areaM2,
    hasRailing: stair?.hasVoidRailing !== false,
    railingStyle: stair?.voidRailingStyle || 'glass_steel',
    railingHeight: Math.max(0.85, Math.min(1.35, Number(stair?.voidRailingHeight) || 1.0)),
    storyOpenings,
    metrics,
  };
}

/**
 * Mengecek apakah sebuah slab (Floor, Room atas, atau Ceiling) terkena jalur lintasan / kedatangan tangga
 * pada elevasi yang sesuai (tanpa pernah melubangi pelat lantai dasar di bawah tangga!).
 */
function doesStairCutSlabElevation(slabEl, voidSpec) {
  if (!slabEl || !voidSpec?.enabled) return false;
  const slabY = Number(slabEl.position?.[1]) || 0;
  const slabH = Math.max(0.04, Number(slabEl.dimensions?.[1]) || 0.16);
  const slabMinY = slabY - slabH / 2;
  const slabMaxY = slabY + slabH / 2;

  for (const op of voidSpec.storyOpenings) {
    // Jangan pernah melubangi pelat dasar / ruangan di lantai awal tangga
    if (slabEl.levelId && op.fromLevelId && slabEl.levelId === op.fromLevelId && slabEl.type !== 'ceiling') {
      continue;
    }

    if (slabEl.type === 'floor' || slabEl.type === 'room') {
      if (slabMaxY <= op.baseY + 0.6) continue;
      // 1. Cocok langsung berdasarkan level kedatangan tangga (selalu berlubang di lantai atas!)
      if (slabEl.levelId && op.toLevelId && slabEl.levelId === op.toLevelId) {
        return true;
      }
      // 2. Cocok berdasarkan elevasi kedatangan tangga (toleransi diperlebar untuk dak tebal / offset)
      if (
        Math.abs(slabMaxY - op.arrivalY) <= 0.85 ||
        (slabMinY <= op.arrivalY + 0.45 && slabMaxY >= op.arrivalY - 0.65)
      ) {
        return true;
      }
      // 3. Tangga multi-lantai yang menembus pelat di antara lantai awal dan puncak
      if (slabMinY > op.baseY + 0.6 && slabMaxY < op.arrivalY + 0.45) {
        return true;
      }
    } else if (slabEl.type === 'ceiling') {
      // Melubangi plafon lantai bawah yang dilalui tangga menuju lantai atas!
      if (slabMinY >= op.baseY + 1.2 && slabMaxY <= op.arrivalY + 0.55) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Mengembalikan 4 titik sudut lokal `[x, z]` (dalam urutan CCW di bidang XZ -> saat dipetakan ke Shape(x, -z))
 * dari sebuah slab (pelat lantai / plafon), mendukung sudut kustom `corners` maupun persegi standar.
 */
function getSlabOuterLocalXZ(slabEl) {
  const [w, , d] = slabEl.dimensions;
  const hw = w / 2;
  const hd = d / 2;
  if (Array.isArray(slabEl.corners) && slabEl.corners.length === 4) {
    return slabEl.corners.map(([cx, cz]) => [Number(cx), Number(cz)]);
  }
  return [
    [-hw, hd],
    [hw, hd],
    [hw, -hd],
    [-hw, -hd],
  ];
}

/**
 * Menyusutkan poligon konveks 2D ke arah centroid sebesar `inset` meter
 * agar hole hasil clip selalu berada aman di dalam batas luar slab untuk Earcut.
 */
function insetConvexPoly(pts, inset = 0.03) {
  if (pts.length < 3) return pts;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const nextLen = Math.max(0.05, len - inset);
    return [cx + (dx / len) * nextLen, cz + (dz / len) * nextLen];
  });
}

function signedArea2D(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % pts.length];
    a += p0[0] * p1[1] - p1[0] * p0[1];
  }
  return a / 2;
}

/**
 * Sutherland-Hodgman 2D Polygon Clipping:
 * Memotong poligon `subjectPoly` terhadap poligon konveks `clipPoly` (keduanya dalam urutan CCW di ruang 2D).
 */
function clipPolygonConvex2D(subjectPoly, clipPoly) {
  if (!subjectPoly || subjectPoly.length < 3 || !clipPoly || clipPoly.length < 3) return [];
  const clip = signedArea2D(clipPoly) >= 0 ? clipPoly : [...clipPoly].reverse();
  let output = [...subjectPoly];

  for (let i = 0; i < clip.length; i++) {
    const A = clip[i];
    const B = clip[(i + 1) % clip.length];
    const edgeX = B[0] - A[0];
    const edgeY = B[1] - A[1];
    const input = output;
    output = [];
    if (input.length === 0) break;

    const isInside = (P) => edgeX * (P[1] - A[1]) - edgeY * (P[0] - A[0]) >= -1e-6;
    const intersect = (S, E) => {
      const dx = E[0] - S[0];
      const dy = E[1] - S[1];
      const denom = edgeX * dy - edgeY * dx;
      if (Math.abs(denom) < 1e-8) return E;
      const t = (edgeX * (A[1] - S[1]) - edgeY * (A[0] - S[0])) / denom;
      return [S[0] + t * dx, S[1] + t * dy];
    };

    let S = input[input.length - 1];
    for (const E of input) {
      if (isInside(E)) {
        if (!isInside(S)) output.push(intersect(S, E));
        output.push(E);
      } else if (isInside(S)) {
        output.push(intersect(S, E));
      }
      S = E;
    }
  }
  return output;
}

/**
 * Mengembalikan seluruh daftar lubang tangga (cutouts) dalam koordinat lokal XZ `slabEl`
 * untuk semua tangga yang menembus/menuju ke slab (`floor` atas, `room` atas, atau `ceiling` bawah)!
 */
export function getStairwellCutoutsForSlab(slabEl, allElements = [], levels = []) {
  if (!slabEl || (slabEl.type !== 'floor' && slabEl.type !== 'ceiling' && slabEl.type !== 'room')) return [];
  const stairs = allElements.filter((e) => e.type === 'stair' && e.autoVoidCutout !== false);
  if (stairs.length === 0) return [];

  const slabOuterXZ = getSlabOuterLocalXZ(slabEl);
  // Pastikan poligon clip dalam urutan CCW di (x, z)
  const clipPolyXZ = insetConvexPoly(
    signedArea2D(slabOuterXZ) >= 0 ? slabOuterXZ : [...slabOuterXZ].reverse(),
    0.02
  );

  const [sx, , sz] = slabEl.position;
  const sRotY = slabEl.rotation?.[1] || 0;
  const cosB = Math.cos(sRotY);
  const sinB = Math.sin(sRotY);

  const cutouts = [];
  const acceptedBoxes = [];

  for (const stair of stairs) {
    const spec = computeStairwellVoidSpec(stair, levels);
    if (!doesStairCutSlabElevation(slabEl, spec)) continue;

    const hw = spec.width / 2;
    const hd = spec.length / 2;
    const ox = spec.offsetX;
    const oz = spec.offsetZ;

    const stRotY = stair.rotation?.[1] || 0;
    const cosS = Math.cos(stRotY);
    const sinS = Math.sin(stRotY);

    // 4 sudut void dalam lokal tangga -> dunia XZ -> lokal slab XZ
    const localHolePts = [
      [ox - hw, oz - hd],
      [ox + hw, oz - hd],
      [ox + hw, oz + hd],
      [ox - hw, oz + hd],
    ].map(([lx, lz]) => {
      const wx = stair.position[0] + lx * cosS + lz * sinS;
      const wz = stair.position[2] - lx * sinS + lz * cosS;
      const dx = wx - sx;
      const dz = wz - sz;
      const slx = dx * cosB - dz * sinB;
      const slz = dx * sinB + dz * cosB;
      return [Number(slx.toFixed(4)), Number(slz.toFixed(4))];
    });

    // Clip lubang terhadap batas dalam slab
    const clipped = clipPolygonConvex2D(
      signedArea2D(localHolePts) >= 0 ? localHolePts : [...localHolePts].reverse(),
      clipPolyXZ
    );
    const area = Math.abs(signedArea2D(clipped));
    if (clipped.length < 3 || area < 0.25) continue;

    // Hindari 2 lubang tangga yang bertumpuk pada slab yang sama agar Earcut selalu 100% stabil
    const xs = clipped.map((p) => p[0]);
    const zs = clipped.map((p) => p[1]);
    const box = {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minZ: Math.min(...zs),
      maxZ: Math.max(...zs),
    };
    const overlapsPrev = acceptedBoxes.some(
      (b) => !(box.maxX <= b.minX + 0.04 || box.minX >= b.maxX - 0.04 || box.maxZ <= b.minZ + 0.04 || box.minZ >= b.maxZ - 0.04)
    );
    if (overlapsPrev) continue;
    acceptedBoxes.push(box);

    const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const cz = zs.reduce((a, b) => a + b, 0) / zs.length;

    cutouts.push({
      stairId: stair.id,
      stairName: stair.name,
      polygonLocalXZ: clipped,
      box,
      centroidXZ: [Number(cx.toFixed(3)), Number(cz.toFixed(3))],
      areaM2: Number(area.toFixed(2)),
    });
  }

  return cutouts;
}

/**
 * Mengecek apakah sebuah titik lokal `(x, z)` pada slab/plafon jatuh di dalam salah satu lubang tangga.
 */
export function isPointInsideAnyCutout(x, z, cutouts = [], pad = 0.08) {
  if (!cutouts || cutouts.length === 0) return false;
  for (const c of cutouts) {
    if (
      x >= c.box.minX - pad &&
      x <= c.box.maxX + pad &&
      z >= c.box.minZ - pad &&
      z <= c.box.maxZ + pad
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Membangun Three.js ExtrudeGeometry solid untuk Pelat Lantai atau Plafon lengkap dengan
 * LUBANG TANGGA 3D ASLI (Real Boolean Hole) & normalisasi UV PBR!
 */
export function buildSlabGeometryWithStairwellHoles(slabEl, cutouts = []) {
  if (!slabEl || !Array.isArray(cutouts) || cutouts.length === 0) return null;
  const height = Math.max(0.02, slabEl.dimensions[1] || 0.16);
  const outerXZ = getSlabOuterLocalXZ(slabEl);

  // Konversi XZ -> Shape 2D (sx = x, sy = -z) agar setelah rotateX(-PI/2) kembali tepat ke (x, y, z)
  const outer2D = outerXZ.map(([x, z]) => new THREE.Vector2(x, -z));
  if (THREE.ShapeUtils.isClockWise(outer2D)) {
    outer2D.reverse(); // Outer harus CCW
  }

  const shape = new THREE.Shape();
  shape.moveTo(outer2D[0].x, outer2D[0].y);
  for (let i = 1; i < outer2D.length; i++) {
    shape.lineTo(outer2D[i].x, outer2D[i].y);
  }
  shape.closePath();

  for (const c of cutouts) {
    const hole2D = c.polygonLocalXZ.map(([x, z]) => new THREE.Vector2(x, -z));
    if (!THREE.ShapeUtils.isClockWise(hole2D)) {
      hole2D.reverse(); // Hole harus CW
    }
    const holePath = new THREE.Path();
    holePath.moveTo(hole2D[0].x, hole2D[0].y);
    for (let i = 1; i < hole2D.length; i++) {
      holePath.lineTo(hole2D[i].x, hole2D[i].y);
    }
    holePath.closePath();
    shape.holes.push(holePath);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, -height / 2, 0);

  // Normalisasi UV berdasarkan koordinat dunia/meter agar PBR texture lantai/plafon rapi & tidak melar!
  const posAttr = geom.getAttribute('position');
  const uvAttr = geom.getAttribute('uv');
  if (posAttr && uvAttr) {
    const uvScale = 0.45;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const pz = posAttr.getZ(i);
      uvAttr.setXY(i, px * uvScale, pz * uvScale);
    }
    uvAttr.needsUpdate = true;
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Membangun daftar segmen pagar pengaman (railing keliling lubang lantai atas) + list penutup tepi lubang (`voidLiner`)
 * untuk setiap lantai kedatangan tangga. Sisi akses keluar dibiarkan terbuka agar orang dapat melangkah keluar dengan aman!
 */
export function buildStairwellGuardrailPrimitives(stair, levels = []) {
  const spec = computeStairwellVoidSpec(stair, levels);
  if (!spec.enabled) return { rails: [], liners: [], spec };

  const hw = spec.width / 2;
  const hd = spec.length / 2;
  const ox = spec.offsetX;
  const oz = spec.offsetZ;
  const railH = spec.railingHeight;
  const style = spec.railingStyle;

  const minX = ox - hw;
  const maxX = ox + hw;
  const minZ = oz - hd;
  const maxZ = oz + hd;

  const rails = [];
  const liners = [];

  const pushGuardSegment = (x1, z1, x2, z2, yFloor) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.14) return;
    const yaw = Math.atan2(-dz, dx);
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const postCount = Math.max(2, Math.round(len / 1.1) + 1);
    const posts = [];
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      posts.push([x1 + dx * t, yFloor + railH / 2, z1 + dz * t]);
    }
    rails.push({
      mx,
      mz,
      yFloor,
      len,
      yaw,
      railH,
      style,
      posts,
    });
  };

  for (const op of spec.storyOpenings) {
    const yTop = op.localArrivalY;

    // 1. Fascia / List Penutup Dinding Dalam Lubang Tangga (menutup rapi ketebalan pelat dak + plafon bawah!)
    const linerH = 0.24;
    const linerY = yTop - linerH / 2;
    const linerT = 0.035;
    liners.push(
      { pos: [ox, linerY, minZ + linerT / 2], size: [spec.width, linerH, linerT] },
      { pos: [ox, linerY, maxZ - linerT / 2], size: [spec.width, linerH, linerT] },
      { pos: [minX + linerT / 2, linerY, oz], size: [linerT, linerH, spec.length] },
      { pos: [maxX - linerT / 2, linerY, oz], size: [linerT, linerH, spec.length] }
    );

    if (!spec.hasRailing) continue;

    // 2. Pagar Pengaman Keliling 4 Sisi (menyisakan celah akses keluar tepat di sisi kedatangan tangga!)
    const pad = 0.04;
    const gx0 = minX - pad;
    const gx1 = maxX + pad;
    const gz0 = minZ - pad;
    const gz1 = maxZ + pad;

    const addEdgeWithOptionalExit = (sideName, xA, zA, xB, zB, axis) => {
      if (op.exitSide !== sideName) {
        pushGuardSegment(xA, zA, xB, zB, yTop);
        return;
      }
      // Jika sisi ini adalah sisi keluar: cek apakah hanya sebagian (misal u_shape Lengan 2 saja) atau seluruh sisi!
      const edgeLen = Math.hypot(xB - xA, zB - zA);
      if (op.exitOpeningSpan >= edgeLen - 0.35) {
        // Seluruh sisi terbuka sebagai akses keluar tangga
        return;
      }
      if (axis === 'x') {
        const gapMin = Math.max(gx0, op.exitCenterOffset - op.exitOpeningSpan / 2);
        const gapMax = Math.min(gx1, op.exitCenterOffset + op.exitOpeningSpan / 2);
        if (gapMin - gx0 > 0.22) pushGuardSegment(gx0, zA, gapMin, zA, yTop);
        if (gx1 - gapMax > 0.22) pushGuardSegment(gapMax, zA, gx1, zA, yTop);
      } else {
        const gapMin = Math.max(gz0, op.exitCenterOffset - op.exitOpeningSpan / 2);
        const gapMax = Math.min(gz1, op.exitCenterOffset + op.exitOpeningSpan / 2);
        if (gapMin - gz0 > 0.22) pushGuardSegment(xA, gz0, xA, gapMin, yTop);
        if (gz1 - gapMax > 0.22) pushGuardSegment(xA, gapMax, xA, gz1, yTop);
      }
    };

    addEdgeWithOptionalExit('back', gx0, gz0, gx1, gz0, 'x');  // -Z
    addEdgeWithOptionalExit('front', gx0, gz1, gx1, gz1, 'x'); // +Z
    addEdgeWithOptionalExit('left', gx0, gz0, gx0, gz1, 'z');  // -X
    addEdgeWithOptionalExit('right', gx1, gz0, gx1, gz1, 'z'); // +X
  }

  return { rails, liners, spec };
}

/**
 * Membuat string tanda tangan cepat seluruh tangga aktif agar React useMemo pada floor & ceiling
 * langsung me-rebuild lubang tangga real-time saat tangga digeser, diputar, atau diubah ukurannya.
 */
export function buildStairsCutoutSignature(elements = [], levels = []) {
  return elements
    .filter((e) => e.type === 'stair')
    .map((s) => {
      const p = s.position || [0, 0, 0];
      const d = s.dimensions || [2, 3.5, 3];
      const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
      const r = finite(s.rotation?.[1], 0);
      return [
        s.id,
        s.autoVoidCutout !== false ? 1 : 0,
        finite(p[0], 0).toFixed(3),
        finite(p[1], 0).toFixed(3),
        finite(p[2], 0).toFixed(3),
        finite(d[0], 2).toFixed(2),
        finite(d[1], 3.5).toFixed(2),
        finite(d[2], 3).toFixed(2),
        r.toFixed(4),
        s.stairStyle || 'u_shape',
        s.baseLevelId || s.levelId || 'L1',
        s.topLevelId || 'L2',
        s.voidMargin ?? 0.08,
        s.voidWidth ?? '',
        s.voidLength ?? '',
        s.voidOffsetX ?? 0,
        s.voidOffsetZ ?? 0,
      ].join(':');
    })
    .join('|') + '||' + levels.map((l) => `${l.id}@${l.elevation}`).join(',');
}
