import { computeRoomRoofAtPoint, getDominantAngleFromWalls } from './roofGeometry';

export const CEILING_STYLES_META = [
  {
    id: 'flat_gypsum',
    number: 1,
    name: '1. Plafon Gypsum Datar (Flat + List Cornice)',
    shortName: 'Gypsum Datar',
    description: 'Plafon penutup gypsum datar rapi dengan list profil cornice keliling & lampu downlight LED.',
    priceMultiplier: 1.0,
  },
  {
    id: 'drop_led',
    number: 2,
    name: '2. Plafon Drop Ceiling + Cove LED Hangat',
    shortName: 'Drop + LED',
    description: 'Plafon bertingkat (up-ceiling tray) dengan hidden strip lampu cove LED hangat keliling & downlight modern.',
    priceMultiplier: 1.38,
  },
  {
    id: 'coffered',
    number: 3,
    name: '3. Plafon Coffered (Kisi Balok Klasik)',
    shortName: 'Coffered',
    description: 'Plafon mewah bermotif kotak kisi balok timbul simetris dengan titik lampu downlight di tiap panel.',
    priceMultiplier: 1.52,
  },
  {
    id: 'wood_slat',
    number: 4,
    name: '4. Plafon Kisi-Kisi Kayu Akustik (Wood Slat)',
    shortName: 'Kisi Kayu',
    description: 'Plafon panel akustik gelap berlapis deretan kisi kayu natural modern & lampu downlight hangat.',
    priceMultiplier: 1.65,
  },
];

export function getIdealCeilingTopElevation(allElements, activeLevel, levels = []) {
  const levelObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };
  const levelWalls = allElements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);

  let topWallY = (levelObj.elevation ?? 0) + 3.5;
  if (levelWalls.length > 0) {
    topWallY = Math.max(...levelWalls.map((w) => w.position[1] + w.dimensions[1] / 2));
  }

  const roofsAbove = allElements.filter((e) => {
    if (e.type !== 'roof') return false;
    const roofBaseY = e.position[1] - e.dimensions[1] / 2;
    return roofBaseY >= (levelObj.elevation ?? 0) + 2.0 && roofBaseY <= topWallY + 0.6;
  });

  if (roofsAbove.length > 0) {
    const lowestRoofBase = Math.min(...roofsAbove.map((r) => r.position[1] - r.dimensions[1] / 2));
    return Number(Math.min(topWallY, lowestRoofBase).toFixed(3));
  }

  return Number(topWallY.toFixed(3));
}

export function detectRoomCeilingAtPoint(probePoint, allElements, activeLevel, levels = [], thickness = 0.12) {
  const topY = getIdealCeilingTopElevation(allElements, activeLevel, levels);
  const centerY = Number((topY - thickness / 2).toFixed(3));

  const detected = computeRoomRoofAtPoint(probePoint, allElements, activeLevel, levels, {
    overhang: 0.04,
    pitchDeg: 28,
    roofStyle: 'flat',
  });

  if (detected && detected.detectedRoom) {
    const [cw, , cd] = detected.dimensions;
    if (cw >= 0.8 && cd >= 0.8 && cw <= 45 && cd <= 45) {
      return {
        position: [Number(detected.position[0].toFixed(3)), centerY, Number(detected.position[2].toFixed(3))],
        dimensions: [Number(cw.toFixed(2)), thickness, Number(cd.toFixed(2))],
        rotation: [...detected.rotation],
        corners: null,
        detectedRoom: true,
        sourceLabel: detected.sourceLabel,
        topElevation: topY,
        area: Number((cw * cd).toFixed(2)),
      };
    }
  }

  const snapX = Math.round((probePoint?.x ?? 0) * 2) / 2;
  const snapZ = Math.round((probePoint?.z ?? 0) * 2) / 2;
  return {
    position: [snapX, centerY, snapZ],
    dimensions: [5.0, thickness, 5.0],
    rotation: [0, 0, 0],
    corners: null,
    detectedRoom: false,
    sourceLabel: 'Area Bebas (Bawah Atap)',
    topElevation: topY,
    area: 25.0,
  };
}

export function computeBuildingCeilingEnvelope(allElements, activeLevel, levels = [], thickness = 0.12) {
  const walls = allElements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
  const targetWalls = walls.length > 0 ? walls : allElements.filter((e) => e.type === 'wall');
  const topY = getIdealCeilingTopElevation(allElements, activeLevel, levels);
  const centerY = Number((topY - thickness / 2).toFixed(3));

  if (targetWalls.length === 0) {
    return {
      position: [0, centerY, 0],
      dimensions: [8.0, thickness, 6.0],
      rotation: [0, 0, 0],
      topElevation: topY,
      sourceLabel: 'Default 8×6m',
    };
  }

  const domAngle = getDominantAngleFromWalls(targetWalls);
  const cos = Math.cos(domAngle);
  const sin = Math.sin(domAngle);

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  for (const w of targetWalls) {
    const [wx, , wz] = w.position;
    const [len, , thick] = w.dimensions;
    const rot = w.rotation?.[1] || 0;
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    const nx = Math.sin(rot);
    const nz = Math.cos(rot);

    const localPts = [
      [wx - ux * (len / 2) - nx * (thick / 2), wz - uz * (len / 2) - nz * (thick / 2)],
      [wx + ux * (len / 2) - nx * (thick / 2), wz + uz * (len / 2) - nz * (thick / 2)],
      [wx + ux * (len / 2) + nx * (thick / 2), wz + uz * (len / 2) + nz * (thick / 2)],
      [wx - ux * (len / 2) + nx * (thick / 2), wz - uz * (len / 2) + nz * (thick / 2)],
    ];

    for (const [px, pz] of localPts) {
      const u = px * cos - pz * sin;
      const v = px * sin + pz * cos;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  const cw = Math.max(1.2, Number((maxU - minU).toFixed(2)));
  const cd = Math.max(1.2, Number((maxV - minV).toFixed(2)));
  const midU = (minU + maxU) / 2;
  const midV = (minV + maxV) / 2;
  const cx = midU * cos + midV * sin;
  const cz = -midU * sin + midV * cos;

  return {
    position: [Number(cx.toFixed(3)), centerY, Number(cz.toFixed(3))],
    dimensions: [cw, thickness, cd],
    rotation: [0, Number(domAngle.toFixed(5)), 0],
    topElevation: topY,
    sourceLabel: `Denah ${targetWalls.length} Dinding`,
  };
}
