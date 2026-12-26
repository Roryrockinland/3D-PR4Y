import * as THREE from 'three';
import { computeWallJoin } from './wallGeometry';
import { applyOrthoAndAlignPoint } from './alignEngine';
import {
  getRoofLocalCorners,
  getRoofWorldCorners,
  roofLocalToWorldXZ,
  worldToRoofLocalXZ,
  getDominantAngleFromWalls,
  normalizeRoofFromWorldCorners,
  computeRoomRoofAtPoint,
  computeRoofFootprintArea,
  computeRoofJoin,
  snapRoofCornersToWalls,
  getMinimumRoofBaseElevation,
} from './roofGeometry';

export const POLYGON_TYPES = ['roof', 'floor', 'ceiling', 'room'];
export const LINEAR_TYPES = ['wall', 'beam', 'pipe', 'duct'];
export const BOX_RESIZE_TYPES = ['column', 'foundation', 'family', 'glbmodel', 'stair', 'pool'];
export const HOSTED_OPENING_TYPES = ['door', 'window'];

export function isPolygonElement(type) {
  return POLYGON_TYPES.includes(type);
}

export function isLinearElement(type) {
  return LINEAR_TYPES.includes(type);
}

export function isBoxResizeElement(type) {
  return BOX_RESIZE_TYPES.includes(type);
}

export function isHostedOpeningElement(type) {
  return HOSTED_OPENING_TYPES.includes(type);
}

/**
 * Membangun geometri 3D prisma solid untuk Floor, Ceiling, & Room dengan 4 titik sudut kustom
 * sehingga pelat lantai / plafon / zona ruangan dapat mengikuti sudut tembok miring atau trapesium.
 */
export function buildCustomQuadPrismGeometry(width, height, depth, corners = null) {
  const hw = width / 2;
  const hh = Math.max(0.02, height) / 2;
  const hd = depth / 2;

  const cs =
    Array.isArray(corners) && corners.length === 4
      ? corners
      : [
          [-hw, hd],
          [hw, hd],
          [hw, -hd],
          [-hw, -hd],
        ];

  const [c0, c1, c2, c3] = cs; // FL, FR, BR, BL
  const B0 = [c0[0], -hh, c0[1]];
  const B1 = [c1[0], -hh, c1[1]];
  const B2 = [c2[0], -hh, c2[1]];
  const B3 = [c3[0], -hh, c3[1]];
  const T0 = [c0[0], hh, c0[1]];
  const T1 = [c1[0], hh, c1[1]];
  const T2 = [c2[0], hh, c2[1]];
  const T3 = [c3[0], hh, c3[1]];

  const positions = [];
  const uvs = [];
  const uvScale = 0.25;

  const pushV = (v) => {
    positions.push(v[0], v[1], v[2]);
    uvs.push(v[0] * uvScale + 0.5, v[2] * uvScale + 0.5);
  };
  const pushTri = (a, b, c) => {
    pushV(a);
    pushV(b);
    pushV(c);
  };
  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  // Top face (+Y)
  pushQuad(T0, T1, T2, T3);
  // Bottom face (-Y)
  pushQuad(B0, B3, B2, B1);
  // 4 Side faces
  pushQuad(B0, B1, T1, T0);
  pushQuad(B1, B2, T2, T1);
  pushQuad(B2, B3, T3, T2);
  pushQuad(B3, B0, T0, T3);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

export function getElementLocalCorners(el) {
  return getRoofLocalCorners(el);
}

export function getElementWorldCorners(el) {
  return getRoofWorldCorners(el);
}

/**
 * Titik snap magnetik universal untuk penggeseran titik sudut/ujung/sisi elemen apa pun.
 */
export function findUniversalSnapPoint(rawPoint, excludeId, allElements, snapStep = 0.25) {
  const rx = rawPoint.x;
  const rz = rawPoint.z;
  const CORNER_RADIUS = 0.5;
  const EDGE_RADIUS = 0.38;

  let best = null;
  let bestDist = CORNER_RADIUS;

  const walls = allElements.filter((e) => e.type === 'wall' && e.id !== excludeId);
  for (const w of walls) {
    const [ww, , wd] = w.dimensions;
    const [wx, , wz] = w.position;
    const rot = w.rotation?.[1] || 0;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const ux = cos;
    const uz = -sin;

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

  // Snap juga ke sudut elemen struktur/poligon lain (kolom, lantai, atap)
  for (const other of allElements) {
    if (other.id === excludeId || other.hostId || other.type === 'wall') continue;
    if (other.type === 'roof' || other.type === 'floor' || other.type === 'column') {
      const pts =
        other.type === 'column'
          ? [{ x: other.position[0], z: other.position[2] }]
          : getElementWorldCorners(other);
      for (const p of pts) {
        const d = Math.hypot(rx - p.x, rz - p.z);
        if (d < bestDist) {
          bestDist = d;
          best = { x: Number(p.x.toFixed(3)), z: Number(p.z.toFixed(3)), snapped: true, label: other.name };
        }
      }
    }
  }

  if (best) return best;

  // Cek garis badan dinding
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

  return {
    x: Number((Math.round(rx / snapStep) * snapStep).toFixed(3)),
    z: Number((Math.round(rz / snapStep) * snapStep).toFixed(3)),
    snapped: false,
    label: null,
  };
}

/**
 * Normalisasi 4 titik sudut dunia untuk Floor / Ceiling / Room (mempertahankan elevasi Y aslinya).
 */
function normalizePlanarElementFromWorldCorners(el, worldCorners) {
  const cx = worldCorners.reduce((s, p) => s + p.x, 0) / 4;
  const cz = worldCorners.reduce((s, p) => s + p.z, 0) / 4;

  const temp = {
    ...el,
    position: [Number(cx.toFixed(3)), el.position[1], Number(cz.toFixed(3))],
  };

  const localCorners = worldCorners.map((p) => {
    const [lx, lz] = worldToRoofLocalXZ(p.x, p.z, temp);
    return [Number(lx.toFixed(3)), Number(lz.toFixed(3))];
  });

  const xs = localCorners.map((c) => c[0]);
  const zs = localCorners.map((c) => c[1]);
  const newW = Math.max(0.5, Number((Math.max(...xs) - Math.min(...xs)).toFixed(3)));
  const newD = Math.max(0.5, Number((Math.max(...zs) - Math.min(...zs)).toFixed(3)));

  return {
    position: temp.position,
    dimensions: [newW, el.dimensions[1], newD],
    corners: localCorners,
  };
}

/**
 * Mesin Universal Handle Drag untuk SEMUA tipe elemen BIM:
 * - corner       : geser sudut (poligon bebas untuk roof/floor/ceiling/room; resize W×D untuk box/column/family/glb)
 * - edge         : geser tengah sisi masuk/keluar untuk mengecilkan/membesarkan
 * - endpoint     : tarik ujung Start/End elemen linear (wall, beam, pipe, duct) -> stretch + rotate + snap!
 * - thickness    : tarik sisi elemen linear untuk ubah ketebalan (depth)
 * - rotate       : putar & align sudut elemen (auto-snap sejajar tembok)
 * - height       : tarik atas 3D secara vertikal untuk ubah tinggi/ketebalan Y
 * - openingWidth : tarik tepi kiri/kanan pintu/jendela untuk ubah lebar bukaan
 * - openingHeight: tarik atas pintu/jendela untuk ubah tinggi bukaan
 * - openingSlide : geser pintu/jendela sepanjang dinding induk (dan sill height untuk jendela)
 */
export function computeElementHandleUpdate(dragState, pointerPoint, allElements, levels = [], fineSnap = false, orthoEnabled = false) {
  const { elementId, elementType, kind, index, startElement, startWorldCorners, startCenter } = dragState;
  const snapStep = fineSnap ? 0.1 : 0.25;

  // --- 0. CROSS-GABLE / INDEPENDENT RIDGE PEAK VERTICAL DRAG (R_in / R_out) ---
  if (kind === 'ridgePeak' && elementType === 'roof') {
    const oldH = startElement.dimensions[1] || 1.6;
    const baseY = startElement.position[1] - oldH / 2;
    const step = fineSnap ? 0.05 : 0.1;
    const rawPeakH = Math.max(0.05, Math.min(6.5, pointerPoint.y - baseY));
    const newPeakH = Number((Math.round(rawPeakH / step) * step).toFixed(2));

    const prevH0 =
      startElement.ridgeHeightStart !== undefined && startElement.ridgeHeightStart !== null
        ? startElement.ridgeHeightStart
        : oldH;
    const prevH1 =
      startElement.ridgeHeightEnd !== undefined && startElement.ridgeHeightEnd !== null
        ? startElement.ridgeHeightEnd
        : oldH;

    const nextH0 = index === 0 ? newPeakH : prevH0;
    const nextH1 = index === 1 ? newPeakH : prevH1;
    const newMaxH = Math.max(0.35, nextH0, nextH1);

    // Hitung ulang valleyExtend otomatis jika puncak sambungan (connectedEnd) yang diubah
    const patch = {
      ridgeHeightStart: nextH0,
      ridgeHeightEnd: nextH1,
      dimensions: [startElement.dimensions[0], Number(newMaxH.toFixed(2)), startElement.dimensions[2]],
      position: [
        startElement.position[0],
        Number((baseY + newMaxH / 2).toFixed(3)),
        startElement.position[2],
      ],
    };

    if (startElement.connectedToRoofId) {
      const parentRoof = allElements.find((e) => e.id === startElement.connectedToRoofId);
      if (parentRoof) {
        const mainH = parentRoof.dimensions[1] || 1.9;
        const mainHalfSpan = Math.min(parentRoof.dimensions[0], parentRoof.dimensions[2]) / 2;
        if (startElement.connectedEnd === 'start') {
          patch.valleyExtendStart = Number(Math.max(0.25, mainHalfSpan * Math.min(1, nextH0 / Math.max(0.25, mainH))).toFixed(2));
        } else if (startElement.connectedEnd === 'end') {
          patch.valleyExtendEnd = Number(Math.max(0.25, mainHalfSpan * Math.min(1, nextH1 / Math.max(0.25, mainH))).toFixed(2));
        }
      }
    }

    const slopeDiff = Math.abs(nextH0 - nextH1);
    return {
      patch,
      guides: [],
      snapLabel: `${index === 0 ? 'Puncak 1' : 'Puncak 2'}: ${newPeakH.toFixed(2)}m${
        slopeDiff > 0.05 ? ' (Kemiringan Logika)' : ' (Rata)'
      }`,
    };
  }
  // --- 1. POLYGON CORNER (Roof, Floor, Ceiling, Room) ---
  if (kind === 'corner' && isPolygonElement(elementType)) {
    const adjCorner = startWorldCorners[(index + 3) % 4];
    const alignedPt = orthoEnabled
      ? applyOrthoAndAlignPoint(pointerPoint, adjCorner, allElements, [elementId], {
          orthoEnabled: true,
          alignThreshold: 0.45,
          gridStep: snapStep,
        })
      : null;
    const targetPt = alignedPt ? { x: alignedPt.x, z: alignedPt.z } : pointerPoint;
    const snap = alignedPt
      ? { x: alignedPt.x, z: alignedPt.z, snapped: Boolean(alignedPt.alignedLabel), label: alignedPt.alignedLabel }
      : findUniversalSnapPoint(targetPt, elementId, allElements, snapStep);
    const updatedCorners = startWorldCorners.map((p, i) =>
      i === index ? { x: snap.x, z: snap.z } : { ...p }
    );

    const prevC = updatedCorners[(index + 3) % 4];
    const nextC = updatedCorners[(index + 1) % 4];
    const oppC = updatedCorners[(index + 2) % 4];
    const movedC = updatedCorners[index];
    if (
      Math.hypot(movedC.x - prevC.x, movedC.z - prevC.z) < 0.45 ||
      Math.hypot(movedC.x - nextC.x, movedC.z - nextC.z) < 0.45 ||
      Math.hypot(movedC.x - oppC.x, movedC.z - oppC.z) < 0.6
    ) {
      return null;
    }

    const patch =
      elementType === 'roof'
        ? normalizeRoofFromWorldCorners(startElement, updatedCorners, allElements, levels)
        : normalizePlanarElementFromWorldCorners(startElement, updatedCorners);

    return {
      patch,
      guides: alignedPt?.guides || [],
      snapLabel: snap.snapped ? `Snap: ${snap.label}` : `${patch.dimensions[0]}m × ${patch.dimensions[2]}m`,
    };
  }

  // --- 2. BOX CORNER RESIZE (Column, Foundation, Family, GLBModel) ---
  if (kind === 'corner' && isBoxResizeElement(elementType)) {
    const snap = findUniversalSnapPoint(pointerPoint, elementId, allElements, fineSnap ? 0.05 : 0.1);
    const oppWorld = startWorldCorners[(index + 2) % 4];
    const [oppLx, oppLz] = worldToRoofLocalXZ(oppWorld.x, oppWorld.z, startElement);
    const [newLx, newLz] = worldToRoofLocalXZ(snap.x, snap.z, startElement);

    const minSize = elementType === 'column' ? 0.2 : 0.4;
    const newW = Math.max(minSize, Number(Math.abs(newLx - oppLx).toFixed(3)));
    const newD = Math.max(minSize, Number(Math.abs(newLz - oppLz).toFixed(3)));

    const signX = newLx >= oppLx ? 1 : -1;
    const signZ = newLz >= oppLz ? 1 : -1;
    const midLx = oppLx + (signX * newW) / 2;
    const midLz = oppLz + (signZ * newD) / 2;
    const newWorldCenter = roofLocalToWorldXZ(midLx, midLz, startElement);

    return {
      patch: {
        position: [Number(newWorldCenter.x.toFixed(3)), startElement.position[1], Number(newWorldCenter.z.toFixed(3))],
        dimensions: [newW, startElement.dimensions[1], newD],
      },
      snapLabel: `${newW.toFixed(2)}m × ${newD.toFixed(2)}m`,
    };
  }

  // --- 3. EDGE RESIZE (Polygon OR Box elements) ---
  if (kind === 'edge') {
    const i1 = index;
    const i2 = (index + 1) % 4;
    const p1 = startWorldCorners[i1];
    const p2 = startWorldCorners[i2];
    const opp1 = startWorldCorners[(index + 2) % 4];
    const opp2 = startWorldCorners[(index + 3) % 4];

    const edx = p2.x - p1.x;
    const edz = p2.z - p1.z;
    const eLen = Math.hypot(edx, edz) || 1;
    const centerX = startWorldCorners.reduce((s, p) => s + p.x, 0) / 4;
    const centerZ = startWorldCorners.reduce((s, p) => s + p.z, 0) / 4;
    const midX = (p1.x + p2.x) / 2;
    const midZ = (p1.z + p2.z) / 2;

    let nx = -edz / eLen;
    let nz = edx / eLen;
    if ((midX - centerX) * nx + (midZ - centerZ) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }

    const snap = findUniversalSnapPoint(pointerPoint, elementId, allElements, snapStep);
    const delta = (snap.x - midX) * nx + (snap.z - midZ) * nz;

    const oppMidX = (opp1.x + opp2.x) / 2;
    const oppMidZ = (opp1.z + opp2.z) / 2;
    const origSpan = (midX - oppMidX) * nx + (midZ - oppMidZ) * nz;
    const minSpan = elementType === 'column' ? 0.2 : 0.6;
    const clampedDelta = Math.max(-(origSpan - minSpan), delta);

    const updatedCorners = startWorldCorners.map((p, idx) =>
      idx === i1 || idx === i2
        ? { x: p.x + nx * clampedDelta, z: p.z + nz * clampedDelta }
        : { ...p }
    );

    if (elementType === 'roof') {
      const patch = normalizeRoofFromWorldCorners(startElement, updatedCorners, allElements, levels);
      return {
        patch,
        snapLabel: snap.snapped ? `Snap: ${snap.label}` : `${patch.dimensions[0]}m × ${patch.dimensions[2]}m`,
      };
    }

    if (isPolygonElement(elementType)) {
      const patch = normalizePlanarElementFromWorldCorners(startElement, updatedCorners);
      return {
        patch,
        snapLabel: snap.snapped ? `Snap: ${snap.label}` : `${patch.dimensions[0]}m × ${patch.dimensions[2]}m`,
      };
    }

    // Box element: hitung W/D persegi rapi tanpa corners
    const norm = normalizePlanarElementFromWorldCorners(startElement, updatedCorners);
    return {
      patch: {
        position: norm.position,
        dimensions: norm.dimensions,
      },
      snapLabel: `${norm.dimensions[0]}m × ${norm.dimensions[2]}m`,
    };
  }

  // --- 4. LINEAR ENDPOINT DRAG (Wall, Beam, Pipe, Duct) ---
  if (kind === 'endpoint' && isLinearElement(elementType)) {
    const [w0] = startElement.dimensions;
    const [cx0, cy0, cz0] = startElement.position;
    const rot0 = startElement.rotation?.[1] || 0;
    const ux0 = Math.cos(rot0);
    const uz0 = -Math.sin(rot0);

    const startPt = { x: cx0 - ux0 * (w0 / 2), z: cz0 - uz0 * (w0 / 2) };
    const endPt = { x: cx0 + ux0 * (w0 / 2), z: cz0 + uz0 * (w0 / 2) };
    const fixedPt = index === 0 ? endPt : startPt;

    const alignedPt = orthoEnabled
      ? applyOrthoAndAlignPoint(pointerPoint, fixedPt, allElements, [elementId], {
          orthoEnabled: true,
          alignThreshold: 0.45,
          gridStep: snapStep,
        })
      : null;
    const snap = alignedPt
      ? { x: alignedPt.x, z: alignedPt.z, snapped: Boolean(alignedPt.alignedLabel), label: alignedPt.alignedLabel }
      : findUniversalSnapPoint(pointerPoint, elementId, allElements, snapStep);
    const movedPt = { x: snap.x, z: snap.z };

    // Urutkan pA -> pB sesuai orientasi asal (index 0 adalah Start, index 1 adalah End)
    const pA = index === 0 ? movedPt : fixedPt;
    const pB = index === 0 ? fixedPt : movedPt;

    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const newLen = Math.hypot(dx, dz);
    if (newLen < 0.4) return null;

    const newRotY = Math.atan2(-dz, dx);
    const newCx = (pA.x + pB.x) / 2;
    const newCz = (pA.z + pB.z) / 2;

    // Jika sudut tidak berubah signifikan, pertahankan posisi pintu/jendela di dunia nyata via delta offset
    const angleDiff = Math.abs(Math.atan2(Math.sin(newRotY - rot0), Math.cos(newRotY - rot0)));
    let hostedOffsetDelta = 0;
    if (angleDiff < 0.08) {
      const shiftAlong = (newCx - cx0) * ux0 + (newCz - cz0) * uz0;
      hostedOffsetDelta = -shiftAlong;
    }

    return {
      patch: {
        position: [Number(newCx.toFixed(3)), cy0, Number(newCz.toFixed(3))],
        dimensions: [Number(newLen.toFixed(3)), startElement.dimensions[1], startElement.dimensions[2]],
        rotation: [0, Number(newRotY.toFixed(5)), 0],
        ...(startElement.miterEnds
          ? {
              miterEnds: {
                ...startElement.miterEnds,
                ...(index === 0 ? { startFront: 0, startBack: 0 } : { endFront: 0, endBack: 0 }),
              },
            }
          : {}),
      },
      hostedOffsetDelta,
      guides: alignedPt?.guides || [],
      snapLabel: snap.snapped
        ? `Snap: ${snap.label} (${newLen.toFixed(2)}m)`
        : `Panjang: ${newLen.toFixed(2)}m • ${Math.round((newRotY * 180) / Math.PI)}°`,
    };
  }

  // --- 5. LINEAR THICKNESS DRAG (Wall, Beam, Pipe, Duct) ---
  if (kind === 'thickness' && isLinearElement(elementType)) {
    const [, lz] = worldToRoofLocalXZ(pointerPoint.x, pointerPoint.z, startElement);
    const step = fineSnap ? 0.02 : 0.05;
    const rawDepth = Math.max(0.08, Math.min(1.5, Math.abs(lz) * 2));
    const snappedDepth = Number((Math.round(rawDepth / step) * step).toFixed(3));
    return {
      patch: {
        dimensions: [
          startElement.dimensions[0],
          elementType === 'pipe' ? snappedDepth : startElement.dimensions[1],
          snappedDepth,
        ],
      },
      snapLabel: `Tebal: ${(snappedDepth * 100).toFixed(0)} cm`,
    };
  }

  // --- 6. ROTATE / ALIGN HANDLE ---
  if (kind === 'rotate') {
    const [cx, cz] = startCenter;
    const dx = pointerPoint.x - cx;
    const dz = pointerPoint.z - cz;
    if (Math.hypot(dx, dz) < 0.25) return null;

    const rawAngle = Math.atan2(dx, dz);
    const walls = allElements.filter((e) => e.type === 'wall' && e.id !== elementId);
    const domAngle = getDominantAngleFromWalls(walls);
    const degStep = fineSnap ? 1 : 5;
    let finalAngle = (Math.round(((rawAngle * 180) / Math.PI) / degStep) * degStep * Math.PI) / 180;
    let snapLabel = `${Math.round((finalAngle * 180) / Math.PI)}°`;

    for (const mult of [-2, -1, 0, 1, 2]) {
      const targetAng = domAngle + (mult * Math.PI) / 2;
      const diff = Math.abs(Math.atan2(Math.sin(rawAngle - targetAng), Math.cos(rawAngle - targetAng)));
      if (diff < (4.5 * Math.PI) / 180) {
        finalAngle = targetAng;
        snapLabel = `Sejajar Tembok (${Math.round((targetAng * 180) / Math.PI)}°)`;
        break;
      }
    }

    return {
      patch: {
        rotation: [0, Number(finalAngle.toFixed(5)), 0],
      },
      snapLabel,
    };
  }

  // --- 7. VERTICAL 3D HEIGHT HANDLE ---
  if (kind === 'height') {
    const oldH = startElement.dimensions[1];
    const bottomY = startElement.position[1] - oldH / 2;
    const minH = elementType === 'floor' || elementType === 'ceiling' || elementType === 'room' ? 0.05 : 0.35;
    const maxH = 14.0;
    const step = fineSnap ? 0.05 : 0.1;
    const rawH = Math.max(minH, Math.min(maxH, pointerPoint.y - bottomY));
    const newH = Number((Math.round(rawH / step) * step).toFixed(3));
    const newCenterY = Number((bottomY + newH / 2).toFixed(3));

    return {
      patch: {
        dimensions: [startElement.dimensions[0], newH, startElement.dimensions[2]],
        position: [startElement.position[0], newCenterY, startElement.position[2]],
      },
      snapLabel: `Tinggi: ${newH.toFixed(2)} m`,
    };
  }

  // --- 8. HOSTED OPENING HANDLES (Door & Window) ---
  if (isHostedOpeningElement(elementType) && startElement.hostId) {
    const hostWall = allElements.find((e) => e.id === startElement.hostId);
    if (!hostWall) return null;
    const [hostW, hostH] = hostWall.dimensions;
    const [localX] = worldToRoofLocalXZ(pointerPoint.x, pointerPoint.z, hostWall);
    const wallBottomY = hostWall.position[1] - hostH / 2;
    const localYFromBottom = pointerPoint.y - wallBottomY;

    if (kind === 'openingWidth') {
      const origOff = startElement.offsetAlongWall || 0;
      const origW = startElement.dimensions[0];
      const fixedSideX = index === 0 ? origOff + origW / 2 : origOff - origW / 2;
      const clampedX = Math.max(-hostW / 2 + 0.1, Math.min(hostW / 2 - 0.1, Math.round(localX / 0.1) * 0.1));
      const newW = Math.max(0.5, Math.min(hostW - 0.2, Math.abs(clampedX - fixedSideX)));
      const newOff = index === 0 ? fixedSideX - newW / 2 : fixedSideX + newW / 2;
      return {
        patch: {
          dimensions: [Number(newW.toFixed(2)), startElement.dimensions[1], startElement.dimensions[2]],
          offsetAlongWall: Number(newOff.toFixed(3)),
        },
        snapLabel: `Lebar Bukaan: ${newW.toFixed(2)} m`,
      };
    }

    if (kind === 'openingHeight') {
      const sill = startElement.sillHeight ?? (elementType === 'window' ? 0.95 : 0);
      const rawH = Math.max(0.45, Math.min(hostH - sill - 0.1, localYFromBottom - sill));
      const newH = Number((Math.round(rawH / 0.05) * 0.05).toFixed(2));
      return {
        patch: {
          dimensions: [startElement.dimensions[0], newH, startElement.dimensions[2]],
        },
        snapLabel: `Tinggi Bukaan: ${newH.toFixed(2)} m`,
      };
    }

    if (kind === 'openingSlide') {
      const ow = startElement.dimensions[0];
      const maxOff = Math.max(0, hostW / 2 - ow / 2 - 0.1);
      const newOff = Math.max(-maxOff, Math.min(maxOff, Math.round(localX / 0.1) * 0.1));
      return {
        patch: {
          offsetAlongWall: Number(newOff.toFixed(3)),
        },
        snapLabel: `Geser di Dinding: ${newOff.toFixed(2)} m`,
      };
    }
  }

  return null;
}

/**
 * Cek apakah titik (px, pz) sudah berada di dalam pelat lantai yang ada pada level tersebut.
 */
function pointInQuad2D(px, pz, corners) {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const xi = corners[i].x;
    const zi = corners[i].z;
    const xj = corners[j].x;
    const zj = corners[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function hasFloorCoveringPoint(x, z, allElements, activeLevel) {
  const levelFloors = allElements.filter((e) => e.type === 'floor' && e.levelId === activeLevel);
  for (const fl of levelFloors) {
    const wc = getElementWorldCorners(fl);
    if (pointInQuad2D(x, z, wc)) return true;
  }
  return false;
}

/**
 * Mendeteksi ruangan tertutup (4 dinding) pada titik `probePoint` untuk membuat Pelat Lantai Dasar otomatis.
 */
export function detectRoomFloorAtPoint(probePoint, allElements, activeLevel, levels = [], requireClosedRoom = true) {
  const levelObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };
  const detected = computeRoomRoofAtPoint(probePoint, allElements, activeLevel, levels, {
    overhang: 0.08, // sedikit overlap ke bawah as dinding agar rapat tanpa celah
    pitchDeg: 28,
    roofStyle: 'flat',
  });

  if (requireClosedRoom && (!detected.detectedRoom || !detected.sourceLabel.includes('4 Dinding'))) {
    return null;
  }

  const cx = detected.position[0];
  const cz = detected.position[2];
  const [fw, , fd] = detected.dimensions;

  // Tolak ruangan terlalu sempit (< 0.8m) atau terlalu raksasa tak wajar (> 40m)
  if (fw < 0.8 || fd < 0.8 || fw > 40 || fd > 40) return null;

  const alreadyCovered = hasFloorCoveringPoint(cx, cz, allElements, activeLevel);

  return {
    position: [Number(cx.toFixed(3)), Number((levelObj.elevation - 0.1).toFixed(3)), Number(cz.toFixed(3))],
    dimensions: [Number(fw.toFixed(2)), 0.2, Number(fd.toFixed(2))],
    rotation: [...detected.rotation],
    corners: null,
    detectedRoom: detected.detectedRoom,
    sourceLabel: detected.sourceLabel,
    alreadyCovered,
    area: Number((fw * fd).toFixed(2)),
  };
}

/**
 * Saat dinding baru selesai dibuat atau disambungkan, periksa kedua sisi dinding tersebut
 * untuk mendeteksi ruangan kosong baru yang tertutup 4 dinding dan belum memiliki pelat lantai dasar.
 */
export function detectNewEmptyRoomsAroundWall(wall, allElements, activeLevel, levels = []) {
  if (!wall || wall.type !== 'wall') return [];
  const [cx, , cz] = wall.position;
  const rotY = wall.rotation?.[1] || 0;
  // Normal tegak lurus dinding pada bidang XZ
  const nx = Math.sin(rotY);
  const nz = Math.cos(rotY);

  const probeOffsets = [0.9, -0.9, 1.8, -1.8];
  const foundRooms = [];

  for (const off of probeOffsets) {
    const probe = { x: cx + nx * off, z: cz + nz * off };
    const candidate = detectRoomFloorAtPoint(probe, allElements, activeLevel, levels, true);
    if (!candidate || candidate.alreadyCovered) continue;

    // Hindari duplikasi ruangan yang sama dari dua probe di sisi yang sama
    const isDuplicate = foundRooms.some(
      (r) => Math.hypot(r.position[0] - candidate.position[0], r.position[2] - candidate.position[2]) < 0.6
    );
    if (!isDuplicate) {
      foundRooms.push(candidate);
    }
  }

  return foundRooms;
}

export { computeRoofFootprintArea };

export const ELEMENT_TYPE_LABEL_ID = {
  wall: 'Wall',
  roof: 'Atap',
  floor: 'Pelat Lantai',
  ceiling: 'Plafon',
  room: 'Ruangan',
  column: 'Kolom',
  beam: 'Balok',
  foundation: 'Pondasi',
  door: 'Pintu',
  window: 'Jendela',
  pipe: 'Pipa',
  duct: 'Duct',
  family: 'Family',
  glbmodel: 'Model 3D',
  stair: 'Tangga',
  pool: 'Kolam Renang',
};

export const ELEMENT_TYPE_SHORT_LABEL_ID = {
  wall: 'Wall',
  roof: 'Atap',
  floor: 'Lantai',
  ceiling: 'Plafon',
  room: 'Ruang',
  column: 'Kolom',
  beam: 'Balok',
  foundation: 'Pondasi',
  door: 'Pintu',
  window: 'Jendela',
  pipe: 'Pipa',
  duct: 'Duct',
  family: 'Family',
  glbmodel: '3D',
  stair: 'Tangga',
  pool: 'Kolam Renang',
};

export function getElementTypeLabel(elementOrType, short = false) {
  const t = typeof elementOrType === 'string' ? elementOrType : elementOrType?.type;
  if (!t) return 'Elemen';
  return (short ? ELEMENT_TYPE_SHORT_LABEL_ID[t] : ELEMENT_TYPE_LABEL_ID[t]) || 'Elemen';
}

function getWorldXZBox(el) {
  const wc = getElementWorldCorners(el);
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
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ };
}

/**
 * Menyambungkan dua elemen poligon datar (Floor + Floor, Ceiling + Ceiling, Room + Room)
 * dengan memproyeksikan sisi terdekat elemen A tepat ke sisi terdekat elemen B.
 */
function computePlanarPolygonJoin(elA, elB) {
  const cA = getElementWorldCorners(elA);
  const cB = getElementWorldCorners(elB);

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
  let minDist = Infinity;
  for (const eA of edgesA) {
    for (const eB of edgesB) {
      const d = Math.hypot(eA.mid.x - eB.mid.x, eA.mid.z - eB.mid.z);
      if (d < minDist) {
        minDist = d;
        bestPair = { eA, eB };
      }
    }
  }

  if (!bestPair || minDist > 25) {
    return { ok: false, reason: 'Jarak kedua elemen terlalu jauh untuk disambungkan (>25m).' };
  }

  const { eA, eB } = bestPair;
  const bdx = eB.p2.x - eB.p1.x;
  const bdz = eB.p2.z - eB.p1.z;
  const bLen = Math.hypot(bdx, bdz);
  if (bLen < 0.1) return { ok: false, reason: 'Sisi target tidak valid.' };
  const bux = bdx / bLen;
  const buz = bdz / bLen;

  const projectOntoB = (pt) => {
    const d1 = Math.hypot(pt.x - eB.p1.x, pt.z - eB.p1.z);
    const d2 = Math.hypot(pt.x - eB.p2.x, pt.z - eB.p2.z);
    if (d1 < 0.75 && d1 <= d2) return { x: eB.p1.x, z: eB.p1.z };
    if (d2 < 0.75 && d2 < d1) return { x: eB.p2.x, z: eB.p2.z };
    const t = (pt.x - eB.p1.x) * bux + (pt.z - eB.p1.z) * buz;
    return { x: eB.p1.x + bux * t, z: eB.p1.z + buz * t };
  };

  const nextCornersA = cA.map((p) => ({ ...p }));
  nextCornersA[eA.i] = projectOntoB(cA[eA.i]);
  nextCornersA[eA.j] = projectOntoB(cA[eA.j]);

  if (Math.hypot(nextCornersA[eA.i].x - nextCornersA[eA.j].x, nextCornersA[eA.i].z - nextCornersA[eA.j].z) < 0.35) {
    nextCornersA[eA.i] = { x: eB.p1.x, z: eB.p1.z };
    nextCornersA[eA.j] = { x: eB.p2.x, z: eB.p2.z };
  }

  const patch = normalizePlanarElementFromWorldCorners(elA, nextCornersA);
  return {
    ok: true,
    joinType: `${getElementTypeLabel(elA)} Seam Join`,
    updates: [{ id: elA.id, patch, hostedOffsetDelta: 0 }],
    newElement: null,
  };
}

/**
 * Mesin Sambung Universal untuk 2 objek BIM apa pun (baik melalui Ctrl+Klik maupun 2-klik langsung):
 * 1) Wall + Wall -> computeWallJoin (L-Corner, T-Junction, Collinear, Bridge)
 * 2) Roof + Roof -> computeRoofJoin (Seam rapat di atas tembok)
 * 3) Linear + Linear sejenis (Beam, Pipe, Duct) -> Corner / T / Collinear / Bridge linear
 * 4) Polygon + Polygon sejenis (Floor, Ceiling, Room) -> Seam join sisi rapat
 * 5) Campuran / Umum (mis. Roof + Wall, Column + Wall, Floor + Wall, Family + Wall) -> Flush snap rapat
 */
export function computeUniversalElementJoin(elA, elB, allElements, levels = []) {
  if (!elA || !elB || elA.id === elB.id) {
    return { ok: false, reason: 'Pilih 2 objek berbeda untuk disambungkan.' };
  }
  if (elA.hostId || elB.hostId) {
    return { ok: false, reason: 'Pintu/Jendela sudah terikat pada dinding induknya.' };
  }

  // 1. Wall + Wall
  if (elA.type === 'wall' && elB.type === 'wall') {
    const res = computeWallJoin(elA, elB);
    if (!res.ok) return res;
    return {
      ok: true,
      joinType: res.joinType,
      updates: res.updates,
      newElement: res.newWall || null,
    };
  }

  // 2. Roof + Roof
  if (elA.type === 'roof' && elB.type === 'roof') {
    const res = computeRoofJoin(elA, elB, allElements, levels);
    if (!res.ok) return res;
    return {
      ok: true,
      joinType: res.joinType,
      updates: [{ id: elA.id, patch: res.patch, hostedOffsetDelta: 0 }],
      newElement: null,
    };
  }

  // 3. Linear + Linear sejenis (Beam, Pipe, Duct)
  if (isLinearElement(elA.type) && elA.type === elB.type) {
    const res = computeWallJoin(elA, elB);
    if (!res.ok) return res;
    const newSeg = res.newWall
      ? {
          ...res.newWall,
          id: `el-${elA.type}-join-${Date.now().toString().slice(-4)}`,
          type: elA.type,
          name: `${getElementTypeLabel(elA)} Sambungan`,
          position: [res.newWall.position[0], elA.position[1], res.newWall.position[2]],
          dimensions: [res.newWall.dimensions[0], elA.dimensions[1], elA.dimensions[2]],
          material: elA.material,
        }
      : null;
    return {
      ok: true,
      joinType: `${getElementTypeLabel(elA)} ${res.joinType}`,
      updates: res.updates,
      newElement: newSeg,
    };
  }

  // 4. Polygon + Polygon sejenis (Floor, Ceiling, Room)
  if (isPolygonElement(elA.type) && elA.type === elB.type) {
    return computePlanarPolygonJoin(elA, elB);
  }

  // 5. Roof + Wall atau Wall + Roof -> Snap sudut atap ke tembok terpilih
  if ((elA.type === 'roof' && elB.type === 'wall') || (elA.type === 'wall' && elB.type === 'roof')) {
    const roof = elA.type === 'roof' ? elA : elB;
    const wall = elA.type === 'wall' ? elA : elB;
    const snapped = snapRoofCornersToWalls(roof, [wall, ...allElements.filter((e) => e.id !== wall.id)], levels);
    if (snapped) {
      return {
        ok: true,
        joinType: 'Snap Atap ke Tembok',
        updates: [
          {
            id: roof.id,
            patch: {
              position: snapped.position,
              dimensions: snapped.dimensions,
              corners: snapped.corners,
            },
            hostedOffsetDelta: 0,
          },
        ],
        newElement: null,
      };
    }
  }

  // 6. General Flush Edge-to-Edge Snap (menggeser elB menempel rapat ke sisi terdekat elA pada bidang XZ)
  const boxA = getWorldXZBox(elA);
  const boxB = getWorldXZBox(elB);
  const dx = boxB.cx - boxA.cx;
  const dz = boxB.cz - boxA.cz;

  const targetHalfX = (boxA.w + boxB.w) / 2;
  const targetHalfZ = (boxA.d + boxB.d) / 2;
  const gapX = Math.abs(dx) - targetHalfX;
  const gapZ = Math.abs(dz) - targetHalfZ;

  let nextX = elB.position[0];
  let nextZ = elB.position[2];

  // Pilih sumbu dengan celah/jarak paling dominan agar tempelan rapat alami
  if (gapX >= gapZ) {
    const signX = dx >= 0 ? 1 : -1;
    nextX = boxA.cx + signX * targetHalfX;
    // Jika sejajar hampir lurus di sumbu Z (<0.6m), ratakan juga Z-nya
    if (Math.abs(dz) < 0.6) nextZ = boxA.cz;
  } else {
    const signZ = dz >= 0 ? 1 : -1;
    nextZ = boxA.cz + signZ * targetHalfZ;
    if (Math.abs(dx) < 0.6) nextX = boxA.cx;
  }

  let nextY = elB.position[1];
  if (elB.type === 'roof') {
    const candidateRoof = { ...elB, position: [nextX, nextY, nextZ] };
    const minWallTop = getMinimumRoofBaseElevation(candidateRoof, allElements, elB.levelId, levels);
    nextY = Number((minWallTop + elB.dimensions[1] / 2 + 0.005).toFixed(3));
  }

  return {
    ok: true,
    joinType: `Sambung Rapat (${getElementTypeLabel(elA)} + ${getElementTypeLabel(elB)})`,
    updates: [
      {
        id: elB.id,
        patch: {
          position: [Number(nextX.toFixed(3)), nextY, Number(nextZ.toFixed(3))],
        },
        hostedOffsetDelta: 0,
      },
    ],
    newElement: null,
  };
}
