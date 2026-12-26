import * as THREE from 'three';

export const FLOOR_TILE_SHAPES = [
  { id: 'square_grid', name: 'Persegi Standar (Grid)', shortName: 'Persegi' },
  { id: 'diagonal', name: 'Diagonal / Diamond (45°)', shortName: 'Diagonal' },
  { id: 'brick_running', name: 'Bata / Subway (50% Offset)', shortName: 'Subway' },
  { id: 'herringbone', name: 'Herringbone (Tulang Ikan)', shortName: 'Herringbone' },
  { id: 'hexagon', name: 'Hexagon (Segi-6 Sarang Lebah)', shortName: 'Hexagon' },
  { id: 'octagon_dot', name: 'Octagon + Dot (Segi-8 Klasik)', shortName: 'Octagon' },
  { id: 'seamless', name: 'Seamless / Tanpa Nat (Utuh)', shortName: 'Seamless' },
];

export const FLOOR_TILE_CATALOG = [
  { id: 'marble_carrara', name: 'Marmer Putih Carrara', group: 'Marmer', baseColor: '#f3f5f7', accentColor: '#7b8794', groutColor: '#cbd5e1', roughness: 0.16, metalness: 0.08, bumpScale: 0.016, defaultShape: 'square_grid', pricePerM2: 685000, styleKind: 'marble', description: 'Marmer putih Italia berurat abu-abu lembut dengan kilap cermin mewah.' },
  { id: 'marble_nero', name: 'Marmer Hitam Nero Marquina', group: 'Marmer', baseColor: '#1e2229', accentColor: '#e2e8f0', groutColor: '#0f172a', roughness: 0.15, metalness: 0.1, bumpScale: 0.016, defaultShape: 'square_grid', pricePerM2: 790000, styleKind: 'marble', description: 'Marmer hitam pekat dengan urat kristal putih tegas bergaya luxury modern.' },
  { id: 'marble_emperador', name: 'Marmer Coklat Emperador', group: 'Marmer', baseColor: '#6b4c3b', accentColor: '#d9c5b2', groutColor: '#4a3326', roughness: 0.18, metalness: 0.07, bumpScale: 0.018, defaultShape: 'square_grid', pricePerM2: 740000, styleKind: 'marble', description: 'Marmer coklat hangat berurat krem keemasan untuk ruang tamu & foyer.' },
  { id: 'marble_crema', name: 'Marmer Crema Marfil', group: 'Marmer', baseColor: '#ece0cc', accentColor: '#b59d7c', groutColor: '#c9bba3', roughness: 0.19, metalness: 0.06, bumpScale: 0.016, defaultShape: 'diagonal', pricePerM2: 650000, styleKind: 'marble', description: 'Marmer krem hangat natural yang terang & cocok untuk interior klasik-tropis.' },
  { id: 'granite_light', name: 'Granit Abu Terang 60×60', group: 'Granit', baseColor: '#cfd5db', accentColor: '#64748b', groutColor: '#94a3b8', roughness: 0.28, metalness: 0.06, bumpScale: 0.02, defaultShape: 'square_grid', pricePerM2: 325000, styleKind: 'granite', description: 'Granit homogeneous tile 60×60 abu muda berbintik mineral halus & tahan gores.' },
  { id: 'granite_black', name: 'Granit Hitam Black Galaxy', group: 'Granit', baseColor: '#1f252e', accentColor: '#fbbf24', groutColor: '#0f172a', roughness: 0.2, metalness: 0.14, bumpScale: 0.018, defaultShape: 'square_grid', pricePerM2: 465000, styleKind: 'granite', description: 'Granit hitam poles dengan kilau mineral emas & perak halus.' },
  { id: 'granite_cream', name: 'Granit Krem Polos (Homogeneous)', group: 'Granit', baseColor: '#e5dac7', accentColor: '#a8967d', groutColor: '#bfb29c', roughness: 0.24, metalness: 0.05, bumpScale: 0.016, defaultShape: 'square_grid', pricePerM2: 295000, styleKind: 'granite', description: 'Granit lantai krem bersih yang mudah dipadukan dengan segala gaya furnitur.' },
  { id: 'resin_pearl', name: 'Resin Epoxy Putih Mutiara (Glossy)', group: 'Resin', baseColor: '#eef3f7', accentColor: '#cbd5e1', groutColor: '#e2e8f0', roughness: 0.09, metalness: 0.14, bumpScale: 0.006, defaultShape: 'seamless', pricePerM2: 520000, styleKind: 'resin', description: 'Lantai resin epoxy tuang seamless tanpa sambungan dengan aliran mutiara super kilap.' },
  { id: 'resin_ocean', name: 'Resin Epoxy Biru Ocean Metallic', group: 'Resin', baseColor: '#0d6e8c', accentColor: '#7dd3fc', groutColor: '#0c4a6e', roughness: 0.08, metalness: 0.18, bumpScale: 0.008, defaultShape: 'seamless', pricePerM2: 640000, styleKind: 'resin', description: 'Resin 3D metallic biru toska berkilau dengan gelombang pigmen artistik modern.' },
  { id: 'resin_terrazzo', name: 'Resin Terrazzo Chips Modern', group: 'Resin', baseColor: '#e7e4dd', accentColor: '#475569', groutColor: '#cbd5e1', roughness: 0.18, metalness: 0.06, bumpScale: 0.012, defaultShape: 'seamless', pricePerM2: 560000, styleKind: 'terrazzo', description: 'Lantai resin terrazzo dengan pecahan batu marmer warna-warni halus bergaya kontemporer.' },
  { id: 'ceramic_terracotta', name: 'Keramik Terakota Tropis', group: 'Keramik', baseColor: '#b55737', accentColor: '#8c3c22', groutColor: '#d6cbc0', roughness: 0.62, metalness: 0.02, bumpScale: 0.032, defaultShape: 'brick_running', pricePerM2: 215000, styleKind: 'terracotta', description: 'Keramik tanah liat terakota hangat anti-slip untuk teras, koridor & villa tropis.' },
  { id: 'ceramic_wood', name: 'Keramik Motif Kayu (Wood Tile)', group: 'Keramik', baseColor: '#a36e3e', accentColor: '#6e4520', groutColor: '#5c3c1e', roughness: 0.42, metalness: 0.04, bumpScale: 0.024, defaultShape: 'herringbone', pricePerM2: 275000, styleKind: 'wood', description: 'Keramik granit motif serat kayu jati natural tahan air — sangat memukau dengan pola Herringbone.' },
  { id: 'ceramic_slate', name: 'Keramik Batu Alam Slate (Anti-Slip)', group: 'Keramik', baseColor: '#565f68', accentColor: '#374151', groutColor: '#334155', roughness: 0.74, metalness: 0.04, bumpScale: 0.045, defaultShape: 'hexagon', pricePerM2: 260000, styleKind: 'slate', description: 'Tekstur batu alam gelap berprofil kasar anti-licin untuk kamar mandi, garasi & eksterior.' },
  { id: 'ceramic_mosaic', name: 'Keramik Mozaik / Retro Geometris', group: 'Keramik', baseColor: '#e6eff5', accentColor: '#0284c7', groutColor: '#94a3b8', roughness: 0.3, metalness: 0.05, bumpScale: 0.028, defaultShape: 'octagon_dot', pricePerM2: 310000, styleKind: 'mosaic', description: 'Keramik dekoratif klasik dengan aksen motif geometris rapi untuk dapur, kafe & kamar mandi.' },
];

export function getFloorTileMeta(tileId = 'marble_carrara') {
  return FLOOR_TILE_CATALOG.find((t) => t.id === tileId) || FLOOR_TILE_CATALOG[0];
}

export function getFloorShapeMeta(shapeId = 'square_grid') {
  return FLOOR_TILE_SHAPES.find((s) => s.id === shapeId) || FLOOR_TILE_SHAPES[0];
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = String(hex || '#e2e8f0').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [226, 232, 240];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbStr(r, g, b, a = 1) {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a})`;
}

const tileSetCache = new Map();
const tilePreviewCache = new Map();

function drawSurfaceMaterialLayer(dCtx, bCtx, meta, baseHex, size, rand) {
  const [br, bg, bb] = hexToRgb(baseHex);
  const [ar, ag, ab] = hexToRgb(meta.accentColor);

  dCtx.fillStyle = rgbStr(br, bg, bb);
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, size, size);

  if (meta.styleKind === 'marble') {
    for (let i = 0; i < 42; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = size * (0.08 + rand() * 0.22);
      const g = dCtx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(0, rgbStr(ar, ag, ab, 0.08 + rand() * 0.08));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    for (let v = 0; v < 24; v++) {
      let vx = rand() * size;
      let vy = rand() * size;
      dCtx.strokeStyle = rgbStr(ar, ag, ab, 0.14 + rand() * 0.26);
      dCtx.lineWidth = (size / 512) * (0.8 + rand() * 3.4);
      dCtx.beginPath();
      dCtx.moveTo(vx, vy);
      for (let step = 0; step < 9; step++) {
        vx += (size / 12) * (0.6 + rand() * 1.1);
        vy += (rand() - 0.42) * (size / 8);
        dCtx.lineTo(vx, vy);
      }
      dCtx.stroke();
    }
  } else if (meta.styleKind === 'granite') {
    const flecks = Math.round(size * 6.5);
    for (let i = 0; i < flecks; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const fs = (size / 512) * (1.2 + rand() * 2.8);
      const rPick = rand();
      if (rPick < 0.35) dCtx.fillStyle = rgbStr(ar, ag, ab, 0.35);
      else if (rPick < 0.7) dCtx.fillStyle = 'rgba(255,255,255,0.28)';
      else dCtx.fillStyle = 'rgba(15,23,42,0.25)';
      dCtx.fillRect(fx, fy, fs, fs);
    }
  } else if (meta.styleKind === 'resin') {
    for (let s = 0; s < 32; s++) {
      const sy = (s / 32) * size;
      dCtx.strokeStyle = s % 2 === 0 ? rgbStr(ar, ag, ab, 0.32) : 'rgba(255,255,255,0.28)';
      dCtx.lineWidth = (size / 512) * (5 + rand() * 16);
      dCtx.beginPath();
      dCtx.moveTo(0, sy);
      dCtx.bezierCurveTo(
        size * 0.33,
        sy + (rand() - 0.5) * size * 0.28,
        size * 0.66,
        sy + (rand() - 0.5) * size * 0.28,
        size,
        sy + (rand() - 0.5) * size * 0.12
      );
      dCtx.stroke();
    }
  } else if (meta.styleKind === 'terrazzo') {
    const chipPalette = [rgbStr(ar, ag, ab, 0.85), '#b45309', '#0f766e', '#64748b', '#f8fafc', '#d97706'];
    const chipCount = Math.round(size * 1.1);
    for (let i = 0; i < chipCount; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = (size / 512) * (3 + rand() * 11);
      dCtx.fillStyle = chipPalette[Math.floor(rand() * chipPalette.length)];
      dCtx.beginPath();
      const sides = 4 + Math.floor(rand() * 3);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rand() * 0.5;
        const rr = r * (0.65 + rand() * 0.5);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (k === 0) dCtx.moveTo(px, py);
        else dCtx.lineTo(px, py);
      }
      dCtx.closePath();
      dCtx.fill();
    }
  } else if (meta.styleKind === 'wood') {
    for (let y = 0; y < size; y += Math.max(2, Math.round(size / 68))) {
      dCtx.strokeStyle = y % 3 === 0 ? rgbStr(ar, ag, ab, 0.28) : 'rgba(255,255,255,0.08)';
      dCtx.lineWidth = (size / 512) * (1.2 + rand() * 1.6);
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      const wv = (rand() - 0.5) * (size * 0.025);
      dCtx.bezierCurveTo(size * 0.33, y + wv, size * 0.66, y - wv, size, y);
      dCtx.stroke();
    }
  } else {
    for (let i = 0; i < 60; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = size * (0.05 + rand() * 0.14);
      const g = dCtx.createRadialGradient(px, py, 1, px, py, rad);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.1)' : rgbStr(ar, ag, ab, 0.2));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < size * 4; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      dCtx.fillRect(gx, gy, 2, 2);
      bCtx.fillStyle = rand() > 0.5 ? '#dadada' : '#a0a0a0';
      bCtx.fillRect(gx, gy, 2, 2);
    }
  }
}

function drawTileShapeGrout(dCtx, bCtx, rCtx, shapeId, groutHex, accentHex, size, rand) {
  if (shapeId === 'seamless') return;
  const lineW = Math.max(2, Math.round(size * 0.0085));
  const strokeAll = (drawFn, widthMul = 1) => {
    dCtx.strokeStyle = groutHex;
    dCtx.lineWidth = lineW * widthMul;
    drawFn(dCtx);
    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = lineW * widthMul * 1.25;
    drawFn(bCtx);
    rCtx.strokeStyle = '#ececec';
    rCtx.lineWidth = lineW * widthMul * 1.25;
    drawFn(rCtx);
  };

  if (shapeId === 'square_grid') {
    const n = 4;
    const step = size / n;
    for (let gx = 0; gx < n; gx++) {
      for (let gy = 0; gy < n; gy++) {
        dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
        dCtx.fillRect(gx * step, gy * step, step, step);
      }
    }
    strokeAll((ctx) => {
      for (let i = 0; i <= n; i++) {
        const p = i * step;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
      }
    });
  } else if (shapeId === 'diagonal') {
    const n = 4;
    const step = size / n;
    strokeAll((ctx) => {
      for (let i = -n; i <= n * 2; i++) {
        const p = i * step;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p + size, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p - size, size); ctx.stroke();
      }
    });
  } else if (shapeId === 'brick_running') {
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const sh = r % 2 === 0 ? 0 : cw / 2;
      for (let c = -1; c <= cols; c++) {
        dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        dCtx.fillRect(c * cw + sh, r * rh, cw, rh);
      }
    }
    strokeAll((ctx) => {
      for (let r = 0; r <= rows; r++) {
        const y = r * rh;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
        if (r < rows) {
          const sh = r % 2 === 0 ? 0 : cw / 2;
          for (let c = 0; c <= cols; c++) {
            const x = c * cw + sh;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rh); ctx.stroke();
          }
        }
      }
    });
  } else if (shapeId === 'herringbone') {
    const unit = size / 8;
    strokeAll((ctx) => {
      for (let gy = -2; gy < 10; gy++) {
        for (let gx = -2; gx < 10; gx++) {
          const x = gx * unit;
          const y = gy * unit;
          if ((gx + gy) % 2 === 0) ctx.strokeRect(x, y, unit * 2, unit);
          else ctx.strokeRect(x, y, unit, unit * 2);
        }
      }
    }, 0.9);
  } else if (shapeId === 'hexagon') {
    const r = size / 7.2;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    const drawHex = (ctx, cx, cy) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    };
    strokeAll((ctx) => {
      for (let col = -1; col <= 7; col++) {
        for (let row = -1; row <= 7; row++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
          drawHex(ctx, cx, cy);
        }
      }
    }, 0.95);
  } else if (shapeId === 'octagon_dot') {
    const n = 4;
    const step = size / n;
    const cut = step * 0.22;
    strokeAll((ctx) => {
      for (let gx = 0; gx < n; gx++) {
        for (let gy = 0; gy < n; gy++) {
          const x0 = gx * step;
          const y0 = gy * step;
          const x1 = x0 + step;
          const y1 = y0 + step;
          ctx.beginPath();
          ctx.moveTo(x0 + cut, y0);
          ctx.lineTo(x1 - cut, y0);
          ctx.lineTo(x1, y0 + cut);
          ctx.lineTo(x1, y1 - cut);
          ctx.lineTo(x1 - cut, y1);
          ctx.lineTo(x0 + cut, y1);
          ctx.lineTo(x0, y1 - cut);
          ctx.lineTo(x0, y0 + cut);
          ctx.closePath();
          ctx.stroke();
        }
      }
    });
    dCtx.fillStyle = accentHex || '#1e293b';
    for (let gx = 0; gx <= n; gx++) {
      for (let gy = 0; gy <= n; gy++) {
        const cx = gx * step;
        const cy = gy * step;
        dCtx.beginPath();
        dCtx.moveTo(cx, cy - cut);
        dCtx.lineTo(cx + cut, cy);
        dCtx.lineTo(cx, cy + cut);
        dCtx.lineTo(cx - cut, cy);
        dCtx.closePath();
        dCtx.fill();
      }
    }
  }
}

function paintFloorTileCanvases(tileId, shapeId, tintHex = null, groutHex = null, size = 512) {
  const meta = getFloorTileMeta(tileId);
  const effectiveShape = shapeId || meta.defaultShape || 'square_grid';
  const baseHex = tintHex || meta.baseColor;
  const finalGrout = groutHex || meta.groutColor;
  const seed = Array.from(`${tileId}:${effectiveShape}:${baseHex}:${finalGrout}`).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0,
    4242
  );
  const rand = mulberry32(seed);

  const cDiff = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cDiff.width = cBump.width = cRough.width = size;
  cDiff.height = cBump.height = cRough.height = size;

  const dCtx = cDiff.getContext('2d');
  const bCtx = cBump.getContext('2d');
  const rCtx = cRough.getContext('2d');

  const rByte = Math.round(meta.roughness * 255);
  rCtx.fillStyle = rgbStr(rByte, rByte, rByte);
  rCtx.fillRect(0, 0, size, size);

  drawSurfaceMaterialLayer(dCtx, bCtx, meta, baseHex, size, rand);
  drawTileShapeGrout(dCtx, bCtx, rCtx, effectiveShape, finalGrout, meta.accentColor, size, rand);

  return { cDiff, cBump, cRough, meta, effectiveShape };
}

export function getFloorTilePbrSet(tileId = 'marble_carrara', shapeId = null, tintHex = null, groutHex = null, repeat = [2, 2]) {
  const meta = getFloorTileMeta(tileId);
  const effShape = shapeId || meta.defaultShape || 'square_grid';
  const rx = Math.max(0.25, Number((repeat?.[0] ?? 2).toFixed(2)));
  const ry = Math.max(0.25, Number((repeat?.[1] ?? 2).toFixed(2)));
  const key = `${tileId}|${effShape}|${tintHex || 'def'}|${groutHex || 'def'}|${rx}x${ry}`;
  if (tileSetCache.has(key)) return tileSetCache.get(key);

  const { cDiff, cBump, cRough } = paintFloorTileCanvases(tileId, effShape, tintHex, groutHex, 512);
  const wrap = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const out = {
    map: wrap(cDiff, true),
    bumpMap: wrap(cBump, false),
    roughnessMap: wrap(cRough, false),
    roughness: meta.roughness,
    metalness: meta.metalness,
    bumpScale: meta.bumpScale,
    solidColor: tintHex || meta.baseColor,
    materialKey: `fltile-${key}`,
  };
  tileSetCache.set(key, out);
  return out;
}

export function getFloorTilePreviewDataUrl(tileId, shapeId = null, tintHex = null, groutHex = null) {
  const meta = getFloorTileMeta(tileId);
  const effShape = shapeId || meta.defaultShape || 'square_grid';
  const key = `${tileId}|${effShape}|${tintHex || 'def'}|${groutHex || 'def'}`;
  if (tilePreviewCache.has(key)) return tilePreviewCache.get(key);
  if (typeof document === 'undefined') return '';
  const { cDiff } = paintFloorTileCanvases(tileId, effShape, tintHex, groutHex, 144);
  const url = cDiff.toDataURL('image/jpeg', 0.85);
  tilePreviewCache.set(key, url);
  return url;
}
