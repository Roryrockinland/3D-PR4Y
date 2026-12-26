import { isCurvedWall, sampleWallCurveAtU } from './curvedWallGeometry';

export const WALL_RAILING_STYLES = [
  {
    id: 'minimalist_vertical',
    name: '1. Pagar Besi Vertikal Minimalis (Hollow)',
    shortName: 'Besi Vertikal',
    description: 'Tiang besi hollow utama, rel atas-bawah & deretan jeruji besi vertikal rapi (gaya rumah modern minimalis).',
    pricePerM: 680000,
  },
  {
    id: 'horizontal_slat',
    name: '2. Railing Besi Horizontal Modern',
    shortName: 'Besi Horizontal',
    description: 'Bilah plat/hollow besi horizontal bertingkat sejajar dengan tiang struktural — elegan untuk balkon & pagar keliling.',
    pricePerM: 760000,
  },
  {
    id: 'glass_balcony',
    name: '3. Railing Balkon Kaca Tempered + Besi/Stainless',
    shortName: 'Kaca Balkon',
    description: 'Panel kaca tempered bening/smoke dijepit tiang stainless/besi dengan pegangan handrail atas.',
    pricePerM: 1250000,
  },
  {
    id: 'classic_wrought',
    name: '4. Besi Tempa Klasik (Tombak + Cincin)',
    shortName: 'Besi Tempa',
    description: 'Pagar besi tempa klasik lengkap dengan ujung tombak pengaman (spearhead) & ornamen cincin bulat di bagian atas.',
    pricePerM: 940000,
  },
  {
    id: 'wood_steel_combo',
    name: '5. Kombinasi Besi Hollow + Kisi Kayu (WPC)',
    shortName: 'Besi + Kayu',
    description: 'Rangka besi hollow hitam dipadu deretan bilah kisi kayu WPC/Conwood horizontal hangat bergaya tropis.',
    pricePerM: 890000,
  },
  {
    id: 'perforated_laser',
    name: '6. Panel Besi Laser-Cut / Grid Industrial',
    shortName: 'Laser-Cut',
    description: 'Rangka besi keliling dengan panel pelat metal perforasi / kisi silang industrial modern untuk privasi ekstra.',
    pricePerM: 1080000,
  },
];

export const WALL_RAILING_FINISHES = [
  { id: 'black_matte', name: 'Hitam Matte', hex: '#1e293b', metalness: 0.72, roughness: 0.34 },
  { id: 'charcoal', name: 'Charcoal Gelap', hex: '#334155', metalness: 0.75, roughness: 0.3 },
  { id: 'stainless', name: 'Silver Stainless', hex: '#cbd5e1', metalness: 0.9, roughness: 0.18 },
  { id: 'bronze_gold', name: 'Bronze / Emas Tua', hex: '#926c3a', metalness: 0.82, roughness: 0.25 },
  { id: 'white_coat', name: 'Putih Powder-Coat', hex: '#f1f5f9', metalness: 0.3, roughness: 0.4 },
  { id: 'dark_brown', name: 'Coklat Tua Besi', hex: '#4a2f1d', metalness: 0.62, roughness: 0.38 },
];

export function hasWallTopRailing(wall) {
  return Boolean(wall && wall.type === 'wall' && wall.wallRailing?.enabled);
}

export function getWallRailingStyleSpec(styleId = 'minimalist_vertical') {
  return WALL_RAILING_STYLES.find((s) => s.id === styleId) || WALL_RAILING_STYLES[0];
}

export function getWallRailingFinishSpec(finishId = 'black_matte') {
  return WALL_RAILING_FINISHES.find((f) => f.id === finishId) || WALL_RAILING_FINISHES[0];
}

export function getWallRailingParams(wall) {
  const cfg = wall?.wallRailing || {};
  const styleSpec = getWallRailingStyleSpec(cfg.style || 'minimalist_vertical');
  const finishSpec = getWallRailingFinishSpec(cfg.finish || 'black_matte');
  const height = Math.max(0.35, Math.min(2.0, Number(cfg.height) || 0.9));
  const spacing = Math.max(0.08, Math.min(0.28, Number(cfg.spacing) || 0.14));
  const [w, h] = wall?.dimensions || [4, 3.5, 0.2];
  return {
    enabled: Boolean(cfg.enabled),
    style: styleSpec.id,
    styleSpec,
    finish: finishSpec.id,
    finishSpec,
    height,
    spacing,
    wallLength: w,
    wallHeight: h,
    estimatedCost: Math.round(w * styleSpec.pricePerM * (0.7 + height * 0.33)),
  };
}

/**
 * Membangun seluruh primitif 3D railing/pagar besi di atas puncak dinding (y = +wallH/2 .. +wallH/2 + railH)
 * Mendukung dinding datar maupun dinding melengkung!
 */
export function buildWallTopRailingPrimitives(wall) {
  const p = getWallRailingParams(wall);
  if (!p.enabled) {
    return { metalBoxes: [], spearCones: [], rings: [], woodBoxes: [], glassBoxes: [], params: p };
  }

  const [w, h] = wall.dimensions;
  const baseY = h / 2;
  const rh = p.height;
  const curved = isCurvedWall(wall);

  const metalBoxes = [];
  const spearCones = [];
  const rings = [];
  const woodBoxes = [];
  const glassBoxes = [];

  const postSpanMax = curved ? 1.05 : 1.65;
  const bayCount = Math.max(1, Math.min(24, Math.ceil(w / postSpanMax)));
  const postSize = p.style === 'glass_balcony' ? 0.045 : 0.052;
  const topRailY = baseY + rh - 0.025;
  const botRailY = baseY + 0.06;

  // Helper sampel posisi & sudut di sepanjang garis puncak dinding (lurus atau lengkung)
  const sampleAt = (u) => {
    if (curved) {
      const pt = sampleWallCurveAtU(wall, u);
      return { x: pt.x, z: pt.z, rotY: pt.tangentAngle };
    }
    return { x: (u - 0.5) * w, z: 0, rotY: 0 };
  };

  // 1. Tiang Utama Vertikal (Posts) + Baseplate dudukan di atas tembok
  const baySamples = [];
  for (let i = 0; i <= bayCount; i++) {
    const u = i / bayCount;
    const pt = sampleAt(u);
    baySamples.push(pt);
    metalBoxes.push({
      pos: [pt.x, baseY + rh / 2, pt.z],
      size: [postSize, rh, postSize],
      rotY: pt.rotY,
    });
    metalBoxes.push({
      pos: [pt.x, baseY + 0.012, pt.z],
      size: [postSize * 1.9, 0.024, postSize * 1.9],
      rotY: pt.rotY,
    });
  }

  // 2. Segmen antar tiap 2 tiang (Bay)
  for (let i = 0; i < bayCount; i++) {
    const pA = baySamples[i];
    const pB = baySamples[i + 1];
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.08) continue;

    const mx = (pA.x + pB.x) / 2;
    const mz = (pA.z + pB.z) / 2;
    const segYaw = Math.atan2(-dz, dx);

    // Rel Pegangan Atas (Handrail)
    metalBoxes.push({
      pos: [mx, topRailY, mz],
      size: [segLen + 0.02, 0.045, p.style === 'glass_balcony' ? 0.058 : 0.05],
      rotY: segYaw,
    });

    if (p.style === 'minimalist_vertical') {
      // Rel bawah + jeruji besi vertikal rapat
      metalBoxes.push({ pos: [mx, botRailY, mz], size: [segLen, 0.032, 0.036], rotY: segYaw });
      const bars = Math.max(2, Math.floor(segLen / p.spacing));
      const barH = Math.max(0.15, topRailY - botRailY);
      const barMidY = (topRailY + botRailY) / 2;
      for (let b = 1; b < bars; b++) {
        const t = b / bars;
        metalBoxes.push({
          pos: [pA.x + dx * t, barMidY, pA.z + dz * t],
          size: [0.022, barH, 0.022],
          rotY: segYaw,
        });
      }
    } else if (p.style === 'horizontal_slat') {
      // Bilah plat/hollow besi horizontal bertingkat
      const slatCount = Math.max(3, Math.min(12, Math.round((rh - 0.14) / Math.max(0.08, p.spacing * 0.9))));
      for (let s = 0; s < slatCount; s++) {
        const frac = (s + 0.5) / slatCount;
        const sy = botRailY + (topRailY - botRailY - 0.04) * frac;
        metalBoxes.push({
          pos: [mx, sy, mz],
          size: [segLen - 0.02, 0.038, 0.022],
          rotY: segYaw,
        });
      }
    } else if (p.style === 'glass_balcony') {
      // Rel penjepit bawah + kaca tempered balkon
      metalBoxes.push({ pos: [mx, botRailY, mz], size: [segLen, 0.036, 0.042], rotY: segYaw });
      const glassH = Math.max(0.15, topRailY - botRailY - 0.05);
      glassBoxes.push({
        pos: [mx, (topRailY + botRailY) / 2, mz],
        size: [Math.max(0.08, segLen - 0.06), glassH, 0.018],
        rotY: segYaw,
      });
    } else if (p.style === 'classic_wrought') {
      // Besi Tempa Klasik: rel bawah + rel sub-atas + jeruji ujung tombak + cincin ornamen
      const subTopY = Math.max(botRailY + 0.12, topRailY - 0.15);
      metalBoxes.push({ pos: [mx, botRailY, mz], size: [segLen, 0.03, 0.03], rotY: segYaw });
      metalBoxes.push({ pos: [mx, subTopY, mz], size: [segLen, 0.026, 0.026], rotY: segYaw });

      const bars = Math.max(2, Math.floor(segLen / p.spacing));
      const barH = Math.max(0.15, topRailY - botRailY + 0.06);
      for (let b = 1; b < bars; b++) {
        const t = b / bars;
        const bx = pA.x + dx * t;
        const bz = pA.z + dz * t;
        metalBoxes.push({ pos: [bx, botRailY + barH / 2, bz], size: [0.018, barH, 0.018], rotY: segYaw });
        // Ujung tombak (Spearhead) menonjol di atas rel
        spearCones.push({ pos: [bx, topRailY + 0.065, bz], radius: 0.022, height: 0.09 });
        // Ornamen cincin besi tempa di pita atas setiap 2 jeruji
        if (b % 2 === 1 && subTopY < topRailY - 0.08) {
          rings.push({ pos: [bx, (topRailY + subTopY) / 2, bz], radius: 0.045, rotY: segYaw });
        }
      }
    } else if (p.style === 'wood_steel_combo') {
      // Kombinasi rangka besi + bilah kisi kayu WPC/Conwood horizontal hangat
      metalBoxes.push({ pos: [mx, botRailY, mz], size: [segLen, 0.034, 0.04], rotY: segYaw });
      const plankCount = Math.max(3, Math.min(10, Math.round((rh - 0.12) / 0.13)));
      const plankH = Math.min(0.09, ((topRailY - botRailY - 0.04) / plankCount) * 0.72);
      for (let s = 0; s < plankCount; s++) {
        const frac = (s + 0.5) / plankCount;
        const sy = botRailY + 0.02 + (topRailY - botRailY - 0.06) * frac;
        woodBoxes.push({
          pos: [mx, sy, mz],
          size: [segLen - 0.04, plankH, 0.024],
          rotY: segYaw,
        });
      }
    } else if (p.style === 'perforated_laser') {
      // Panel metal industrial + bingkai diagonal/silang pengaku modern
      metalBoxes.push({ pos: [mx, botRailY, mz], size: [segLen, 0.038, 0.042], rotY: segYaw });
      const panelH = Math.max(0.16, topRailY - botRailY - 0.04);
      const midY = (topRailY + botRailY) / 2;
      // Panel berlubang semi-transparan industrial
      glassBoxes.push({
        pos: [mx, midY, mz],
        size: [Math.max(0.08, segLen - 0.06), panelH, 0.016],
        rotY: segYaw,
        isPerforatedMetal: true,
      });
      // Garis pengaku kisi horizontal & vertikal tipis di permukaan panel
      metalBoxes.push({ pos: [mx, midY, mz], size: [segLen - 0.04, 0.02, 0.024], rotY: segYaw });
      metalBoxes.push({ pos: [mx, midY, mz], size: [0.02, panelH, 0.024], rotY: segYaw });
    }
  }

  return { metalBoxes, spearCones, rings, woodBoxes, glassBoxes, params: p };
}
