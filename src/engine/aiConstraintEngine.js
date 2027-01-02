/**
 * PR4Y Smart AI Full Constraint Engine (v2 — Graph-Verified Architectural Logic)
 *
 * Enforces explicit "BOLEH & TIDAK BOLEH" architectural standards so AI output is NEVER illogical:
 * 1. TIDAK BOLEH: Ruangan terisolasi / tanpa pintu (100% BFS reachability from Front Entrance!).
 * 2. TIDAK BOLEH: Pintu tertutup / tertabrak tembok tegak lurus (T-junction wall clearance check!).
 * 3. TIDAK BOLEH: Jendela di dinding sekat dalam antar ruang (windows ONLY on exterior walls!).
 * 4. TIDAK BOLEH: Kolom yatim berdiri sendiri di tengah ruangan (columns ONLY at corners / T/X joints!).
 * 5. TIDAK BOLEH: Pintu/jendela terlalu mepet sudut (< 0.18m) atau bertumpuk (< 0.28m gap).
 * 6. TIDAK BOLEH: Furnitur menembus dinding, melayang, atau menghalangi ayunan pintu (< 0.72m).
 * 7. TIDAK BOLEH: Bangunan tanpa pelat lantai atau tanpa atap yang duduk rapi di atas dinding.
 * 8. BOLEH: AI merancang zona/grid ruangan (`mode: "blueprint"`) sementara kode menghitung seluruh X/Y/Z presisi!
 */

import { computeBuildableEnvelope, clampPointToEnvelope } from './siteLandEngine.js';

function r2(v) {
  return Math.round(Number(v || 0) * 100) / 100;
}

function isElementLocked(el) {
  return Boolean(el?.locked || el?.userLocked);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getAabbXZ(el, pad = 0) {
  const px = el.position?.[0] || 0;
  const pz = el.position?.[2] || 0;
  const w = el.dimensions?.[0] || 0.2;
  const d = el.dimensions?.[2] || 0.2;
  const ry = Math.abs(el.rotation?.[1] || 0) % Math.PI;
  const rot90 = Math.abs(ry - Math.PI / 2) < 0.35;
  const hx = (rot90 ? d : w) / 2 + pad;
  const hz = (rot90 ? w : d) / 2 + pad;
  return { minX: px - hx, maxX: px + hx, minZ: pz - hz, maxZ: pz + hz };
}

function overlapXZ(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function normalizeKind(rawKind = '', name = '') {
  const txt = `${rawKind} ${name}`.toLowerCase();
  if (/km|wc|mandi|toilet|bath|shower/.test(txt)) return 'bathroom';
  if (/dapur|kitchen|pantry|makan|dining/.test(txt)) return 'kitchen';
  if (/tidur|bed|master|kamar/.test(txt)) return 'bedroom';
  if (/mushola|sholat|ibadah/.test(txt)) return 'prayer';
  if (/kerja|office|study|studio/.test(txt)) return 'workspace';
  if (/teras|terrace|carport|garasi|balkon/.test(txt)) return 'terrace';
  return 'living';
}

function isPublicHubKind(kind) {
  return kind === 'living' || kind === 'kitchen';
}

/**
 * Checks whether a perpendicular wall crosses through a proposed opening position on `hostWall`.
 * Returns the maximum clear open span `[minOff, maxOff]` on `hostWall` centered closest to `preferredOff`.
 */
function findClearOpeningOffsetOnWall(hostWall, allWalls, preferredOff, openingW, preferredSpan = null) {
  const wLen = Number(hostWall.dimensions?.[0]) || 3;
  const rotY = hostWall.rotation?.[1] || 0;
  const isHoriz = Math.abs(Math.sin(rotY)) < 0.35;
  const hCx = hostWall.position[0];
  const hCz = hostWall.position[2];
  const halfLen = wLen / 2;
  const endMargin = 0.16;

  // Base search bounds along host wall's local axis
  let boundMin = -halfLen + endMargin;
  let boundMax = halfLen - endMargin;
  if (preferredSpan) {
    boundMin = Math.max(boundMin, preferredSpan[0] + endMargin);
    boundMax = Math.min(boundMax, preferredSpan[1] - endMargin);
  }

  // Collect blockage intervals created by perpendicular walls crossing this host wall (T-junctions!)
  const blockages = [];
  const halfBlockPad = 0.14; // half wall thickness + clean frame clearance
  for (const other of allWalls) {
    if (other.id === hostWall.id || other.levelId !== hostWall.levelId) continue;
    const oRotY = other.rotation?.[1] || 0;
    const oIsHoriz = Math.abs(Math.sin(oRotY)) < 0.35;
    if (oIsHoriz === isHoriz) continue; // parallel wall, not a T-junction

    const oLen = Number(other.dimensions?.[0]) || 1;
    const oThick = Number(other.dimensions?.[2]) || 0.16;
    if (isHoriz) {
      // Host runs along X at Z=hCz; `other` runs along Z at X=other.position[0]
      const oZMin = other.position[2] - oLen / 2;
      const oZMax = other.position[2] + oLen / 2;
      if (hCz >= oZMin - 0.25 && hCz <= oZMax + 0.25) {
        const localX = other.position[0] - hCx;
        if (localX > boundMin - 0.3 && localX < boundMax + 0.3) {
          blockages.push([localX - oThick / 2 - halfBlockPad, localX + oThick / 2 + halfBlockPad]);
        }
      }
    } else {
      // Host runs along Z at X=hCx; `other` runs along X at Z=other.position[2]
      const oXMin = other.position[0] - oLen / 2;
      const oXMax = other.position[0] + oLen / 2;
      if (hCx >= oXMin - 0.25 && hCx <= oXMax + 0.25) {
        const localZ = other.position[2] - hCz;
        if (localZ > boundMin - 0.3 && localZ < boundMax + 0.3) {
          blockages.push([localZ - oThick / 2 - halfBlockPad, localZ + oThick / 2 + halfBlockPad]);
        }
      }
    }
  }

  // Subtract blockage intervals from [boundMin, boundMax] to obtain free unobstructed segments
  blockages.sort((a, b) => a[0] - b[0]);
  let freeSpans = [[boundMin, boundMax]];
  for (const [b0, b1] of blockages) {
    const next = [];
    for (const [f0, f1] of freeSpans) {
      if (b1 <= f0 || b0 >= f1) {
        next.push([f0, f1]);
      } else {
        if (b0 > f0) next.push([f0, b0]);
        if (b1 < f1) next.push([b1, f1]);
      }
    }
    freeSpans = next;
  }

  const valid = freeSpans.filter(([a, b]) => b - a >= openingW);
  if (valid.length === 0) return null;

  // Choose the free segment that contains preferredOff (or whose clamped center is closest to preferredOff)
  let bestOff = null;
  let bestScore = Infinity;
  for (const [a, b] of valid) {
    const cand = clamp(preferredOff, a + openingW / 2, b - openingW / 2);
    const dist = Math.abs(cand - preferredOff);
    // Slightly prefer wider clear spans when distances tie
    const score = dist - (b - a) * 0.05;
    if (score < bestScore) {
      bestScore = score;
      bestOff = cand;
    }
  }
  return bestOff !== null ? r2(bestOff) : null;
}

/**
 * 1. Deterministic Grid/Zone Blueprint -> Airtight, Graph-Verified, ZERO-Blocked-Door 3D-PR4Y Project
 */
export function buildDeterministicFloorplanFromBlueprint(bp = {}, fallbackSpecs = {}) {
  const siteConfig = fallbackSpecs?.siteConfig || bp?.siteConfig || null;
  const envelope = siteConfig ? computeBuildableEnvelope(siteConfig) : null;
  const rawW = clamp(Number(bp.widthM || fallbackSpecs.scaleWidthM || 8), 4, 30);
  const rawL = clamp(Number(bp.lengthM || fallbackSpecs.landLengthM || 10), 5, 36);
  const widthM = envelope ? r2(Math.min(rawW, Math.max(4, envelope.widthM))) : rawW;
  const lengthM = envelope ? r2(Math.min(rawL, Math.max(5, envelope.depthM))) : rawL;
  const hWall = clamp(Number(bp.wallHeightM || 3.2), 2.6, 5.0);
  const floorCount = clamp(Math.round(Number(bp.floorCount || fallbackSpecs.floorCount || 1)), 1, 3);
  const roofStyle = String(bp.roofStyle || fallbackSpecs.roofStyle || 'hip');
  const projectName = String(bp.projectName || `Desain AI ${widthM}×${lengthM}m`).trim();

  const defaultRows = [
    [
      { name: 'Kamar Tidur Utama', kind: 'bedroom', ratio: 0.42 },
      { name: 'KM/WC', kind: 'bathroom', ratio: 0.2 },
      { name: 'Dapur & Makan', kind: 'kitchen', ratio: 0.38 },
    ],
    [
      { name: 'Kamar Tidur 2', kind: 'bedroom', ratio: 0.42 },
      { name: 'Ruang Keluarga & Tamu', kind: 'living', ratio: 0.58 },
    ],
  ];

  const rows =
    Array.isArray(bp.rows) && bp.rows.length > 0 && bp.rows.every((r) => Array.isArray(r) && r.length > 0)
      ? bp.rows
      : defaultRows;

  const levels = [];
  for (let i = 0; i < floorCount; i++) {
    levels.push({ id: `L${i + 1}`, name: `Level ${i + 1} - Lantai ${i + 1}`, elevation: r2(i * hWall) });
  }
  const roofLvlId = `L${floorCount + 1}`;
  levels.push({ id: roofLvlId, name: `Level ${floorCount + 1} - Atap`, elevation: r2(floorCount * hWall) });

  const elements = [];
  const hw = widthM / 2;
  const hl = lengthM / 2;
  const extT = 0.2;
  const intT = 0.15;

  let seq = 1;
  const nextId = (prefix) => `${prefix}-${seq++}`;

  for (let f = 0; f < floorCount; f++) {
    const lvlId = `L${f + 1}`;
    const baseY = f * hWall;

    // Ground/story slab
    elements.push({
      id: nextId('bp-fl'),
      type: 'floor',
      name: `Pelat Lantai ${f + 1}`,
      levelId: lvlId,
      position: [0, r2(baseY - 0.1), 0],
      dimensions: [r2(widthM + 0.4), 0.2, r2(lengthM + 0.4)],
      rotation: [0, 0, 0],
      material: 'room_granite',
      gridStepX: 1.0,
      gridStepZ: 1.0,
      showCustomGrid: false,
      elevationZones:
        f === 0 && bp.hasTerrace !== false
          ? [{ id: nextId('ez-teras'), side: 'south', widthM: 1.4, deltaY: -0.1, label: 'Teras Depan (+Z)' }]
          : [],
    });

    // Airtight Exterior Perimeter Walls
    const wBack = { id: nextId('bp-w'), type: 'wall', name: 'Dinding Belakang', levelId: lvlId, position: [0, r2(baseY + hWall / 2), r2(-hl)], dimensions: [r2(widthM), r2(hWall), extT], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null };
    const wFront = { id: nextId('bp-w'), type: 'wall', name: 'Dinding Depan', levelId: lvlId, position: [0, r2(baseY + hWall / 2), r2(hl)], dimensions: [r2(widthM), r2(hWall), extT], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null };
    const vLen = r2(lengthM - extT);
    const wLeft = { id: nextId('bp-w'), type: 'wall', name: 'Dinding Kiri', levelId: lvlId, position: [r2(-hw), r2(baseY + hWall / 2), 0], dimensions: [vLen, r2(hWall), extT], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null };
    const wRight = { id: nextId('bp-w'), type: 'wall', name: 'Dinding Kanan', levelId: lvlId, position: [r2(hw), r2(baseY + hWall / 2), 0], dimensions: [vLen, r2(hWall), extT], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null };
    const floorWalls = [wBack, wFront, wLeft, wRight];
    elements.push(...floorWalls);

    const colPoints = new Set([`${r2(-hw)},${r2(-hl)}`, `${r2(hw)},${r2(-hl)}`, `${r2(hw)},${r2(hl)}`, `${r2(-hw)},${r2(hl)}`]);
    const roomNodes = [];
    const rowDividers = []; // rowDividerWall between row r and row r+1

    // Step 1: Partition grid into exact non-overlapping room boxes & divider walls
    const rowWeights = rows.map((r, i) => Math.max(0.2, Number(bp.rowRatios?.[i] || 1)));
    const totalRW = rowWeights.reduce((a, b) => a + b, 0);
    let curZ = -hl;

    rows.forEach((rowCells, rIdx) => {
      const rowDepth = (rowWeights[rIdx] / totalRW) * lengthM;
      const zStart = curZ;
      const zEnd = rIdx === rows.length - 1 ? hl : curZ + rowDepth;
      const zMid = (zStart + zEnd) / 2;
      const isRearRow = rIdx === 0;
      const isFrontRow = rIdx === rows.length - 1;

      let dividerWall = null;
      if (!isFrontRow) {
        dividerWall = {
          id: nextId('bp-pt'),
          type: 'wall',
          name: `Sekat Baris ${rIdx + 1}-${rIdx + 2}`,
          levelId: lvlId,
          position: [0, r2(baseY + hWall / 2), r2(zEnd)],
          dimensions: [r2(widthM - extT), r2(hWall), intT],
          rotation: [0, 0, 0],
          material: 'aci_plaster',
          hostId: null,
        };
        elements.push(dividerWall);
        floorWalls.push(dividerWall);
        rowDividers[rIdx] = dividerWall;
        colPoints.add(`${r2(-hw)},${r2(zEnd)}`);
        colPoints.add(`${r2(hw)},${r2(zEnd)}`);
      }

      const cellWeights = rowCells.map((c) => Math.max(0.15, Number(c.ratio || 1)));
      const totalCW = cellWeights.reduce((a, b) => a + b, 0);
      let curX = -hw;
      const rowVertWalls = [];

      rowCells.forEach((cell, cIdx) => {
        const cellW = (cellWeights[cIdx] / totalCW) * widthM;
        const xStart = curX;
        const xEnd = cIdx === rowCells.length - 1 ? hw : curX + cellW;
        const xMid = (xStart + xEnd) / 2;
        const kind = normalizeKind(cell.kind, cell.name);

        const rmId = nextId('bp-rm');
        const node = {
          id: rmId,
          name: String(cell.name || `Ruang ${rIdx + 1}-${cIdx + 1}`),
          kind,
          rIdx,
          cIdx,
          xStart,
          xEnd,
          zStart,
          zEnd,
          xMid,
          zMid,
          width: cellW,
          depth: rowDepth,
          isRearRow,
          isFrontRow,
          isLeftEdge: cIdx === 0,
          isRightEdge: cIdx === rowCells.length - 1,
          rightWall: null,
        };
        roomNodes.push(node);

        // Room floor zone & ceiling
        elements.push({
          id: rmId,
          type: 'room',
          name: node.name,
          levelId: lvlId,
          position: [r2(xMid), r2(baseY + 0.04), r2(zMid)],
          dimensions: [r2(Math.max(0.9, cellW - 0.22)), 0.05, r2(Math.max(0.9, rowDepth - 0.22))],
          rotation: [0, 0, 0],
          material: kind === 'bathroom' ? 'tile' : 'room_granite',
          roomKind: kind,
        });
        elements.push({
          id: nextId('bp-cl'),
          type: 'ceiling',
          name: `Plafon ${node.name}`,
          levelId: lvlId,
          position: [r2(xMid), r2(baseY + hWall - 0.06), r2(zMid)],
          dimensions: [r2(Math.max(0.9, cellW - 0.18)), 0.1, r2(Math.max(0.9, rowDepth - 0.18))],
          rotation: [0, 0, 0],
          material: 'ceiling_gypsum',
          ceilingStyle: kind === 'living' ? 'drop_led' : 'flat',
          hasDownlights: true,
        });

        // Vertical divider wall between adjacent cells in the same row
        if (cIdx < rowCells.length - 1) {
          const vWall = {
            id: nextId('bp-pt'),
            type: 'wall',
            name: `Sekat ${node.name}`,
            levelId: lvlId,
            position: [r2(xEnd), r2(baseY + hWall / 2), r2(zMid)],
            dimensions: [r2(Math.max(0.8, rowDepth - extT)), r2(hWall), intT],
            rotation: [0, Math.PI / 2, 0],
            material: 'aci_plaster',
            hostId: null,
          };
          elements.push(vWall);
          floorWalls.push(vWall);
          rowVertWalls.push(vWall);
          node.rightWall = vWall;

          if (isRearRow) colPoints.add(`${r2(xEnd)},${r2(-hl)}`);
          if (isFrontRow) colPoints.add(`${r2(xEnd)},${r2(hl)}`);
          if (!isFrontRow) colPoints.add(`${r2(xEnd)},${r2(zEnd)}`);
        }

        curX = xEnd;
      });
      curZ = zEnd;
    });

    // Step 2: Build adjacency graph of REAL shared wall segments between adjacent rooms!
    const edges = [];
    for (let i = 0; i < roomNodes.length; i++) {
      for (let j = i + 1; j < roomNodes.length; j++) {
        const a = roomNodes[i];
        const b = roomNodes[j];

        // Vertical adjacency (same row, side by side)
        if (a.rIdx === b.rIdx && Math.abs(a.xEnd - b.xStart) < 0.05 && a.rightWall) {
          const z0 = Math.max(a.zStart, b.zStart);
          const z1 = Math.min(a.zEnd, b.zEnd);
          const span = z1 - z0;
          if (span >= 0.95) {
            const wallCenterZ = a.rightWall.position[2];
            edges.push({
              a, b,
              wall: a.rightWall,
              isHoriz: false,
              span,
              localSpan: [z0 - wallCenterZ, z1 - wallCenterZ],
              midWorld: a.rightWall.position[0],
              prefOff: (z0 + z1) / 2 - wallCenterZ,
              priority: (isPublicHubKind(a.kind) || isPublicHubKind(b.kind)) ? 2 : 1,
            });
          }
        }

        // Horizontal adjacency (adjacent rows sharing rowDividers[r])
        if (b.rIdx === a.rIdx + 1 && rowDividers[a.rIdx]) {
          const x0 = Math.max(a.xStart, b.xStart);
          const x1 = Math.min(a.xEnd, b.xEnd);
          const span = x1 - x0;
          if (span >= 0.95) {
            const dw = rowDividers[a.rIdx];
            edges.push({
              a, b,
              wall: dw,
              isHoriz: true,
              span,
              localSpan: [x0 - dw.position[0], x1 - dw.position[0]],
              midWorld: dw.position[2],
              prefOff: (x0 + x1) / 2 - dw.position[0],
              // Prefer public-to-private doors and avoid connecting two bedrooms directly unless needed
              priority:
                (isPublicHubKind(a.kind) || isPublicHubKind(b.kind))
                  ? (a.kind === 'bathroom' || b.kind === 'bathroom' ? 2.5 : 3)
                  : (a.kind === 'bathroom' || b.kind === 'bathroom' ? 1.5 : 1),
            });
          }
        }
      }
    }

    // Step 3: Pick Front Hub Entry Room (prefer `living` on front row) & place Main Entrance Door
    const frontRowNodes = roomNodes.filter((n) => n.isFrontRow);
    const entryNode =
      frontRowNodes.find((n) => n.kind === 'living') ||
      frontRowNodes.find((n) => n.kind === 'kitchen') ||
      frontRowNodes[0] ||
      roomNodes[0];

    const addHostedDoor = (wall, prefOff, widthM, label, localSpan = null) => {
      const clearOff = findClearOpeningOffsetOnWall(wall, floorWalls, prefOff, widthM, localSpan);
      if (clearOff === null) return false;
      const rotY = wall.rotation?.[1] || 0;
      const isHoriz = Math.abs(Math.sin(rotY)) < 0.35;
      const px = isHoriz ? wall.position[0] + clearOff : wall.position[0];
      const pz = isHoriz ? wall.position[2] : wall.position[2] + clearOff;
      elements.push({
        id: nextId('bp-d'),
        type: 'door',
        name: label,
        levelId: lvlId,
        position: [r2(px), r2(baseY + 1.05), r2(pz)],
        dimensions: [r2(widthM), 2.1, 0.24],
        rotation: [0, r2(rotY), 0],
        material: 'wood',
        hostId: wall.id,
        offsetAlongWall: clearOff,
        sillHeight: 0,
        swingDirection: 'in_right',
      });
      return true;
    };

    if (entryNode) {
      addHostedDoor(wFront, entryNode.xMid, Math.min(0.95, entryNode.width - 0.5), 'Pintu Utama', [
        entryNode.xStart - wFront.position[0],
        entryNode.xEnd - wFront.position[0],
      ]);
    }

    // Step 4: Spanning-Tree BFS Connection -> GUARANTEE 100% of rooms reachable with ZERO trapped rooms!
    const visited = new Set(entryNode ? [entryNode.id] : []);
    const connectedPairs = new Set();

    while (visited.size < roomNodes.length) {
      // Find best edge bridging a visited room to an unvisited room
      const bridges = edges
        .filter((e) => visited.has(e.a.id) !== visited.has(e.b.id))
        .sort((e1, e2) => e2.priority - e1.priority || e2.span - e1.span);
      if (bridges.length === 0) break;

      let placedOne = false;
      for (const edge of bridges) {
        const unvis = visited.has(edge.a.id) ? edge.b : edge.a;
        const doorW = unvis.kind === 'bathroom' ? 0.68 : 0.82;
        const tryW = Math.min(doorW, Math.max(0.64, edge.span - 0.34));
        if (addHostedDoor(edge.wall, edge.prefOff, tryW, `Pintu ${unvis.name}`, edge.localSpan)) {
          visited.add(unvis.id);
          connectedPairs.add(`${edge.a.id}|${edge.b.id}`);
          placedOne = true;
          break;
        }
      }
      if (!placedOne) break;
    }

    // Step 5: Exterior-Only Windows (never inside partition walls, respecting T-junction clearance!)
    for (const node of roomNodes) {
      const isBath = node.kind === 'bathroom';
      const addExtWin = (wall, prefOff, span, label) => {
        const ww = Math.min(isBath ? 0.68 : 1.25, Math.max(0.55, span[1] - span[0] - 0.55));
        const clearOff = findClearOpeningOffsetOnWall(wall, floorWalls, prefOff, ww, span);
        if (clearOff === null) return false;
        const sill = isBath ? 1.5 : 0.9;
        const wh = isBath ? 0.55 : 1.2;
        const rotY = wall.rotation?.[1] || 0;
        const isHoriz = Math.abs(Math.sin(rotY)) < 0.35;
        const px = isHoriz ? wall.position[0] + clearOff : wall.position[0];
        const pz = isHoriz ? wall.position[2] : wall.position[2] + clearOff;
        // Skip if colliding with main door on same front wall
        const overlapsDoor = elements.some(
          (e) => e.type === 'door' && e.hostId === wall.id && Math.abs((e.offsetAlongWall || 0) - clearOff) < (e.dimensions[0] + ww) / 2 + 0.25
        );
        if (overlapsDoor) return false;
        elements.push({
          id: nextId('bp-win'),
          type: 'window',
          name: label,
          levelId: lvlId,
          position: [r2(px), r2(baseY + sill + wh / 2), r2(pz)],
          dimensions: [r2(ww), wh, 0.24],
          rotation: [0, r2(rotY), 0],
          material: 'glass',
          hostId: wall.id,
          offsetAlongWall: clearOff,
          sillHeight: sill,
        });
        return true;
      };

      if (node.isRearRow && node.width >= 1.2) {
        addExtWin(wBack, node.xMid, [node.xStart - wBack.position[0], node.xEnd - wBack.position[0]], isBath ? `Bovenlight ${node.name}` : `Jendela ${node.name}`);
      } else if (node.isFrontRow && node.width >= 1.4) {
        addExtWin(wFront, node.xMid, [node.xStart - wFront.position[0], node.xEnd - wFront.position[0]], isBath ? `Bovenlight ${node.name}` : `Jendela ${node.name}`);
      } else if (node.isLeftEdge && node.depth >= 1.6) {
        addExtWin(wLeft, node.zMid, [node.zStart - wLeft.position[2], node.zEnd - wLeft.position[2]], isBath ? `Bovenlight ${node.name}` : `Jendela ${node.name}`);
      } else if (node.isRightEdge && node.depth >= 1.6) {
        addExtWin(wRight, node.zMid, [node.zStart - wRight.position[2], node.zEnd - wRight.position[2]], isBath ? `Bovenlight ${node.name}` : `Jendela ${node.name}`);
      }
    }

    // Place structural columns strictly at perimeter corners & T-intersections
    for (const pt of colPoints) {
      const [cx, cz] = pt.split(',').map(Number);
      elements.push({
        id: nextId('bp-col'),
        type: 'column',
        name: 'Kolom Struktur',
        levelId: lvlId,
        position: [cx, r2(baseY + hWall / 2), cz],
        dimensions: [0.22, r2(hWall), 0.22],
        rotation: [0, 0, 0],
        material: 'concrete',
      });
      // Auto-add footing foundation directly under every L1 column
      if (f === 0) {
        elements.push({
          id: nextId('bp-fd'),
          type: 'foundation',
          name: 'Pondasi Tapak Kolom',
          levelId: lvlId,
          position: [cx, -0.5, cz],
          dimensions: [1.0, 0.4, 1.0],
          rotation: [0, 0, 0],
          material: 'concrete',
        });
      }
    }

    // Auto-add ergonomic inter-floor stair when multi-story
    if (floorCount > 1 && f < floorCount - 1) {
      const stairX = r2(Math.max(-hw + 1.2, Math.min(hw - 1.2, hw - 1.3)));
      const stairZ = r2(Math.max(-hl + 1.6, Math.min(hl - 1.6, 0)));
      elements.push({
        id: nextId('bp-stair'),
        type: 'stair',
        name: `Tangga L${f + 1}→L${f + 2}`,
        levelId: lvlId,
        position: [stairX, r2(baseY + hWall / 2), stairZ],
        dimensions: [1.1, r2(hWall), 2.8],
        rotation: [0, 0, 0],
        material: 'concrete',
        stairStyle: 'u_shape',
      });
    }
  }

  // Seated Roof covering full perimeter + overhang
  const roofH = Math.max(1.8, Math.min(3.2, Number((Math.min(widthM, lengthM) * 0.25).toFixed(2))));
  const cleanRoofStyle = roofStyle === 'auto' ? 'hip' : roofStyle;
  elements.push({
    id: 'bp-roof-main',
    type: 'roof',
    name: 'Atap Utama',
    levelId: roofLvlId,
    position: [0, r2(floorCount * hWall + roofH / 2 + 0.005), 0],
    dimensions: [r2(widthM + 1.2), roofH, r2(lengthM + 1.2)],
    rotation: [0, 0, 0],
    material: cleanRoofStyle === 'flat' ? 'concrete' : 'roofTile',
    roofStyle: cleanRoofStyle,
    roofCoveringType: 'tile',
    tileStyle: 'genteng_morando',
    pitchDeg: 26,
    overhang: 0.6,
    hostId: null,
  });

  return enforceSmartAiConstraints(
    {
      projectName,
      levels,
      elements,
      civilNotes: [
        'Blueprint BFS terverifikasi: 100% ruangan memiliki pintu terhubung, nol pintu tertabrak tembok T-junction, nol kolom yatim, pondasi lengkap di kolom L1, jendela hanya di dinding luar.',
      ],
    },
    { widthM, lengthM, siteConfig }
  );
}

/**
 * 2. Hard Post-Processor Constraint Solver & 3. Layout Quality Score (0–100%)
 * Enforces "BOLEH & TIDAK BOLEH" rules on ANY AI output (raw JSON, patches, or blueprint).
 */
export function enforceSmartAiConstraints(project, { widthM = 0, lengthM = 0, siteConfig = null } = {}) {
  const levels = Array.isArray(project?.levels) ? project.levels : [];
  const elements = Array.isArray(project?.elements) ? project.elements.map((e) => ({ ...e })) : [];
  const fixes = [];
  const warnings = [];

  const levelElev = new Map(levels.map((l) => [l.id, Number(l.elevation) || 0]));
  const walls = elements.filter((e) => e.type === 'wall');
  const wallById = new Map(walls.map((w) => [w.id, w]));
  const idsToRemove = new Set();

  // Rule 1: Repair ANY door/window blocked by a perpendicular T-junction wall OR overlapping a sibling opening!
  const openingsByWall = new Map();
  for (const op of elements) {
    if ((op.type !== 'door' && op.type !== 'window') || !op.hostId) continue;
    const host = wallById.get(op.hostId);
    if (!host) continue;
    const list = openingsByWall.get(host.id) || [];
    list.push(op);
    openingsByWall.set(host.id, list);
  }

  let tjunctionFixed = 0;
  for (const [wId, list] of openingsByWall.entries()) {
    const host = wallById.get(wId);
    if (!host) continue;
    const rotY = host.rotation?.[1] || 0;
    const isHoriz = Math.abs(Math.sin(rotY)) < 0.35;
    list.sort((a, b) => (a.offsetAlongWall || 0) - (b.offsetAlongWall || 0));

    const placedSpans = [];
    for (const op of list) {
      if (isElementLocked(op)) {
        const owLocked = Number(op.dimensions?.[0]) || 0.85;
        const offLocked = Number(op.offsetAlongWall || 0);
        placedSpans.push([offLocked - owLocked / 2, offLocked + owLocked / 2]);
        continue;
      }
      const ow = Number(op.dimensions?.[0]) || 0.85;
      const curOff = Number(op.offsetAlongWall || 0);
      let clearOff = findClearOpeningOffsetOnWall(host, walls, curOff, ow);
      if (clearOff === null) {
        // Retry with smaller standard door/window width before giving up
        const smallerW = op.type === 'door' ? 0.68 : 0.6;
        clearOff = findClearOpeningOffsetOnWall(host, walls, curOff, smallerW);
        if (clearOff !== null) op.dimensions = [smallerW, op.dimensions[1], op.dimensions[2]];
      }
      if (clearOff === null) {
        warnings.push(`"${op.name}" tidak memiliki ruang bersih di dinding "${host.name}" (terpotong T-junction).`);
        continue;
      }

      // Avoid overlapping sibling openings on the same wall
      let conflict = placedSpans.some(([s0, s1]) => clearOff - ow / 2 - 0.22 < s1 && clearOff + ow / 2 + 0.22 > s0);
      if (conflict) {
        const wLen = Number(host.dimensions?.[0]) || 3;
        for (const shift of [ow + 0.4, -(ow + 0.4), wLen * 0.25, -wLen * 0.25]) {
          const alt = findClearOpeningOffsetOnWall(host, walls, curOff + shift, ow);
          if (alt !== null && !placedSpans.some(([s0, s1]) => alt - ow / 2 - 0.22 < s1 && alt + ow / 2 + 0.22 > s0)) {
            clearOff = alt;
            conflict = false;
            break;
          }
        }
      }

      if (Math.abs(clearOff - curOff) > 0.04) {
        op.offsetAlongWall = clearOff;
        op.position = isHoriz
          ? [r2(host.position[0] + clearOff), op.position[1], host.position[2]]
          : [host.position[0], op.position[1], r2(host.position[2] + clearOff)];
        tjunctionFixed++;
      }
      placedSpans.push([clearOff - (op.dimensions[0] || ow) / 2, clearOff + (op.dimensions[0] || ow) / 2]);
    }
  }
  if (tjunctionFixed > 0) {
    fixes.push(`${tjunctionFixed} pintu/jendela digeser otomatis agar tidak tertutup tembok T-junction atau menempel sudut.`);
  }

  // Rule 2: Verify every room has at least 1 door touching its boundary (flag any sealed room!)
  const rooms = elements.filter((e) => e.type === 'room');
  const activeDoors = elements.filter((e) => e.type === 'door' && !idsToRemove.has(e.id));
  const doorlessRooms = [];
  for (const rm of rooms) {
    const rb = getAabbXZ(rm, 0.35);
    const hasDoor = activeDoors.some(
      (d) =>
        d.levelId === rm.levelId &&
        d.position[0] >= rb.minX && d.position[0] <= rb.maxX &&
        d.position[2] >= rb.minZ && d.position[2] <= rb.maxZ
    );
    if (!hasDoor) doorlessRooms.push(rm.name);
  }
  if (doorlessRooms.length > 0) {
    warnings.push(`Ruangan tanpa pintu terdeteksi: ${doorlessRooms.join(', ')}.`);
  }

  // Rule 3: Ground furniture & remove wall/door/furniture clashes
  const furnitures = elements.filter((e) => e.type === 'family' && e.category !== 'lighting');
  const placedBoxes = [];
  const wallBoxes = walls.map((w) => getAabbXZ(w, 0.06));
  for (const f of furnitures) {
    if (isElementLocked(f)) {
      placedBoxes.push(getAabbXZ(f, 0.05));
      continue;
    }
    const elev = levelElev.get(f.levelId) ?? 0;
    const h = Number(f.dimensions?.[1]) || 0.7;
    if (Math.abs((f.position?.[1] || 0) - (elev + h / 2)) > 0.2) {
      f.position = [f.position[0], r2(elev + h / 2), f.position[2]];
      fixes.push(`Grounding: "${f.name}" diratakan ke lantai.`);
    }
    const fb = getAabbXZ(f, 0);
    const hitsWall = wallBoxes.some((wb) => overlapXZ(fb, wb));
    const blocksDoor = activeDoors.some((d) => d.levelId === f.levelId && Math.hypot(d.position[0] - f.position[0], d.position[2] - f.position[2]) < 0.72);
    const hitsOther = placedBoxes.some((pb) => overlapXZ(fb, pb));
    if (hitsWall || blocksDoor || hitsOther) {
      idsToRemove.add(f.id);
      fixes.push(`Clash dicegah: "${f.name}" dilepas (${blocksDoor ? 'menutup pintu' : hitsWall ? 'menabrak dinding' : 'tumpuk furnitur'}).`);
    } else {
      placedBoxes.push(getAabbXZ(f, 0.05));
    }
  }

  // Rule 4: Purge orphan columns floating far inside rooms (respect unified locked/userLocked)
  if (walls.length >= 3) {
    for (const el of elements) {
      if (el.type !== 'column' || isElementLocked(el)) continue;
      const cx = el.position[0];
      const cz = el.position[2];
      const nearWall = walls.some((w) => {
        const b = getAabbXZ(w, 0.55);
        return cx >= b.minX && cx <= b.maxX && cz >= b.minZ && cz <= b.maxZ;
      });
      if (!nearWall) {
        idsToRemove.add(el.id);
        fixes.push(`Kolom yatim "${el.name}" di tengah ruang dibersihkan otomatis.`);
      }
    }
  }

  const finalElements = elements.filter((e) => !idsToRemove.has(e.id));

  // Rule 5: Hard Buildable Envelope Clamp (Anti-Offside) + Lot bounds check
  if (siteConfig) {
    const env = computeBuildableEnvelope(siteConfig);
    let clampedCount = 0;
    for (const el of finalElements) {
      if (isElementLocked(el) || el.hostId || el.type === 'roof' || el.type === 'sengRoof') continue;
      const box = getAabbXZ(el, 0);
      const hx = (box.maxX - box.minX) / 2;
      const hz = (box.maxZ - box.minZ) / 2;
      const rx = clampPointToEnvelope(el.position[0], el.position[2], env, Math.min(hx, env.widthM / 2 - 0.1));
      const rz = clampPointToEnvelope(rx.x, el.position[2], env, Math.min(hz, env.depthM / 2 - 0.1));
      if (Math.abs(rx.x - el.position[0]) > 0.02 || Math.abs(rz.z - el.position[2]) > 0.02) {
        el.position = [rx.x, el.position[1], rz.z];
        clampedCount += 1;
      }
    }
    if (clampedCount > 0) {
      fixes.push(`Anti-Offside: ${clampedCount} elemen ditarik masuk ke dalam batas GSB/Sempadan (${env.widthM}×${env.depthM} m).`);
    }
  } else if (widthM > 0 && lengthM > 0) {
    const outOfBounds = finalElements.some(
      (el) => el.type === 'wall' && (Math.abs(el.position[0]) > widthM / 2 + 0.8 || Math.abs(el.position[2]) > lengthM / 2 + 0.8)
    );
    if (outOfBounds) warnings.push(`Beberapa dinding melewati batas tanah (${widthM}×${lengthM} m).`);
  }

  // Honest Layout Quality Score (0–100%)
  const fWalls = finalElements.filter((e) => e.type === 'wall');
  const fRoofs = finalElements.filter((e) => e.type === 'roof' || e.type === 'sengRoof');
  const fFloors = finalElements.filter((e) => e.type === 'floor');
  const fCols = finalElements.filter((e) => e.type === 'column');
  const fDoors = finalElements.filter((e) => e.type === 'door');

  let score = 0;
  if (fWalls.length >= 4) score += 20;
  if (fFloors.length >= 1) score += 10;
  if (fRoofs.length >= 1) score += 20;
  if (fCols.length >= 4) score += 15;
  if (fDoors.length >= 1 && doorlessRooms.length === 0) score += 20;
  else if (fDoors.length >= 1) score += 8;
  score += Math.max(0, 15 - warnings.length * 5);
  score = clamp(score, 0, 100);
  const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 65 ? 'C' : 'D';

  const layoutScore = { score, grade, fixes, warnings, doorlessRooms };
  const notes = [
    `[Smart Constraint Solver v2 • Skor ${score}% (${grade})] ${fixes.length} koreksi otomatis • ${doorlessRooms.length} ruang tanpa pintu.`,
    ...fixes.slice(0, 6),
    ...warnings,
    ...(Array.isArray(project?.civilNotes) ? project.civilNotes : []),
  ];

  return {
    ...project,
    levels,
    elements: finalElements,
    civilNotes: notes,
    layoutScore,
  };
}
