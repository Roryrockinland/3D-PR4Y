/**
 * Smart GLB detection, gravity drop-to-surface, wall-snapping,
 * furniture wall/corner magnet (no overlap), and wall-mounted TV helpers.
 * Pure, side-effect-free math utilities so no core BIM store or exporter is disturbed.
 */

const DOOR_KW = /\b(door|pintu|gate|gerbang|portal)\b/i;
const WINDOW_KW = /\b(window|jendela|kusen|skylight|ventilasi|louver)\b/i;
const CEILING_KW = /\b(lamp|lampu|chandelier|pendant|ceiling|plafon|downlight|kipas|fan|ac|split)\b/i;
const TV_KW = /\b(tv|television|televisi|smart\s*tv|led\s*tv|oled|monitor)\b/i;
const WALL_KW = /\b(painting|lukisan|frame|bingkai|mirror|cermin|rak dinding|wall shelf|clock|jam)\b/i;
const FURN_WALL_KW = /\b(kasur|bed|mattress|ranjang|kitchen|dapur|cabinet|kabinet|lemari|wardrobe|kulkas|fridge|mesin\s*cuci|washer|washing\s*machine|sofa|couch|meja|desk|rack|rak|drawer|bufet|credenza)\b/i;

export const TV_INCH_PRESETS = [32, 43, 50, 55, 65, 75, 85];

// Lightweight runtime registry storing the EXACT rendered mesh bounds [w, h, d]
// of each loaded GLB element (after uniformScale), eliminating empty padding gaps.
const glbActualSizeRegistry = new Map();

export function registerGlbActualSize(elementId, dims) {
  if (!elementId || !Array.isArray(dims) || dims.length < 3) return;
  const w = Math.max(0.02, Number(dims[0]) || 0.02);
  const h = Math.max(0.02, Number(dims[1]) || 0.02);
  const d = Math.max(0.02, Number(dims[2]) || 0.02);
  glbActualSizeRegistry.set(elementId, [w, h, d]);
}

export function getGlbActualDimensions(element) {
  if (!element) return [0.8, 0.9, 0.6];
  const exact = element.id ? glbActualSizeRegistry.get(element.id) : null;
  if (exact) return exact;
  return (element.dimensions || [0.8, 0.9, 0.6]).map((v) => Math.max(0.05, Number(v) || 0.5));
}

/**
 * Converts a diagonal 16:9 TV screen size in inches to [width, height, depth] in meters.
 */
export function computeTvDimensionsFromInch(inch, depth = 0.055) {
  const diag = Math.max(16, Math.min(120, Number(inch) || 55));
  const width = diag * 0.0254 * 0.8716;
  const height = diag * 0.0254 * 0.4903;
  const safeDepth = Math.max(0.025, Math.min(0.25, Number(depth) || 0.055));
  return [
    Number(width.toFixed(3)),
    Number(height.toFixed(3)),
    Number(safeDepth.toFixed(3)),
  ];
}

/**
 * Classifies an imported GLB by name + bounding-box dimensions [w, h, d] in meters.
 */
export function classifyGlbRole(name = '', dims = [1, 1, 1]) {
  const label = String(name || '');
  const [w = 1, h = 1, d = 1] = dims.map((v) => Math.max(0.01, Number(v) || 0.01));
  const thin = Math.min(w, d);

  if (DOOR_KW.test(label) || (thin <= 0.35 && h >= 1.7 && h <= 2.9 && Math.max(w, d) >= 0.6 && Math.max(w, d) <= 2.6)) {
    return { role: 'door', label: 'Pintu', hint: 'Cocok di-snap rata tengah tembok' };
  }
  if (WINDOW_KW.test(label) || (thin <= 0.35 && h >= 0.45 && h <= 1.65 && Math.max(w, d) >= 0.5 && Math.max(w, d) <= 3.0)) {
    return { role: 'window', label: 'Jendela', hint: 'Cocok di-snap ke tembok (sill ±0.9m)' };
  }
  if (TV_KW.test(label)) {
    return { role: 'wall_tv', label: 'TV Dinding', hint: 'Tempel rata tembok & atur tinggi / ukuran inch' };
  }
  if (CEILING_KW.test(label)) {
    return { role: 'ceiling', label: 'Plafon / Gantung', hint: 'Biasanya dipasang di langit-langit' };
  }
  if (WALL_KW.test(label)) {
    return { role: 'wall_decor', label: 'Dekorasi Dinding', hint: 'Cocok menempel di tembok' };
  }
  if (FURN_WALL_KW.test(label)) {
    return { role: 'furniture_wall', label: 'Furnitur / Alat', hint: 'Magnet lantai + rata tembok/sudut tanpa overlap' };
  }
  return { role: 'floor_prop', label: 'Furniture / Prop', hint: 'Otomatis jatuh ke lantai atau magnet tembok/sudut' };
}

/**
 * Finds the level elevation for an element's levelId.
 */
function getLevelElevation(levelId, levels = []) {
  if (!Array.isArray(levels) || levels.length === 0) return 0;
  const found = levels.find((l) => l.id === levelId) || levels[0];
  return Number(found?.elevation) || 0;
}

/**
 * Computes the exact Y center position so the bottom of `element` sits flush
 * on the highest support surface beneath its (x, z) center (table, cabinet, slab, or floor).
 */
export function computeGravityDropY(element, allElements = [], levels = []) {
  if (!element) return 0;
  const [x = 0, curY = 0, z = 0] = element.position || [0, 0, 0];
  const [, h = 1] = element.dimensions || [1, 1, 1];
  const halfH = Math.max(0.01, h / 2);

  // Start from active level floor elevation (never sinks below ground)
  let bestTopY = getLevelElevation(element.levelId, levels);

  // Check horizontal overlap with potential support elements below current element center
  for (const other of allElements || []) {
    if (!other || other.id === element.id) continue;
    if (other.hidden || other.isHidden) continue;
    if (other.type === 'wall' || other.type === 'door' || other.type === 'window' || other.type === 'roof' || other.type === 'ceiling') {
      continue;
    }
    if (other.type === 'room' && !other.showAsRealSlab) continue;

    const [ox = 0, oy = 0, oz = 0] = other.position || [0, 0, 0];
    const [ow = 0, oh = 0, od = 0] = other.dimensions || [0, 0, 0];
    if (ow <= 0.05 || od <= 0.05 || oh <= 0.02) continue;

    const topY = oy + oh / 2;
    if (topY > curY + 0.15) continue;

    const rotY = Number(other.rotation?.[1] || 0);
    const dx = x - ox;
    const dz = z - oz;
    const cos = Math.cos(-rotY);
    const sin = Math.sin(-rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const margin = 0.04;
    if (Math.abs(lx) <= ow / 2 + margin && Math.abs(lz) <= od / 2 + margin) {
      if (topY > bestTopY) {
        bestTopY = topY;
      }
    }
  }

  return Number((bestTopY + halfH).toFixed(3));
}

/**
 * Helper to project a world XZ point onto a wall's local frame and outward normal.
 */
function analyzeWallRelative(ex, ez, wall) {
  const [wx = 0, , wz = 0] = wall.position || [0, 0, 0];
  const [wLen = 1, wHeight = 3.2, wThick = 0.15] = wall.dimensions || [1, 3.2, 0.15];
  const rotY = Number(wall.rotation?.[1] || 0);

  const dx = ex - wx;
  const dz = ez - wz;
  const cos = Math.cos(-rotY);
  const sin = Math.sin(-rotY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const halfLen = Math.max(0.05, wLen / 2);
  const clampedX = Math.max(-halfLen, Math.min(halfLen, lx));
  const distToCenterline = Math.hypot(lx - clampedX, lz);
  const sideSign = lz >= 0 ? 1 : -1;

  // World normal pointing from wall centerline toward the side where the object is
  const nX = Math.sin(rotY) * sideSign;
  const nZ = Math.cos(rotY) * sideSign;

  return {
    wall,
    wx,
    wz,
    wLen,
    wHeight,
    wThick,
    rotY,
    lx,
    lz,
    clampedX,
    dist: distToCenterline,
    sideSign,
    nX,
    nZ,
  };
}

/**
 * Finds the nearest wall to `element` within `maxDist` meters and returns
 * centered snap position (for doors/windows), aligned rotationY, thickness, and host info.
 */
export function findNearestWallSnap(element, allElements = [], levels = [], maxDist = 2.5) {
  if (!element) return null;
  const [ex = 0, , ez = 0] = element.position || [0, 0, 0];
  const [, eh = 2.1] = element.dimensions || [1, 2.1, 0.2];
  const role = classifyGlbRole(element.name || element.glbSource || element.customGlbName, element.dimensions).role;

  let best = null;
  for (const w of allElements || []) {
    if (!w || w.type !== 'wall') continue;
    if (w.levelId && element.levelId && w.levelId !== element.levelId) continue;

    const info = analyzeWallRelative(ex, ez, w);
    const edgeMargin = Math.min(0.1, Math.max(0, info.wLen / 2 - 0.1));
    const safeX = Math.max(-info.wLen / 2 + edgeMargin, Math.min(info.wLen / 2 - edgeMargin, info.lx));
    const dist = Math.hypot(info.lx - safeX, info.lz);

    if (dist <= maxDist && (!best || dist < best.dist)) {
      const wCos = Math.cos(info.rotY);
      const wSin = Math.sin(info.rotY);
      const snapX = info.wx + safeX * wCos;
      const snapZ = info.wz - safeX * wSin;

      const baseY = getLevelElevation(w.levelId || element.levelId, levels);
      const isWin = role === 'window';
      const snapY = isWin ? baseY + 0.9 + eh / 2 : baseY + eh / 2;

      best = {
        wallId: w.id,
        wallName: w.name || 'Tembok',
        wallThickness: info.wThick,
        wallHeight: info.wHeight,
        offsetAlongWall: Number(safeX.toFixed(3)),
        dist: Number(dist.toFixed(3)),
        position: [Number(snapX.toFixed(3)), Number(snapY.toFixed(3)), Number(snapZ.toFixed(3))],
        rotationY: Number(info.rotY.toFixed(4)),
        role,
      };
    }
  }
  return best;
}

/**
 * Magnet for floor-standing furniture/appliances (kasur, kitchen set, mesin cuci, lemari, sofa):
 * - Seats bottom flush on active level floor (`min.y = levelElevation`).
 * - Snaps back edge flush to nearest wall inner face (`wallThick/2 + depth/2 + 0.005m`)
 *   with zero overlap, rotating to face into the room.
 * - When near a corner (2 non-parallel walls within `maxDist`), solves the exact 2D line
 *   intersection so BOTH back and side sit flush against both walls with zero overlap!
 */
export function findWallAndCornerMagnet(element, allElements = [], levels = [], maxDist = 2.8) {
  if (!element) return null;
  const [ex = 0, , ez = 0] = element.position || [0, 0, 0];
  const [ew = 0.8, eh = 0.9, ed = 0.6] = getGlbActualDimensions(element);
  const clearance = 0.002;

  const candidates = [];
  for (const w of allElements || []) {
    if (!w || w.type !== 'wall') continue;
    if (w.levelId && element.levelId && w.levelId !== element.levelId) continue;
    const info = analyzeWallRelative(ex, ez, w);
    if (info.dist <= maxDist) {
      candidates.push(info);
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.dist - b.dist);

  const primary = candidates[0];
  const baseY = getLevelElevation(primary.wall.levelId || element.levelId, levels);
  const snapY = Number((baseY + eh / 2).toFixed(3));
  // Rotation so the object's local +Z front faces along primary's inward normal
  const faceRotY = Math.atan2(primary.nX, primary.nZ);

  // Look for a second nearly-perpendicular wall to snap into a clean corner
  let secondary = null;
  for (let i = 1; i < candidates.length; i += 1) {
    const c = candidates[i];
    const dot = Math.abs(primary.nX * c.nX + primary.nZ * c.nZ);
    if (dot < 0.35 && c.dist <= Math.max(primary.dist + 1.2, 1.8)) {
      secondary = c;
      break;
    }
  }

  if (secondary) {
    // Line 1: n1 . (p - w1) = d1  (back edge flush to primary wall)
    // Line 2: n2 . (p - w2) = d2  (side edge flush to secondary wall)
    const d1 = primary.wThick / 2 + ed / 2 + clearance;
    const d2 = secondary.wThick / 2 + ew / 2 + clearance;
    const rhs1 = primary.nX * primary.wx + primary.nZ * primary.wz + d1;
    const rhs2 = secondary.nX * secondary.wx + secondary.nZ * secondary.wz + d2;
    const det = primary.nX * secondary.nZ - primary.nZ * secondary.nX;

    if (Math.abs(det) > 0.25) {
      const ix = (rhs1 * secondary.nZ - primary.nZ * rhs2) / det;
      const iz = (primary.nX * rhs2 - rhs1 * secondary.nX) / det;
      return {
        mode: 'corner',
        wallId: primary.wall.id,
        wallName: `${primary.wall.name || 'Tembok'} & ${secondary.wall.name || 'Tembok'}`,
        wallThickness: primary.wThick,
        position: [Number(ix.toFixed(3)), snapY, Number(iz.toFixed(3))],
        rotationY: Number(faceRotY.toFixed(4)),
      };
    }
  }

  // Single wall magnet: keep along-wall position clamped safely inside the wall length
  const halfObjAlong = Math.min(ew / 2, primary.wLen / 2 - 0.02);
  const maxAlong = Math.max(0, primary.wLen / 2 - halfObjAlong - clearance);
  const safeAlong = Math.max(-maxAlong, Math.min(maxAlong, primary.lx));
  const wCos = Math.cos(primary.rotY);
  const wSin = Math.sin(primary.rotY);
  const baseX = primary.wx + safeAlong * wCos;
  const baseZ = primary.wz - safeAlong * wSin;

  const offsetOut = primary.wThick / 2 + ed / 2 + clearance;
  const snapX = baseX + primary.nX * offsetOut;
  const snapZ = baseZ + primary.nZ * offsetOut;

  return {
    mode: 'wall',
    wallId: primary.wall.id,
    wallName: primary.wall.name || 'Tembok',
    wallThickness: primary.wThick,
    position: [Number(snapX.toFixed(3)), snapY, Number(snapZ.toFixed(3))],
    rotationY: Number(faceRotY.toFixed(4)),
  };
}

/**
 * Wall-mounted TV placement:
 * Places a TV GLB flat against the nearest wall's inner face at `mountHeight` from the floor,
 * optionally resized by diagonal `inch` (16:9 ratio).
 */
export function findWallTvMount(
  element,
  allElements = [],
  levels = [],
  { mountHeight = 1.25, inch = null, maxDist = 3.0 } = {}
) {
  if (!element) return null;
  const [ex = 0, , ez = 0] = element.position || [0, 0, 0];
  const curDims = element.dimensions || [1.22, 0.69, 0.055];
  const nextDims = inch ? computeTvDimensionsFromInch(inch, curDims[2] || 0.055) : curDims;
  const tvW = Math.max(0.2, Number(nextDims[0]) || 1.22);
  const tvD = Math.max(0.025, Number(nextDims[2]) || 0.055);
  const clearance = 0.008;

  let best = null;
  for (const w of allElements || []) {
    if (!w || w.type !== 'wall') continue;
    if (w.levelId && element.levelId && w.levelId !== element.levelId) continue;
    const info = analyzeWallRelative(ex, ez, w);
    if (info.dist <= maxDist && (!best || info.dist < best.dist)) {
      best = info;
    }
  }
  if (!best) return null;

  const baseY = getLevelElevation(best.wall.levelId || element.levelId, levels);
  const safeHeight = Math.max(0.4, Math.min(best.wHeight - 0.2, Number(mountHeight) || 1.25));
  const maxAlong = Math.max(0, best.wLen / 2 - Math.min(tvW / 2, best.wLen / 2 - 0.02));
  const safeAlong = Math.max(-maxAlong, Math.min(maxAlong, best.lx));
  const wCos = Math.cos(best.rotY);
  const wSin = Math.sin(best.rotY);

  const offsetOut = best.wThick / 2 + tvD / 2 + clearance;
  const snapX = best.wx + safeAlong * wCos + best.nX * offsetOut;
  const snapZ = best.wz - safeAlong * wSin + best.nZ * offsetOut;
  const faceRotY = Math.atan2(best.nX, best.nZ);

  return {
    wallId: best.wall.id,
    wallName: best.wall.name || 'Tembok',
    wallThickness: best.wThick,
    position: [
      Number(snapX.toFixed(3)),
      Number((baseY + safeHeight).toFixed(3)),
      Number(snapZ.toFixed(3)),
    ],
    rotationY: Number(faceRotY.toFixed(4)),
    dimensions: nextDims,
    mountHeight: Number(safeHeight.toFixed(2)),
    inch: inch ? Number(inch) : null,
  };
}

/**
 * Real-time oriented-box wall magnet & anti-overlap resolver for GLB models.
 * Accounts for the object's EXACT current `rotation[1]` angle so rotated beds,
 * cabinets, kitchen sets, washing machines, and sofas never poke through walls
 * when dragged OR rotated near walls or corners.
 *
 * - Keeps `sideSign` based on which side of the wall centerline the center `(x, z)` is on,
 *   so dragging the object center across a wall cleanly moves it out / into another room
 *   and snaps flush on the new side.
 * - Runs 3 iterative passes so corners (2 meeting walls) lock flush on both sides.
 */
export function resolveGlbWallMagnet(
  element,
  allElements = [],
  { magnetSnapRange = 0.25, clearance = 0.002, disableMagnet = false } = {}
) {
  if (!element || element.type !== 'glbmodel') return null;

  const role = classifyGlbRole(
    element.name || element.glbSource || element.customGlbName || '',
    element.dimensions
  ).role;
  // Doors/windows are hosted inside walls; ceiling fixtures hang overhead.
  if (role === 'door' || role === 'window' || role === 'ceiling') return null;

  const [origX = 0, origY = 0, origZ = 0] = element.position || [0, 0, 0];
  const [ew = 0.8, , ed = 0.6] = getGlbActualDimensions(element);
  const objRotY = Number(element.rotation?.[1] || 0);

  let curX = origX;
  let curZ = origZ;
  let snappedAny = false;
  const guides = [];
  const snapRange = disableMagnet ? 0 : Math.max(0, Number(magnetSnapRange) || 0);

  // Collect walls on the same level once
  const levelWalls = (allElements || []).filter(
    (w) =>
      w &&
      w.type === 'wall' &&
      (!w.levelId || !element.levelId || w.levelId === element.levelId)
  );
  if (levelWalls.length === 0) return null;

  for (let pass = 0; pass < 3; pass += 1) {
    let movedInPass = false;

    for (const w of levelWalls) {
      const info = analyzeWallRelative(curX, curZ, w);
      const relAngle = objRotY - info.rotY;
      const absCos = Math.abs(Math.cos(relAngle));
      const absSin = Math.abs(Math.sin(relAngle));

      // Exact oriented half-extents of the GLB box along the wall's local X (length) & Z (normal)
      const halfAlongWall = absCos * (ew / 2) + absSin * (ed / 2);
      const halfAlongNormal = absCos * (ed / 2) + absSin * (ew / 2);

      // Skip walls that don't span past the object along wall length
      const overlapMargin = 0.02;
      if (Math.abs(info.lx) > info.wLen / 2 + halfAlongWall - overlapMargin) {
        continue;
      }

      const minDist = info.wThick / 2 + halfAlongNormal + clearance;
      const absDist = Math.abs(info.lz);

      // 1) Anti-overlap push-out OR 2) Gentle magnetic pull when close to wall face
      const shouldPushOut = absDist < minDist;
      const shouldPullSnap = !shouldPushOut && snapRange > 0 && absDist <= minDist + snapRange;

      if (shouldPushOut || shouldPullSnap) {
        const pushDelta = minDist - absDist;
        curX += info.nX * pushDelta;
        curZ += info.nZ * pushDelta;
        snappedAny = true;
        movedInPass = true;

        if (pass === 0) {
          guides.push({
            type: 'wall-magnet',
            x1: curX,
            z1: curZ,
            x2: info.wx,
            z2: info.wz,
            label: shouldPushOut ? 'Mepet tembok (anti-overlap)' : 'Magnet tembok',
          });
        }
      }
    }

    if (!movedInPass) break;
  }

  if (!snappedAny) return null;
  const dx = Math.abs(curX - origX);
  const dz = Math.abs(curZ - origZ);
  if (dx < 0.001 && dz < 0.001) return null;

  return {
    position: [Number(curX.toFixed(3)), origY, Number(curZ.toFixed(3))],
    guides,
  };
}
