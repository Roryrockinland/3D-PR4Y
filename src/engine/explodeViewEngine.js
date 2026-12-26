/**
 * Mesin Perhitungan Pergeseran Exploded View (Bongkar Lapisan Arsitektur 3D — v35.0)
 * Memisahkan setiap lapisan bangunan secara vertikal & radial (tanpa mengubah koordinat asli model)
 * sehingga Pondasi, Pelat Lantai, Dinding, Kolom, Balok Ring, Plafon, Rangka Kuda-Kuda Atap,
 * Penutup Atap (Seng/Genteng), dan seluruh material + besi struktur terlihat utuh.
 */

export function computeBuildingCenterXZ(elements = []) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const el of elements) {
    if (el.hostId) continue;
    if (!['wall', 'floor', 'roof', 'foundation'].includes(el.type)) continue;
    const x = el.position?.[0] || 0;
    const z = el.position?.[2] || 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  if (!Number.isFinite(minX)) return { cx: 0, cz: 0 };
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

export function getSortedLevelIndex(levelId, levels = []) {
  if (!Array.isArray(levels) || levels.length === 0) return 0;
  const sorted = [...levels].sort((a, b) => (a.elevation || 0) - (b.elevation || 0));
  const idx = sorted.findIndex((l) => l.id === levelId);
  return idx >= 0 ? idx : 0;
}

/**
 * Mengembalikan offset `[dx, dy, dz]` dalam meter untuk elemen tertentu saat Exploded View aktif.
 * Juga mengembalikan `roofCoverExtraY` khusus bagi elemen atap agar Penutup Atap (Seng/Genteng)
 * terangkat terpisah di atas Struktur Rangka Kuda-Kudanya!
 */
export function computeElementExplodeOffset(element, sectionCut, levels = [], buildingCenter = { cx: 0, cz: 0 }) {
  if (!sectionCut?.enabled || !sectionCut?.exploded) {
    return { offset: [0, 0, 0], roofCoverExtraY: 0, active: false, factor: 0 };
  }

  const f = Math.max(0, Math.min(1, Number(sectionCut.explodeFactor ?? 0.65)));
  if (f <= 0.001) {
    return { offset: [0, 0, 0], roofCoverExtraY: 0, active: false, factor: 0 };
  }

  const lvlIdx = getSortedLevelIndex(element.levelId, levels);
  // Setiap lantai atas terangkat tambahan agar bangunan multi-lantai tidak saling bertumpuk
  const storyLift = lvlIdx * 2.4 * f;

  const px = element.position?.[0] || 0;
  const pz = element.position?.[2] || 0;
  const vx = px - (buildingCenter.cx || 0);
  const vz = pz - (buildingCenter.cz || 0);
  const rLen = Math.hypot(vx, vz);
  const rx = rLen > 0.15 ? vx / rLen : 0;
  const rz = rLen > 0.15 ? vz / rLen : 0;

  let dx = 0;
  let dy = storyLift;
  let dz = 0;
  let roofCoverExtraY = 0;

  switch (element.type) {
    case 'foundation':
      dy = -1.35 * f;
      dx = rx * 0.25 * f;
      dz = rz * 0.25 * f;
      break;
    case 'pool':
      dy = -0.9 * f;
      dx = rx * 0.45 * f;
      dz = rz * 0.45 * f;
      break;
    case 'floor':
      dy = storyLift - 0.12 * f;
      break;
    case 'room':
      dy = storyLift + 0.04 * f;
      break;
    case 'column':
      dy = storyLift + 0.68 * f;
      dx = rx * 0.32 * f;
      dz = rz * 0.32 * f;
      break;
    case 'wall':
      dy = storyLift + 0.92 * f;
      // Geser dinding sedikit keluar secara radial agar isi ruangan, lantai, & kolom terlihat jelas!
      dx = rx * 0.62 * f;
      dz = rz * 0.62 * f;
      break;
    case 'stair':
      dy = storyLift + 1.05 * f;
      break;
    case 'beam':
      dy = storyLift + 1.85 * f;
      dx = rx * 0.28 * f;
      dz = rz * 0.28 * f;
      break;
    case 'ceiling':
      dy = storyLift + 2.45 * f;
      break;
    case 'roof':
    case 'sengRoof':
      // Rangka Kuda-Kuda Atap naik ke lapisan tersendiri di atas plafon,
      // lalu Penutup Atap (Seng/Genteng) terangkat lebih tinggi lagi di atas rangkanya!
      dy = (lvlIdx > 0 ? (lvlIdx - 1) * 2.4 * f : 0) + 3.25 * f;
      roofCoverExtraY = 1.45 * f;
      break;
    case 'electricity':
      if (element.mountPlane === 'ceiling') {
        dy = storyLift + 2.25 * f;
      } else {
        dy = storyLift + 0.92 * f;
        dx = rx * 0.68 * f;
        dz = rz * 0.68 * f;
      }
      break;
    case 'moulding':
      dy = storyLift + 1.45 * f;
      dx = rx * 0.72 * f;
      dz = rz * 0.72 * f;
      break;
    case 'pvcPipe':
    case 'pipe':
    case 'duct':
      dy = storyLift + 1.3 * f;
      dx = rx * 0.85 * f;
      dz = rz * 0.85 * f;
      break;
    case 'family':
    case 'glbmodel':
      dy = storyLift + 0.65 * f;
      dx = rx * 0.95 * f;
      dz = rz * 0.95 * f;
      break;
    default:
      dy = storyLift + 0.5 * f;
      break;
  }

  return {
    offset: [Number(dx.toFixed(4)), Number(dy.toFixed(4)), Number(dz.toFixed(4))],
    roofCoverExtraY: Number(roofCoverExtraY.toFixed(4)),
    active: true,
    factor: f,
  };
}
