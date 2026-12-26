import * as THREE from 'three';

/**
 * Katalog 7 Variasi Dinding 3D-PR4Y (1 Dinding Datar + 6 Variasi Dinding Lengkung Arsitektural)
 * Sesuai visualisasi teknis: Single Arc, Serpentine S-Curve, Battered Slanted, Colonnade Arches,
 * Ribbed Timber Slats, & Floating Cantilevered Curved Wall.
 */
export const WALL_STYLES_META = [
  {
    id: 'straight',
    number: 0,
    name: '0. Dinding Datar (Standar)',
    shortName: 'Datar',
    isCurved: false,
    description: 'Dinding lurus standar dengan potongan otomatis pintu/jendela (persegi, busur lengkung, & bulat oculus).',
    costFactor: 1.0,
  },
  {
    id: 'single_arc',
    number: 1,
    name: '1. Dinding Lengkung Busur Tunggal (Single Arc)',
    shortName: 'Busur Tunggal',
    isCurved: true,
    description: 'Dinding beton/bata melengkung satu radius (R) lengkap dengan koping beton atas & pondasi lengkung.',
    costFactor: 1.28,
  },
  {
    id: 'serpentine',
    number: 2,
    name: '2. Dinding Gelombang / Serpentine (S-Curve)',
    shortName: 'Gelombang S',
    isCurved: true,
    description: 'Dinding bergelombang kurva S (sinusoidal) yang kokoh secara lateral tanpa kolom tebal, ideal untuk bata ekspos.',
    costFactor: 1.35,
  },
  {
    id: 'battered_curved',
    number: 3,
    name: '3. Dinding Lengkung Miring / Battered (Slanted)',
    shortName: 'Lengkung Miring',
    isCurved: true,
    description: 'Dinding lengkung dengan kemiringan bidang (4°–24°), alur tetesan air (drip groove) & pondasi counterweight berat.',
    costFactor: 1.42,
  },
  {
    id: 'colonnade_arc',
    number: 4,
    name: '4. Dinding Lengkung Bukaan / Kolonade (Arches)',
    shortName: 'Kolonade Busur',
    isCurved: true,
    description: 'Dinding lengkung dengan deretan bukaan busur (arch openings), kusen aluminium lengkung, kaca & balok lintel lengkung.',
    costFactor: 1.55,
  },
  {
    id: 'ribbed_curved',
    number: 5,
    name: '5. Dinding Lengkung Berkisi / Ribbed (Timber Fins)',
    shortName: 'Berkisi Kayu',
    isCurved: true,
    description: 'Dinding inti beton lengkung dilapisi deretan kisi-kisi kayu vertikal (fin timber), rangka baja lengkung & celah drainase.',
    costFactor: 1.48,
  },
  {
    id: 'cantilever_curved',
    number: 6,
    name: '6. Dinding Lengkung Kantilever / Melayang',
    shortName: 'Kantilever',
    isCurved: true,
    description: 'Dinding beton bertulang melayang dengan celah bawah (gap 30cm), balok kantilever lengkung & pilar angkur utama.',
    costFactor: 1.52,
  },
  {
    id: 'curtain_glass',
    number: 7,
    name: '7. Dinding Kaca + Rangka Aluminium (Curtain Wall)',
    shortName: 'Dinding Kaca',
    isCurved: false,
    isGlass: true,
    description: 'Dinding kaca tempered penuh dengan profil kusen, mullion & transom aluminium modern (4 sistem rangka & 6 warna aluminium).',
    costFactor: 1.65,
  },
  {
    id: 'curtain_glass_curved',
    number: 8,
    name: '8. Dinding Kaca Lengkung + Rangka Aluminium',
    shortName: 'Kaca Lengkung',
    isCurved: true,
    isGlass: true,
    description: 'Curtain wall kaca tempered melengkung (15°–360°) lengkap dengan rangka mullion & transom aluminium melengkung.',
    costFactor: 1.95,
  },
];

export function isCurvedWall(wall) {
  return Boolean(
    wall &&
      wall.type === 'wall' &&
      wall.wallStyle &&
      wall.wallStyle !== 'straight' &&
      wall.wallStyle !== 'curtain_glass'
  );
}

export function getWallCurveParams(wall) {
  const [w, h, d] = wall.dimensions || [4, 3.5, 0.2];
  const style = wall.wallStyle || 'straight';
  const flip = wall.curveFlip ? -1 : 1;

  // v25.0: Mendukung Sudut Busur Penuh 15° s/d 360° (Lingkaran Tertutup Penuh!) + sinkron Radius
  const hasExplicitArc = Number.isFinite(Number(wall.curveArcDeg)) && Number(wall.curveArcDeg) > 0;
  const hasExplicitRadius = Number.isFinite(Number(wall.curveRadius)) && Number(wall.curveRadius) > 0;
  const curveDrive = wall.curveDrive || (hasExplicitArc ? 'arc' : 'radius');

  let arcDeg = hasExplicitArc ? Math.max(15, Math.min(360, Number(wall.curveArcDeg))) : style === 'colonnade_arc' ? 110 : 120;
  let actualArcRad = (arcDeg * Math.PI) / 180;
  let radius;

  if (curveDrive === 'radius' && hasExplicitRadius) {
    radius = Math.max(0.65, Number(wall.curveRadius));
    actualArcRad = Math.min(Math.PI * 2, Math.max((15 * Math.PI) / 180, w / radius));
    arcDeg = Number(((actualArcRad * 180) / Math.PI).toFixed(1));
  } else {
    // Arc-driven: sudut busur 15°..360° langsung membentuk kelengkungan sesuai panjang dinding!
    radius = hasExplicitRadius && wall.curveLockRadius
      ? Math.max(0.65, Number(wall.curveRadius))
      : Number(Math.max(0.65, w / Math.max(0.26, actualArcRad)).toFixed(3));
  }

  const isClosedRing = actualArcRad >= Math.PI * 1.98;
  const curveSegments = Math.max(12, Math.min(64, Math.round(Number(wall.curveSegments) || (isClosedRing ? 48 : 32))));

  return {
    w,
    h,
    d,
    style,
    flip,
    radius,
    arcDeg,
    actualArcRad,
    isClosedRing,
    curveSegments,
    waveAmplitude: Math.max(0.2, Math.min(2.4, Number(wall.waveAmplitude) || 0.72)),
    waveCount: Math.max(0.5, Math.min(3.0, Number(wall.waveCount) || 1.0)),
    batterDeg: Math.max(3, Math.min(24, Number(wall.batterDeg) || 12)),
    archCount: Math.max(2, Math.min(8, Math.round(Number(wall.archCount) || 4))),
    archGlass: wall.archGlass !== false,
    slatCount: Math.max(10, Math.min(60, Math.round(Number(wall.slatCount) || 26))),
    floatingGap: Math.max(0.12, Math.min(0.85, Number(wall.floatingGap) || 0.3)),
    hasCoping: wall.hasCoping !== false,
    hasCurvedBase: wall.hasCurvedBase !== false,
  };
}

export function sampleWallCurveAtU(wall, u) {
  const clampedU = Math.max(0, Math.min(1, u));
  const p = getWallCurveParams(wall);

  if (!isCurvedWall(wall)) {
    const x = (clampedU - 0.5) * p.w;
    return { x, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, tangentAngle: 0, u: clampedU, s: x, radius: Infinity };
  }

  if (p.style === 'serpentine') {
    const x = (clampedU - 0.5) * p.w;
    const freq = p.waveCount * Math.PI * 2;
    const phase = (clampedU - 0.5) * freq;
    const z = p.flip * p.waveAmplitude * Math.sin(phase);
    const dzdx = (p.flip * p.waveAmplitude * freq * Math.cos(phase)) / Math.max(0.2, p.w);
    const tLen = Math.hypot(1, dzdx);
    const tx = 1 / tLen;
    const tz = dzdx / tLen;
    const nx = -tz;
    const nz = tx;
    const tangentAngle = Math.atan2(-tz, tx);
    return { x, z, tx, tz, nx, nz, tangentAngle, u: clampedU, s: x, radius: p.radius };
  }

  const halfArc = p.actualArcRad / 2;
  const theta = (clampedU - 0.5) * p.actualArcRad;
  const x = p.radius * Math.sin(theta);
  const z = p.isClosedRing
    ? p.flip * (p.radius * Math.cos(theta))
    : (() => {
        const sagitta = p.radius * (1 - Math.cos(Math.min(Math.PI, halfArc)));
        return p.flip * (p.radius * Math.cos(theta) - p.radius * Math.cos(halfArc) - sagitta * 0.45);
      })();

  const dxdt = p.radius * Math.cos(theta);
  const dzdt = -p.flip * p.radius * Math.sin(theta);
  const tLen = Math.hypot(dxdt, dzdt);
  const tx = dxdt / tLen;
  const tz = dzdt / tLen;
  const nx = Math.sin(theta) * p.flip;
  const nz = Math.cos(theta) * p.flip;
  const tangentAngle = Math.atan2(-tz, tx);

  return { x, z, tx, tz, nx, nz, tangentAngle, u: clampedU, s: (clampedU - 0.5) * p.w, radius: p.radius };
}

export function sampleWallPointAtOffset(wall, offsetAlongWall = 0) {
  const w = Math.max(0.2, wall?.dimensions?.[0] || 4);
  const u = Math.max(0.02, Math.min(0.98, offsetAlongWall / w + 0.5));
  return sampleWallCurveAtU(wall, u);
}

export function sampleWallCurvePoints(wall, segments = 32) {
  const pts = [];
  const n = Math.max(4, segments);
  for (let i = 0; i <= n; i++) {
    pts.push(sampleWallCurveAtU(wall, i / n));
  }
  return pts;
}

function buildCurvedRibbonBox(
  wall,
  uStart,
  uEnd,
  yBot,
  yTop,
  halfThickBot,
  halfThickTop = halfThickBot,
  normalOffsetBot = 0,
  normalOffsetTop = normalOffsetBot,
  segments = 24
) {
  const pCurve = getWallCurveParams(wall);
  const effectiveBaseSegs = Math.max(segments, pCurve.curveSegments || 32);
  const segs = Math.max(2, Math.round(effectiveBaseSegs * Math.max(0.08, uEnd - uStart)));
  const positions = [];
  const uvs = [];

  const pushVert = (v, uvx, uvy) => {
    positions.push(v[0], v[1], v[2]);
    uvs.push(uvx, uvy);
  };
  const pushQuad = (a, b, c, d, u0, u1, v0, v1) => {
    pushVert(a, u0, v0);
    pushVert(b, u1, v0);
    pushVert(c, u1, v1);
    pushVert(a, u0, v0);
    pushVert(c, u1, v1);
    pushVert(d, u0, v1);
  };

  const wTotal = wall.dimensions?.[0] || 4;
  const hSpan = Math.max(0.05, yTop - yBot);
  const samples = [];
  for (let i = 0; i <= segs; i++) {
    const u = uStart + ((uEnd - uStart) * i) / segs;
    const pt = sampleWallCurveAtU(wall, u);
    const outB = [pt.x + pt.nx * (normalOffsetBot + halfThickBot), yBot, pt.z + pt.nz * (normalOffsetBot + halfThickBot)];
    const inB = [pt.x + pt.nx * (normalOffsetBot - halfThickBot), yBot, pt.z + pt.nz * (normalOffsetBot - halfThickBot)];
    const outT = [pt.x + pt.nx * (normalOffsetTop + halfThickTop), yTop, pt.z + pt.nz * (normalOffsetTop + halfThickTop)];
    const inT = [pt.x + pt.nx * (normalOffsetTop - halfThickTop), yTop, pt.z + pt.nz * (normalOffsetTop - halfThickTop)];
    samples.push({ u, arcM: u * wTotal, outB, inB, outT, inT });
  }

  for (let i = 0; i < segs; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    const u0 = s0.arcM * 0.45;
    const u1 = s1.arcM * 0.45;
    const v0 = 0;
    const v1 = hSpan * 0.45;

    pushQuad(s0.outB, s1.outB, s1.outT, s0.outT, u0, u1, v0, v1);
    pushQuad(s1.inB, s0.inB, s0.inT, s1.inT, u1, u0, v0, v1);
    pushQuad(s0.outT, s1.outT, s1.inT, s0.inT, u0, u1, 0, halfThickTop * 2);
    pushQuad(s1.outB, s0.outB, s0.inB, s1.inB, u1, u0, 0, halfThickBot * 2);
  }

  const isFullRingRibbon = pCurve.isClosedRing && uStart <= 0.001 && uEnd >= 0.999;
  if (!isFullRingRibbon) {
    const f = samples[0];
    const l = samples[samples.length - 1];
    pushQuad(f.inB, f.outB, f.outT, f.inT, 0, halfThickBot * 2, 0, hSpan * 0.45);
    pushQuad(l.outB, l.inB, l.inT, l.outT, 0, halfThickBot * 2, 0, hSpan * 0.45);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function mergeSimpleGeometries(geoms) {
  const valid = geoms.filter(Boolean);
  if (valid.length === 0) return null;
  if (valid.length === 1) return valid[0];

  let totalPos = 0;
  let totalUv = 0;
  for (const g of valid) {
    totalPos += g.getAttribute('position').array.length;
    totalUv += g.getAttribute('uv') ? g.getAttribute('uv').array.length : (g.getAttribute('position').count * 2);
  }

  const posArr = new Float32Array(totalPos);
  const uvArr = new Float32Array(totalUv);
  let pOff = 0;
  let uOff = 0;

  for (const g of valid) {
    const pAttr = g.getAttribute('position');
    posArr.set(pAttr.array, pOff);
    pOff += pAttr.array.length;

    const uAttr = g.getAttribute('uv');
    if (uAttr) {
      uvArr.set(uAttr.array, uOff);
      uOff += uAttr.array.length;
    } else {
      uOff += pAttr.count * 2;
    }
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  merged.computeVertexNormals();
  return merged;
}

function buildCurvedWallWithOpeningCutouts(wall, yBot, yTop, halfThickBot, halfThickTop, normOffBot, normOffTop, hostedOpenings = []) {
  const [w, h] = wall.dimensions;
  const hh = h / 2;
  const validOps = hostedOpenings
    .map((op) => {
      const [ow, oh] = op.dimensions;
      const off = op.offsetAlongWall ?? 0;
      const sill = op.sillHeight ?? (op.type === 'window' ? 0.95 : 0);
      const u0 = Math.max(0.02, (off - ow / 2) / w + 0.5);
      const u1 = Math.min(0.98, (off + ow / 2) / w + 0.5);
      const oy0 = Math.max(yBot, -hh + sill);
      const oy1 = Math.min(yTop - 0.04, -hh + sill + oh);
      return u1 > u0 + 0.02 && oy1 > oy0 + 0.05 ? { u0, u1, oy0, oy1 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.u0 - b.u0);

  if (validOps.length === 0) {
    return buildCurvedRibbonBox(wall, 0, 1, yBot, yTop, halfThickBot, halfThickTop, normOffBot, normOffTop, 32);
  }

  const pieces = [];
  let cursorU = 0;

  for (const op of validOps) {
    if (op.u0 > cursorU + 0.005) {
      pieces.push(buildCurvedRibbonBox(wall, cursorU, op.u0, yBot, yTop, halfThickBot, halfThickTop, normOffBot, normOffTop, 28));
    }
    if (op.oy0 > yBot + 0.04) {
      const tBot = (op.oy0 - yBot) / Math.max(0.05, yTop - yBot);
      const nMid = normOffBot + (normOffTop - normOffBot) * tBot;
      const htMid = halfThickBot + (halfThickTop - halfThickBot) * tBot;
      pieces.push(buildCurvedRibbonBox(wall, op.u0, op.u1, yBot, op.oy0, halfThickBot, htMid, normOffBot, nMid, 12));
    }
    if (op.oy1 < yTop - 0.04) {
      const tTop = (op.oy1 - yBot) / Math.max(0.05, yTop - yBot);
      const nMid = normOffBot + (normOffTop - normOffBot) * tTop;
      const htMid = halfThickBot + (halfThickTop - halfThickBot) * tTop;
      pieces.push(buildCurvedRibbonBox(wall, op.u0, op.u1, op.oy1, yTop, htMid, halfThickTop, nMid, normOffTop, 12));
    }
    cursorU = Math.max(cursorU, op.u1);
  }

  if (cursorU < 0.995) {
    pieces.push(buildCurvedRibbonBox(wall, cursorU, 1, yBot, yTop, halfThickBot, halfThickTop, normOffBot, normOffTop, 28));
  }

  return mergeSimpleGeometries(pieces);
}

export function buildCurvedWallParts(wall, hostedOpenings = []) {
  const p = getWallCurveParams(wall);
  const hh = p.h / 2;
  const hd = p.d / 2;

  let mainGeom = null;
  let copingGeom = null;
  let baseGeom = null;
  let frameGeom = null;
  let glassGeom = null;
  let dripGrooveGeom = null;
  const slats = [];
  const brackets = [];
  let anchorPier = null;

  if (p.style === 'single_arc') {
    const copingH = p.hasCoping ? 0.1 : 0;
    mainGeom = buildCurvedWallWithOpeningCutouts(wall, -hh, hh - copingH, hd, hd, 0, 0, hostedOpenings);
    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh - copingH, hh + 0.02, hd + 0.045, hd + 0.045, 0, 0, 32);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, 0, 1, -hh - 0.14, -hh + 0.06, hd + 0.16, hd + 0.14, 0, 0, 32);
  } else if (p.style === 'serpentine') {
    const copingH = p.hasCoping ? 0.08 : 0;
    mainGeom = buildCurvedWallWithOpeningCutouts(wall, -hh, hh - copingH, hd, hd, 0, 0, hostedOpenings);
    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh - copingH, hh + 0.015, hd + 0.035, hd + 0.035, 0, 0, 36);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, 0, 1, -hh - 0.12, -hh + 0.05, hd + 0.14, hd + 0.12, 0, 0, 36);
  } else if (p.style === 'battered_curved') {
    const tiltRad = (p.batterDeg * Math.PI) / 180;
    const topShift = Math.tan(tiltRad) * p.h * -p.flip;
    const copingH = p.hasCoping ? 0.08 : 0;
    mainGeom = buildCurvedWallWithOpeningCutouts(wall, -hh, hh - copingH, hd * 1.18, hd * 0.88, 0, topShift, hostedOpenings);
    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh - copingH, hh + 0.01, hd * 0.94, hd * 0.94, topShift, topShift, 32);
    dripGrooveGeom = buildCurvedRibbonBox(wall, 0, 1, -hh + 0.16, -hh + 0.21, 0.025, 0.025, hd * 1.15, hd * 1.15, 28);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, 0, 1, -hh - 0.2, -hh + 0.1, hd + 0.36, hd + 0.32, -0.18 * p.flip, -0.18 * p.flip, 32);
  } else if (p.style === 'colonnade_arc') {
    const pieces = [];
    const framePieces = [];
    const glassPieces = [];
    const nArch = p.archCount;
    const lintelH = Math.max(0.32, p.h * 0.14);
    const plinthH = 0.18;
    const yPlinthTop = -hh + plinthH;
    const yLintelBot = hh - lintelH;
    const archSpringY = yLintelBot - Math.min(0.55, (p.w / nArch) * 0.36);

    pieces.push(buildCurvedRibbonBox(wall, 0, 1, -hh, yPlinthTop, hd + 0.04, hd + 0.04, 0, 0, 32));
    pieces.push(buildCurvedRibbonBox(wall, 0, 1, yLintelBot, hh - 0.08, hd + 0.02, hd + 0.02, 0, 0, 32));

    const baySpanU = 1 / nArch;
    const pillarFrac = 0.26;

    for (let i = 0; i < nArch; i++) {
      const bayU0 = i * baySpanU;
      const bayU1 = (i + 1) * baySpanU;
      const pilHalf = (baySpanU * pillarFrac) / 2;
      const openU0 = bayU0 + pilHalf;
      const openU1 = bayU1 - pilHalf;
      pieces.push(buildCurvedRibbonBox(wall, bayU0, openU0, yPlinthTop, yLintelBot, hd, hd, 0, 0, 6));
      pieces.push(buildCurvedRibbonBox(wall, openU1, bayU1, yPlinthTop, yLintelBot, hd, hd, 0, 0, 6));

      const archSlices = 8;
      const archR = yLintelBot - archSpringY;
      for (let s = 0; s < archSlices; s++) {
        const su0 = openU0 + ((openU1 - openU0) * s) / archSlices;
        const su1 = openU0 + ((openU1 - openU0) * (s + 1)) / archSlices;
        const tMid = (s + 0.5) / archSlices;
        const dxNorm = (tMid - 0.5) * 2;
        const archY = archSpringY + archR * Math.sqrt(Math.max(0, 1 - dxNorm * dxNorm));

        if (yLintelBot - archY > 0.025) pieces.push(buildCurvedRibbonBox(wall, su0, su1, archY, yLintelBot, hd, hd, 0, 0, 2));
        framePieces.push(buildCurvedRibbonBox(wall, su0, su1, archY - 0.055, archY + 0.01, hd * 0.72, hd * 0.72, 0, 0, 2));
        if (p.archGlass) glassPieces.push(buildCurvedRibbonBox(wall, su0, su1, yPlinthTop + 0.04, archY - 0.04, 0.015, 0.015, 0, 0, 2));
      }

      framePieces.push(buildCurvedRibbonBox(wall, openU0, openU0 + 0.012, yPlinthTop, archSpringY, hd * 0.72, hd * 0.72, 0, 0, 2));
      framePieces.push(buildCurvedRibbonBox(wall, openU1 - 0.012, openU1, yPlinthTop, archSpringY, hd * 0.72, hd * 0.72, 0, 0, 2));
      framePieces.push(buildCurvedRibbonBox(wall, openU0, openU1, archSpringY - 0.025, archSpringY + 0.025, hd * 0.55, hd * 0.55, 0, 0, 6));
    }

    mainGeom = mergeSimpleGeometries(pieces);
    frameGeom = mergeSimpleGeometries(framePieces);
    glassGeom = mergeSimpleGeometries(glassPieces);
    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh - 0.08, hh + 0.02, hd + 0.055, hd + 0.055, 0, 0, 32);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, 0, 1, -hh - 0.14, -hh + 0.02, hd + 0.16, hd + 0.15, 0, 0, 32);
  } else if (p.style === 'ribbed_curved') {
    const coreHalfT = Math.max(0.06, hd * 0.65);
    const drainGap = 0.14;
    mainGeom = buildCurvedWallWithOpeningCutouts(wall, -hh, hh - 0.06, coreHalfT, coreHalfT, -0.04, -0.04, hostedOpenings);

    const railTop = buildCurvedRibbonBox(wall, 0, 1, hh - 0.18, hh - 0.1, 0.03, 0.03, coreHalfT + 0.03, coreHalfT + 0.03, 30);
    const railBot = buildCurvedRibbonBox(wall, 0, 1, -hh + drainGap + 0.06, -hh + drainGap + 0.14, 0.03, 0.03, coreHalfT + 0.03, coreHalfT + 0.03, 30);
    frameGeom = mergeSimpleGeometries([railTop, railBot]);

    const finH = p.h - drainGap - 0.08;
    const finCenterY = -hh + drainGap + finH / 2;
    const finW = Math.max(0.04, Math.min(0.08, (p.w / p.slatCount) * 0.48));
    const finD = Math.max(0.09, p.d * 0.55);

    for (let i = 0; i < p.slatCount; i++) {
      const u = (i + 0.5) / p.slatCount;
      const sPos = (u - 0.5) * p.w;
      const hitsOp = hostedOpenings.some((op) => Math.abs(sPos - (op.offsetAlongWall ?? 0)) < op.dimensions[0] / 2 + 0.06);
      if (hitsOp) continue;

      const pt = sampleWallCurveAtU(wall, u);
      const offN = coreHalfT + 0.04 + finD / 2;
      slats.push({ pos: [pt.x + pt.nx * offN, finCenterY, pt.z + pt.nz * offN], size: [finW, finH, finD], rotY: pt.tangentAngle });
      if (i % 3 === 0) {
        brackets.push({ pos: [pt.x + pt.nx * (coreHalfT + 0.025), -hh + drainGap + 0.1, pt.z + pt.nz * (coreHalfT + 0.025)], size: [0.06, 0.06, 0.08], rotY: pt.tangentAngle });
      }
    }

    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh - 0.06, hh + 0.02, hd + 0.05, hd + 0.05, 0.02, 0.02, 32);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, 0, 1, -hh - 0.12, -hh + 0.04, hd + 0.14, hd + 0.14, 0, 0, 32);
  } else if (p.style === 'cantilever_curved') {
    const gap = p.floatingGap;
    const beamH = 0.24;
    const bodyPieces = [
      buildCurvedWallWithOpeningCutouts(wall, -hh + gap, hh - beamH, hd, hd, 0, 0, hostedOpenings),
      buildCurvedRibbonBox(wall, 0, 1, hh - beamH, hh, hd + 0.045, hd + 0.045, 0, 0, 32),
    ];
    mainGeom = mergeSimpleGeometries(bodyPieces);
    const pierStart = 0.86;
    anchorPier = buildCurvedRibbonBox(wall, pierStart, 1.0, -hh - 0.16, hh, hd + 0.08, hd + 0.08, 0, 0, 8);
    if (p.hasCoping) copingGeom = buildCurvedRibbonBox(wall, 0, 1, hh, hh + 0.05, hd + 0.07, hd + 0.07, 0, 0, 32);
    if (p.hasCurvedBase) baseGeom = buildCurvedRibbonBox(wall, pierStart - 0.04, 1.0, -hh - 0.22, -hh + 0.04, hd + 0.28, hd + 0.26, 0, 0, 8);
  }

  return { params: p, mainGeom, copingGeom, baseGeom, frameGeom, glassGeom, dripGrooveGeom, slats, brackets, anchorPier };
}
