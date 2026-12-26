/**
 * PR4Y Offline Architectural Knowledge Base & Multi-Floor BIM Builder (Tahap 1)
 * Converts 1..3 scanned 2D floorplans (L1, L2, L3) into a complete, zero-clash,
 * white-finished (acian + cat putih default), lamp-lit, stairwell-void-cut, RAB-ready
 * 3D-PR4Y BIM project — 100% offline!
 */

import { validateAndSnapAiProject } from './aiArchitectRouter.js';
import { detectFootprintRoofShape } from './floorplanVisionEngine.js';

/**
 * Assemble complete BIM project from scanned floors array: [scanL1, scanL2?, scanL3?].
 */
export function buildProjectFromScannedFloorplans({
  projectName = 'Denah 2D Scan Project',
  floors = [],
  wallHeightM = 3.2,
  roofStyle = 'auto',
  applyWhitePaintFinish = true,
  includeAutoLamps = true,
}) {
  const validFloors = (floors || []).filter((f) => f && Array.isArray(f.walls) && f.walls.length > 0);
  if (!validFloors.length) {
    throw new Error('Tidak ada data denah lantai yang bisa dibangun.');
  }

  const h = Math.max(2.6, Math.min(5.5, Number(wallHeightM) || 3.2));
  const levels = [];
  const elements = [];
  let maxTopElev = 0;

  validFloors.forEach((fl, idx) => {
    const levelId = `L${idx + 1}`;
    const elev = Number((idx * h).toFixed(2));
    maxTopElev = elev + h;
    levels.push({
      id: levelId,
      name: idx === 0 ? 'Level 1 - Lantai Dasar' : `Level ${idx + 1} - Lantai ${idx + 1}`,
      elevation: elev,
    });

    const wM = Number(fl.widthM) || 8;
    const lM = Number(fl.lengthM) || 10;

    // 1. Floor slab
    elements.push({
      id: `fl-scan-${levelId}`,
      type: 'floor',
      name: `Pelat Lantai ${idx + 1}`,
      levelId,
      position: [0, elev - 0.1, 0],
      dimensions: [Number((wM + 0.3).toFixed(2)), 0.2, Number((lM + 0.3).toFixed(2))],
      rotation: [0, 0, 0],
      material: 'floor_tile',
      floorTileId: 'granit_60x60_ivory',
    });

    // 2. Ceiling (with sleek drop LED + downlights!)
    elements.push({
      id: `cl-scan-${levelId}`,
      type: 'ceiling',
      name: `Plafon Lantai ${idx + 1}`,
      levelId,
      position: [0, elev + h - 0.08, 0],
      dimensions: [Number((wM + 0.05).toFixed(2)), 0.14, Number((lM + 0.05).toFixed(2))],
      rotation: [0, 0, 0],
      material: 'gypsum',
      customColor: '#f8fafc',
      ceilingStyle: 'drop_led',
      hasDownlights: true,
      hasCoveLed: true,
    });

    // 3. Structural walls (white acian + cat default!)
    const wallIdsByIdx = [];
    fl.walls.forEach((wl, wIdx) => {
      const id = `w-scan-${levelId}-${wIdx + 1}`;
      wallIdsByIdx.push(id);
      const cx = Number(((wl.x1 + wl.x2) * 0.5).toFixed(3));
      const cz = Number(((wl.z1 + wl.z2) * 0.5).toFixed(3));
      const len = Math.max(0.6, Number(wl.length || Math.hypot(wl.x2 - wl.x1, wl.z2 - wl.z1)).toFixed(3));
      const angleY =
        wl.orientation === 'v'
          ? Math.PI / 2
          : wl.orientation === 'd'
          ? -Math.atan2(wl.z2 - wl.z1, wl.x2 - wl.x1)
          : 0;
      elements.push({
        id,
        type: 'wall',
        name: `Dinding ${levelId} #${wIdx + 1}`,
        levelId,
        position: [cx, elev + h * 0.5, cz],
        dimensions: [len, h, Number(wl.thickness || 0.18)],
        rotation: [0, Number(angleY.toFixed(4)), 0],
        material: applyWhitePaintFinish ? 'aci_plaster' : 'brick',
        finishMode: applyWhitePaintFinish ? 'paint' : 'material',
        hasPlaster: applyWhitePaintFinish,
        hasPaint: applyWhitePaintFinish,
        paintSheen: 'matte',
        customColor: applyWhitePaintFinish ? '#f8fafc' : undefined,
      });
    });

    // 4. Doors & Windows (respecting tropical bathroom sillHeight rule & swing direction!)
    const rooms = Array.isArray(fl.rooms) ? fl.rooms : [];
    (fl.openings || []).forEach((op, oIdx) => {
      const hostWall = fl.walls[op.wallIdx];
      const hostId = wallIdsByIdx[op.wallIdx];
      if (!hostWall || !hostId) return;
      const isV = hostWall.orientation === 'v';
      const wallCx = (hostWall.x1 + hostWall.x2) * 0.5;
      const wallCz = (hostWall.z1 + hostWall.z2) * 0.5;
      const off = Number(op.offsetAlongWall || 0);
      const ox = isV ? wallCx : wallCx + off;
      const oz = isV ? wallCz + off : wallCz;

      const nearBath = rooms.some(
        (r) => /km|wc|mandi/i.test(r.name || '') && Math.hypot(r.cx - ox, r.cz - oz) < 2.2
      );

      if (op.kind === 'door') {
        elements.push({
          id: `d-scan-${levelId}-${oIdx + 1}`,
          type: 'door',
          name: nearBath ? `Pintu KM ${levelId}` : `Pintu ${levelId} #${oIdx + 1}`,
          levelId,
          position: [ox, elev + 1.05, oz],
          dimensions: [Number(op.width || 0.95), 2.1, 0.24],
          rotation: [0, isV ? Math.PI / 2 : 0, 0],
          material: 'wood',
          hostId,
          offsetAlongWall: off,
          sillHeight: 0,
          doorStyle: 'panel',
          swingDirection: nearBath ? 'outward' : 'inward',
        });
      } else {
        const sillH = nearBath ? 1.55 : 0.92;
        const winH = nearBath ? 0.65 : 1.35;
        elements.push({
          id: `win-scan-${levelId}-${oIdx + 1}`,
          type: 'window',
          name: nearBath ? `Boven KM ${levelId}` : `Jendela ${levelId} #${oIdx + 1}`,
          levelId,
          position: [ox, elev + sillH + winH * 0.5, oz],
          dimensions: [Number(op.width || 1.3), winH, 0.22],
          rotation: [0, isV ? Math.PI / 2 : 0, 0],
          material: 'glass',
          hostId,
          offsetAlongWall: off,
          sillHeight: sillH,
          windowStyle: 'casement',
        });
      }
    });

    // 5. Practical Columns (at building corners + mid-spans <= 4m) & Footings on L1
    const colCoords = new Map();
    const addCol = (cx, cz) => {
      const k = `${Math.round(cx * 2)}_${Math.round(cz * 2)}`;
      if (!colCoords.has(k)) colCoords.set(k, [Number(cx.toFixed(2)), Number(cz.toFixed(2))]);
    };
    addCol(-wM * 0.5, -lM * 0.5);
    addCol(wM * 0.5, -lM * 0.5);
    addCol(-wM * 0.5, lM * 0.5);
    addCol(wM * 0.5, lM * 0.5);
    if (wM > 5.8) {
      addCol(0, -lM * 0.5);
      addCol(0, lM * 0.5);
    }
    if (lM > 5.8) {
      addCol(-wM * 0.5, 0);
      addCol(wM * 0.5, 0);
    }
    let ci = 0;
    for (const [cx, cz] of colCoords.values()) {
      ci++;
      elements.push({
        id: `col-scan-${levelId}-${ci}`,
        type: 'column',
        name: `Kolom Praktis ${levelId}-${ci}`,
        levelId,
        position: [cx, elev + h * 0.5, cz],
        dimensions: [0.24, h, 0.24],
        rotation: [0, 0, 0],
        material: 'concrete',
      });
      if (idx === 0) {
        elements.push({
          id: `fd-scan-${levelId}-${ci}`,
          type: 'foundation',
          name: `Pondasi Footplat ${ci}`,
          levelId,
          position: [cx, elev - 0.35, cz],
          dimensions: [0.65, 0.4, 0.65],
          rotation: [0, 0, 0],
          material: 'concrete',
        });
      }
    }

    // 6. Room labels
    rooms.forEach((r, rIdx) => {
      elements.push({
        id: `rm-scan-${levelId}-${rIdx + 1}`,
        type: 'room',
        name: `${r.name} (${r.areaM2} m²)`,
        levelId,
        position: [r.cx, elev + 0.03, r.cz],
        dimensions: [Math.max(1.2, r.w), 0.05, Math.max(1.2, r.d)],
        rotation: [0, 0, 0],
        material: 'floor_tile',
      });
    });
  });

  // 8. Auto Staircase linking L1 -> top level when multi-floor!
  if (validFloors.length >= 2) {
    const base = validFloors[0];
    const stairX = Math.max(-base.widthM * 0.34, Math.min(base.widthM * 0.34, base.widthM * 0.28));
    const stairZ = -base.lengthM * 0.12;
    elements.push({
      id: 'st-scan-main',
      type: 'stair',
      name: 'Tangga Utama Multi-Lantai',
      levelId: 'L1',
      baseLevelId: 'L1',
      topLevelId: `L${validFloors.length}`,
      stairStyle: 'modern_wood_glass',
      position: [stairX, (h * (validFloors.length - 1)) * 0.5, stairZ],
      dimensions: [1.15, h * (validFloors.length - 1), 3.4],
      rotation: [0, 0, 0],
      material: 'wood',
    });
  }

  // 9. Roof Level & Automatic Parametric Roof
  const topFloor = validFloors[validFloors.length - 1];
  const roofLevelId = `L${validFloors.length + 1}`;
  levels.push({
    id: roofLevelId,
    name: `Level ${validFloors.length + 1} - Atap`,
    elevation: Number(maxTopElev.toFixed(2)),
  });

  const rw = Number((topFloor.widthM + 1.2).toFixed(2));
  const rl = Number((topFloor.lengthM + 1.2).toFixed(2));
  const autoShape =
    topFloor.detectedRoofStyle ||
    detectFootprintRoofShape(topFloor.walls || [], topFloor.widthM || 8, topFloor.lengthM || 10);
  const chosenRoofStyle = roofStyle === 'auto' ? autoShape : roofStyle;
  elements.push({
    id: 'rf-scan-main',
    type: 'roof',
    name: `Atap Utama (${rw}×${rl}m)`,
    levelId: roofLevelId,
    position: [0, maxTopElev + 1.05, 0],
    dimensions: [rw, 2.0, rl],
    rotation: [0, 0, 0],
    material: 'roofTile',
    roofStyle: chosenRoofStyle,
    roofCoveringType: 'tile',
    tileStyle: 'genteng_morando',
    pitchDeg: 26,
    overhang: 0.6,
  });

  const rawProject = {
    projectName,
    levels,
    elements,
    civilNotes: [
      `Dibangun otomatis secara 100% offline dari ${validFloors.length} denah 2D (${topFloor.widthM}m × ${topFloor.lengthM}m).`,
      'Dinding default full acian & cat putih, kolom praktis tiap sudut/bentang, lampu glow otomatis, dan lubang void tangga aktif.',
      'Gambar denah L1 terpasang sebagai underlay transparan di mode 2D Plan untuk mempermudah pengecekan & koreksi cepat.',
    ],
  };

  const validated = validateAndSnapAiProject(rawProject);

  // Preserve default white full acian & cat finish on walls (strip-safe after validator!)
  if (applyWhitePaintFinish) {
    validated.elements.forEach((el) => {
      if (el.type === 'wall') {
        el.material = 'aci_plaster';
        el.finishMode = 'paint';
        el.hasPlaster = true;
        el.hasPaint = true;
        el.paintSheen = 'matte';
        el.customColor = '#f8fafc';
      }
    });
  }

  // Append auto smooth-glow residential lamps AFTER structural validator
  if (includeAutoLamps) {
    validFloors.forEach((fl, idx) => {
      const levelId = `L${idx + 1}`;
      const elev = Number((idx * h).toFixed(2));
      const lM = Number(fl.lengthM) || 10;
      validated.elements.push({
        id: `el-lamp-scan-${levelId}-in`,
        type: 'electricity',
        name: `Lampu LED Utama ${levelId}`,
        levelId,
        position: [0, elev + h - 0.2, 0],
        dimensions: [1.2, 0.06, 0.09],
        rotation: [0, 0, 0],
        material: 'aluminum',
        mepItemId: 'elec_led_batten',
        mountPlane: 'ceiling',
      });
      if (idx === 0) {
        validated.elements.push({
          id: `el-lamp-scan-${levelId}-porch`,
          type: 'electricity',
          name: 'Lampu Teras Depan Warm LED',
          levelId,
          position: [0, elev + 2.05, lM * 0.5 + 0.16],
          dimensions: [0.12, 0.28, 0.11],
          rotation: [0, 0, 0],
          material: 'aluminum',
          mepItemId: 'elec_led_sconce',
          mountPlane: 'wall',
        });
      }
    });
  }

  return validated;
}
