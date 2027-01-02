import * as THREE from 'three';
import {
  getRoofLocalCorners,
  computeRoofRidgeLocalPoints,
  getLShapeRoofSpec,
  getUShapeRoofSpec,
  getTShapeRoofSpec,
} from './roofGeometry';
import { isCurvedWall, getWallCurveParams, sampleWallCurveAtU } from './curvedWallGeometry';
import { isPointInsideAnyCutout } from './stairwellEngine';

/**
 * Utility ringan untuk menggabungkan banyak batang baja (axis-aligned atau miring)
 * menjadi 1 BufferGeometry tunggal sehingga mode X-Ray Anatomi berjalan 60 FPS tanpa lag.
 */
function createBoxAccumulator() {
  const positions = [];
  const normals = [];
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const normMat = new THREE.Matrix3();

  // Unit cube template (36 vertices, non-indexed)
  const unitBox = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const uPos = unitBox.getAttribute('position');
  const uNorm = unitBox.getAttribute('normal');

  const addBox = (cx, cy, cz, sx, sy, sz, rotX = 0, rotY = 0, rotZ = 0) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return;
    tmpPos.set(cx, cy, cz);
    tmpQuat.setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
    tmpScale.set(sx, sy, sz);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    normMat.getNormalMatrix(tmpMat);

    for (let i = 0; i < uPos.count; i++) {
      tmpV.fromBufferAttribute(uPos, i).applyMatrix4(tmpMat);
      tmpN.fromBufferAttribute(uNorm, i).applyMatrix3(normMat).normalize();
      positions.push(tmpV.x, tmpV.y, tmpV.z);
      normals.push(tmpN.x, tmpN.y, tmpN.z);
    }
  };

  const addBarBetween = (p1, p2, thick = 0.04) => {
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const dz = p2[2] - p1[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.03) return;
    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2;
    const mz = (p1[2] + p2[2]) / 2;
    const horiz = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    const pitch = Math.atan2(dy, Math.max(0.0001, horiz));
    addBox(mx, my, mz, len, thick, thick, 0, yaw, pitch);
  };

  const toGeometry = () => {
    unitBox.dispose();
    if (positions.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return g;
  };

  return { addBox, addBarBetween, toGeometry };
}

/**
 * Membangun 2 geometri anatomi struktur internal elemen BIM saat Mode X-Ray aktif:
 * - primaryGeom   : Besi tulangan utama / Kuda-kuda baja utama / Rangka utama (Glowing Amber-Gold)
 * - secondaryGeom : Sengkang (begel) / Wiremesh / Gording / Reng / Stud (Glowing Cyan-Steel)
 */
export function buildStructuralAnatomyGeometries(element, hostedOpenings = [], stairCutouts = []) {
  const [w, h, d] = element.dimensions;
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;

  const primary = createBoxAccumulator();
  const secondary = createBoxAccumulator();

  // =========================================================================
  // 1. KOLOM STRUKTUR — 4-6 Besi Tulangan Utama Vertikal + Sengkang (Begel)
  // =========================================================================
  if (element.type === 'column') {
    const coverX = Math.max(0.035, Math.min(0.06, w * 0.2));
    const coverZ = Math.max(0.035, Math.min(0.06, d * 0.2));
    const rx = Math.max(0.04, hw - coverX);
    const rz = Math.max(0.04, hd - coverZ);
    const barT = 0.026;

    // 4 Besi Utama Sudut (D16)
    for (const sx of [-rx, rx]) {
      for (const sz of [-rz, rz]) {
        primary.addBox(sx, 0, sz, barT, h - 0.04, barT);
      }
    }
    // Besi tengah jika kolom lebar
    if (w >= 0.45) {
      primary.addBox(0, 0, -rz, barT, h - 0.04, barT);
      primary.addBox(0, 0, rz, barT, h - 0.04, barT);
    }

    // Sengkang / Begel horizontal (Ø8-180mm)
    const tieT = 0.014;
    const tieStep = 0.24;
    const count = Math.max(4, Math.floor((h - 0.16) / tieStep));
    for (let i = 0; i <= count; i++) {
      const y = -hh + 0.08 + ((h - 0.16) * i) / count;
      secondary.addBox(0, y, -rz, rx * 2 + tieT, tieT, tieT);
      secondary.addBox(0, y, rz, rx * 2 + tieT, tieT, tieT);
      secondary.addBox(-rx, y, 0, tieT, tieT, rz * 2 + tieT);
      secondary.addBox(rx, y, 0, tieT, tieT, rz * 2 + tieT);
    }
  }

  // =========================================================================
  // 2. BALOK STRUKTUR — 4 Besi Tulangan Longitudinal + Sengkang Vertikal
  // =========================================================================
  else if (element.type === 'beam') {
    const coverY = Math.max(0.035, Math.min(0.055, h * 0.2));
    const coverZ = Math.max(0.035, Math.min(0.055, d * 0.2));
    const ry = Math.max(0.04, hh - coverY);
    const rz = Math.max(0.04, hd - coverZ);
    const barT = 0.024;

    for (const sy of [-ry, ry]) {
      for (const sz of [-rz, rz]) {
        primary.addBox(0, sy, sz, w - 0.06, barT, barT);
      }
    }

    const tieT = 0.013;
    const count = Math.max(5, Math.floor((w - 0.16) / 0.26));
    for (let i = 0; i <= count; i++) {
      const x = -hw + 0.08 + ((w - 0.16) * i) / count;
      secondary.addBox(x, -ry, 0, tieT, tieT, rz * 2 + tieT);
      secondary.addBox(x, ry, 0, tieT, tieT, rz * 2 + tieT);
      secondary.addBox(x, 0, -rz, tieT, ry * 2 + tieT, tieT);
      secondary.addBox(x, 0, rz, tieT, ry * 2 + tieT, tieT);
    }
  }

  // =========================================================================
  // 3. PONDASI TAPAK (CAKAR AYAM) — Anyaman Besi Bawah + Stek Kolom
  // =========================================================================
  else if (element.type === 'foundation') {
    const rebarDiaMm = Number(element.rebarDia) || 13;
    const barScale = Math.max(0.75, Math.min(1.5, rebarDiaMm / 13));
    const matYBot = -hh + Math.min(0.08, h * 0.25);
    const matYTop = hh - Math.min(0.08, h * 0.25);
    const barT = 0.02 * barScale;
    const nx = Math.max(4, Math.floor(w / 0.2));
    const nz = Math.max(4, Math.floor(d / 0.2));

    for (const my of [matYBot, matYTop]) {
      for (let i = 0; i <= nx; i++) {
        const x = -hw + 0.07 + ((w - 0.14) * i) / nx;
        secondary.addBox(x, my, 0, barT, barT, d - 0.14);
      }
      for (let j = 0; j <= nz; j++) {
        const z = -hd + 0.07 + ((d - 0.14) * j) / nz;
        secondary.addBox(0, my + 0.02, z, w - 0.14, barT, barT);
      }
    }

    if (element.foundationStyle === 'sedyatmo') {
      const pipeR = Math.min(0.32, hw * 0.48, hd * 0.48);
      const pipeH = 1.1;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        primary.addBox(Math.cos(a) * pipeR, -hh - pipeH / 2, Math.sin(a) * pipeR, 0.022 * barScale, pipeH, 0.022 * barScale);
      }
      for (const ry of [-hh - 0.25, -hh - 0.65, -hh - 1.0]) {
        for (let k = 0; k < 8; k++) {
          const a0 = (k / 8) * Math.PI * 2;
          const a1 = ((k + 1) / 8) * Math.PI * 2;
          secondary.addBarBetween([Math.cos(a0) * pipeR, ry, Math.sin(a0) * pipeR], [Math.cos(a1) * pipeR, ry, Math.sin(a1) * pipeR], 0.016);
        }
      }
    }

    const sr = Math.min(0.13, hw * 0.36, hd * 0.36);
    for (const sx of [-sr, sr]) {
      for (const sz of [-sr, sr]) {
        primary.addBox(sx, 0.24, sz, 0.026 * barScale, h + 0.52, 0.026 * barScale);
        primary.addBox(sx + Math.sign(sx) * 0.12, matYBot + 0.04, sz, 0.24, 0.024 * barScale, 0.024 * barScale);
      }
    }
    for (const sy of [0.05, 0.3]) {
      secondary.addBox(0, sy, -sr, sr * 2 + 0.02, 0.014, 0.014);
      secondary.addBox(0, sy, sr, sr * 2 + 0.02, 0.014, 0.014);
      secondary.addBox(-sr, sy, 0, 0.014, 0.014, sr * 2 + 0.02);
      secondary.addBox(sr, sy, 0, 0.014, 0.014, sr * 2 + 0.02);
    }
  }

  // =========================================================================
  // 4. DINDING — Ring Balok Atas, Sloof Bawah, Kolom Praktis & Lintel Bukaan
  // =========================================================================
  else if (element.type === 'wall' && isCurvedWall(element)) {
    const cp = getWallCurveParams(element);
    const segs = 22;
    const yStart = cp.style === 'cantilever_curved' ? -hh + cp.floatingGap + 0.08 : -hh + 0.1;
    const yEnd = hh - 0.1;
    const tiltRad = cp.style === 'battered_curved' ? (cp.batterDeg * Math.PI) / 180 : 0;
    const topShift = cp.style === 'battered_curved' ? Math.tan(tiltRad) * h * -cp.flip : 0;

    const rowCount = cp.style === 'colonnade_arc' ? 3 : 6;
    for (let r = 0; r < rowCount; r++) {
      const fr = rowCount === 1 ? 0.5 : r / (rowCount - 1);
      const yRow = cp.style === 'colonnade_arc' ? (r === 0 ? -hh + 0.08 : hh - 0.24 + (r - 1) * 0.14) : yStart + (yEnd - yStart) * fr;
      const shiftR = topShift * fr;
      const isMainBeam = r === 0 || r === rowCount - 1;
      for (let i = 0; i < segs; i++) {
        const p0 = sampleWallCurveAtU(element, i / segs);
        const p1 = sampleWallCurveAtU(element, (i + 1) / segs);
        const off = isMainBeam ? 0.04 : 0;
        const a = [p0.x + p0.nx * (shiftR + off), yRow, p0.z + p0.nz * (shiftR + off)];
        const b = [p1.x + p1.nx * (shiftR + off), yRow, p1.z + p1.nz * (shiftR + off)];
        if (isMainBeam) {
          primary.addBarBetween(a, b, 0.028);
          primary.addBarBetween(
            [p0.x + p0.nx * (shiftR - off), yRow, p0.z + p0.nz * (shiftR - off)],
            [p1.x + p1.nx * (shiftR - off), yRow, p1.z + p1.nz * (shiftR - off)],
            0.028
          );
        } else {
          secondary.addBarBetween(a, b, 0.016);
        }
      }
    }

    const vCount = Math.max(8, Math.min(24, Math.round(w / 0.35)));
    for (let i = 0; i <= vCount; i++) {
      const u = i / vCount;
      const sPos = (u - 0.5) * w;
      const hitsOp = hostedOpenings.some((op) => Math.abs(sPos - (op.offsetAlongWall ?? 0)) < op.dimensions[0] / 2 + 0.05);
      if (hitsOp) continue;

      const pt = sampleWallCurveAtU(element, u);
      const isPier = cp.style === 'cantilever_curved' && u >= 0.86;
      const botY = isPier ? -hh - 0.16 : yStart;
      const pBot = [pt.x, botY, pt.z];
      const pTop = [pt.x + pt.nx * topShift, yEnd, pt.z + pt.nz * topShift];
      if (isPier || i === 0 || i === vCount || i % 4 === 0) {
        primary.addBarBetween(pBot, pTop, 0.024);
      } else {
        secondary.addBarBetween(pBot, pTop, 0.015);
      }
      if (cp.style === 'battered_curved' && i % 3 === 0) {
        primary.addBarBetween(pBot, [pt.x - pt.nx * 0.42 * cp.flip, -hh - 0.12, pt.z - pt.nz * 0.42 * cp.flip], 0.022);
      }
    }
  } else if (element.type === 'wall') {
    const rz = Math.max(0.03, hd * 0.48);
    const topBeamY = hh - 0.11;
    const botBeamY = -hh + 0.11;
    const mainBarT = 0.022;

    // Tulangan Ring Balok Atas (2 atas + 2 bawah) & Sloof Bawah
    for (const baseY of [topBeamY, botBeamY]) {
      for (const dy of [-0.055, 0.055]) {
        for (const sz of [-rz, rz]) {
          primary.addBox(0, baseY + dy, sz, w - 0.06, mainBarT, mainBarT);
        }
      }
      // Begel Ring Balok / Sloof
      const stirCount = Math.max(4, Math.floor(w / 0.42));
      for (let i = 0; i <= stirCount; i++) {
        const x = -hw + 0.08 + ((w - 0.16) * i) / stirCount;
        secondary.addBox(x, baseY, -rz, 0.012, 0.12, 0.012);
        secondary.addBox(x, baseY, rz, 0.012, 0.12, 0.012);
      }
    }

    // Kolom Praktis Vertikal (ujung kiri, kanan, & tiap ~2.8m — menghindari lubang pintu/jendela!)
    const kpPositions = [-hw + 0.09, hw - 0.09];
    const spans = Math.max(1, Math.round(w / 2.8));
    for (let i = 1; i < spans; i++) {
      const cx = -hw + (w * i) / spans;
      const hitsOpening = hostedOpenings.some((op) => {
        const ox = op.offsetAlongWall ?? 0;
        const ow = op.dimensions[0] || 1;
        return Math.abs(cx - ox) < ow / 2 + 0.18;
      });
      if (!hitsOpening) kpPositions.push(cx);
    }

    for (const kx of kpPositions) {
      primary.addBox(kx - 0.035, 0, -rz, 0.02, h - 0.08, 0.02);
      primary.addBox(kx + 0.035, 0, -rz, 0.02, h - 0.08, 0.02);
      primary.addBox(kx - 0.035, 0, rz, 0.02, h - 0.08, 0.02);
      primary.addBox(kx + 0.035, 0, rz, 0.02, h - 0.08, 0.02);
      const tCount = Math.max(4, Math.floor(h / 0.38));
      for (let t = 1; t < tCount; t++) {
        const ty = -hh + (h * t) / tCount;
        secondary.addBox(kx, ty, 0, 0.085, 0.012, rz * 2);
      }
    }

    // Balok Lintel & Kolom Kusen di sekitar setiap Pintu & Jendela
    for (const op of hostedOpenings) {
      const [ow, oh] = op.dimensions;
      const ox = op.offsetAlongWall ?? 0;
      const sill = op.sillHeight ?? (op.type === 'window' ? 0.95 : 0);
      const lintelY = -hh + Math.min(h - 0.18, sill + oh + 0.08);
      const lintelLen = Math.min(w - 0.12, ow + 0.55);

      primary.addBox(ox, lintelY, -rz, lintelLen, 0.024, 0.024);
      primary.addBox(ox, lintelY, rz, lintelLen, 0.024, 0.024);
      // Besi ambang bawah jendela
      if (op.type === 'window' && sill > 0.15) {
        const sillY = -hh + sill - 0.05;
        secondary.addBox(ox, sillY, 0, lintelLen, 0.02, rz * 1.8);
      }
      // Stud pengaku tepi kiri/kanan kusen
      const lx = Math.max(-hw + 0.08, ox - ow / 2 - 0.05);
      const rx = Math.min(hw - 0.08, ox + ow / 2 + 0.05);
      secondary.addBox(lx, 0, 0, 0.022, h - 0.24, 0.022);
      secondary.addBox(rx, 0, 0, 0.022, h - 0.24, 0.022);
    }
  }

  // =========================================================================
  // 5. PELAT LANTAI — Anyaman Besi Wiremesh 2 Arah (Mendukung 4 Sudut Kustom!)
  // =========================================================================
  else if (element.type === 'floor') {
    const cs = getRoofLocalCorners(element); // [FL, FR, BR, BL]
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const barT = 0.018;
    const countU = Math.max(4, Math.min(18, Math.floor(w / 0.55)));
    const countV = Math.max(4, Math.min(18, Math.floor(d / 0.55)));

    // Batang arah Z & X (melewati segmen yang bebas lubang tangga)
    for (let i = 0; i <= countU; i++) {
      const t = i / countU;
      const pFront = lerp2(cs[0], cs[1], t);
      const pBack = lerp2(cs[3], cs[2], t);
      if (stairCutouts.length === 0) {
        secondary.addBarBetween([pFront[0], 0.015, pFront[1]], [pBack[0], 0.015, pBack[1]], barT);
      } else {
        const subSegs = 12;
        for (let s = 0; s < subSegs; s++) {
          const a = lerp2(pFront, pBack, s / subSegs);
          const b = lerp2(pFront, pBack, (s + 1) / subSegs);
          if (!isPointInsideAnyCutout((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, stairCutouts, 0.02)) {
            secondary.addBarBetween([a[0], 0.015, a[1]], [b[0], 0.015, b[1]], barT);
          }
        }
      }
    }
    for (let j = 0; j <= countV; j++) {
      const t = j / countV;
      const pLeft = lerp2(cs[3], cs[0], t);
      const pRight = lerp2(cs[2], cs[1], t);
      if (stairCutouts.length === 0) {
        secondary.addBarBetween([pLeft[0], -0.015, pLeft[1]], [pRight[0], -0.015, pRight[1]], barT);
      } else {
        const subSegs = 12;
        for (let s = 0; s < subSegs; s++) {
          const a = lerp2(pLeft, pRight, s / subSegs);
          const b = lerp2(pLeft, pRight, (s + 1) / subSegs);
          if (!isPointInsideAnyCutout((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, stairCutouts, 0.02)) {
            secondary.addBarBetween([a[0], -0.015, a[1]], [b[0], -0.015, b[1]], barT);
          }
        }
      }
    }
    // Besi balok pengaku keliling lubang tangga (Trimmer Beams)
    for (const c of stairCutouts) {
      const poly = c.polygonLocalXZ;
      for (let k = 0; k < poly.length; k++) {
        const pA = poly[k];
        const pB = poly[(k + 1) % poly.length];
        primary.addBarBetween([pA[0], 0, pA[1]], [pB[0], 0, pB[1]], 0.042);
      }
    }
    // Balok tepi keliling pelat
    primary.addBarBetween([cs[0][0], 0, cs[0][1]], [cs[1][0], 0, cs[1][1]], 0.036);
    primary.addBarBetween([cs[1][0], 0, cs[1][1]], [cs[2][0], 0, cs[2][1]], 0.036);
    primary.addBarBetween([cs[2][0], 0, cs[2][1]], [cs[3][0], 0, cs[3][1]], 0.036);
    primary.addBarBetween([cs[3][0], 0, cs[3][1]], [cs[0][0], 0, cs[0][1]], 0.036);
  }

  // =========================================================================
  // 6. PLAFON — Rangka Hollow / Metal Furing Grid + Penggantung
  // =========================================================================
  else if (element.type === 'ceiling') {
    const cs = getRoofLocalCorners(element);
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const nu = Math.max(3, Math.min(12, Math.floor(w / 0.85)));
    const nv = Math.max(3, Math.min(12, Math.floor(d / 0.85)));

    for (let i = 0; i <= nu; i++) {
      const t = i / nu;
      const pA = lerp2(cs[0], cs[1], t);
      const pB = lerp2(cs[3], cs[2], t);
      secondary.addBarBetween([pA[0], 0.02, pA[1]], [pB[0], 0.02, pB[1]], 0.02);
    }
    for (let j = 0; j <= nv; j++) {
      const t = j / nv;
      const pA = lerp2(cs[3], cs[0], t);
      const pB = lerp2(cs[2], cs[1], t);
      secondary.addBarBetween([pA[0], 0.0, pA[1]], [pB[0], 0.0, pB[1]], 0.02);
    }
  }

  // =========================================================================
  // 7. ATAP (SEMUA 8 TIPE) — Kuda-Kuda Baja Ringan, Nok, Jurai, Gording & Web Truss!
  // =========================================================================
  else if (element.type === 'roof') {
    const style = element.roofStyle || 'hip';
    const ridgeAxis = element.ridgeAxis || (w >= d ? 'x' : 'z');
    const cs = getRoofLocalCorners(element); // [FL, FR, BR, BL]
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

    const yBase = -hh + 0.06;
    const h0 = element.ridgeHeightStart ?? h;
    const h1 = element.ridgeHeightEnd ?? h;

    if (style === 'dome') {
      // Kubah: Cincin Dasar + Cincin Lintang + 12 Rusuk Busur Baja
      const rx = Math.max(0.5, hw * 0.96);
      const rz = Math.max(0.5, hd * 0.96);
      const drumH = Math.min(0.32, h * 0.2);
      const domeH = Math.max(0.4, h - drumH);
      const ribs = 12;
      const segs = 7;

      for (let i = 0; i < ribs; i++) {
        const a = (i / ribs) * Math.PI * 2;
        for (let s = 0; s < segs; s++) {
          const p0 = (s / segs) * (Math.PI / 2);
          const p1 = ((s + 1) / segs) * (Math.PI / 2);
          const v0 = [Math.cos(a) * rx * Math.cos(p0), -hh + drumH + Math.sin(p0) * domeH, Math.sin(a) * rz * Math.cos(p0)];
          const v1 = [Math.cos(a) * rx * Math.cos(p1), -hh + drumH + Math.sin(p1) * domeH, Math.sin(a) * rz * Math.cos(p1)];
          primary.addBarBetween(v0, v1, 0.045);
        }
      }
      // 3 Cincin horizontal baja (purlin ring)
      for (const phi of [0, Math.PI * 0.16, Math.PI * 0.32]) {
        const rFact = Math.cos(phi);
        const yRing = -hh + drumH + Math.sin(phi) * domeH;
        for (let i = 0; i < ribs; i++) {
          const a0 = (i / ribs) * Math.PI * 2;
          const a1 = ((i + 1) / ribs) * Math.PI * 2;
          secondary.addBarBetween(
            [Math.cos(a0) * rx * rFact, yRing, Math.sin(a0) * rz * rFact],
            [Math.cos(a1) * rx * rFact, yRing, Math.sin(a1) * rz * rFact],
            0.032
          );
        }
      }
    } else if (style === 'flat') {
      // Dak Beton: Tulangan wiremesh + balok tepi parapet
      const countU = Math.max(4, Math.min(14, Math.floor(w / 0.7)));
      const countV = Math.max(4, Math.min(14, Math.floor(d / 0.7)));
      for (let i = 0; i <= countU; i++) {
        const t = i / countU;
        const pA = lerp2(cs[0], cs[1], t);
        const pB = lerp2(cs[3], cs[2], t);
        secondary.addBarBetween([pA[0], yBase + 0.08, pA[1]], [pB[0], yBase + 0.08, pB[1]], 0.022);
      }
      for (let j = 0; j <= countV; j++) {
        const t = j / countV;
        const pA = lerp2(cs[3], cs[0], t);
        const pB = lerp2(cs[2], cs[1], t);
        secondary.addBarBetween([pA[0], yBase + 0.06, pA[1]], [pB[0], yBase + 0.06, pB[1]], 0.022);
      }
      for (let k = 0; k < 4; k++) {
        const a = cs[k];
        const b = cs[(k + 1) % 4];
        primary.addBarBetween([a[0], hh - 0.06, a[1]], [b[0], hh - 0.06, b[1]], 0.045);
        primary.addBarBetween([a[0], yBase, a[1]], [b[0], yBase, b[1]], 0.045);
      }
    } else {
      // Kuda-Kuda Baja Ringan (Gable, Hip, Mansard, Gambrel, Butterfly, Shed)
      // 1. Balok Ring Keliling Dasar Atap (Wall Plate)
      for (let k = 0; k < 4; k++) {
        const a = cs[k];
        const b = cs[(k + 1) % 4];
        primary.addBarBetween([a[0], yBase, a[1]], [b[0], yBase, b[1]], 0.055);
      }

      const ridgePts = computeRoofRidgeLocalPoints(cs, style === 'shed' ? 'gable' : style === 'mansard' ? 'hip' : style, ridgeAxis, {
        valleyExtendStart: element.valleyExtendStart || 0,
        valleyExtendEnd: element.valleyExtendEnd || 0,
      });

      const yR0 = style === 'butterfly' ? -hh + Math.min(0.28, h * 0.22) : -hh + (style === 'gable' || style === 'hip' ? h0 : h) - 0.05;
      const yR1 = style === 'butterfly' ? -hh + Math.min(0.28, h * 0.22) : -hh + (style === 'gable' || style === 'hip' ? h1 : h) - 0.05;

      const R0 = ridgePts ? [ridgePts[0][0], yR0, ridgePts[0][1]] : [-hw * 0.4, hh - 0.05, 0];
      const R1 = ridgePts ? [ridgePts[1][0], yR1, ridgePts[1][1]] : [hw * 0.4, hh - 0.05, 0];

      // 2. Balok Nok / Lembah Tengah Utama
      primary.addBarBetween(R0, R1, 0.065);

      // 2.5 Atap Komposit L / U / T (Jurai Luar, Nok, Talang Jurai Dalam & Rangka Tepi)
      if (style === 'l_hip' || style === 'l_gable' || style === 'u_hip' || style === 't_hip') {
        const spec =
          style === 'u_hip'
            ? getUShapeRoofSpec(w, h, d, { wingWidthRatio: element.wingWidthRatio, wingDepthRatio: element.wingDepthRatio })
            : style === 't_hip'
            ? getTShapeRoofSpec(w, h, d, { wingWidthRatio: element.wingWidthRatio, wingDepthRatio: element.wingDepthRatio })
            : getLShapeRoofSpec(w, h, d, { roofStyle: style, wingWidthRatio: element.wingWidthRatio, wingDepthRatio: element.wingDepthRatio });
        const ptsXZ = spec.cornersXZ || [];
        for (let k = 0; k < ptsXZ.length; k++) {
          const a = ptsXZ[k];
          const b = ptsXZ[(k + 1) % ptsXZ.length];
          primary.addBarBetween([a[0], yBase, a[1]], [b[0], yBase, b[1]], 0.055);
        }
        for (const [a, b] of spec.ridgeSegments || []) primary.addBarBetween(a, b, 0.065);
        for (const [a, b] of spec.hipSegments || []) primary.addBarBetween(a, b, 0.055);
        for (const [a, b] of spec.valleySegments || []) secondary.addBarBetween(a, b, 0.05);
        // Reng / gording horizontal sejajar tiap sisi bawah ke ridge/hip
        const yMid1 = yBase + (h * 0.35);
        const yMid2 = yBase + (h * 0.7);
        for (const [a, b] of spec.hipSegments || []) {
          secondary.addBarBetween([a[0], yBase, a[2]], [a[0] + (b[0] - a[0]) * 0.35, yMid1, a[2] + (b[2] - a[2]) * 0.35], 0.028);
          secondary.addBarBetween([a[0] + (b[0] - a[0]) * 0.35, yMid1, a[2] + (b[2] - a[2]) * 0.35], [a[0] + (b[0] - a[0]) * 0.7, yMid2, a[2] + (b[2] - a[2]) * 0.7], 0.028);
        }
      } else if (style === 'hip' || style === 'mansard') {
        // Kuda-kuda utama HANYA sepanjang bentang nok (R0..R1) — tidak ada ujung segitiga gable nongol!
        if (ridgeAxis === 'x') {
          primary.addBarBetween([cs[0][0], yBase, cs[0][1]], R0, 0.055);
          primary.addBarBetween([cs[3][0], yBase, cs[3][1]], R0, 0.055);
          primary.addBarBetween([cs[1][0], yBase, cs[1][1]], R1, 0.055);
          primary.addBarBetween([cs[2][0], yBase, cs[2][1]], R1, 0.055);
        } else {
          primary.addBarBetween([cs[0][0], yBase, cs[0][1]], R0, 0.055);
          primary.addBarBetween([cs[1][0], yBase, cs[1][1]], R0, 0.055);
          primary.addBarBetween([cs[2][0], yBase, cs[2][1]], R1, 0.055);
          primary.addBarBetween([cs[3][0], yBase, cs[3][1]], R1, 0.055);
        }

        const spacingM = Math.max(0.75, Math.min(2.0, (Number(element.trussSpacingCm) || 120) / 100));
        const ridgeLen = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
        const mainCount = Math.max(2, Math.min(10, Math.round(ridgeLen / spacingM) + 1));
        for (let i = 0; i < mainCount; i++) {
          const u = mainCount === 1 ? 0.5 : i / (mainCount - 1);
          const pPeak = lerp3(R0, R1, u);
          const pA = ridgeAxis === 'x' ? [pPeak[0], yBase, cs[0][1]] : [cs[0][0], yBase, pPeak[2]];
          const pB = ridgeAxis === 'x' ? [pPeak[0], yBase, cs[3][1]] : [cs[1][0], yBase, pPeak[2]];
          const pMid = lerp3(pA, pB, 0.5);
          primary.addBarBetween(pA, pB, 0.045);
          primary.addBarBetween(pA, pPeak, 0.05);
          primary.addBarBetween(pB, pPeak, 0.05);
          secondary.addBarBetween(pMid, pPeak, 0.032);
          secondary.addBarBetween(pMid, lerp3(pA, pPeak, 0.5), 0.025);
          secondary.addBarBetween(pMid, lerp3(pB, pPeak, 0.5), 0.025);
        }

        // Jack rafters (kuda-kuda setengah) pada kedua lereng segitiga Limas!
        const endFaces =
          ridgeAxis === 'x'
            ? [
                { r: R0, cA: [cs[0][0], yBase, cs[0][1]], cB: [cs[3][0], yBase, cs[3][1]] },
                { r: R1, cA: [cs[1][0], yBase, cs[1][1]], cB: [cs[2][0], yBase, cs[2][1]] },
              ]
            : [
                { r: R0, cA: [cs[0][0], yBase, cs[0][1]], cB: [cs[1][0], yBase, cs[1][1]] },
                { r: R1, cA: [cs[3][0], yBase, cs[3][1]], cB: [cs[2][0], yBase, cs[2][1]] },
              ];
        for (const face of endFaces) {
          for (const frac of [0.25, 0.5, 0.75]) {
            const pEdge = lerp3(face.cA, face.cB, frac);
            const pJurai = frac <= 0.5 ? lerp3(face.cA, face.r, frac * 2) : lerp3(face.cB, face.r, (1 - frac) * 2);
            secondary.addBarBetween(pEdge, pJurai, 0.03);
          }
        }

        // Reng / Gording horizontal di ke-4 bidang miring Limas!
        for (const f of [0.33, 0.66]) {
          const k0 = lerp3([cs[0][0], yBase, cs[0][1]], R0, f);
          const k1 = lerp3([cs[1][0], yBase, cs[1][1]], ridgeAxis === 'x' ? R1 : R0, f);
          const k2 = lerp3([cs[2][0], yBase, cs[2][1]], R1, f);
          const k3 = lerp3([cs[3][0], yBase, cs[3][1]], ridgeAxis === 'x' ? R0 : R1, f);
          secondary.addBarBetween(k0, k1, 0.028);
          secondary.addBarBetween(k1, k2, 0.028);
          secondary.addBarBetween(k2, k3, 0.028);
          secondary.addBarBetween(k3, k0, 0.028);
        }
      } else {
        // 4. Deretan Kuda-Kuda Truss (Gable, Gambrel, Butterfly, Shed)
        const spanAlong = ridgeAxis === 'x' ? w : d;
        const spacingM = Math.max(0.75, Math.min(2.0, (Number(element.trussSpacingCm) || 120) / 100));
        const trussCount = Math.max(3, Math.min(12, Math.round(spanAlong / spacingM) + 1));

        for (let i = 0; i < trussCount; i++) {
          const t = i / (trussCount - 1);
          const sideA2 = ridgeAxis === 'x' ? lerp2(cs[0], cs[1], t) : lerp2(cs[0], cs[3], t);
          const sideB2 = ridgeAxis === 'x' ? lerp2(cs[3], cs[2], t) : lerp2(cs[1], cs[2], t);
          const pA = [sideA2[0], yBase, sideA2[1]];
          const pB = [sideB2[0], yBase, sideB2[1]];
          const pMidBase = lerp3(pA, pB, 0.5);

          if (style === 'shed') {
            const topA = [sideA2[0], hh - 0.06, sideA2[1]];
            const topB = [sideB2[0], yBase + 0.16, sideB2[1]];
            primary.addBarBetween(pA, pB, 0.045);
            primary.addBarBetween(topA, topB, 0.05);
            primary.addBarBetween(pA, topA, 0.045);
            secondary.addBarBetween(pMidBase, lerp3(topA, topB, 0.5), 0.03);
            secondary.addBarBetween(pA, lerp3(topA, topB, 0.5), 0.025);
          } else if (style === 'butterfly') {
            const topA = [sideA2[0], hh - 0.05, sideA2[1]];
            const topB = [sideB2[0], hh - 0.05, sideB2[1]];
            const pVal = lerp3(R0, R1, t);
            primary.addBarBetween(pA, pB, 0.045);
            primary.addBarBetween(topA, pVal, 0.052);
            primary.addBarBetween(topB, pVal, 0.052);
            primary.addBarBetween(pA, topA, 0.045);
            primary.addBarBetween(pB, topB, 0.045);
            secondary.addBarBetween(pMidBase, pVal, 0.032);
          } else {
            const pPeak = lerp3(R0, R1, t);
            primary.addBarBetween(pA, pB, 0.045);
            primary.addBarBetween(pA, pPeak, 0.05);
            primary.addBarBetween(pB, pPeak, 0.05);
            secondary.addBarBetween(pMidBase, pPeak, 0.035);
            secondary.addBarBetween(pMidBase, lerp3(pA, pPeak, 0.5), 0.026);
            secondary.addBarBetween(pMidBase, lerp3(pB, pPeak, 0.5), 0.026);
          }
        }

        // 5. Gording / Purlin Horizontal di sepanjang kedua lereng atap
        for (const f of [0.35, 0.7]) {
          if (ridgeAxis === 'x') {
            secondary.addBarBetween(lerp3([cs[0][0], yBase, cs[0][1]], R0, f), lerp3([cs[1][0], yBase, cs[1][1]], R1, f), 0.03);
            secondary.addBarBetween(lerp3([cs[3][0], yBase, cs[3][1]], R0, f), lerp3([cs[2][0], yBase, cs[2][1]], R1, f), 0.03);
          } else {
            secondary.addBarBetween(lerp3([cs[0][0], yBase, cs[0][1]], R0, f), lerp3([cs[3][0], yBase, cs[3][1]], R1, f), 0.03);
            secondary.addBarBetween(lerp3([cs[1][0], yBase, cs[1][1]], R0, f), lerp3([cs[2][0], yBase, cs[2][1]], R1, f), 0.03);
          }
        }
      }
    }
  }

  return {
    primaryGeom: primary.toGeometry(),
    secondaryGeom: secondary.toGeometry(),
  };
}
