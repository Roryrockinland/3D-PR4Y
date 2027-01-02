import * as THREE from 'three';
import { isCurvedWall, sampleWallPointAtOffset } from './curvedWallGeometry.js';
import { isArchedTopOpening, isRoundOculusOpening } from './curvedOpeningGeometry.js';

const CLEAN_ARCHITECTURAL_ANGLES = [30, 45, 60, 90, 108, 120, 135, 150];

/**
 * Mengembalikan nilai miterEnds yang sudah dinormalisasi & aman agar kedua ujung tidak pernah saling silang.
 */
export function getSafeWallMiterEnds(width, depth, miterEnds = null) {
  if (!miterEnds || typeof miterEnds !== 'object') {
    return { startFront: 0, startBack: 0, endFront: 0, endBack: 0, hasMiter: false };
  }
  const maxExt = Math.max(0.25, Math.min(width * 0.44, depth * 3.5));
  const clamp = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Number(Math.max(-maxExt, Math.min(maxExt, n)).toFixed(4));
  };
  let startFront = clamp(miterEnds.startFront);
  let startBack = clamp(miterEnds.startBack);
  let endFront = clamp(miterEnds.endFront);
  let endBack = clamp(miterEnds.endBack);

  // Jaga agar sisi depan (+Z) & sisi belakang (-Z) minimal masih punya panjang 0.12m
  const minSpan = 0.12;
  if (-width / 2 + startFront > width / 2 + endFront - minSpan) {
    startFront = 0;
    endFront = 0;
  }
  if (-width / 2 + startBack > width / 2 + endBack - minSpan) {
    startBack = 0;
    endBack = 0;
  }

  const hasMiter =
    Math.abs(startFront) > 0.0005 ||
    Math.abs(startBack) > 0.0005 ||
    Math.abs(endFront) > 0.0005 ||
    Math.abs(endBack) > 0.0005;

  return { startFront, startBack, endFront, endBack, hasMiter };
}

/**
 * Menghasilkan 4 titik sudut 2D lokal `[x, z]` (berurutan keliling: startBack -> endBack -> endFront -> startFront)
 * mengikuti potongan sudut miter sempurna (`miterEnds`) untuk 2D Floor Plan & DED A3.
 */
export function getWallFootprintLocal2D(wall) {
  const [w, , d] = wall.dimensions || [4, 3.5, 0.2];
  const hw = w / 2;
  const hd = d / 2;
  const m = getSafeWallMiterEnds(w, d, wall.miterEnds);
  return [
    [-hw + m.startBack, -hd],
    [hw + m.endBack, -hd],
    [hw + m.endFront, hd],
    [-hw + m.startFront, hd],
  ];
}

/**
 * Menghasilkan 4 titik sudut 2D dunia `{ x, z }` dari footprint dinding (termasuk potongan sudut miter).
 */
export function getWallFootprintWorld2D(wall) {
  const [cx, , cz] = wall.position;
  const rotY = wall.rotation?.[1] || 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return getWallFootprintLocal2D(wall).map(([lx, lz]) => ({
    x: cx + lx * cos + lz * sin,
    z: cz - lx * sin + lz * cos,
  }));
}

/**
 * Membangun geometri dinding 3D parametrik dengan lubang otomatis (Boolean-like Cutout)
 * untuk Pintu/Jendela (persegi, busur lengkung, bulat Oculus) SEKALIGUS potongan sudut miter
 * corner-to-corner yang presisi (zero gap, zero overlap, UV mulus tanpa distorsi)!
 */
export function buildWallGeometryWithOpenings(width, height, depth, hostedOpenings = [], miterEnds = null) {
  const halfW = width / 2;
  const halfH = height / 2;
  const miter = getSafeWallMiterEnds(width, depth, miterEnds);

  const wallShape = new THREE.Shape();
  wallShape.moveTo(-halfW, -halfH);
  wallShape.lineTo(halfW, -halfH);
  wallShape.lineTo(halfW, halfH);
  wallShape.lineTo(-halfW, halfH);
  wallShape.closePath();

  const placedIntervals = [];
  // Pastikan lubang pintu/jendela tidak bertabrakan dengan bidang potongan miter ujung dinding
  const safeLeftBound = -halfW + Math.max(0.03, Math.max(miter.startFront, miter.startBack) + 0.03);
  const safeRightBound = halfW + Math.min(-0.03, Math.min(miter.endFront, miter.endBack) - 0.03);

  for (const op of hostedOpenings) {
    // Arched recessed wall niche (`niche_arch`) is closed on the back face — do NOT punch a through-hole!
    if (op?.doorStyle === 'niche_arch' || op?.windowStyle === 'niche_arch') continue;
    const [ow, oh] = op.dimensions;
    const offset = op.offsetAlongWall ?? 0;
    const sill = op.sillHeight ?? (op.type === 'window' ? 1.0 : 0);

    const minBottom = 0.005;
    const maxTop = height - 0.03;

    const x0 = Math.max(safeLeftBound, offset - ow / 2);
    const x1 = Math.min(safeRightBound, offset + ow / 2);
    const y0 = -halfH + Math.max(minBottom, sill);
    const y1 = -halfH + Math.min(maxTop, sill + oh);

    if (x1 - x0 <= 0.05 || y1 - y0 <= 0.05) continue;

    const overlapsExisting = placedIntervals.some(
      (r) => !(x1 <= r.x0 + 0.01 || x0 >= r.x1 - 0.01 || y1 <= r.y0 + 0.01 || y0 >= r.y1 - 0.01)
    );
    if (overlapsExisting) continue;

    placedIntervals.push({ x0, x1, y0, y1 });

    const holePath = new THREE.Path();
    const hW = x1 - x0;
    const hH = y1 - y0;
    const hCx = (x0 + x1) / 2;
    const hCy = (y0 + y1) / 2;

    if (isRoundOculusOpening(op)) {
      const rad = Math.max(0.1, Math.min(hW, hH) / 2);
      holePath.absarc(hCx, hCy, rad, 0, Math.PI * 2, true);
    } else if (isArchedTopOpening(op)) {
      const archRatio = Math.max(0.2, Math.min(0.5, Number(op.archRatio) || 0.36));
      const ah = Math.min(hW / 2, hH * archRatio);
      const springY = y1 - ah;
      holePath.moveTo(x0, y0);
      holePath.lineTo(x0, springY);
      holePath.absellipse(hCx, springY, hW / 2, ah, Math.PI, 0, true, 0);
      holePath.lineTo(x1, y0);
      holePath.closePath();
    } else {
      holePath.moveTo(x0, y0);
      holePath.lineTo(x0, y1);
      holePath.lineTo(x1, y1);
      holePath.lineTo(x1, y0);
      holePath.closePath();
    }
    wallShape.holes.push(holePath);
  }

  const geometry = new THREE.ExtrudeGeometry(wallShape, {
    depth,
    bevelEnabled: false,
    curveSegments: 36,
  });

  geometry.translate(0, 0, -depth / 2);

  // Normalisasi skala UV (0.5 UV per meter) + Terapkan Miter Bevel Corner-to-Corner pada vertex ujung dinding!
  const posAttr = geometry.getAttribute('position');
  const uvAttr = geometry.getAttribute('uv');
  const eps = 0.002;
  const safeD = Math.max(0.01, depth);

  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    let deltaX = 0;

    if (miter.hasMiter) {
      const tz = Math.max(0, Math.min(1, (z + depth / 2) / safeD)); // 0 di sisi belakang (-Z), 1 di sisi depan (+Z)
      if (x <= -halfW + eps) {
        deltaX = miter.startBack + (miter.startFront - miter.startBack) * tz;
        x += deltaX;
        posAttr.setX(i, x);
      } else if (x >= halfW - eps) {
        deltaX = miter.endBack + (miter.endFront - miter.endBack) * tz;
        x += deltaX;
        posAttr.setX(i, x);
      }
    }

    if (uvAttr) {
      // Sesuaikan UV pada bidang depan/belakang agar pola bata/batu alam/kayu mengalir mulus hingga ujung sudut miter!
      const isFrontOrBack = Math.abs(Math.abs(z) - depth / 2) < 0.004;
      const uVal = (uvAttr.getX(i) + (isFrontOrBack ? deltaX : 0)) * 0.5;
      const vVal = uvAttr.getY(i) * 0.5;
      uvAttr.setXY(i, uVal, vVal);
    }
  }

  posAttr.needsUpdate = true;
  if (uvAttr) uvAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Menghitung posisi dunia 3D sebuah elemen (mendukung elemen biasa maupun elemen hosted).
 */
export function getElementWorldTransform(element, allElements) {
  if (!element.hostId) {
    return {
      position: [...element.position],
      rotation: [...element.rotation],
    };
  }

  const host = allElements.find((e) => e.id === element.hostId);
  if (!host) {
    return {
      position: [...element.position],
      rotation: [...element.rotation],
    };
  }

  const [, hostH] = host.dimensions;
  const [, opH] = element.dimensions;
  const offset = element.offsetAlongWall ?? 0;
  const sill = element.sillHeight ?? (element.type === 'window' ? 1.0 : 0);

  const localY = -hostH / 2 + sill + opH / 2;
  let localX = offset;
  let localZ = 0;
  let extraYaw = 0;

  if (isCurvedWall(host)) {
    const pt = sampleWallPointAtOffset(host, offset);
    localX = pt.x;
    localZ = pt.z;
    extraYaw = pt.tangentAngle;
  }

  const rotY = host.rotation?.[1] ?? 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);

  const worldX = host.position[0] + localX * cos + localZ * sin;
  const worldY = host.position[1] + localY;
  const worldZ = host.position[2] - localX * sin + localZ * cos;

  return {
    position: [worldX, worldY, worldZ],
    rotation: [0, rotY + extraYaw, 0],
  };
}

/**
 * Menghitung vektor arah, vektor normal, & dua titik ujung (start, end) dinding pada bidang XZ.
 */
export function getWallEndpoints2D(wall) {
  const [cx, , cz] = wall.position;
  const [w, , d] = wall.dimensions;
  const rotY = wall.rotation?.[1] || 0;
  const ux = Math.cos(rotY);
  const uz = -Math.sin(rotY);
  const nx = Math.sin(rotY);
  const nz = Math.cos(rotY);

  return {
    center: { x: cx, z: cz },
    dir: { x: ux, z: uz },
    normal: { x: nx, z: nz },
    start: { x: cx - ux * (w / 2), z: cz - uz * (w / 2) },
    end: { x: cx + ux * (w / 2), z: cz + uz * (w / 2) },
    length: w,
    thickness: d || 0.2,
    rotY,
  };
}

function intersectLines2D(p1, d1, p2, d2) {
  const det = d1.x * d2.z - d1.z * d2.x;
  if (Math.abs(det) < 1e-6) return null;
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const t = (dx * d2.z - dz * d2.x) / det;
  return {
    x: p1.x + d1.x * t,
    z: p1.z + d1.z * t,
    t,
  };
}

function projectWorldOntoWallAxis(wallInfo, pt) {
  return (pt.x - wallInfo.center.x) * wallInfo.dir.x + (pt.z - wallInfo.center.z) * wallInfo.dir.z;
}

/**
 * Menggeser/memperpanjang salah satu ujung garis sumbu dinding tepat ke `targetT` (tanpa overlap!)
 * dan mengembalikan wall patch + ujung mana yang diubah ('start' | 'end') + `hostedOffsetDelta`.
 */
function adjustWallAlongAxis(wall, targetT, extraOverlap = 0, forcedEnd = null) {
  const info = getWallEndpoints2D(wall);
  const halfL = info.length / 2;
  let minT = -halfL;
  let maxT = halfL;

  const distToStart = Math.abs(targetT - minT);
  const distToEnd = Math.abs(targetT - maxT);
  const movedEnd = forcedEnd || (distToStart <= distToEnd ? 'start' : 'end');

  if (movedEnd === 'start') {
    minT = targetT - extraOverlap;
    // Cegah dinding terbalik jika ujung start dipaksa melewati ujung end!
    if (minT >= maxT - 0.2) return null;
  } else {
    maxT = targetT + extraOverlap;
    if (maxT <= minT + 0.2) return null;
  }

  const newLength = Number((maxT - minT).toFixed(4));
  const midT = (minT + maxT) / 2;

  const newCx = info.center.x + info.dir.x * midT;
  const newCz = info.center.z + info.dir.z * midT;

  return {
    movedEnd,
    patch: {
      position: [Number(newCx.toFixed(4)), wall.position[1], Number(newCz.toFixed(4))],
      dimensions: [Number(newLength.toFixed(4)), wall.dimensions[1], wall.dimensions[2]],
    },
    hostedOffsetDelta: -midT,
  };
}

/**
 * Jika sudut antar dua dinding sangat mendekati sudut arsitektural bersih (30°, 45°, 60°, 90°, 108°, 120°, 135°, 150° ±3.5°),
 * merapikan rotasi dinding B ke derajat yang 100% eksak!
 */
function snapWallBToCleanAngleIfClose(wallA, wallB, toleranceDeg = 3.5) {
  const rotA = wallA.rotation?.[1] || 0;
  const rotB = wallB.rotation?.[1] || 0;
  const relRad = Math.atan2(Math.sin(rotB - rotA), Math.cos(rotB - rotA));
  const relDeg = (relRad * 180) / Math.PI;
  const absDeg = Math.abs(relDeg);
  const sign = relDeg >= 0 ? 1 : -1;

  for (const targetDeg of CLEAN_ARCHITECTURAL_ANGLES) {
    if (Math.abs(absDeg - targetDeg) <= toleranceDeg && Math.abs(absDeg - targetDeg) > 0.001) {
      const snappedRotY = rotA + sign * ((targetDeg * Math.PI) / 180);
      return {
        snapped: true,
        targetDeg,
        wall: {
          ...wallB,
          rotation: [0, Number(snappedRotY.toFixed(6)), 0],
        },
      };
    }
  }
  return { snapped: false, targetDeg: null, wall: wallB };
}

/**
 * MESIN SAMBUNG SUDUT DINDING SEMPURNA (PERFECT CORNER-TO-CORNER MITER JOIN — v28.1):
 * Mendukung:
 * 1) L-Corner Miter (0 gap, 0 overlap, exact degree snap)
 * 2) T-Junction Flush Bevel (ujung dinding anak rata persis ke muka samping dinding induk)
 * 3) Collinear Extend (menutup celah antar 2 dinding segaris)
 * 4) Parallel Bridge (menyambung 2 dinding sejajar terpisah dengan dinding penghubung bermiter 90°)
 */
export function computePerfectMiterWallJoin(wallA, wallB, options = {}) {
  if (!wallA || !wallB || wallA.type !== 'wall' || wallB.type !== 'wall') {
    return { ok: false, reason: 'Kedua objek harus berupa dinding lurus.' };
  }
  if (isCurvedWall(wallA) || isCurvedWall(wallB)) {
    return { ok: false, reason: 'Miter sudut khusus dinding lurus (dinding lengkung tetap disatukan 1 bagian).' };
  }

  const allowAngleSnap = options.snapCleanAngles !== false;
  const maxReach = options.maxReach ?? 35;
  const lockedEnds = options.lockedEnds || new Map(); // Map(`${id}:${end}` -> {x, z})
  const allowParallelBridge = Boolean(options.allowParallelBridge);
  const workingB = allowAngleSnap ? snapWallBToCleanAngleIfClose(wallA, wallB, 3.5).wall : wallB;

  const a = getWallEndpoints2D(wallA);
  const b = getWallEndpoints2D(workingB);

  const P = intersectLines2D(a.center, a.dir, b.center, b.dir);

  // --- KASUS 1: Dinding Tidak Sejajar (L-Corner Miter atau T-Junction Flush) ---
  if (P) {
    const t = projectWorldOntoWallAxis(a, P);
    const s = projectWorldOntoWallAxis(b, P);

    const distToNearestEndA = Math.min(Math.abs(t - -a.length / 2), Math.abs(t - a.length / 2));
    const distToNearestEndB = Math.min(Math.abs(s - -b.length / 2), Math.abs(s - b.length / 2));
    if (distToNearestEndA > maxReach || distToNearestEndB > maxReach) {
      return { ok: false, reason: `Titik perpotongan kedua dinding terlalu jauh (>${maxReach}m).` };
    }

    const halfA = a.length / 2;
    const halfB = b.length / 2;
    const nearEndA = Math.abs(t + halfA) <= Math.abs(t - halfA) ? 'start' : 'end';
    const nearEndB = Math.abs(s + halfB) <= Math.abs(s - halfB) ? 'start' : 'end';

    const isEndLockedElsewhere = (wallId, endName) => {
      const lp = lockedEnds.get(`${wallId}:${endName}`);
      if (!lp) return false;
      return Math.hypot(lp.x - P.x, lp.z - P.z) > 0.16;
    };

    const lockedNearA = isEndLockedElsewhere(wallA.id, nearEndA);
    const lockedNearB = isEndLockedElsewhere(wallB.id, nearEndB);

    // T-Junction jika P jelas berada di dalam badan dinding (bukan sekadar overshoot kecil) ATAU ujung terdekat sudah terkunci ke sudut lain
    const tMarginA = Math.min(0.85, Math.max(0.24, a.length * 0.22));
    const tMarginB = Math.min(0.85, Math.max(0.24, b.length * 0.22));
    const strictlyInsideA =
      Math.abs(t) < halfA - tMarginA || (Math.abs(t) < halfA - 0.15 && lockedNearA);
    const strictlyInsideB =
      Math.abs(s) < halfB - tMarginB || (Math.abs(s) < halfB - 0.15 && lockedNearB);

    // --- SUBKASUS 1A: T-JUNCTION (Hanya ujung Wall B yang bergerak rata ke muka Wall A) ---
    if (strictlyInsideA && !strictlyInsideB) {
      const useEndB = lockedNearB ? (nearEndB === 'start' ? 'end' : 'start') : nearEndB;
      if (isEndLockedElsewhere(wallB.id, useEndB)) {
        return { ok: false, reason: 'Kedua ujung dinding B sudah terikat ke sudut lain.' };
      }
      const adjB = adjustWallAlongAxis(workingB, s, 0, useEndB);
      if (!adjB) return { ok: false, reason: 'Panjang dinding B tidak mencukupi untuk T-Junction.' };

      const wallBTrim = { ...workingB, ...adjB.patch };
      const b2 = getWallEndpoints2D(wallBTrim);
      const dB = adjB.movedEnd === 'start' ? b2.dir : { x: -b2.dir.x, z: -b2.dir.z };
      const sideSignA = a.normal.x * dB.x + a.normal.z * dB.z >= 0 ? 1 : -1;
      const hdA = a.thickness / 2;
      const hdB = b2.thickness / 2;
      const facePtA = { x: P.x + a.normal.x * sideSignA * hdA, z: P.z + a.normal.z * sideSignA * hdA };

      const hitFront = intersectLines2D(
        { x: P.x + b2.normal.x * hdB, z: P.z + b2.normal.z * hdB },
        b2.dir,
        facePtA,
        a.dir
      );
      const hitBack = intersectLines2D(
        { x: P.x - b2.normal.x * hdB, z: P.z - b2.normal.z * hdB },
        b2.dir,
        facePtA,
        a.dir
      );

      const baseX = adjB.movedEnd === 'start' ? -b2.length / 2 : b2.length / 2;
      const df = hitFront ? Number((projectWorldOntoWallAxis(b2, hitFront) - baseX).toFixed(4)) : 0;
      const db = hitBack ? Number((projectWorldOntoWallAxis(b2, hitBack) - baseX).toFixed(4)) : 0;

      const nextMiterB = {
        ...(workingB.miterEnds || {}),
        ...(adjB.movedEnd === 'start' ? { startFront: df, startBack: db } : { endFront: df, endBack: db }),
      };

      const dotCos = Math.max(-1, Math.min(1, Math.abs(a.dir.x * dB.x + a.dir.z * dB.z)));
      const angleDeg = Number((90 - (Math.acos(dotCos) * 180) / Math.PI).toFixed(1));

      return {
        ok: true,
        joinType: 'T-Junction Flush',
        angleDeg: angleDeg || 90,
        cornerPoint: P,
        updates: [
          {
            id: wallB.id,
            movedEnd: adjB.movedEnd,
            patch: {
              ...adjB.patch,
              rotation: [...workingB.rotation],
              miterEnds: nextMiterB,
            },
            hostedOffsetDelta: adjB.hostedOffsetDelta,
          },
        ],
        newWall: null,
      };
    }

    // --- SUBKASUS 1B: T-JUNCTION (Hanya ujung Wall A yang bergerak rata ke muka Wall B) ---
    if (strictlyInsideB && !strictlyInsideA) {
      return computePerfectMiterWallJoin(workingB, wallA, {
        ...options,
        snapCleanAngles: false,
      });
    }

    // --- SUBKASUS 1C: PERFECT L-CORNER MITER (0 GAP, 0 OVERLAP, EXACT DEGREE!) ---
    const useEndA = lockedNearA ? (nearEndA === 'start' ? 'end' : 'start') : nearEndA;
    const useEndB = lockedNearB ? (nearEndB === 'start' ? 'end' : 'start') : nearEndB;
    if (isEndLockedElsewhere(wallA.id, useEndA) || isEndLockedElsewhere(wallB.id, useEndB)) {
      return { ok: false, reason: 'Ujung dinding sudah terhubung ke sudut lain.' };
    }

    const adjA = adjustWallAlongAxis(wallA, t, 0, useEndA);
    const adjB = adjustWallAlongAxis(workingB, s, 0, useEndB);
    if (!adjA || !adjB) {
      return { ok: false, reason: 'Perpotongan berada di belakang ujung dinding yang terkunci.' };
    }

    const wallATrim = { ...wallA, ...adjA.patch };
    const wallBTrim = { ...workingB, ...adjB.patch };
    const a2 = getWallEndpoints2D(wallATrim);
    const b2 = getWallEndpoints2D(wallBTrim);

    const dA = adjA.movedEnd === 'start' ? a2.dir : { x: -a2.dir.x, z: -a2.dir.z };
    const dB = adjB.movedEnd === 'start' ? b2.dir : { x: -b2.dir.x, z: -b2.dir.z };

    const dotDir = Math.max(-1, Math.min(1, dA.x * dB.x + dA.z * dB.z));
    const angleDeg = Number(((Math.acos(dotDir) * 180) / Math.PI).toFixed(1));

    const sInnerA = a2.normal.x * dB.x + a2.normal.z * dB.z >= 0 ? 1 : -1;
    const sOuterA = -sInnerA;
    const sInnerB = b2.normal.x * dA.x + b2.normal.z * dA.z >= 0 ? 1 : -1;
    const sOuterB = -sInnerB;

    const hdA = a2.thickness / 2;
    const hdB = b2.thickness / 2;

    const Q_outer = intersectLines2D(
      { x: P.x + a2.normal.x * sOuterA * hdA, z: P.z + a2.normal.z * sOuterA * hdA },
      a2.dir,
      { x: P.x + b2.normal.x * sOuterB * hdB, z: P.z + b2.normal.z * sOuterB * hdB },
      b2.dir
    );
    const Q_inner = intersectLines2D(
      { x: P.x + a2.normal.x * sInnerA * hdA, z: P.z + a2.normal.z * sInnerA * hdA },
      a2.dir,
      { x: P.x + b2.normal.x * sInnerB * hdB, z: P.z + b2.normal.z * sInnerB * hdB },
      b2.dir
    );

    const computeEndDeltas = (wInfo, movedEnd, sInner) => {
      if (!Q_outer || !Q_inner) return { df: 0, db: 0 };
      const baseX = movedEnd === 'start' ? -wInfo.length / 2 : wInfo.length / 2;
      const xIn = Number((projectWorldOntoWallAxis(wInfo, Q_inner) - baseX).toFixed(4));
      const xOut = Number((projectWorldOntoWallAxis(wInfo, Q_outer) - baseX).toFixed(4));
      return sInner === 1 ? { df: xIn, db: xOut } : { df: xOut, db: xIn };
    };

    const mA = computeEndDeltas(a2, adjA.movedEnd, sInnerA);
    const mB = computeEndDeltas(b2, adjB.movedEnd, sInnerB);

    const nextMiterA = {
      ...(wallA.miterEnds || {}),
      ...(adjA.movedEnd === 'start'
        ? { startFront: mA.df, startBack: mA.db }
        : { endFront: mA.df, endBack: mA.db }),
    };
    const nextMiterB = {
      ...(workingB.miterEnds || {}),
      ...(adjB.movedEnd === 'start'
        ? { startFront: mB.df, startBack: mB.db }
        : { endFront: mB.df, endBack: mB.db }),
    };

    return {
      ok: true,
      joinType: `Miter Corner ${angleDeg}°`,
      angleDeg,
      cornerPoint: P,
      outerCorner: Q_outer,
      innerCorner: Q_inner,
      updates: [
        {
          id: wallA.id,
          movedEnd: adjA.movedEnd,
          patch: {
            ...adjA.patch,
            miterEnds: nextMiterA,
          },
          hostedOffsetDelta: adjA.hostedOffsetDelta,
        },
        {
          id: wallB.id,
          movedEnd: adjB.movedEnd,
          patch: {
            ...adjB.patch,
            rotation: [...workingB.rotation],
            miterEnds: nextMiterB,
          },
          hostedOffsetDelta: adjB.hostedOffsetDelta,
        },
      ],
      newWall: null,
    };
  }

  // --- KASUS 2: Dinding Sejajar (Collinear Extend atau Parallel Bridge Wall) ---
  const dx = b.center.x - a.center.x;
  const dz = b.center.z - a.center.z;
  const perpDist = Math.abs(dx * -a.dir.z + dz * a.dir.x);

  const pairs = [
    { pA: a.start, pB: b.start, endA: 'start', endB: 'start' },
    { pA: a.start, pB: b.end, endA: 'start', endB: 'end' },
    { pA: a.end, pB: b.start, endA: 'end', endB: 'start' },
    { pA: a.end, pB: b.end, endA: 'end', endB: 'end' },
  ];
  let bestPair = pairs[0];
  let minDistSq = Infinity;
  for (const pair of pairs) {
    const ddx = pair.pB.x - pair.pA.x;
    const ddz = pair.pB.z - pair.pA.z;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 < minDistSq) {
      minDistSq = d2;
      bestPair = pair;
    }
  }
  const gapDist = Math.sqrt(minDistSq);

  if (perpDist < 0.45) {
    if (gapDist < 0.03) {
      return { ok: true, joinType: 'Collinear Flush', angleDeg: 180, cornerPoint: bestPair.pB, updates: [], newWall: null };
    }
    const targetT = projectWorldOntoWallAxis(a, bestPair.pB);
    const adjA = adjustWallAlongAxis(wallA, targetT, 0, bestPair.endA);
    if (!adjA) return { ok: false, reason: 'Dinding segaris sudah saling menumpuk.' };
    const cleanMiterA = {
      ...(wallA.miterEnds || {}),
      ...(adjA.movedEnd === 'start' ? { startFront: 0, startBack: 0 } : { endFront: 0, endBack: 0 }),
    };
    return {
      ok: true,
      joinType: 'Collinear Extend',
      angleDeg: 180,
      cornerPoint: bestPair.pB,
      updates: [{ id: wallA.id, ...adjA, patch: { ...adjA.patch, miterEnds: cleanMiterA } }],
      newWall: null,
    };
  }

  // Parallel Bridge Wall untuk 2 dinding sejajar terpisah -> sambungkan kedua ujung terdekat!
  if (allowParallelBridge && gapDist >= 0.25 && gapDist <= 30) {
    const bridgeX = (bestPair.pA.x + bestPair.pB.x) / 2;
    const bridgeZ = (bestPair.pA.z + bestPair.pB.z) / 2;
    const bdx = bestPair.pB.x - bestPair.pA.x;
    const bdz = bestPair.pB.z - bestPair.pA.z;
    const bridgeRotY = Math.atan2(-bdz, bdx);

    const bridgeWall = {
      id: `el-wall-bridge-${Date.now().toString().slice(-4)}`,
      type: 'wall',
      name: 'Dinding Penghubung',
      levelId: wallA.levelId,
      position: [Number(bridgeX.toFixed(4)), wallA.position[1], Number(bridgeZ.toFixed(4))],
      dimensions: [Number(gapDist.toFixed(4)), wallA.dimensions[1], wallA.dimensions[2]],
      rotation: [0, Number(bridgeRotY.toFixed(6)), 0],
      material: wallA.material,
      wallStyle: wallA.wallStyle === 'curtain_glass' ? 'curtain_glass' : 'straight',
      ...(wallA.wallStyle === 'curtain_glass'
        ? {
            glassWallSystem: wallA.glassWallSystem || 'mullion_transom',
            aluminumFinish: wallA.aluminumFinish || 'black_anodized',
            glassTint: wallA.glassTint || 'clear',
          }
        : {}),
      hostId: null,
    };

    return {
      ok: true,
      joinType: 'Parallel Bridge',
      angleDeg: 90,
      cornerPoint: bestPair.pA,
      updates: [],
      newWall: bridgeWall,
    };
  }

  return { ok: false, reason: 'Kedua dinding sejajar dan terpisah cukup jauh.' };
}

export function computeWallJoin(wallA, wallB) {
  return computePerfectMiterWallJoin(wallA, wallB, { allowParallelBridge: true });
}

/**
 * Menyelesaikan penyambungan sudut sempurna (Corner-to-Corner Miter) untuk 2, 3, 4, hingga N dinding terpilih!
 * Mendukung L-Corner, T-Junction, Collinear Extend, Loop Tertutup (Segitiga/Kotak/Poligon), & Parallel Bridge.
 */
export function solveMultiWallCornerJoins(selectedWallIds, allElements) {
  const idSet = new Set(selectedWallIds);
  let working = JSON.parse(JSON.stringify(allElements));
  const targetWalls = working.filter((e) => idSet.has(e.id) && e.type === 'wall' && !isCurvedWall(e));
  if (targetWalls.length < 2) {
    return { ok: false, elements: allElements, angles: [], joinCount: 0, createdWallIds: [] };
  }

  const candidatePairs = [];
  for (let i = 0; i < targetWalls.length; i++) {
    for (let j = i + 1; j < targetWalls.length; j++) {
      const wA = targetWalls[i];
      const wB = targetWalls[j];
      // Izinkan penyambungan pada level yang sama ATAU elevasi Y yang sama
      if (wA.levelId !== wB.levelId && Math.abs((wA.position?.[1] ?? 0) - (wB.position?.[1] ?? 0)) > 1.2) {
        continue;
      }

      const a = getWallEndpoints2D(wA);
      const b = getWallEndpoints2D(wB);
      const P = intersectLines2D(a.center, a.dir, b.center, b.dir);
      if (!P) {
        const dx = b.center.x - a.center.x;
        const dz = b.center.z - a.center.z;
        const perp = Math.abs(dx * -a.dir.z + dz * a.dir.x);
        const minGap = Math.min(
          Math.hypot(a.start.x - b.start.x, a.start.z - b.start.z),
          Math.hypot(a.start.x - b.end.x, a.start.z - b.end.z),
          Math.hypot(a.end.x - b.start.x, a.end.z - b.start.z),
          Math.hypot(a.end.x - b.end.x, a.end.z - b.end.z)
        );
        if (perp < 0.45 && minGap <= 35) {
          candidatePairs.push({ idA: wA.id, idB: wB.id, score: minGap + 0.05 });
        } else if (targetWalls.length === 2 && minGap <= 30) {
          candidatePairs.push({ idA: wA.id, idB: wB.id, score: 100 + minGap });
        }
        continue;
      }

      const t = projectWorldOntoWallAxis(a, P);
      const s = projectWorldOntoWallAxis(b, P);
      const dA = Math.min(Math.abs(t + a.length / 2), Math.abs(t - a.length / 2));
      const dB = Math.min(Math.abs(s + b.length / 2), Math.abs(s - b.length / 2));
      if (dA <= 35 && dB <= 35) {
        candidatePairs.push({ idA: wA.id, idB: wB.id, score: dA + dB });
      }
    }
  }

  candidatePairs.sort((p1, p2) => p1.score - p2.score);

  const lockedEnds = new Map(); // `${wallId}:${'start'|'end'}` -> { x, z }
  const lockedRotations = new Set();
  const joinedAngles = [];
  const createdWallIds = [];
  let joinCount = 0;

  for (const pair of candidatePairs) {
    const wA = working.find((e) => e.id === pair.idA);
    const wB = working.find((e) => e.id === pair.idB);
    if (!wA || !wB) continue;

    const canSnapB = !lockedRotations.has(wB.id);
    const res = computePerfectMiterWallJoin(wA, wB, {
      snapCleanAngles: canSnapB,
      maxReach: 35,
      lockedEnds,
      allowParallelBridge: targetWalls.length === 2,
    });
    if (!res.ok) continue;

    // Jika menghasilkan Bridge Wall (2 dinding sejajar), tambahkan dan langsung rapikan kedua sudutnya!
    if (res.newWall) {
      working.push(res.newWall);
      createdWallIds.push(res.newWall.id);
      const miter1 = computePerfectMiterWallJoin(wA, res.newWall, { snapCleanAngles: false, maxReach: 10 });
      if (miter1.ok) {
        const m1Map = new Map(miter1.updates.map((u) => [u.id, u]));
        working = working.map((el) => (m1Map.has(el.id) ? { ...el, ...m1Map.get(el.id).patch } : el));
      }
      const wBNow = working.find((e) => e.id === wB.id);
      const brNow = working.find((e) => e.id === res.newWall.id);
      const miter2 = computePerfectMiterWallJoin(wBNow, brNow, { snapCleanAngles: false, maxReach: 10 });
      if (miter2.ok) {
        const m2Map = new Map(miter2.updates.map((u) => [u.id, u]));
        working = working.map((el) => (m2Map.has(el.id) ? { ...el, ...m2Map.get(el.id).patch } : el));
      }
      joinedAngles.push(90, 90);
      joinCount += 2;
      continue;
    }

    const updateMap = new Map((res.updates || []).map((u) => [u.id, u]));
    working = working.map((el) => {
      if (updateMap.has(el.id)) {
        const u = updateMap.get(el.id);
        if (u.movedEnd && res.cornerPoint) {
          lockedEnds.set(`${el.id}:${u.movedEnd}`, { x: res.cornerPoint.x, z: res.cornerPoint.z });
        }
        lockedRotations.add(el.id);
        return { ...el, ...u.patch };
      }
      if (el.hostId && updateMap.has(el.hostId)) {
        const delta = updateMap.get(el.hostId).hostedOffsetDelta || 0;
        if (Math.abs(delta) > 0.0001) {
          return {
            ...el,
            offsetAlongWall: Number(((el.offsetAlongWall || 0) + delta).toFixed(4)),
          };
        }
      }
      return el;
    });

    if (res.angleDeg !== undefined) joinedAngles.push(res.angleDeg);
    joinCount++;
  }

  return {
    ok: joinCount > 0,
    elements: working,
    angles: joinedAngles,
    joinCount,
    createdWallIds,
  };
}

/**
 * Miter aman KHUSUS untuk 2 segmen dinding berurutan pada rantai penarikan (`Wall` / `Kaca`)
 * yang bertemu di titik bersama (tidak pernah memotong/menghancurkan dinding yang tumpang tindih!).
 */
export function miterConsecutiveChainWalls(wallPrevId, wallNewId, sharedPoint, allElements) {
  const wPrev = allElements.find((e) => e.id === wallPrevId && e.type === 'wall' && !isCurvedWall(e));
  const wNew = allElements.find((e) => e.id === wallNewId && e.type === 'wall' && !isCurvedWall(e));
  if (!wPrev || !wNew || !sharedPoint) return allElements;

  const a = getWallEndpoints2D(wPrev);
  const b = getWallEndpoints2D(wNew);
  const P = intersectLines2D(a.center, a.dir, b.center, b.dir);
  if (!P) return allElements;
  // Pastikan titik temu benar-benar berada dekat titik sambung rantai (bukan jauh/tumpang tindih!)
  if (Math.hypot(P.x - sharedPoint.x, P.z - sharedPoint.z) > 0.45) return allElements;

  const dotAbs = Math.abs(a.dir.x * b.dir.x + a.dir.z * b.dir.z);
  if (dotAbs > 0.95) return allElements; // sejajar/hampir sejajar -> biarkan utuh

  const res = computePerfectMiterWallJoin(wPrev, wNew, { snapCleanAngles: false, maxReach: 1.0 });
  if (!res.ok) return allElements;

  const updateMap = new Map((res.updates || []).map((u) => [u.id, u]));
  return allElements.map((el) => {
    if (updateMap.has(el.id)) return { ...el, ...updateMap.get(el.id).patch };
    return el;
  });
}

/**
 * Mencari titik snap magnetik terbaik pada bidang XZ untuk penarikan Wall tersambung.
 * v28.1: Tidak pernah menarik titik ke-2 kembali ke titik awal (`excludePoint`),
 * dan radius snap lebih presisi agar dinding bebas dibuat di area manapun termasuk saat tumpang tindih!
 */
export function findWallSnapPoint(
  rawPoint,
  elements,
  activeLevel,
  chainPoints = [],
  snapStep = 0.25,
  directWall = null,
  excludePoint = null
) {
  const rx = rawPoint.x;
  const rz = rawPoint.z;
  const levelWalls = elements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);

  const ENDPOINT_SNAP_RADIUS = 0.36;
  const EDGE_SNAP_RADIUS = 0.24;

  const isExcluded = (px, pz) =>
    Boolean(excludePoint && Math.hypot(px - excludePoint.x, pz - excludePoint.z) < 0.14);

  let bestEndpoint = null;
  let bestEpDist = ENDPOINT_SNAP_RADIUS;

  for (const wall of levelWalls) {
    const info = getWallEndpoints2D(wall);
    for (const ep of [info.start, info.end]) {
      if (isExcluded(ep.x, ep.z)) continue;
      const dist = Math.hypot(rx - ep.x, rz - ep.z);
      if (dist < bestEpDist) {
        bestEpDist = dist;
        bestEndpoint = {
          x: Number(ep.x.toFixed(3)),
          z: Number(ep.z.toFixed(3)),
          snapped: true,
          snapType: 'wall-endpoint',
          snappedWall: wall,
        };
      }
    }
  }

  for (let i = 0; i < chainPoints.length - 1; i++) {
    const cp = chainPoints[i];
    if (isExcluded(cp.x, cp.z)) continue;
    const dist = Math.hypot(rx - cp.x, rz - cp.z);
    if (dist < bestEpDist) {
      bestEpDist = dist;
      bestEndpoint = {
        x: Number(cp.x.toFixed(3)),
        z: Number(cp.z.toFixed(3)),
        snapped: true,
        snapType: 'chain-point',
        snappedWall: null,
      };
    }
  }

  if (bestEndpoint) return bestEndpoint;

  let bestEdge = null;
  let bestEdgeDist = directWall ? 0.3 : EDGE_SNAP_RADIUS;
  const candidateWalls = directWall
    ? [directWall, ...levelWalls.filter((w) => w.id !== directWall.id)]
    : levelWalls;

  for (const wall of candidateWalls) {
    const info = getWallEndpoints2D(wall);
    const halfL = info.length / 2;
    const vx = rx - info.center.x;
    const vz = rz - info.center.z;
    const projT = Math.max(-halfL, Math.min(halfL, vx * info.dir.x + vz * info.dir.z));
    const px = info.center.x + info.dir.x * projT;
    const pz = info.center.z + info.dir.z * projT;
    if (isExcluded(px, pz)) continue;
    const dist = Math.hypot(rx - px, rz - pz);

    if (dist < bestEdgeDist) {
      bestEdgeDist = dist;
      bestEdge = {
        x: Number(px.toFixed(3)),
        z: Number(pz.toFixed(3)),
        snapped: true,
        snapType: 'wall-body',
        snappedWall: wall,
      };
    }
  }

  if (bestEdge) return bestEdge;

  const gx = Math.round(rx / snapStep) * snapStep;
  const gz = Math.round(rz / snapStep) * snapStep;
  return {
    x: Number(gx.toFixed(3)),
    z: Number(gz.toFixed(3)),
    snapped: false,
    snapType: 'grid',
    snappedWall: null,
  };
}

export function getMainBuildingWallSpec(elements, activeLevel, snappedWall = null) {
  if (snappedWall && snappedWall.type === 'wall') {
    return {
      material: snappedWall.material || 'brick',
      height: snappedWall.dimensions[1] || 3.5,
      depth: snappedWall.dimensions[2] || 0.2,
      sourceWallId: snappedWall.id,
      sourceWallName: snappedWall.name,
    };
  }

  const levelWalls = elements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
  const allWalls = levelWalls.length > 0 ? levelWalls : elements.filter((e) => e.type === 'wall');

  if (allWalls.length > 0) {
    const primary = [...allWalls].sort((a, b) => (b.dimensions[0] || 0) - (a.dimensions[0] || 0))[0];
    return {
      material: primary.material || 'brick',
      height: primary.dimensions[1] || 3.5,
      depth: primary.dimensions[2] || 0.2,
      sourceWallId: primary.id,
      sourceWallName: primary.name,
    };
  }

  return {
    material: 'brick',
    height: 3.5,
    depth: 0.2,
    sourceWallId: null,
    sourceWallName: null,
  };
}

export function createWallSegmentFromPoints({
  p1,
  p2,
  wallSpec,
  levelId,
  levelElevation,
  id,
  name,
}) {
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const rawDist = Math.hypot(dx, dz);
  if (rawDist < 0.1) return null;

  const height = wallSpec?.height || 3.5;
  const depth = wallSpec?.depth || 0.2;
  const material = wallSpec?.material || 'brick';

  const rotY = Math.atan2(-dz, dx);
  const cx = (p1.x + p2.x) / 2;
  const cz = (p1.z + p2.z) / 2;
  const cy = levelElevation + height / 2;

  return {
    id,
    type: 'wall',
    name,
    levelId,
    position: [Number(cx.toFixed(4)), Number(cy.toFixed(4)), Number(cz.toFixed(4))],
    dimensions: [Number(rawDist.toFixed(4)), Number(height.toFixed(4)), Number(depth.toFixed(4))],
    rotation: [0, Number(rotY.toFixed(6)), 0],
    material,
    hostId: null,
  };
}
