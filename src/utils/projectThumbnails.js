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

function shadeIsoHex(hex, mul = 1) {
  const clean = String(hex || '#cbd5e1').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#cbd5e1';
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * mul)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * mul)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * mul)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Zero-WebGL Isometric 3D architectural thumbnail renderer for Template Gallery cards.
 * Draws shaded 3D floors, pools, walls, columns, stairs, doors, windows, canopies, and roofs
 * instantly without allocating extra WebGL contexts.
 */
export function render3dIsoThumbDataUrl(elements = [], targetW = 480, targetH = 300, opts = {}) {
  try {
    if (typeof document === 'undefined' || !Array.isArray(elements) || elements.length === 0) return '';
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, targetH);
    bg.addColorStop(0, opts.skyTop || '#24344d');
    bg.addColorStop(0.58, opts.skyMid || '#425670');
    bg.addColorStop(1, opts.floorBg || '#1f2937');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, targetW, targetH);

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const visible = [];
    for (const el of elements) {
      if (!el?.position || !el?.dimensions) continue;
      if (el.type === 'room' || el.type === 'ceiling' || el.type === 'electricity' || el.type === 'pvcPipe') continue;
      const [x, y, z] = el.position;
      const [w = 0.2, h = 0.2, d = 0.2] = el.dimensions;
      const rot = el.rotation?.[1] || 0;
      const hw = (Math.abs(w * Math.cos(rot)) + Math.abs(d * Math.sin(rot))) * 0.5;
      const hd = (Math.abs(w * Math.sin(rot)) + Math.abs(d * Math.cos(rot))) * 0.5;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minY = Math.min(minY, y - h * 0.5);
      maxY = Math.max(maxY, y + h * 0.5);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
      visible.push(el);
    }
    if (!Number.isFinite(minX)) return '';

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const cy = Math.max(0, minY);
    const spanY = Math.max(3, maxY - cy);

    const cosA = 0.866;
    const sinA = 0.44;
    const projRaw = (wx, wy, wz) => {
      const dx = wx - cx;
      const dz = wz - cz;
      const dy = wy - cy;
      return [(dx - dz) * cosA, (dx + dz) * sinA - dy * 1.02];
    };

    const corners = [
      projRaw(minX, cy, minZ), projRaw(maxX, cy, minZ), projRaw(minX, cy, maxZ), projRaw(maxX, cy, maxZ),
      projRaw(minX, cy + spanY, minZ), projRaw(maxX, cy + spanY, minZ), projRaw(minX, cy + spanY, maxZ), projRaw(maxX, cy + spanY, maxZ),
    ];
    let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
    for (const [px, py] of corners) {
      pMinX = Math.min(pMinX, px); pMaxX = Math.max(pMaxX, px);
      pMinY = Math.min(pMinY, py); pMaxY = Math.max(pMaxY, py);
    }
    const pad = 26;
    const scale = Math.min(
      (targetW - pad * 2) / Math.max(1, pMaxX - pMinX),
      (targetH - pad * 2) / Math.max(1, pMaxY - pMinY)
    );
    const midPx = (pMinX + pMaxX) * 0.5;
    const midPy = (pMinY + pMaxY) * 0.5;
    const toScreen = (wx, wy, wz) => {
      const [px, py] = projRaw(wx, wy, wz);
      return [targetW * 0.5 + (px - midPx) * scale, targetH * 0.5 + (py - midPy) * scale + 6];
    };

    const drawPoly = (pts, fill, stroke, lineW = 0.7) => {
      if (pts.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW; ctx.stroke(); }
    };

    const gPad = 1.5;
    drawPoly(
      [
        toScreen(minX - gPad, cy - 0.04, minZ - gPad),
        toScreen(maxX + gPad, cy - 0.04, minZ - gPad),
        toScreen(maxX + gPad, cy - 0.04, maxZ + gPad),
        toScreen(minX - gPad, cy - 0.04, maxZ + gPad),
      ],
      'rgba(15, 23, 42, 0.42)',
      'rgba(148, 163, 184, 0.25)',
      1
    );

    const drawBox = (el, baseColor, alpha = 1, overrideH = null) => {
      const [x, y, z] = el.position;
      const w = Number(el.dimensions[0]) || 0.2;
      const h = overrideH !== null ? overrideH : Number(el.dimensions[1]) || 0.2;
      const d = Number(el.dimensions[2]) || 0.2;
      const rot = el.rotation?.[1] || 0;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const hw = w * 0.5;
      const hd = d * 0.5;
      const y0 = y - h * 0.5;
      const y1 = y + h * 0.5;
      const local = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      const bot = local.map(([lx, lz]) => toScreen(x + lx * cosR - lz * sinR, y0, z - lx * sinR - lz * cosR));
      const top = local.map(([lx, lz]) => toScreen(x + lx * cosR - lz * sinR, y1, z - lx * sinR - lz * cosR));
      ctx.save();
      ctx.globalAlpha = alpha;
      const faces = [
        { pts: [bot[0], bot[1], top[1], top[0]], mul: 0.78, depth: (bot[0][1] + bot[1][1]) * 0.5 },
        { pts: [bot[1], bot[2], top[2], top[1]], mul: 0.68, depth: (bot[1][1] + bot[2][1]) * 0.5 },
        { pts: [bot[2], bot[3], top[3], top[2]], mul: 0.90, depth: (bot[2][1] + bot[3][1]) * 0.5 },
        { pts: [bot[3], bot[0], top[0], top[3]], mul: 0.82, depth: (bot[3][1] + bot[0][1]) * 0.5 },
      ].sort((a, b) => a.depth - b.depth);
      for (const f of faces.slice(1)) {
        drawPoly(f.pts, shadeIsoHex(baseColor, f.mul), 'rgba(15,23,42,0.28)', 0.6);
      }
      drawPoly(top, shadeIsoHex(baseColor, 1.04), 'rgba(15,23,42,0.32)', 0.7);
      ctx.restore();
    };

    const drawRoof = (el, roofHex) => {
      const [x, y, z] = el.position;
      const w = (Number(el.dimensions[0]) || 4) + Number(el.overhangM || el.overhang || 0.45) * 0.8;
      const d = (Number(el.dimensions[2]) || 4) + Number(el.overhangM || el.overhang || 0.45) * 0.8;
      const h = Math.max(0.85, Math.min(3.2, Number(el.dimensions[1]) || 1.8));
      const y0 = y - (Number(el.dimensions[1]) || 1.6) * 0.35;
      const yPeak = y0 + h;
      const hw = w * 0.5;
      const hd = d * 0.5;
      const c0 = toScreen(x - hw, y0, z - hd);
      const c1 = toScreen(x + hw, y0, z - hd);
      const c2 = toScreen(x + hw, y0, z + hd);
      const c3 = toScreen(x - hw, y0, z + hd);
      const ridgeLen = Math.max(0.4, Math.abs(hw - hd) * 0.85);
      const rA = hw >= hd ? toScreen(x - ridgeLen, yPeak, z) : toScreen(x, yPeak, z - ridgeLen);
      const rB = hw >= hd ? toScreen(x + ridgeLen, yPeak, z) : toScreen(x, yPeak, z + ridgeLen);
      const slopes = hw >= hd
        ? [
            { pts: [c0, c1, rB, rA], mul: 0.96 },
            { pts: [c1, c2, rB], mul: 0.72 },
            { pts: [c3, c0, rA], mul: 0.84 },
            { pts: [c2, c3, rA, rB], mul: 1.08 },
          ]
        : [
            { pts: [c0, c1, rA], mul: 0.82 },
            { pts: [c1, c2, rB, rA], mul: 0.74 },
            { pts: [c3, c0, rA, rB], mul: 0.98 },
            { pts: [c2, c3, rB], mul: 1.08 },
          ];
      for (const s of slopes) drawPoly(s.pts, shadeIsoHex(roofHex, s.mul), 'rgba(15,23,42,0.4)', 0.8);
    };

    const wallMap = new Map(visible.filter((e) => e.type === 'wall').map((e) => [e.id, e]));
    const resolved = visible.map((el) => {
      if ((el.type === 'door' || el.type === 'window') && el.hostId && wallMap.has(el.hostId)) {
        const host = wallMap.get(el.hostId);
        const rot = host.rotation?.[1] || 0;
        const off = Number(el.offsetAlongWall) || 0;
        return {
          ...el,
          position: [host.position[0] + Math.cos(rot) * off, el.position[1], host.position[2] - Math.sin(rot) * off],
          rotation: [0, rot, 0],
        };
      }
      return el;
    });

    const layerOrder = { floor: 0, foundation: 0, pool: 1, wall: 2, column: 2, stair: 2, door: 3, window: 3, family: 3, glbmodel: 3, roof: 4, sengRoof: 4 };
    resolved.sort((a, b) => {
      const la = layerOrder[a.type] ?? 2;
      const lb = layerOrder[b.type] ?? 2;
      if (la !== lb) return la - lb;
      return a.position[0] + a.position[2] - (b.position[0] + b.position[2]);
    });

    for (const el of resolved) {
      if (el.type === 'floor' || el.type === 'foundation') drawBox(el, el.color || '#cbd5e1', 0.95);
      else if (el.type === 'pool') drawBox(el, '#0284c7', 0.88, 0.25);
      else if (el.type === 'wall') drawBox(el, el.color || '#f1f5f9', 0.98);
      else if (el.type === 'column') drawBox(el, el.color || '#94a3b8', 1);
      else if (el.type === 'stair') drawBox(el, el.color || '#b45309', 0.95);
      else if (el.type === 'door') drawBox(el, el.color || '#7c2d12', 1);
      else if (el.type === 'window') drawBox(el, '#7dd3fc', 0.72);
      else if (el.type === 'family') {
        const isCanopy = /canopy|kanopi/i.test(`${el.familyId || ''} ${el.name || ''}`);
        drawBox(el, isCanopy ? '#7dd3fc' : el.color || '#64748b', isCanopy ? 0.55 : 0.85, isCanopy ? 0.14 : null);
      } else if (el.type === 'roof' || el.type === 'sengRoof') drawRoof(el, el.color || '#9a3412');
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(10, 10, 86, 22);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.strokeRect(10, 10, 86, 22);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('MODEL 3D', 17, 25);

    return c.toDataURL('image/jpeg', 0.8);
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
