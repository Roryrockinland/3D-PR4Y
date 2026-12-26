import * as THREE from 'three';
import { sampleWallCurveAtU, getWallCurveParams } from './curvedWallGeometry';

export const GLASS_WALL_SYSTEMS = [
  {
    id: 'mullion_transom',
    name: '1. Curtain Wall Kisi Penuh (Mullion & Transom)',
    shortName: 'Curtain Wall',
    description: 'Sistem dinding kaca fasad dengan rangka profil aluminium vertikal (mullion) & horizontal (transom) lengkap.',
    defaultCols: 4,
    defaultRows: 2,
    defaultKickplate: 0.08,
    pricePerM2: 1850000,
  },
  {
    id: 'frameless_spider',
    name: '2. Kaca Tempered Spider + Channel Aluminium',
    shortName: 'Spider Glass',
    description: 'Kaca tempered frameless dengan channel aluminium keliling & fitting spider stainless steel 4-titik.',
    defaultCols: 3,
    defaultRows: 2,
    defaultKickplate: 0.05,
    pricePerM2: 2450000,
  },
  {
    id: 'horizontal_ribbon',
    name: '3. Dinding Kaca Pita Horizontal (Ribbon Aluminium)',
    shortName: 'Ribbon Kaca',
    description: 'Panel kaca panorama memanjang dengan lis aluminium horizontal tegas & plint bawah aluminium.',
    defaultCols: 2,
    defaultRows: 3,
    defaultKickplate: 0.45,
    pricePerM2: 1950000,
  },
  {
    id: 'industrial_loft',
    name: '4. Partisi Kaca Loft Industrial (Grid Rapat)',
    shortName: 'Loft Industrial',
    description: 'Partisi kaca berbingkai aluminium ramping bergaya kotak industrial modern untuk ruang keluarga/kantor.',
    defaultCols: 5,
    defaultRows: 4,
    defaultKickplate: 0.12,
    pricePerM2: 1680000,
  },
];

export const ALUMINUM_FRAME_FINISHES = [
  { id: 'black_anodized', name: 'Hitam Anodized', hex: '#1e293b', metalness: 0.78, roughness: 0.26 },
  { id: 'silver_natural', name: 'Silver Natural', hex: '#cbd5e1', metalness: 0.88, roughness: 0.2 },
  { id: 'charcoal_grey', name: 'Abu Charcoal', hex: '#334155', metalness: 0.75, roughness: 0.28 },
  { id: 'champagne_gold', name: 'Champagne Bronze', hex: '#a68352', metalness: 0.82, roughness: 0.24 },
  { id: 'white_powder', name: 'Putih Powder-Coat', hex: '#f1f5f9', metalness: 0.35, roughness: 0.36 },
  { id: 'wood_alum', name: 'Aluminium Motif Kayu', hex: '#7c4a21', metalness: 0.28, roughness: 0.42 },
];

export const GLASS_PANEL_TINTS = [
  { id: 'clear', name: 'Clear Tempered', hex: '#bae6fd', opacity: 0.32, roughness: 0.06, metalness: 0.18 },
  { id: 'stopsol_blue', name: 'Biru Reflektif (Stopsol)', hex: '#38bdf8', opacity: 0.48, roughness: 0.05, metalness: 0.36 },
  { id: 'green_arch', name: 'Hijau Arsitektur', hex: '#6ee7b7', opacity: 0.42, roughness: 0.06, metalness: 0.26 },
  { id: 'smoke_dark', name: 'Dark Smoke / Rayban', hex: '#334155', opacity: 0.6, roughness: 0.08, metalness: 0.3 },
  { id: 'frosted', name: 'Frosted / Buram Sandblast', hex: '#e2e8f0', opacity: 0.78, roughness: 0.64, metalness: 0.05 },
];

export function isGlassWall(wall) {
  return Boolean(
    wall &&
      wall.type === 'wall' &&
      (wall.wallStyle === 'curtain_glass' || wall.wallStyle === 'curtain_glass_curved')
  );
}

export function getAluminumFinishSpec(finishId = 'black_anodized') {
  return ALUMINUM_FRAME_FINISHES.find((f) => f.id === finishId) || ALUMINUM_FRAME_FINISHES[0];
}

export function getGlassTintSpec(tintId = 'clear') {
  return GLASS_PANEL_TINTS.find((t) => t.id === tintId) || GLASS_PANEL_TINTS[0];
}

export function getGlassSystemSpec(systemId = 'mullion_transom') {
  return GLASS_WALL_SYSTEMS.find((s) => s.id === systemId) || GLASS_WALL_SYSTEMS[0];
}

export function getGlassWallParams(wall) {
  const [w, h, d] = wall?.dimensions || [4.0, 3.5, 0.12];
  const systemSpec = getGlassSystemSpec(wall?.glassWallSystem || 'mullion_transom');
  const alumSpec = getAluminumFinishSpec(wall?.aluminumFinish || 'black_anodized');
  const tintSpec = getGlassTintSpec(wall?.glassTint || 'clear');
  const isCurvedGlass = wall?.wallStyle === 'curtain_glass_curved';

  const autoCols = Math.max(1, Math.min(12, Math.round(w / (systemSpec.id === 'industrial_loft' ? 0.8 : 1.15))));
  const autoRows = systemSpec.defaultRows;

  const cols = Math.max(1, Math.min(14, Math.round(Number(wall?.glassCols) || autoCols)));
  const rows = Math.max(1, Math.min(6, Math.round(Number(wall?.glassRows) || autoRows)));
  const frameWidth = Math.max(0.035, Math.min(0.14, Number(wall?.aluminumProfileWidth) || (systemSpec.id === 'industrial_loft' ? 0.045 : 0.065)));
  const frameDepth = Math.max(0.08, Math.min(0.32, Number(d) || 0.12));
  const kickplateH = Math.max(0, Math.min(h * 0.45, Number(wall?.glassKickplateHeight ?? systemSpec.defaultKickplate)));

  return {
    w,
    h,
    d: frameDepth,
    cols,
    rows,
    frameWidth,
    frameDepth,
    kickplateH,
    isCurvedGlass,
    systemId: systemSpec.id,
    systemSpec,
    alumSpec,
    tintSpec,
  };
}

export function computeGlassWallMetrics(wall, hostedOpenings = []) {
  const p = getGlassWallParams(wall);
  const grossArea = p.w * p.h;
  const openingArea = hostedOpenings.reduce((sum, op) => sum + (op.dimensions?.[0] || 0) * (op.dimensions?.[1] || 0), 0);
  const kickplateArea = p.w * p.kickplateH;
  const glassAreaM2 = Number(Math.max(0.2, grossArea - openingArea - kickplateArea).toFixed(2));

  const verticalCount = p.systemId === 'frameless_spider' ? 2 : p.cols + 1;
  const horizontalCount = p.systemId === 'frameless_spider' ? 2 : p.rows + 1 + (p.kickplateH > 0.05 ? 1 : 0);
  const aluminumLinearM = Number((verticalCount * p.h + horizontalCount * p.w).toFixed(2));

  const glassUnitPrice = p.systemSpec.pricePerM2;
  const alumPricePerM = 185000;
  const kickplateCost = kickplateArea * 950000;
  const curvedMultiplier = p.isCurvedGlass ? 1.32 : 1.0;
  const totalCost = Math.round((glassAreaM2 * glassUnitPrice + aluminumLinearM * alumPricePerM + kickplateCost) * curvedMultiplier);

  return {
    glassAreaM2,
    aluminumLinearM,
    kickplateArea: Number(kickplateArea.toFixed(2)),
    totalCost,
    params: p,
  };
}

function buildCurvedGlassSegmentGeom(wall, u0, u1, y0, y1, halfThick, segs = 12) {
  const n = Math.max(2, Math.round(segs * Math.max(0.12, u1 - u0)));
  const positions = [];
  const pushV = (v) => positions.push(v[0], v[1], v[2]);
  const pushQ = (a, b, c, d) => {
    pushV(a); pushV(b); pushV(c);
    pushV(a); pushV(c); pushV(d);
  };

  const samples = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    const pt = sampleWallCurveAtU(wall, u);
    samples.push({
      oB: [pt.x + pt.nx * halfThick, y0, pt.z + pt.nz * halfThick],
      iB: [pt.x - pt.nx * halfThick, y0, pt.z - pt.nz * halfThick],
      oT: [pt.x + pt.nx * halfThick, y1, pt.z + pt.nz * halfThick],
      iT: [pt.x - pt.nx * halfThick, y1, pt.z - pt.nz * halfThick],
    });
  }

  for (let i = 0; i < n; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    pushQ(s0.oB, s1.oB, s1.oT, s0.oT);
    pushQ(s1.iB, s0.iB, s0.iT, s1.iT);
    pushQ(s0.oT, s1.oT, s1.iT, s0.iT);
    pushQ(s1.oB, s0.oB, s0.iB, s1.iB);
  }
  const f = samples[0];
  const l = samples[samples.length - 1];
  pushQ(f.iB, f.oB, f.oT, f.iT);
  pushQ(l.oB, l.iB, l.iT, l.oT);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function isRectBlockedByOpening(x0, x1, y0, y1, wallH, hostedOpenings) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hh = wallH / 2;
  for (const op of hostedOpenings) {
    const [ow, oh] = op.dimensions;
    const ox = op.offsetAlongWall ?? 0;
    const sill = op.sillHeight ?? (op.type === 'window' ? 0.95 : 0);
    const oy0 = -hh + sill;
    const oy1 = oy0 + oh;
    if (cx > ox - ow / 2 + 0.03 && cx < ox + ow / 2 - 0.03 && cy > oy0 + 0.03 && cy < oy1 - 0.03) {
      return true;
    }
  }
  return false;
}

export function buildGlassWallParts(wall, hostedOpenings = []) {
  const p = getGlassWallParams(wall);
  const metrics = computeGlassWallMetrics(wall, hostedOpenings);
  const { w, h, cols, rows, frameWidth: fw, frameDepth: fd, kickplateH, systemId, isCurvedGlass } = p;
  const hw = w / 2;
  const hh = h / 2;

  const frameBoxes = [];
  const glassBoxes = [];
  const spiderParts = [];
  const kickplateBoxes = [];
  const curvedFrameGeoms = [];
  const curvedGlassGeoms = [];

  const yBottomFrame = -hh;
  const yGlassStart = -hh + Math.max(fw, kickplateH);
  const yGlassEnd = hh - fw;
  const glassTotalH = Math.max(0.25, yGlassEnd - yGlassStart);
  const cellH = glassTotalH / rows;

  if (isCurvedGlass) {
    const cp = getWallCurveParams(wall);
    const baseSegs = Math.max(20, cp.curveSegments || 32);

    curvedFrameGeoms.push(buildCurvedGlassSegmentGeom(wall, 0, 1, hh - fw, hh, fd / 2, baseSegs));
    curvedFrameGeoms.push(buildCurvedGlassSegmentGeom(wall, 0, 1, -hh, -hh + fw, fd / 2, baseSegs));

    if (kickplateH > fw + 0.02) {
      curvedFrameGeoms.push(buildCurvedGlassSegmentGeom(wall, 0, 1, -hh + fw, -hh + kickplateH, fd * 0.44, baseSegs));
    }

    if (systemId !== 'frameless_spider') {
      const transH = systemId === 'horizontal_ribbon' ? fw * 1.15 : fw * 0.8;
      for (let r = 1; r < rows; r++) {
        const ty = yGlassStart + cellH * r;
        curvedFrameGeoms.push(buildCurvedGlassSegmentGeom(wall, 0, 1, ty - transH / 2, ty + transH / 2, fd * 0.48, baseSegs));
      }
    }

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const isEdge = c === 0 || c === cols;
      if (cp.isClosedRing && c === cols) continue;
      if (systemId === 'frameless_spider' && !isEdge) {
        const pt = sampleWallCurveAtU(wall, u);
        for (let r = 1; r < rows; r++) {
          const sy = yGlassStart + cellH * r;
          spiderParts.push({ pos: [pt.x, sy, pt.z], rotY: pt.tangentAngle });
        }
        continue;
      }
      const pt = sampleWallCurveAtU(wall, u);
      const mullW = isEdge ? fw : systemId === 'horizontal_ribbon' ? fw * 0.65 : fw * 0.85;
      frameBoxes.push({
        pos: [pt.x, 0, pt.z],
        size: [mullW, h, fd],
        rotY: pt.tangentAngle,
      });
    }

    for (let c = 0; c < cols; c++) {
      const u0 = c / cols;
      const u1 = (c + 1) / cols;
      const x0 = (u0 - 0.5) * w;
      const x1 = (u1 - 0.5) * w;
      for (let r = 0; r < rows; r++) {
        const y0 = yGlassStart + cellH * r;
        const y1 = yGlassStart + cellH * (r + 1);
        if (isRectBlockedByOpening(x0, x1, y0, y1, h, hostedOpenings)) continue;
        curvedGlassGeoms.push(buildCurvedGlassSegmentGeom(wall, u0, u1, y0, y1, 0.012, Math.max(8, Math.round(baseSegs / cols))));
      }
    }

    return {
      frameBoxes,
      glassBoxes,
      spiderParts,
      kickplateBoxes,
      curvedFrameGeoms,
      curvedGlassGeoms,
      params: p,
      metrics,
    };
  }

  const innerW = Math.max(0.2, w - fw * 2);
  const cellW = innerW / cols;

  frameBoxes.push({ pos: [0, hh - fw / 2, 0], size: [w, fw, fd], rotY: 0 });
  frameBoxes.push({ pos: [-hw + fw / 2, 0, 0], size: [fw, h, fd], rotY: 0 });
  frameBoxes.push({ pos: [hw - fw / 2, 0, 0], size: [fw, h, fd], rotY: 0 });

  const doorCuts = hostedOpenings
    .filter((op) => op.type === 'door' && (op.sillHeight ?? 0) < 0.15)
    .map((op) => [
      Math.max(-hw + fw, (op.offsetAlongWall ?? 0) - op.dimensions[0] / 2),
      Math.min(hw - fw, (op.offsetAlongWall ?? 0) + op.dimensions[0] / 2),
    ])
    .sort((a, b) => a[0] - b[0]);

  const addBottomSpan = (xA, xB) => {
    const spanW = xB - xA;
    if (spanW < 0.06) return;
    const cx = (xA + xB) / 2;
    frameBoxes.push({ pos: [cx, yBottomFrame + fw / 2, 0], size: [spanW, fw, fd], rotY: 0 });
    if (kickplateH > fw + 0.02) {
      const kpH = kickplateH - fw;
      kickplateBoxes.push({ pos: [cx, yBottomFrame + fw + kpH / 2, 0], size: [spanW, kpH, fd * 0.86], rotY: 0 });
      frameBoxes.push({ pos: [cx, yGlassStart, 0], size: [spanW, fw * 0.72, fd], rotY: 0 });
    }
  };

  let curX = -hw + fw;
  for (const [dx0, dx1] of doorCuts) {
    addBottomSpan(curX, dx0);
    curX = Math.max(curX, dx1);
  }
  addBottomSpan(curX, hw - fw);

  for (let c = 1; c < cols; c++) {
    const mx = -hw + fw + cellW * c;
    const hitsOpening = hostedOpenings.some((op) => {
      const ox = op.offsetAlongWall ?? 0;
      const ow = op.dimensions[0];
      return Math.abs(mx - ox) < ow / 2 - 0.04;
    });
    if (hitsOpening) continue;

    if (systemId === 'frameless_spider') {
      for (let r = 1; r < rows; r++) {
        spiderParts.push({ pos: [mx, yGlassStart + cellH * r, 0], rotY: 0 });
      }
      frameBoxes.push({ pos: [mx, yGlassStart + 0.04, 0], size: [0.05, 0.08, fd * 0.7], rotY: 0 });
      frameBoxes.push({ pos: [mx, yGlassEnd - 0.04, 0], size: [0.05, 0.08, fd * 0.7], rotY: 0 });
    } else {
      const mullW = systemId === 'horizontal_ribbon' ? fw * 0.62 : fw * 0.86;
      const mullH = yGlassEnd - yGlassStart;
      frameBoxes.push({ pos: [mx, (yGlassStart + yGlassEnd) / 2, 0], size: [mullW, mullH, fd], rotY: 0 });
      if (systemId === 'mullion_transom') {
        frameBoxes.push({ pos: [mx, (yGlassStart + yGlassEnd) / 2, 0], size: [mullW * 0.72, mullH, fd + 0.028], rotY: 0 });
      }
    }
  }

  const transH = systemId === 'horizontal_ribbon' ? fw * 1.15 : systemId === 'industrial_loft' ? fw * 0.78 : fw * 0.84;

  for (let c = 0; c < cols; c++) {
    const x0 = -hw + fw + cellW * c;
    const x1 = x0 + cellW;
    const cx = (x0 + x1) / 2;

    for (let r = 0; r < rows; r++) {
      const y0 = yGlassStart + cellH * r;
      const y1 = y0 + cellH;
      const cy = (y0 + y1) / 2;

      if (isRectBlockedByOpening(x0, x1, y0, y1, h, hostedOpenings)) continue;

      const gW = Math.max(0.08, cellW - (systemId === 'frameless_spider' ? 0.008 : fw * 0.75));
      const gH = Math.max(0.08, cellH - (systemId === 'frameless_spider' ? 0.008 : transH * 0.75));
      glassBoxes.push({ pos: [cx, cy, 0], size: [gW, gH, 0.022], rotY: 0 });

      if (r < rows - 1 && systemId !== 'frameless_spider') {
        const nextBlocked = isRectBlockedByOpening(x0, x1, y1, y1 + cellH, h, hostedOpenings);
        if (!nextBlocked) {
          frameBoxes.push({ pos: [cx, y1, 0], size: [cellW, transH, fd * 0.94], rotY: 0 });
        }
      }
    }
  }

  return {
    frameBoxes,
    glassBoxes,
    spiderParts,
    kickplateBoxes,
    curvedFrameGeoms,
    curvedGlassGeoms,
    params: p,
    metrics,
  };
}
