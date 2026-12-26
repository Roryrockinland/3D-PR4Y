/**
 * Mesin Proyeksi Ortografis 2D Otomatis (Tampak Depan, Belakang, Samping Kiri/Kanan, Potongan A-A & B-B)
 * Dilengkapi penanda elevasi lantai (+0.00, +3.50, dak, atap, pondasi) & ekspor DXF.
 */

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtElev(v) {
  const n = Number(v) || 0;
  if (Math.abs(n) < 0.005) return '±0.00';
  return (n > 0 ? '+' : '') + n.toFixed(2);
}

export const DRAWING_VIEW_TYPES = [
  { id: 'front', label: 'Tampak Depan', code: 'TP-01', axis: 'x', sign: 1, isSection: false },
  { id: 'back', label: 'Tampak Belakang', code: 'TP-02', axis: 'x', sign: -1, isSection: false },
  { id: 'left', label: 'Tampak Samping Kiri', code: 'TP-03', axis: 'z', sign: 1, isSection: false },
  { id: 'right', label: 'Tampak Samping Kanan', code: 'TP-04', axis: 'z', sign: -1, isSection: false },
  { id: 'sectionA', label: 'Potongan A-A (Memanjang)', code: 'PT-01', axis: 'x', sign: 1, isSection: true },
  { id: 'sectionB', label: 'Potongan B-B (Melintang)', code: 'PT-02', axis: 'z', sign: 1, isSection: true },
];

export function computeProjectedPrimitives(elements = [], levels = [], viewType = 'front') {
  const def = DRAWING_VIEW_TYPES.find((v) => v.id === viewType) || DRAWING_VIEW_TYPES[0];
  const rects = [];
  let minH = Infinity;
  let maxH = -Infinity;
  let minY = -0.6;
  let maxY = 4.5;

  for (const el of elements) {
    if (el.type === 'room') continue;
    const [w, h, d] = el.dimensions || [1, 1, 1];
    const [px, py, pz] = el.position || [0, 0, 0];
    const rotY = Math.abs(el.rotation?.[1] || 0);
    const rotated90 = Math.abs((rotY % Math.PI) - Math.PI / 2) < 0.35;
    const spanX = rotated90 ? d : w;
    const spanZ = rotated90 ? w : d;

    const hCenter = def.axis === 'x' ? px * def.sign : pz * def.sign;
    const hSpan = def.axis === 'x' ? spanX : spanZ;
    const depthVal = def.axis === 'x' ? pz * def.sign : px * def.sign;

    const x0 = hCenter - hSpan / 2;
    const x1 = hCenter + hSpan / 2;
    const y0 = py - h / 2;
    const y1 = py + h / 2;

    if (x0 < minH) minH = x0;
    if (x1 > maxH) maxH = x1;
    if (y0 < minY) minY = y0;
    if (y1 > maxY) maxY = y1;

    rects.push({
      id: el.id,
      type: el.type,
      name: el.name || el.type,
      x0,
      x1,
      y0,
      y1,
      depth: depthVal,
      roofStyle: el.roofStyle || 'hip',
      isCut: def.isSection && Math.abs(depthVal) < 2.2,
    });
  }

  if (!Number.isFinite(minH)) {
    minH = -4;
    maxH = 4;
  }

  rects.sort((a, b) => a.depth - b.depth);

  // Kumpulkan elevasi lantai + pondasi + puncak atap
  const elevMarkers = [
    { label: 'Pondasi', y: Number(minY.toFixed(2)) },
    ...levels.map((l) => ({ label: l.name || l.id, y: Number((l.elevation || 0).toFixed(2)) })),
    { label: 'Puncak Atap', y: Number(maxY.toFixed(2)) },
  ];

  return {
    def,
    rects,
    bounds: { minH, maxH, minY, maxY, spanH: Math.max(2, maxH - minH), spanY: Math.max(3, maxY - minY) },
    elevMarkers,
  };
}

export function buildOrthographicSheetSVG({
  elements = [],
  levels = [],
  viewType = 'front',
  paperSize = 'A3',
  scaleDenom = 100,
  companyName = '3D-PR4Y Commercial BIM Studio',
  projectName = 'Proyek Bangunan BIM',
}) {
  const { def, rects, bounds, elevMarkers } = computeProjectedPrimitives(elements, levels, viewType);
  const sheetW = paperSize === 'A4' ? 297 : 420;
  const sheetH = paperSize === 'A4' ? 210 : 297;
  const titleW = paperSize === 'A4' ? 56 : 68;
  const drawX = 16;
  const drawY = 12;
  const drawW = sheetW - titleW - 26;
  const drawH = sheetH - 24;

  // Skala 1:50 = 20 mm/m, 1:100 = 10 mm/m; auto-fit jika melebihi bidang kertas
  const targetMmPerM = 1000 / Math.max(25, Number(scaleDenom) || 100);
  const fitMmPerM = Math.min((drawW - 36) / (bounds.spanH + 2), (drawH - 30) / (bounds.spanY + 1.5));
  const mmPerM = Math.min(targetMmPerM, fitMmPerM);

  const cxPaper = drawX + drawW / 2;
  const groundPaperY = drawY + drawH - 28;
  const midH = (bounds.minH + bounds.maxH) / 2;

  const toX = (hVal) => cxPaper + (hVal - midH) * mmPerM;
  const toY = (yVal) => groundPaperY - yVal * mmPerM;

  const shapesSvg = rects
    .map((r) => {
      const px = toX(r.x0);
      const pw = Math.max(0.6, (r.x1 - r.x0) * mmPerM);
      const pyTop = toY(r.y1);
      const pyBot = toY(r.y0);
      const ph = Math.max(0.5, pyBot - pyTop);

      if (r.type === 'roof' || r.type === 'sengRoof') {
        const xm = px + pw / 2;
        if (r.roofStyle === 'shed') {
          return '<polygon points="' + px.toFixed(2) + ',' + pyBot.toFixed(2) + ' ' + px.toFixed(2) + ',' + pyTop.toFixed(2) + ' ' + (px + pw).toFixed(2) + ',' + (pyBot - ph * 0.25).toFixed(2) + ' ' + (px + pw).toFixed(2) + ',' + pyBot.toFixed(2) + '" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.45" />';
        }
        return '<polygon points="' + px.toFixed(2) + ',' + pyBot.toFixed(2) + ' ' + xm.toFixed(2) + ',' + pyTop.toFixed(2) + ' ' + (px + pw).toFixed(2) + ',' + pyBot.toFixed(2) + '" fill="#fee2e2" stroke="#7f1d1d" stroke-width="0.48" />';
      }
      if (r.type === 'window') {
        return '<rect x="' + px.toFixed(2) + '" y="' + pyTop.toFixed(2) + '" width="' + pw.toFixed(2) + '" height="' + ph.toFixed(2) + '" fill="#bae6fd" stroke="#0369a1" stroke-width="0.32" />';
      }
      if (r.type === 'door') {
        return '<rect x="' + px.toFixed(2) + '" y="' + pyTop.toFixed(2) + '" width="' + pw.toFixed(2) + '" height="' + ph.toFixed(2) + '" fill="#fde68a" stroke="#78350f" stroke-width="0.35" />';
      }
      if (r.type === 'foundation' || r.type === 'floor' || r.type === 'beam') {
        return '<rect x="' + px.toFixed(2) + '" y="' + pyTop.toFixed(2) + '" width="' + pw.toFixed(2) + '" height="' + ph.toFixed(2) + '" fill="url(#secConcrete)" stroke="#0f172a" stroke-width="0.38" />';
      }
      const fill = def.isSection && r.isCut ? 'url(#secWallHatch)' : '#f8fafc';
      return '<rect x="' + px.toFixed(2) + '" y="' + pyTop.toFixed(2) + '" width="' + pw.toFixed(2) + '" height="' + ph.toFixed(2) + '" fill="' + fill + '" stroke="#0f172a" stroke-width="0.35" />';
    })
    .join('\n');

  // Elevasi horizontal & penanda angka (+0.00, +3.50, Atap, Pondasi)
  const elevSvg = elevMarkers
    .map((ev) => {
      const ey = toY(ev.y);
      return (
        '<line x1="' + (drawX + 6).toFixed(2) + '" y1="' + ey.toFixed(2) + '" x2="' + (drawX + drawW - 6).toFixed(2) + '" y2="' + ey.toFixed(2) + '" stroke="#94a3b8" stroke-width="0.2" stroke-dasharray="2.5 1.5" />' +
        '<text x="' + (drawX + drawW - 8).toFixed(2) + '" y="' + (ey - 1.0).toFixed(2) + '" text-anchor="end" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="#0f172a">' + escXml(fmtElev(ev.y)) + ' m (' + escXml(ev.label.slice(0, 18)) + ')</text>'
      );
    })
    .join('\n');

  const tbX = sheetW - titleW - 8;
  const today = new Date().toLocaleDateString('id-ID');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheetW} ${sheetH}" width="${sheetW}mm" height="${sheetH}mm" style="background:#ffffff;display:block;">
  <defs>
    <pattern id="secWallHatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="2.4" stroke="#334155" stroke-width="0.35" />
    </pattern>
    <pattern id="secConcrete" width="3" height="3" patternUnits="userSpaceOnUse">
      <circle cx="0.9" cy="0.9" r="0.3" fill="#334155" />
      <polygon points="1.8,2.4 2.5,2.4 2.1,1.6" fill="#64748b" />
    </pattern>
    <clipPath id="orthoClip">
      <rect x="${drawX}" y="${drawY}" width="${drawW}" height="${drawH}" />
    </clipPath>
  </defs>

  <rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="#ffffff" />
  <rect x="12" y="8" width="${sheetW - 20}" height="${sheetH - 16}" fill="none" stroke="#0f172a" stroke-width="0.65" />
  <rect x="${drawX}" y="${drawY}" width="${drawW}" height="${drawH}" fill="none" stroke="#475569" stroke-width="0.25" />

  <g clip-path="url(#orthoClip)">
    <text x="${drawX + 6}" y="${drawY + 9}" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">${escXml(def.label.toUpperCase())} — SKALA 1 : ${scaleDenom}</text>
    <line x1="${drawX + 6}" y1="${drawY + 11}" x2="${drawX + 120}" y2="${drawY + 11}" stroke="#0f172a" stroke-width="0.4" />
    <line x1="${drawX + 6}" y1="${groundPaperY.toFixed(2)}" x2="${drawX + drawW - 6}" y2="${groundPaperY.toFixed(2)}" stroke="#0f172a" stroke-width="0.7" />
    ${shapesSvg}
    ${elevSvg}
  </g>

  <!-- TITLE BLOCK KOP PERUSAHAAN -->
  <g font-family="Arial, sans-serif" fill="#0f172a">
    <rect x="${tbX}" y="8" width="${titleW}" height="${sheetH - 16}" fill="#f8fafc" stroke="#0f172a" stroke-width="0.55" />
    <rect x="${tbX}" y="8" width="${titleW}" height="24" fill="#0f172a" />
    <text x="${tbX + titleW / 2}" y="17" text-anchor="middle" fill="#38bdf8" font-size="3.6" font-weight="bold">${escXml(companyName.slice(0, 26))}</text>
    <text x="${tbX + titleW / 2}" y="23" text-anchor="middle" fill="#e2e8f0" font-size="2.3">FOR CONSTRUCTION • 3D-PR4Y BIM</text>
    <text x="${tbX + titleW / 2}" y="28" text-anchor="middle" fill="#94a3b8" font-size="2.0">KERTAS ${paperSize} LANDSCAPE</text>

    <!-- Arah Utara -->
    <g transform="translate(${tbX + titleW - 12}, 44)">
      <circle cx="0" cy="0" r="6" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <polygon points="0,-5 2.5,3 0,1" fill="#0f172a" />
      <text x="0" y="-7.5" text-anchor="middle" font-size="2.8" font-weight="bold">U</text>
    </g>

    <text x="${tbX + 3}" y="41" font-size="2.2" font-weight="bold" fill="#64748b">PROYEK:</text>
    <text x="${tbX + 3}" y="46" font-size="3.1" font-weight="bold">${escXml(projectName.slice(0, 22))}</text>

    <line x1="${tbX}" y1="60" x2="${tbX + titleW}" y2="60" stroke="#0f172a" stroke-width="0.35" />
    <text x="${tbX + 3}" y="66" font-size="2.2" font-weight="bold" fill="#64748b">JUDUL GAMBAR:</text>
    <text x="${tbX + 3}" y="72" font-size="3.2" font-weight="bold">${escXml(def.label)}</text>
    <text x="${tbX + 3}" y="79" font-size="2.5" font-weight="bold">SKALA: 1 : ${scaleDenom}</text>
    <text x="${tbX + 3}" y="85" font-size="2.3" fill="#475569">TANGGAL: ${escXml(today)}</text>

    <rect x="${tbX}" y="${sheetH - 34}" width="${titleW}" height="26" fill="#0f172a" />
    <text x="${tbX + titleW / 2}" y="${sheetH - 18}" text-anchor="middle" fill="#38bdf8" font-size="8.5" font-weight="bold">${escXml(def.code)}</text>
  </g>
</svg>`;
}

export function exportOrthographicViewToDXF(elements = [], levels = [], viewType = 'front') {
  const { def, rects } = computeProjectedPrimitives(elements, levels, viewType);
  const dxf = ['0', 'SECTION', '2', 'ENTITIES'];

  const addLine = (x1, y1, x2, y2, layer) => {
    dxf.push('0', 'LINE', '8', layer, '10', x1.toFixed(4), '20', y1.toFixed(4), '30', '0', '11', x2.toFixed(4), '21', y2.toFixed(4), '31', '0');
  };

  for (const r of rects) {
    const lyr = 'PR4Y_' + String(r.type || 'EL').toUpperCase();
    addLine(r.x0, r.y0, r.x1, r.y0, lyr);
    addLine(r.x1, r.y0, r.x1, r.y1, lyr);
    addLine(r.x1, r.y1, r.x0, r.y1, lyr);
    addLine(r.x0, r.y1, r.x0, r.y0, lyr);
  }

  dxf.push('0', 'ENDSEC', '0', 'EOF');
  const blob = new Blob([dxf.join('\n')], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '3D-PR4Y-' + def.code + '-' + def.id + '.dxf';
  a.click();
  URL.revokeObjectURL(url);
}
