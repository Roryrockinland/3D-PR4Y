/**
 * Site Land Plot & Road Position Engine
 * ---------------------------------------------------------------------------
 * Computes exact 2D/3D land boundary polygons, areas (Shoelace), setbacks,
 * and adjacent road strips for the New Project 2D Blueprint editor,
 * FloorPlan2D, EnvironmentTerrain3D, and A3 Site Plan (ARS-01).
 */

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const round2 = (v) => Number((Number(v) || 0).toFixed(2));

export const LAND_SHAPE_PRESETS = [
  { id: 'rect', label: 'Persegi / Kotak' },
  { id: 'trapezoid', label: 'Trapesium' },
  { id: 'l_shape', label: 'Huruf L' },
  { id: 'custom', label: 'Gambar Bebas' },
];

export const ROAD_SIDE_OPTIONS = [
  { id: 'south', label: 'Depan (Bawah)' },
  { id: 'north', label: 'Belakang (Atas)' },
  { id: 'west', label: 'Kiri' },
  { id: 'east', label: 'Kanan' },
  { id: 'south_east', label: 'Hook Depan+Kanan' },
  { id: 'south_west', label: 'Hook Depan+Kiri' },
  { id: 'none', label: 'Tanpa Jalan' },
];

export const NORTH_DIRECTION_OPTIONS = [
  { angle: 0, label: 'Utara di Atas (0°)' },
  { angle: 90, label: 'Utara di Kanan (90°)' },
  { angle: 180, label: 'Utara di Bawah (180°)' },
  { angle: 270, label: 'Utara di Kiri (270°)' },
];

/**
 * Tropical Indonesian climate & sun-orientation advisor.
 * Maps northAngle so the Solver knows where the harsh afternoon West sun hits.
 */
export function computeTropicalOrientationAdvice(northAngle = 0, roadSide = 'south') {
  const norm = ((Math.round(Number(northAngle) || 0) % 360) + 360) % 360;
  // Local screen sides clockwise: 0=North(-Z), 90=East(+X), 180=South(+Z), 270=West(-X)
  const sideAt = (deg) => {
    const a = ((deg - norm) % 360 + 360) % 360;
    if (a < 45 || a >= 315) return 'north';
    if (a < 135) return 'east';
    if (a < 225) return 'south';
    return 'west';
  };
  const hotWestSide = sideAt(270);
  const coolEastSide = sideAt(90);
  const roadFacesWest = String(roadSide || '').includes(hotWestSide);
  return {
    northAngle: norm,
    hotWestSide,
    coolEastSide,
    recommendedServiceZone: hotWestSide,
    recommendedBedroomZone: coolEastSide,
    recommendedOverstekM: roadFacesWest ? 1.2 : 0.85,
    note: `Matahari sore terpanas dari sisi ${hotWestSide.toUpperCase()} — sarankan KM/servis/gudang di ${hotWestSide.toUpperCase()}, kamar tidur di ${coolEastSide.toUpperCase()}, overstek min. ${roadFacesWest ? '1.2' : '0.85'} m.`,
  };
}

/**
 * Generates centered world XZ vertices `[{ x, z }, ...]` in meters.
 * Convention: +Z = Depan (South/Bottom on 2D), -Z = Belakang (North/Top on 2D).
 */
export function buildLandPolygonPoints({
  shape = 'rect',
  widthM = 12,
  depthM = 15,
  backWidthRatio = 0.78,
  notchRatioX = 0.35,
  notchRatioZ = 0.4,
  customPoints = null,
} = {}) {
  const w = clamp(Number(widthM) || 12, 4, 120);
  const d = clamp(Number(depthM) || 15, 4, 120);
  const hw = w / 2;
  const hd = d / 2;

  if (shape === 'custom' && Array.isArray(customPoints) && customPoints.length >= 3) {
    return customPoints.map((pt) => ({
      x: round2(Number(pt?.x) || 0),
      z: round2(Number(pt?.z) || 0),
    }));
  }

  if (shape === 'trapezoid') {
    const ratio = clamp(Number(backWidthRatio) || 0.78, 0.35, 1.45);
    const backHw = (w * ratio) / 2;
    return [
      { x: round2(-backHw), z: round2(-hd) },
      { x: round2(backHw), z: round2(-hd) },
      { x: round2(hw), z: round2(hd) },
      { x: round2(-hw), z: round2(hd) },
    ];
  }

  if (shape === 'l_shape') {
    const nx = clamp(Number(notchRatioX) || 0.35, 0.15, 0.65);
    const nz = clamp(Number(notchRatioZ) || 0.4, 0.15, 0.65);
    const cutX = round2(hw - w * nx);
    const cutZ = round2(-hd + d * nz);
    return [
      { x: round2(-hw), z: round2(-hd) },
      { x: cutX, z: round2(-hd) },
      { x: cutX, z: cutZ },
      { x: round2(hw), z: cutZ },
      { x: round2(hw), z: round2(hd) },
      { x: round2(-hw), z: round2(hd) },
    ];
  }

  // Default rectangle
  return [
    { x: round2(-hw), z: round2(-hd) },
    { x: round2(hw), z: round2(-hd) },
    { x: round2(hw), z: round2(hd) },
    { x: round2(-hw), z: round2(hd) },
  ];
}

export function computePolygonAreaM2(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return round2(Math.abs(sum) / 2);
}

export function computeLandBounds(points) {
  if (!Array.isArray(points) || points.length === 0) {
    return { minX: -6, maxX: 6, minZ: -7.5, maxZ: 7.5, widthM: 12, depthM: 15, cx: 0, cz: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    const x = Number(p?.x) || 0;
    const z = Number(p?.z) || 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return {
    minX: round2(minX),
    maxX: round2(maxX),
    minZ: round2(minZ),
    maxZ: round2(maxZ),
    widthM: round2(maxX - minX),
    depthM: round2(maxZ - minZ),
    cx: round2((minX + maxX) / 2),
    cz: round2((minZ + maxZ) / 2),
  };
}

export function computeEdgeLengths(points) {
  if (!Array.isArray(points) || points.length < 2) return [];
  const edges = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    edges.push({
      index: i,
      a,
      b,
      midX: round2((a.x + b.x) / 2),
      midZ: round2((a.z + b.z) / 2),
      lengthM: round2(Math.hypot(b.x - a.x, b.z - a.z)),
    });
  }
  return edges;
}

/**
 * Returns road strip rectangles `{ id, side, x, z, w, d, label }` centered at `(x, z)`
 * immediately outside the land boundary.
 */
export function buildRoadStrips(siteConfig) {
  if (!siteConfig || siteConfig.roadSide === 'none') return [];
  const pts =
    Array.isArray(siteConfig.points) && siteConfig.points.length >= 3
      ? siteConfig.points
      : buildLandPolygonPoints(siteConfig);
  const b = computeLandBounds(pts);
  const rw = clamp(Number(siteConfig.roadWidthM) || 5, 2.5, 20);
  const side = siteConfig.roadSide || 'south';
  const ext = rw + 3.0; // extend slightly past corners for clean road look
  const strips = [];

  const wantSouth = side === 'south' || side === 'south_east' || side === 'south_west';
  const wantNorth = side === 'north';
  const wantEast = side === 'east' || side === 'south_east';
  const wantWest = side === 'west' || side === 'south_west';

  if (wantSouth) {
    strips.push({
      id: 'road_south',
      side: 'south',
      x: b.cx,
      z: round2(b.maxZ + rw / 2),
      w: round2(b.widthM + (wantEast ? rw : 0) + (wantWest ? rw : 0) + 4),
      d: rw,
      orientation: 'h',
      label: `JALAN DEPAN (${rw}m)`,
    });
  }
  if (wantNorth) {
    strips.push({
      id: 'road_north',
      side: 'north',
      x: b.cx,
      z: round2(b.minZ - rw / 2),
      w: round2(b.widthM + 4),
      d: rw,
      orientation: 'h',
      label: `JALAN BELAKANG (${rw}m)`,
    });
  }
  if (wantEast) {
    strips.push({
      id: 'road_east',
      side: 'east',
      x: round2(b.maxX + rw / 2),
      z: b.cz,
      w: rw,
      d: round2(b.depthM + ext),
      orientation: 'v',
      label: `JALAN KANAN (${rw}m)`,
    });
  }
  if (wantWest) {
    strips.push({
      id: 'road_west',
      side: 'west',
      x: round2(b.minX - rw / 2),
      z: b.cz,
      w: rw,
      d: round2(b.depthM + ext),
      orientation: 'v',
      label: `JALAN KIRI (${rw}m)`,
    });
  }
  return strips;
}

export function createDefaultSiteConfig(overrides = {}) {
  const shape = overrides.shape || 'rect';
  const widthM = clamp(Number(overrides.widthM) || 12, 4, 120);
  const depthM = clamp(Number(overrides.depthM) || 15, 4, 120);
  const backWidthRatio = clamp(Number(overrides.backWidthRatio) || 0.78, 0.35, 1.45);
  const roadSide = overrides.roadSide || 'south';
  const roadWidthM = clamp(Number(overrides.roadWidthM) || 5, 2.5, 20);
  const northAngle = Number.isFinite(Number(overrides.northAngle))
    ? ((Math.round(Number(overrides.northAngle)) % 360) + 360) % 360
    : 0;
  const gsbFrontM = clamp(
    overrides.gsbFrontM !== undefined ? Number(overrides.gsbFrontM) : Math.min(3.0, round2(depthM * 0.2)),
    0,
    Math.max(0, depthM * 0.45)
  );
  const setbackSideM = clamp(
    overrides.setbackSideM !== undefined ? Number(overrides.setbackSideM) : 0,
    0,
    Math.max(0, widthM * 0.3)
  );
  const setbackBackM = clamp(
    overrides.setbackBackM !== undefined ? Number(overrides.setbackBackM) : Math.min(1.5, round2(depthM * 0.1)),
    0,
    Math.max(0, depthM * 0.35)
  );
  const maxKdbPct = clamp(
    overrides.maxKdbPct !== undefined ? Number(overrides.maxKdbPct) : 60,
    20,
    100
  );
  const points =
    Array.isArray(overrides.points) && overrides.points.length >= 3
      ? overrides.points.map((p) => ({ x: round2(Number(p.x) || 0), z: round2(Number(p.z) || 0) }))
      : buildLandPolygonPoints({ shape, widthM, depthM, backWidthRatio });
  const areaM2 = computePolygonAreaM2(points);
  return {
    enabled: overrides.enabled !== false,
    shape,
    widthM: round2(widthM),
    depthM: round2(depthM),
    backWidthRatio: round2(backWidthRatio),
    roadSide,
    roadWidthM: round2(roadWidthM),
    northAngle,
    gsbFrontM: round2(gsbFrontM),
    setbackSideM: round2(setbackSideM),
    setbackBackM: round2(setbackBackM),
    maxKdbPct: round2(maxKdbPct),
    points,
    areaM2,
    showInViewport: overrides.showInViewport !== false,
  };
}

/**
 * Computes the Hard Buildable Envelope after deducting GSB (road-facing setback),
 * side setbacks, rear setback, and KDB (site coverage ratio) limits.
 * Convention: +Z = Front/South, -Z = Rear/North, -X = West/Left, +X = East/Right.
 */
export function computeBuildableEnvelope(siteConfig = null, fallback = {}) {
  const cfg =
    siteConfig && (Number(siteConfig.widthM) > 0 || (Array.isArray(siteConfig.points) && siteConfig.points.length >= 3))
      ? siteConfig
      : createDefaultSiteConfig({
          widthM: Number(fallback.widthM) || 12,
          depthM: Number(fallback.depthM) || 15,
          gsbFrontM: fallback.gsbFrontM ?? 0,
          setbackSideM: fallback.setbackSideM ?? 0,
          setbackBackM: fallback.setbackBackM ?? 0,
          maxKdbPct: fallback.maxKdbPct ?? 100,
        });

  const pts =
    Array.isArray(cfg.points) && cfg.points.length >= 3
      ? cfg.points
      : buildLandPolygonPoints(cfg);
  const b = computeLandBounds(pts);
  const landAreaM2 = Number(cfg.areaM2) > 0 ? Number(cfg.areaM2) : computePolygonAreaM2(pts);

  const side = String(cfg.roadSide || 'south');
  const gsb = Math.max(0, Number(cfg.gsbFrontM) || 0);
  const sideSb = Math.max(0, Number(cfg.setbackSideM) || 0);
  const backSb = Math.max(0, Number(cfg.setbackBackM) || 0);
  const maxKdbPct = clamp(Number(cfg.maxKdbPct) || 60, 20, 100);

  // Assign road-facing GSB to the side(s) bordering the road
  const insetSouth = side.includes('south') ? gsb : side === 'north' ? backSb : sideSb;
  const insetNorth = side === 'north' ? gsb : side.includes('south') ? backSb : sideSb;
  const insetEast = side.includes('east') ? gsb : sideSb;
  const insetWest = side.includes('west') ? gsb : sideSb;

  let minX = b.minX + insetWest;
  let maxX = b.maxX - insetEast;
  let minZ = b.minZ + insetNorth;
  let maxZ = b.maxZ - insetSouth;

  // Guard against over-inset on narrow lots (keep at least 3.0m clear buildable core)
  if (maxX - minX < 3.0) {
    const midX = (b.minX + b.maxX) / 2;
    const half = Math.min(b.widthM / 2, 1.5);
    minX = midX - half;
    maxX = midX + half;
  }
  if (maxZ - minZ < 3.0) {
    const midZ = (b.minZ + b.maxZ) / 2;
    const half = Math.min(b.depthM / 2, 1.5);
    minZ = midZ - half;
    maxZ = midZ + half;
  }

  const widthM = round2(Math.max(1, maxX - minX));
  const depthM = round2(Math.max(1, maxZ - minZ));
  const envelopeAreaM2 = round2(widthM * depthM);
  const maxFootprintAreaM2 = round2(Math.min(envelopeAreaM2, (landAreaM2 * maxKdbPct) / 100));

  return {
    minX: round2(minX),
    maxX: round2(maxX),
    minZ: round2(minZ),
    maxZ: round2(maxZ),
    widthM,
    depthM,
    cx: round2((minX + maxX) / 2),
    cz: round2((minZ + maxZ) / 2),
    landAreaM2: round2(landAreaM2),
    envelopeAreaM2,
    maxFootprintAreaM2,
    gsbFrontM: round2(gsb),
    setbackSideM: round2(sideSb),
    setbackBackM: round2(backSb),
    maxKdbPct: round2(maxKdbPct),
    roadSide: side,
  };
}

export function clampPointToEnvelope(x, z, envelope, margin = 0) {
  if (!envelope) return { x: round2(x), z: round2(z), clamped: false };
  const loX = envelope.minX + margin;
  const hiX = envelope.maxX - margin;
  const loZ = envelope.minZ + margin;
  const hiZ = envelope.maxZ - margin;
  const nx = loX <= hiX ? clamp(Number(x) || 0, loX, hiX) : envelope.cx;
  const nz = loZ <= hiZ ? clamp(Number(z) || 0, loZ, hiZ) : envelope.cz;
  const clamped = Math.abs(nx - (Number(x) || 0)) > 0.01 || Math.abs(nz - (Number(z) || 0)) > 0.01;
  return { x: round2(nx), z: round2(nz), clamped };
}

export function isRectInsideEnvelope(rect, envelope, tolerance = 0.08) {
  if (!rect || !envelope) return true;
  return (
    rect.minX >= envelope.minX - tolerance &&
    rect.maxX <= envelope.maxX + tolerance &&
    rect.minZ >= envelope.minZ - tolerance &&
    rect.maxZ <= envelope.maxZ + tolerance
  );
}
