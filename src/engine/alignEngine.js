import { getRoofWorldCorners, getDominantAngleFromWalls } from './roofGeometry';

function getWorldBBoxXZ(el) {
  const wc = getRoofWorldCorners(el);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of wc) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
  };
}

/**
 * Mengumpulkan semua nilai koordinat X & Z referensi (sudut dinding, pusat kolom, tepi elemen)
 * agar penarikan objek atau titik bisa otomatis rata sejajar tanpa melenceng.
 */
export function collectReferenceAxes(allElements, excludeIds = []) {
  const exSet = new Set(excludeIds);
  const refX = [];
  const refZ = [];

  for (const el of allElements) {
    if (exSet.has(el.id) || el.hostId) continue;
    const box = getWorldBBoxXZ(el);
    refX.push({ val: box.cx, z: box.cz, label: el.name });
    refZ.push({ val: box.cz, x: box.cx, label: el.name });

    if (el.type === 'wall' || el.type === 'floor' || el.type === 'roof' || el.type === 'column') {
      const wc = getRoofWorldCorners(el);
      for (const p of wc) {
        refX.push({ val: p.x, z: p.z, label: el.name });
        refZ.push({ val: p.z, x: p.x, label: el.name });
      }
      refX.push({ val: box.minX, z: box.cz, label: el.name });
      refX.push({ val: box.maxX, z: box.cz, label: el.name });
      refZ.push({ val: box.minZ, x: box.cx, label: el.name });
      refZ.push({ val: box.maxZ, x: box.cx, label: el.name });
    }
  }

  return { refX, refZ };
}

/**
 * Menerapkan kuncian Lurus (Ortho 0°/90° relatif terhadap sudut bangunan dominan)
 * + Snap Rata Sejajar X/Z ke titik-titik referensi eksisting.
 * Mengembalikan titik hasil + daftar garis bantu visual `guides` untuk kanvas 3D & 2D.
 */
export function applyOrthoAndAlignPoint(
  rawPoint,
  anchorPoint,
  allElements,
  excludeIds = [],
  { orthoEnabled = false, alignThreshold = 0.45, gridStep = 0.25 } = {}
) {
  let x = rawPoint.x;
  let z = rawPoint.z;
  const guides = [];
  let orthoAxis = null;

  // 1. Jika Luruskan (Ortho) aktif dan ada titik jangkar (start point / ujung dinding / sudut tetangga),
  //    kunci pergerakan tepat lurus horizontal atau vertikal mengikuti sudut bangunan utama!
  if (orthoEnabled && anchorPoint) {
    const walls = allElements.filter((e) => e.type === 'wall' && !excludeIds.includes(e.id));
    const domAngle = walls.length > 0 ? getDominantAngleFromWalls(walls) : 0;
    const cos = Math.cos(domAngle);
    const sin = Math.sin(domAngle);

    const dx = x - anchorPoint.x;
    const dz = z - anchorPoint.z;
    // Proyeksikan ke dua sumbu tegak lurus bangunan (u, v)
    const u = dx * cos - dz * sin;
    const v = dx * sin + dz * cos;

    if (Math.abs(u) >= Math.abs(v)) {
      // Kunci lurus pada sumbu U
      x = anchorPoint.x + u * cos;
      z = anchorPoint.z - u * sin;
      orthoAxis = 'U';
      guides.push({
        type: 'ortho',
        x1: anchorPoint.x,
        z1: anchorPoint.z,
        x2: x,
        z2: z,
        label: 'Lurus 0°',
      });
    } else {
      // Kunci lurus pada sumbu V (tegak lurus 90°)
      x = anchorPoint.x + v * sin;
      z = anchorPoint.z + v * cos;
      orthoAxis = 'V';
      guides.push({
        type: 'ortho',
        x1: anchorPoint.x,
        z1: anchorPoint.z,
        x2: x,
        z2: z,
        label: 'Lurus 90°',
      });
    }
  }

  // 2. Cek snap Rata Sejajar X dan Z terhadap titik-titik referensi bangunan
  const { refX, refZ } = collectReferenceAxes(allElements, excludeIds);
  let bestX = null;
  let bestXDist = alignThreshold;
  let bestZ = null;
  let bestZDist = alignThreshold;

  for (const r of refX) {
    const d = Math.abs(x - r.val);
    if (d < bestXDist) {
      bestXDist = d;
      bestX = r;
    }
  }

  for (const r of refZ) {
    const d = Math.abs(z - r.val);
    if (d < bestZDist) {
      bestZDist = d;
      bestZ = r;
    }
  }

  if (bestX && (!orthoEnabled || orthoAxis !== 'V' || Math.abs(bestX.val - anchorPoint.x) < 0.05)) {
    x = bestX.val;
    guides.push({
      type: 'alignX',
      x1: bestX.val,
      z1: Math.min(z, bestX.z) - 1.2,
      x2: bestX.val,
      z2: Math.max(z, bestX.z) + 1.2,
      label: `Sejajar X (${bestX.label})`,
    });
  } else if (!orthoEnabled) {
    x = Math.round(x / gridStep) * gridStep;
  }

  if (bestZ && (!orthoEnabled || orthoAxis !== 'U' || Math.abs(bestZ.val - anchorPoint.z) < 0.05)) {
    z = bestZ.val;
    guides.push({
      type: 'alignZ',
      x1: Math.min(x, bestZ.x) - 1.2,
      z1: bestZ.val,
      x2: Math.max(x, bestZ.x) + 1.2,
      z2: bestZ.val,
      label: `Sejajar Z (${bestZ.label})`,
    });
  } else if (!orthoEnabled) {
    z = Math.round(z / gridStep) * gridStep;
  }

  return {
    x: Number(x.toFixed(3)),
    z: Number(z.toFixed(3)),
    guides,
    alignedLabel: guides.length > 0 ? guides[guides.length - 1].label : null,
  };
}

/**
 * Fungsi Rata Sejajar 1-Klik untuk Multi-Select (2+ objek) maupun Single Select (ke objek terdekat):
 * mode: 'left' | 'right' | 'top' | 'bottom' | 'centerX' | 'centerZ' | 'matchAngle'
 */
export function computeAlignSelectedElements(selectedIds, mode, allElements) {
  const targets = allElements.filter((e) => selectedIds.includes(e.id) && !e.hostId);
  if (targets.length === 0) return { ok: false, reason: 'Pilih minimal 1 objek untuk disejajarkan.' };

  // Jika hanya 1 objek dipilih, sejajarkan terhadap objek referensi terdekat (dinding/kolom/atap lain)
  let referenceEl = targets[0];
  let toMove = targets.slice(1);

  if (targets.length === 1) {
    const single = targets[0];
    const others = allElements.filter((e) => e.id !== single.id && !e.hostId);
    if (others.length === 0) {
      return { ok: false, reason: 'Tidak ada objek lain sebagai acuan sejajar.' };
    }
    let nearest = others[0];
    let minD = Infinity;
    for (const o of others) {
      const d = Math.hypot(o.position[0] - single.position[0], o.position[2] - single.position[2]);
      if (d < minD) {
        minD = d;
        nearest = o;
      }
    }
    referenceEl = nearest;
    toMove = [single];
  }

  const refBox = getWorldBBoxXZ(referenceEl);
  const refRotY = referenceEl.rotation?.[1] || 0;
  const patches = new Map();

  for (const el of toMove) {
    const box = getWorldBBoxXZ(el);
    let dx = 0;
    let dz = 0;
    let nextRot = el.rotation;

    if (mode === 'left') {
      dx = refBox.minX - box.minX;
    } else if (mode === 'right') {
      dx = refBox.maxX - box.maxX;
    } else if (mode === 'top') {
      dz = refBox.minZ - box.minZ;
    } else if (mode === 'bottom') {
      dz = refBox.maxZ - box.maxZ;
    } else if (mode === 'centerX') {
      dx = refBox.cx - box.cx;
    } else if (mode === 'centerZ') {
      dz = refBox.cz - box.cz;
    } else if (mode === 'matchAngle') {
      nextRot = [0, Number(refRotY.toFixed(5)), 0];
    }

    patches.set(el.id, {
      position: [
        Number((el.position[0] + dx).toFixed(3)),
        el.position[1],
        Number((el.position[2] + dz).toFixed(3)),
      ],
      rotation: nextRot,
    });
  }

  const modeLabels = {
    left: 'Rata Kiri',
    right: 'Rata Kanan',
    top: 'Rata Atas (Utara)',
    bottom: 'Rata Bawah (Selatan)',
    centerX: 'Rata Tengah X',
    centerZ: 'Rata Tengah Z',
    matchAngle: 'Sejajarkan Sudut',
  };

  return {
    ok: true,
    label: modeLabels[mode] || 'Rata Sejajar',
    referenceName: referenceEl.name,
    patches,
    movedCount: patches.size,
  };
}

/**
 * Tombol 1-Klik "Luruskan" (Straighten) pada elemen terpilih:
 * - Meluruskan sudut rotasi tepat ke kelipatan 90° dari sudut dominan bangunan utama
 * - Merapikan koordinat ke grid 0.25m atau garis referensi dinding terdekat
 * - Meluruskan sudut poligon yang sedikit melenceng
 */
export function computeStraightenElements(selectedIds, allElements) {
  const targets = allElements.filter((e) => selectedIds.includes(e.id) && !e.hostId);
  if (targets.length === 0) return { ok: false, reason: 'Pilih minimal 1 objek untuk diluruskan.' };

  const otherWalls = allElements.filter((e) => e.type === 'wall' && !selectedIds.includes(e.id));
  const allWalls = otherWalls.length > 0 ? otherWalls : allElements.filter((e) => e.type === 'wall');
  const domAngle = allWalls.length > 0 ? getDominantAngleFromWalls(allWalls) : 0;

  const patches = new Map();

  for (const el of targets) {
    const curRot = el.rotation?.[1] || 0;
    // Bulatkan sudut ke kelipatan 90 derajat (PI/2) terdekat relatif terhadap domAngle
    const rel = curRot - domAngle;
    const snappedRel = Math.round(rel / (Math.PI / 2)) * (Math.PI / 2);
    const cleanRot = Number((domAngle + snappedRel).toFixed(5));

    // Rapikan posisi ke titik referensi terdekat (<0.2m) atau grid 0.25m
    const aligned = applyOrthoAndAlignPoint(
      { x: el.position[0], z: el.position[2] },
      null,
      allElements,
      selectedIds,
      { orthoEnabled: false, alignThreshold: 0.22, gridStep: 0.25 }
    );

    const patch = {
      position: [aligned.x, el.position[1], aligned.z],
      rotation: [0, cleanRot, 0],
    };

    // Jika elemen poligon punya sudut kustom yang hampir persegi, ratakan kembali agar lurus sempurna
    if (Array.isArray(el.corners) && el.corners.length === 4) {
      patch.corners = null;
    }

    patches.set(el.id, patch);
  }

  return {
    ok: true,
    patches,
    count: patches.size,
    angleDeg: Math.round((domAngle * 180) / Math.PI),
  };
}
