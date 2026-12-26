import { getElementWorldTransform } from './wallGeometry';

export function getClashPairKey(idA, idB) {
  return [String(idA || ''), String(idB || '')].sort().join('::');
}

const DISCIPLINE_MAP = {
  wall: 'Architecture',
  door: 'Architecture',
  window: 'Architecture',
  roof: 'Architecture',
  ceiling: 'Architecture',
  stair: 'Architecture',
  pool: 'Landscape',
  room: 'Zone',
  family: 'Family',
  glbmodel: 'Asset3D',
  floor: 'Structure',
  column: 'Structure',
  beam: 'Structure',
  foundation: 'Structure',
  pipe: 'MEP',
  duct: 'MEP',
};

// Prioritas relokasi saat Auto-Fix: semakin kecil angka, semakin mudah dipindahkan (MEP -> Asset -> Arch -> Structure)
const MOVE_PRIORITY = {
  pipe: 1,
  duct: 1,
  glbmodel: 2,
  family: 3,
  ceiling: 4,
  roof: 5,
  stair: 5,
  pool: 4,
  wall: 6,
  beam: 7,
  column: 8,
  floor: 9,
  foundation: 10,
};

function computeWorldAABB(element, allElements) {
  const { position, rotation } = getElementWorldTransform(element, allElements);
  const [w, h, d] = element.dimensions;
  const rotY = rotation[1] || 0;

  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));

  const halfX = (w * cos + d * sin) / 2;
  const halfY = h / 2;
  const halfZ = (w * sin + d * cos) / 2;

  return {
    minX: position[0] - halfX,
    maxX: position[0] + halfX,
    minY: position[1] - halfY,
    maxY: position[1] + halfY,
    minZ: position[2] - halfZ,
    maxZ: position[2] + halfZ,
    cx: position[0],
    cy: position[1],
    cz: position[2],
  };
}

function buildClashAdvisoryAndFix(a, b, ox, oy, oz) {
  const clearance = 0.08; // 8 cm jarak aman bebas tabrakan

  // Pilih elemen mana yang lebih tepat dipindahkan (jangan pindahkan hosted door/window secara langsung)
  const prioA = a.el.hostId ? 99 : MOVE_PRIORITY[a.el.type] ?? 5;
  const prioB = b.el.hostId ? 99 : MOVE_PRIORITY[b.el.type] ?? 5;
  const movable = prioA <= prioB ? a : b;
  const anchor = movable === a ? b : a;

  const mEl = movable.el;
  const aEl = anchor.el;
  const mBox = movable.box;
  const aBox = anchor.box;

  // Hitung kandidat geseran minimum untuk bebas total di X, Y, Z
  const signX = mBox.cx >= aBox.cx ? 1 : -1;
  const signZ = mBox.cz >= aBox.cz ? 1 : -1;
  const shiftX = signX * (ox + clearance);
  const shiftZ = signZ * (oz + clearance);

  // Untuk elemen MEP menabrak balok/lantai atas/atap, opsi terbaik adalah menurunkan elevasi Y ke bawah balok/atap
  const isMepUnderOverhead =
    (mEl.type === 'pipe' || mEl.type === 'duct') &&
    (aEl.type === 'beam' || aEl.type === 'roof' || aEl.type === 'floor' || aEl.type === 'ceiling');

  // Untuk elemen MEP menabrak kolom atau dinding, geser horizontal menjauh pada sumbu penetrasi terkecil
  const isMepVsVertical =
    (mEl.type === 'pipe' || mEl.type === 'duct') &&
    (aEl.type === 'column' || aEl.type === 'wall' || aEl.type === 'door' || aEl.type === 'window');

  let dx = 0;
  let dy = 0;
  let dz = 0;
  let actionLabel = '';
  let suggestion = '';
  let cause = '';

  if (isMepUnderOverhead) {
    // Turunkan MEP ke bawah sisi bawah balok/atap/lantai
    const targetMaxY = aBox.minY - clearance;
    const neededDy = targetMaxY - mBox.maxY;
    // Pastikan tidak tenggelam terlalu rendah (< 0.4m); jika terlalu rendah, geser horizontal
    if (mEl.position[1] + neededDy >= 0.45) {
      dy = Number(neededDy.toFixed(3));
      const dropCm = Math.round(Math.abs(dy) * 100);
      cause = `${mEl.name} menembus ${aEl.name} secara vertikal (tumpang tindih ${(oy * 100).toFixed(0)} cm).`;
      suggestion = `Turunkan elevasi ${mEl.name} sebesar ${Math.abs(dy).toFixed(2)} m (${dropCm} cm) di bawah ${aEl.name}, atau tambahkan fitting offset pipa/duct.`;
      actionLabel = `Turunkan ${mEl.name} ${Math.abs(dy).toFixed(2)}m`;
    } else if (ox <= oz) {
      dx = Number(shiftX.toFixed(3));
      cause = `${mEl.name} bertabrakan dengan ${aEl.name} (overlap ${(ox * 100).toFixed(0)} × ${(oz * 100).toFixed(0)} cm).`;
      suggestion = `Geser ${mEl.name} sebesar ${Math.abs(dx).toFixed(2)} m ke arah ${dx > 0 ? 'Timur (+X)' : 'Barat (-X)'} agar bebas dari ${aEl.name}.`;
      actionLabel = `Geser ${mEl.name} ${dx > 0 ? '+X' : '-X'}`;
    } else {
      dz = Number(shiftZ.toFixed(3));
      cause = `${mEl.name} bertabrakan dengan ${aEl.name} (overlap ${(ox * 100).toFixed(0)} × ${(oz * 100).toFixed(0)} cm).`;
      suggestion = `Geser ${mEl.name} sebesar ${Math.abs(dz).toFixed(2)} m ke arah ${dz > 0 ? 'Selatan (+Z)' : 'Utara (-Z)'} agar bebas dari ${aEl.name}.`;
      actionLabel = `Geser ${mEl.name} ${dz > 0 ? '+Z' : '-Z'}`;
    }
  } else if (isMepVsVertical) {
    // Cek sumbu penetrasi horizontal terkecil (Z atau X)
    if (oz <= ox) {
      dz = Number(shiftZ.toFixed(3));
      cause = `${mEl.name} menabrak ${aEl.name} pada jalur horizontal (tembus ${(oz * 100).toFixed(0)} cm).`;
      suggestion = `Reroute / geser ${mEl.name} sebesar ${Math.abs(dz).toFixed(2)} m ke arah ${dz > 0 ? 'Selatan (+Z)' : 'Utara (-Z)'} melewati sisi luar ${aEl.name} (atau buat lubang sleeve khusus).`;
      actionLabel = `Geser ${mEl.name} ${Math.abs(dz).toFixed(2)}m`;
    } else {
      dx = Number(shiftX.toFixed(3));
      cause = `${mEl.name} menabrak ${aEl.name} pada jalur horizontal (tembus ${(ox * 100).toFixed(0)} cm).`;
      suggestion = `Reroute / geser ${mEl.name} sebesar ${Math.abs(dx).toFixed(2)} m ke arah ${dx > 0 ? 'Timur (+X)' : 'Barat (-X)'} agar tidak menembus struktur ${aEl.name}.`;
      actionLabel = `Geser ${mEl.name} ${Math.abs(dx).toFixed(2)}m`;
    }
  } else if (mEl.type === 'roof' && aEl.type === 'wall') {
    const neededDy = aBox.maxY + clearance - mBox.minY;
    dy = Number(neededDy.toFixed(3));
    cause = `Dasar ${mEl.name} tenggelam ${(oy * 100).toFixed(0)} cm ke dalam ${aEl.name}.`;
    suggestion = `Naikkan elevasi ${mEl.name} sebesar ${Math.abs(dy).toFixed(2)} m agar duduk tepat di atas ujung tembok ${aEl.name}.`;
    actionLabel = `Naikkan ${mEl.name} di Atas Tembok`;
  } else {
    // Clash umum antar objek (furnitur, family, kolom vs dinding, dll.)
    if (ox <= oz) {
      dx = Number(shiftX.toFixed(3));
      cause = `${mEl.name} tumpang tindih dengan ${aEl.name} selebar ${(ox * 100).toFixed(0)} cm.`;
      suggestion = `Geser ${mEl.name} sejauh ${Math.abs(dx).toFixed(2)} m ke arah ${dx > 0 ? 'Kanan (+X)' : 'Kiri (-X)'} atau perkecil dimensinya di Properties.`;
      actionLabel = `Geser ${mEl.name} ${Math.abs(dx).toFixed(2)}m`;
    } else {
      dz = Number(shiftZ.toFixed(3));
      cause = `${mEl.name} tumpang tindih dengan ${aEl.name} sedalam ${(oz * 100).toFixed(0)} cm.`;
      suggestion = `Geser ${mEl.name} sejauh ${Math.abs(dz).toFixed(2)} m ke arah ${dz > 0 ? 'Depan (+Z)' : 'Belakang (-Z)'} atau perkecil dimensinya di Properties.`;
      actionLabel = `Geser ${mEl.name} ${Math.abs(dz).toFixed(2)}m`;
    }
  }

  const nextPosition = [
    Number((mEl.position[0] + dx).toFixed(3)),
    Number((mEl.position[1] + dy).toFixed(3)),
    Number((mEl.position[2] + dz).toFixed(3)),
  ];

  return {
    cause,
    suggestion,
    recommendedFix: mEl.hostId
      ? null
      : {
          targetId: mEl.id,
          targetName: mEl.name,
          actionLabel,
          delta: [dx, dy, dz],
          nextPosition,
        },
  };
}

export function runClashDetection(elements, tolerance = 0.025, options = {}) {
  const ignoredSet = new Set(options?.ignoredClashKeys || []);
  const physicalElements = elements.filter((el) => el.type !== 'room');
  const boxes = physicalElements.map((el) => ({
    el,
    discipline: DISCIPLINE_MAP[el.type] || 'General',
    box: computeWorldAABB(el, elements),
  }));

  const clashes = [];

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];

      if (a.el.hostId === b.el.id || b.el.hostId === a.el.id) continue;
      // v20.0: Elemen yang sudah disambungkan menjadi 1 bagian (joinedGroupId sama) bebas peringatan tumpang tindih!
      if (a.el.joinedGroupId && a.el.joinedGroupId === b.el.joinedGroupId) continue;
      // v20.0: Peringatan clash yang sudah dihapus/diabaikan tidak muncul lagi
      const pairKey = getClashPairKey(a.el.id, b.el.id);
      if (ignoredSet.has(pairKey)) continue;

      if (a.el.type === 'wall' && b.el.type === 'wall') continue;
      // v20.0: Abaikan pertemuan wajar Plafon penutup sebelum atap dengan dinding, balok, kolom, atap, lantai & tangga
      if (
        (a.el.type === 'ceiling' && ['wall', 'beam', 'column', 'roof', 'stair', 'floor', 'ceiling'].includes(b.el.type)) ||
        (b.el.type === 'ceiling' && ['wall', 'beam', 'column', 'roof', 'stair', 'floor', 'ceiling'].includes(a.el.type))
      ) {
        continue;
      }
      // Abaikan sambungan sah antar elemen struktur & atap yang menyatu (Cross-Gable)
      if (a.el.type === 'roof' && b.el.type === 'roof') continue;
      // Abaikan pertemuan wajar tangga dengan pelat lantai / plafon / dinding bordes
      if (
        (a.el.type === 'stair' && (b.el.type === 'floor' || b.el.type === 'ceiling' || b.el.type === 'wall')) ||
        (b.el.type === 'stair' && (a.el.type === 'floor' || a.el.type === 'ceiling' || a.el.type === 'wall'))
      ) {
        continue;
      }
      if (
        (a.el.type === 'column' && (b.el.type === 'beam' || b.el.type === 'foundation' || b.el.type === 'wall')) ||
        (b.el.type === 'column' && (a.el.type === 'beam' || a.el.type === 'foundation' || a.el.type === 'wall'))
      ) {
        continue;
      }
      if (
        (a.el.type === 'beam' && b.el.type === 'wall') ||
        (b.el.type === 'beam' && a.el.type === 'wall')
      ) {
        continue;
      }
      // Abaikan pemasangan wajar lampu/saklar/MCB menempel di dinding, plafon, atau bawah kanopi
      if (
        (a.el.type === 'electricity' && ['wall', 'ceiling', 'family'].includes(b.el.type)) ||
        (b.el.type === 'electricity' && ['wall', 'ceiling', 'family'].includes(a.el.type))
      ) {
        continue;
      }

      const ox = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
      const oy = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
      const oz = Math.min(a.box.maxZ, b.box.maxZ) - Math.max(a.box.minZ, b.box.minZ);

      if (ox > tolerance && oy > tolerance && oz > tolerance) {
        const cx = (Math.max(a.box.minX, b.box.minX) + Math.min(a.box.maxX, b.box.maxX)) / 2;
        const cy = (Math.max(a.box.minY, b.box.minY) + Math.min(a.box.maxY, b.box.maxY)) / 2;
        const cz = (Math.max(a.box.minZ, b.box.minZ) + Math.min(a.box.maxZ, b.box.maxZ)) / 2;
        const overlapVolume = ox * oy * oz;

        const isMepVsStruct =
          (a.discipline === 'MEP' && b.discipline === 'Structure') ||
          (b.discipline === 'MEP' && a.discipline === 'Structure');
        const isMepVsArch =
          (a.discipline === 'MEP' && b.discipline === 'Architecture') ||
          (b.discipline === 'MEP' && a.discipline === 'Architecture');

        const severity = isMepVsStruct ? 'CRITICAL' : isMepVsArch ? 'MAJOR' : 'WARNING';
        const advisory = buildClashAdvisoryAndFix(a, b, ox, oy, oz);

        clashes.push({
          id: `clash-${a.el.id}-${b.el.id}`,
          pairKey,
          elementAId: a.el.id,
          elementBId: b.el.id,
          elementAName: a.el.name,
          elementBName: b.el.name,
          disciplines: `${a.discipline} vs ${b.discipline}`,
          severity,
          overlapVolume,
          overlapDims: [Number(ox.toFixed(2)), Number(oy.toFixed(2)), Number(oz.toFixed(2))],
          point: [cx, cy, cz],
          cause: advisory.cause,
          suggestion: advisory.suggestion,
          recommendedFix: advisory.recommendedFix,
        });
      }
    }
  }

  // Urutkan CRITICAL paling atas, lalu MAJOR, lalu WARNING
  const rank = { CRITICAL: 0, MAJOR: 1, WARNING: 2 };
  clashes.sort((x, y) => (rank[x.severity] ?? 3) - (rank[y.severity] ?? 3));

  return clashes;
}

/**
 * Mencari posisi relokasi terdekat yang TERVERIFIKASI 0 CLASH untuk elemen target
 * (tidak lagi bertabrakan dengan elemen jangkar maupun memicu tabrakan baru).
 */
export function findClashFreePatchForElement(clash, allElements, levels = [], options = {}) {
  const fix = clash?.recommendedFix;
  const targetId = fix?.targetId || clash?.elementBId;
  const targetEl = allElements.find((e) => e.id === targetId);
  if (!targetEl || targetEl.hostId) return null;

  const basePos = [...targetEl.position];
  const baseDims = [...targetEl.dimensions];
  const countClashesForTarget = (els) =>
    runClashDetection(els, 0.025, options).filter((c) => c.elementAId === targetId || c.elementBId === targetId).length;
  const countTotalClashes = (els) => runClashDetection(els, 0.025, options).length;

  const initialTotal = countTotalClashes(allElements);
  const initialTarget = countClashesForTarget(allElements);
  if (initialTarget === 0) return null;

  // Bangun daftar kandidat posisi terurut dari perpindahan paling kecil & logis
  const candidates = [];
  if (fix?.nextPosition) {
    candidates.push({ position: [...fix.nextPosition], dimensions: baseDims, note: fix.actionLabel });
  }

  const isMep = targetEl.type === 'pipe' || targetEl.type === 'duct';
  const yOffsets = isMep
    ? [-0.35, -0.55, -0.8, -1.1, -1.4, 0.35, 0.6]
    : targetEl.type === 'roof'
    ? [0.25, 0.5, 0.9]
    : [0];
  const hSteps = [0.35, 0.65, 1.0, 1.45, 2.0, 2.75, 3.6, 4.6];

  // Kandidat 1: Geser vertikal saja (untuk MEP turun di bawah balok/jendela atau atap naik di atas tembok)
  for (const dy of yOffsets) {
    if (dy === 0) continue;
    const ny = Number((basePos[1] + dy).toFixed(3));
    if (ny < 0.35) continue;
    candidates.push({
      position: [basePos[0], ny, basePos[2]],
      dimensions: baseDims,
      note: `${dy < 0 ? 'Turunkan' : 'Naikkan'} ${targetEl.name} ${Math.abs(dy).toFixed(2)}m`,
    });
  }

  // Kandidat 2: Geser horizontal 4 arah utama + 4 diagonal di berbagai radius
  const dirs = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (const step of hSteps) {
    for (const [sx, sz] of dirs) {
      candidates.push({
        position: [
          Number((basePos[0] + sx * step).toFixed(3)),
          basePos[1],
          Number((basePos[2] + sz * step).toFixed(3)),
        ],
        dimensions: baseDims,
        note: `Geser ${targetEl.name} (${sx * step >= 0 ? '+' : ''}${(sx * step).toFixed(2)}m, ${sz * step >= 0 ? '+' : ''}${(sz * step).toFixed(2)}m)`,
      });
    }
  }

  // Kandidat 3: Kombinasi geser horizontal + turun Y untuk MEP
  if (isMep) {
    for (const dy of [-0.5, -0.9]) {
      const ny = Number((basePos[1] + dy).toFixed(3));
      if (ny < 0.4) continue;
      for (const step of [0.6, 1.2, 2.0, 3.0]) {
        for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          candidates.push({
            position: [
              Number((basePos[0] + sx * step).toFixed(3)),
              ny,
              Number((basePos[2] + sz * step).toFixed(3)),
            ],
            dimensions: baseDims,
            note: `Reroute ${targetEl.name} bebas struktur`,
          });
        }
      }
    }
  }

  // Kandidat 4: Jika objek linear (pipa/duct) sangat panjang dan menembus dinding di kedua sisi, coba pendekkan + geser
  if (isMep && baseDims[0] > 1.8) {
    const shorterW = Number(Math.max(1.2, baseDims[0] * 0.6).toFixed(2));
    for (const [sx, sz] of [[0, 0], [0, -0.8], [0, 0.8], [-0.8, 0], [0.8, 0], [0, -1.6], [0, 1.6]]) {
      candidates.push({
        position: [
          Number((basePos[0] + sx).toFixed(3)),
          basePos[1],
          Number((basePos[2] + sz).toFixed(3)),
        ],
        dimensions: [shorterW, baseDims[1], baseDims[2]],
        note: `Sesuaikan panjang & jalur ${targetEl.name}`,
      });
    }
  }

  let bestPartial = null;
  let bestPartialScore = initialTarget * 100 + initialTotal;

  for (const cand of candidates) {
    const testEls = allElements.map((el) =>
      el.id === targetId
        ? { ...el, position: cand.position, dimensions: cand.dimensions }
        : el
    );
    const targetRemaining = countClashesForTarget(testEls);
    const totalRemaining = countTotalClashes(testEls);

    // Sempurna: target 0 clash DAN total clash berkurang tanpa memicu clash baru!
    if (targetRemaining === 0 && totalRemaining < initialTotal) {
      return {
        targetId,
        targetName: targetEl.name,
        patch: { position: cand.position, dimensions: cand.dimensions },
        actionLabel: cand.note || fix?.actionLabel || `Relokasi ${targetEl.name}`,
        resolvedCompletely: true,
      };
    }

    const score = targetRemaining * 100 + totalRemaining;
    if (score < bestPartialScore) {
      bestPartialScore = score;
      bestPartial = {
        targetId,
        targetName: targetEl.name,
        patch: { position: cand.position, dimensions: cand.dimensions },
        actionLabel: cand.note || fix?.actionLabel || `Relokasi ${targetEl.name}`,
        resolvedCompletely: targetRemaining === 0,
      };
    }
  }

  return bestPartial;
}

/**
 * Menyelesaikan SELURUH clash secara berurutan hingga 0 clash (multi-pass verified solver).
 */
export function resolveAllClashesVerified(elements, levels = [], options = {}) {
  let working = JSON.parse(JSON.stringify(elements));
  let fixedCount = 0;

  for (let pass = 0; pass < 8; pass++) {
    const current = runClashDetection(working, 0.025, options);
    if (current.length === 0) break;

    let progressInPass = false;
    for (const c of current) {
      const solved = findClashFreePatchForElement(c, working, levels, options);
      if (!solved) continue;
      working = working.map((el) =>
        el.id === solved.targetId ? { ...el, ...solved.patch } : el
      );
      fixedCount++;
      progressInPass = true;
      break; // re-run detection immediately on fresh geometry
    }
    if (!progressInPass) break;
  }

  return {
    elements: working,
    fixedCount,
    remainingClashes: runClashDetection(working, 0.025, options),
  };
}
