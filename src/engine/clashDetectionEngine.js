/**
 * Mesin Deteksi Tabrakan 3D MEP vs Struktur & Bukaan (Toleransi 2 cm = 0.02 m)
 * Memeriksa:
 *  - MEP: pipe, duct, pvcPipe
 *  - Struktur: column, beam, foundation
 *  - Bukaan: door, window, glassWall (atau wall dengan wallStyle === 'curtain_glass' / 'window_wall')
 */

function getElementAABB(el) {
  const [w, h, d] = el.dimensions || [0.5, 0.5, 0.5];
  const [px, py, pz] = el.position || [0, 0, 0];
  const rotY = Math.abs(el.rotation?.[1] || 0);
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfX = (w * cos + d * sin) / 2;
  const halfZ = (w * sin + d * cos) / 2;
  const halfY = h / 2;
  return {
    minX: px - halfX,
    maxX: px + halfX,
    minY: py - halfY,
    maxY: py + halfY,
    minZ: pz - halfZ,
    maxZ: pz + halfZ,
  };
}

function isMepElement(el) {
  return el.type === 'pipe' || el.type === 'duct' || el.type === 'pvcPipe';
}

function isStructureElement(el) {
  return el.type === 'column' || el.type === 'beam' || el.type === 'foundation';
}

function isOpeningOrGlassElement(el) {
  if (el.type === 'door' || el.type === 'window' || el.type === 'glassWall') return true;
  if (el.type === 'wall' && (el.wallStyle === 'curtain_glass' || el.wallStyle === 'window_wall')) return true;
  return false;
}

export function detectMepClashes3D(elements = [], toleranceM = 0.02) {
  const mepList = elements.filter(isMepElement);
  const targetList = elements.filter((el) => isStructureElement(el) || isOpeningOrGlassElement(el));
  const clashes = [];

  for (const mep of mepList) {
    const a = getElementAABB(mep);
    for (const tgt of targetList) {
      if (mep.id === tgt.id) continue;
      const b = getElementAABB(tgt);

      // Overlap dengan toleransi 2 cm (0.02 m)
      const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + toleranceM;
      const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + toleranceM;
      const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) + toleranceM;

      if (ox > 0 && oy > 0 && oz > 0) {
        const cx = (Math.max(a.minX, b.minX) + Math.min(a.maxX, b.maxX)) / 2;
        const cy = (Math.max(a.minY, b.minY) + Math.min(a.maxY, b.maxY)) / 2;
        const cz = (Math.max(a.minZ, b.minZ) + Math.min(a.maxZ, b.maxZ)) / 2;
        const isStruct = isStructureElement(tgt);

        clashes.push({
          id: 'mep-clash-' + mep.id + '-' + tgt.id,
          category: isStruct ? 'MEP vs Struktur' : 'MEP vs Bukaan/Kaca',
          severity: isStruct ? 'CRITICAL' : 'HIGH',
          elementAId: mep.id,
          elementAName: mep.name || mep.type,
          elementBId: tgt.id,
          elementBName: tgt.name || tgt.type,
          point: [Number(cx.toFixed(3)), Number(cy.toFixed(3)), Number(cz.toFixed(3))],
          overlapVolume: Number((ox * oy * oz).toFixed(4)),
          description: (mep.name || mep.type) + ' bertabrakan dengan ' + (tgt.name || tgt.type) + ' (toleransi 2 cm).',
        });
      }
    }
  }

  return clashes;
}
