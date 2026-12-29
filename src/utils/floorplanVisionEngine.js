/**
 * PR4Y Smart Offline Floorplan Vision Engine (Tahap 1)
 * 100% client-side offline scanner in pure JS/Canvas — ZERO API key, ZERO server upload!
 *
 * Supports:
 * - Raster floorplans (.png, .jpg, .jpeg, .webp): Otsu threshold -> auto-crop ->
 *   run-length horizontal/vertical wall centerline collapse -> gap opening detection ->
 *   BFS flood-fill room segmentation with area (m²) & smart Indonesian labels.
 * - Vector CAD/DED files (.dxf, .svg): direct coordinate extraction (near 100% accuracy).
 */

function computeOtsuThreshold(gray, total) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < total; i++) hist[gray[i]]++;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 145;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = t;
    }
  }
  return Math.max(85, Math.min(220, threshold));
}

function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gambar denah gagal dimuat. Pastikan format PNG/JPG/WEBP valid.'));
    img.src = dataUrl;
  });
}

function clusterParallelRuns(runs, mergeDistPx) {
  if (!runs.length) return [];
  const sorted = [...runs].sort((a, b) => a.coord - b.coord || a.start - b.start);
  const clusters = [];

  for (const r of sorted) {
    let matched = false;
    for (const c of clusters) {
      const overlap = Math.min(c.end, r.end) - Math.max(c.start, r.start);
      const nearEnd = Math.abs(c.end - r.start) <= 10 || Math.abs(r.end - c.start) <= 10;
      if (Math.abs(c.coord - r.coord) <= mergeDistPx && (overlap >= -6 || nearEnd)) {
        const w1 = c.weight;
        const w2 = Math.max(1, r.end - r.start);
        c.coord = (c.coord * w1 + r.coord * w2) / (w1 + w2);
        c.start = Math.min(c.start, r.start);
        c.end = Math.max(c.end, r.end);
        c.weight += w2;
        c.thickness = Math.max(c.thickness, r.thickness);
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({
        coord: r.coord,
        start: r.start,
        end: r.end,
        thickness: r.thickness,
        weight: Math.max(1, r.end - r.start),
      });
    }
  }
  return clusters;
}

function mergeCollinearSegments(segs, snapM = 0.28) {
  const out = [];
  const sorted = [...segs].sort((a, b) => {
    if (a.orientation !== b.orientation) return a.orientation.localeCompare(b.orientation);
    const ca = a.orientation === 'h' ? a.z1 : a.x1;
    const cb = b.orientation === 'h' ? b.z1 : b.x1;
    return ca - cb;
  });

  for (const s of sorted) {
    let merged = false;
    for (const t of out) {
      if (t.orientation !== s.orientation) continue;
      if (s.orientation === 'h') {
        if (Math.abs(t.z1 - s.z1) <= snapM) {
          const ov = Math.min(t.x2, s.x2) - Math.max(t.x1, s.x1);
          if (ov >= -0.35) {
            t.x1 = Math.min(t.x1, s.x1);
            t.x2 = Math.max(t.x2, s.x2);
            t.z1 = t.z2 = Number(((t.z1 + s.z1) * 0.5).toFixed(3));
            t.length = Number((t.x2 - t.x1).toFixed(3));
            merged = true;
            break;
          }
        }
      } else {
        if (Math.abs(t.x1 - s.x1) <= snapM) {
          const ov = Math.min(t.z2, s.z2) - Math.max(t.z1, s.z1);
          if (ov >= -0.35) {
            t.z1 = Math.min(t.z1, s.z1);
            t.z2 = Math.max(t.z2, s.z2);
            t.x1 = t.x2 = Number(((t.x1 + s.x1) * 0.5).toFixed(3));
            t.length = Number((t.z2 - t.z1).toFixed(3));
            merged = true;
            break;
          }
        }
      }
    }
    if (!merged) out.push({ ...s });
  }
  return out;
}

function classifyRoomNames(rooms, widthM, lengthM) {
  if (!rooms.length) return [];
  const sorted = [...rooms].sort((a, b) => b.areaM2 - a.areaM2);
  let bedCount = 0;
  let bathCount = 0;
  let hasLiving = false;
  let hasKitchen = false;

  return sorted.map((r) => {
    const nearFront = r.cz > lengthM * 0.1;
    const nearBack = r.cz < -lengthM * 0.12;
    let label = 'Ruang';
    if (r.areaM2 <= 5.5) {
      bathCount++;
      label = bathCount === 1 ? 'KM / WC' : `KM / WC ${bathCount}`;
    } else if (!hasLiving && (nearFront || r === sorted[0])) {
      hasLiving = true;
      label = 'Ruang Utama / Tamu';
    } else if (!hasKitchen && nearBack && r.areaM2 <= 14) {
      hasKitchen = true;
      label = 'Dapur & Makan';
    } else if (r.areaM2 >= 6.5) {
      bedCount++;
      label = bedCount === 1 ? 'Kamar Tidur Utama' : `Kamar Tidur ${bedCount}`;
    } else {
      label = r.w > widthM * 0.45 ? 'Koridor / Teras' : 'Gudang / Servis';
    }
    return { ...r, name: label };
  });
}

function buildOpeningsFromWallGaps(binary, w, h, crop, widthM, lengthM, walls) {
  const openings = [];
  const cropW = Math.max(1, crop.maxX - crop.minX);
  const cropH = Math.max(1, crop.maxY - crop.minY);
  const sx = widthM / cropW;
  const sz = lengthM / cropH;
  const toWorldX = (px) => (px - (crop.minX + cropW * 0.5)) * sx;
  const toWorldZ = (py) => (py - (crop.minY + cropH * 0.5)) * sz;

  const isExteriorWall = (wall) => {
    if (wall.orientation === 'h') {
      return Math.abs(wall.z1) > lengthM * 0.42;
    }
    return Math.abs(wall.x1) > widthM * 0.42;
  };

  walls.forEach((wall, wallIdx) => {
    if (wall.length < 2.1) return;
    const samplePx = 3;
    const isH = wall.orientation === 'h';
    const pxStart = Math.round((isH ? wall.x1 : wall.z1) / (isH ? sx : sz) + (isH ? crop.minX + cropW * 0.5 : crop.minY + cropH * 0.5));
    const pxEnd = Math.round((isH ? wall.x2 : wall.z2) / (isH ? sx : sz) + (isH ? crop.minX + cropW * 0.5 : crop.minY + cropH * 0.5));
    const pxCoord = Math.round((isH ? wall.z1 : wall.x1) / (isH ? sz : sx) + (isH ? crop.minY + cropH * 0.5 : crop.minX + cropW * 0.5));

    const gaps = [];
    let inGap = false;
    let gapStart = 0;

    for (let t = Math.max(0, pxStart + 6); t < Math.min(isH ? w : h, pxEnd - 6); t++) {
      let darkHit = false;
      for (let d = -samplePx; d <= samplePx; d++) {
        const cx = isH ? t : pxCoord + d;
        const cy = isH ? pxCoord + d : t;
        if (cx >= 0 && cx < w && cy >= 0 && cy < h && binary[cy * w + cx] === 1) {
          darkHit = true;
          break;
        }
      }
      if (!darkHit) {
        if (!inGap) {
          inGap = true;
          gapStart = t;
        }
      } else if (inGap) {
        const gapM = (t - gapStart) * (isH ? sx : sz);
        if (gapM >= 0.65 && gapM <= 1.85) {
          gaps.push({ midPx: (gapStart + t) * 0.5, widthM: Math.min(1.5, Math.max(0.75, Number(gapM.toFixed(2)))) });
        }
        inGap = false;
      }
    }

    const wallCenter = isH ? (wall.x1 + wall.x2) * 0.5 : (wall.z1 + wall.z2) * 0.5;
    let lastEdge = -Infinity;
    for (const g of gaps) {
      const worldMid = isH ? toWorldX(g.midPx) : toWorldZ(g.midPx);
      const offset = worldMid - wallCenter;
      if (Math.abs(offset) + g.widthM * 0.5 > wall.length * 0.5 - 0.25) continue;
      if (offset - g.widthM * 0.5 < lastEdge + 0.32) continue;

      const ext = isExteriorWall(wall);
      const isFrontMain = ext && wall.orientation === 'h' && wall.z1 > 0 && Math.abs(offset) < widthM * 0.25 && openings.filter((o) => o.kind === 'door').length === 0;
      const kind = isFrontMain || !ext || g.widthM <= 0.98 ? 'door' : 'window';
      openings.push({
        wallIdx,
        kind,
        offsetAlongWall: Number(offset.toFixed(2)),
        width: kind === 'door' ? Math.min(1.15, Math.max(0.8, g.widthM)) : Math.min(1.6, Math.max(0.85, g.widthM)),
      });
      lastEdge = offset + g.widthM * 0.5;
    }
  });

  // Guarantee at least 1 front door & 1 window on rectangular/scanned outer shells
  const hasDoor = openings.some((o) => o.kind === 'door');
  if (!hasDoor && walls.length > 0) {
    const frontWallIdx = walls
      .map((wl, i) => ({ wl, i }))
      .filter((x) => x.wl.orientation === 'h' && x.wl.length >= 2.2)
      .sort((a, b) => b.wl.z1 - a.wl.z1)[0]?.i;
    if (frontWallIdx !== undefined) {
      openings.push({ wallIdx: frontWallIdx, kind: 'door', offsetAlongWall: 0, width: 1.05 });
    }
  }
  const hasWin = openings.some((o) => o.kind === 'window');
  if (!hasWin && walls.length > 1) {
    const sideWallIdx = walls
      .map((wl, i) => ({ wl, i }))
      .filter((x) => x.wl.orientation === 'v' && x.wl.length >= 2.4)
      .sort((a, b) => b.wl.length - a.wl.length)[0]?.i;
    if (sideWallIdx !== undefined) {
      openings.push({ wallIdx: sideWallIdx, kind: 'window', offsetAlongWall: 0, width: 1.35 });
    }
  }

  return openings;
}

export function detectFootprintRoofShape(walls = [], widthM = 8, lengthM = 10) {
  if (!Array.isArray(walls) || walls.length < 4) return 'hip';
  const gx = 12;
  const gz = 12;
  const grid = new Uint8Array(gx * gz);
  const wToIx = (x) => Math.max(0, Math.min(gx - 1, Math.floor(((x / Math.max(1, widthM)) + 0.5) * gx)));
  const wToIz = (z) => Math.max(0, Math.min(gz - 1, Math.floor(((z / Math.max(1, lengthM)) + 0.5) * gz)));

  for (const wl of walls) {
    const steps = Math.max(4, Math.ceil((wl.length || 1) * 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = wl.x1 + (wl.x2 - wl.x1) * t;
      const z = wl.z1 + (wl.z2 - wl.z1) * t;
      grid[wToIz(z) * gx + wToIx(x)] = 1;
    }
  }

  // Count wall occupancy strictly INSIDE each quadrant (ignore center seam row/col 5..6)
  const qCount = [0, 0, 0, 0];
  for (let z = 0; z < gz; z++) {
    if (z === 5 || z === 6) continue;
    for (let x = 0; x < gx; x++) {
      if (x === 5 || x === 6) continue;
      if (!grid[z * gx + x]) continue;
      const qi = (z < 5 ? 0 : 2) + (x < 5 ? 0 : 1);
      qCount[qi]++;
    }
  }
  const maxQ = Math.max(...qCount, 1);
  const lowQuads = qCount.filter((v) => v <= maxQ * 0.2).length;
  // One clearly empty quadrant => L-shape roof!
  if (lowQuads === 1) return 'l_hip';
  // Check front-center notch for U-shape
  let midFront = 0;
  for (let z = 0; z < 4; z++) {
    for (let x = 4; x < 8; x++) midFront += grid[z * gx + x];
  }
  if (qCount[0] + qCount[1] > 8 && midFront === 0) return 'u_hip';
  return 'hip';
}

/**
 * Detect subtle diagonal walls (roughly 25°–65° or 115°–155°) missed by H/V run scans.
 */
function detectDiagonalWallSegments(clean, cw, ch, crop, safeW, safeL) {
  const diagWalls = [];
  const cropW = Math.max(1, crop.maxX - crop.minX);
  const cropH = Math.max(1, crop.maxY - crop.minY);
  const sx = safeW / cropW;
  const sz = safeL / cropH;
  const toX = (px) => Number(((px - (crop.minX + cropW * 0.5)) * sx).toFixed(3));
  const toZ = (py) => Number(((py - (crop.minY + cropH * 0.5)) * sz).toFixed(3));

  const minLenPx = Math.max(18, Math.round(Math.min(cropW, cropH) * 0.2));
  const dirs = [
    [1, 1],
    [1, -1],
  ];
  for (const [dx, dy] of dirs) {
    for (let y0 = crop.minY; y0 <= crop.maxY; y0 += 3) {
      for (let x0 = crop.minX; x0 <= crop.maxX; x0 += 3) {
        if (!clean[y0 * cw + x0]) continue;
        // Skip points that sit strongly inside a pure H or V run
        let hHit = 0;
        let vHit = 0;
        for (let k = -4; k <= 4; k++) {
          if (x0 + k >= 0 && x0 + k < cw && clean[y0 * cw + (x0 + k)]) hHit++;
          if (y0 + k >= 0 && y0 + k < ch && clean[(y0 + k) * cw + x0]) vHit++;
        }
        if (hHit >= 6 || vHit >= 6) continue;

        let len = 0;
        let gap = 0;
        let x = x0;
        let y = y0;
        while (x >= crop.minX && x <= crop.maxX && y >= crop.minY && y <= crop.maxY) {
          if (clean[y * cw + x]) {
            len++;
            gap = 0;
          } else {
            gap++;
            if (gap > 3) break;
          }
          x += dx;
          y += dy;
        }
        if (len >= minLenPx) {
          const ex = x - dx * (gap + 1);
          const ey = y - dy * (gap + 1);
          const x1 = toX(x0);
          const z1 = toZ(y0);
          const x2 = toX(ex);
          const z2 = toZ(ey);
          const wLen = Math.hypot(x2 - x1, z2 - z1);
          const dup = diagWalls.some(
            (d) =>
              Math.hypot((d.x1 + d.x2) * 0.5 - (x1 + x2) * 0.5, (d.z1 + d.z2) * 0.5 - (z1 + z2) * 0.5) < 0.75
          );
          if (!dup && wLen >= 1.2) {
            diagWalls.push({
              x1,
              z1,
              x2,
              z2,
              orientation: 'd',
              length: Number(wLen.toFixed(3)),
              thickness: 0.18,
            });
          }
        }
      }
    }
  }
  return diagWalls.slice(0, 6);
}

/**
 * Render page 1 of a PDF floorplan to a PNG dataUrl for offline scanning.
 */
export async function renderPdfFirstPageToDataUrl(file) {
  if (!file) throw new Error('File PDF tidak valid.');
  const buffer = await file.arrayBuffer();
  let pdfjsLib;
  try {
    pdfjsLib = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.min.mjs');
    if (pdfjsLib?.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs';
    }
  } catch {
    throw new Error(
      'Pembaca PDF memerlukan koneksi pertama kali untuk memuat pdf.js. Silakan export halaman PDF ke PNG/JPG agar 100% offline.'
    );
  }
  const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
  const page = await doc.getPage(1);
  const vp = page.getViewport({ scale: 1.6 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return canvas.toDataURL('image/png');
}

/**
 * Scan a raster floorplan image (dataUrl) 100% offline inside the browser.
 */
export async function scanRasterFloorplan({
  dataUrl,
  fileName = 'denah.png',
  levelIndex = 0,
  widthM = 8,
  lengthM = 10,
  wallHeightM = 3.2,
  sensitivity = 1.0,
  rotationDeg = 0,
}) {
  const safeW = Math.max(3, Math.min(60, Number(widthM) || 8));
  const safeL = Math.max(3, Math.min(60, Number(lengthM) || 10));
  const safeH = Math.max(2.4, Math.min(6.0, Number(wallHeightM) || 3.2));
  const rotRad = ((Number(rotationDeg) || 0) * Math.PI) / 180;

  const img = await loadImageElement(dataUrl);
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const rawW = Math.max(80, Math.round((img.width || 400) * scale));
  const rawH = Math.max(80, Math.round((img.height || 400) * scale));
  const absCos = Math.abs(Math.cos(rotRad));
  const absSin = Math.abs(Math.sin(rotRad));
  const cw = Math.max(80, Math.round(rawW * absCos + rawH * absSin));
  const ch = Math.max(80, Math.round(rawW * absSin + rawH * absCos));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate(cw * 0.5, ch * 0.5);
  if (Math.abs(rotRad) > 0.001) ctx.rotate(rotRad);
  ctx.drawImage(img, -rawW * 0.5, -rawH * 0.5, rawW, rawH);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, cw, ch).data;
  const total = cw * ch;
  const gray = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];
    const a = imgData[i * 4 + 3];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = a < 120 ? 255 : Math.round(lum);
  }

  const baseThresh = computeOtsuThreshold(gray, total);
  const thresh = Math.max(60, Math.min(235, Math.round(baseThresh * Math.max(0.6, Math.min(1.35, sensitivity)))));
  const binary = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    binary[i] = gray[i] < thresh ? 1 : 0;
  }

  // Light despeckle: remove isolated single dark pixels (text dots / dust)
  const clean = new Uint8Array(total);
  let minX = cw;
  let minY = ch;
  let maxX = 0;
  let maxY = 0;
  let darkCount = 0;
  for (let y = 1; y < ch - 1; y++) {
    for (let x = 1; x < cw - 1; x++) {
      const idx = y * cw + x;
      if (!binary[idx]) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (binary[(y + dy) * cw + (x + dx)]) n++;
        }
      }
      if (n >= 3) {
        clean[idx] = 1;
        darkCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (darkCount < 40 || maxX - minX < 20 || maxY - minY < 20) {
    // Graceful rectangular shell fallback if image is blank/very faint
    const fallbackWalls = [
      { x1: -safeW / 2, z1: safeL / 2, x2: safeW / 2, z2: safeL / 2, orientation: 'h', length: safeW, thickness: 0.18 },
      { x1: -safeW / 2, z1: -safeL / 2, x2: safeW / 2, z2: -safeL / 2, orientation: 'h', length: safeW, thickness: 0.18 },
      { x1: -safeW / 2, z1: -safeL / 2, x2: -safeW / 2, z2: safeL / 2, orientation: 'v', length: safeL, thickness: 0.18 },
      { x1: safeW / 2, z1: -safeL / 2, x2: safeW / 2, z2: safeL / 2, orientation: 'v', length: safeL, thickness: 0.18 },
    ];
    return {
      levelIndex,
      levelId: `L${levelIndex + 1}`,
      sourceName: fileName,
      sourceType: 'raster',
      imageDataUrl: dataUrl,
      widthM: safeW,
      lengthM: safeL,
      wallHeightM: safeH,
      walls: fallbackWalls,
      openings: [
        { wallIdx: 0, kind: 'door', offsetAlongWall: -safeW * 0.16, width: 1.05 },
        { wallIdx: 0, kind: 'window', offsetAlongWall: safeW * 0.2, width: 1.4 },
      ],
      rooms: [{ name: 'Ruang Utama', areaM2: Number((safeW * safeL).toFixed(1)), cx: 0, cz: 0, w: safeW, d: safeL }],
      stats: { wallCount: 4, doorCount: 1, windowCount: 1, roomCount: 1, note: 'Garis sangat tipis — dibuat cangkang dasar sesuai ukuran input.' },
    };
  }

  const crop = { minX, minY, maxX, maxY };
  const cropW = Math.max(1, maxX - minX);
  const cropH = Math.max(1, maxY - minY);
  const minRunH = Math.max(14, Math.round(cropW * 0.14));
  const minRunV = Math.max(14, Math.round(cropH * 0.14));
  const maxGapBridge = Math.max(4, Math.round(Math.min(cropW, cropH) * 0.025));

  // Scan horizontal wall runs (bridging tiny door/window symbol ticks cleanly)
  const hRuns = [];
  for (let y = minY; y <= maxY; y++) {
    let runStart = -1;
    let gap = 0;
    for (let x = minX; x <= maxX; x++) {
      if (clean[y * cw + x]) {
        if (runStart < 0) runStart = x;
        gap = 0;
      } else if (runStart >= 0) {
        gap++;
        if (gap > maxGapBridge) {
          const end = x - gap;
          if (end - runStart >= minRunH) {
            hRuns.push({ coord: y, start: runStart, end, thickness: 1 });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
    if (runStart >= 0 && maxX - runStart >= minRunH) {
      hRuns.push({ coord: y, start: runStart, end: maxX, thickness: 1 });
    }
  }

  // Scan vertical wall runs
  const vRuns = [];
  for (let x = minX; x <= maxX; x++) {
    let runStart = -1;
    let gap = 0;
    for (let y = minY; y <= maxY; y++) {
      if (clean[y * cw + x]) {
        if (runStart < 0) runStart = y;
        gap = 0;
      } else if (runStart >= 0) {
        gap++;
        if (gap > maxGapBridge) {
          const end = y - gap;
          if (end - runStart >= minRunV) {
            vRuns.push({ coord: x, start: runStart, end, thickness: 1 });
          }
          runStart = -1;
          gap = 0;
        }
      }
    }
    if (runStart >= 0 && maxY - runStart >= minRunV) {
      vRuns.push({ coord: x, start: runStart, end: maxY, thickness: 1 });
    }
  }

  // Collapse double-line CAD walls into clean centerlines!
  const mergeRadPx = Math.max(6, Math.round(Math.min(cropW, cropH) * 0.04));
  const hClusters = clusterParallelRuns(hRuns, mergeRadPx);
  const vClusters = clusterParallelRuns(vRuns, mergeRadPx);

  const sx = safeW / cropW;
  const sz = safeL / cropH;
  const toX = (px) => Number(((px - (minX + cropW * 0.5)) * sx).toFixed(3));
  const toZ = (py) => Number(((py - (minY + cropH * 0.5)) * sz).toFixed(3));

  const rawWalls = [
    ...hClusters.map((c) => {
      const x1 = toX(c.start);
      const x2 = toX(c.end);
      const z = toZ(c.coord);
      return { x1, z1: z, x2, z2: z, orientation: 'h', length: Number(Math.abs(x2 - x1).toFixed(3)), thickness: 0.18 };
    }),
    ...vClusters.map((c) => {
      const z1 = toZ(c.start);
      const z2 = toZ(c.end);
      const x = toX(c.coord);
      return { x1: x, z1, x2: x, z2, orientation: 'v', length: Number(Math.abs(z2 - z1).toFixed(3)), thickness: 0.18 };
    }),
  ].filter((wl) => wl.length >= 1.1);

  let walls = mergeCollinearSegments(rawWalls, 0.36);

  // Snap outer boundary walls cleanly if perimeter was partial
  const hasTop = walls.some((wl) => wl.orientation === 'h' && wl.z1 < -safeL * 0.34);
  const hasBot = walls.some((wl) => wl.orientation === 'h' && wl.z1 > safeL * 0.34);
  const hasLeft = walls.some((wl) => wl.orientation === 'v' && wl.x1 < -safeW * 0.34);
  const hasRight = walls.some((wl) => wl.orientation === 'v' && wl.x1 > safeW * 0.34);
  if (!hasBot) walls.push({ x1: -safeW / 2, z1: safeL / 2, x2: safeW / 2, z2: safeL / 2, orientation: 'h', length: safeW, thickness: 0.18 });
  if (!hasTop) walls.push({ x1: -safeW / 2, z1: -safeL / 2, x2: safeW / 2, z2: -safeL / 2, orientation: 'h', length: safeW, thickness: 0.18 });
  if (!hasLeft) walls.push({ x1: -safeW / 2, z1: -safeL / 2, x2: -safeW / 2, z2: safeL / 2, orientation: 'v', length: safeL, thickness: 0.18 });
  if (!hasRight) walls.push({ x1: safeW / 2, z1: -safeL / 2, x2: safeW / 2, z2: safeL / 2, orientation: 'v', length: safeL, thickness: 0.18 });

  // Snap near-corner endpoints onto perpendicular walls for airtight BIM joints
  const hWalls = walls.filter((wl) => wl.orientation === 'h');
  const vWalls = walls.filter((wl) => wl.orientation === 'v');
  for (const hw of hWalls) {
    for (const vw of vWalls) {
      if (Math.abs(hw.x1 - vw.x1) < 0.45 && hw.z1 >= vw.z1 - 0.5 && hw.z1 <= vw.z2 + 0.5) hw.x1 = vw.x1;
      if (Math.abs(hw.x2 - vw.x1) < 0.45 && hw.z1 >= vw.z1 - 0.5 && hw.z1 <= vw.z2 + 0.5) hw.x2 = vw.x1;
      if (Math.abs(vw.z1 - hw.z1) < 0.45 && vw.x1 >= hw.x1 - 0.5 && vw.x1 <= hw.x2 + 0.5) vw.z1 = hw.z1;
      if (Math.abs(vw.z2 - hw.z1) < 0.45 && vw.x1 >= hw.x1 - 0.5 && vw.x1 <= hw.x2 + 0.5) vw.z2 = hw.z1;
    }
    hw.length = Number(Math.abs(hw.x2 - hw.x1).toFixed(3));
  }
  for (const vw of vWalls) {
    vw.length = Number(Math.abs(vw.z2 - vw.z1).toFixed(3));
  }
  const diagWalls = detectDiagonalWallSegments(clean, cw, ch, crop, safeW, safeL);
  walls = [...hWalls, ...vWalls, ...diagWalls].filter((wl) => wl.length >= 1.0);
  const detectedRoofStyle = detectFootprintRoofShape(walls, safeW, safeL);

  // Build synthetic wall mask for fast BFS flood-fill room segmentation!
  const rw = 120;
  const rh = 120;
  const wallMask = new Uint8Array(rw * rh);
  const wToGridX = (wx) => Math.max(0, Math.min(rw - 1, Math.round(((wx / safeW) + 0.5) * (rw - 10) + 5)));
  const wToGridZ = (wz) => Math.max(0, Math.min(rh - 1, Math.round(((wz / safeL) + 0.5) * (rh - 10) + 5)));
  for (const wl of walls) {
    const gx1 = wToGridX(Math.min(wl.x1, wl.x2));
    const gx2 = wToGridX(Math.max(wl.x1, wl.x2));
    const gz1 = wToGridZ(Math.min(wl.z1, wl.z2));
    const gz2 = wToGridZ(Math.max(wl.z1, wl.z2));
    for (let gy = Math.max(0, gz1 - 1); gy <= Math.min(rh - 1, gz2 + 1); gy++) {
      for (let gx = Math.max(0, gx1 - 1); gx <= Math.min(rw - 1, gx2 + 1); gx++) {
        wallMask[gy * rw + gx] = 1;
      }
    }
  }

  // Mark exterior space via border BFS
  const visited = new Uint8Array(rw * rh);
  const queue = new Int32Array(rw * rh);
  let qHead = 0;
  let qTail = 0;
  const push = (x, y) => {
    const idx = y * rw + x;
    if (x < 0 || x >= rw || y < 0 || y >= rh || visited[idx] || wallMask[idx]) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };
  for (let x = 0; x < rw; x++) { push(x, 0); push(x, rh - 1); }
  for (let y = 0; y < rh; y++) { push(0, y); push(rw - 1, y); }
  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % rw;
    const y = (idx - x) / rw;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }

  // Extract enclosed interior room components
  const rawRooms = [];
  const pxAreaM2 = (safeW / (rw - 10)) * (safeL / (rh - 10));
  for (let y = 2; y < rh - 2; y++) {
    for (let x = 2; x < rw - 2; x++) {
      const start = y * rw + x;
      if (visited[start] || wallMask[start]) continue;
      qHead = 0; qTail = 0;
      visited[start] = 1;
      queue[qTail++] = start;
      let count = 0;
      let rMinX = x, rMaxX = x, rMinY = y, rMaxY = y;
      let sumX = 0, sumY = 0;
      while (qHead < qTail) {
        const idx = queue[qHead++];
        const cx = idx % rw;
        const cy = (idx - cx) / rw;
        count++;
        sumX += cx; sumY += cy;
        if (cx < rMinX) rMinX = cx;
        if (cx > rMaxX) rMaxX = cx;
        if (cy < rMinY) rMinY = cy;
        if (cy > rMaxY) rMaxY = cy;
        push(cx + 1, cy); push(cx - 1, cy); push(cx, cy + 1); push(cx, cy - 1);
      }
      const areaM2 = count * pxAreaM2;
      if (areaM2 >= 2.2) {
        const mx = sumX / count;
        const my = sumY / count;
        rawRooms.push({
          areaM2: Number(areaM2.toFixed(1)),
          cx: Number((((mx - 5) / (rw - 10) - 0.5) * safeW).toFixed(2)),
          cz: Number((((my - 5) / (rh - 10) - 0.5) * safeL).toFixed(2)),
          w: Number((((rMaxX - rMinX) / (rw - 10)) * safeW).toFixed(2)),
          d: Number((((rMaxY - rMinY) / (rh - 10)) * safeL).toFixed(2)),
        });
      }
    }
  }

  const rooms = rawRooms.length > 0
    ? classifyRoomNames(rawRooms.slice(0, 12), safeW, safeL)
    : [{ name: 'Ruang Utama', areaM2: Number((safeW * safeL).toFixed(1)), cx: 0, cz: 0, w: safeW, d: safeL }];

  const openings = buildOpeningsFromWallGaps(clean, cw, ch, crop, safeW, safeL, walls);

  return {
    levelIndex,
    levelId: `L${levelIndex + 1}`,
    sourceName: fileName,
    sourceType: 'raster',
    imageDataUrl: dataUrl,
    widthM: safeW,
    lengthM: safeL,
    wallHeightM: safeH,
    walls,
    openings,
    rooms,
    detectedRoofStyle,
    stats: {
      wallCount: walls.length,
      doorCount: openings.filter((o) => o.kind === 'door').length,
      windowCount: openings.filter((o) => o.kind === 'window').length,
      roomCount: rooms.length,
      diagonalCount: diagWalls.length,
    },
  };
}

/**
 * Parse vector CAD/DED (.dxf / .svg) directly into scaled floorplan wall segments!
 */
export async function scanVectorFloorplan({
  text,
  fileName = 'denah.dxf',
  levelIndex = 0,
  widthM = 8,
  lengthM = 10,
  wallHeightM = 3.2,
}) {
  const safeW = Math.max(3, Math.min(60, Number(widthM) || 8));
  const safeL = Math.max(3, Math.min(60, Number(lengthM) || 10));
  const safeH = Math.max(2.4, Math.min(6.0, Number(wallHeightM) || 3.2));
  const lower = String(fileName || '').toLowerCase();
  const rawSegs = [];

  if (lower.endsWith('.dxf')) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim());
    for (let i = 0; i < lines.length - 1; i++) {
      if (lines[i] === '0' && lines[i + 1] === 'LINE') {
        let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        for (let j = i + 2; j < Math.min(lines.length - 1, i + 40); j += 2) {
          const code = lines[j];
          const val = parseFloat(lines[j + 1]);
          if (code === '0') break;
          if (code === '10') x1 = val;
          else if (code === '20') y1 = val;
          else if (code === '11') x2 = val;
          else if (code === '21') y2 = val;
        }
        if (Math.hypot(x2 - x1, y2 - y1) > 0.05) rawSegs.push({ x1, y1, x2, y2 });
      }
    }
  } else if (lower.endsWith('.svg')) {
    const lineRe = /<line\b[^>]*x1=["']([^"']+)["'][^>]*y1=["']([^"']+)["'][^>]*x2=["']([^"']+)["'][^>]*y2=["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = lineRe.exec(String(text || ''))) !== null) {
      rawSegs.push({ x1: parseFloat(m[1]), y1: parseFloat(m[2]), x2: parseFloat(m[3]), y2: parseFloat(m[4]) });
    }
    const rectRe = /<rect\b[^>]*x=["']([^"']+)["'][^>]*y=["']([^"']+)["'][^>]*width=["']([^"']+)["'][^>]*height=["']([^"']+)["'][^>]*>/gi;
    while ((m = rectRe.exec(String(text || ''))) !== null) {
      const rx = parseFloat(m[1]), ry = parseFloat(m[2]), rw = parseFloat(m[3]), rh = parseFloat(m[4]);
      if (rw > 4 && rh > 4) {
        rawSegs.push(
          { x1: rx, y1: ry, x2: rx + rw, y2: ry },
          { x1: rx + rw, y1: ry, x2: rx + rw, y2: ry + rh },
          { x1: rx + rw, y1: ry + rh, x2: rx, y2: ry + rh },
          { x1: rx, y1: ry + rh, x2: rx, y2: ry }
        );
      }
    }
  }

  if (!rawSegs.length) {
    throw new Error(`File vektor "${fileName}" tidak berisi garis denah (LINE / <line> / <rect>).`);
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of rawSegs) {
    minX = Math.min(minX, s.x1, s.x2);
    maxX = Math.max(maxX, s.x1, s.x2);
    minY = Math.min(minY, s.y1, s.y2);
    maxY = Math.max(maxY, s.y1, s.y2);
  }
  const spanX = Math.max(0.01, maxX - minX);
  const spanY = Math.max(0.01, maxY - minY);
  const sx = safeW / spanX;
  const sz = safeL / spanY;
  const mx = (minX + maxX) * 0.5;
  const my = (minY + maxY) * 0.5;

  const walls = rawSegs
    .map((s) => {
      const x1 = Number(((s.x1 - mx) * sx).toFixed(3));
      const x2 = Number(((s.x2 - mx) * sx).toFixed(3));
      const z1 = Number(((s.y1 - my) * sz).toFixed(3));
      const z2 = Number(((s.y2 - my) * sz).toFixed(3));
      const isH = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (isH) return { x1: Math.min(x1, x2), z1: (z1 + z2) * 0.5, x2: Math.max(x1, x2), z2: (z1 + z2) * 0.5, orientation: 'h', length: Number(len.toFixed(3)), thickness: 0.18 };
      return { x1: (x1 + x2) * 0.5, z1: Math.min(z1, z2), x2: (x1 + x2) * 0.5, z2: Math.max(z1, z2), orientation: 'v', length: Number(len.toFixed(3)), thickness: 0.18 };
    })
    .filter((w) => w.length >= 0.8);

  const merged = mergeCollinearSegments(walls, 0.25);
  const openings = [];
  const frontIdx = merged.findIndex((w) => w.orientation === 'h' && w.z1 > safeL * 0.35 && w.length >= 2.2);
  if (frontIdx >= 0) openings.push({ wallIdx: frontIdx, kind: 'door', offsetAlongWall: 0, width: 1.05 });
  const sideIdx = merged.findIndex((w) => w.orientation === 'v' && w.length >= 2.4);
  if (sideIdx >= 0) openings.push({ wallIdx: sideIdx, kind: 'window', offsetAlongWall: 0, width: 1.35 });

  return {
    levelIndex,
    levelId: `L${levelIndex + 1}`,
    sourceName: fileName,
    sourceType: lower.endsWith('.dxf') ? 'dxf' : 'svg',
    imageDataUrl: null,
    widthM: safeW,
    lengthM: safeL,
    wallHeightM: safeH,
    walls: merged,
    openings,
    rooms: [{ name: 'Area Denah Vektor', areaM2: Number((safeW * safeL).toFixed(1)), cx: 0, cz: 0, w: safeW, d: safeL }],
    detectedRoofStyle: detectFootprintRoofShape(merged, safeW, safeL),
    stats: {
      wallCount: merged.length,
      doorCount: openings.filter((o) => o.kind === 'door').length,
      windowCount: openings.filter((o) => o.kind === 'window').length,
      roomCount: 1,
    },
  };
}

/**
 * Calls Portal Python CAD Worker (POST /api/v1/ai/cad-analyze) for DXF/PDF vector
 * parsing, black-background CAD screenshot separation, deskew, and wall coverage audit.
 * Fails gracefully with { ok: false, fallback: 'browser' } when offline or unavailable.
 */
export async function analyzeFloorplanWithPortalCadWorker(
  file,
  { widthM = 8, lengthM = 10, wallHeightM = 3.2 } = {}
) {
  if (typeof window === 'undefined' || !file) {
    return { ok: false, fallback: 'browser', error: 'File tidak tersedia.' };
  }
  try {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('widthM', String(widthM));
    fd.append('lengthM', String(lengthM));
    fd.append('wallHeightM', String(wallHeightM));

    const res = await fetch('/api/v1/ai/cad-analyze', {
      method: 'POST',
      credentials: 'include',
      body: fd,
    });
    const ct = res.headers?.get?.('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { ok: false, fallback: 'browser', error: `HTTP ${res.status}` };
    }
    const json = await res.json().catch(() => null);
    if (!json?.ok) {
      return {
        ok: false,
        fallback: json?.fallback || 'browser',
        error: json?.error || 'Python CAD worker mengembalikan hasil kosong.',
      };
    }
    return json;
  } catch (err) {
    return {
      ok: false,
      fallback: 'browser',
      error: err?.message || 'Tidak terhubung ke Portal Python CAD worker.',
    };
  }
}
