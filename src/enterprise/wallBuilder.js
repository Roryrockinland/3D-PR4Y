/**
 * PR4Y Enterprise — Smart Wall Trim, Micro-Bevel & Dual-Finish Geometry Builder
 * Non-destructive visual layer: strictly follows 1:1 coordinates, [w, h, d] & miterEnds from useBimStore.
 * Does NOT mutate saved wall data, hostIds, or RAB calculations.
 */

export function buildEnterpriseWallVisuals(elements = [], options = {}) {
  const { dualFinish = false, preset = 'atelier_day' } = options;
  const isClay = preset === 'studio_clay';
  const isTwilight = preset === 'twilight';

  const plinthCol = isClay ? '#c9c4ba' : isTwilight ? '#2c3442' : '#464e5a';
  const topTrimCol = isClay ? '#dedad2' : isTwilight ? '#293240' : '#3a414d';
  const bevelCol = isClay ? '#e5e1d8' : isTwilight ? '#394354' : '#cbd2dc';
  const extSkinCol = isClay ? '#e6e1d7' : '#d8d2c7'; // Warm exterior architectural tone
  const intSkinCol = isClay ? '#f2efe9' : '#f4f1ea'; // Crisp bright interior paint tone

  const walls = [];
  for (const el of elements) {
    if (!el || el.type !== 'wall' || !el.position || !el.dimensions) continue;
    const isGlass = el.wallStyle === 'glass' || el.material === 'glass' || el.isCurtainWall;
    if (isGlass) continue;
    const [len = 4, h = 3.5, t = 0.2] = el.dimensions;
    const rotY = el.rotation?.[1] || 0;
    const baseY = el.position[1] - h * 0.5;

    walls.push({
      id: el.id,
      pos: [el.position[0], baseY, el.position[2]],
      rotY,
      len,
      h,
      t,
      showDualFinish: Boolean(dualFinish),
    });
  }

  return {
    walls,
    palette: {
      plinthCol,
      topTrimCol,
      bevelCol,
      extSkinCol,
      intSkinCol,
    },
  };
}
