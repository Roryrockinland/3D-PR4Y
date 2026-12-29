/**
 * Modular AI Layout Validator, JSON Auto-Repair & Incremental Patch Engine.
 * Extracted to keep aiArchitectRouter.js clean and easily unit-testable.
 */

/**
 * Strips markdown fences/comments, removes trailing commas, and closes
 * any unclosed JSON brackets/braces if an LLM output stopped slightly early.
 */
export function repairJsonString(rawText) {
  let txt = String(rawText || '').trim();
  if (!txt) return '';

  const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) txt = fence[1].trim();

  const firstBrace = txt.indexOf('{');
  if (firstBrace >= 0) txt = txt.slice(firstBrace);

  // Strip trailing commas before } or ]
  txt = txt.replace(/,\s*([}\]])/g, '$1');

  // If already valid JSON, return immediately
  try {
    JSON.parse(txt);
    return txt;
  } catch {
    // Attempt balanced bracket closure for truncated LLM responses
    let inStr = false;
    let escaped = false;
    const stack = [];
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && inStr) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inStr = !inStr;
        continue;
      }
      if (inStr) continue;
      if (ch === '{') stack.push('}');
      else if (ch === '[') stack.push(']');
      else if (ch === '}' || ch === ']') {
        if (stack.length > 0 && stack[stack.length - 1] === ch) stack.pop();
      }
    }
    let repaired = txt.trim();
    if (inStr) repaired += '"';
    repaired = repaired.replace(/,\s*$/, '');
    repaired = repaired.replace(/:\s*$/, ': null');
    while (stack.length > 0) {
      repaired += stack.pop();
    }
    repaired = repaired.replace(/,\s*([}\]])/g, '$1');
    return repaired;
  }
}

/**
 * Applies an incremental diff/patch from AI ({ mode: 'patch', add, update, remove })
 * onto an existing project without regenerating untouched elements.
 */
export function applyAiPatchToProject(currentProject, patchObj) {
  if (!currentProject || !Array.isArray(currentProject.elements)) {
    throw new Error('Proyek saat ini kosong — tidak dapat menerapkan patch.');
  }
  const removeSet = new Set(Array.isArray(patchObj?.remove) ? patchObj.remove.map(String) : []);
  const updates = new Map();
  if (Array.isArray(patchObj?.update)) {
    for (const u of patchObj.update) {
      if (u && typeof u.id === 'string') updates.set(u.id, u);
    }
  }
  const added = Array.isArray(patchObj?.add) ? patchObj.add : [];

  const nextElements = [];
  let lockedProtected = 0;
  for (const el of currentProject.elements) {
    // Lock Anchor protection: elements marked `locked: true` are strictly read-only for AI!
    if (el.locked) {
      if (removeSet.has(el.id) || updates.has(el.id)) lockedProtected += 1;
      nextElements.push({ ...el });
      continue;
    }
    if (removeSet.has(el.id)) continue;
    if (el.hostId && removeSet.has(el.hostId)) continue;
    const upd = updates.get(el.id);
    nextElements.push(upd ? { ...el, ...upd, id: el.id } : { ...el });
  }
  const existingIds = new Set(nextElements.map((e) => e.id));
  for (const a of added) {
    if (a && typeof a.id === 'string' && !existingIds.has(a.id)) {
      nextElements.push({ ...a });
      existingIds.add(a.id);
    }
  }

  return {
    projectName: patchObj?.projectName || currentProject.projectName || 'Proyek AI 3D-PR4Y',
    levels: Array.isArray(patchObj?.levels) && patchObj.levels.length > 0 ? patchObj.levels : currentProject.levels,
    elements: nextElements,
    civilNotes: [
      ...(Array.isArray(patchObj?.civilNotes) ? patchObj.civilNotes : []),
      `Patch AI diterapkan: +${added.length} tambah, ${updates.size} ubah, -${removeSet.size} hapus.${
        lockedProtected > 0 ? ` (${lockedProtected} elemen terkunci dilindungi)` : ''
      }`,
    ],
  };
}

/**
 * Enforces practical Indonesian architectural layout rules on AI elements:
 * - Bathroom windows get high bovenlight sillHeight (>= 1.35 m) for privacy.
 * - Beds snap headboard gently toward the nearest interior wall face on their level.
 * - Doors receive sensible default swingDirection ('outward' exterior / 'inward' interior).
 * Returns notes describing applied adjustments.
 */
export function enforceArchitecturalLayoutRules(elements = [], levels = []) {
  const notes = [];
  const wallsByLevel = new Map();
  for (const el of elements) {
    if (el.type === 'wall') {
      if (!wallsByLevel.has(el.levelId)) wallsByLevel.set(el.levelId, []);
      wallsByLevel.get(el.levelId).push(el);
    }
  }

  const byId = new Map(elements.map((e) => [e.id, e]));
  let adjustedBathWins = 0;
  let snappedBeds = 0;

  for (const el of elements) {
    const nm = String(el.name || '').toLowerCase();

    // 1. Bathroom windows -> raised bovenlight sill for privacy
    if (el.type === 'window' && /kamar\s*mandi|\bkm\b|toilet|\bwc\b|bath|boven/.test(nm)) {
      const host = el.hostId ? byId.get(el.hostId) : null;
      const wallH = host ? host.dimensions[1] : 3.2;
      const targetSill = Math.min(1.4, Math.max(0.4, wallH - el.dimensions[1] - 0.12));
      if ((el.sillHeight ?? 0) < targetSill - 0.05) {
        el.sillHeight = Number(targetSill.toFixed(3));
        adjustedBathWins++;
      }
    }

    // 2. Sensible door swingDirection default if missing
    if (el.type === 'door' && !el.swingDirection) {
      const isInterior = /kamar|tidur|mandi|\bkm\b|toilet|\bwc\b|dalam|bath|bed/.test(nm);
      el.swingDirection = isInterior ? 'inward' : 'outward';
    }

    // 3. Snap beds gently near nearest horizontal/vertical wall on same level
    if (el.type === 'family' && /kasur|bed|tempat\s*tidur/.test(nm + ' ' + String(el.familyId || '').toLowerCase())) {
      const lvlWalls = wallsByLevel.get(el.levelId) || [];
      let bestWall = null;
      let bestDist = Infinity;
      for (const w of lvlWalls) {
        const d = Math.hypot(el.position[0] - w.position[0], el.position[2] - w.position[2]);
        if (d < bestDist) {
          bestDist = d;
          bestWall = w;
        }
      }
      if (bestWall && bestDist <= 3.5) {
        const isHoriz = Math.abs(Math.sin(bestWall.rotation?.[1] || 0)) < 0.05;
        const halfBedZ = (el.dimensions[2] || 2) / 2;
        const halfWallT = (bestWall.dimensions[2] || 0.2) / 2;
        if (isHoriz) {
          const dir = el.position[2] >= bestWall.position[2] ? 1 : -1;
          const targetZ = bestWall.position[2] + dir * (halfWallT + halfBedZ + 0.08);
          if (Math.abs(targetZ - el.position[2]) > 0.15 && Math.abs(targetZ - el.position[2]) < 1.2) {
            el.position[2] = Number(targetZ.toFixed(3));
            snappedBeds++;
          }
        }
      }
    }
  }

  if (adjustedBathWins > 0) {
    notes.push(`${adjustedBathWins} jendela kamar mandi otomatis dinaikkan (bovenlight privasi).`);
  }
  if (snappedBeds > 0) {
    notes.push(`${snappedBeds} tempat tidur otomatis dirapatkan ke dinding terdekat.`);
  }
  return notes;
}
