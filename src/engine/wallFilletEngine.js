/**
 * 1-Click Rounded Wall Corner ("Fillet R") engine.
 * Trims two intersecting straight 90° walls by radius R and inserts a smooth curved drywall/brick arc segment.
 */

export const FILLET_RADIUS_PRESETS_CM = [15, 30, 45, 60];

export function applyWallCornerFillet(wallA, wallB, radiusM = 0.3, constructionType = 'gypsum_hollow') {
  if (!wallA || !wallB || wallA.type !== 'wall' || wallB.type !== 'wall') {
    return { ok: false, message: 'Pilih 2 dinding lurus terlebih dahulu.' };
  }
  const r = Math.max(0.12, Math.min(1.5, Number(radiusM) || 0.3));
  const [ax, ay, az] = wallA.position || [0, 1.6, 0];
  const [al, ah, at] = wallA.dimensions || [4, 3.2, 0.15];
  const aRot = Number(wallA.rotation?.[1]) || 0;

  const [bx, , bz] = wallB.position || [0, 1.6, 0];
  const [bl] = wallB.dimensions || [4, 3.2, 0.15];
  const bRot = Number(wallB.rotation?.[1]) || 0;

  const aDir = [Math.cos(aRot), -Math.sin(aRot)];
  const bDir = [Math.cos(bRot), -Math.sin(bRot)];
  const dot = Math.abs(aDir[0] * bDir[0] + aDir[1] * bDir[1]);
  if (dot > 0.35) {
    return { ok: false, message: 'Kedua dinding harus bertemu membentuk sudut (~90°).' };
  }

  // Compute exact XZ intersection of wall centerlines
  const det = aDir[0] * (-bDir[1]) - aDir[1] * (-bDir[0]);
  if (Math.abs(det) < 0.001) {
    return { ok: false, message: 'Tidak menemukan titik temu sudut kedua dinding.' };
  }
  const dx = bx - ax;
  const dz = bz - az;
  const tA = (dx * (-bDir[1]) - dz * (-bDir[0])) / det;
  const cx = ax + aDir[0] * tA;
  const cz = az + aDir[1] * tA;

  // Determine which direction each wall extends away from corner
  const aSign = (ax - cx) * aDir[0] + (az - cz) * aDir[1] >= 0 ? 1 : -1;
  const bSign = (bx - cx) * bDir[0] + (bz - cz) * bDir[1] >= 0 ? 1 : -1;

  const newALen = al - r;
  const newBLen = bl - r;
  if (newALen < 0.3 || newBLen < 0.3) {
    return { ok: false, message: `Radius ${Math.round(r * 100)} cm terlalu besar untuk panjang dinding.` };
  }

  const pATrim = [cx + aDir[0] * aSign * r, cz + aDir[1] * aSign * r];
  const pBTrim = [cx + bDir[0] * bSign * r, cz + bDir[1] * bSign * r];

  const newAPos = [pATrim[0] + aDir[0] * aSign * (newALen / 2), ay, pATrim[1] + aDir[1] * aSign * (newALen / 2)];
  const newBPos = [pBTrim[0] + bDir[0] * bSign * (newBLen / 2), ay, pBTrim[1] + bDir[1] * bSign * (newBLen / 2)];

  const arcLen = Math.max(0.25, Math.hypot(pBTrim[0] - pATrim[0], pBTrim[1] - pATrim[1]));
  const midX = (pATrim[0] + pBTrim[0]) * 0.5;
  const midZ = (pATrim[1] + pBTrim[1]) * 0.5;
  const arcYaw = Math.atan2(-(pBTrim[1] - pATrim[1]), pBTrim[0] - pATrim[0]);
  const curveBulge = Math.round(r * 0.4142 * 1000) / 1000; // exact quarter-circle sagitta!

  return {
    ok: true,
    corner: [cx, cz],
    radiusM: r,
    patches: {
      [wallA.id]: { position: newAPos, dimensions: [newALen, ah, at] },
      [wallB.id]: { position: newBPos, dimensions: [newBLen, ah, at] },
    },
    curvedSegment: {
      id: `fillet-${Date.now().toString(36)}`,
      type: 'wall',
      name: `Sudut Lengkung R${Math.round(r * 100)} (${constructionType === 'gypsum_hollow' ? 'Gypsum' : 'Bata'})`,
      levelId: wallA.levelId || 'L1',
      position: [midX, ay, midZ],
      dimensions: [arcLen, ah, at],
      rotation: [0, arcYaw, 0],
      material: constructionType === 'gypsum_hollow' ? 'ceiling_gypsum' : wallA.material || 'aci_plaster',
      wallStyle: 'curved',
      curveBulge,
      filletRadiusM: r,
      constructionType,
    },
  };
}
