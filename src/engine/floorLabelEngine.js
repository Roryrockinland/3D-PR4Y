/**
 * Unified Floor Label Parts & Locked-Top Wall Sync Engine
 * ----------------------------------------------------------------------------
 * Allows 1 parent `floor` slab to contain multiple named elevation/slope boxes
 * (`floor.floorLabels[]`). When a label (or the full slab when unlabelled) is
 * raised or lowered, walls resting on that zone automatically adjust their
 * bottom edge while keeping their top Y locked to the level reference top Y:
 *
 *   - Floor lowered (ΔY < 0, e.g. -0.30 m): wall extends DOWN so there is no
 *     gap underneath; top stays locked at referenceTopY (e.g. 3.20 m).
 *   - Floor raised  (ΔY > 0, e.g. +0.30 m): wall trims UP from the bottom to
 *     sit flush on the raised floor; top STILL stays locked at referenceTopY
 *     so it stays level with sibling walls without sticking up taller.
 *   - If `wallHeightOverride > 0` is set on the label, wall top becomes
 *     `newBottomY + wallHeightOverride`.
 */

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const round3 = (val) => Number((Number(val) || 0).toFixed(3));
const round2 = (val) => Number((Number(val) || 0).toFixed(2));

const LABEL_COLORS = ['#10b981', '#06b6d4', '#f59e0b', '#a855f7', '#ec4899', '#38bdf8'];

export function createFloorLabel(floorEl, existingCount = 0, overrides = {}) {
  const fw = Math.max(0.5, Number(floorEl?.dimensions?.[0]) || 6);
  const fd = Math.max(0.5, Number(floorEl?.dimensions?.[2]) || 6);
  const defW = round2(Math.max(0.8, Math.min(3.6, fw * 0.42)));
  const defD = round2(Math.max(0.8, Math.min(3.6, fd * 0.42)));

  // Stagger default offsets so consecutive labels don't sit completely on top of each other
  const col = existingCount % 2;
  const row = Math.floor(existingCount / 2) % 2;
  const maxOffX = Math.max(0, (fw - defW) / 2);
  const maxOffZ = Math.max(0, (fd - defD) / 2);
  const defOffX = existingCount === 0 ? 0 : round2((col === 0 ? -1 : 1) * Math.min(maxOffX, defW * 0.52));
  const defOffZ = existingCount === 0 ? 0 : round2((row === 0 ? -1 : 1) * Math.min(maxOffZ, defD * 0.52));

  const id = overrides.id || `flbl_${Date.now().toString(36)}_${existingCount + 1}_${Math.random().toString(36).slice(2, 5)}`;
  const rawOverride = overrides.wallHeightOverride;
  const wallHeightOverride =
    rawOverride !== undefined && rawOverride !== null && rawOverride !== '' && Number(rawOverride) > 0
      ? round2(clamp(Number(rawOverride), 0.5, 12))
      : null;

  return {
    id,
    name: String(overrides.name || `Label ${existingCount + 1}`).trim() || `Label ${existingCount + 1}`,
    offsetX: round2(Number.isFinite(Number(overrides.offsetX)) ? Number(overrides.offsetX) : defOffX),
    offsetZ: round2(Number.isFinite(Number(overrides.offsetZ)) ? Number(overrides.offsetZ) : defOffZ),
    widthM: round2(clamp(Number(overrides.widthM) || defW, 0.4, Math.max(0.4, fw + 4))),
    depthM: round2(clamp(Number(overrides.depthM) || defD, 0.4, Math.max(0.4, fd + 4))),
    elevationOffset: round3(clamp(Number(overrides.elevationOffset) || 0, -5, 10)),
    slopeXDeg: round2(clamp(Number(overrides.slopeXDeg) || 0, -30, 30)),
    slopeZDeg: round2(clamp(Number(overrides.slopeZDeg) || 0, -30, 30)),
    wallHeightOverride,
    autoSyncWalls: overrides.autoSyncWalls !== undefined ? Boolean(overrides.autoSyncWalls) : true,
    color: overrides.color || LABEL_COLORS[existingCount % LABEL_COLORS.length],
    material: overrides.material || '',
  };
}

/**
 * Computes local-space rect `{ cx, cz, w, d, minX, maxX, minZ, maxZ }` on the parent floor
 * and world-space center `{ wx, wz }` plus rotated corner points.
 */
export function getFloorLabelWorldRect(floorEl, label) {
  const fx = Number(floorEl?.position?.[0]) || 0;
  const fz = Number(floorEl?.position?.[2]) || 0;
  const rotY = Number(floorEl?.rotation?.[1]) || 0;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);

  const lx = Number(label?.offsetX) || 0;
  const lz = Number(label?.offsetZ) || 0;
  const w = Math.max(0.4, Number(label?.widthM) || 2);
  const d = Math.max(0.4, Number(label?.depthM) || 2);

  // Match Three.js Y-axis rotation convention used across 3D-PR4Y:
  // x' = x * cos + z * sin; z' = -x * sin + z * cos
  const toWorld = (px, pz) => [fx + px * cosR + pz * sinR, fz - px * sinR + pz * cosR];
  const [wx, wz] = toWorld(lx, lz);
  const localCorners = [
    [lx - w / 2, lz - d / 2],
    [lx + w / 2, lz - d / 2],
    [lx + w / 2, lz + d / 2],
    [lx - w / 2, lz + d / 2],
  ];
  const worldCorners = localCorners.map(([px, pz]) => {
    const [cx, cz] = toWorld(px, pz);
    return { x: cx, z: cz };
  });

  return {
    lx,
    lz,
    wx,
    wz,
    w,
    d,
    minX: lx - w / 2,
    maxX: lx + w / 2,
    minZ: lz - d / 2,
    maxZ: lz + d / 2,
    worldCorners,
    rotY,
  };
}

/**
 * Inverse-rotates a world point `(wx, wz)` into the parent floor's local XZ frame.
 */
function worldToFloorLocalXZ(floorEl, wx, wz) {
  const dx = wx - (Number(floorEl?.position?.[0]) || 0);
  const dz = wz - (Number(floorEl?.position?.[2]) || 0);
  const rotY = Number(floorEl?.rotation?.[1]) || 0;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  return {
    lx: dx * cosR - dz * sinR,
    lz: dx * sinR + dz * cosR,
  };
}

function getWallLocalEndpointsInFloor(floorEl, wallEl) {
  const wx = Number(wallEl?.position?.[0]) || 0;
  const wz = Number(wallEl?.position?.[2]) || 0;
  const len = Math.max(0.1, Number(wallEl?.dimensions?.[0]) || 1);
  const wRotY = Number(wallEl?.rotation?.[1]) || 0;
  const hx = Math.cos(wRotY) * (len / 2);
  const hz = -Math.sin(wRotY) * (len / 2);

  return {
    mid: worldToFloorLocalXZ(floorEl, wx, wz),
    p1: worldToFloorLocalXZ(floorEl, wx - hx, wz - hz),
    p2: worldToFloorLocalXZ(floorEl, wx + hx, wz + hz),
  };
}

function isPointInsideRect(pt, minX, maxX, minZ, maxZ, margin = 0.25) {
  return (
    pt.lx >= minX - margin &&
    pt.lx <= maxX + margin &&
    pt.lz >= minZ - margin &&
    pt.lz <= maxZ + margin
  );
}

/**
 * Computes the level's locked reference top Y across its walls.
 * Prefers stored `floorLabelBaseTopY` so previous adjustments never drift the ceiling line.
 */
export function computeLevelReferenceWallTopY(allElements, levelId, levelBaseElev = 0) {
  const walls = (Array.isArray(allElements) ? allElements : []).filter(
    (e) => e && e.type === 'wall' && e.levelId === levelId
  );
  if (walls.length === 0) return round3(levelBaseElev + 3.2);

  const tops = walls
    .map((w) => {
      if (Number.isFinite(Number(w.floorLabelBaseTopY))) {
        return Number(w.floorLabelBaseTopY);
      }
      const py = Number(w.position?.[1]) || 0;
      const h = Math.max(0.1, Number(w.dimensions?.[1]) || 3.2);
      return py + h / 2;
    })
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);

  if (tops.length === 0) return round3(levelBaseElev + 3.2);
  // Use median so a single short parapet or tall gable wall doesn't skew the level height
  const midIdx = Math.floor(tops.length / 2);
  const median = tops.length % 2 === 1 ? tops[midIdx] : (tops[midIdx - 1] + tops[midIdx]) / 2;
  return round3(median);
}

/**
 * Computes the resulting wall height for a label box (used by UI badge & DED A3 export).
 */
export function computeLabelWallHeight(label, levelBaseElev = 0, referenceTopY = null) {
  const refTop = Number.isFinite(Number(referenceTopY)) ? Number(referenceTopY) : levelBaseElev + 3.2;
  const deltaY = Number(label?.elevationOffset) || 0;
  const bottomY = levelBaseElev + deltaY;
  const override = Number(label?.wallHeightOverride);
  if (Number.isFinite(override) && override > 0) {
    return round2(Math.max(0.5, override));
  }
  return round2(Math.max(0.5, refTop - bottomY));
}

/**
 * Synchronizes walls on `floorEl.levelId` to match `floorEl.floorLabels[]`
 * (or the full floor slab's `elevationOffset` when no labels exist).
 *
 * Returns `{ elements, changedCount, referenceTopY }`.
 */
export function syncWallsToFloorLabels(allElements, floorEl, levelBaseElev = 0, options = {}) {
  const list = Array.isArray(allElements) ? allElements : [];
  if (!floorEl || floorEl.type !== 'floor') {
    return { elements: list, changedCount: 0, referenceTopY: round3(levelBaseElev + 3.2) };
  }

  const syncFullSlab = options.syncFullSlab !== false;
  const margin = Number.isFinite(Number(options.margin)) ? Number(options.margin) : 0.25;
  const labels = Array.isArray(floorEl.floorLabels) ? floorEl.floorLabels : [];
  const referenceTopY = Number.isFinite(Number(options.referenceTopY))
    ? Number(options.referenceTopY)
    : computeLevelReferenceWallTopY(list, floorEl.levelId, levelBaseElev);

  const fw = Math.max(0.1, Number(floorEl.dimensions?.[0]) || 1);
  const fd = Math.max(0.1, Number(floorEl.dimensions?.[2]) || 1);

  let changedCount = 0;

  const nextElements = list.map((el) => {
    if (!el || el.type !== 'wall' || el.levelId !== floorEl.levelId) return el;

    const { mid, p1, p2 } = getWallLocalEndpointsInFloor(floorEl, el);
    const curPosY = Number(el.position?.[1]) || 0;
    const curH = Math.max(0.1, Number(el.dimensions?.[1]) || 3.2);
    const curTopY = curPosY + curH / 2;
    const baseTopY = Number.isFinite(Number(el.floorLabelBaseTopY))
      ? Number(el.floorLabelBaseTopY)
      : round3(curTopY);

    let matchedRule = null;

    if (labels.length > 0) {
      // Find the matching label box (prefer smaller/more specific label if overlapping)
      const candidates = [];
      for (const lbl of labels) {
        if (!lbl || lbl.autoSyncWalls === false) continue;
        const w = Math.max(0.4, Number(lbl.widthM) || 2);
        const d = Math.max(0.4, Number(lbl.depthM) || 2);
        const minX = (Number(lbl.offsetX) || 0) - w / 2;
        const maxX = (Number(lbl.offsetX) || 0) + w / 2;
        const minZ = (Number(lbl.offsetZ) || 0) - d / 2;
        const maxZ = (Number(lbl.offsetZ) || 0) + d / 2;

        const midIn = isPointInsideRect(mid, minX, maxX, minZ, maxZ, margin);
        const bothEndsIn =
          isPointInsideRect(p1, minX, maxX, minZ, maxZ, margin) &&
          isPointInsideRect(p2, minX, maxX, minZ, maxZ, margin);

        if (midIn || bothEndsIn) {
          candidates.push({ lbl, area: w * d });
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.area - b.area);
        const chosen = candidates[0].lbl;
        matchedRule = {
          labelId: chosen.id,
          deltaY: Number(chosen.elevationOffset) || 0,
          wallHeightOverride:
            chosen.wallHeightOverride !== null && chosen.wallHeightOverride !== undefined && Number(chosen.wallHeightOverride) > 0
              ? Number(chosen.wallHeightOverride)
              : null,
        };
      }
    } else if (syncFullSlab && floorEl.autoSyncWalls !== false) {
      const minX = -fw / 2;
      const maxX = fw / 2;
      const minZ = -fd / 2;
      const maxZ = fd / 2;
      const slabElev =
        floorEl.elevationOffset !== undefined && Number.isFinite(Number(floorEl.elevationOffset))
          ? Number(floorEl.elevationOffset)
          : round3((Number(floorEl.position?.[1]) || 0) + (Number(floorEl.dimensions?.[1]) || 0.2) / 2 - levelBaseElev);

      if (isPointInsideRect(mid, minX, maxX, minZ, maxZ, margin)) {
        matchedRule = {
          labelId: '__full__',
          deltaY: slabElev,
          wallHeightOverride: null,
        };
      }
    }

    if (matchedRule) {
      // Locked-top calculation:
      // - Lowered floor (deltaY < 0): newBottomY drops DOWN, top stays at targetTopY (extends downward, NO GAP)
      // - Raised  floor (deltaY > 0): newBottomY rises UP, top stays at targetTopY (does NOT stick up taller!)
      const newBottomY = round3(levelBaseElev + matchedRule.deltaY);
      const lockedTopY = Number.isFinite(Number(referenceTopY)) ? Number(referenceTopY) : baseTopY;
      const newTopY =
        matchedRule.wallHeightOverride !== null
          ? round3(newBottomY + matchedRule.wallHeightOverride)
          : round3(lockedTopY);
      const newH = round3(Math.max(0.5, newTopY - newBottomY));
      const newCenterY = round3(newBottomY + newH / 2);

      const needsGeomUpdate =
        Math.abs(newH - curH) > 0.002 || Math.abs(newCenterY - curPosY) > 0.002;
      const needsMetaUpdate =
        el.floorLabelSyncedFloorId !== floorEl.id ||
        el.floorLabelId !== matchedRule.labelId ||
        Math.abs((Number(el.floorLabelAppliedElev) || 0) - matchedRule.deltaY) > 0.002;

      if (!needsGeomUpdate && !needsMetaUpdate) return el;
      changedCount += 1;
      return {
        ...el,
        position: [el.position[0], newCenterY, el.position[2]],
        dimensions: [el.dimensions[0], newH, el.dimensions[2]],
        floorLabelSyncedFloorId: floorEl.id,
        floorLabelId: matchedRule.labelId,
        floorLabelBaseTopY: Number.isFinite(Number(el.floorLabelBaseTopY))
          ? Number(el.floorLabelBaseTopY)
          : round3(lockedTopY),
        floorLabelAppliedElev: round3(matchedRule.deltaY),
      };
    }

    // If this wall was previously synced to this floor but the label was removed / disabled / moved away,
    // restore it cleanly back to levelBaseElev -> floorLabelBaseTopY.
    if (el.floorLabelSyncedFloorId === floorEl.id) {
      const restoreTopY = Number.isFinite(Number(el.floorLabelBaseTopY))
        ? Number(el.floorLabelBaseTopY)
        : referenceTopY;
      const restoreH = round3(Math.max(0.5, restoreTopY - levelBaseElev));
      const restoreCenterY = round3(levelBaseElev + restoreH / 2);
      changedCount += 1;
      const restored = {
        ...el,
        position: [el.position[0], restoreCenterY, el.position[2]],
        dimensions: [el.dimensions[0], restoreH, el.dimensions[2]],
      };
      delete restored.floorLabelSyncedFloorId;
      delete restored.floorLabelId;
      delete restored.floorLabelBaseTopY;
      delete restored.floorLabelAppliedElev;
      return restored;
    }

    return el;
  });

  return { elements: nextElements, changedCount, referenceTopY };
}

/**
 * Computes crisp nearest-neighbor distance segments between sibling `floorLabels`
 * in the parent floor's local XZ coordinate system.
 */
export function computeFloorLabelDistances(floorEl) {
  const labels = Array.isArray(floorEl?.floorLabels) ? floorEl.floorLabels : [];
  if (labels.length < 2) return [];

  const rects = labels.map((l) => {
    const w = Math.max(0.4, Number(l.widthM) || 2);
    const d = Math.max(0.4, Number(l.depthM) || 2);
    const cx = Number(l.offsetX) || 0;
    const cz = Number(l.offsetZ) || 0;
    return {
      id: l.id,
      name: l.name || 'Label',
      cx,
      cz,
      w,
      d,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    };
  });

  const seenPairs = new Set();
  const segments = [];

  for (let i = 0; i < rects.length; i += 1) {
    const a = rects[i];
    let best = null;
    for (let j = 0; j < rects.length; j += 1) {
      if (i === j) continue;
      const b = rects[j];
      const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
      const gapZ = Math.max(0, Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ));
      const centerDist = Math.hypot(b.cx - a.cx, b.cz - a.cz);
      const score = gapX + gapZ > 0.001 ? Math.hypot(gapX, gapZ) : centerDist * 0.5;
      if (!best || score < best.score) {
        best = { b, gapX, gapZ, centerDist, score };
      }
    }
    if (!best) continue;
    const pairKey = [a.id, best.b.id].sort().join('__');
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);

    const b = best.b;
    let p1 = [a.cx, a.cz];
    let p2 = [b.cx, b.cz];
    let distM = best.centerDist;
    let axis = 'diag';

    if (best.gapX > 0.02 && best.gapZ <= 0.02) {
      // Horizontal clear gap
      const overlapZ = (Math.max(a.minZ, b.minZ) + Math.min(a.maxZ, b.maxZ)) / 2;
      if (a.cx < b.cx) {
        p1 = [a.maxX, overlapZ];
        p2 = [b.minX, overlapZ];
      } else {
        p1 = [a.minX, overlapZ];
        p2 = [b.maxX, overlapZ];
      }
      distM = best.gapX;
      axis = 'x';
    } else if (best.gapZ > 0.02 && best.gapX <= 0.02) {
      // Vertical clear gap
      const overlapX = (Math.max(a.minX, b.minX) + Math.min(a.maxX, b.maxX)) / 2;
      if (a.cz < b.cz) {
        p1 = [overlapX, a.maxZ];
        p2 = [overlapX, b.minZ];
      } else {
        p1 = [overlapX, a.minZ];
        p2 = [overlapX, b.maxZ];
      }
      distM = best.gapZ;
      axis = 'z';
    }

    segments.push({
      id: `fldist_${pairKey}`,
      fromId: a.id,
      toId: b.id,
      fromName: a.name,
      toName: b.name,
      p1: [round3(p1[0]), round3(p1[1])],
      p2: [round3(p2[0]), round3(p2[1])],
      mid: [round3((p1[0] + p2[0]) / 2), round3((p1[1] + p2[1]) / 2)],
      distM: round2(distM),
      centerDistM: round2(best.centerDist),
      axis,
    });
  }

  return segments;
}

export function formatFloorLabelSummary(label, levelBaseElev = 0, referenceTopY = null) {
  const w = round2(Math.max(0.4, Number(label?.widthM) || 2));
  const d = round2(Math.max(0.4, Number(label?.depthM) || 2));
  const elev = Number(label?.elevationOffset) || 0;
  const sx = Number(label?.slopeXDeg) || 0;
  const sz = Number(label?.slopeZDeg) || 0;
  const wallH = computeLabelWallHeight(label, levelBaseElev, referenceTopY);
  const elevText = `${elev >= 0 ? '+' : ''}${elev.toFixed(2)}m`;
  const slopeText =
    Math.abs(sx) > 0.1 || Math.abs(sz) > 0.1 ? `∠${sx.toFixed(0)}°/${sz.toFixed(0)}°` : '';
  return {
    name: label?.name || 'Label',
    sizeText: `${w}×${d}m`,
    areaM2: round2(w * d),
    elevText,
    slopeText,
    wallHeightM: wallH,
    wallText: `T.${wallH.toFixed(2)}m`,
  };
}
