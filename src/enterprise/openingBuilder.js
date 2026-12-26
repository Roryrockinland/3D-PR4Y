/**
 * PR4Y Enterprise — Deep Opening Reveal, Profiled Frame & Window Sill Builder
 * Strictly aligned to hosted wall transform (hostId, offsetAlongWall, sillHeight) — zero footprint drift.
 */

export function buildEnterpriseOpeningVisuals(elements = [], options = {}) {
  const { preset = 'atelier_day' } = options;
  const isClay = preset === 'studio_clay';
  const isTwilight = preset === 'twilight';

  const frameCol = isClay ? '#c9c4ba' : isTwilight ? '#1f2733' : '#262f3b';
  const revealCol = isClay ? '#dad5cb' : isTwilight ? '#2e3848' : '#3a4452';
  const sillCol = isClay ? '#d4cfc5' : isTwilight ? '#343e4f' : '#3c4654';
  const thresholdCol = isClay ? '#b9b4aa' : '#667180';

  const wallMap = new Map();
  for (const el of elements) {
    if (el?.type === 'wall' && el.position && el.dimensions) {
      wallMap.set(el.id, el);
    }
  }

  const openings = [];
  for (const el of elements) {
    if ((el?.type !== 'window' && el?.type !== 'door') || !el.hostId) continue;
    const host = wallMap.get(el.hostId);
    if (!host) continue;

    const [ow = 1.2, oh = 1.2, od = 0.2] = el.dimensions || [];
    const [, wh = 3.2, wd = 0.2] = host.dimensions || [];
    const sillH = el.sillHeight ?? (el.type === 'window' ? 0.95 : 0);
    const rotY = host.rotation?.[1] || 0;
    const offset = el.offsetAlongWall ?? 0;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    const cx = host.position[0] + cosR * offset;
    const cz = host.position[2] - sinR * offset;
    const cy = host.position[1] - wh * 0.5 + sillH + oh * 0.5;
    const frameDepth = Math.max(od, wd) + 0.045;
    const casingThick = el.type === 'window' ? 0.045 : 0.055;
    const revealDepth = Math.max(od, wd) + 0.016;

    openings.push({
      id: el.id,
      type: el.type,
      pos: [cx, cy, cz],
      rotY,
      ow,
      oh,
      wd: Math.max(od, wd),
      frameDepth,
      casingThick,
      revealDepth,
      sillPosY: -oh * 0.5 - 0.026,
      sillDims: [ow + 0.16, 0.048, frameDepth + 0.075],
      thresholdPosY: -oh * 0.5 + 0.012,
      thresholdDims: [ow + 0.04, 0.024, frameDepth + 0.04],
    });
  }

  return {
    openings,
    palette: { frameCol, revealCol, sillCol, thresholdCol },
  };
}
