/**
 * Lightweight 3D & 2D Thumbnail Generator for Auto-Save & Home Screen Gallery.
 * - 3D thumbnail: captures active WebGL canvas (or Enterprise iframe) downscaled to 480x300 JPEG.
 * - 2D thumbnail: draws crisp architectural top-down floor plan directly from BIM elements
 *   so 2D previews ALWAYS work even when the user is in 3D-only or Enterprise mode!
 */

function downscaleDataUrl(srcDataUrl, targetW = 480, targetH = 300, quality = 0.72) {
  return new Promise((resolve) => {
    if (!srcDataUrl || typeof Image === 'undefined') {
      resolve('');
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(0, 0, targetW, targetH);
        const scale = Math.max(targetW / Math.max(1, img.width), targetH / Math.max(1, img.height));
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (targetW - dw) * 0.5, (targetH - dh) * 0.5, dw, dh);
        resolve(c.toDataURL('image/jpeg', quality));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = srcDataUrl;
  });
}

export async function capture3dThumbDataUrl() {
  try {
    let raw = null;
    if (typeof window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ === 'function') {
      raw = await window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__();
    }
    if (!raw && typeof window.__PR4Y_CAPTURE_VIEWPORT__ === 'function') {
      raw = window.__PR4Y_CAPTURE_VIEWPORT__();
    }
    if (!raw) {
      const canvas = document.querySelector('canvas');
      if (canvas) {
        try {
          raw = canvas.toDataURL('image/png');
        } catch {
          raw = null;
        }
      }
    }
    if (!raw) return '';
    return await downscaleDataUrl(raw, 480, 300, 0.74);
  } catch {
    return '';
  }
}

export function render2dPlanThumbDataUrl(elements = [], targetW = 480, targetH = 300) {
  try {
    if (typeof document === 'undefined' || !Array.isArray(elements) || elements.length === 0) return '';
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d');

    // Blueprint dark technical grid background
    ctx.fillStyle = '#07111f';
    ctx.fillRect(0, 0, targetW, targetH);

    // Subtle drafting grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < targetW; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, targetH); ctx.stroke();
    }
    for (let y = 0; y < targetH; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(targetW, y); ctx.stroke();
    }

    // Compute XZ bounding box
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const el of elements) {
      if (!el?.position || !el?.dimensions) continue;
      if (el.type === 'ceiling') continue;
      const [x, , z] = el.position;
      const [w = 1, , d = 1] = el.dimensions;
      const rot = el.rotation?.[1] || 0;
      const hw = (Math.abs(w * Math.cos(rot)) + Math.abs(d * Math.sin(rot))) * 0.5;
      const hd = (Math.abs(w * Math.sin(rot)) + Math.abs(d * Math.cos(rot))) * 0.5;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
    }
    if (!Number.isFinite(minX)) return '';

    const pad = 34;
    const spanX = Math.max(4, maxX - minX);
    const spanZ = Math.max(4, maxZ - minZ);
    const scale = Math.min((targetW - pad * 2) / spanX, (targetH - pad * 2) / spanZ);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const toPx = (wx, wz) => [
      targetW * 0.5 + (wx - cx) * scale,
      targetH * 0.5 + (wz - cz) * scale,
    ];

    const drawRect = (el, fill, stroke, lineW = 1.5, alpha = 1) => {
      const [px, pz] = toPx(el.position[0], el.position[2]);
      const rw = Math.max(2, (el.dimensions[0] || 0.2) * scale);
      const rd = Math.max(2, (el.dimensions[2] || 0.2) * scale);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, pz);
      ctx.rotate(-(el.rotation?.[1] || 0));
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(-rw * 0.5, -rd * 0.5, rw, rd);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineW;
        ctx.strokeRect(-rw * 0.5, -rd * 0.5, rw, rd);
      }
      ctx.restore();
    };

    // Draw order: floors -> pools -> roof outline -> walls -> columns -> stairs -> openings
    for (const el of elements) {
      if (el?.type === 'floor' || el?.type === 'room') drawRect(el, '#1e3a5f', '#38bdf8', 1, 0.45);
    }
    for (const el of elements) {
      if (el?.type === 'pool') drawRect(el, '#0284c7', '#7dd3fc', 1.4, 0.72);
    }
    for (const el of elements) {
      if (el?.type === 'roof') drawRect(el, null, '#f97316', 1.3, 0.55);
    }
    for (const el of elements) {
      if (el?.type === 'stair') drawRect(el, '#78350f', '#fbbf24', 1.2, 0.85);
    }
    for (const el of elements) {
      if (el?.type === 'wall') drawRect(el, '#e2e8f0', '#38bdf8', 1.1, 0.95);
    }
    for (const el of elements) {
      if (el?.type === 'column' || el?.type === 'foundation') drawRect(el, '#f97316', '#fed7aa', 0.8, 0.95);
    }
    const wallMap = new Map(elements.filter((e) => e?.type === 'wall').map((e) => [e.id, e]));
    for (const el of elements) {
      if (el?.type === 'door' || el?.type === 'window') {
        const host = el.hostId ? wallMap.get(el.hostId) : null;
        if (host) {
          const rot = host.rotation?.[1] || 0;
          const off = el.offsetAlongWall ?? 0;
          const wx = host.position[0] + Math.cos(rot) * off;
          const wz = host.position[2] - Math.sin(rot) * off;
          drawRect(
            { ...el, position: [wx, 0, wz], rotation: [0, rot, 0] },
            el.type === 'door' ? '#fbbf24' : '#38bdf8',
            '#0f172a',
            0.9,
            1
          );
        } else {
          drawRect(el, el.type === 'door' ? '#fbbf24' : '#38bdf8', '#0f172a', 0.9, 1);
        }
      }
    }

    // Corner label
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(10, 10, 118, 22);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.strokeRect(10, 10, 118, 22);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`2D PLAN • ${spanX.toFixed(1)}×${spanZ.toFixed(1)}m`, 17, 25);

    return c.toDataURL('image/jpeg', 0.78);
  } catch {
    return '';
  }
}

export function formatRelativeTimeId(isoStr) {
  if (!isoStr) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
  if (diffSec < 15) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  return `${d} hari lalu`;
}
