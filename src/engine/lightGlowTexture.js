import * as THREE from 'three';

const glowCache = new Map();

/**
 * Generates a silky-smooth cached radial gradient glow texture (zero harsh edges)
 * for warm architectural downlights, cove LEDs, sconces, and porch lamps.
 */
export function getWarmGlowSpriteTexture(hexColor = '#ffd996') {
  const key = String(hexColor).toLowerCase();
  if (glowCache.has(key)) return glowCache.get(key);
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const c = new THREE.Color(key);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 252, 240, 0.92)');
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.56)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, 0.06)`);
  grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0.0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  glowCache.set(key, tex);
  return tex;
}
