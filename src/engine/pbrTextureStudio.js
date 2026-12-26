import * as THREE from 'three';

export const CEMENT_TONES = [
  { id: 'muda', name: 'Semen Muda', hex: '#b0b6ba', description: 'Acian semen halus terang (abu-abu muda bersih).' },
  { id: 'standar', name: 'Semen Standar', hex: '#8f969c', description: 'Warna acian semen Portland asli standar konstruksi.' },
  { id: 'ekspos', name: 'Semen Ekspos', hex: '#6c7379', description: 'Acian semen industrial gelap berkarakter halus.' },
];

export const PAINT_SHEEN_OPTIONS = [
  { id: 'matte', name: 'Matte (Doff)', roughness: 0.86, metalness: 0.02 },
  { id: 'satin', name: 'Satin (Eggshell)', roughness: 0.56, metalness: 0.05 },
  { id: 'glossy', name: 'Glossy (Kilap)', roughness: 0.24, metalness: 0.1 },
];

export const ARCHITECTURAL_PAINT_SWATCHES = [
  { name: 'Putih Salju', hex: '#f8fafc' },
  { name: 'Putih Tulang', hex: '#f5f2ea' },
  { name: 'Krem Hangat', hex: '#ebe0cc' },
  { name: 'Beige Pasir', hex: '#d6c3a5' },
  { name: 'Abu Semen Muda', hex: '#b0b6ba' },
  { name: 'Abu Semen Asli', hex: '#8f969c' },
  { name: 'Abu Beton Gelap', hex: '#5b6268' },
  { name: 'Charcoal Matte', hex: '#2d3339' },
  { name: 'Sage Green', hex: '#8da393' },
  { name: 'Olive Tropis', hex: '#657557' },
  { name: 'Biru Langit', hex: '#93c5fd' },
  { name: 'Navy Elegan', hex: '#1e3a5f' },
  { name: 'Terakota Hangat', hex: '#c25938' },
  { name: 'Merah Bata', hex: '#9a3412' },
  { name: 'Coklat Kopi', hex: '#6b4423' },
  { name: 'Kuning Mustard', hex: '#d4a024' },
];

/**
 * 14 Tekstur PBR 3D Lengkap (Diffuse + Bump 3D + Roughness + Preview Identik)
 */
export const PBR_3D_CATALOG = [
  {
    id: 'aci_semen',
    name: 'Acian Semen Halus (Aci)',
    category: 'wall',
    recommendedMaterial: 'hebel',
    defaultColor: '#91979c',
    defaultRoughness: 0.78,
    defaultBumpScale: 0.018,
    defaultRepeat: [1.5, 1.5],
    description: 'Permukaan acian semen halus dengan jejak roskam (trowel) alami & pori mikro semen.',
  },
  {
    id: 'cat_tembok',
    name: 'Cat Tembok Halus (Roller)',
    category: 'wall',
    recommendedMaterial: 'gypsum',
    defaultColor: '#f5f2ea',
    defaultRoughness: 0.82,
    defaultBumpScale: 0.012,
    defaultRepeat: [2, 2],
    description: 'Tekstur halus bekas roller cat tembok di atas acian rata, cocok dipadukan warna cat apa saja.',
  },
  {
    id: 'bata_merah',
    name: 'Bata Merah Ekspos 3D',
    category: 'wall',
    recommendedMaterial: 'brick',
    defaultColor: '#b34724',
    defaultRoughness: 0.82,
    defaultBumpScale: 0.055,
    defaultRepeat: [1.8, 1.8],
    description: 'Susunan bata merah ekspos teratur dengan nat spesi semen cekung & relief 3D mendalam.',
  },
  {
    id: 'bata_putih',
    name: 'Bata Ekspos Putih (Industrial)',
    category: 'wall',
    recommendedMaterial: 'hebel',
    defaultColor: '#e8e6e1',
    defaultRoughness: 0.78,
    defaultBumpScale: 0.05,
    defaultRepeat: [1.8, 1.8],
    description: 'Bata ekspos dicat putih bersih gaya industrial/Scandinavian dengan garis nat tegas.',
  },
  {
    id: 'batu_alam',
    name: 'Batu Alam Andesit (Susun Sirih)',
    category: 'wall',
    recommendedMaterial: 'precast_wall',
    defaultColor: '#575c61',
    defaultRoughness: 0.85,
    defaultBumpScale: 0.075,
    defaultRepeat: [1.6, 1.6],
    description: 'Batu alam andesit susun sirih berlapis dengan tekstur kasar 3D untuk fasad & pilar.',
  },
  {
    id: 'beton_ekspos',
    name: 'Beton Ekspos (Board-Formed)',
    category: 'structure',
    recommendedMaterial: 'concrete',
    defaultColor: '#8d9398',
    defaultRoughness: 0.72,
    defaultBumpScale: 0.032,
    defaultRepeat: [1.4, 1.4],
    description: 'Panel beton ekspos arsitektural lengkap dengan garis bekisting & lubang tie-rod.',
  },
  {
    id: 'kamprot_tekstur',
    name: 'Plester Kamprot / Stucco Kasar',
    category: 'wall',
    recommendedMaterial: 'precast_wall',
    defaultColor: '#c9c5bc',
    defaultRoughness: 0.92,
    defaultBumpScale: 0.068,
    defaultRepeat: [2, 2],
    description: 'Finishing plester kamprot eksterior berbutir kasar anti-jamur dengan relief 3D nyata.',
  },
  {
    id: 'kayu_jati',
    name: 'Kayu Jati Solid (Teak Planks)',
    category: 'door',
    recommendedMaterial: 'wood',
    defaultColor: '#8a5224',
    defaultRoughness: 0.48,
    defaultBumpScale: 0.03,
    defaultRepeat: [1.2, 1.2],
    description: 'Papan kayu jati tropis dengan serat kayu organik, alur sambungan papan & kilap satin.',
  },
  {
    id: 'kayu_oak',
    name: 'Kayu Oak Natural / Parket',
    category: 'room',
    recommendedMaterial: 'wood_hpl',
    defaultColor: '#c2935b',
    defaultRoughness: 0.45,
    defaultBumpScale: 0.024,
    defaultRepeat: [2, 2],
    description: 'Parket papan kayu oak terang natural, ideal untuk lantai ruang, tangga, & plafon.',
  },
  {
    id: 'panel_kisi_wpc',
    name: 'Panel Fluted / WPC Kayu',
    category: 'wall',
    recommendedMaterial: 'wood_hpl',
    defaultColor: '#9c6638',
    defaultRoughness: 0.52,
    defaultBumpScale: 0.07,
    defaultRepeat: [2, 2],
    description: 'Panel kisi-kisi fluted WPC vertikal modern dengan alur bayangan dalam 3D.',
  },
  {
    id: 'keramik_marmer',
    name: 'Marmer Putih Carrara (Kilap)',
    category: 'structure',
    recommendedMaterial: 'room_granite',
    defaultColor: '#f1f3f5',
    defaultRoughness: 0.2,
    defaultBumpScale: 0.015,
    defaultRepeat: [2, 2],
    description: 'Lantai/dinding marmer putih Carrara berurat abu-abu natural dengan permukaan kilap.',
  },
  {
    id: 'keramik_granit',
    name: 'Granit 60×60 / Terrazzo Modern',
    category: 'structure',
    recommendedMaterial: 'concrete_k225',
    defaultColor: '#bfc5cb',
    defaultRoughness: 0.34,
    defaultBumpScale: 0.02,
    defaultRepeat: [2.2, 2.2],
    description: 'Ubin granit besar 60×60 abu-abu muda dengan bintik mineral halus & nat presisi.',
  },
  {
    id: 'genteng_terakota',
    name: 'Genteng Keramik Terakota 3D',
    category: 'roof',
    recommendedMaterial: 'roofTile',
    defaultColor: '#9c361e',
    defaultRoughness: 0.56,
    defaultBumpScale: 0.08,
    defaultRepeat: [2.4, 2.4],
    description: 'Gelombang genteng keramik/tanah liat bergelombang 3D lengkap dengan bayangan tumpukan.',
  },
  {
    id: 'genteng_bitumen',
    name: 'Atap Sirap / Bitumen Slate',
    category: 'roof',
    recommendedMaterial: 'roof_spandek',
    defaultColor: '#374151',
    defaultRoughness: 0.68,
    defaultBumpScale: 0.06,
    defaultRepeat: [2.4, 2.4],
    description: 'Atap sirap bitumen gelap modern bertumpuk rapi dengan tekstur pasir mineral.',
  },
];

// Pemetaan default material key -> PBR 3D preset bawaan
export const MATERIAL_DEFAULT_PBR = {
  brick: 'bata_merah',
  hebel: 'aci_semen',
  gypsum: 'cat_tembok',
  precast_wall: 'beton_ekspos',
  concrete: 'beton_ekspos',
  concrete_k225: 'aci_semen',
  concrete_k175: 'aci_semen',
  ceiling_gypsum: 'cat_tembok',
  ceiling_pvc: 'cat_tembok',
  wood: 'kayu_jati',
  wood_hpl: 'kayu_oak',
  roofTile: 'genteng_terakota',
  roof_spandek: 'genteng_bitumen',
  stair_concrete: 'keramik_granit',
  stair_wood: 'kayu_jati',
  stair_steel: 'beton_ekspos',
  room_granite: 'keramik_marmer',
  room_ceramic: 'keramik_granit',
};

const pbrSetCache = new Map();
const previewUrlCache = new Map();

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
  const clean = String(hex || '#949a9e').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [148, 154, 158];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(r, g, b, a = 1) {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a})`;
}

function shadeHex(hex, delta) {
  const [r, g, b] = hexToRgb(hex);
  return rgbStr(r + delta, g + delta, b + delta);
}

/**
 * Menggambar pasangan kanvas Diffuse (warna), Bump (ketinggian 3D), & Roughness (kilap) 512x512
 */
function paintPbrCanvases(textureId, tintHex = null, size = 512) {
  const meta = PBR_3D_CATALOG.find((p) => p.id === textureId) || PBR_3D_CATALOG[0];
  const baseHex = tintHex || meta.defaultColor;
  const [br, bg, bb] = hexToRgb(baseHex);
  const rand = mulberry32(
    Array.from(`${textureId}:${baseHex}`).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 1337)
  );

  const cDiff = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cDiff.width = cBump.width = cRough.width = size;
  cDiff.height = cBump.height = cRough.height = size;

  const dCtx = cDiff.getContext('2d');
  const bCtx = cBump.getContext('2d');
  const rCtx = cRough.getContext('2d');

  // Base fill
  dCtx.fillStyle = rgbStr(br, bg, bb);
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  const baseRoughByte = Math.round((meta.defaultRoughness ?? 0.72) * 255);
  rCtx.fillStyle = rgbStr(baseRoughByte, baseRoughByte, baseRoughByte);
  rCtx.fillRect(0, 0, size, size);

  if (textureId === 'bata_merah' || textureId === 'bata_putih') {
    const isWhite = textureId === 'bata_putih';
    const mortarDiff = isWhite ? shadeHex(baseHex, -28) : '#c9c4bc';
    dCtx.fillStyle = mortarDiff;
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#242424'; // recessed mortar
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#eaeaea'; // rough mortar
    rCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 4;
    const mortar = Math.round(size * 0.015);
    const cellH = size / rows;
    const cellW = size / cols;

    for (let row = 0; row < rows; row++) {
      const shift = row % 2 === 0 ? 0 : cellW / 2;
      for (let col = -1; col <= cols; col++) {
        const x = col * cellW + shift + mortar / 2;
        const y = row * cellH + mortar / 2;
        const bw = cellW - mortar;
        const bh = cellH - mortar;

        const v = (rand() - 0.5) * (isWhite ? 18 : 38);
        const vr = (rand() - 0.5) * (isWhite ? 8 : 18);
        dCtx.fillStyle = rgbStr(br + v + vr, bg + v * 0.85, bb + v * 0.75);
        dCtx.fillRect(x, y, bw, bh);

        // Bevel highlight top-left & shadow bottom-right
        dCtx.fillStyle = 'rgba(255,255,255,0.12)';
        dCtx.fillRect(x, y, bw, 2.5);
        dCtx.fillStyle = 'rgba(0,0,0,0.16)';
        dCtx.fillRect(x, y + bh - 3, bw, 3);

        // Fine brick speckle
        for (let k = 0; k < 22; k++) {
          const sx = x + rand() * bw;
          const sy = y + rand() * bh;
          dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
          dCtx.fillRect(sx, sy, 3, 2);
        }

        // Bump raised brick face
        const bTone = 195 + Math.round((rand() - 0.5) * 35);
        bCtx.fillStyle = rgbStr(bTone, bTone, bTone);
        bCtx.fillRect(x + 1, y + 1, bw - 2, bh - 2);

        const rTone = 185 + Math.round((rand() - 0.5) * 35);
        rCtx.fillStyle = rgbStr(rTone, rTone, rTone);
        rCtx.fillRect(x, y, bw, bh);
      }
    }
  } else if (textureId === 'batu_alam') {
    // Stacked natural andesite stone strips (susun sirih)
    dCtx.fillStyle = '#25282c';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#141414';
    bCtx.fillRect(0, 0, size, size);

    const rows = 14;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(rand() * 50);
      while (x < size) {
        const sw = 64 + rand() * 110;
        const delta = (rand() - 0.5) * 44;
        const elev = 135 + Math.round(rand() * 110);
        const y = r * rowH;

        dCtx.fillStyle = rgbStr(br + delta, bg + delta, bb + delta + 3);
        dCtx.fillRect(x + 1.5, y + 1.5, sw - 3, rowH - 3);
        // Natural horizontal stone striations
        for (let s = 0; s < 5; s++) {
          dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.16)';
          dCtx.fillRect(x + 2, y + 2 + rand() * (rowH - 5), sw - 4, 2);
        }
        dCtx.fillStyle = 'rgba(255,255,255,0.14)';
        dCtx.fillRect(x + 1.5, y + 1.5, sw - 3, 2);
        dCtx.fillStyle = 'rgba(0,0,0,0.28)';
        dCtx.fillRect(x + 1.5, y + rowH - 3.5, sw - 3, 2.5);

        bCtx.fillStyle = rgbStr(elev, elev, elev);
        bCtx.fillRect(x + 2, y + 2, sw - 4, rowH - 4);
        x += sw;
      }
    }
  } else if (textureId === 'aci_semen' || textureId === 'cat_tembok' || textureId === 'kamprot_tekstur') {
    const isKamprot = textureId === 'kamprot_tekstur';
    const isAci = textureId === 'aci_semen';

    // Seamless toroidal wrap helper: setiap bercak/sapuan/butiran yang menyentuh tepi
    // otomatis digambar di sisi seberangnya agar TIDAK PERNAH muncul garis kotak 2x2!
    const getWrapOffsets = (cx, cy, rad) => {
      const xs = [0];
      const ys = [0];
      if (cx - rad < 0) xs.push(size);
      if (cx + rad > size) xs.push(-size);
      if (cy - rad < 0) ys.push(size);
      if (cy + rad > size) ys.push(-size);
      return { xs, ys };
    };

    const drawWrappedRadial = (ctx, px, py, rad, innerColor, outerColor) => {
      const { xs, ys } = getWrapOffsets(px, py, rad);
      for (let ix = 0; ix < xs.length; ix++) {
        const ox = px + xs[ix];
        for (let iy = 0; iy < ys.length; iy++) {
          const oy = py + ys[iy];
          const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, rad);
          g.addColorStop(0, innerColor);
          g.addColorStop(1, outerColor);
          ctx.fillStyle = g;
          ctx.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
        }
      }
    };

    const drawWrappedArc = (ctx, cx, cy, rArc, a0, a1, strokeStyle, lineWidth) => {
      const margin = rArc + lineWidth + 2;
      const { xs, ys } = getWrapOffsets(cx, cy, margin);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      for (let ix = 0; ix < xs.length; ix++) {
        const ox = cx + xs[ix];
        for (let iy = 0; iy < ys.length; iy++) {
          const oy = cy + ys[iy];
          ctx.beginPath();
          ctx.arc(ox, oy, rArc, a0, a1);
          ctx.stroke();
        }
      }
    };

    // Cloud/trowel mottling halus & 100% seamless (tanpa belang kotak)
    const patches = isAci ? 95 : isKamprot ? 95 : 40;
    for (let i = 0; i < patches; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = (isAci ? 52 : 34) + rand() * (isAci ? 110 : 62);
      const strength = isAci ? 0.036 + rand() * 0.022 : isKamprot ? 0.085 : 0.024;
      const light = rand() > 0.5;
      drawWrappedRadial(
        dCtx,
        px,
        py,
        rad,
        light ? `rgba(255,255,255,${strength.toFixed(4)})` : `rgba(0,0,0,${strength.toFixed(4)})`,
        'rgba(0,0,0,0)'
      );

      // Matching subtle seamless bump & roughness cloud
      const bStr = isAci ? 0.065 : isKamprot ? 0.14 : 0.05;
      drawWrappedRadial(
        bCtx,
        px,
        py,
        rad,
        light ? `rgba(255,255,255,${bStr})` : `rgba(0,0,0,${bStr})`,
        'rgba(128,128,128,0)'
      );
      if (isAci) {
        drawWrappedRadial(
          rCtx,
          px,
          py,
          rad,
          light ? 'rgba(220,220,220,0.10)' : 'rgba(155,155,155,0.10)',
          'rgba(195,195,195,0)'
        );
      }
    }

    // Sapuan roskam (trowel) sangat halus & seamless untuk Acian Semen
    if (isAci) {
      for (let a = 0; a < 30; a++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const rArc = 48 + rand() * 92;
        const a0 = rand() * Math.PI * 2;
        const a1 = a0 + 0.5 + rand() * 0.9;
        const isLight = rand() > 0.5;
        drawWrappedArc(
          dCtx,
          cx,
          cy,
          rArc,
          a0,
          a1,
          isLight ? 'rgba(255,255,255,0.024)' : 'rgba(0,0,0,0.026)',
          2.6
        );
        drawWrappedArc(
          bCtx,
          cx,
          cy,
          rArc,
          a0,
          a1,
          isLight ? 'rgba(195,195,195,0.09)' : 'rgba(75,75,75,0.09)',
          2.2
        );
      }
    }

    // Fine micro-grain / aggregate speckles (seamless edge-wrap)
    const grainCount = isKamprot ? 9500 : isAci ? 4200 : 2800;
    for (let i = 0; i < grainCount; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const gs = isKamprot ? 1.5 + rand() * 3.8 : 0.9 + rand() * 1.5;
      const bright = rand() > 0.5;
      const alpha = isKamprot ? 0.22 : isAci ? 0.055 : 0.036;
      const { xs, ys } = getWrapOffsets(gx, gy, gs + 1);
      dCtx.fillStyle = bright ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      const bv = isKamprot ? (bright ? 235 : 35) : bright ? 158 : 102;
      bCtx.fillStyle = rgbStr(bv, bv, bv, isKamprot ? 0.7 : 0.32);
      for (let ix = 0; ix < xs.length; ix++) {
        for (let iy = 0; iy < ys.length; iy++) {
          dCtx.fillRect(gx + xs[ix], gy + ys[iy], gs, gs);
          bCtx.fillRect(gx + xs[ix], gy + ys[iy], gs, gs);
        }
      }
    }
  } else if (textureId === 'beton_ekspos') {
    // Architectural board-formed concrete with panel seams & tie-rod cone holes
    for (let i = 0; i < 65; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 40 + rand() * 90;
      const g = dCtx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 3200; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      dCtx.fillRect(gx, gy, 2, 2);
    }
    // Panel seam lines (2x2 grid)
    dCtx.strokeStyle = 'rgba(15,23,42,0.34)';
    dCtx.lineWidth = 3;
    bCtx.strokeStyle = '#252525';
    bCtx.lineWidth = 4;
    for (const p of [size / 2, size - 1]) {
      dCtx.beginPath(); dCtx.moveTo(0, p); dCtx.lineTo(size, p); dCtx.stroke();
      dCtx.beginPath(); dCtx.moveTo(p, 0); dCtx.lineTo(p, size); dCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
    }
    // Tie-rod cone holes
    const holes = [
      [size * 0.16, size * 0.25], [size * 0.34, size * 0.25],
      [size * 0.66, size * 0.25], [size * 0.84, size * 0.25],
      [size * 0.16, size * 0.75], [size * 0.34, size * 0.75],
      [size * 0.66, size * 0.75], [size * 0.84, size * 0.75],
    ];
    for (const [hx, hy] of holes) {
      dCtx.fillStyle = 'rgba(15,23,42,0.45)';
      dCtx.beginPath(); dCtx.arc(hx, hy, 7, 0, Math.PI * 2); dCtx.fill();
      dCtx.strokeStyle = 'rgba(255,255,255,0.22)';
      dCtx.lineWidth = 1.5;
      dCtx.beginPath(); dCtx.arc(hx, hy, 8.5, 0, Math.PI * 2); dCtx.stroke();
      bCtx.fillStyle = '#181818';
      bCtx.beginPath(); bCtx.arc(hx, hy, 7.5, 0, Math.PI * 2); bCtx.fill();
    }
  } else if (textureId === 'kayu_jati' || textureId === 'kayu_oak') {
    const planks = textureId === 'kayu_jati' ? 6 : 8;
    const plankH = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const v = (rand() - 0.5) * 26;
      dCtx.fillStyle = rgbStr(br + v, bg + v * 0.85, bb + v * 0.7);
      dCtx.fillRect(0, y0, size, plankH);

      // Organic flowing wood grain fibers
      for (let g = 0; g < 26; g++) {
        const gy = y0 + (plankH * g) / 26;
        dCtx.strokeStyle = g % 3 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.06)';
        dCtx.lineWidth = 1.2 + rand() * 1.4;
        dCtx.beginPath();
        dCtx.moveTo(0, gy);
        const wave = (rand() - 0.5) * 7;
        dCtx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
        dCtx.stroke();

        bCtx.strokeStyle = g % 3 === 0 ? '#555555' : '#9c9c9c';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(0, gy);
        bCtx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
        bCtx.stroke();
      }
      // Plank seam groove
      dCtx.fillStyle = 'rgba(0,0,0,0.42)';
      dCtx.fillRect(0, y0, size, 2.5);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(0, y0, size, 3.5);
      // Staggered vertical plank end joint
      const jx = ((p * 173 + 90) % (size - 80)) + 40;
      dCtx.fillRect(jx, y0, 2, plankH);
      bCtx.fillRect(jx, y0, 3, plankH);
    }
  } else if (textureId === 'panel_kisi_wpc') {
    const slats = 14;
    const sw = size / slats;
    for (let i = 0; i < slats; i++) {
      const x = i * sw;
      const gap = sw * 0.24;
      const v = (rand() - 0.5) * 18;
      // Deep shadow groove
      dCtx.fillStyle = '#1a1410';
      dCtx.fillRect(x, 0, gap, size);
      bCtx.fillStyle = '#101010';
      bCtx.fillRect(x, 0, gap, size);
      // Raised fluted timber slat with cylindrical shading
      const grad = dCtx.createLinearGradient(x + gap, 0, x + sw, 0);
      grad.addColorStop(0, rgbStr(br + v + 24, bg + v + 18, bb + v + 10));
      grad.addColorStop(0.55, rgbStr(br + v, bg + v, bb + v));
      grad.addColorStop(1, rgbStr(br + v - 28, bg + v - 24, bb + v - 18));
      dCtx.fillStyle = grad;
      dCtx.fillRect(x + gap, 0, sw - gap, size);
      bCtx.fillStyle = '#ededed';
      bCtx.fillRect(x + gap + 1, 0, sw - gap - 2, size);
    }
  } else if (textureId === 'keramik_marmer' || textureId === 'keramik_granit') {
    const isMarble = textureId === 'keramik_marmer';
    const gridN = isMarble ? 2 : 4;
    const tileS = size / gridN;

    for (let gx = 0; gx < gridN; gx++) {
      for (let gy = 0; gy < gridN; gy++) {
        const tx = gx * tileS;
        const ty = gy * tileS;
        const d = (rand() - 0.5) * 12;
        dCtx.fillStyle = rgbStr(br + d, bg + d, bb + d);
        dCtx.fillRect(tx, ty, tileS, tileS);
      }
    }

    if (isMarble) {
      // Elegant flowing Carrara veins
      for (let v = 0; v < 22; v++) {
        let vx = rand() * size;
        let vy = rand() * size;
        dCtx.strokeStyle = `rgba(95, 105, 118, ${0.08 + rand() * 0.18})`;
        dCtx.lineWidth = 0.8 + rand() * 3.2;
        dCtx.beginPath();
        dCtx.moveTo(vx, vy);
        for (let step = 0; step < 8; step++) {
          vx += 35 + rand() * 45;
          vy += (rand() - 0.4) * 55;
          dCtx.lineTo(vx, vy);
        }
        dCtx.stroke();
      }
    } else {
      // Granite / Terrazzo mineral flecks
      for (let f = 0; f < 3200; f++) {
        const fx = rand() * size;
        const fy = rand() * size;
        const fs = 1.2 + rand() * 3.2;
        const pick = rand();
        dCtx.fillStyle = pick < 0.33 ? 'rgba(255,255,255,0.3)' : pick < 0.66 ? 'rgba(30,41,59,0.22)' : 'rgba(100,116,139,0.24)';
        dCtx.fillRect(fx, fy, fs, fs);
      }
    }

    // Crisp tile grout lines
    dCtx.strokeStyle = 'rgba(71,85,105,0.45)';
    dCtx.lineWidth = 3;
    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 4;
    rCtx.strokeStyle = '#e5e5e5';
    rCtx.lineWidth = 4;
    for (let i = 0; i <= gridN; i++) {
      const pos = i * tileS;
      dCtx.beginPath(); dCtx.moveTo(pos, 0); dCtx.lineTo(pos, size); dCtx.stroke();
      dCtx.beginPath(); dCtx.moveTo(0, pos); dCtx.lineTo(size, pos); dCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(pos, 0); bCtx.lineTo(pos, size); bCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(0, pos); bCtx.lineTo(size, pos); bCtx.stroke();
      rCtx.beginPath(); rCtx.moveTo(pos, 0); rCtx.lineTo(pos, size); rCtx.stroke();
      rCtx.beginPath(); rCtx.moveTo(0, pos); rCtx.lineTo(size, pos); rCtx.stroke();
    }
  } else if (textureId === 'genteng_terakota') {
    // Corrugated overlapping terracotta roof tiles
    const rows = 6;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const v = (rand() - 0.5) * 20;
        const grad = dCtx.createLinearGradient(x, 0, x + cw, 0);
        grad.addColorStop(0, rgbStr(br + v - 36, bg + v - 22, bb + v - 14));
        grad.addColorStop(0.35, rgbStr(br + v + 28, bg + v + 18, bb + v + 12));
        grad.addColorStop(0.75, rgbStr(br + v, bg + v, bb + v));
        grad.addColorStop(1, rgbStr(br + v - 42, bg + v - 26, bb + v - 18));
        dCtx.fillStyle = grad;
        dCtx.fillRect(x, y, cw, rh);

        const bGrad = bCtx.createLinearGradient(x, 0, x + cw, 0);
        bGrad.addColorStop(0, '#2a2a2a');
        bGrad.addColorStop(0.4, '#f2f2f2');
        bGrad.addColorStop(1, '#262626');
        bCtx.fillStyle = bGrad;
        bCtx.fillRect(x, y, cw, rh);
      }
      // Horizontal overlapping tile shadow lip
      dCtx.fillStyle = 'rgba(0,0,0,0.42)';
      dCtx.fillRect(0, y + rh - 6, size, 6);
      bCtx.fillStyle = '#141414';
      bCtx.fillRect(0, y + rh - 5, size, 5);
    }
  } else if (textureId === 'genteng_bitumen') {
    // Layered architectural slate / bitumen shingles
    const rows = 8;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 === 0 ? 0 : cw / 2;
      const y = r * rh;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + shift;
        const v = (rand() - 0.5) * 26;
        dCtx.fillStyle = rgbStr(br + v, bg + v, bb + v);
        dCtx.fillRect(x + 1, y, cw - 2, rh - 2);
        const bv = 175 + Math.round((rand() - 0.5) * 40);
        bCtx.fillStyle = rgbStr(bv, bv, bv);
        bCtx.fillRect(x + 2, y + 1, cw - 4, rh - 4);
      }
      // Granule texture & overlap shadow
      dCtx.fillStyle = 'rgba(0,0,0,0.48)';
      dCtx.fillRect(0, y + rh - 4, size, 4);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(0, y + rh - 4, size, 4);
    }
    for (let i = 0; i < 3500; i++) {
      dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      dCtx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  }

  return { cDiff, cBump, cRough, meta };
}

/**
 * Menghasilkan tangent-space RGB Normal Map 100% seamless dari heightfield `cBump` (Sobel 3x3 toroidal wrap)
 * agar alur bata, kayu, genteng, beton, dan acian menangkap cahaya miring secara tajam seperti render V-Ray!
 */
function buildNormalCanvasFromBump(cBump, strength = 2.4) {
  const w = cBump.width;
  const h = cBump.height;
  const cNorm = document.createElement('canvas');
  cNorm.width = w;
  cNorm.height = h;
  const nCtx = cNorm.getContext('2d');
  const bCtx = cBump.getContext('2d');
  if (!nCtx || !bCtx) return cNorm;

  const src = bCtx.getImageData(0, 0, w, h).data;
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const lum = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = lum(x - 1, y - 1);
      const t = lum(x, y - 1);
      const tr = lum(x + 1, y - 1);
      const l = lum(x - 1, y);
      const r = lum(x + 1, y);
      const bl = lum(x - 1, y + 1);
      const b = lum(x, y + 1);
      const br = lum(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.max(0.0001, Math.hypot(nx, ny, nz));
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      dst[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      dst[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);
  return cNorm;
}

/**
 * Mengembalikan pasangan 4 CanvasTexture PBR (map, bumpMap, normalMap, roughnessMap) tersimpan di cache
 * dengan `repeat` proporsional dan `anisotropy` tinggi untuk tampilan 3D yang tajam.
 */
export function getProceduralPbrSet(textureId = 'aci_semen', tintHex = null, repeat = [2, 2]) {
  const rx = Math.max(0.25, Number((repeat?.[0] ?? 2).toFixed(2)));
  const ry = Math.max(0.25, Number((repeat?.[1] ?? 2).toFixed(2)));
  const colorKey = tintHex ? String(tintHex).toLowerCase() : 'default';
  const cacheKey = `v3|${textureId}|${colorKey}|${rx}x${ry}`;
  if (pbrSetCache.has(cacheKey)) return pbrSetCache.get(cacheKey);

  const { cDiff, cBump, cRough, meta } = paintPbrCanvases(textureId, tintHex, 512);
  const normalStrength =
    textureId === 'bata_merah' || textureId === 'batu_alam' || textureId === 'genteng_terakota'
      ? 3.1
      : textureId === 'aci_semen' || textureId === 'cat_tembok'
      ? 1.15
      : 2.1;
  const cNorm = buildNormalCanvasFromBump(cBump, normalStrength);

  const configureTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const result = {
    map: configureTex(cDiff, true),
    bumpMap: configureTex(cBump, false),
    normalMap: configureTex(cNorm, false),
    roughnessMap: configureTex(cRough, false),
    defaultRoughness: meta.defaultRoughness,
    defaultBumpScale: meta.defaultBumpScale,
    defaultNormalScale: textureId === 'aci_semen' || textureId === 'cat_tembok' ? 0.35 : 0.72,
    name: meta.name,
  };

  pbrSetCache.set(cacheKey, result);
  return result;
}

/**
 * Menghasilkan thumbnail DataURL (160x160) yang 100% identik dengan tekstur 3D yang diterapkan pada elemen!
 */
export function getPbrPreviewDataUrl(textureId, tintHex = null) {
  const key = `${textureId}|${tintHex || 'default'}`;
  if (previewUrlCache.has(key)) return previewUrlCache.get(key);
  if (typeof document === 'undefined') return '';
  const { cDiff } = paintPbrCanvases(textureId, tintHex, 160);
  const url = cDiff.toDataURL('image/jpeg', 0.86);
  previewUrlCache.set(key, url);
  return url;
}

export function getCementHexByTone(toneId = 'standar') {
  return (CEMENT_TONES.find((t) => t.id === toneId) || CEMENT_TONES[1]).hex;
}

export function getSheenProps(sheenId = 'matte') {
  return PAINT_SHEEN_OPTIONS.find((s) => s.id === sheenId) || PAINT_SHEEN_OPTIONS[0];
}
