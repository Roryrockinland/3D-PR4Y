import * as THREE from 'three';

export const POOL_STYLES_META = [
  {
    id: 'mozaik_biru',
    name: '1. Mozaik Biru Resort (Klasik)',
    shortName: 'Mozaik Biru',
    tileBase: '#0284c7',
    tileAccent: '#38bdf8',
    waterTint: '#0ea5e9',
    copingColor: '#e2dcd3',
    pricePerM2: 4650000,
    description: 'Keramik mozaik biru resort klasik dengan air biru jernih & bibir dek batu paras krem.',
  },
  {
    id: 'hijau_bali',
    name: '2. Batu Hijau Sukabumi (Bali Villa)',
    shortName: 'Hijau Bali',
    tileBase: '#0f766e',
    tileAccent: '#14b8a6',
    waterTint: '#0d9488',
    copingColor: '#c2a684',
    pricePerM2: 5850000,
    description: 'Batu hijau Sukabumi natural ala villa tropis Bali dengan pantulan air zamrud & dek kayu ulin.',
  },
  {
    id: 'putih_resort',
    name: '3. Keramik Putih Turkuois (Santorini)',
    shortName: 'Putih Turkuois',
    tileBase: '#bae6fd',
    tileAccent: '#e0f2fe',
    waterTint: '#22d3ee',
    copingColor: '#f1f5f9',
    pricePerM2: 5100000,
    description: 'Keramik putih cerah menghasilkan warna air turkuois bercahaya ala resort Mediterania.',
  },
  {
    id: 'batu_hitam',
    name: '4. Batu Andesit Hitam (Infinity Modern)',
    shortName: 'Andesit Gelap',
    tileBase: '#1e293b',
    tileAccent: '#334155',
    waterTint: '#0369a1',
    copingColor: '#64748b',
    pricePerM2: 6200000,
    description: 'Batu andesit gelap elegan dengan efek cermin langit modern & dek beton poles minimalis.',
  },
];

export const POOL_LED_COLORS = [
  { id: 'aqua', name: 'Aqua Cyan', hex: '#22d3ee' },
  { id: 'warm', name: 'Warm White', hex: '#fde68a' },
  { id: 'blue', name: 'Royal Blue', hex: '#3b82f6' },
  { id: 'emerald', name: 'Emerald Lagoon', hex: '#34d399' },
];

export function getPoolStyleMeta(styleId = 'mozaik_biru') {
  return POOL_STYLES_META.find((s) => s.id === styleId) || POOL_STYLES_META[0];
}

export function computePoolMetrics(pool) {
  const [l, depth, w] = pool?.dimensions || [6.0, 1.5, 3.5];
  const length = Math.max(1.5, Number(l) || 6.0);
  const width = Math.max(1.2, Number(w) || 3.5);
  const poolDepth = Math.max(0.6, Math.min(3.0, Number(depth) || 1.5));
  const copingWidth = Math.max(0.2, Math.min(1.5, Number(pool?.copingWidth) || 0.45));
  const areaM2 = Number((length * width).toFixed(2));
  const waterDepth = Math.max(0.45, poolDepth - 0.14);
  const waterVolumeM3 = Number((areaM2 * waterDepth).toFixed(2));
  const waterLiters = Math.round(waterVolumeM3 * 1000);
  const perimeterM = Number(((length + width) * 2).toFixed(2));
  const styleMeta = getPoolStyleMeta(pool?.poolStyle);
  const deckAreaM2 = Number(((length + copingWidth * 2) * (width + copingWidth * 2) - areaM2).toFixed(2));
  const ledExtra = pool?.hasLed !== false ? 3200000 : 0;
  const ladderExtra = pool?.hasLadder !== false ? 2650000 : 0;
  const stepsExtra = pool?.hasSteps !== false ? 2100000 : 0;
  const estimatedCost = Math.round(
    areaM2 * styleMeta.pricePerM2 * (0.85 + poolDepth * 0.12) +
      deckAreaM2 * 650000 +
      ledExtra +
      ladderExtra +
      stepsExtra
  );

  return {
    length,
    width,
    depth: poolDepth,
    copingWidth,
    areaM2,
    waterVolumeM3,
    waterLiters,
    perimeterM,
    deckAreaM2,
    styleMeta,
    estimatedCost,
  };
}

const poolTexCache = new Map();

export function getPoolMosaicTexture(styleId = 'mozaik_biru') {
  if (poolTexCache.has(`tile:${styleId}`)) return poolTexCache.get(`tile:${styleId}`);
  const meta = getPoolStyleMeta(styleId);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = meta.tileBase;
  ctx.fillRect(0, 0, 256, 256);

  const cells = 8;
  const step = 256 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const seed = (x * 19 + y * 37) % 11;
      ctx.fillStyle = seed < 3 ? meta.tileAccent : meta.tileBase;
      ctx.globalAlpha = 0.72 + (seed % 4) * 0.07;
      ctx.fillRect(x * step + 1.5, y * step + 1.5, step - 3, step - 3);
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  poolTexCache.set(`tile:${styleId}`, tex);
  return tex;
}

export function getPoolWaterRippleTexture() {
  if (poolTexCache.has('water-ripple')) return poolTexCache.get('water-ripple');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle bright caustics & water ripple web
  for (let i = 0; i < 44; i++) {
    const cx = ((i * 61) % 256);
    const cy = ((i * 97) % 256);
    const r = 16 + (i % 5) * 9;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    grad.addColorStop(0, 'rgba(224,242,254,0.42)');
    grad.addColorStop(0.55, 'rgba(56,189,248,0.16)');
    grad.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.6;
  for (let y = 12; y < 256; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(64, y + 7, 192, y - 7, 256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  poolTexCache.set('water-ripple', tex);
  return tex;
}
