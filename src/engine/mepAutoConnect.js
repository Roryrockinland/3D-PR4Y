/**
 * src/engine/mepAutoConnect.js
 * Pure 3D vector math engine for Smart MEP Auto-Connect (inspired by Linkvara MEP):
 *  1) Pipe centerline axis & endpoint snap geometry
 *  2) Auto-align collinear pipes + trim overlap
 *  3) Auto-trim overshot perpendicular pipes + 1x Elbow 90°
 *  4) Branch pipe piercing main pipe body -> snap coaxial + 1x Tee fitting
 *  5) Parallel offset pipes -> bridge with 2x Elbow 45° (jog segment)
 *  6) Ceiling line segments -> Electrical Conduit network + auto Tee/Cross/Elbow90
 *  7) Multi-color wires (L / N / PE) routed strictly INSIDE conduit centerlines
 *  8) Automatic RAB summary (lengths + fittings)
 *
 * Lightweight: pure JS math, zero GPU allocations until rendered via InstancedMesh.
 */

const EPS = 1e-4;

function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vecAdd(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function vecScale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function vecDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function vecLen(a) {
  return Math.hypot(a[0], a[1], a[2]);
}
function vecNorm(a) {
  const l = vecLen(a);
  return l < EPS ? [1, 0, 0] : [a[0] / l, a[1] / l, a[2] / l];
}
function vecDist(a, b) {
  return vecLen(vecSub(a, b));
}
function round3(n) {
  return Math.round(n * 1000) / 1000;
}
function ptKey(p, grid = 0.02) {
  return `${Math.round(p[0] / grid)}_${Math.round(p[1] / grid)}_${Math.round(p[2] / grid)}`;
}

/**
 * Extracts world-space centerline axis (start, end, mid, dir, length, radius)
 * for any 3D-PR4Y `pvcPipe` or `pipe` element.
 */
export function computePipeCenterline(el) {
  if (!el || !el.position || !el.dimensions) return null;
  const [lenX = 1, h = 0.1, d = 0.1] = el.dimensions;
  const length = Math.max(0.05, Number(lenX) || 1);
  const ry = Number(el.rotation?.[1]) || 0;
  const rz = Number(el.rotation?.[2]) || 0;

  // Local X axis rotated by Euler (Y then Z fallback; horizontal pipes use rotation.y)
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const dir = vecNorm([cosY * cosZ, sinZ, -sinY * cosZ]);
  const mid = [Number(el.position[0]) || 0, Number(el.position[1]) || 0, Number(el.position[2]) || 0];
  const half = length * 0.5;
  const start = vecSub(mid, vecScale(dir, half));
  const end = vecAdd(mid, vecScale(dir, half));
  const radius = Math.max(0.015, Math.min(0.25, Math.max(Number(h) || 0.06, Number(d) || 0.06) * 0.5));

  return {
    id: el.id,
    name: el.name || 'Pipa PVC',
    start,
    end,
    mid,
    dir,
    length,
    radius,
    rotationY: ry,
  };
}

/**
 * Builds updated { position, dimensions, rotation } patch for a horizontal pipe segment from start->end.
 */
function buildPipePatchFromEnds(start, end, baseEl) {
  const delta = vecSub(end, start);
  const length = Math.max(0.08, vecLen(delta));
  const mid = vecScale(vecAdd(start, end), 0.5);
  const ry = Math.atan2(-delta[2], delta[0]);
  const [, h = 0.06, d = 0.06] = baseEl?.dimensions || [];
  return {
    position: [round3(mid[0]), round3(mid[1]), round3(mid[2])],
    dimensions: [round3(length), h, d],
    rotation: [baseEl?.rotation?.[0] || 0, round3(ry), baseEl?.rotation?.[2] || 0],
  };
}

/**
 * Closest point parameters (s on A, t on B) between infinite lines pA+s*dA and pB+t*dB.
 */
function closestLineParams(pA, dA, pB, dB) {
  const r = vecSub(pA, pB);
  const a = vecDot(dA, dA);
  const b = vecDot(dA, dB);
  const e = vecDot(dB, dB);
  const c = vecDot(dA, r);
  const f = vecDot(dB, r);
  const denom = a * e - b * b;
  if (Math.abs(denom) < 1e-6) return null;
  const s = (b * f - c * e) / denom;
  const t = (a * f - b * c) / denom;
  return {
    s,
    t,
    ptA: vecAdd(pA, vecScale(dA, s)),
    ptB: vecAdd(pB, vecScale(dB, t)),
  };
}

/**
 * Smartly connects two pipes (`pipeA` & `pipeB`) in one of 5 modes:
 *  - 'auto' (detects align / elbow90 / tee / offset45 automatically)
 *  - 'align' (force collinear + trim overlap)
 *  - 'elbow90' (force trim & 1x Elbow 90°)
 *  - 'tee' (force branch T-junction into pipeB's body)
 *  - 'offset45' (force 2x Elbow 45° jog bridge)
 */
export function smartConnectTwoPipes(pipeA, pipeB, mode = 'auto') {
  const lineA = computePipeCenterline(pipeA);
  const lineB = computePipeCenterline(pipeB);
  if (!lineA || !lineB || pipeA.id === pipeB.id) {
    return { ok: false, message: 'Pilih 2 pipa berbeda untuk disambungkan.' };
  }

  const alignDot = Math.abs(vecDot(lineA.dir, lineB.dir));
  const isParallel = alignDot >= 0.94;
  const isPerp = alignDot <= 0.35;

  // Distance between pipe A midpoint and pipe B infinite axis
  const rel = vecSub(lineA.mid, lineB.start);
  const projOnB = vecDot(rel, lineB.dir);
  const footOnB = vecAdd(lineB.start, vecScale(lineB.dir, projOnB));
  const perpOffset = vecDist(lineA.mid, footOnB);

  let chosen = mode;
  if (chosen === 'auto') {
    if (isParallel) {
      chosen = perpOffset <= 0.12 ? 'align' : 'offset45';
    } else if (isPerp) {
      const cp = closestLineParams(lineA.start, lineA.dir, lineB.start, lineB.dir);
      if (cp) {
        const insideB = cp.t > 0.18 && cp.t < lineB.length - 0.18;
        const nearEndA = cp.s < 0.35 || Math.abs(cp.s - lineA.length) < 0.35;
        chosen = insideB && nearEndA ? 'tee' : 'elbow90';
      } else {
        chosen = 'elbow90';
      }
    } else {
      chosen = 'elbow90';
    }
  }

  // 1) COLLINEAR ALIGN + OVERLAP TRIM
  if (chosen === 'align') {
    const dir = lineB.dir;
    const shiftVec = vecSub(footOnB, lineA.mid);
    const shiftMm = Math.round(vecLen(shiftVec) * 1000);
    // Project all 4 endpoints onto B's axis
    const pA0 = vecDot(vecSub(lineA.start, lineB.start), dir);
    const pA1 = vecDot(vecSub(lineA.end, lineB.start), dir);
    const aMin = Math.min(pA0, pA1);
    const aMax = Math.max(pA0, pA1);
    const bMin = 0;
    const bMax = lineB.length;

    let newAMin = aMin;
    let newAMax = aMax;
    let trimmedMm = 0;
    if (aMin < bMax && aMax > bMin) {
      // Overlap detected -> trim pipe A back so it meets B cleanly end-to-end
      if (aMin < bMin) {
        trimmedMm = Math.round((aMax - bMin) * 1000);
        newAMax = bMin;
      } else {
        trimmedMm = Math.round((bMax - aMin) * 1000);
        newAMin = bMax;
      }
    } else if (aMax < bMin) {
      newAMax = bMin;
    } else {
      newAMin = bMax;
    }
    const newStartA = vecAdd(lineB.start, vecScale(dir, newAMin));
    const newEndA = vecAdd(lineB.start, vecScale(dir, Math.max(newAMin + 0.08, newAMax)));

    return {
      ok: true,
      mode: 'align',
      patches: { [pipeA.id]: buildPipePatchFromEnds(newStartA, newEndA, pipeA) },
      newSegments: [],
      fittings: [],
      message:
        trimmedMm > 0
          ? `[Sambung] Pipa A digeser ${shiftMm} mm agar segaris, tumpang tindih ${trimmedMm} mm dipotong.`
          : `[Sambung] Pipa A digeser ${shiftMm} mm & disambung segaris ujung-ke-ujung.`,
    };
  }

  // 2) PERPENDICULAR / ANGLED -> 1x ELBOW 90°
  if (chosen === 'elbow90') {
    const cp = closestLineParams(lineA.start, lineA.dir, lineB.start, lineB.dir);
    if (!cp) return { ok: false, message: 'Dua pipa sejajar — gunakan mode Segaris atau 2× Elbow 45°.' };
    const corner = vecScale(vecAdd(cp.ptA, cp.ptB), 0.5);
    const keepFarA = vecDist(lineA.start, corner) >= vecDist(lineA.end, corner) ? lineA.start : lineA.end;
    const keepFarB = vecDist(lineB.start, corner) >= vecDist(lineB.end, corner) ? lineB.start : lineB.end;
    const cornerFlat = [round3(corner[0]), round3(corner[1]), round3(corner[2])];

    return {
      ok: true,
      mode: 'elbow90',
      patches: {
        [pipeA.id]: buildPipePatchFromEnds(keepFarA, cornerFlat, pipeA),
        [pipeB.id]: buildPipePatchFromEnds(keepFarB, cornerFlat, pipeB),
      },
      newSegments: [],
      fittings: [
        {
          id: `fit_el90_${Date.now().toString(36)}`,
          type: 'elbow90',
          position: cornerFlat,
          radius: Math.max(lineA.radius, lineB.radius) * 1.18,
          angleDeg: 90,
        },
      ],
      message: '[Sambung] Gabung ujung ke ujung (1 Elbow 90°, panjang disesuaikan).',
    };
  }

  // 3) BRANCH -> 1x TEE FITTING ON MAIN PIPE B
  if (chosen === 'tee') {
    const cp = closestLineParams(lineA.start, lineA.dir, lineB.start, lineB.dir);
    if (!cp) return { ok: false, message: 'Pipa cabang sejajar dengan pipa utama — tidak bisa membentuk Tee.' };
    const clampedT = Math.max(0.12, Math.min(lineB.length - 0.12, cp.t));
    const teePt = vecAdd(lineB.start, vecScale(lineB.dir, clampedT));
    const teeFlat = [round3(teePt[0]), round3(teePt[1]), round3(teePt[2])];
    const keepFarA = vecDist(lineA.start, teePt) >= vecDist(lineA.end, teePt) ? lineA.start : lineA.end;
    const shiftMm = Math.round(vecDist(cp.ptA, teePt) * 1000);

    return {
      ok: true,
      mode: 'tee',
      patches: {
        [pipeA.id]: buildPipePatchFromEnds(keepFarA, teeFlat, pipeA),
      },
      newSegments: [],
      fittings: [
        {
          id: `fit_tee_${Date.now().toString(36)}`,
          type: 'tee',
          position: teeFlat,
          dir: lineB.dir,
          radius: Math.max(lineA.radius, lineB.radius) * 1.2,
        },
      ],
      message: `[Sambung] Cabang Tee ke badan pipa (digeser ${shiftMm} mm agar sesumbu).`,
    };
  }

  // 4) PARALLEL OFFSET -> 2x ELBOW 45° + DIAGONAL JOG BRIDGE
  if (chosen === 'offset45') {
    // Pick nearest pair of endpoints between A and B
    const pairs = [
      [lineA.start, lineB.start],
      [lineA.start, lineB.end],
      [lineA.end, lineB.start],
      [lineA.end, lineB.end],
    ];
    let best = pairs[0];
    let bestD = vecDist(best[0], best[1]);
    for (const pair of pairs) {
      const d = vecDist(pair[0], pair[1]);
      if (d < bestD) {
        bestD = d;
        best = pair;
      }
    }
    const [endA, endB] = best;
    const offsetVec = vecSub(endB, endA);
    const alongDist = Math.abs(vecDot(offsetVec, lineB.dir));
    const perpVec = vecSub(offsetVec, vecScale(lineB.dir, vecDot(offsetVec, lineB.dir)));
    const offsetMag = vecLen(perpVec);
    const offsetMm = Math.round(offsetMag * 1000);

    // At 45°, axial run needed equals perpendicular offsetMag
    const runMid = (alongDist + offsetMag) * 0.5;
    const elbow1 = [round3(endA[0]), round3(endA[1]), round3(endA[2])];
    const dirSign = vecDot(offsetVec, lineB.dir) >= 0 ? 1 : -1;
    const elbow2 = vecAdd(endA, vecAdd(perpVec, vecScale(lineB.dir, Math.max(0.08, offsetMag) * dirSign)));
    const elbow2Flat = [round3(elbow2[0]), round3(elbow2[1]), round3(elbow2[2])];
    const keepFarB = vecDist(lineB.start, endB) >= vecDist(lineB.end, endB) ? lineB.start : lineB.end;
    const bPatch =
      alongDist < offsetMag * 0.9 || runMid > 0
        ? { [pipeB.id]: buildPipePatchFromEnds(keepFarB, elbow2Flat, pipeB) }
        : {};

    return {
      ok: true,
      mode: 'offset45',
      patches: bPatch,
      newSegments: [
        {
          id: `seg_jog45_${Date.now().toString(36)}`,
          start: elbow1,
          end: elbow2Flat,
          radius: Math.max(lineA.radius, lineB.radius),
          length: round3(vecDist(elbow1, elbow2Flat)),
        },
      ],
      fittings: [
        { id: `fit_e45a_${Date.now().toString(36)}`, type: 'elbow45', position: elbow1, radius: lineA.radius * 1.15, angleDeg: 45 },
        { id: `fit_e45b_${Date.now().toString(36)}`, type: 'elbow45', position: elbow2Flat, radius: lineB.radius * 1.15, angleDeg: 45 },
      ],
      message: `[Sambung] Gabung offset 2× Elbow 45° (offset ${offsetMm} mm).`,
    };
  }

  return { ok: false, message: 'Mode sambung tidak dikenali.' };
}

/**
 * Converts flat/3D ceiling line segments into a clean Conduit network with automatic
 * Elbow 90°, Tee, and Cross junction detection at every node.
 */
export function buildConduitNetworkFromLines(lines = [], defaultY = 2.95) {
  const runs = [];
  const adj = new Map();
  const nodePos = new Map();

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln?.start || !ln?.end) continue;
    const a = [Number(ln.start[0]) || 0, Number(ln.start[1] ?? defaultY), Number(ln.start[2]) || 0];
    const b = [Number(ln.end[0]) || 0, Number(ln.end[1] ?? defaultY), Number(ln.end[2]) || 0];
    const len = vecDist(a, b);
    if (len < 0.05) continue;

    const kA = ptKey(a);
    const kB = ptKey(b);
    if (kA === kB) continue;

    const run = {
      id: ln.id || `cnd_${i}`,
      start: a,
      end: b,
      startKey: kA,
      endKey: kB,
      length: round3(len),
      dir: vecNorm(vecSub(b, a)),
    };
    runs.push(run);

    nodePos.set(kA, a);
    nodePos.set(kB, b);
    if (!adj.has(kA)) adj.set(kA, []);
    if (!adj.has(kB)) adj.set(kB, []);
    adj.get(kA).push({ to: kB, runId: run.id, dir: run.dir });
    adj.get(kB).push({ to: kA, runId: run.id, dir: vecScale(run.dir, -1) });
  }

  const junctions = [];
  for (const [k, edges] of adj.entries()) {
    const pos = nodePos.get(k);
    if (edges.length >= 4) {
      junctions.push({ id: `jnc_x_${k}`, type: 'cross', position: pos, degree: edges.length });
    } else if (edges.length === 3) {
      junctions.push({ id: `jnc_t_${k}`, type: 'tee', position: pos, degree: edges.length });
    } else if (edges.length === 2) {
      const dot = Math.abs(vecDot(edges[0].dir, edges[1].dir));
      if (dot < 0.92) {
        junctions.push({ id: `jnc_e_${k}`, type: 'elbow90', position: pos, degree: edges.length });
      }
    }
  }

  return { runs, junctions, adj, nodePos };
}

export const WIRE_COLOR_STANDARDS = {
  L: { code: 'L', label: 'Fasa (Merah/Cokelat)', color: '#ef4444', offsetMm: -5 },
  N: { code: 'N', label: 'Netral (Biru)', color: '#3b82f6', offsetMm: 0 },
  PE: { code: 'PE', label: 'Ground (Kuning-Hijau)', color: '#eab308', offsetMm: 5 },
};

/**
 * Routes L / N / PE electrical wires strictly inside conduit runs via BFS shortest path.
 * Wires sit side-by-side inside the conduit tube using tiny parallel offsets.
 */
export function routeColorWiresAlongConduits(network, startPt, endPt, wireTypes = ['L', 'N', 'PE']) {
  if (!network?.runs?.length || !network.nodePos?.size) return [];

  const findNearestNode = (pt) => {
    let bestKey = null;
    let bestDist = Infinity;
    for (const [k, pos] of network.nodePos.entries()) {
      const d = vecDist(pt, pos);
      if (d < bestDist) {
        bestDist = d;
        bestKey = k;
      }
    }
    return bestKey;
  };

  const sKey = findNearestNode(startPt);
  const eKey = findNearestNode(endPt);
  if (!sKey || !eKey) return [];

  // BFS shortest path through conduit graph
  const queue = [[sKey]];
  const visited = new Set([sKey]);
  let found = null;
  while (queue.length > 0) {
    const path = queue.shift();
    const cur = path[path.length - 1];
    if (cur === eKey) {
      found = path;
      break;
    }
    for (const edge of network.adj.get(cur) || []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push([...path, edge.to]);
      }
    }
  }
  if (!found || found.length < 2) return [];

  const basePts = found.map((k) => network.nodePos.get(k));
  let baseLen = 0;
  for (let i = 1; i < basePts.length; i++) {
    baseLen += vecDist(basePts[i - 1], basePts[i]);
  }

  return wireTypes.map((wt) => {
    const meta = WIRE_COLOR_STANDARDS[wt] || WIRE_COLOR_STANDARDS.N;
    const offM = meta.offsetMm / 1000;
    const points = basePts.map((p, idx) => {
      const ref = idx < basePts.length - 1 ? vecSub(basePts[idx + 1], p) : vecSub(p, basePts[idx - 1]);
      const side = vecNorm(vecCross(ref, [0, 1, 0]));
      return [round3(p[0] + side[0] * offM), round3(p[1] + offM * 0.35), round3(p[2] + side[2] * offM)];
    });
    return {
      id: `wire_${wt}_${Date.now().toString(36)}`,
      wireType: wt,
      color: meta.color,
      label: meta.label,
      points,
      lengthM: round3(baseLen),
    };
  });
}

/**
 * Summarizes smart MEP quantities for BoQ / RAB integration.
 */
export function summarizeMepAutoConnectRab({ fittings = [], conduitRuns = [], wirePaths = [] } = {}) {
  const counts = { elbow90: 0, elbow45: 0, tee: 0, cross: 0, tdos: 0 };
  for (const f of fittings) {
    if (f?.type === 'elbow90') counts.elbow90 += 1;
    else if (f?.type === 'elbow45') counts.elbow45 += 1;
    else if (f?.type === 'tee') {
      counts.tee += 1;
      counts.tdos += 1;
    } else if (f?.type === 'cross') {
      counts.cross += 1;
      counts.tdos += 1;
    }
  }
  const conduitLengthM = round3(conduitRuns.reduce((sum, r) => sum + (Number(r.length) || 0), 0));
  const wireLengthByType = { L: 0, N: 0, PE: 0 };
  for (const wp of wirePaths) {
    const k = wp?.wireType;
    if (k && k in wireLengthByType) wireLengthByType[k] = round3(wireLengthByType[k] + (Number(wp.lengthM) || 0));
  }
  return {
    ...counts,
    conduitLengthM,
    wireLengthByType,
    totalWireLengthM: round3(wireLengthByType.L + wireLengthByType.N + wireLengthByType.PE),
  };
}
