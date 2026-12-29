import { getElementWorldTransform } from '../engine/wallGeometry';
import { getRoofLocalCorners, computeRoofRidgeLocalPoints, ROOF_STYLES_META, ROOF_ADDONS_META } from '../engine/roofGeometry';
import { getElementWorldCorners } from '../engine/elementHandles';
import { isStairVisibleOnLevel } from '../engine/stairGeometry';
import { isCurvedWall, sampleWallCurvePoints } from '../engine/curvedWallGeometry';
import { getWallFootprintWorld2D } from '../engine/wallGeometry';
import { isGlassWall, getGlassWallParams } from '../engine/glassWallGeometry';
import { hasWallTopRailing, getWallRailingParams } from '../engine/wallRailingGeometry';
import { encodePr4yProjectBase64, PR4Y_EMBED_START, PR4Y_EMBED_END } from './projectEmbedCodec';
import { generateRABSummary } from './rabCalculator';
import { buildAllCivilColorSpecs } from './a3ColorSpecEngine';
import { buildAutoElectricityCables } from '../engine/mepPropertyCatalog';
import {
  getFloorLabelWorldRect,
  computeFloorLabelDistances,
  computeLevelReferenceWallTopY,
  formatFloorLabelSummary,
} from '../engine/floorLabelEngine';

export const A3_SHEET_DEFINITIONS = [
  { id: 'ARS-01', code: 'ARS-01', title: 'SITE PLAN & DENAH HALAMAN', subtitle: 'Tata Letak Kavling, GSB, KDB, Jalan & Area Hijau', scaleDefault: '1 : 150' },
  { id: 'ARS-02', code: 'ARS-02', title: 'DENAH LANTAI (FLOOR PLAN)', subtitle: 'Grid As Struktur, Dimensi 3 Lapis, Ruang & Garis Potongan', scaleDefault: '1 : 100' },
  { id: 'ARS-03', code: 'ARS-03', title: 'TAMPAK BANGUNAN (4 ELEVASI)', subtitle: 'Tampak Depan, Belakang, Samping Kiri & Samping Kanan', scaleDefault: '1 : 100' },
  { id: 'ARS-04', code: 'ARS-04', title: 'POTONGAN BANGUNAN (A-A & B-B)', subtitle: 'Potongan Memanjang & Melintang, Elevasi & Struktur Atap', scaleDefault: '1 : 100' },
  { id: 'STR-01', code: 'STR-01', title: 'RENCANA PONDASI, KOLOM & BALOK', subtitle: 'Denah Struktur, Grid As, Mutu Beton & Jadwal Struktur', scaleDefault: '1 : 100' },
  { id: 'ARS-05', code: 'ARS-05', title: 'RENCANA ATAP & KEMIRINGAN', subtitle: 'Bubungan, Jurai, Arah Aliran Air, Pitch & Aksesori Atap', scaleDefault: '1 : 100' },
  { id: 'ARS-06', code: 'ARS-06', title: 'RENCANA & DETAIL KUSEN PINTU/JENDELA', subtitle: 'Tampak Depan Tiap Tipe Bukaan & Tabel Jadwal Kusen', scaleDefault: '1 : 50' },
  { id: 'MEP-01', code: 'MEP-01', title: 'RENCANA MEP, LISTRIK & REKAPITULASI RAB', subtitle: 'Jalur Pipa Plumbing/PVC, Listrik ELECTRICITY, Clash & Biaya', scaleDefault: '1 : 100' },
  { id: 'ARS-07', code: 'ARS-07', title: 'SPESIFIKASI WARNA 3D, MATERIAL & TABEL UKUR', subtitle: 'Penjabaran Lengkap Warna & Material Tiap Objek + Instruksi Civil Engineering', scaleDefault: 'N.T.S' },
];

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDim(meters, unit = 'mm') {
  const val = Math.abs(Number(meters) || 0);
  if (unit === 'mm') return `${Math.round(val * 1000)}`;
  if (unit === 'cm') return `${Math.round(val * 100)}`;
  return `${val.toFixed(2)}`;
}

function fmtElev(meters) {
  const v = Number(meters) || 0;
  if (Math.abs(v) < 0.005) return '±0.00';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

function getModelBounds(elements) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minY = 0;
  let maxY = 4.5;

  const nonHosted = elements.filter((e) => !e.hostId);
  for (const el of nonHosted) {
    const wc = getElementWorldCorners(el);
    for (const p of wc) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const botY = el.position[1] - el.dimensions[1] / 2;
    const topY = el.position[1] + el.dimensions[1] / 2;
    if (botY < minY) minY = botY;
    if (topY > maxY) maxY = topY;
  }

  if (!Number.isFinite(minX)) {
    return { minX: -5, maxX: 5, minZ: -4, maxZ: 4, minY: -0.6, maxY: 5.5, w: 10, d: 8, cx: 0, cz: 0 };
  }
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    minY: Math.min(-0.6, minY),
    maxY: Math.max(4.5, maxY),
    w: Math.max(2, maxX - minX),
    d: Math.max(2, maxZ - minZ),
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
  };
}

/**
 * Menghitung garis As Grid Struktur (X -> A, B, C... & Z -> 1, 2, 3...) dari dinding & kolom aktual.
 */
function extractStructuralGrid(elements, bounds) {
  const xCoords = [];
  const zCoords = [];

  const pushUnique = (arr, v, tol = 0.45) => {
    const rounded = Number(v.toFixed(2));
    if (!arr.some((x) => Math.abs(x - rounded) < tol)) arr.push(rounded);
  };

  for (const el of elements) {
    if (el.type === 'column') {
      pushUnique(xCoords, el.position[0]);
      pushUnique(zCoords, el.position[2]);
    } else if (el.type === 'wall') {
      const rot = Math.abs(el.rotation?.[1] || 0) % Math.PI;
      if (rot < 0.25 || Math.abs(rot - Math.PI) < 0.25) {
        pushUnique(zCoords, el.position[2]);
        pushUnique(xCoords, el.position[0] - el.dimensions[0] / 2);
        pushUnique(xCoords, el.position[0] + el.dimensions[0] / 2);
      } else if (Math.abs(rot - Math.PI / 2) < 0.25) {
        pushUnique(xCoords, el.position[0]);
        pushUnique(zCoords, el.position[2] - el.dimensions[0] / 2);
        pushUnique(zCoords, el.position[2] + el.dimensions[0] / 2);
      }
    }
  }

  if (xCoords.length < 2) {
    xCoords.push(bounds.minX, bounds.maxX);
  }
  if (zCoords.length < 2) {
    zCoords.push(bounds.minZ, bounds.maxZ);
  }

  xCoords.sort((a, b) => a - b);
  zCoords.sort((a, b) => a - b);

  return {
    xAxes: xCoords.map((v, idx) => ({ label: String.fromCharCode(65 + (idx % 26)), val: v })),
    zAxes: zCoords.map((v, idx) => ({ label: String(idx + 1), val: v })),
  };
}

/**
 * Helper menggambar garis dimensi arsitektur dengan tick 45° (gaya DED Arsitek)
 */
function svgDimLine(x1, y1, x2, y2, text, vertical = false, color = '#1e293b', fontSize = 2.6) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const tick = 1.1;
  const tx = vertical ? mx - 1.5 : mx;
  const ty = vertical ? my : my - 1.1;
  const rotAttr = vertical ? ` transform="rotate(-90 ${tx.toFixed(2)} ${ty.toFixed(2)})"` : '';

  return `
    <g stroke="${color}" stroke-width="0.22" fill="none">
      <line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" />
      <line x1="${(x1 - tick).toFixed(2)}" y1="${(y1 + tick).toFixed(2)}" x2="${(x1 + tick).toFixed(2)}" y2="${(y1 - tick).toFixed(2)}" stroke-width="0.35" />
      <line x1="${(x2 - tick).toFixed(2)}" y1="${(y2 + tick).toFixed(2)}" x2="${(x2 + tick).toFixed(2)}" y2="${(y2 - tick).toFixed(2)}" stroke-width="0.35" />
      <text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}"${rotAttr} text-anchor="middle" fill="${color}" stroke="none" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="600">${escXml(text)}</text>
    </g>`;
}

function svgNorthArrow(cx, cy, r = 6) {
  return `
    <g transform="translate(${cx}, ${cy})">
      <circle cx="0" cy="0" r="${r}" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <polygon points="0,${-r + 0.8} ${r * 0.42},${r * 0.55} 0,${r * 0.22}" fill="#0f172a" />
      <polygon points="0,${-r + 0.8} ${-r * 0.42},${r * 0.55} 0,${r * 0.22}" fill="#ffffff" stroke="#0f172a" stroke-width="0.25" />
      <text x="0" y="${-r - 1.4}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.2" font-weight="bold" fill="#0f172a">U</text>
    </g>`;
}

/**
 * Kop Gambar / Etiket Arsitektur Standar Kertas A3 Landscape (420mm x 297mm)
 * Margin kiri 20mm (binding), margin luar 10mm, panel Kop di kanan x=344..410 (lebar 66mm).
 */

/**
 * Merender seluruh garis Measure Distance (M1, M2, ...) yang dibuat pengguna di 3D/2D ke Denah DED A3!
 */
function renderMeasurementsPlanSvg(measurements = [], tr, unit = 'mm', isGrayscale = true, activeLevel = null) {
  if (!Array.isArray(measurements) || measurements.length === 0) return '';
  const list = activeLevel
    ? measurements.filter((m) => !m.levelId || m.levelId === activeLevel)
    : measurements;
  if (list.length === 0) return '';

  const lineCol = isGrayscale ? '#000000' : '#b45309';
  const fillBg = isGrayscale ? '#ffffff' : '#fef3c7';
  const tagBg = isGrayscale ? '#111827' : '#b45309';

  return list
    .map((m) => {
      const x1 = tr.toX(m.start[0]);
      const y1 = tr.toY(m.start[2]);
      const x2 = tr.toX(m.end[0]);
      const y2 = tr.toY(m.end[2]);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenMm = Math.hypot(dx, dy);
      if (lenMm < 0.8) return '';
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const nx = (-dy / lenMm) * 2.2;
      const ny = (dx / lenMm) * 2.2;
      const dimVal = fmtDim(m.horizontalDist ?? m.distance, unit);
      const labelTxt = `${m.code}: ${dimVal}${unit === 'm' ? 'm' : ''}${m.note ? ` ${m.note.slice(0, 10)}` : ''}`;
      const pillW = Math.max(15, labelTxt.length * 1.48 + 3.5);

      return `
        <g>
          <line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${lineCol}" stroke-width="0.45" stroke-dasharray="2.2 0.9" />
          <line x1="${(x1 - nx).toFixed(2)}" y1="${(y1 - ny).toFixed(2)}" x2="${(x1 + nx).toFixed(2)}" y2="${(y1 + ny).toFixed(2)}" stroke="${lineCol}" stroke-width="0.45" />
          <line x1="${(x2 - nx).toFixed(2)}" y1="${(y2 - ny).toFixed(2)}" x2="${(x2 + nx).toFixed(2)}" y2="${(y2 + ny).toFixed(2)}" stroke="${lineCol}" stroke-width="0.45" />
          <circle cx="${x1.toFixed(2)}" cy="${y1.toFixed(2)}" r="1.05" fill="${tagBg}" />
          <circle cx="${x2.toFixed(2)}" cy="${y2.toFixed(2)}" r="1.05" fill="${tagBg}" />
          <rect x="${(mx - pillW / 2).toFixed(2)}" y="${(my - 4.4).toFixed(2)}" width="${pillW.toFixed(2)}" height="3.8" rx="0.7" fill="${fillBg}" stroke="${lineCol}" stroke-width="0.3" />
          <text x="${mx.toFixed(2)}" y="${(my - 1.7).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.15" font-weight="bold" fill="${lineCol}">${escXml(labelTxt)}</text>
        </g>`;
    })
    .join('\n');
}

/**
 * Memproyeksikan garis Measure Distance (M1, M2, ...) ke panel Tampak (ARS-03) atau Potongan (ARS-04).
 */
function renderMeasurementsElevationSvg(measurements = [], projectH, projectY, unit = 'mm', isGrayscale = true) {
  if (!Array.isArray(measurements) || measurements.length === 0) return '';
  const col = isGrayscale ? '#111827' : '#b45309';
  const bg = isGrayscale ? '#ffffff' : '#fef3c7';

  return measurements
    .map((m) => {
      const x1 = projectH(m.start[0], m.start[2]);
      const y1 = projectY(m.start[1]);
      const x2 = projectH(m.end[0], m.end[2]);
      const y2 = projectY(m.end[1]);
      if (Math.hypot(x2 - x1, y2 - y1) < 2.2) return '';
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const txt = `${m.code}: ${fmtDim(m.distance, unit)}`;
      const pw = Math.max(12, txt.length * 1.4 + 2.6);
      return `
        <g>
          <line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${col}" stroke-width="0.38" stroke-dasharray="1.8 0.8" />
          <circle cx="${x1.toFixed(2)}" cy="${y1.toFixed(2)}" r="0.9" fill="${col}" />
          <circle cx="${x2.toFixed(2)}" cy="${y2.toFixed(2)}" r="0.9" fill="${col}" />
          <rect x="${(mx - pw / 2).toFixed(2)}" y="${(my - 3.6).toFixed(2)}" width="${pw.toFixed(2)}" height="3.2" rx="0.5" fill="${bg}" stroke="${col}" stroke-width="0.24" />
          <text x="${mx.toFixed(2)}" y="${(my - 1.3).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="1.95" font-weight="bold" fill="${col}">${escXml(txt)}</text>
        </g>`;
    })
    .join('\n');
}

function buildA3FrameAndTitleBlock(sheetMeta, pageIndex, totalPages, meta, scaleLabel, innerContent) {
  const today = meta.date || new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const unitLabel = meta.unit === 'mm' ? 'MILIMETER (mm)' : meta.unit === 'cm' ? 'SENTIMETER (cm)' : 'METER (m)';
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const hdrBg = isGray ? '#111827' : '#0f172a';
  const hdrAccent = isGray ? '#ffffff' : '#38bdf8';
  const titleBoxBg = isGray ? '#f3f4f6' : '#eff6ff';
  const titleLblCol = isGray ? '#111827' : '#1d4ed8';
  const modeTag = isGray ? 'MONOKROM / GRAYSCALE (STANDAR PLOT CAD)' : 'BERWARNA (PRESENTASI ARSITEKTUR)';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="420mm" height="297mm" style="background:#ffffff;display:block;">
  <defs>
    <pattern id="hatchWall" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="2.2" stroke="#475569" stroke-width="0.35" />
    </pattern>
    <pattern id="hatchEarth" width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="3.5" stroke="#94a3b8" stroke-width="0.25" />
      <line x1="0" y1="0" x2="3.5" y2="0" stroke="#94a3b8" stroke-width="0.18" />
    </pattern>
    <pattern id="hatchGarden" width="4" height="4" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="0.35" fill="#15803d" opacity="0.45" />
      <circle cx="3.1" cy="2.9" r="0.3" fill="#16a34a" opacity="0.45" />
    </pattern>
    <pattern id="hatchConcrete" width="3" height="3" patternUnits="userSpaceOnUse">
      <circle cx="0.8" cy="0.8" r="0.25" fill="#334155" />
      <polygon points="1.8,2.4 2.4,2.4 2.1,1.7" fill="#64748b" />
    </pattern>
    <clipPath id="drawAreaClip">
      <rect x="21" y="11" width="321" height="275" />
    </clipPath>
    <filter id="cadGrayscale">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="linear" slope="1.06" intercept="-0.03" />
        <feFuncG type="linear" slope="1.06" intercept="-0.03" />
        <feFuncB type="linear" slope="1.06" intercept="-0.03" />
      </feComponentTransfer>
    </filter>
  </defs>

  <!-- Kertas A3 Putih & Garis Tepi Standar SNI/ISO -->
  <rect x="0" y="0" width="420" height="297" fill="#ffffff" />
  <!-- Garis lipat/binding kiri (20mm) dan garis tepi utama (10mm) -->
  <rect x="20" y="10" width="390" height="277" fill="none" stroke="#0f172a" stroke-width="0.65" />
  <rect x="21.2" y="11.2" width="320.8" height="274.6" fill="none" stroke="#334155" stroke-width="0.25" />
  <!-- Tanda potong / crop marks tepi luar A3 -->
  <line x1="10" y1="148.5" x2="18" y2="148.5" stroke="#94a3b8" stroke-width="0.25" />
  <circle cx="10" cy="108.5" r="2.2" fill="none" stroke="#cbd5e1" stroke-width="0.25" />
  <circle cx="10" cy="188.5" r="2.2" fill="none" stroke="#cbd5e1" stroke-width="0.25" />

  <!-- KONTEN GAMBAR TEKNIS (Area x: 21..342, y: 11..286 -> 321mm x 275mm) -->
  <g clip-path="url(#drawAreaClip)"${isGray ? ' filter="url(#cadGrayscale)"' : ''}>
    ${innerContent}
  </g>

  <!-- KOP GAMBAR / ETIKET A3 ARSITEKTUR PROFESIONAL (x: 344..410, y: 10..287) -->
  <g font-family="Arial, Helvetica, sans-serif" fill="#0f172a">
    <rect x="344" y="10" width="66" height="277" fill="#f8fafc" stroke="#0f172a" stroke-width="0.55" />

    <!-- Header Studio Arsitek -->
    <rect x="344" y="10" width="66" height="26" fill="${hdrBg}" />
    <text x="377" y="18.5" text-anchor="middle" fill="${hdrAccent}" font-size="5.0" font-weight="bold" letter-spacing="0.6">3D-PR4Y STUDIO</text>
    <text x="377" y="24.2" text-anchor="middle" fill="#e5e7eb" font-size="2.6">${escXml(meta.firmName || '3D-PR4Y • System Architect by Rory Prayana')}</text>
    <text x="377" y="29.0" text-anchor="middle" fill="#ffffff" font-size="2.15" font-weight="bold">FOR CONSTRUCTION (DED — CIVIL ENGINEERING)</text>
    <text x="377" y="33.4" text-anchor="middle" fill="#cbd5e1" font-size="1.85">${modeTag}</text>

    <!-- Catatan Teknis & Standar Pelaksanaan -->
    <line x1="344" y1="36" x2="410" y2="36" stroke="#0f172a" stroke-width="0.35" />
    <text x="347" y="41" font-size="2.6" font-weight="bold" fill="#0f172a">CATATAN TEKNIS PELAKSANAAN:</text>
    <text x="347" y="45.2" font-size="2.15" fill="#334155">1. Semua ukuran dalam satuan ${escXml(unitLabel)} kecuali</text>
    <text x="349.5" y="48.5" font-size="2.15" fill="#334155">elevasi yang dinyatakan dalam METER (m).</text>
    <text x="347" y="52.2" font-size="2.15" fill="#334155">2. Elevasi ±0.00 adalah muka lantai dasar utama.</text>
    <text x="347" y="55.9" font-size="2.15" fill="#334155">3. Tidak diperkenankan menskala langsung dari</text>
    <text x="349.5" y="59.2" font-size="2.15" fill="#334155">cetakan; ikuti angka dimensi tertulis.</text>
    <text x="347" y="62.6" font-size="2.05" fill="#334155">4. Beton struktur min. K-250 (f&apos;c 21.7 MPa),</text>
    <text x="349.5" y="65.6" font-size="2.05" fill="#334155">SNI 2847:2019 &amp; baja BJTS-420B / PUIL 2011.</text>
    <text x="347" y="68.5" font-size="2.0" font-weight="bold" fill="#0f172a">5. Rincian warna &amp; spek 3D lihat lembar ARS-07.</text>

    <!-- Arah Utara & Legenda Simbol -->
    <line x1="344" y1="70" x2="410" y2="70" stroke="#0f172a" stroke-width="0.35" />
    <text x="347" y="75" font-size="2.6" font-weight="bold">LEGENDA &amp; ORIENTASI:</text>
    ${svgNorthArrow(398, 86, 6.2)}
    <rect x="347" y="79" width="6" height="2.6" fill="url(#hatchWall)" stroke="#0f172a" stroke-width="0.25" />
    <text x="355" y="81.2" font-size="2.2">Dinding Bata / Partisi</text>
    <rect x="347" y="83.5" width="6" height="2.6" fill="#0f172a" />
    <text x="355" y="85.7" font-size="2.2">Kolom Struktur Beton</text>
    <line x1="347" y1="89.5" x2="353" y2="89.5" stroke="#dc2626" stroke-width="0.45" stroke-dasharray="1.5 0.8" />
    <text x="355" y="90.2" font-size="2.2">Garis Potongan / GSB</text>
    <line x1="347" y1="94" x2="353" y2="94" stroke="#0284c7" stroke-width="0.55" />
    <text x="355" y="94.7" font-size="2.2">Jalur Pipa / Bukaan Kaca</text>
    <line x1="347" y1="98.8" x2="353" y2="98.8" stroke="${isGray ? '#000000' : '#b45309'}" stroke-width="0.55" stroke-dasharray="1.8 0.7" />
    <text x="355" y="99.7" font-size="2.2">Garis Ukur (M1, M2...)</text>

    <!-- Blok Proyek -->
    <line x1="344" y1="105" x2="410" y2="105" stroke="#0f172a" stroke-width="0.45" />
    <text x="347" y="109.5" font-size="2.2" fill="#64748b" font-weight="bold">NAMA PROYEK:</text>
    <text x="347" y="114.8" font-size="3.6" font-weight="bold" fill="#0f172a">${escXml(meta.projectName || 'Proyek Bangunan BIM')}</text>
    <text x="347" y="119.5" font-size="2.2" fill="#475569">Lokasi: ${escXml(meta.location || 'Indonesia')}</text>

    <!-- Pemilik / Developer -->
    <line x1="344" y1="123" x2="410" y2="123" stroke="#0f172a" stroke-width="0.35" />
    <text x="347" y="127.5" font-size="2.2" fill="#64748b" font-weight="bold">PEMILIK / DEVELOPER:</text>
    <text x="347" y="132.5" font-size="3.1" font-weight="bold">${escXml(meta.clientName || 'Pemberi Tugas / Developer')}</text>

    <!-- Arsitek & Pengesahan -->
    <line x1="344" y1="137" x2="410" y2="137" stroke="#0f172a" stroke-width="0.35" />
    <text x="347" y="141.5" font-size="2.2" fill="#64748b" font-weight="bold">ARSITEK PENANGGUNG JAWAB:</text>
    <text x="347" y="146.5" font-size="2.9" font-weight="bold">${escXml(meta.architectName || 'Ar. Senior Architect, IAI')}</text>
    <line x1="344" y1="152" x2="410" y2="152" stroke="#0f172a" stroke-width="0.35" />

    <!-- Kolom Tanda Tangan 3 Pihak (BIM | Civil Engineering | Arsitek) -->
    <line x1="366" y1="152" x2="366" y2="176" stroke="#0f172a" stroke-width="0.25" />
    <line x1="388" y1="152" x2="388" y2="176" stroke="#0f172a" stroke-width="0.25" />
    <text x="355" y="156" text-anchor="middle" font-size="1.85" fill="#475569">DIGAMBAR</text>
    <text x="377" y="156" text-anchor="middle" font-size="1.85" fill="#475569">CIVIL ENG.</text>
    <text x="399" y="156" text-anchor="middle" font-size="1.85" fill="#475569">ARSITEK</text>
    <text x="355" y="173.5" text-anchor="middle" font-size="1.9" font-weight="bold">BIM Drafter</text>
    <text x="377" y="173.5" text-anchor="middle" font-size="1.9" font-weight="bold">Struktur / QC</text>
    <text x="399" y="173.5" text-anchor="middle" font-size="1.9" font-weight="bold">Principal Arch.</text>

    <!-- Judul Lembar Gambar -->
    <line x1="344" y1="176" x2="410" y2="176" stroke="#0f172a" stroke-width="0.55" />
    <rect x="344" y="176" width="66" height="36" fill="${titleBoxBg}" />
    <text x="347" y="181.5" font-size="2.2" fill="${titleLblCol}" font-weight="bold">JUDUL GAMBAR:</text>
    <text x="347" y="188.5" font-size="3.9" font-weight="bold" fill="#0f172a">${escXml(sheetMeta.title)}</text>
    <text x="347" y="194.5" font-size="2.3" fill="#334155">${escXml(sheetMeta.subtitle.slice(0, 40))}</text>
    <text x="347" y="198.5" font-size="2.3" fill="#334155">${escXml(sheetMeta.subtitle.slice(40))}</text>
    <text x="347" y="207.5" font-size="2.5" font-weight="bold" fill="#0f172a">SKALA: ${escXml(scaleLabel)}</text>

    <!-- Grid Informasi Bawah (Tanggal, Revisi, Kertas, Satuan) -->
    <line x1="344" y1="212" x2="410" y2="212" stroke="#0f172a" stroke-width="0.45" />
    <line x1="377" y1="212" x2="377" y2="246" stroke="#0f172a" stroke-width="0.25" />
    <line x1="344" y1="229" x2="410" y2="229" stroke="#0f172a" stroke-width="0.25" />

    <text x="347" y="216.5" font-size="2.0" fill="#64748b">TANGGAL</text>
    <text x="347" y="223.5" font-size="2.8" font-weight="bold">${escXml(today)}</text>
    <text x="380" y="216.5" font-size="2.0" fill="#64748b">REVISI</text>
    <text x="380" y="223.5" font-size="2.8" font-weight="bold">${escXml(meta.revision || 'REV-00')}</text>

    <text x="347" y="233.5" font-size="2.0" fill="#64748b">FORMAT KERTAS</text>
    <text x="347" y="241" font-size="3.2" font-weight="bold">A3 (420×297)</text>
    <text x="380" y="233.5" font-size="2.0" fill="#64748b">SATUAN</text>
    <text x="380" y="241" font-size="3.2" font-weight="bold">${escXml(meta.unit || 'mm')}</text>

    <!-- Kode Lembar & Nomor Halaman -->
    <line x1="344" y1="246" x2="410" y2="246" stroke="#0f172a" stroke-width="0.55" />
    <rect x="344" y="246" width="66" height="41" fill="${hdrBg}" />
    <text x="347" y="252.5" font-size="2.2" fill="#cbd5e1" font-weight="bold">KODE GAMBAR</text>
    <text x="377" y="266" text-anchor="middle" font-size="11" font-weight="bold" fill="${hdrAccent}">${escXml(sheetMeta.code)}</text>
    <line x1="344" y1="272" x2="410" y2="272" stroke="#334155" stroke-width="0.3" />
    <text x="377" y="281.5" text-anchor="middle" font-size="3.4" font-weight="bold" fill="#f8fafc">LEMBAR ${String(pageIndex + 1).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</text>
  </g>
</svg>`;
}

/**
 * Helper: proyeksi titik dunia (x, z) ke bidang kertas SVG (mm) pada viewport kotak (vx, vy, vw, vh)
 */
function createPlanTransform(bounds, vx, vy, vw, vh, padMeters = 2.6, forcedScale = null) {
  const spanX = bounds.w + padMeters * 2;
  const spanZ = bounds.d + padMeters * 2;
  const rawPxPerM = Math.min(vw / spanX, vh / spanZ);

  // Pilih skala arsitektur rapi (1:50 = 20mm/m, 1:75 = 13.33mm/m, 1:100 = 10mm/m, 1:150 = 6.67mm/m, 1:200 = 5mm/m)
  const stdScales = [
    { denom: 50, mmPerM: 20 },
    { denom: 75, mmPerM: 1000 / 75 },
    { denom: 100, mmPerM: 10 },
    { denom: 125, mmPerM: 8 },
    { denom: 150, mmPerM: 1000 / 150 },
    { denom: 200, mmPerM: 5 },
    { denom: 250, mmPerM: 4 },
  ];

  let chosen = stdScales.find((s) => s.mmPerM <= rawPxPerM) || stdScales[stdScales.length - 1];
  if (forcedScale && forcedScale > 0) {
    chosen = { denom: forcedScale, mmPerM: 1000 / forcedScale };
  }

  const mmPerM = chosen.mmPerM;
  const centerX = vx + vw / 2;
  const centerY = vy + vh / 2;

  return {
    mmPerM,
    scaleText: `1 : ${chosen.denom}`,
    toX: (wx) => centerX + (wx - bounds.cx) * mmPerM,
    toY: (wz) => centerY + (wz - bounds.cz) * mmPerM,
  };
}

/**
 * Merender elemen denah arsitektur dasar (dinding, pintu, jendela, kolom, ruangan, lantai) ke SVG string.
 */
function renderPlanGeometrySvg(elements, activeLevel, tr, options = {}) {
  const { faint = false, showRooms = true, showOpenings = true, showRoofOverlay = false } = options;
  const levelEls = elements.filter((e) => e.levelId === activeLevel || (showRoofOverlay && e.type === 'roof'));
  const parts = [];

  const wallFill = faint ? '#f1f5f9' : 'url(#hatchWall)';
  const wallStroke = faint ? '#94a3b8' : '#0f172a';
  const colFill = faint ? '#94a3b8' : '#0f172a';

  // 1. Floors + Floor Label Parts (`floorLabels[]`)
  const refWallTopYForPlan = computeLevelReferenceWallTopY(
    elements,
    activeLevel,
    Number((options.levels || []).find((l) => l.id === activeLevel)?.elevation) || 0
  );
  const levelBaseElevForPlan = Number((options.levels || []).find((l) => l.id === activeLevel)?.elevation) || 0;
  for (const el of levelEls.filter((e) => e.type === 'floor')) {
    const corners = getElementWorldCorners(el);
    const pts = corners.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
    parts.push(`<polygon points="${pts}" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.25" stroke-dasharray="1.5 1" />`);

    const fLabels = Array.isArray(el.floorLabels) ? el.floorLabels : [];
    if (fLabels.length > 0) {
      const rotY = Number(el.rotation?.[1]) || 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const fx = Number(el.position?.[0]) || 0;
      const fz = Number(el.position?.[2]) || 0;
      const toW = (px, pz) => [fx + px * cosR + pz * sinR, fz - px * sinR + pz * cosR];

      for (const lbl of fLabels) {
        const rect = getFloorLabelWorldRect(el, lbl);
        const lPts = rect.worldCorners.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
        const lcx = tr.toX(rect.wx);
        const lcy = tr.toY(rect.wz);
        const sum = formatFloorLabelSummary(lbl, levelBaseElevForPlan, refWallTopYForPlan);
        const lCol = lbl.color || '#059669';
        const line2 = `${sum.sizeText} • ${sum.elevText}${sum.slopeText ? ` • ${sum.slopeText}` : ''} • ${sum.wallText}`;
        parts.push(`
          <g>
            <polygon points="${lPts}" fill="${escXml(lCol)}" fill-opacity="0.09" stroke="${escXml(lCol)}" stroke-width="0.28" stroke-dasharray="1.6 0.9" />
            <text x="${lcx.toFixed(2)}" y="${(lcy - 0.9).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.3" font-weight="bold" fill="#065f46">${escXml(sum.name.toUpperCase())}</text>
            <text x="${lcx.toFixed(2)}" y="${(lcy + 1.8).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="1.9" fill="#0f172a">${escXml(line2)}</text>
          </g>`);
      }

      const dists = computeFloorLabelDistances(el);
      for (const seg of dists) {
        const [x1w, z1w] = toW(seg.p1[0], seg.p1[1]);
        const [x2w, z2w] = toW(seg.p2[0], seg.p2[1]);
        const [xmw, zmw] = toW(seg.mid[0], seg.mid[1]);
        parts.push(`
          <g>
            <line x1="${tr.toX(x1w).toFixed(2)}" y1="${tr.toY(z1w).toFixed(2)}" x2="${tr.toX(x2w).toFixed(2)}" y2="${tr.toY(z2w).toFixed(2)}" stroke="#7e22ce" stroke-width="0.22" stroke-dasharray="1.2 0.8" />
            <rect x="${(tr.toX(xmw) - 4.2).toFixed(2)}" y="${(tr.toY(zmw) - 1.4).toFixed(2)}" width="8.4" height="2.7" rx="0.6" fill="#faf5ff" stroke="#7e22ce" stroke-width="0.16" />
            <text x="${tr.toX(xmw).toFixed(2)}" y="${(tr.toY(zmw) + 0.6).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="1.7" font-weight="bold" fill="#581c87">${seg.distM.toFixed(2)}m</text>
          </g>`);
      }
    }
  }

  // 2. Rooms
  if (showRooms) {
    for (const el of levelEls.filter((e) => e.type === 'room')) {
      const corners = getElementWorldCorners(el);
      const pts = corners.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
      const cx = tr.toX(el.position[0]);
      const cy = tr.toY(el.position[2]);
      const area = (el.dimensions[0] * el.dimensions[2]).toFixed(1);
      parts.push(`
        <g>
          <polygon points="${pts}" fill="#ecfdf5" fill-opacity="0.45" stroke="#10b981" stroke-width="0.2" stroke-dasharray="2 1" />
          <text x="${cx.toFixed(2)}" y="${(cy - 1.4).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.9" font-weight="bold" fill="#0f172a">${escXml(el.name.toUpperCase())}</text>
          <text x="${cx.toFixed(2)}" y="${(cy + 2.0).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.4" fill="#334155">Luas ${area} m²  |  El. ${fmtElev(el.position[1] - 0.04)}</text>
        </g>`);
    }
  }

  // 3. Walls + Hosted Doors/Windows
  let doorIdx = 1;
  let winIdx = 1;
  for (const el of levelEls.filter((e) => e.type === 'wall')) {
    const isGl = isGlassWall(el);
    const wFillCur = isGl ? '#bae6fd' : wallFill;
    const wStrokeCur = isGl ? '#0284c7' : wallStroke;
    if (isCurvedWall(el)) {
      const pts = sampleWallCurvePoints(el, 20);
      const hd = el.dimensions[2] / 2;
      const rotY = el.rotation?.[1] || 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const toW = (lx, lz) => [el.position[0] + lx * cosR + lz * sinR, el.position[2] - lx * sinR + lz * cosR];
      const outSvg = pts.map((p) => { const [wx, wz] = toW(p.x + p.nx * hd, p.z + p.nz * hd); return `${tr.toX(wx).toFixed(2)},${tr.toY(wz).toFixed(2)}`; });
      const inSvg = [...pts].reverse().map((p) => { const [wx, wz] = toW(p.x - p.nx * hd, p.z - p.nz * hd); return `${tr.toX(wx).toFixed(2)},${tr.toY(wz).toFixed(2)}`; });
      parts.push(`<polygon points="${[...outSvg, ...inSvg].join(' ')}" fill="${wFillCur}" stroke="${wStrokeCur}" stroke-width="${faint ? '0.25' : '0.45'}" />`);
      continue;
    }
    const cx = tr.toX(el.position[0]);
    const cy = tr.toY(el.position[2]);
    const sw = el.dimensions[0] * tr.mmPerM;
    const sd = Math.max(0.9, el.dimensions[2] * tr.mmPerM);
    const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
    const hosted = showOpenings ? elements.filter((o) => o.hostId === el.id) : [];

    let hostedSvg = '';
    for (const op of hosted) {
      const ow = op.dimensions[0] * tr.mmPerM;
      const ox = (op.offsetAlongWall || 0) * tr.mmPerM;
      if (op.type === 'door') {
        const code = `P${doorIdx++}`;
        hostedSvg += `
          <g transform="translate(${ox.toFixed(2)}, 0)">
            <rect x="${(-ow / 2).toFixed(2)}" y="${(-sd / 2 - 0.25).toFixed(2)}" width="${ow.toFixed(2)}" height="${(sd + 0.5).toFixed(2)}" fill="#ffffff" stroke="none" />
            <line x1="${(-ow / 2).toFixed(2)}" y1="0" x2="${(-ow / 2).toFixed(2)}" y2="${ow.toFixed(2)}" stroke="#0f172a" stroke-width="0.45" />
            <path d="M ${(-ow / 2).toFixed(2)} ${ow.toFixed(2)} A ${ow.toFixed(2)} ${ow.toFixed(2)} 0 0 0 ${(ow / 2).toFixed(2)} 0" fill="none" stroke="#475569" stroke-width="0.22" stroke-dasharray="1.2 0.8" />
            <circle cx="0" cy="${(ow * 0.45).toFixed(2)}" r="2.1" fill="#ffffff" stroke="#b45309" stroke-width="0.25" />
            <text x="0" y="${(ow * 0.45 + 0.85).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.1" font-weight="bold" fill="#b45309">${code}</text>
          </g>`;
      } else if (op.type === 'window') {
        const code = `J${winIdx++}`;
        hostedSvg += `
          <g transform="translate(${ox.toFixed(2)}, 0)">
            <rect x="${(-ow / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${ow.toFixed(2)}" height="${sd.toFixed(2)}" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.3" />
            <line x1="${(-ow / 2).toFixed(2)}" y1="0" x2="${(ow / 2).toFixed(2)}" y2="0" stroke="#0369a1" stroke-width="0.35" />
            <rect x="-2.4" y="${(sd / 2 + 1.1).toFixed(2)}" width="4.8" height="3.2" rx="0.6" fill="#ffffff" stroke="#0284c7" stroke-width="0.22" />
            <text x="0" y="${(sd / 2 + 3.45).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.0" font-weight="bold" fill="#0369a1">${code}</text>
          </g>`;
      }
    }

    if (el.miterEnds) {
      const mPts = getWallFootprintWorld2D(el)
        .map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`)
        .join(' ');
      parts.push(`<polygon points="${mPts}" fill="${wFillCur}" stroke="${wStrokeCur}" stroke-width="${faint ? '0.25' : '0.45'}" />`);
      if (hostedSvg) {
        parts.push(`<g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">${hostedSvg}</g>`);
      }
    } else {
      parts.push(`
        <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
          <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="${wFillCur}" stroke="${wStrokeCur}" stroke-width="${faint ? '0.25' : '0.45'}" />
          ${hostedSvg}
        </g>`);
    }
  }

  // 3b. Multi-Story Stairs (tampil di semua denah lantai yang dilewati tangga)
  for (const el of elements.filter((e) => e.type === 'stair' && isStairVisibleOnLevel(e, activeLevel, options.levels || []))) {
    const cx = tr.toX(el.position[0]);
    const cy = tr.toY(el.position[2]);
    const sw = el.dimensions[0] * tr.mmPerM;
    const sd = el.dimensions[2] * tr.mmPerM;
    const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
    const treads = [];
    for (let k = 1; k <= 8; k++) {
      const ty = -sd / 2 + (sd * k) / 9;
      treads.push(`<line x1="${(-sw / 2).toFixed(2)}" y1="${ty.toFixed(2)}" x2="${(sw / 2).toFixed(2)}" y2="${ty.toFixed(2)}" stroke="#92400e" stroke-width="0.2" />`);
    }
    parts.push(`
      <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
        <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="#fef3c7" fill-opacity="0.7" stroke="#b45309" stroke-width="0.4" />
        ${treads.join('')}
        <line x1="0" y1="${(sd * 0.35).toFixed(2)}" x2="0" y2="${(-sd * 0.3).toFixed(2)}" stroke="#78350f" stroke-width="0.45" />
        <text x="0" y="1" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.0" font-weight="bold" fill="#78350f">TANGGA NAIK</text>
      </g>`);
  }

  // 3c. Swimming Pools (Kolam Renang pada Denah & Siteplan)
  for (const el of levelEls.filter((e) => e.type === 'pool')) {
    const cx = tr.toX(el.position[0]);
    const cy = tr.toY(el.position[2]);
    const sw = el.dimensions[0] * tr.mmPerM;
    const sd = el.dimensions[2] * tr.mmPerM;
    const cw = (el.copingWidth || 0.45) * tr.mmPerM;
    const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
    parts.push(`
      <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
        <rect x="${(-sw / 2 - cw).toFixed(2)}" y="${(-sd / 2 - cw).toFixed(2)}" width="${(sw + cw * 2).toFixed(2)}" height="${(sd + cw * 2).toFixed(2)}" fill="#f1f5f9" stroke="#64748b" stroke-width="0.3" />
        <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="#bae6fd" stroke="#0284c7" stroke-width="0.45" />
        <text x="0" y="-0.6" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.3" font-weight="bold" fill="#0369a1">KOLAM RENANG</text>
        <text x="0" y="2.4" text-anchor="middle" font-family="Arial, sans-serif" font-size="1.9" fill="#0369a1">${el.dimensions[0]}×${el.dimensions[2]}m (H -${el.dimensions[1]}m)</text>
      </g>`);
  }

  // 4. Columns
  for (const el of levelEls.filter((e) => e.type === 'column')) {
    const cx = tr.toX(el.position[0]);
    const cy = tr.toY(el.position[2]);
    const sw = Math.max(1.4, el.dimensions[0] * tr.mmPerM);
    const sd = Math.max(1.4, el.dimensions[2] * tr.mmPerM);
    parts.push(`<rect x="${(cx - sw / 2).toFixed(2)}" y="${(cy - sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="${colFill}" stroke="#0f172a" stroke-width="0.3" />`);
  }

  // 5. Optional Roof Dashed Outline
  if (showRoofOverlay) {
    for (const el of elements.filter((e) => e.type === 'roof')) {
      const wc = getElementWorldCorners(el);
      const pts = wc.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
      parts.push(`<polygon points="${pts}" fill="none" stroke="#dc2626" stroke-width="0.3" stroke-dasharray="2.5 1.5" />`);
    }
  }

  return parts.join('\n');
}

// =========================================================================
// LEMBAR 1: ARS-01 — SITE PLAN & DENAH HALAMAN
// =========================================================================
function buildSheetARS01(elements, levels, meta, pageIdx, totalPages, measurements = []) {
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const bounds = getModelBounds(elements);
  const sc = meta.siteConfig || null;
  const landW = Math.max(bounds.w + 4.5, Number(meta.landWidth) || Number(sc?.widthM) || Math.ceil(bounds.w + 6));
  const landD = Math.max(bounds.d + 5.5, Number(meta.landDepth) || Number(sc?.depthM) || Math.ceil(bounds.d + 8));
  const roadW = Number(meta.roadWidth) || Number(sc?.roadWidthM) || 4.0;
  const frontSetback = Number(meta.frontSetback) || 3.5;

  const siteMinX = bounds.cx - landW / 2;
  const siteMaxX = bounds.cx + landW / 2;
  const siteMaxZ = bounds.maxZ + frontSetback;
  const siteMinZ = siteMaxZ - landD;

  const siteBounds = {
    minX: siteMinX,
    maxX: siteMaxX,
    minZ: siteMinZ,
    maxZ: siteMaxZ + roadW,
    w: landW,
    d: landD + roadW,
    cx: bounds.cx,
    cz: (siteMinZ + siteMaxZ + roadW) / 2,
  };

  const tr = createPlanTransform(siteBounds, 32, 24, 298, 245, 2.2, meta.scaleOverride);
  const unit = meta.unit || 'mm';

  // Luas Kavling & Bangunan (KDB)
  const landArea = landW * landD;
  const bldgArea = elements
    .filter((e) => e.type === 'floor' && e.levelId === (levels[0]?.id || 'L1'))
    .reduce((s, f) => s + f.dimensions[0] * f.dimensions[2], 0) || bounds.w * bounds.d;
  const kdbPercent = Math.min(100, (bldgArea / landArea) * 100);

  const sx1 = tr.toX(siteMinX);
  const sx2 = tr.toX(siteMaxX);
  const sy1 = tr.toY(siteMinZ);
  const sy2 = tr.toY(siteMaxZ);
  const roadY2 = tr.toY(siteMaxZ + roadW);
  const gsbY = tr.toY(bounds.maxZ);

  // Roof + Building Silhouette on Siteplan
  const roofSvg = elements
    .filter((e) => e.type === 'roof')
    .map((el) => {
      const wc = getElementWorldCorners(el);
      const pts = wc.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
      const cx = tr.toX(el.position[0]);
      const cy = tr.toY(el.position[2]);
      const rCorners = getRoofLocalCorners(el);
      const ridgeAxis = el.ridgeAxis || (el.dimensions[0] >= el.dimensions[2] ? 'x' : 'z');
      const rPts = computeRoofRidgeLocalPoints(rCorners, el.roofStyle || 'hip', ridgeAxis, {
        valleyExtendStart: el.valleyExtendStart || 0,
        valleyExtendEnd: el.valleyExtendEnd || 0,
      });
      const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
      const ridgeLine = rPts
        ? `<g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
             <line x1="${(rPts[0][0] * tr.mmPerM).toFixed(2)}" y1="${(rPts[0][1] * tr.mmPerM).toFixed(2)}" x2="${(rPts[1][0] * tr.mmPerM).toFixed(2)}" y2="${(rPts[1][1] * tr.mmPerM).toFixed(2)}" stroke="#7f1d1d" stroke-width="0.55" />
           </g>`
        : '';
      return `<polygon points="${pts}" fill="#fee2e2" stroke="#991b1b" stroke-width="0.5" />${ridgeLine}`;
    })
    .join('\n');

  const content = `
    <text x="30" y="20" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">SITE PLAN &amp; DENAH HALAMAN (SKALA ${tr.scaleText})</text>
    <line x1="30" y1="22" x2="150" y2="22" stroke="#0f172a" stroke-width="0.45" />

    <!-- Area Hijau / Lahan Kavling -->
    <rect x="${sx1.toFixed(2)}" y="${sy1.toFixed(2)}" width="${(sx2 - sx1).toFixed(2)}" height="${(sy2 - sy1).toFixed(2)}" fill="url(#hatchGarden)" stroke="#0f172a" stroke-width="0.7" />
    <!-- Carport / Akses Masuk -->
    <rect x="${tr.toX(bounds.minX).toFixed(2)}" y="${gsbY.toFixed(2)}" width="${(3.2 * tr.mmPerM).toFixed(2)}" height="${(sy2 - gsbY).toFixed(2)}" fill="#e2e8f0" stroke="#64748b" stroke-width="0.3" stroke-dasharray="1.5 1" />
    <text x="${(tr.toX(bounds.minX) + 1.6 * tr.mmPerM).toFixed(2)}" y="${((gsbY + sy2) / 2 + 1).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="#334155">CARPORT / AKSES</text>
    <text x="${(tr.toX(bounds.maxX) - 1.8 * tr.mmPerM).toFixed(2)}" y="${((gsbY + sy2) / 2 + 1).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="#15803d">TAMAN DEPAN (-0.15)</text>
    <text x="${tr.toX(bounds.cx).toFixed(2)}" y="${((sy1 + tr.toY(bounds.minZ)) / 2 + 1).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="#15803d">HALAMAN BELAKANG / RTH (-0.10)</text>

    <!-- Jalan Lingkungan -->
    <rect x="${(sx1 - 12).toFixed(2)}" y="${sy2.toFixed(2)}" width="${(sx2 - sx1 + 24).toFixed(2)}" height="${(roadY2 - sy2).toFixed(2)}" fill="#cbd5e1" stroke="#475569" stroke-width="0.35" />
    <line x1="${(sx1 - 10).toFixed(2)}" y1="${((sy2 + roadY2) / 2).toFixed(2)}" x2="${(sx2 + 10).toFixed(2)}" y2="${((sy2 + roadY2) / 2).toFixed(2)}" stroke="#ffffff" stroke-width="0.5" stroke-dasharray="4 3" />
    <text x="${tr.toX(bounds.cx).toFixed(2)}" y="${((sy2 + roadY2) / 2 + 1.2).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.2" font-weight="bold" fill="#1e293b">JALAN LINGKUNGAN (LEBAR ${roadW.toFixed(1)} M) — EL. -0.35</text>

    <!-- Garis Sempadan Bangunan (GSB) -->
    <line x1="${(sx1 - 4).toFixed(2)}" y1="${gsbY.toFixed(2)}" x2="${(sx2 + 4).toFixed(2)}" y2="${gsbY.toFixed(2)}" stroke="#dc2626" stroke-width="0.4" stroke-dasharray="3 1.5" />
    <text x="${(sx2 + 2).toFixed(2)}" y="${(gsbY - 1.2).toFixed(2)}" font-family="Arial, sans-serif" font-size="2.3" font-weight="bold" fill="#dc2626">GSB (${frontSetback.toFixed(1)}m)</text>

    <!-- Denah Bangunan + Proyeksi Atap -->
    ${renderPlanGeometrySvg(elements, levels[0]?.id || 'L1', tr, { showRooms: false, showOpenings: false })}
    ${roofSvg}
    <text x="${tr.toX(bounds.cx).toFixed(2)}" y="${tr.toY(bounds.cz).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.2" font-weight="bold" fill="#7f1d1d">BANGUNAN UTAMA (±0.00)</text>

    <!-- Dimensi Batas Kavling & Sempadan -->
    ${svgDimLine(sx1, sy1 - 7, sx2, sy1 - 7, `LEBAR LAHAN: ${fmtDim(landW, unit)}`, false, '#0f172a', 2.8)}
    ${svgDimLine(sx1 - 7, sy1, sx1 - 7, sy2, `PANJANG LAHAN: ${fmtDim(landD, unit)}`, true, '#0f172a', 2.8)}
    ${svgDimLine(sx2 + 7, sy1, sx2 + 7, tr.toY(bounds.minZ), fmtDim(bounds.minZ - siteMinZ, unit), true, '#15803d', 2.4)}
    ${svgDimLine(sx2 + 7, tr.toY(bounds.minZ), sx2 + 7, tr.toY(bounds.maxZ), fmtDim(bounds.d, unit), true, '#991b1b', 2.4)}
    ${svgDimLine(sx2 + 7, tr.toY(bounds.maxZ), sx2 + 7, sy2, fmtDim(frontSetback, unit), true, '#dc2626', 2.4)}
    ${svgDimLine(sx1, sy1 - 2.5, tr.toX(bounds.minX), sy1 - 2.5, fmtDim(bounds.minX - siteMinX, unit), false, '#334155', 2.2)}
    ${svgDimLine(tr.toX(bounds.minX), sy1 - 2.5, tr.toX(bounds.maxX), sy1 - 2.5, fmtDim(bounds.w, unit), false, '#991b1b', 2.2)}
    ${svgDimLine(tr.toX(bounds.maxX), sy1 - 2.5, sx2, sy1 - 2.5, fmtDim(siteMaxX - bounds.maxX, unit), false, '#334155', 2.2)}

    <!-- Tabel Data Intensitas Lahan (KDB / RTH) -->
    <g transform="translate(26, 250)">
      <rect x="0" y="0" width="128" height="31" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="0" y="0" width="128" height="6" fill="#0f172a" />
      <text x="3" y="4.2" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="#ffffff">DATA INTENSITAS TAPAK &amp; KDB</text>
      <text x="3" y="11" font-family="Arial, sans-serif" font-size="2.4" fill="#0f172a">• Ukuran Kavling : ${landW.toFixed(1)} m × ${landD.toFixed(1)} m = ${landArea.toFixed(1)} m²</text>
      <text x="3" y="16" font-family="Arial, sans-serif" font-size="2.4" fill="#0f172a">• Luas Lantai Dasar (Tapak Bangunan) : ${bldgArea.toFixed(1)} m²</text>
      <text x="3" y="21" font-family="Arial, sans-serif" font-size="2.4" fill="#0f172a">• Koefisien Dasar Bangunan (KDB) : ${kdbPercent.toFixed(1)}%  |  Area Hijau / RTH : ${(100 - kdbPercent).toFixed(1)}%</text>
      <text x="3" y="26" font-family="Arial, sans-serif" font-size="2.4" fill="#0f172a">• Garis Sempadan Bangunan (GSB Depan) : ${frontSetback.toFixed(1)} m  |  Lebar Jalan : ${roadW.toFixed(1)} m</text>
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[0], pageIdx, totalPages, meta, tr.scaleText, content);
}

// =========================================================================
// LEMBAR 2: ARS-02 — DENAH LANTAI (FLOOR PLAN + 3-TIER DIMENSIONS + SECTION LINES)
// =========================================================================
function buildSheetARS02(elements, levels, activeLevel, meta, pageIdx, totalPages, measurements = []) {
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const lvlObj = levels.find((l) => l.id === activeLevel) || levels[0];
  const bounds = getModelBounds(elements);
  const grid = extractStructuralGrid(elements, bounds);
  const tr = createPlanTransform(bounds, 46, 36, 270, 224, 3.0, meta.scaleOverride);
  const unit = meta.unit || 'mm';

  const topGridY = tr.toY(bounds.minZ) - 24;
  const botGridY = tr.toY(bounds.maxZ) + 22;
  const leftGridX = tr.toX(bounds.minX) - 24;
  const rightGridX = tr.toX(bounds.maxX) + 22;

  // Grid Lines & Bubbles
  const gridLinesSvg = [
    ...grid.xAxes.map((ax) => {
      const gx = tr.toX(ax.val);
      return `
        <line x1="${gx.toFixed(2)}" y1="${topGridY.toFixed(2)}" x2="${gx.toFixed(2)}" y2="${botGridY.toFixed(2)}" stroke="#94a3b8" stroke-width="0.2" stroke-dasharray="3 1.5 0.6 1.5" />
        <circle cx="${gx.toFixed(2)}" cy="${(topGridY - 3.6).toFixed(2)}" r="3.4" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
        <text x="${gx.toFixed(2)}" y="${(topGridY - 2.4).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.1" font-weight="bold" fill="#0f172a">${ax.label}</text>`;
    }),
    ...grid.zAxes.map((ax) => {
      const gy = tr.toY(ax.val);
      return `
        <line x1="${leftGridX.toFixed(2)}" y1="${gy.toFixed(2)}" x2="${rightGridX.toFixed(2)}" y2="${gy.toFixed(2)}" stroke="#94a3b8" stroke-width="0.2" stroke-dasharray="3 1.5 0.6 1.5" />
        <circle cx="${(leftGridX - 3.6).toFixed(2)}" cy="${gy.toFixed(2)}" r="3.4" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
        <text x="${(leftGridX - 3.6).toFixed(2)}" y="${(gy + 1.1).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.1" font-weight="bold" fill="#0f172a">${ax.label}</text>`;
    }),
  ].join('\n');

  // 3-Tier Dimension Chains (As-ke-As + Total)
  const dimsSvg = [];
  for (let i = 0; i < grid.xAxes.length - 1; i++) {
    const a = grid.xAxes[i];
    const b = grid.xAxes[i + 1];
    dimsSvg.push(svgDimLine(tr.toX(a.val), topGridY + 6, tr.toX(b.val), topGridY + 6, fmtDim(b.val - a.val, unit), false, '#334155', 2.4));
    dimsSvg.push(svgDimLine(tr.toX(a.val), botGridY - 10, tr.toX(b.val), botGridY - 10, fmtDim(b.val - a.val, unit), false, '#334155', 2.4));
  }
  dimsSvg.push(
    svgDimLine(
      tr.toX(grid.xAxes[0].val),
      topGridY + 12,
      tr.toX(grid.xAxes[grid.xAxes.length - 1].val),
      topGridY + 12,
      `TOTAL: ${fmtDim(grid.xAxes[grid.xAxes.length - 1].val - grid.xAxes[0].val, unit)}`,
      false,
      '#0f172a',
      2.8
    )
  );

  for (let i = 0; i < grid.zAxes.length - 1; i++) {
    const a = grid.zAxes[i];
    const b = grid.zAxes[i + 1];
    dimsSvg.push(svgDimLine(leftGridX + 6, tr.toY(a.val), leftGridX + 6, tr.toY(b.val), fmtDim(b.val - a.val, unit), true, '#334155', 2.4));
    dimsSvg.push(svgDimLine(rightGridX - 10, tr.toY(a.val), rightGridX - 10, tr.toY(b.val), fmtDim(b.val - a.val, unit), true, '#334155', 2.4));
  }
  dimsSvg.push(
    svgDimLine(
      leftGridX + 12,
      tr.toY(grid.zAxes[0].val),
      leftGridX + 12,
      tr.toY(grid.zAxes[grid.zAxes.length - 1].val),
      `TOTAL: ${fmtDim(grid.zAxes[grid.zAxes.length - 1].val - grid.zAxes[0].val, unit)}`,
      true,
      '#0f172a',
      2.8
    )
  );

  // Garis Potongan A-A (Horizontal) & B-B (Vertikal)
  const secY = tr.toY(bounds.cz);
  const secX = tr.toX(bounds.cx);
  const sectionLinesSvg = `
    <g stroke="#dc2626" fill="#dc2626">
      <line x1="${(leftGridX + 14).toFixed(2)}" y1="${secY.toFixed(2)}" x2="${(rightGridX - 4).toFixed(2)}" y2="${secY.toFixed(2)}" stroke-width="0.4" stroke-dasharray="5 1.5 1 1.5" />
      <polygon points="${(leftGridX + 16).toFixed(2)},${(secY - 4).toFixed(2)} ${(leftGridX + 13.5).toFixed(2)},${secY.toFixed(2)} ${(leftGridX + 18.5).toFixed(2)},${secY.toFixed(2)}" />
      <polygon points="${(rightGridX - 6).toFixed(2)},${(secY - 4).toFixed(2)} ${(rightGridX - 8.5).toFixed(2)},${secY.toFixed(2)} ${(rightGridX - 3.5).toFixed(2)},${secY.toFixed(2)}" />
      <text x="${(leftGridX + 16).toFixed(2)}" y="${(secY - 5).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.4" font-weight="bold" stroke="none">A</text>
      <text x="${(rightGridX - 6).toFixed(2)}" y="${(secY - 5).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.4" font-weight="bold" stroke="none">A</text>

      <line x1="${secX.toFixed(2)}" y1="${(topGridY + 14).toFixed(2)}" x2="${secX.toFixed(2)}" y2="${(botGridY - 3).toFixed(2)}" stroke-width="0.4" stroke-dasharray="5 1.5 1 1.5" />
      <polygon points="${(secX + 4).toFixed(2)},${(topGridY + 16).toFixed(2)} ${secX.toFixed(2)},${(topGridY + 13.5).toFixed(2)} ${secX.toFixed(2)},${(topGridY + 18.5).toFixed(2)}" />
      <polygon points="${(secX + 4).toFixed(2)},${(botGridY - 5).toFixed(2)} ${secX.toFixed(2)},${(botGridY - 7.5).toFixed(2)} ${secX.toFixed(2)},${(botGridY - 2.5).toFixed(2)}" />
      <text x="${(secX + 6).toFixed(2)}" y="${(topGridY + 17.2).toFixed(2)}" font-family="Arial, sans-serif" font-size="3.4" font-weight="bold" stroke="none">B</text>
      <text x="${(secX + 6).toFixed(2)}" y="${(botGridY - 4).toFixed(2)}" font-family="Arial, sans-serif" font-size="3.4" font-weight="bold" stroke="none">B</text>
    </g>`;

  // Compact legend note for Floor Label Elevations & Distances on ARS-02
  const planFloorLabels = [];
  const planRefTopY = computeLevelReferenceWallTopY(elements, lvlObj.id, Number(lvlObj.elevation) || 0);
  for (const fl of elements.filter((e) => e.type === 'floor' && e.levelId === lvlObj.id)) {
    for (const lbl of Array.isArray(fl.floorLabels) ? fl.floorLabels : []) {
      planFloorLabels.push({
        floorName: fl.name,
        ...formatFloorLabelSummary(lbl, Number(lvlObj.elevation) || 0, planRefTopY),
      });
    }
  }
  const floorLabelLegendSvg =
    planFloorLabels.length > 0
      ? `<g>
          <rect x="28" y="${(274 - Math.min(planFloorLabels.length, 6) * 3.8 - 6).toFixed(2)}" width="128" height="${(Math.min(planFloorLabels.length, 6) * 3.8 + 5.5).toFixed(2)}" rx="1.2" fill="#f8fafc" fill-opacity="0.95" stroke="#059669" stroke-width="0.28" />
          <text x="30.5" y="${(274 - Math.min(planFloorLabels.length, 6) * 3.8 - 2.3).toFixed(2)}" font-family="Arial, sans-serif" font-size="2.3" font-weight="bold" fill="#065f46">LABEL LANTAI, ELEVASI &amp; TINGGI TEMBOK (KUNCI PUNCAK ${planRefTopY.toFixed(2)}m)</text>
          ${planFloorLabels
            .slice(0, 6)
            .map((item, idx) => {
              const rowY = 274 - Math.min(planFloorLabels.length, 6) * 3.8 + 1.4 + idx * 3.8;
              return `<text x="30.5" y="${rowY.toFixed(2)}" font-family="Arial, sans-serif" font-size="2.0" fill="#1e293b">${escXml(`${idx + 1}. ${item.name} (${item.sizeText}) | El. ${item.elevText}${item.slopeText ? ` | ${item.slopeText}` : ''} | Tembok ${item.wallText}`)}</text>`;
            })
            .join('\n')}
        </g>`
      : '';

  const content = `
    <text x="28" y="19.5" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">DENAH ${escXml(lvlObj.name.toUpperCase())} (ELEVASI ${fmtElev(lvlObj.elevation)}) — SKALA ${tr.scaleText}</text>
    <line x1="28" y1="21.5" x2="185" y2="21.5" stroke="#0f172a" stroke-width="0.45" />
    ${gridLinesSvg}
    ${renderPlanGeometrySvg(elements, lvlObj.id, tr, { showRooms: true, showOpenings: true, showRoofOverlay: true, levels })}
    ${sectionLinesSvg}
    ${renderMeasurementsPlanSvg(measurements, tr, unit, isGray, lvlObj.id)}
    ${dimsSvg.join('\n')}
    ${floorLabelLegendSvg}
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[1], pageIdx, totalPages, meta, tr.scaleText, content);
}

// =========================================================================
// LEMBAR 3: ARS-03 — TAMPAK BANGUNAN (4 ELEVATIONS)
// =========================================================================
function renderElevationPanel(elements, viewDir, title, vx, vy, vw, vh, unit, measurements = [], isGray = true) {
  // v29.0 TRUE DEPTH-SORTED ARCHITECTURAL ELEVATION (Painter's Algorithm):
  // - 'front' (Selatan, melihat dari +Z ke -Z): horiz = +X, depth = +Z (objek +Z di depan menutupi objek -Z di belakang!)
  // - 'back'  (Utara,   melihat dari -Z ke +Z): horiz = -X, depth = -Z (objek -Z di depan menutupi objek +Z di belakang!)
  // - 'right' (Timur,   melihat dari +X ke -X): horiz = -Z, depth = +X (objek +X di depan menutupi objek -X di belakang!)
  // - 'left'  (Barat,   melihat dari -X ke +X): horiz = +Z, depth = -X (objek -X di depan menutupi objek +X di belakang!)
  const bounds = getModelBounds(elements);
  const horizSpan = viewDir === 'front' || viewDir === 'back' ? bounds.w : bounds.d;
  const vertSpan = Math.max(4.5, bounds.maxY - Math.min(0, bounds.minY));
  const scale = Math.min((vw - 32) / (horizSpan + 2.6), (vh - 28) / (vertSpan + 1.8));
  const groundY = vy + vh - 14;
  const centerX = vx + vw / 2;

  const projectH = (x, z) => {
    if (viewDir === 'front') return centerX + (x - bounds.cx) * scale;
    if (viewDir === 'back') return centerX - (x - bounds.cx) * scale;
    if (viewDir === 'right') return centerX - (z - bounds.cz) * scale;
    return centerX + (z - bounds.cz) * scale;
  };
  const projectDepth = (x, z) => {
    if (viewDir === 'front') return z;
    if (viewDir === 'back') return -z;
    if (viewDir === 'right') return x;
    return -x;
  };
  const projectY = (y) => groundY - y * scale;

  // Koleksi item yang akan diurutkan berdasarkan kedalaman (FAR -> NEAR) agar objek belakang tertutup dinding depan!
  const drawItems = [];
  let highestY = 3.5;

  const updateMaxY = (yVal) => {
    if (Number.isFinite(yVal) && yVal > highestY) highestY = yVal;
  };

  // Helper merender pintu/jendela pada elevasi (termasuk Jendela/Pintu Kosong, Busur, & Bulat Oculus)
  const buildOpeningElevationSvg = (op) => {
    const tf = getElementWorldTransform(op, elements);
    const [ow, oh] = op.dimensions;
    const rawRot = ((tf.rotation[1] || 0) % Math.PI + Math.PI) % Math.PI;
    const isAlongX = rawRot < 0.42 || Math.abs(rawRot - Math.PI) < 0.42;
    const isAlongZ = Math.abs(rawRot - Math.PI / 2) < 0.42;
    if ((viewDir === 'front' || viewDir === 'back') && !isAlongX) return '';
    if ((viewDir === 'left' || viewDir === 'right') && !isAlongZ) return '';

    const hx = projectH(tf.position[0], tf.position[2]);
    const pw = ow * scale;
    const yTop = projectY(tf.position[1] + oh / 2);
    const yBot = projectY(tf.position[1] - oh / 2);
    const ph = Math.max(0.6, yBot - yTop);
    const xL = hx - pw / 2;

    const isDoor = op.type === 'door';
    const style = isDoor ? op.doorStyle || 'panel' : op.windowStyle || 'casement';
    const isEmpty = style === 'empty_opening' || style === 'empty_arch';
    const isArch = style === 'arched_double' || style === 'arched_classic' || style === 'empty_arch';
    const isOculus = !isDoor && style === 'oculus_round';

    if (isOculus) {
      const r = Math.min(pw, ph) / 2;
      const cy = (yTop + yBot) / 2;
      return `<g>
        <circle cx="${hx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="#bae6fd" stroke="#0369a1" stroke-width="0.35" />
        <line x1="${(hx - r).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(hx + r).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#0369a1" stroke-width="0.18" />
        <line x1="${hx.toFixed(2)}" y1="${(cy - r).toFixed(2)}" x2="${hx.toFixed(2)}" y2="${(cy + r).toFixed(2)}" stroke="#0369a1" stroke-width="0.18" />
      </g>`;
    }

    if (isArch) {
      const archH = Math.min(pw / 2, ph * (op.archRatio || 0.36));
      const springY = yTop + archH;
      const fillCol = isEmpty ? '#334155' : isDoor ? '#fde68a' : '#bae6fd';
      const strokeCol = isEmpty ? '#0f172a' : isDoor ? '#78350f' : '#0369a1';
      return `<g>
        <path d="M ${xL.toFixed(2)} ${yBot.toFixed(2)} L ${xL.toFixed(2)} ${springY.toFixed(2)} A ${(pw / 2).toFixed(2)} ${archH.toFixed(2)} 0 0 1 ${(xL + pw).toFixed(2)} ${springY.toFixed(2)} L ${(xL + pw).toFixed(2)} ${yBot.toFixed(2)} Z" fill="${fillCol}" stroke="${strokeCol}" stroke-width="0.35" />
        ${!isEmpty ? `<line x1="${hx.toFixed(2)}" y1="${springY.toFixed(2)}" x2="${hx.toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="${strokeCol}" stroke-width="0.18" />` : ''}
      </g>`;
    }

    if (isEmpty) {
      // Lubang kosong murni (tanpa daun pintu / tanpa kaca)
      return `<rect x="${xL.toFixed(2)}" y="${yTop.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" fill="#334155" stroke="#0f172a" stroke-width="0.35" />`;
    }

    if (isDoor) {
      return `<g>
        <rect x="${xL.toFixed(2)}" y="${yTop.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" fill="#fde68a" stroke="#78350f" stroke-width="0.35" />
        <line x1="${hx.toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${hx.toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="#92400e" stroke-width="0.2" />
      </g>`;
    }

    return `<g>
      <rect x="${xL.toFixed(2)}" y="${yTop.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" fill="#bae6fd" stroke="#0369a1" stroke-width="0.35" />
      <line x1="${hx.toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${hx.toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="#0369a1" stroke-width="0.2" />
      <line x1="${xL.toFixed(2)}" y1="${((yTop + yBot) / 2).toFixed(2)}" x2="${(xL + pw).toFixed(2)}" y2="${((yTop + yBot) / 2).toFixed(2)}" stroke="#0369a1" stroke-width="0.16" />
    </g>`;
  };

  // Helper merender Railing / Pagar Besi di atas dinding pada elevasi
  const buildWallRailingElevationSvg = (wall, x0, x1, yWallTop) => {
    const rp = getWallRailingParams(wall);
    if (!rp.enabled) return '';
    const rTop = projectY(wall.position[1] + wall.dimensions[1] / 2 + rp.height);
    updateMaxY(wall.position[1] + wall.dimensions[1] / 2 + rp.height);
    const wSpan = Math.max(0.8, x1 - x0);
    const hSpan = Math.max(0.6, yWallTop - rTop);
    const col = rp.finishSpec.hex === '#f1f5f9' ? '#475569' : rp.finishSpec.hex;
    const lines = [];

    if (rp.style === 'glass_balcony') {
      lines.push(`<rect x="${x0.toFixed(2)}" y="${rTop.toFixed(2)}" width="${wSpan.toFixed(2)}" height="${hSpan.toFixed(2)}" fill="#bae6fd" fill-opacity="0.45" stroke="${col}" stroke-width="0.3" />`);
    } else if (rp.style === 'horizontal_slat' || rp.style === 'wood_steel_combo') {
      const slatCol = rp.style === 'wood_steel_combo' ? '#92400e' : col;
      for (let i = 1; i <= 4; i++) {
        const sy = rTop + (hSpan * i) / 5;
        lines.push(`<line x1="${x0.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${sy.toFixed(2)}" stroke="${slatCol}" stroke-width="0.24" />`);
      }
    } else {
      const nBars = Math.max(3, Math.min(26, Math.round(wSpan / 2.2)));
      for (let i = 1; i < nBars; i++) {
        const bx = x0 + (wSpan * i) / nBars;
        lines.push(`<line x1="${bx.toFixed(2)}" y1="${rTop.toFixed(2)}" x2="${bx.toFixed(2)}" y2="${yWallTop.toFixed(2)}" stroke="${col}" stroke-width="0.18" />`);
      }
    }
    return `<g>
      ${lines.join('')}
      <rect x="${x0.toFixed(2)}" y="${rTop.toFixed(2)}" width="${wSpan.toFixed(2)}" height="${hSpan.toFixed(2)}" fill="none" stroke="${col}" stroke-width="0.32" />
    </g>`;
  };

  // 1. Pelat Lantai & Dak Beton (tampil sebagai garis slab horizontal tegas)
  for (const fl of elements.filter((e) => e.type === 'floor')) {
    const wc = getElementWorldCorners(fl);
    const hs = wc.map((p) => projectH(p.x, p.z));
    const ds = wc.map((p) => projectDepth(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const yTop = projectY(fl.position[1] + fl.dimensions[1] / 2);
    const yBot = projectY(fl.position[1] - fl.dimensions[1] / 2);
    const depth = (Math.min(...ds) + Math.max(...ds)) / 2 - 0.15;
    drawItems.push({
      depth,
      svg: `<rect x="${x0.toFixed(2)}" y="${yTop.toFixed(2)}" width="${Math.max(0.6, x1 - x0).toFixed(2)}" height="${Math.max(0.5, yBot - yTop).toFixed(2)}" fill="#cbd5e1" stroke="#334155" stroke-width="0.28" />`,
    });
  }

  // 2. Dinding (+ Bukaan Pintu/Jendela terikat & Railing Atas Tembok pada kedalaman dinding yang sama!) + Kolom + Balok
  for (const el of elements.filter((e) => e.type === 'wall' || e.type === 'column' || e.type === 'beam')) {
    const wc = getElementWorldCorners(el);
    const hs = wc.map((p) => projectH(p.x, p.z));
    const ds = wc.map((p) => projectDepth(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const topElev = el.position[1] + el.dimensions[1] / 2;
    updateMaxY(topElev);
    const yTop = projectY(topElev);
    const yBot = projectY(el.position[1] - el.dimensions[1] / 2);
    const depth = projectDepth(el.position[0], el.position[2]);
    const isGl = el.type === 'wall' && isGlassWall(el);

    let wallSvg = '';
    if (isGl) {
      const gp = getGlassWallParams(el);
      const wSpan = Math.max(0.6, x1 - x0);
      const hSpan = Math.max(0.6, yBot - yTop);
      const mullions = [];
      for (let c = 1; c < gp.cols; c++) {
        const mx = x0 + (wSpan * c) / gp.cols;
        mullions.push(`<line x1="${mx.toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${mx.toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="${gp.alumSpec.hex}" stroke-width="0.25" />`);
      }
      for (let r = 1; r < gp.rows; r++) {
        const ry = yTop + (hSpan * r) / gp.rows;
        mullions.push(`<line x1="${x0.toFixed(2)}" y1="${ry.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${ry.toFixed(2)}" stroke="${gp.alumSpec.hex}" stroke-width="0.22" />`);
      }
      wallSvg = `<g>
        <rect x="${x0.toFixed(2)}" y="${yTop.toFixed(2)}" width="${wSpan.toFixed(2)}" height="${hSpan.toFixed(2)}" fill="#bae6fd" fill-opacity="0.58" stroke="${gp.alumSpec.hex}" stroke-width="0.4" />
        ${mullions.join('')}
      </g>`;
    } else {
      const fillCol = el.type === 'column' ? '#e2e8f0' : el.type === 'beam' ? '#dbeafe' : '#f8fafc';
      wallSvg = `<rect x="${x0.toFixed(2)}" y="${yTop.toFixed(2)}" width="${Math.max(0.6, x1 - x0).toFixed(2)}" height="${Math.max(0.6, yBot - yTop).toFixed(2)}" fill="${fillCol}" stroke="#0f172a" stroke-width="0.34" />`;
    }

    // Gabungkan pintu/jendela yang menempel pada dinding ini + railing atas dinding ini tepat di kedalaman dindingnya!
    let attachedSvg = '';
    if (el.type === 'wall') {
      const hostedOps = elements.filter((o) => o.hostId === el.id && (o.type === 'door' || o.type === 'window'));
      for (const op of hostedOps) {
        attachedSvg += buildOpeningElevationSvg(op);
      }
      if (hasWallTopRailing(el)) {
        attachedSvg += buildWallRailingElevationSvg(el, x0, x1, yTop);
      }
    }

    drawItems.push({
      depth: el.type === 'column' ? depth + 0.04 : el.type === 'beam' ? depth + 0.02 : depth,
      svg: `${wallSvg}${attachedSvg}`,
    });
  }

  // 2b. Pintu / Jendela berdiri bebas (tanpa hostId, jika ada)
  for (const op of elements.filter((e) => !e.hostId && (e.type === 'door' || e.type === 'window'))) {
    const svg = buildOpeningElevationSvg(op);
    if (svg) {
      drawItems.push({
        depth: projectDepth(op.position[0], op.position[2]) + 0.03,
        svg,
      });
    }
  }

  // 3. Family Kustom (misal: Kanopi Teras Depan — kini benar-benar tampil HANYA di sisi depan & tersembunyi di belakang!)
  for (const fam of elements.filter((e) => e.type === 'family')) {
    const wc = getElementWorldCorners(fam);
    const hs = wc.map((p) => projectH(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const topElev = fam.position[1] + fam.dimensions[1] / 2;
    const botElev = fam.position[1] - fam.dimensions[1] / 2;
    updateMaxY(topElev);
    const yTop = projectY(topElev);
    const yBot = projectY(botElev);
    const wF = Math.max(0.8, x1 - x0);
    const depth = projectDepth(fam.position[0], fam.position[2]);
    const isCanopy = /kanopi|canopy/i.test(fam.name || '');

    const famSvg = isCanopy
      ? `<g>
          <rect x="${x0.toFixed(2)}" y="${yTop.toFixed(2)}" width="${wF.toFixed(2)}" height="${Math.max(0.8, 0.14 * scale).toFixed(2)}" fill="#7dd3fc" fill-opacity="0.72" stroke="#0369a1" stroke-width="0.32" />
          <line x1="${(x0 + 0.5).toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${(x0 + 0.5).toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="#334155" stroke-width="0.38" />
          <line x1="${(x1 - 0.5).toFixed(2)}" y1="${yTop.toFixed(2)}" x2="${(x1 - 0.5).toFixed(2)}" y2="${yBot.toFixed(2)}" stroke="#334155" stroke-width="0.38" />
        </g>`
      : `<rect x="${x0.toFixed(2)}" y="${yTop.toFixed(2)}" width="${wF.toFixed(2)}" height="${Math.max(0.8, yBot - yTop).toFixed(2)}" fill="#e0e7ff" fill-opacity="0.82" stroke="#4338ca" stroke-width="0.3" />`;

    drawItems.push({ depth, svg: famSvg });
  }

  // 4. Roofs (supporting all 8 roof silhouettes, depth-sorted properly!)
  for (const r of elements.filter((e) => e.type === 'roof')) {
    const wc = getElementWorldCorners(r);
    const hs = wc.map((p) => projectH(p.x, p.z));
    const ds = wc.map((p) => projectDepth(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const xm = (x0 + x1) / 2;
    const baseY = r.position[1] - r.dimensions[1] / 2;
    const topY = r.position[1] + r.dimensions[1] / 2;
    updateMaxY(topY);

    const pyBase = projectY(baseY);
    const pyTop = projectY(topY);
    const st = r.roofStyle || 'hip';
    const wRoof = x1 - x0;
    let roofSvg = '';

    if (st === 'flat') {
      roofSvg = `<rect x="${x0.toFixed(2)}" y="${pyTop.toFixed(2)}" width="${wRoof.toFixed(2)}" height="${(pyBase - pyTop).toFixed(2)}" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.45" />`;
    } else if (st === 'dome') {
      roofSvg = `<path d="M ${x0.toFixed(2)} ${pyBase.toFixed(2)} A ${(wRoof / 2).toFixed(2)} ${(pyBase - pyTop).toFixed(2)} 0 0 1 ${x1.toFixed(2)} ${pyBase.toFixed(2)} Z" fill="#a7f3d0" stroke="#065f46" stroke-width="0.45" />`;
    } else if (st === 'butterfly') {
      const pyVal = projectY(baseY + r.dimensions[1] * 0.25);
      roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${x0.toFixed(2)},${pyTop.toFixed(2)} ${xm.toFixed(2)},${pyVal.toFixed(2)} ${x1.toFixed(2)},${pyTop.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fecaca" stroke="#7f1d1d" stroke-width="0.45" />`;
    } else if (st === 'shed') {
      const pyLow = projectY(baseY + r.dimensions[1] * 0.22);
      roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${x0.toFixed(2)},${pyTop.toFixed(2)} ${x1.toFixed(2)},${pyLow.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fecaca" stroke="#7f1d1d" stroke-width="0.45" />`;
    } else if (st === 'mansard') {
      const pyMid = projectY(baseY + r.dimensions[1] * 0.78);
      roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${(x0 + wRoof * 0.14).toFixed(2)},${pyMid.toFixed(2)} ${(x0 + wRoof * 0.26).toFixed(2)},${pyTop.toFixed(2)} ${(x1 - wRoof * 0.26).toFixed(2)},${pyTop.toFixed(2)} ${(x1 - wRoof * 0.14).toFixed(2)},${pyMid.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#cbd5e1" stroke="#1e293b" stroke-width="0.45" />`;
    } else if (st === 'gambrel') {
      const pyBrk = projectY(baseY + r.dimensions[1] * 0.64);
      roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${(x0 + wRoof * 0.18).toFixed(2)},${pyBrk.toFixed(2)} ${xm.toFixed(2)},${pyTop.toFixed(2)} ${(x1 - wRoof * 0.18).toFixed(2)},${pyBrk.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fed7aa" stroke="#7c2d12" stroke-width="0.45" />`;
    } else if (st === 'hip') {
      roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${(x0 + wRoof * 0.2).toFixed(2)},${pyTop.toFixed(2)} ${(x1 - wRoof * 0.2).toFixed(2)},${pyTop.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fecaca" stroke="#7f1d1d" stroke-width="0.45" />`;
    } else {
      const h0 = r.ridgeHeightStart ?? r.dimensions[1];
      const h1 = r.ridgeHeightEnd ?? r.dimensions[1];
      const pyR0 = projectY(baseY + h0);
      const pyR1 = projectY(baseY + h1);
      if (Math.abs(h0 - h1) > 0.08) {
        roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${x0.toFixed(2)},${pyR0.toFixed(2)} ${x1.toFixed(2)},${pyR1.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fecaca" stroke="#7f1d1d" stroke-width="0.45" />`;
      } else {
        roofSvg = `<polygon points="${x0.toFixed(2)},${pyBase.toFixed(2)} ${xm.toFixed(2)},${pyTop.toFixed(2)} ${x1.toFixed(2)},${pyBase.toFixed(2)}" fill="#fecaca" stroke="#7f1d1d" stroke-width="0.45" />`;
      }
    }

    if (r.roofAddons?.cupola) {
      roofSvg += `<rect x="${(xm - 2.4).toFixed(2)}" y="${(pyTop - 5.5).toFixed(2)}" width="4.8" height="5.5" fill="#e2e8f0" stroke="#0f172a" stroke-width="0.3" />`;
    }
    if (r.roofAddons?.chimney) {
      roofSvg += `<rect x="${(x1 - wRoof * 0.22).toFixed(2)}" y="${(pyTop - 4).toFixed(2)}" width="3.2" height="7" fill="#9a3412" stroke="#431407" stroke-width="0.3" />`;
    }

    // Overhang depan atap selalu berada di depan tembok yang ditopangnya -> pakai maxDepth sedikit lebih maju
    drawItems.push({
      depth: Math.max(...ds) + 0.08,
      svg: roofSvg,
    });
  }

  // URUTKAN DARI PALING JAUH KE PALING DEKAT (Painter's Algorithm) agar depan menutupi belakang dengan sempurna!
  drawItems.sort((a, b) => a.depth - b.depth);
  const shapes = drawItems.map((it) => it.svg);
  const clipId = `elev-clip-${viewDir}-${Math.round(vx)}-${Math.round(vy)}`;

  return `
    <g>
      <defs>
        <clipPath id="${clipId}">
          <rect x="${vx + 1}" y="${vy + 7}" width="${vw - 2}" height="${vh - 8}" />
        </clipPath>
      </defs>
      <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.25" />
      <text x="${vx + 4}" y="${vy + 6}" font-family="Arial, sans-serif" font-size="3.1" font-weight="bold" fill="#0f172a">${escXml(title)}</text>
      <g clip-path="url(#${clipId})">
        <!-- Garis Muka Tanah -->
        <line x1="${vx + 6}" y1="${groundY.toFixed(2)}" x2="${vx + vw - 6}" y2="${groundY.toFixed(2)}" stroke="#0f172a" stroke-width="0.6" />
        ${shapes.join('\n')}
        ${renderMeasurementsElevationSvg(measurements, projectH, projectY, unit, isGray)}
      </g>
      <!-- Elevasi Vertikal -->
      <text x="${vx + vw - 4}" y="${(groundY - 1).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" fill="#334155">±0.00</text>
      <text x="${vx + vw - 4}" y="${(projectY(3.5) - 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" fill="#0284c7">+3.50</text>
      <text x="${vx + vw - 4}" y="${(projectY(highestY) - 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#991b1b">${fmtElev(highestY)}</text>
      ${svgDimLine(centerX - (horizSpan * scale) / 2, groundY + 6.5, centerX + (horizSpan * scale) / 2, groundY + 6.5, fmtDim(horizSpan, unit), false, '#334155', 2.3)}
      ${svgDimLine(vx + 11, projectY(highestY), vx + 11, groundY, fmtDim(highestY, unit), true, '#334155', 2.3)}
    </g>`;
}

function buildSheetARS03(elements, meta, pageIdx, totalPages, measurements = []) {
  const unit = meta.unit || 'mm';
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const content = `
    <text x="28" y="19" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">TAMPAK BANGUNAN — 4 SISI ORTOGRAFIK</text>
    <line x1="28" y1="21" x2="160" y2="21" stroke="#0f172a" stroke-width="0.45" />
    ${renderElevationPanel(elements, 'front', 'TAMPAK DEPAN (SELATAN)', 26, 25, 152, 124, unit, measurements, isGray)}
    ${renderElevationPanel(elements, 'back', 'TAMPAK BELAKANG (UTARA)', 184, 25, 152, 124, unit, measurements, isGray)}
    ${renderElevationPanel(elements, 'right', 'TAMPAK SAMPING KANAN (TIMUR)', 26, 155, 152, 124, unit, measurements, isGray)}
    ${renderElevationPanel(elements, 'left', 'TAMPAK SAMPING KIRI (BARAT)', 184, 155, 152, 124, unit, measurements, isGray)}
  `;
  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[2], pageIdx, totalPages, meta, 'AUTO / 1:100', content);
}

// =========================================================================
// LEMBAR 4: ARS-04 — POTONGAN BANGUNAN (A-A & B-B)
// =========================================================================
function renderSectionPanel(elements, axis, title, vx, vy, vw, vh, unit, measurements = [], isGray = true) {
  const bounds = getModelBounds(elements);
  const horizSpan = axis === 'A' ? bounds.w : bounds.d;
  const minY = Math.min(-0.8, bounds.minY);
  const maxY = Math.max(5.4, bounds.maxY);
  const scale = Math.min((vw - 44) / (horizSpan + 2.2), (vh - 28) / (maxY - minY + 1.2));
  const groundY = vy + vh - 22;
  const centerX = vx + vw / 2;

  const pX = (x, z) => (axis === 'A' ? centerX + (x - bounds.cx) * scale : centerX + (z - bounds.cz) * scale);
  const pY = (y) => groundY - y * scale;

  const shapes = [];

  // Lapisan Tanah Bawah
  shapes.push(`<rect x="${vx + 8}" y="${groundY.toFixed(2)}" width="${vw - 16}" height="14" fill="url(#hatchEarth)" stroke="none" />`);
  shapes.push(`<line x1="${vx + 8}" y1="${groundY.toFixed(2)}" x2="${vx + vw - 8}" y2="${groundY.toFixed(2)}" stroke="#0f172a" stroke-width="0.55" />`);

  // Pondasi & Pelat Lantai Terpotong
  for (const el of elements.filter((e) => e.type === 'foundation' || e.type === 'floor')) {
    const wc = getElementWorldCorners(el);
    const hs = wc.map((p) => pX(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const y0 = pY(el.position[1] + el.dimensions[1] / 2);
    const y1 = pY(el.position[1] - el.dimensions[1] / 2);
    shapes.push(`<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${Math.max(1.2, x1 - x0).toFixed(2)}" height="${Math.max(1.0, y1 - y0).toFixed(2)}" fill="url(#hatchConcrete)" stroke="#0f172a" stroke-width="0.4" />`);
  }

  // Dinding Terpotong + Balok Ring + Plafon
  for (const el of elements.filter((e) => e.type === 'wall' || e.type === 'beam' || e.type === 'ceiling')) {
    const wc = getElementWorldCorners(el);
    const hs = wc.map((p) => pX(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const y0 = pY(el.position[1] + el.dimensions[1] / 2);
    const y1 = pY(el.position[1] - el.dimensions[1] / 2);
    const isNarrowCut = x1 - x0 < 5.5;
    const fill = el.type === 'beam' ? '#0f172a' : isNarrowCut ? 'url(#hatchWall)' : '#f8fafc';
    shapes.push(`<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${Math.max(1.2, x1 - x0).toFixed(2)}" height="${Math.max(0.7, y1 - y0).toFixed(2)}" fill="${fill}" stroke="#0f172a" stroke-width="${isNarrowCut || el.type === 'beam' ? '0.45' : '0.25'}" />`);
  }

  // Profil Tangga Multi-Lantai pada Potongan
  for (const st of elements.filter((e) => e.type === 'stair')) {
    const wc = getElementWorldCorners(st);
    const hs = wc.map((p) => pX(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const yBot = pY(st.position[1] - st.dimensions[1] / 2);
    const yTop = pY(st.position[1] + st.dimensions[1] / 2);
    const stepsDraw = 8;
    const pts = [`${x0.toFixed(2)},${yBot.toFixed(2)}`];
    for (let s = 0; s < stepsDraw; s++) {
      const sx1 = x0 + ((x1 - x0) * s) / stepsDraw;
      const sx2 = x0 + ((x1 - x0) * (s + 1)) / stepsDraw;
      const sy = yBot + ((yTop - yBot) * (s + 1)) / stepsDraw;
      pts.push(`${sx1.toFixed(2)},${sy.toFixed(2)}`, `${sx2.toFixed(2)},${sy.toFixed(2)}`);
    }
    pts.push(`${x1.toFixed(2)},${(yTop + 2.2).toFixed(2)}`, `${x0.toFixed(2)},${(yBot + 2.2).toFixed(2)}`);
    shapes.push(`<polygon points="${pts.join(' ')}" fill="#fde68a" stroke="#92400e" stroke-width="0.35" />`);
  }

  // Profil Atap & Garis Kuda-Kuda Struktural
  let peakY = 3.5;
  for (const r of elements.filter((e) => e.type === 'roof')) {
    const wc = getElementWorldCorners(r);
    const hs = wc.map((p) => pX(p.x, p.z));
    const x0 = Math.min(...hs);
    const x1 = Math.max(...hs);
    const xm = (x0 + x1) / 2;
    const baseY = r.position[1] - r.dimensions[1] / 2;
    const topY = r.position[1] + r.dimensions[1] / 2;
    if (topY > peakY) peakY = topY;
    const pyB = pY(baseY);
    const pyT = pY(topY);

    shapes.push(`<polygon points="${x0.toFixed(2)},${pyB.toFixed(2)} ${xm.toFixed(2)},${pyT.toFixed(2)} ${x1.toFixed(2)},${pyB.toFixed(2)}" fill="#fef2f2" stroke="#7f1d1d" stroke-width="0.55" />`);
    // Kuda-kuda (truss web lines)
    shapes.push(`<line x1="${xm.toFixed(2)}" y1="${pyT.toFixed(2)}" x2="${xm.toFixed(2)}" y2="${pyB.toFixed(2)}" stroke="#991b1b" stroke-width="0.28" stroke-dasharray="1.8 0.8" />`);
    shapes.push(`<line x1="${((x0 + xm) / 2).toFixed(2)}" y1="${((pyB + pyT) / 2).toFixed(2)}" x2="${xm.toFixed(2)}" y2="${pyB.toFixed(2)}" stroke="#991b1b" stroke-width="0.25" />`);
    shapes.push(`<line x1="${((x1 + xm) / 2).toFixed(2)}" y1="${((pyB + pyT) / 2).toFixed(2)}" x2="${xm.toFixed(2)}" y2="${pyB.toFixed(2)}" stroke="#991b1b" stroke-width="0.25" />`);
  }

  // Elevasi & Dimensi Vertikal Potongan
  const dimX = vx + 16;
  const noteX = vx + vw - 6;

  return `
    <g>
      <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.25" />
      <text x="${vx + 4}" y="${vy + 6}" font-family="Arial, sans-serif" font-size="3.3" font-weight="bold" fill="#0f172a">${escXml(title)}</text>
      ${shapes.join('\n')}
      ${svgDimLine(dimX, pY(3.5), dimX, pY(0), fmtDim(3.5, unit), true, '#0f172a', 2.4)}
      ${svgDimLine(dimX, pY(peakY), dimX, pY(3.5), fmtDim(peakY - 3.5, unit), true, '#991b1b', 2.4)}
      ${svgDimLine(dimX - 7, pY(peakY), dimX - 7, pY(0), `TOTAL: ${fmtDim(peakY, unit)}`, true, '#0f172a', 2.5)}
      <!-- Level Callouts -->
      <text x="${noteX}" y="${(pY(-0.5) + 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" fill="#475569">Pondasi (-0.50)</text>
      <text x="${noteX}" y="${(pY(0) - 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#0f172a">Lantai Dasar (±0.00)</text>
      <text x="${noteX}" y="${(pY(3.5) - 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" fill="#0284c7">Ring Balok (+3.50)</text>
      <text x="${noteX}" y="${(pY(peakY) - 0.8).toFixed(2)}" text-anchor="end" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#991b1b">Puncak Atap (${fmtElev(peakY)})</text>
    </g>`;
}

function buildSheetARS04(elements, meta, pageIdx, totalPages, measurements = []) {
  const unit = meta.unit || 'mm';
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const content = `
    <text x="28" y="19" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">POTONGAN BANGUNAN — STRUKTURAL &amp; ELEVASI VERTIKAL</text>
    <line x1="28" y1="21" x2="195" y2="21" stroke="#0f172a" stroke-width="0.45" />
    ${renderSectionPanel(elements, 'A', 'POTONGAN A-A (MEMANJANG SUMBU X)', 26, 25, 310, 124, unit, measurements, isGray)}
    ${renderSectionPanel(elements, 'B', 'POTONGAN B-B (MELINTANG SUMBU Z)', 26, 155, 310, 124, unit, measurements, isGray)}
  `;
  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[3], pageIdx, totalPages, meta, 'AUTO / 1:100', content);
}

// =========================================================================
// LEMBAR 5: STR-01 — RENCANA PONDASI, KOLOM & BALOK STRUKTUR
// =========================================================================
function buildSheetSTR01(elements, levels, activeLevel, meta, pageIdx, totalPages, measurements = []) {
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const bounds = getModelBounds(elements);
  const tr = createPlanTransform(bounds, 30, 32, 200, 236, 2.6, meta.scaleOverride);
  const unit = meta.unit || 'mm';

  const structEls = elements.filter((e) => ['foundation', 'column', 'beam'].includes(e.type));
  const structShapes = [];

  for (const el of structEls) {
    const cx = tr.toX(el.position[0]);
    const cy = tr.toY(el.position[2]);
    const sw = Math.max(1.5, el.dimensions[0] * tr.mmPerM);
    const sd = Math.max(1.5, el.dimensions[2] * tr.mmPerM);
    const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;

    if (el.type === 'foundation') {
      structShapes.push(`
        <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
          <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="url(#hatchConcrete)" stroke="#475569" stroke-width="0.4" stroke-dasharray="1.8 1" />
          <text x="0" y="${(sd / 2 + 3.2).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#334155">${escXml(el.name)}</text>
        </g>`);
    } else if (el.type === 'beam') {
      structShapes.push(`
        <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
          <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="#fef3c7" fill-opacity="0.7" stroke="#d97706" stroke-width="0.4" stroke-dasharray="2.5 1" />
          <text x="0" y="${(-sd / 2 - 1.2).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#b45309">${escXml(el.name)}</text>
        </g>`);
    } else if (el.type === 'column') {
      structShapes.push(`
        <g>
          <rect x="${(cx - sw / 2).toFixed(2)}" y="${(cy - sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="#0f172a" stroke="#0f172a" stroke-width="0.35" />
          <text x="${(cx + sw / 2 + 1.5).toFixed(2)}" y="${(cy + 1).toFixed(2)}" font-family="Arial, sans-serif" font-size="2.2" font-weight="bold" fill="#0f172a">${escXml(el.name)}</text>
        </g>`);
    }
  }

  // Tabel Jadwal Struktur di sisi kanan area gambar (x: 238..336)
  const rowsSvg = structEls.slice(0, 18).map((el, idx) => {
    const ry = 46 + idx * 7.5;
    const dimTxt = `${fmtDim(el.dimensions[0], unit)}×${fmtDim(el.dimensions[1], unit)}×${fmtDim(el.dimensions[2], unit)}`;
    return `
      <line x1="238" y1="${ry + 2}" x2="338" y2="${ry + 2}" stroke="#e2e8f0" stroke-width="0.2" />
      <text x="240" y="${ry}" font-size="2.2" font-weight="bold">${escXml(el.type.toUpperCase())}</text>
      <text x="260" y="${ry}" font-size="2.2">${escXml(el.name.slice(0, 18))}</text>
      <text x="336" y="${ry}" text-anchor="end" font-size="2.1" font-family="monospace">${dimTxt}</text>`;
  }).join('\n');

  const content = `
    <text x="28" y="19.5" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">RENCANA PONDASI, KOLOM &amp; BALOK STRUKTUR — SKALA ${tr.scaleText}</text>
    <line x1="28" y1="21.5" x2="195" y2="21.5" stroke="#0f172a" stroke-width="0.45" />

    ${renderPlanGeometrySvg(elements, activeLevel, tr, { faint: true, showRooms: false, showOpenings: false })}
    ${structShapes.join('\n')}
    ${renderMeasurementsPlanSvg(measurements, tr, unit, isGray, activeLevel)}
    ${svgDimLine(tr.toX(bounds.minX), tr.toY(bounds.minZ) - 10, tr.toX(bounds.maxX), tr.toY(bounds.minZ) - 10, fmtDim(bounds.w, unit), false, '#0f172a', 2.6)}
    ${svgDimLine(tr.toX(bounds.minX) - 10, tr.toY(bounds.minZ), tr.toX(bounds.minX) - 10, tr.toY(bounds.maxZ), fmtDim(bounds.d, unit), true, '#0f172a', 2.6)}

    <!-- Tabel Jadwal Struktur -->
    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="238" y="30" width="100" height="248" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="238" y="30" width="100" height="8" fill="#0f172a" />
      <text x="241" y="35.5" font-size="2.8" font-weight="bold" fill="#ffffff">JADWAL ELEMEN STRUKTUR (${structEls.length})</text>
      <text x="240" y="42" font-size="2.1" font-weight="bold" fill="#64748b">TIPE</text>
      <text x="260" y="42" font-size="2.1" font-weight="bold" fill="#64748b">NAMA</text>
      <text x="336" y="42" text-anchor="end" font-size="2.1" font-weight="bold" fill="#64748b">DIMENSI (${unit})</text>
      <line x1="238" y1="43.5" x2="338" y2="43.5" stroke="#0f172a" stroke-width="0.25" />
      ${rowsSvg || '<text x="241" y="52" font-size="2.4" fill="#64748b">Belum ada pondasi/kolom/balok.</text>'}

      <rect x="241" y="232" width="94" height="42" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.25" />
      <text x="244" y="237.5" font-size="2.5" font-weight="bold" fill="#0f172a">SPESIFIKASI STRUKTUR STANDAR:</text>
      <text x="244" y="243" font-size="2.15" fill="#334155">• Mutu Beton Struktur Utama : K-300 (fc 25 MPa)</text>
      <text x="244" y="248" font-size="2.15" fill="#334155">• Mutu Beton Praktis / Sloof : K-225 (fc 19 MPa)</text>
      <text x="244" y="253" font-size="2.15" fill="#334155">• Besi Tulangan Utama : BJTD-40 Ulir (D13 / D16)</text>
      <text x="244" y="258" font-size="2.15" fill="#334155">• Begel / Sengkang : BJTP-24 Polos Ø8 - 150 mm</text>
      <text x="244" y="263" font-size="2.15" fill="#334155">• Selimut Beton Pondasi : 50 mm | Kolom/Balok : 30 mm</text>
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[4], pageIdx, totalPages, meta, tr.scaleText, content);
}

// =========================================================================
// LEMBAR 6: ARS-05 — RENCANA ATAP & DETAIL KEMIRINGAN
// =========================================================================
function buildSheetARS05(elements, activeLevel, meta, pageIdx, totalPages) {
  const bounds = getModelBounds(elements);
  const tr = createPlanTransform(bounds, 30, 32, 205, 236, 2.8, meta.scaleOverride);
  const unit = meta.unit || 'mm';
  const roofs = elements.filter((e) => e.type === 'roof');

  const roofDetailsSvg = roofs.map((r) => {
    const wc = getElementWorldCorners(r);
    const pts = wc.map((p) => `${tr.toX(p.x).toFixed(2)},${tr.toY(p.z).toFixed(2)}`).join(' ');
    const cx = tr.toX(r.position[0]);
    const cy = tr.toY(r.position[2]);
    const rotDeg = -((r.rotation?.[1] || 0) * 180) / Math.PI;
    const rCorners = getRoofLocalCorners(r);
    const ridgeAxis = r.ridgeAxis || (r.dimensions[0] >= r.dimensions[2] ? 'x' : 'z');
    const rPts = computeRoofRidgeLocalPoints(rCorners, r.roofStyle || 'hip', ridgeAxis, {
      valleyExtendStart: r.valleyExtendStart || 0,
      valleyExtendEnd: r.valleyExtendEnd || 0,
    });

    let innerLines = '';
    if (r.roofStyle === 'dome') {
      innerLines = `<ellipse cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="${(r.dimensions[0] * tr.mmPerM / 2).toFixed(2)}" ry="${(r.dimensions[2] * tr.mmPerM / 2).toFixed(2)}" fill="#ecfdf5" stroke="#065f46" stroke-width="0.55" />`;
    } else if (rPts) {
      innerLines = `
        <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
          <line x1="${(rPts[0][0] * tr.mmPerM).toFixed(2)}" y1="${(rPts[0][1] * tr.mmPerM).toFixed(2)}" x2="${(rPts[1][0] * tr.mmPerM).toFixed(2)}" y2="${(rPts[1][1] * tr.mmPerM).toFixed(2)}" stroke="#7f1d1d" stroke-width="0.7" />
        </g>`;
    }

    const styleObj = ROOF_STYLES_META.find((s) => s.id === (r.roofStyle || 'hip'));
    return `
      ${r.roofStyle !== 'dome' ? `<polygon points="${pts}" fill="#fff1f2" fill-opacity="0.75" stroke="#991b1b" stroke-width="0.55" />` : ''}
      ${innerLines}
      <text x="${cx.toFixed(2)}" y="${(cy - 1.5).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.7" font-weight="bold" fill="#7f1d1d">${escXml(r.name)}</text>
      <text x="${cx.toFixed(2)}" y="${(cy + 2.2).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.2" fill="#991b1b">${escXml(styleObj?.shortName || r.roofStyle)} • ${r.pitchDeg ?? 28}° • Overhang ${(r.overhang ?? 0.6).toFixed(1)}m</text>`;
  }).join('\n');

  const roofTableRows = roofs.map((r, idx) => {
    const ry = 46 + idx * 18;
    const styleObj = ROOF_STYLES_META.find((s) => s.id === (r.roofStyle || 'hip'));
    const addonsList = ROOF_ADDONS_META.filter((a) => r.roofAddons?.[a.id]).map((a) => a.name.split(' ')[0]).join(', ') || 'Standar';
    return `
      <rect x="242" y="${ry - 4}" width="92" height="15.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.25" />
      <text x="244" y="${ry}" font-size="2.4" font-weight="bold" fill="#7f1d1d">${idx + 1}. ${escXml(r.name.slice(0, 26))}</text>
      <text x="244" y="${ry + 4.2}" font-size="2.1" fill="#334155">Tipe: ${escXml(styleObj?.name || r.roofStyle)} | Pitch: ${r.pitchDeg ?? 28}°</text>
      <text x="244" y="${ry + 8.0}" font-size="2.1" fill="#334155">Ukuran: ${fmtDim(r.dimensions[0], unit)} × ${fmtDim(r.dimensions[2], unit)} (H=${r.dimensions[1]}m)</text>
      <text x="244" y="${ry + 11.2}" font-size="2.0" fill="#0369a1">Aksesori: ${escXml(addonsList)}</text>`;
  }).join('\n');

  const content = `
    <text x="28" y="19.5" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">RENCANA ATAP, KEMIRINGAN &amp; AKSESORI — SKALA ${tr.scaleText}</text>
    <line x1="28" y1="21.5" x2="195" y2="21.5" stroke="#0f172a" stroke-width="0.45" />

    ${renderPlanGeometrySvg(elements, activeLevel, tr, { faint: true, showRooms: false, showOpenings: false })}
    ${roofDetailsSvg}
    ${svgDimLine(tr.toX(bounds.minX), tr.toY(bounds.minZ) - 10, tr.toX(bounds.maxX), tr.toY(bounds.minZ) - 10, fmtDim(bounds.w, unit), false, '#7f1d1d', 2.6)}
    ${svgDimLine(tr.toX(bounds.minX) - 10, tr.toY(bounds.minZ), tr.toX(bounds.minX) - 10, tr.toY(bounds.maxZ), fmtDim(bounds.d, unit), true, '#7f1d1d', 2.6)}

    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="239" y="30" width="98" height="248" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="239" y="30" width="98" height="8" fill="#7f1d1d" />
      <text x="242" y="35.5" font-size="2.7" font-weight="bold" fill="#ffffff">DATA TEKNIS ATAP (${roofs.length} UNIT)</text>
      ${roofTableRows || '<text x="242" y="50" font-size="2.4" fill="#64748b">Belum ada elemen atap.</text>'}
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[5], pageIdx, totalPages, meta, tr.scaleText, content);
}

// =========================================================================
// LEMBAR 7: ARS-06 — RENCANA & DETAIL KUSEN PINTU + JENDELA
// =========================================================================
function buildSheetARS06(elements, materials, meta, pageIdx, totalPages) {
  const unit = meta.unit || 'mm';
  const openings = elements.filter((e) => e.type === 'door' || e.type === 'window');
  let dNum = 1;
  let wNum = 1;
  const tagged = openings.map((op) => ({
    ...op,
    code: op.type === 'door' ? `P${dNum++}` : `J${wNum++}`,
  }));

  // Render Front Elevation Cards (max 8 cards in 4x2 grid on upper area y: 26..178)
  const cardsSvg = tagged.slice(0, 8).map((op, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const bx = 26 + col * 78;
    const by = 26 + row * 78;
    const bw = 74;
    const bh = 74;

    const [ow, oh] = op.dimensions;
    const sill = op.sillHeight ?? (op.type === 'window' ? 0.95 : 0);
    const drawScale = Math.min(44 / Math.max(0.8, ow), 44 / Math.max(1.0, oh + sill));
    const pw = ow * drawScale;
    const ph = oh * drawScale;
    const floorLineY = by + bh - 12;
    const rectY = floorLineY - (sill + oh) * drawScale;
    const rectX = bx + bw / 2 - pw / 2;

    const innerDetail =
      op.type === 'door'
        ? `<rect x="${rectX.toFixed(2)}" y="${rectY.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" fill="#fef3c7" stroke="#78350f" stroke-width="0.5" />
           <rect x="${(rectX + 1.4).toFixed(2)}" y="${(rectY + 1.4).toFixed(2)}" width="${Math.max(1, pw - 2.8).toFixed(2)}" height="${Math.max(1, ph - 1.4).toFixed(2)}" fill="none" stroke="#92400e" stroke-width="0.25" />
           <circle cx="${(rectX + pw - 3).toFixed(2)}" cy="${(rectY + ph * 0.54).toFixed(2)}" r="0.9" fill="#b45309" />`
        : `<rect x="${rectX.toFixed(2)}" y="${rectY.toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" fill="#e0f2fe" stroke="#0369a1" stroke-width="0.5" />
           <line x1="${(rectX + pw / 2).toFixed(2)}" y1="${rectY.toFixed(2)}" x2="${(rectX + pw / 2).toFixed(2)}" y2="${(rectY + ph).toFixed(2)}" stroke="#0369a1" stroke-width="0.3" />
           <line x1="${rectX.toFixed(2)}" y1="${(rectY + ph / 2).toFixed(2)}" x2="${(rectX + pw).toFixed(2)}" y2="${(rectY + ph / 2).toFixed(2)}" stroke="#0284c7" stroke-width="0.2" stroke-dasharray="1 0.8" />`;

    return `
      <g>
        <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.3" />
        <rect x="${bx}" y="${by}" width="${bw}" height="6.5" fill="${op.type === 'door' ? '#92400e' : '#0369a1'}" />
        <text x="${bx + 3}" y="${by + 4.5}" font-family="Arial, sans-serif" font-size="2.8" font-weight="bold" fill="#ffffff">${op.code} — ${escXml(op.name.slice(0, 18))}</text>
        <line x1="${bx + 6}" y1="${floorLineY.toFixed(2)}" x2="${bx + bw - 6}" y2="${floorLineY.toFixed(2)}" stroke="#0f172a" stroke-width="0.45" />
        ${innerDetail}
        ${svgDimLine(rectX, rectY - 3.5, rectX + pw, rectY - 3.5, fmtDim(ow, unit), false, '#0f172a', 2.2)}
        ${svgDimLine(rectX - 4, rectY, rectX - 4, rectY + ph, fmtDim(oh, unit), true, '#0f172a', 2.2)}
        <text x="${bx + bw / 2}" y="${by + bh - 4}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.1" fill="#475569">Sill: ${fmtElev(sill)} | Tipe: ${escXml(op.doorStyle || op.windowStyle || 'standar')}</text>
      </g>`;
  }).join('\n');

  // Tabel Jadwal Kusen di bagian bawah (y: 186..280)
  const scheduleRows = tagged.slice(0, 12).map((op, idx) => {
    const ry = 200 + idx * 6.3;
    const matName = materials[op.material]?.name || op.material;
    const sill = op.sillHeight ?? (op.type === 'window' ? 0.95 : 0);
    return `
      <line x1="26" y1="${ry + 1.8}" x2="336" y2="${ry + 1.8}" stroke="#e2e8f0" stroke-width="0.2" />
      <text x="29" y="${ry}" font-size="2.2" font-weight="bold">${op.code}</text>
      <text x="45" y="${ry}" font-size="2.2">${escXml(op.name)}</text>
      <text x="118" y="${ry}" font-size="2.2">${op.type === 'door' ? 'PINTU' : 'JENDELA'} (${escXml(op.doorStyle || op.windowStyle || 'std')})</text>
      <text x="188" y="${ry}" font-size="2.2" font-family="monospace">${fmtDim(op.dimensions[0], unit)} × ${fmtDim(op.dimensions[1], unit)}</text>
      <text x="232" y="${ry}" font-size="2.2" font-family="monospace">${fmtElev(sill)}</text>
      <text x="256" y="${ry}" font-size="2.1">${escXml(matName.slice(0, 32))}</text>`;
  }).join('\n');

  const content = `
    <text x="28" y="19.5" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">DETAIL KUSEN PINTU &amp; JENDELA (SKALA 1 : 50)</text>
    <line x1="28" y1="21.5" x2="170" y2="21.5" stroke="#0f172a" stroke-width="0.45" />
    ${cardsSvg || '<text x="30" y="50" font-family="Arial, sans-serif" font-size="3.5" fill="#64748b">Belum ada pintu atau jendela pada model.</text>'}

    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="26" y="185" width="310" height="94" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="26" y="185" width="310" height="7" fill="#0f172a" />
      <text x="29" y="190" font-size="2.7" font-weight="bold" fill="#ffffff">TABEL JADWAL KUSEN, PINTU &amp; JENDELA (TOTAL: ${tagged.length} UNIT)</text>
      <text x="29" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">KODE</text>
      <text x="45" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">NAMA ELEMEN</text>
      <text x="118" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">JENIS &amp; MODEL 3D</text>
      <text x="188" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">UKURAN L×T (${unit})</text>
      <text x="232" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">SILL</text>
      <text x="256" y="195.8" font-size="2.1" font-weight="bold" fill="#64748b">SPESIFIKASI MATERIAL</text>
      <line x1="26" y1="197.2" x2="336" y2="197.2" stroke="#0f172a" stroke-width="0.25" />
      ${scheduleRows}
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[6], pageIdx, totalPages, meta, '1 : 50', content);
}

// =========================================================================
// LEMBAR 8: MEP-01 — RENCANA MEP, CLASH STATUS & REKAPITULASI RAB
// =========================================================================
function buildSheetMEP01(elements, levels, activeLevel, materials, families, clashes, budgetConfig, meta, pageIdx, totalPages, measurements = []) {
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const unit = meta.unit || 'mm';
  const bounds = getModelBounds(elements);
  const tr = createPlanTransform(bounds, 28, 32, 166, 236, 2.5, meta.scaleOverride);
  const { rows, grandTotal, totalNetVolume } = generateRABSummary(elements, levels, materials, families);

  // Jalur Pipa Plumbing, Pipa PVC, Ducting HVAC, & Instalasi ELECTRICITY + Auto-Kabel
  const elecNet = buildAutoElectricityCables(elements, levels);
  const elecCableSvg = elecNet.cableSegments
    .map((seg) => `<line x1="${tr.toX(seg.a[0]).toFixed(2)}" y1="${tr.toY(seg.a[2]).toFixed(2)}" x2="${tr.toX(seg.b[0]).toFixed(2)}" y2="${tr.toY(seg.b[2]).toFixed(2)}" stroke="#d97706" stroke-width="0.48" stroke-dasharray="2 0.8" />`)
    .join('\n');

  const mepShapes = [
    elecCableSvg,
    ...elements
      .filter((e) => e.type === 'pipe' || e.type === 'duct' || e.type === 'electricity' || e.type === 'pvcPipe')
      .map((el) => {
        const cx = tr.toX(el.position[0]);
        const cy = tr.toY(el.position[2]);
        const sw = Math.max(2.2, el.dimensions[0] * tr.mmPerM);
        const sd = Math.max(1.8, el.dimensions[2] * tr.mmPerM);
        const rotDeg = -((el.rotation?.[1] || 0) * 180) / Math.PI;
        const col = el.type === 'electricity' ? '#d97706' : el.type === 'duct' ? '#9333ea' : '#0284c7';
        return `
          <g transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(2)})">
            <rect x="${(-sw / 2).toFixed(2)}" y="${(-sd / 2).toFixed(2)}" width="${sw.toFixed(2)}" height="${sd.toFixed(2)}" fill="${col}" fill-opacity="0.35" stroke="${col}" stroke-width="0.55" />
            <text x="0" y="${(-sd / 2 - 1.3).toFixed(2)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="2.0" font-weight="bold" fill="${col}">${escXml(el.name.slice(0, 16))}</text>
          </g>`;
      }),
  ].join('\n');

  const clashMarkers = clashes
    .map((c) => {
      const cx = tr.toX(c.point[0]);
      const cy = tr.toY(c.point[2]);
      return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="3.4" fill="#ef4444" fill-opacity="0.25" stroke="#dc2626" stroke-width="0.5" />`;
    })
    .join('\n');

  // Rekap RAB dikelompokkan per kategori tipe elemen
  const grouped = {};
  for (const r of rows) {
    if (!grouped[r.type]) grouped[r.type] = { type: r.type, count: 0, qty: 0, unit: r.unit, cost: 0 };
    grouped[r.type].count += 1;
    grouped[r.type].qty += r.quantity;
    grouped[r.type].cost += r.totalCost;
  }
  const groupList = Object.values(grouped).sort((a, b) => b.cost - a.cost);

  const rabRowsSvg = groupList.slice(0, 14).map((g, idx) => {
    const ry = 54 + idx * 10.5;
    return `
      <line x1="202" y1="${ry + 3}" x2="337" y2="${ry + 3}" stroke="#e2e8f0" stroke-width="0.2" />
      <text x="204" y="${ry}" font-size="2.3" font-weight="bold">${escXml(g.type)}</text>
      <text x="236" y="${ry}" font-size="2.2" fill="#475569">${g.count} item</text>
      <text x="276" y="${ry}" text-anchor="end" font-size="2.2" font-family="monospace">${g.qty.toFixed(2)} ${escXml(g.unit)}</text>
      <text x="335" y="${ry}" text-anchor="end" font-size="2.3" font-family="monospace" font-weight="bold" fill="#065f46">Rp ${Math.round(g.cost).toLocaleString('id-ID')}</text>`;
  }).join('\n');

  const budgetNote =
    budgetConfig?.mode === 'capped'
      ? `Pagu Anggaran Tersedia: Rp ${Math.round(budgetConfig.maxBudget).toLocaleString('id-ID')} | Sisa: Rp ${Math.round(budgetConfig.maxBudget - grandTotal).toLocaleString('id-ID')}`
      : 'Skema: Anggaran dari Hasil Kerja Total (Open BOQ)';

  const content = `
    <text x="28" y="19.5" font-family="Arial, sans-serif" font-size="4.4" font-weight="bold" fill="#0f172a">RENCANA MEP, KOORDINASI CLASH &amp; REKAPITULASI RAB</text>
    <line x1="28" y1="21.5" x2="205" y2="21.5" stroke="#0f172a" stroke-width="0.45" />

    <!-- Denah MEP Kiri -->
    <rect x="26" y="28" width="170" height="250" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.3" />
    ${renderPlanGeometrySvg(elements, activeLevel, tr, { faint: true, showRooms: false, showOpenings: true })}
    ${mepShapes}
    ${renderMeasurementsPlanSvg(measurements, tr, unit, isGray, activeLevel)}
    ${clashMarkers}
    <rect x="29" y="261" width="164" height="14" fill="${clashes.length === 0 ? '#ecfdf5' : '#fef2f2'}" stroke="${clashes.length === 0 ? '#10b981' : '#dc2626'}" stroke-width="0.3" />
    <text x="33" y="266.8" font-family="Arial, sans-serif" font-size="2.5" font-weight="bold" fill="${clashes.length === 0 ? '#065f46' : '#991b1b'}">
      STATUS KOORDINASI BIM: ${clashes.length === 0 ? '0 CLASH — SIAP PELAKSANAAN LAPANGAN' : `${clashes.length} CLASH TERDETEKSI — PERLU AUTO-FIX SEBELUM KONSTRUKSI`}
    </text>
    <text x="33" y="271.8" font-family="Arial, sans-serif" font-size="2.1" fill="#334155">
      Biru: Pipa Plumbing Air Bersih  |  Ungu: Ducting HVAC  |  Merah: Titik Tabrakan (Clash)
    </text>

    <!-- Rekapitulasi RAB Kanan -->
    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="202" y="28" width="135" height="250" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="202" y="28" width="135" height="9" fill="#065f46" />
      <text x="205" y="34" font-size="2.9" font-weight="bold" fill="#ffffff">REKAPITULASI BOQ &amp; RAB PROYEK</text>
      <text x="204" y="42.5" font-size="2.1" font-weight="bold" fill="#64748b">PEKERJAAN</text>
      <text x="236" y="42.5" font-size="2.1" font-weight="bold" fill="#64748b">ITEM</text>
      <text x="276" y="42.5" text-anchor="end" font-size="2.1" font-weight="bold" fill="#64748b">KUANTITAS</text>
      <text x="335" y="42.5" text-anchor="end" font-size="2.1" font-weight="bold" fill="#64748b">SUBTOTAL (IDR)</text>
      <line x1="202" y1="44.5" x2="337" y2="44.5" stroke="#0f172a" stroke-width="0.3" />
      ${rabRowsSvg}

      <rect x="202" y="242" width="135" height="36" fill="#0f172a" />
      <text x="206" y="249" font-size="2.4" fill="#94a3b8" font-weight="bold">TOTAL VOLUME NETTO STRUKTUR/ARS: ${totalNetVolume.toFixed(2)} m³</text>
      <text x="206" y="255" font-size="2.3" fill="#cbd5e1">${escXml(budgetNote)}</text>
      <line x1="206" y1="259" x2="333" y2="259" stroke="#334155" stroke-width="0.3" />
      <text x="206" y="266" font-size="2.6" fill="#34d399" font-weight="bold">GRAND TOTAL ESTIMASI RAB:</text>
      <text x="333" y="273" text-anchor="end" font-size="5.2" font-family="monospace" font-weight="bold" fill="#34d399">Rp ${Math.round(grandTotal).toLocaleString('id-ID')}</text>
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[7], pageIdx, totalPages, meta, tr.scaleText, content);
}

/**
 * Generator utama satu lembar A3 SVG berdasarkan sheetId.
 */

// =========================================================================
// LEMBAR 9: ARS-07 — SPESIFIKASI WARNA 3D, MATERIAL TIAP OBJEK & TABEL UKUR (CIVIL ENGINEERING HANDOVER)
// =========================================================================
function buildSheetARS07(elements, levels, materials, families, meta, pageIdx, totalPages, measurements = []) {
  const unit = meta.unit || 'mm';
  const isGray = (meta.colorMode || 'grayscale') === 'grayscale';
  const specs = buildAllCivilColorSpecs(elements, materials, families, levels, unit);

  // Tampilkan hingga 23 objek di tabel utama + ringkasan jika lebih banyak
  const visibleSpecs = specs.slice(0, 23);
  const specRowsSvg = visibleSpecs
    .map((sp, idx) => {
      const ry = 46.5 + idx * 7.2;
      const zebra = idx % 2 === 1 ? `<rect x="26" y="${(ry - 4.7).toFixed(2)}" width="310" height="7.2" fill="#f8fafc" />` : '';
      return `
        ${zebra}
        <line x1="26" y1="${(ry + 2.5).toFixed(2)}" x2="336" y2="${(ry + 2.5).toFixed(2)}" stroke="#cbd5e1" stroke-width="0.2" />
        <text x="28" y="${ry.toFixed(2)}" font-size="2.05" font-weight="bold" font-family="monospace">${escXml(sp.code)}</text>
        <text x="41" y="${ry.toFixed(2)}" font-size="2.05" font-weight="bold">${escXml(sp.name.slice(0, 22))}</text>
        <text x="86" y="${ry.toFixed(2)}" font-size="1.95" font-family="monospace">${escXml(sp.levelId)} • ${escXml(sp.dimText)}</text>
        <rect x="131" y="${(ry - 3.3).toFixed(2)}" width="3.8" height="3.8" fill="${escXml(sp.colorHex)}" stroke="#0f172a" stroke-width="0.25" />
        <text x="136.5" y="${ry.toFixed(2)}" font-size="1.95">${escXml(sp.colorDesc.slice(0, 44))}</text>
        <text x="223" y="${ry.toFixed(2)}" font-size="1.9" fill="#334155">${escXml(sp.civilNote.slice(0, 62))}</text>`;
    })
    .join('\n');

  const extraCountNote =
    specs.length > visibleSpecs.length
      ? `<text x="28" y="216.5" font-size="2.0" font-style="italic" fill="#475569">+ ${specs.length - visibleSpecs.length} objek tambahan lainnya mengikuti standar warna &amp; spesifikasi kategori sejenis di atas (Total: ${specs.length} objek 3D).</text>`
      : '';

  // Bagian Bawah Kiri (x: 26..182, y: 221..281): TABEL VERIFIKASI GARIS MEASURE DISTANCE (M1..Mn)
  const msrRowsSvg =
    measurements.length > 0
      ? measurements
          .slice(0, 8)
          .map((m, idx) => {
            const my = 237 + idx * 5.2;
            const p1Str = `(${m.start[0].toFixed(2)}, ${m.start[2].toFixed(2)})`;
            const p2Str = `(${m.end[0].toFixed(2)}, ${m.end[2].toFixed(2)})`;
            return `
              <line x1="26" y1="${(my + 1.5).toFixed(2)}" x2="184" y2="${(my + 1.5).toFixed(2)}" stroke="#e2e8f0" stroke-width="0.2" />
              <text x="28.5" y="${my.toFixed(2)}" font-size="2.0" font-weight="bold" font-family="monospace">${escXml(m.code)}</text>
              <text x="40" y="${my.toFixed(2)}" font-size="1.9" font-family="monospace">${escXml(m.levelId || 'L1')}</text>
              <text x="53" y="${my.toFixed(2)}" font-size="1.85" font-family="monospace">${p1Str} → ${p2Str}</text>
              <text x="116" y="${my.toFixed(2)}" font-size="2.0" font-weight="bold" font-family="monospace">${fmtDim(m.distance, unit)} ${unit}</text>
              <text x="145" y="${my.toFixed(2)}" font-size="1.85" fill="#475569">${escXml(m.note || `Datar ${fmtDim(m.horizontalDist ?? m.distance, unit)}${unit}`)}</text>`;
          })
          .join('\n')
      : `<text x="30" y="248" font-size="2.15" fill="#64748b">Belum ada garis Measure manual. Gunakan tool Measure (DI) di 3D/2D — garis M1, M2... otomatis muncul di sini &amp; di denah.</text>`;

  // Bagian Bawah Kanan (x: 188..336, y: 221..281): INSTRUKSI & STANDAR SERAH TERIMA CIVIL ENGINEERING
  const civilChecklistSvg = `
    <rect x="188" y="221" width="148" height="60" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
    <rect x="188" y="221" width="148" height="7" fill="${isGray ? '#111827' : '#0f172a'}" />
    <text x="191" y="225.8" font-size="2.5" font-weight="bold" fill="#ffffff">INSTRUKSI PELAKSANAAN — HANDOVER CIVIL ENGINEERING</text>
    <text x="191" y="233.2" font-size="2.0" font-weight="bold">1. PEKERJAAN STRUKTUR BETON (SNI 2847:2019):</text>
    <text x="193" y="236.8" font-size="1.9" fill="#334155">Mutu beton struktural min. f&apos;c 21.7 MPa (K-250), baja ulir BJTS-420B &amp; polos BJTP-280.</text>
    <text x="193" y="240.0" font-size="1.9" fill="#334155">Selimut beton: Pondasi 40mm, Kolom &amp; Balok 25mm, Pelat Lantai &amp; Tangga 20mm.</text>
    <text x="191" y="245.0" font-size="2.0" font-weight="bold">2. PASANGAN DINDING, BUKAAN &amp; VOID TANGGA:</text>
    <text x="193" y="248.6" font-size="1.9" fill="#334155">Sediakan balok lintel 150×150mm di atas seluruh pintu/jendela &amp; balok pengaku tepi lubang tangga.</text>
    <text x="191" y="253.6" font-size="2.0" font-weight="bold">3. FINISHING WARNA 3D &amp; LANTAI KERAMIK/MARMER:</text>
    <text x="193" y="257.2" font-size="1.9" fill="#334155">Warna cat, keramik, aluminium &amp; lis wajib mengikuti Kode HEX &amp; deskripsi tabel di atas.</text>
    <text x="193" y="260.4" font-size="1.9" fill="#334155">Lakukan mock-up sampel warna &amp; pola nat di lokasi sebelum aplikasi massal.</text>
    <text x="191" y="265.4" font-size="2.0" font-weight="bold">4. INSTALASI MEP (ELECTRICITY &amp; PIPA PVC):</text>
    <text x="193" y="269.0" font-size="1.9" fill="#334155">Gunakan pipa conduit 20mm tertanam/tempel rapi sesuai PUIL 2011 &amp; uji tekan pipa air 24 jam.</text>
    <text x="191" y="274.2" font-size="2.0" font-weight="bold">5. VERIFIKASI DIMENSI &amp; GARIS MEASURE (M1..Mn):</text>
    <text x="193" y="277.8" font-size="1.9" fill="#334155">Cek kesesuaian As Struktur &amp; koordinat ukur sebelum pengecoran &amp; fabrikasi interior/eksterior.</text>
  `;

  const content = `
    <text x="28" y="19" font-family="Arial, sans-serif" font-size="4.3" font-weight="bold" fill="#0f172a">SPESIFIKASI WARNA 3D, FINISHING OBJEK &amp; PANDUAN CIVIL ENGINEERING</text>
    <line x1="28" y1="21" x2="255" y2="21" stroke="#0f172a" stroke-width="0.45" />
    <text x="28" y="25.5" font-family="Arial, sans-serif" font-size="2.2" fill="#334155">
      Penjabaran lengkap warna material 3D yang dipilih, kode warna HEX, dimensi aktual, &amp; spesifikasi pelaksanaan untuk tim Sipil / Kontraktor (Total: ${specs.length} Objek Terdata).
    </text>

    <!-- TABEL UTAMA SPESIFIKASI WARNA & MATERIAL SETIAP OBJEK 3D (y: 29..218) -->
    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="26" y="29" width="310" height="189" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="26" y="29" width="310" height="7" fill="${isGray ? '#111827' : '#0f172a'}" />
      <text x="28.5" y="33.8" font-size="2.55" font-weight="bold" fill="#ffffff">JADWAL SPESIFIKASI WARNA 3D, FINISHING &amp; INSTRUKSI SIPIL PER OBJEK BANGUNAN</text>
      <text x="28" y="39.8" font-size="2.0" font-weight="bold" fill="#475569">KODE</text>
      <text x="41" y="39.8" font-size="2.0" font-weight="bold" fill="#475569">NAMA OBJEK 3D</text>
      <text x="86" y="39.8" font-size="2.0" font-weight="bold" fill="#475569">LANTAI &amp; DIMENSI</text>
      <text x="131" y="39.8" font-size="2.0" font-weight="bold" fill="#475569">DESKRIPSI WARNA 3D &amp; FINISHING (HEX)</text>
      <text x="223" y="39.8" font-size="2.0" font-weight="bold" fill="#475569">INSTRUKSI TEKNIS CIVIL ENGINEERING</text>
      <line x1="26" y1="41.4" x2="336" y2="41.4" stroke="#0f172a" stroke-width="0.3" />
      ${specRowsSvg}
      ${extraCountNote}
    </g>

    <!-- TABEL GARIS MEASURE DISTANCE (M1..Mn) -->
    <g font-family="Arial, sans-serif" fill="#0f172a">
      <rect x="26" y="221" width="158" height="60" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
      <rect x="26" y="221" width="158" height="7" fill="${isGray ? '#111827' : '#b45309'}" />
      <text x="28.5" y="225.8" font-size="2.45" font-weight="bold" fill="#ffffff">DAFTAR GARIS MEASURE LAPANGAN (${measurements.length} TITIK UKUR)</text>
      <text x="28.5" y="231.5" font-size="1.95" font-weight="bold" fill="#475569">KODE</text>
      <text x="40" y="231.5" font-size="1.95" font-weight="bold" fill="#475569">LVL</text>
      <text x="53" y="231.5" font-size="1.95" font-weight="bold" fill="#475569">KOORDINAT (X, Z) m</text>
      <text x="116" y="231.5" font-size="1.95" font-weight="bold" fill="#475569">JARAK</text>
      <text x="145" y="231.5" font-size="1.95" font-weight="bold" fill="#475569">KETERANGAN</text>
      <line x1="26" y1="232.8" x2="184" y2="232.8" stroke="#0f172a" stroke-width="0.25" />
      ${msrRowsSvg}
    </g>

    <!-- CHECKLIST HANDOVER CIVIL ENGINEERING -->
    <g font-family="Arial, sans-serif" fill="#0f172a">
      ${civilChecklistSvg}
    </g>
  `;

  return buildA3FrameAndTitleBlock(A3_SHEET_DEFINITIONS[8], pageIdx, totalPages, meta, 'N.T.S', content);
}

export function generateA3SheetSVG(sheetId, context, pageIdx = 0, totalPages = 9) {
  const { elements, levels, activeLevel, materials, families, clashes, budgetConfig, measurements = [], meta } = context;

  switch (sheetId) {
    case 'ARS-01':
      return buildSheetARS01(elements, levels, meta, pageIdx, totalPages, measurements);
    case 'ARS-02':
      return buildSheetARS02(elements, levels, activeLevel, meta, pageIdx, totalPages, measurements);
    case 'ARS-03':
      return buildSheetARS03(elements, meta, pageIdx, totalPages, measurements);
    case 'ARS-04':
      return buildSheetARS04(elements, meta, pageIdx, totalPages, measurements);
    case 'STR-01':
      return buildSheetSTR01(elements, levels, activeLevel, meta, pageIdx, totalPages, measurements);
    case 'ARS-05':
      return buildSheetARS05(elements, activeLevel, meta, pageIdx, totalPages);
    case 'ARS-06':
      return buildSheetARS06(elements, materials, meta, pageIdx, totalPages);
    case 'MEP-01':
      return buildSheetMEP01(elements, levels, activeLevel, materials, families, clashes, budgetConfig, meta, pageIdx, totalPages, measurements);
    case 'ARS-07':
      return buildSheetARS07(elements, levels, materials, families, meta, pageIdx, totalPages, measurements);
    default:
      return buildSheetARS02(elements, levels, activeLevel, meta, pageIdx, totalPages, measurements);
  }
}

/**
 * Membungkus satu atau seluruh 8 lembar A3 menjadi dokumen HTML Print-Ready A3 Landscape (420mm × 297mm).
 */
export function buildPrintableA3DocumentHTML(sheetIds, context) {
  const total = sheetIds.length;
  const pagesHtml = sheetIds
    .map((sid, idx) => {
      const svg = generateA3SheetSVG(sid, context, idx, total);
      return `<section class="a3-page">${svg}</section>`;
    })
    .join('\n');

  const projTitle = escXml(context.meta?.projectName || 'Dokumen Gambar Kerja DED A3');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>DED Gambar Kerja A3 — ${projTitle}</title>
  <style>
    @page { size: A3 landscape; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #1e293b; font-family: Arial, sans-serif; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .toolbar {
      position: sticky; top: 10px; z-index: 50; display: flex; gap: 10px; align-items: center;
      background: #0f172a; color: #f8fafc; padding: 10px 16px; border-radius: 10px; border: 1px solid #334155; box-shadow: 0 10px 25px rgba(0,0,0,0.45);
    }
    .toolbar button { background: #0284c7; color: #fff; border: none; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .toolbar button:hover { background: #0369a1; }
    .a3-page { width: 420mm; height: 297mm; background: #ffffff; box-shadow: 0 12px 35px rgba(0,0,0,0.5); overflow: hidden; page-break-after: always; break-after: page; }
    .a3-page:last-child { page-break-after: auto; break-after: auto; }
    .a3-page svg { width: 100%; height: 100%; display: block; }
    @media print {
      body { margin: 0; padding: 0; background: #ffffff; gap: 0; }
      .toolbar { display: none !important; }
      .a3-page { box-shadow: none; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>Gambar Kerja DED Kertas A3 (420×297 mm)</strong> — ${projTitle} (${total} Lembar)</span>
    <button onclick="window.print()">Cetak / Save as PDF A3 Landscape</button>
  </div>
  ${pagesHtml}
  ${context?.fullState ? `<!-- ${PR4Y_EMBED_START}${encodePr4yProjectBase64(context.fullState)}${PR4Y_EMBED_END} -->` : ''}
</body>
</html>`;
}

export function openA3PrintPreview(sheetIds, context) {
  const html = buildPrintableA3DocumentHTML(sheetIds, context);
  const win = window.open('', '_blank');
  if (!win) {
    // Fallback jika popup diblokir browser: langsung unduh file HTML A3
    downloadA3HtmlPackage(sheetIds, context);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function downloadA3HtmlPackage(sheetIds, context) {
  const html = buildPrintableA3DocumentHTML(sheetIds, context);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `3D-PR4Y-DED-A3-${sheetIds.length}Lembar.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSingleA3Svg(sheetId, context, pageIdx = 0, totalPages = 9) {
  let svg = generateA3SheetSVG(sheetId, context, pageIdx, totalPages);
  if (context?.fullState) {
    const embedTag = `<!-- ${PR4Y_EMBED_START}${encodePr4yProjectBase64(context.fullState)}${PR4Y_EMBED_END} -->`;
    svg = svg.replace('</svg>', `${embedTag}\n</svg>`);
  }
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sheetId}-A3-420x297.svg`;
  a.click();
  URL.revokeObjectURL(url);
}
