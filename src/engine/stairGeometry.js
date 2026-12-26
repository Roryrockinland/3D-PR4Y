/**
 * Mesin Tangga Arsitektural Multi-Lantai 3D-PR4Y v27.0 (Lantai 1 -> Lantai 2 sampai Lantai Berapapun).
 * 6 Variasi & Detail Teknis Presisi dengan penyempurnaan sambungan Flush ke Tapak Lantai Atas:
 * 1. 'u_shape'         : Tangga Balik (Bentuk-U) — Indung tangga struktural, kayu, balustrade kaca, tiang newel & bordes atas rata lantai
 * 2. 'helical'         : Tangga Melengkung (Heliks) — Indung tangga beton lengkung, soffit halus, walnut, kaca & jembatan tapak atas
 * 3. 'spiral_metal'    : Tangga Spiral (Logam) — Kolom as pusat baja, plat baja radial, railing pipa & platform tapak atas
 * 4. 'curved_modern'   : Tangga Melengkung Modern (Kayu/Kaca) — Kayu melayang, baja tersembunyi, kaca, Strip LED & tapak atas
 * 5. 'spiral_designer' : Tangga Spiral Melingkar (Desainer) — Beton poles, pagar kaca + braket S.S. & bordes atas rata lantai
 * 6. 'cantilever'      : Tangga Melayang Kantilever — Dinding beton bertulang, angkur baja, oak tanpa riser & tapak atas rata lantai
 */

export const STAIR_STYLES_META = [
  {
    id: 'u_shape',
    number: 1,
    name: '1. Tangga Balik (Bentuk-U)',
    shortName: 'Bentuk-U',
    description: 'Tangga balik 180° dengan bordes setengah & tapak atas rata lantai, indung tangga struktural, balustrade kaca & tiang newel.',
    defaultHasLed: false,
  },
  {
    id: 'helical',
    number: 2,
    name: '2. Tangga Melengkung (Heliks)',
    shortName: 'Heliks',
    description: 'Indung tangga beton melengkung 180° dengan finishing soffit, anak tangga kayu walnut, panel kaca lengkung & jembatan tapak atas.',
    defaultHasLed: false,
  },
  {
    id: 'spiral_metal',
    number: 3,
    name: '3. Tangga Spiral (Logam)',
    shortName: 'Spiral Logam',
    description: 'Kolom as pusat baja, anak tangga plat baja radial, railing pipa baja melingkar & platform tapak atas menyambung ke lantai.',
    defaultHasLed: false,
  },
  {
    id: 'curved_modern',
    number: 4,
    name: '4. Tangga Melengkung Modern (Kayu/Kaca)',
    shortName: 'Lengkung Modern',
    description: 'Anak tangga kayu melayang terbuka, pendukung baja tersembunyi, pagar kaca lengkung, strip lampu LED & jembatan tapak atas.',
    defaultHasLed: true,
  },
  {
    id: 'spiral_designer',
    number: 5,
    name: '5. Tangga Spiral Melingkar (Desainer)',
    shortName: 'Spiral Desainer',
    description: 'Tiang pusat & anak tangga beton poles, penguat tepi luar, pagar kaca dengan braket S.S. & bordes tapak atas.',
    defaultHasLed: false,
  },
  {
    id: 'cantilever',
    number: 6,
    name: '6. Tangga Melayang Kantilever',
    shortName: 'Kantilever',
    description: 'Dinding beton bertulang dengan dudukan baja tersembunyi, anak tangga oak melayang tanpa riser & tapak sambungan lantai atas.',
    defaultHasLed: false,
  },
];

export function normalizeStairStyle(styleId) {
  if (!styleId) return 'u_shape';
  if (styleId === 'spiral') return 'spiral_metal';
  if (styleId === 'l_shape') return 'u_shape';
  if (styleId === 'straight') return 'cantilever';
  if (STAIR_STYLES_META.some((s) => s.id === styleId)) return styleId;
  return 'u_shape';
}

export function getSortedLevels(levels = []) {
  return [...levels].sort((a, b) => (a.elevation ?? 0) - (b.elevation ?? 0));
}

export function getStairLevelSpan(stair, levels = []) {
  const sorted = getSortedLevels(levels);
  if (sorted.length < 2) {
    const baseElev = sorted[0]?.elevation ?? 0;
    const lvl1 = sorted[0] || { id: 'L1', name: 'Level 1', elevation: 0 };
    const lvl2 = { id: 'L2', name: 'Level 2', elevation: baseElev + 3.5 };
    return {
      baseLevel: lvl1,
      topLevel: lvl2,
      coveredLevels: [lvl1, lvl2],
      stories: [{ storyIndex: 0, fromLevel: lvl1, toLevel: lvl2, baseY: baseElev, topY: baseElev + 3.5, deltaH: 3.5 }],
      baseElev,
      topElev: baseElev + 3.5,
      totalHeight: 3.5,
    };
  }

  let baseIdx = sorted.findIndex((l) => l.id === (stair?.baseLevelId || stair?.levelId));
  if (baseIdx < 0) baseIdx = 0;

  let topIdx = sorted.findIndex((l) => l.id === stair?.topLevelId);
  if (topIdx <= baseIdx) {
    if (baseIdx < sorted.length - 1) topIdx = baseIdx + 1;
    else {
      topIdx = sorted.length - 1;
      baseIdx = Math.max(0, topIdx - 1);
    }
  }

  const coveredLevels = sorted.slice(baseIdx, topIdx + 1);
  const stories = [];
  for (let i = 0; i < coveredLevels.length - 1; i++) {
    const fromLevel = coveredLevels[i];
    const toLevel = coveredLevels[i + 1];
    const deltaH = Math.max(0.8, Number(((toLevel.elevation ?? 0) - (fromLevel.elevation ?? 0)).toFixed(3)));
    stories.push({
      storyIndex: i,
      fromLevel,
      toLevel,
      baseY: fromLevel.elevation ?? 0,
      topY: (fromLevel.elevation ?? 0) + deltaH,
      deltaH,
    });
  }

  const baseLevel = coveredLevels[0];
  const topLevel = coveredLevels[coveredLevels.length - 1];
  const baseElev = baseLevel.elevation ?? 0;
  const topElev = topLevel.elevation ?? baseElev + 3.5;
  const totalHeight = Math.max(0.8, Number((topElev - baseElev).toFixed(3)));

  return { baseLevel, topLevel, coveredLevels, stories, baseElev, topElev, totalHeight };
}

export function isStairVisibleOnLevel(stair, levelId, levels = []) {
  if (!stair || stair.type !== 'stair') return false;
  const span = getStairLevelSpan(stair, levels);
  return span.coveredLevels.some((l) => l.id === levelId);
}

export function computeStairMetrics(stair, levels = []) {
  const span = getStairLevelSpan(stair, levels);
  const style = normalizeStairStyle(stair?.stairStyle);
  const flightWidth = Math.max(0.8, Math.min(2.6, Number(stair?.stairWidth) || (style === 'cantilever' ? 1.2 : 1.08)));
  const treadDepth = Math.max(0.22, Math.min(0.38, Number(stair?.treadDepth) || 0.28));
  const maxRiser = Math.max(0.14, Math.min(0.22, Number(stair?.maxRiserHeight) || 0.18));

  const storyPlans = span.stories.map((st) => {
    const steps = Math.max(6, Math.ceil(st.deltaH / maxRiser));
    const riserH = st.deltaH / steps;
    return {
      ...st,
      steps,
      riserH,
      comfortFormulaCm: Number(((2 * riserH + treadDepth) * 100).toFixed(1)),
    };
  });

  const maxStepsPerStory = Math.max(...storyPlans.map((s) => s.steps), 14);
  const totalSteps = storyPlans.reduce((sum, s) => sum + s.steps, 0);
  const avgRiserH = span.totalHeight / Math.max(1, totalSteps);
  const comfortCm = Number(((2 * avgRiserH + treadDepth) * 100).toFixed(1));
  const isComfortable = comfortCm >= 57 && comfortCm <= 66;

  let width = 2.5;
  let depth = 3.8;

  if (style === 'u_shape') {
    const gap = 0.22;
    const halfSteps = Math.ceil(maxStepsPerStory / 2);
    width = flightWidth * 2 + gap;
    // Panjang presisi: bordes tengah (flightWidth) + anak tangga + bibir tapak atas (0.36m)
    depth = halfSteps * treadDepth + flightWidth + (storyPlans.length > 1 ? 0.92 : 0.36);
  } else if (style === 'helical' || style === 'curved_modern') {
    const innerR = Math.max(0.75, flightWidth * 0.72);
    const outerR = innerR + flightWidth;
    width = outerR * 2 + 0.16;
    depth = outerR * 2 + 0.16;
  } else if (style === 'spiral_metal' || style === 'spiral_designer') {
    const outerR = Math.max(0.95, flightWidth + 0.18);
    width = outerR * 2 + 0.14;
    depth = outerR * 2 + 0.14;
  } else if (style === 'cantilever') {
    const wallThick = 0.26;
    width = flightWidth + wallThick + 0.12;
    depth = (maxStepsPerStory - 1) * treadDepth + (storyPlans.length > 1 ? 1.05 : 0.42);
  }

  return {
    span,
    storyPlans,
    style,
    flightWidth,
    treadDepth,
    maxRiser,
    totalSteps,
    avgRiserH: Number(avgRiserH.toFixed(3)),
    comfortCm,
    isComfortable,
    dimensions: [
      Number(width.toFixed(2)),
      Number(span.totalHeight.toFixed(2)),
      Number(depth.toFixed(2)),
    ],
    centerY: Number((span.baseElev + span.totalHeight / 2).toFixed(3)),
  };
}

/**
 * Mengembalikan sisi keluar tangga pada lantai atas (`front` +Z | `back` -Z | `left` -X | `right` +X)
 * beserta rentang bukaan akses keluar agar railing lubang lantai atas menyisakan akses masuk yang pas!
 */
export function getStairTopArrivalInfo(stair, levels = [], storyIndex = 0) {
  const metrics = computeStairMetrics(stair, levels);
  const { style, flightWidth, dimensions } = metrics;
  const [totalW] = dimensions;
  const sign = stair?.flipDirection ? -1 : 1;

  if (style === 'u_shape') {
    const gap = 0.22;
    const x2 = sign * (flightWidth / 2 + gap / 2);
    return {
      exitSide: 'front', // +Z
      // Hanya sisi Lengan 2 (`x2`) yang terbuka sebagai akses keluar, sisi Lengan 1 tetap ber-railing aman!
      exitCenterOffset: x2,
      exitOpeningSpan: flightWidth + 0.14,
    };
  }

  if (style === 'cantilever') {
    const wallThick = 0.26;
    const wallX = sign * (-totalW / 2 + wallThick / 2);
    const treadX = wallX + sign * (wallThick / 2 + flightWidth / 2);
    return {
      exitSide: 'back', // -Z
      exitCenterOffset: treadX,
      exitOpeningSpan: flightWidth + 0.12,
    };
  }

  // Untuk tangga lengkung & spiral: tentukan sisi keluar berdasarkan sudut akhir `endAng`
  const sweepRad =
    style === 'helical'
      ? Math.PI * 1.15
      : style === 'curved_modern'
      ? Math.PI * 1.05
      : style === 'spiral_metal'
      ? Math.PI * 1.85
      : Math.PI * 1.65;
  const startAngle = (storyIndex * sweepRad) % (Math.PI * 2);
  const endAng = startAngle + sign * sweepRad;
  const ex = Math.cos(endAng);
  const ez = Math.sin(endAng);

  let exitSide = 'front';
  if (Math.abs(ex) >= Math.abs(ez)) {
    exitSide = ex >= 0 ? 'right' : 'left';
  } else {
    exitSide = ez >= 0 ? 'front' : 'back';
  }

  return {
    exitSide,
    exitCenterOffset: 0,
    exitOpeningSpan: Math.max(1.05, flightWidth + 0.22),
    endAngle: endAng,
  };
}

function pushStraightBeam(arr, pA, pB, thickX, thickY, role) {
  const dx = pB[0] - pA[0];
  const dy = pB[1] - pA[1];
  const dz = pB[2] - pA[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.04) return;
  const mx = (pA[0] + pB[0]) / 2;
  const my = (pA[1] + pB[1]) / 2;
  const mz = (pA[2] + pB[2]) / 2;
  const horiz = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx);
  const pitch = Math.atan2(dy, Math.max(0.0001, horiz));
  arr.push({
    shape: 'box',
    role,
    pos: [mx, my, mz],
    size: [len + 0.03, thickY, thickX],
    rot: [0, yaw, pitch],
  });
}

function pushGlassBalustradeRun(primitives, glassRibbons, pStart, pEnd, railH = 0.94, postCount = 3) {
  const dx = pEnd[0] - pStart[0];
  const dy = pEnd[1] - pStart[1];
  const dz = pEnd[2] - pStart[2];
  if (Math.hypot(dx, dy, dz) < 0.08) return;

  const cnt = Math.max(2, postCount);
  for (let i = 0; i < cnt; i++) {
    const t = i / (cnt - 1);
    primitives.push({
      shape: 'box',
      role: 'steel_post',
      pos: [pStart[0] + dx * t, pStart[1] + dy * t + railH / 2, pStart[2] + dz * t],
      size: [0.045, railH, 0.045],
      rot: [0, 0, 0],
    });
  }

  pushStraightBeam(
    primitives,
    [pStart[0], pStart[1] + railH, pStart[2]],
    [pEnd[0], pEnd[1] + railH, pEnd[2]],
    0.055,
    0.048,
    'handrail'
  );

  glassRibbons.push({
    bottomPts: [
      [pStart[0], pStart[1] + 0.06, pStart[2]],
      [pEnd[0], pEnd[1] + 0.06, pEnd[2]],
    ],
    topPts: [
      [pStart[0], pStart[1] + railH - 0.03, pStart[2]],
      [pEnd[0], pEnd[1] + railH - 0.03, pEnd[2]],
    ],
  });
}

/**
 * Membangun data 3D lengkap untuk semua 6 variasi tangga arsitektural + anatomi baja internal (X-Ray),
 * disempurnakan agar anak tangga terakhir & tapak sambungan atas duduk RATA SEMPURNA (`y = storyBaseY + deltaH`)
 * menempel ke tepi pelat lantai atas tanpa celah!
 */
export function buildStairPrimitives(stair, levels = []) {
  const metrics = computeStairMetrics(stair, levels);
  const { span, storyPlans, style, flightWidth, treadDepth, dimensions } = metrics;
  const [totalW, totalH, totalD] = dimensions;
  const hasRailing = stair?.hasRailing !== false;
  const hasLed = stair?.hasLed !== undefined ? Boolean(stair.hasLed) : style === 'curved_modern';
  const flip = Boolean(stair?.flipDirection);
  const sign = flip ? -1 : 1;

  const hh = totalH / 2;
  const primitives = [];
  const curves = [];
  const glassRibbons = [];
  const anatomyPrimitives = [];
  const anatomyCurves = [];

  for (const sp of storyPlans) {
    const storyBaseY = sp.baseY - span.baseElev - hh;
    const storyTopY = storyBaseY + sp.deltaH;
    const { steps, riserH, deltaH } = sp;
    const slabThick = 0.18;

    // =====================================================================
    // 1. TANGGA BALIK (BENTUK-U) — Anak Tangga Terakhir Menyambung Flush ke Tapak Atas (+Z)
    // =====================================================================
    if (style === 'u_shape') {
      const gap = 0.22;
      const steps1 = Math.ceil(steps / 2);
      const steps2 = Math.max(3, steps - steps1);
      const midY = storyBaseY + steps1 * riserH;

      const x1 = sign * (-(flightWidth / 2 + gap / 2));
      const x2 = sign * (flightWidth / 2 + gap / 2);
      const zLand = -totalD / 2 + flightWidth / 2;
      const zRunEnd = zLand + flightWidth / 2;
      const zRunStart = zRunEnd + steps1 * treadDepth;

      // Lengan 1: Anak Tangga Kayu + Riser dari lantai bawah menuju bordes tengah
      for (let i = 0; i < steps1; i++) {
        const topY = storyBaseY + (i + 1) * riserH;
        const zPos = zRunStart - (i + 0.5) * treadDepth;
        primitives.push({
          shape: 'box',
          role: 'wood_tread',
          pos: [x1, topY - 0.025, zPos],
          size: [flightWidth - 0.04, 0.05, treadDepth + 0.03],
          rot: [0, 0, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'riser',
          pos: [x1, topY - riserH / 2 - 0.02, zPos + treadDepth / 2 - 0.015],
          size: [flightWidth - 0.06, riserH, 0.03],
          rot: [0, 0, 0],
        });
        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [x1, topY - 0.055, zPos + treadDepth / 2 - 0.01],
            size: [flightWidth - 0.16, 0.016, 0.02],
            rot: [0, 0, 0],
          });
        }
      }

      // Indung Tangga Struktural Lengan 1 (dari lantai dasar sampai bordes tengah)
      const sOff = flightWidth / 2 - 0.02;
      pushStraightBeam(primitives, [x1 - sOff, storyBaseY + 0.06, zRunStart], [x1 - sOff, midY - 0.06, zRunEnd], 0.07, 0.28, 'stringer');
      pushStraightBeam(primitives, [x1 + sOff, storyBaseY + 0.06, zRunStart], [x1 + sOff, midY - 0.06, zRunEnd], 0.07, 0.28, 'stringer');

      // Bordes Setengah (Half Landing) + Penguat Dinding
      primitives.push({
        shape: 'box',
        role: 'landing',
        pos: [0, midY - slabThick / 2, zLand],
        size: [totalW, slabThick, flightWidth],
        rot: [0, 0, 0],
      });
      primitives.push({
        shape: 'box',
        role: 'steel_bracket',
        pos: [0, midY - slabThick - 0.06, -totalD / 2 + 0.05],
        size: [totalW * 0.94, 0.12, 0.08],
        rot: [0, 0, 0],
      });

      // Lengan 2: Anak Tangga (steps2 - 1 trap naik) lalu riser terakhir tepat naik ke Tapak Lantai Atas!
      const risingTreads2 = Math.max(2, steps2 - 1);
      for (let j = 0; j < risingTreads2; j++) {
        const topY = midY + (j + 1) * riserH;
        const zPos = zRunEnd + (j + 0.5) * treadDepth;
        primitives.push({
          shape: 'box',
          role: 'wood_tread',
          pos: [x2, topY - 0.025, zPos],
          size: [flightWidth - 0.04, 0.05, treadDepth + 0.03],
          rot: [0, 0, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'riser',
          pos: [x2, topY - riserH / 2 - 0.02, zPos - treadDepth / 2 + 0.015],
          size: [flightWidth - 0.06, riserH, 0.03],
          rot: [0, 0, 0],
        });
        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [x2, topY - 0.055, zPos - treadDepth / 2 + 0.01],
            size: [flightWidth - 0.16, 0.016, 0.02],
            rot: [0, 0, 0],
          });
        }
      }

      // Riser Terakhir & Jembatan Tapak Atas (TOP LANDING FLUSH y = storyTopY, menyambung langsung ke tepi lubang lantai atas!)
      const zRun2End = zRunEnd + risingTreads2 * treadDepth;
      primitives.push({
        shape: 'box',
        role: 'riser',
        pos: [x2, storyTopY - riserH / 2, zRun2End + 0.015],
        size: [flightWidth - 0.04, riserH, 0.03],
        rot: [0, 0, 0],
      });

      const targetFrontZ = totalD / 2 + 0.12; // overlap 12cm ke tepi pelat lantai atas agar benar-benar menapak rapat!
      const topLandD = Math.max(0.38, targetFrontZ - zRun2End);
      const isIntermediateStory = sp.storyIndex < storyPlans.length - 1;
      primitives.push({
        shape: 'box',
        role: 'landing',
        pos: [isIntermediateStory ? 0 : x2, storyTopY - slabThick / 2, zRun2End + topLandD / 2],
        size: [isIntermediateStory ? totalW : flightWidth, slabThick, topLandD],
        rot: [0, 0, 0],
      });
      // Nosing kayu penutup sambungan tapak atas agar terlihat rapi & mulus
      primitives.push({
        shape: 'box',
        role: 'wood_tread',
        pos: [x2, storyTopY - 0.016, zRun2End + topLandD / 2],
        size: [flightWidth - 0.02, 0.032, topLandD + 0.02],
        rot: [0, 0, 0],
      });

      // Indung Tangga Struktural Lengan 2 menyambung sampai bawah tapak atas
      pushStraightBeam(primitives, [x2 - sOff, midY - 0.06, zRunEnd], [x2 - sOff, storyTopY - 0.08, zRun2End + 0.08], 0.07, 0.28, 'stringer');
      pushStraightBeam(primitives, [x2 + sOff, midY - 0.06, zRunEnd], [x2 + sOff, storyTopY - 0.08, zRun2End + 0.08], 0.07, 0.28, 'stringer');

      // Balustrade Kaca + Tiang Newel + Pegangan Tangan Baja
      if (hasRailing) {
        const out1 = x1 - sign * sOff;
        const in1 = x1 + sign * sOff;
        const in2 = x2 - sign * sOff;
        const out2 = x2 + sign * sOff;
        const zBack = -totalD / 2 + 0.05;
        pushGlassBalustradeRun(primitives, glassRibbons, [out1, storyBaseY + riserH, zRunStart], [out1, midY, zBack], 0.94, 4);
        pushGlassBalustradeRun(primitives, glassRibbons, [in1, storyBaseY + riserH, zRunStart], [in1, midY, zRunEnd], 0.94, 3);
        pushGlassBalustradeRun(primitives, glassRibbons, [out1, midY, zBack], [out2, midY, zBack], 0.94, 3);
        pushGlassBalustradeRun(primitives, glassRibbons, [in2, midY, zRunEnd], [in2, storyTopY, zRun2End + 0.08], 0.94, 3);
        pushGlassBalustradeRun(primitives, glassRibbons, [out2, midY, zBack], [out2, storyTopY, zRun2End + 0.08], 0.94, 4);
      }

      // Anatomi Besi Penyangga Internal (X-Ray)
      pushStraightBeam(anatomyPrimitives, [x1 - sOff * 0.7, storyBaseY, zRunStart], [x1 - sOff * 0.7, midY - 0.08, zRunEnd], 0.05, 0.14, 'anatomy_steel');
      pushStraightBeam(anatomyPrimitives, [x1 + sOff * 0.7, storyBaseY, zRunStart], [x1 + sOff * 0.7, midY - 0.08, zRunEnd], 0.05, 0.14, 'anatomy_steel');
      pushStraightBeam(anatomyPrimitives, [x2 - sOff * 0.7, midY - 0.08, zRunEnd], [x2 - sOff * 0.7, storyTopY - 0.08, zRun2End + 0.1], 0.05, 0.14, 'anatomy_steel');
      pushStraightBeam(anatomyPrimitives, [x2 + sOff * 0.7, midY - 0.08, zRunEnd], [x2 + sOff * 0.7, storyTopY - 0.08, zRun2End + 0.1], 0.05, 0.14, 'anatomy_steel');
      for (let r = -2; r <= 2; r++) {
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_rebar',
          pos: [0, midY - slabThick / 2, zLand + (r / 4) * (flightWidth * 0.8)],
          size: [totalW * 0.94, 0.025, 0.025],
          rot: [0, 0, 0],
        });
      }
      for (let r = -3; r <= 3; r++) {
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_rebar',
          pos: [(r / 6) * (totalW * 0.9), midY - slabThick / 2, zLand],
          size: [0.025, 0.025, flightWidth * 0.9],
          rot: [0, 0, 0],
        });
      }
    }

    // =====================================================================
    // 2. TANGGA MELENGKUNG (HELIKS) — Indung Beton Lengkung + Jembatan Tapak Atas Flush
    // =====================================================================
    else if (style === 'helical') {
      const innerR = Math.max(0.75, flightWidth * 0.72);
      const outerR = innerR + flightWidth;
      const midR = (innerR + outerR) / 2;
      const sweepRad = Math.PI * 1.15;
      const startAngle = (sp.storyIndex * sweepRad) % (Math.PI * 2);

      const innerGlassBot = [];
      const innerGlassTop = [];
      const outerGlassBot = [];
      const outerGlassTop = [];
      const innerRailPts = [];
      const outerRailPts = [];
      const spineRebarInner = [];
      const spineRebarOuter = [];

      const risingSteps = Math.max(5, steps - 1);
      for (let i = 0; i < risingSteps; i++) {
        const t = i / risingSteps;
        const ang = startAngle + sign * t * sweepRad;
        const topY = storyBaseY + (i + 1) * riserH;
        const treadArcLen = (sweepRad * midR) / risingSteps;

        primitives.push({
          shape: 'box',
          role: 'concrete_body',
          pos: [Math.cos(ang) * midR, topY - riserH * 0.95, Math.sin(ang) * midR],
          size: [flightWidth + 0.08, riserH * 1.65, treadArcLen * 1.32],
          rot: [0, -ang, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'concrete_body',
          pos: [Math.cos(ang) * (outerR + 0.02), topY - riserH * 0.35, Math.sin(ang) * (outerR + 0.02)],
          size: [0.1, riserH * 1.9, treadArcLen * 1.28],
          rot: [0, -ang, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'concrete_body',
          pos: [Math.cos(ang) * (innerR - 0.02), topY - riserH * 0.35, Math.sin(ang) * (innerR - 0.02)],
          size: [0.1, riserH * 1.9, treadArcLen * 1.28],
          rot: [0, -ang, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'walnut_tread',
          pos: [Math.cos(ang) * midR, topY - 0.022, Math.sin(ang) * midR],
          size: [flightWidth - 0.04, 0.045, treadArcLen * 1.15],
          rot: [0, -ang, 0],
        });
        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [Math.cos(ang) * midR, topY - 0.05, Math.sin(ang) * midR],
            size: [flightWidth - 0.18, 0.016, 0.02],
            rot: [0, -ang, 0],
          });
        }

        const rIn = innerR - 0.01;
        const rOut = outerR + 0.01;
        innerGlassBot.push([Math.cos(ang) * rIn, topY + 0.02, Math.sin(ang) * rIn]);
        innerGlassTop.push([Math.cos(ang) * rIn, topY + 0.94, Math.sin(ang) * rIn]);
        outerGlassBot.push([Math.cos(ang) * rOut, topY + 0.02, Math.sin(ang) * rOut]);
        outerGlassTop.push([Math.cos(ang) * rOut, topY + 0.94, Math.sin(ang) * rOut]);
        innerRailPts.push([Math.cos(ang) * rIn, topY + 0.96, Math.sin(ang) * rIn]);
        outerRailPts.push([Math.cos(ang) * rOut, topY + 0.96, Math.sin(ang) * rOut]);

        spineRebarInner.push([Math.cos(ang) * (innerR + 0.14), topY - riserH * 0.95, Math.sin(ang) * (innerR + 0.14)]);
        spineRebarOuter.push([Math.cos(ang) * (outerR - 0.14), topY - riserH * 0.95, Math.sin(ang) * (outerR - 0.14)]);
        if (i % 2 === 0) {
          anatomyPrimitives.push({
            shape: 'box',
            role: 'anatomy_rebar',
            pos: [Math.cos(ang) * midR, topY - riserH * 0.95, Math.sin(ang) * midR],
            size: [flightWidth * 0.82, 0.025, 0.025],
            rot: [0, -ang, 0],
          });
        }
      }

      // Tapak Sambungan Atas Flush ke Pelat Lantai Atas (di `endAng` menyentuh tepi lubang lantai atas!)
      const endAng = startAngle + sign * sweepRad;
      const rIn = innerR - 0.01;
      const rOut = outerR + 0.01;
      innerGlassBot.push([Math.cos(endAng) * rIn, storyTopY + 0.02, Math.sin(endAng) * rIn]);
      innerGlassTop.push([Math.cos(endAng) * rIn, storyTopY + 0.94, Math.sin(endAng) * rIn]);
      outerGlassBot.push([Math.cos(endAng) * rOut, storyTopY + 0.02, Math.sin(endAng) * rOut]);
      outerGlassTop.push([Math.cos(endAng) * rOut, storyTopY + 0.94, Math.sin(endAng) * rOut]);
      innerRailPts.push([Math.cos(endAng) * rIn, storyTopY + 0.96, Math.sin(endAng) * rIn]);
      outerRailPts.push([Math.cos(endAng) * rOut, storyTopY + 0.96, Math.sin(endAng) * rOut]);

      primitives.push({
        shape: 'box',
        role: 'landing',
        pos: [Math.cos(endAng) * (midR + 0.15), storyTopY - slabThick / 2, Math.sin(endAng) * (midR + 0.15)],
        size: [flightWidth + 0.42, slabThick, 0.95],
        rot: [0, -endAng, 0],
      });
      primitives.push({
        shape: 'box',
        role: 'walnut_tread',
        pos: [Math.cos(endAng) * (midR + 0.15), storyTopY - 0.016, Math.sin(endAng) * (midR + 0.15)],
        size: [flightWidth + 0.36, 0.032, 0.92],
        rot: [0, -endAng, 0],
      });

      if (hasRailing) {
        glassRibbons.push({ bottomPts: innerGlassBot, topPts: innerGlassTop });
        glassRibbons.push({ bottomPts: outerGlassBot, topPts: outerGlassTop });
        curves.push({ role: 'handrail', points: innerRailPts, radius: 0.028 });
        curves.push({ role: 'handrail', points: outerRailPts, radius: 0.028 });
      }

      anatomyCurves.push({ role: 'anatomy_steel', points: spineRebarInner, radius: 0.03 });
      anatomyCurves.push({ role: 'anatomy_steel', points: spineRebarOuter, radius: 0.03 });
    }

    // =====================================================================
    // 3. TANGGA SPIRAL (LOGAM) — Platform Tapak Atas Flush Menempel Tepi Lantai Atas
    // =====================================================================
    else if (style === 'spiral_metal') {
      const outerR = Math.max(0.95, flightWidth + 0.16);
      const coreR = Math.max(0.11, outerR * 0.11);
      const treadLen = outerR - coreR * 0.55;
      const sweepRad = Math.PI * 1.85;
      const startAngle = (sp.storyIndex * sweepRad) % (Math.PI * 2);

      // Kolom As Pusat Baja naik sampai tinggi railing lantai atas (+0.96m)
      primitives.push({
        shape: 'cylinder',
        role: 'metal_core',
        pos: [0, storyBaseY + (deltaH + 0.96) / 2, 0],
        size: [coreR * 2, deltaH + 0.96, coreR * 2],
        rot: [0, 0, 0],
      });
      if (sp.storyIndex === 0) {
        primitives.push({
          shape: 'cylinder',
          role: 'steel_bracket',
          pos: [0, storyBaseY + 0.03, 0],
          size: [coreR * 3.8, 0.06, coreR * 3.8],
          rot: [0, 0, 0],
        });
      }

      const railTop = [];
      const railMid1 = [];
      const railMid2 = [];
      const coreSpiralRebar = [];

      const risingSteps = Math.max(5, steps - 1);
      for (let i = 0; i < risingSteps; i++) {
        const ang = startAngle + sign * (i / risingSteps) * sweepRad;
        const topY = storyBaseY + (i + 1) * riserH;
        const rMid = coreR * 0.65 + treadLen / 2;
        const stepW = Math.max(0.24, (sweepRad * rMid * 1.12) / risingSteps);

        primitives.push({
          shape: 'box',
          role: 'metal_tread',
          pos: [Math.cos(ang) * rMid, topY - 0.025, Math.sin(ang) * rMid],
          size: [treadLen, 0.05, stepW],
          rot: [0, -ang, 0],
        });
        primitives.push({
          shape: 'box',
          role: 'steel_post',
          pos: [Math.cos(ang) * rMid, topY - 0.07, Math.sin(ang) * rMid],
          size: [treadLen * 0.88, 0.045, 0.04],
          rot: [0, -ang, 0],
        });

        const rEdge = outerR - 0.03;
        if (hasRailing) {
          primitives.push({
            shape: 'cylinder',
            role: 'steel_post',
            pos: [Math.cos(ang) * rEdge, topY + 0.46, Math.sin(ang) * rEdge],
            size: [0.028, 0.94, 0.028],
            rot: [0, 0, 0],
          });
          railTop.push([Math.cos(ang) * rEdge, topY + 0.94, Math.sin(ang) * rEdge]);
          railMid1.push([Math.cos(ang) * rEdge, topY + 0.62, Math.sin(ang) * rEdge]);
          railMid2.push([Math.cos(ang) * rEdge, topY + 0.32, Math.sin(ang) * rEdge]);
        }

        anatomyPrimitives.push({
          shape: 'cylinder',
          role: 'anatomy_rebar',
          pos: [0, topY - 0.05, 0],
          size: [coreR * 2.4, 0.05, coreR * 2.4],
          rot: [0, 0, 0],
        });
        coreSpiralRebar.push([Math.cos(ang) * (rMid * 0.7), topY - 0.06, Math.sin(ang) * (rMid * 0.7)]);
      }

      // Platform Tapak Atas Baja — rata persis `storyTopY` & menjulur sampai tepi lubang lantai atas!
      const endAng = startAngle + sign * sweepRad;
      const platLen = outerR + 0.14;
      primitives.push({
        shape: 'box',
        role: 'metal_tread',
        pos: [Math.cos(endAng) * (platLen * 0.52), storyTopY - 0.05, Math.sin(endAng) * (platLen * 0.52)],
        size: [platLen, 0.1, Math.max(0.95, outerR * 0.85)],
        rot: [0, -endAng, 0],
      });

      if (hasRailing) {
        const rEdge = outerR - 0.03;
        railTop.push([Math.cos(endAng) * rEdge, storyTopY + 0.94, Math.sin(endAng) * rEdge]);
        railMid1.push([Math.cos(endAng) * rEdge, storyTopY + 0.62, Math.sin(endAng) * rEdge]);
        railMid2.push([Math.cos(endAng) * rEdge, storyTopY + 0.32, Math.sin(endAng) * rEdge]);
        curves.push({ role: 'handrail', points: railTop, radius: 0.026 });
        curves.push({ role: 'steel_post', points: railMid1, radius: 0.014 });
        curves.push({ role: 'steel_post', points: railMid2, radius: 0.014 });
      }
      anatomyPrimitives.push({
        shape: 'cylinder',
        role: 'anatomy_steel',
        pos: [0, storyBaseY + deltaH / 2, 0],
        size: [coreR * 1.2, deltaH + 0.6, coreR * 1.2],
        rot: [0, 0, 0],
      });
      anatomyCurves.push({ role: 'anatomy_steel', points: coreSpiralRebar, radius: 0.022 });
    }

    // =====================================================================
    // 4. TANGGA MELENGKUNG MODERN (KAYU/KACA + LED) — Jembatan Tapak Atas Flush
    // =====================================================================
    else if (style === 'curved_modern') {
      const innerR = Math.max(0.75, flightWidth * 0.72);
      const outerR = innerR + flightWidth;
      const midR = (innerR + outerR) / 2;
      const sweepRad = Math.PI * 1.05;
      const startAngle = (sp.storyIndex * sweepRad) % (Math.PI * 2);

      const spinePts = [];
      const inGlassB = [];
      const inGlassT = [];
      const outGlassB = [];
      const outGlassT = [];
      const inRail = [];
      const outRail = [];

      const risingSteps = Math.max(5, steps - 1);
      for (let i = 0; i < risingSteps; i++) {
        const ang = startAngle + sign * (i / risingSteps) * sweepRad;
        const topY = storyBaseY + (i + 1) * riserH;
        const treadArc = (sweepRad * midR) / risingSteps;

        primitives.push({
          shape: 'box',
          role: 'wood_tread',
          pos: [Math.cos(ang) * midR, topY - 0.032, Math.sin(ang) * midR],
          size: [flightWidth, 0.065, treadArc * 0.96],
          rot: [0, -ang, 0],
        });
        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [Math.cos(ang) * midR, topY - 0.07, Math.sin(ang) * midR],
            size: [flightWidth * 0.88, 0.018, 0.032],
            rot: [0, -ang, 0],
          });
        }

        spinePts.push([Math.cos(ang) * midR, topY - 0.14, Math.sin(ang) * midR]);
        primitives.push({
          shape: 'box',
          role: 'hidden_steel',
          pos: [Math.cos(ang) * midR, topY - 0.095, Math.sin(ang) * midR],
          size: [flightWidth * 0.45, 0.06, 0.08],
          rot: [0, -ang, 0],
        });
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_rebar',
          pos: [Math.cos(ang) * midR, topY - 0.08, Math.sin(ang) * midR],
          size: [flightWidth * 0.84, 0.04, 0.06],
          rot: [0, -ang, 0],
        });

        const rIn = innerR - 0.01;
        const rOut = outerR + 0.01;
        inGlassB.push([Math.cos(ang) * rIn, topY - 0.05, Math.sin(ang) * rIn]);
        inGlassT.push([Math.cos(ang) * rIn, topY + 0.95, Math.sin(ang) * rIn]);
        outGlassB.push([Math.cos(ang) * rOut, topY - 0.05, Math.sin(ang) * rOut]);
        outGlassT.push([Math.cos(ang) * rOut, topY + 0.95, Math.sin(ang) * rOut]);
        inRail.push([Math.cos(ang) * rIn, topY + 0.96, Math.sin(ang) * rIn]);
        outRail.push([Math.cos(ang) * rOut, topY + 0.96, Math.sin(ang) * rOut]);
      }

      const endAng = startAngle + sign * sweepRad;
      spinePts.push([Math.cos(endAng) * midR, storyTopY - 0.14, Math.sin(endAng) * midR]);
      curves.push({ role: 'hidden_steel', points: spinePts, radius: 0.085 });
      anatomyCurves.push({ role: 'anatomy_steel', points: spinePts, radius: 0.065 });

      // Tapak Sambungan Atas Flush ke Pelat Lantai Atas
      primitives.push({
        shape: 'box',
        role: 'landing',
        pos: [Math.cos(endAng) * (midR + 0.14), storyTopY - 0.075, Math.sin(endAng) * (midR + 0.14)],
        size: [flightWidth + 0.36, 0.15, 0.9],
        rot: [0, -endAng, 0],
      });
      primitives.push({
        shape: 'box',
        role: 'wood_tread',
        pos: [Math.cos(endAng) * (midR + 0.14), storyTopY - 0.018, Math.sin(endAng) * (midR + 0.14)],
        size: [flightWidth + 0.32, 0.036, 0.88],
        rot: [0, -endAng, 0],
      });

      if (hasRailing) {
        const rIn = innerR - 0.01;
        const rOut = outerR + 0.01;
        inGlassB.push([Math.cos(endAng) * rIn, storyTopY - 0.05, Math.sin(endAng) * rIn]);
        inGlassT.push([Math.cos(endAng) * rIn, storyTopY + 0.95, Math.sin(endAng) * rIn]);
        outGlassB.push([Math.cos(endAng) * rOut, storyTopY - 0.05, Math.sin(endAng) * rOut]);
        outGlassT.push([Math.cos(endAng) * rOut, storyTopY + 0.95, Math.sin(endAng) * rOut]);
        inRail.push([Math.cos(endAng) * rIn, storyTopY + 0.96, Math.sin(endAng) * rIn]);
        outRail.push([Math.cos(endAng) * rOut, storyTopY + 0.96, Math.sin(endAng) * rOut]);
        glassRibbons.push({ bottomPts: inGlassB, topPts: inGlassT });
        glassRibbons.push({ bottomPts: outGlassB, topPts: outGlassT });
        curves.push({ role: 'handrail', points: inRail, radius: 0.022 });
        curves.push({ role: 'handrail', points: outRail, radius: 0.022 });
      }
    }

    // =====================================================================
    // 5. TANGGA SPIRAL MELINGKAR (DESAINER) — Bordes Beton Poles Flush ke Tapak Atas
    // =====================================================================
    else if (style === 'spiral_designer') {
      const outerR = Math.max(1.0, flightWidth + 0.18);
      const coreR = Math.max(0.15, outerR * 0.15);
      const treadLen = outerR - coreR * 0.65;
      const sweepRad = Math.PI * 1.65;
      const startAngle = (sp.storyIndex * sweepRad) % (Math.PI * 2);

      primitives.push({
        shape: 'cylinder',
        role: 'polished_concrete',
        pos: [0, storyBaseY + (deltaH + 0.94) / 2, 0],
        size: [coreR * 2, deltaH + 0.94, coreR * 2],
        rot: [0, 0, 0],
      });

      const outGlassB = [];
      const outGlassT = [];
      const outRail = [];
      const inRail = [];
      const skirtPts = [];
      const rebarSpiral = [];

      const risingSteps = Math.max(5, steps - 1);
      for (let i = 0; i < risingSteps; i++) {
        const ang = startAngle + sign * (i / risingSteps) * sweepRad;
        const topY = storyBaseY + (i + 1) * riserH;
        const rMid = coreR * 0.72 + treadLen / 2;
        const stepW = Math.max(0.26, (sweepRad * rMid * 1.18) / risingSteps);

        primitives.push({
          shape: 'box',
          role: 'polished_concrete',
          pos: [Math.cos(ang) * rMid, topY - riserH * 0.48, Math.sin(ang) * rMid],
          size: [treadLen, riserH * 0.96, stepW],
          rot: [0, -ang, 0],
        });

        skirtPts.push([Math.cos(ang) * (outerR + 0.02), topY - riserH * 0.55, Math.sin(ang) * (outerR + 0.02)]);

        if (hasRailing && i % 2 === 0) {
          primitives.push({
            shape: 'cylinder',
            role: 'steel_bracket',
            pos: [Math.cos(ang) * (outerR + 0.045), topY - 0.04, Math.sin(ang) * (outerR + 0.045)],
            size: [0.055, 0.07, 0.055],
            rot: [0, -ang, Math.PI / 2],
          });
        }

        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [Math.cos(ang) * rMid, topY - riserH * 0.92, Math.sin(ang) * rMid],
            size: [treadLen * 0.8, 0.016, 0.024],
            rot: [0, -ang, 0],
          });
        }

        const rGlass = outerR + 0.05;
        outGlassB.push([Math.cos(ang) * rGlass, topY - 0.08, Math.sin(ang) * rGlass]);
        outGlassT.push([Math.cos(ang) * rGlass, topY + 0.94, Math.sin(ang) * rGlass]);
        outRail.push([Math.cos(ang) * rGlass, topY + 0.96, Math.sin(ang) * rGlass]);
        inRail.push([Math.cos(ang) * (coreR + 0.06), topY + 0.88, Math.sin(ang) * (coreR + 0.06)]);
        rebarSpiral.push([Math.cos(ang) * rMid, topY - riserH * 0.6, Math.sin(ang) * rMid]);
      }

      // Area Bordes Atas Beton Poles — Flush persis `storyTopY` & menyambung ke tepi lubang lantai atas!
      const endAng = startAngle + sign * sweepRad;
      const platLen = outerR + 0.16;
      primitives.push({
        shape: 'box',
        role: 'polished_concrete',
        pos: [Math.cos(endAng) * (platLen * 0.54), storyTopY - 0.09, Math.sin(endAng) * (platLen * 0.54)],
        size: [platLen, 0.18, Math.max(0.95, outerR * 0.88)],
        rot: [0, -endAng, 0],
      });

      skirtPts.push([Math.cos(endAng) * (outerR + 0.02), storyTopY - 0.09, Math.sin(endAng) * (outerR + 0.02)]);
      curves.push({ role: 'polished_concrete', points: skirtPts, radius: 0.085 });
      if (hasRailing) {
        const rGlass = outerR + 0.05;
        outGlassB.push([Math.cos(endAng) * rGlass, storyTopY - 0.08, Math.sin(endAng) * rGlass]);
        outGlassT.push([Math.cos(endAng) * rGlass, storyTopY + 0.94, Math.sin(endAng) * rGlass]);
        outRail.push([Math.cos(endAng) * rGlass, storyTopY + 0.96, Math.sin(endAng) * rGlass]);
        inRail.push([Math.cos(endAng) * (coreR + 0.06), storyTopY + 0.88, Math.sin(endAng) * (coreR + 0.06)]);
        glassRibbons.push({ bottomPts: outGlassB, topPts: outGlassT });
        curves.push({ role: 'handrail', points: outRail, radius: 0.026 });
        curves.push({ role: 'handrail', points: inRail, radius: 0.022 });
      }

      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        anatomyPrimitives.push({
          shape: 'cylinder',
          role: 'anatomy_steel',
          pos: [Math.cos(a) * (coreR * 0.55), storyBaseY + deltaH / 2, Math.sin(a) * (coreR * 0.55)],
          size: [0.026, deltaH + 0.5, 0.026],
          rot: [0, 0, 0],
        });
      }
      anatomyCurves.push({ role: 'anatomy_steel', points: rebarSpiral, radius: 0.028 });
    }

    // =====================================================================
    // 6. TANGGA MELAYANG KANTILEVER — Anak Tangga Terakhir & Tapak Atas Menyambung Flush ke Lantai Atas (-Z)
    // =====================================================================
    else {
      const wallThick = 0.26;
      const risingSteps = Math.max(5, steps - 1);
      const runLen = risingSteps * treadDepth;
      const startZ = totalD / 2;
      const endZ = startZ - runLen;

      const wallX = sign * (-totalW / 2 + wallThick / 2);
      const treadX = wallX + sign * (wallThick / 2 + flightWidth / 2);
      const glassX = treadX + sign * (flightWidth / 2 - 0.03);

      // Dinding Beton Bertulang Penumpu (rata persis sampai tinggi lantai atas `storyTopY`)
      primitives.push({
        shape: 'box',
        role: 'concrete_wall',
        pos: [wallX, storyBaseY + deltaH / 2, 0],
        size: [wallThick, deltaH, totalD],
        rot: [0, 0, 0],
      });

      // Anak Tangga Oak Kantilever Melayang (NO RISER) naik dari bawah hingga 1 optrede di bawah lantai atas
      for (let i = 0; i < risingSteps; i++) {
        const topY = storyBaseY + (i + 1) * riserH;
        const zPos = startZ - (i + 0.5) * treadDepth;

        primitives.push({
          shape: 'box',
          role: 'oak_tread',
          pos: [treadX, topY - 0.04, zPos],
          size: [flightWidth, 0.08, treadDepth * 0.96],
          rot: [0, 0, 0],
        });

        if (hasLed) {
          primitives.push({
            shape: 'box',
            role: 'led',
            pos: [treadX, topY - 0.085, zPos + treadDepth * 0.35],
            size: [flightWidth * 0.9, 0.016, 0.025],
            rot: [0, 0, 0],
          });
        }

        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_steel',
          pos: [wallX + sign * (flightWidth * 0.38), topY - 0.04, zPos - 0.05],
          size: [flightWidth * 0.85 + wallThick * 0.7, 0.032, 0.032],
          rot: [0, 0, 0],
        });
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_steel',
          pos: [wallX + sign * (flightWidth * 0.38), topY - 0.04, zPos + 0.05],
          size: [flightWidth * 0.85 + wallThick * 0.7, 0.032, 0.032],
          rot: [0, 0, 0],
        });
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_rebar',
          pos: [wallX, topY - 0.04, zPos],
          size: [0.06, 0.14, treadDepth * 0.82],
          rot: [0, 0, 0],
        });
      }

      // Tapak Sambungan Lantai Atas (Flush `storyTopY`, overlap 12cm ke tepi pelat lantai atas!)
      const targetBackZ = -totalD / 2 - 0.12;
      const landD = Math.max(0.42, endZ - targetBackZ);
      primitives.push({
        shape: 'box',
        role: 'landing',
        pos: [treadX, storyTopY - slabThick / 2, endZ - landD / 2],
        size: [flightWidth, slabThick, landD],
        rot: [0, 0, 0],
      });
      primitives.push({
        shape: 'box',
        role: 'oak_tread',
        pos: [treadX, storyTopY - 0.02, endZ - landD / 2],
        size: [flightWidth, 0.04, landD + 0.02],
        rot: [0, 0, 0],
      });

      if (hasRailing) {
        pushGlassBalustradeRun(
          primitives,
          glassRibbons,
          [glassX, storyBaseY + riserH, startZ - treadDepth / 2],
          [glassX, storyTopY, endZ - 0.06],
          0.95,
          Math.min(6, Math.ceil(steps / 4) + 1)
        );
      }

      const vBarCount = Math.max(4, Math.floor(totalD / 0.55));
      for (let v = 0; v <= vBarCount; v++) {
        const vz = -totalD / 2 + 0.12 + ((totalD - 0.24) * v) / vBarCount;
        anatomyPrimitives.push({
          shape: 'box',
          role: 'anatomy_rebar',
          pos: [wallX, storyBaseY + deltaH / 2, vz],
          size: [0.025, deltaH, 0.025],
          rot: [0, 0, 0],
        });
      }
      pushStraightBeam(
        anatomyPrimitives,
        [wallX, storyBaseY + 0.1, startZ],
        [wallX, storyTopY - 0.05, endZ],
        0.06,
        0.24,
        'anatomy_steel'
      );
    }
  }

  return {
    primitives,
    curves,
    glassRibbons,
    anatomyPrimitives,
    anatomyCurves,
    metrics,
  };
}
