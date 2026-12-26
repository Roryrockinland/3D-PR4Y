import { isGlassWall, getGlassWallParams } from '../engine/glassWallGeometry';
import { hasWallTopRailing, getWallRailingParams } from '../engine/wallRailingGeometry';
import { getFloorTileMeta, getFloorShapeMeta } from '../engine/floorTileStudio';
import { getMouldingMeta, computeMouldingPathLength } from '../engine/mouldingCatalog';
import { getElectricityMeta, getPvcPipeMeta } from '../engine/mepPropertyCatalog';
import { getSengRoofMeta } from '../engine/sengRoofCatalog';
import { computeStairMetrics } from '../engine/stairGeometry';
import { computeStairwellVoidSpec } from '../engine/stairwellEngine';
import { ROOF_STYLES_META } from '../engine/roofGeometry';
import { WALL_STYLES_META, isCurvedWall } from '../engine/curvedWallGeometry';

const NAMED_ARCH_COLORS = [
  { hex: '#ffffff', name: 'Putih Bersih (Pure White)' },
  { hex: '#f8fafc', name: 'Putih Salju (Off-White)' },
  { hex: '#f1f5f9', name: 'Putih Gypsum / Pearl' },
  { hex: '#e2e8f0', name: 'Abu Muda / Silver Terang' },
  { hex: '#cbd5e1', name: 'Silver Aluminium Natural' },
  { hex: '#94a3b8', name: 'Abu Beton / Semen Ekspos' },
  { hex: '#91979c', name: 'Abu Acian Semen Halus' },
  { hex: '#64748b', name: 'Abu Tua Beton (Slate Grey)' },
  { hex: '#475569', name: 'Abu Gelap Baja (Steel Grey)' },
  { hex: '#334155', name: 'Abu Charcoal Gelap' },
  { hex: '#1e293b', name: 'Hitam Anodized / Matte' },
  { hex: '#0f172a', name: 'Hitam Pekat (Deep Black)' },
  { hex: '#c2410c', name: 'Merah Bata Terakota' },
  { hex: '#9a3412', name: 'Merah Genteng Tanah Liat' },
  { hex: '#8a5224', name: 'Coklat Kayu Jati Solid' },
  { hex: '#6b4c3b', name: 'Coklat Marmer Emperador' },
  { hex: '#ece0cc', name: 'Krem Marmer Hangat (Crema)' },
  { hex: '#e5dac7', name: 'Krem Granit Natural' },
  { hex: '#d4b483', name: 'Krem Kayu / Triplek' },
  { hex: '#a68352', name: 'Bronze / Champagne Gold' },
  { hex: '#bae6fd', name: 'Biru Muda Kaca Clear' },
  { hex: '#38bdf8', name: 'Biru Reflektif (Stopsol)' },
  { hex: '#0284c7', name: 'Biru Keramik / Pipa Air' },
  { hex: '#0d6e8c', name: 'Biru Ocean Metallic' },
  { hex: '#6ee7b7', name: 'Hijau Kaca Arsitektur' },
  { hex: '#fde68a', name: 'Kuning Warm White LED' },
];

function hexToRgbArr(hex) {
  const clean = String(hex || '#94a3b8').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [148, 163, 184];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Mengubah kode warna HEX apa pun menjadi nama warna arsitektur Bahasa Indonesia yang jelas
 * agar Civil Engineer & Mandor Lapangan tetap paham warna bangunan 3D meski mencetak DED Hitam Putih!
 */
export function describeHexColorIndonesian(hex) {
  const normHex = `#${String(hex || '#94a3b8').replace('#', '').slice(0, 6).toUpperCase()}`;
  const [r, g, b] = hexToRgbArr(normHex);

  let bestName = null;
  let bestDist = Infinity;
  for (const c of NAMED_ARCH_COLORS) {
    const [cr, cg, cb] = hexToRgbArr(c.hex);
    const d = Math.hypot(r - cr, g - cg, b - cb);
    if (d < bestDist) {
      bestDist = d;
      bestName = c.name;
    }
  }
  if (bestDist <= 38 && bestName) {
    return `${bestName} (${normHex})`;
  }

  // Analisis HSL fallback akurat untuk warna custom user
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const delta = max - min;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  if (s < 0.12) {
    if (l > 0.9) return `Putih Cerah (${normHex})`;
    if (l > 0.72) return `Abu Terang / Silver (${normHex})`;
    if (l > 0.42) return `Abu-Abu Netral (${normHex})`;
    if (l > 0.18) return `Abu Tua / Charcoal (${normHex})`;
    return `Hitam Matte (${normHex})`;
  }

  let h = 0;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;

  const tone = l > 0.72 ? 'Muda' : l < 0.34 ? 'Tua' : '';
  let hueName = 'Netral';
  if (h < 18 || h >= 342) hueName = 'Merah';
  else if (h < 42) hueName = l < 0.45 ? 'Coklat Kayu / Terakota' : 'Oranye / Krem';
  else if (h < 68) hueName = 'Kuning / Krem Emas';
  else if (h < 160) hueName = 'Hijau';
  else if (h < 205) hueName = 'Biru Toska / Cyan';
  else if (h < 258) hueName = 'Biru';
  else if (h < 305) hueName = 'Ungu';
  else hueName = 'Merah Muda / Rose';

  return `${hueName}${tone ? ` ${tone}` : ''} (${normHex})`;
}

const TYPE_PREFIX = {
  wall: 'W',
  floor: 'FL',
  ceiling: 'PL',
  roof: 'AT',
  door: 'PT',
  window: 'JD',
  column: 'KL',
  beam: 'BL',
  foundation: 'PD',
  stair: 'TG',
  pool: 'KM',
  moulding: 'LS',
  electricity: 'EL',
  pvcPipe: 'PV',
  pipe: 'PP',
  duct: 'DC',
  family: 'PR',
  glbmodel: '3D',
  room: 'RG',
};

const TYPE_LABEL_ID = {
  wall: 'Dinding',
  floor: 'Pelat Lantai',
  ceiling: 'Plafon',
  roof: 'Atap',
  door: 'Pintu',
  window: 'Jendela',
  column: 'Kolom Struktur',
  beam: 'Balok Struktur',
  foundation: 'Pondasi',
  stair: 'Tangga',
  pool: 'Kolam Renang',
  moulding: 'Lis Bangunan',
  electricity: 'Listrik (MEP)',
  pvcPipe: 'Pipa PVC (MEP)',
  pipe: 'Pipa Plumbing',
  duct: 'Ducting HVAC',
  family: 'Property Custom',
  glbmodel: 'Aset 3D GLB',
  room: 'Zona Ruang',
};

function fmtDimShort(meters, unit = 'mm') {
  const v = Math.abs(Number(meters) || 0);
  if (unit === 'mm') return `${Math.round(v * 1000)}`;
  if (unit === 'cm') return `${Math.round(v * 100)}`;
  return `${v.toFixed(2)}`;
}

/**
 * Menghasilkan rincian spesifikasi arsitektur, deskripsi warna 3D yang dipilih,
 * dan instruksi pelaksanaan Civil Engineering untuk setiap objek pada model 3D.
 */
export function buildAllCivilColorSpecs(elements = [], materials = {}, families = [], levels = [], unit = 'mm') {
  const counters = {};
  const specs = [];

  // Urutkan logis sesuai urutan pekerjaan konstruksi sipil: Pondasi -> Kolom -> Balok -> Lantai -> Dinding -> Tangga -> Pintu/Jendela -> Plafon -> Atap -> Lis -> MEP -> Property -> Kolam
  const orderRank = {
    foundation: 1,
    column: 2,
    beam: 3,
    floor: 4,
    wall: 5,
    stair: 6,
    door: 7,
    window: 8,
    ceiling: 9,
    roof: 10,
    moulding: 11,
    electricity: 12,
    pvcPipe: 13,
    pipe: 14,
    duct: 15,
    pool: 16,
    family: 17,
    glbmodel: 18,
    room: 19,
  };

  const sortedEls = [...elements]
    .filter((e) => e.type !== 'room')
    .sort((a, b) => (orderRank[a.type] || 50) - (orderRank[b.type] || 50));

  for (const el of sortedEls) {
    const pref = TYPE_PREFIX[el.type] || 'EL';
    counters[pref] = (counters[pref] || 0) + 1;
    const code = `${pref}-${String(counters[pref]).padStart(2, '0')}`;
    const [w, h, d] = el.dimensions || [1, 1, 1];
    const matSpec = materials[el.material] || { name: el.material || 'Standar', color: '#94a3b8' };
    const dimText = `${fmtDimShort(w, unit)}×${fmtDimShort(h, unit)}×${fmtDimShort(d, unit)} ${unit}`;

    let colorHex = el.customColor || matSpec.color || '#94a3b8';
    let colorDesc = '';
    let civilNote = '';

    if (el.type === 'wall') {
      if (isGlassWall(el)) {
        const gp = getGlassWallParams(el);
        colorHex = gp.alumSpec.hex;
        colorDesc = `Rangka Aluminium ${gp.alumSpec.name} (${gp.alumSpec.hex.toUpperCase()}) + Kaca ${gp.tintSpec.name} (${gp.tintSpec.hex.toUpperCase()})`;
        civilNote = `Curtain Wall ${gp.systemSpec.shortName} ${gp.cols}×${gp.rows} panel, profil ${Math.round(gp.frameWidth * 100)}cm, angkur baja ke sloof/balok atas.`;
      } else {
        const finishMode = el.finishMode || 'material';
        const styleMeta = WALL_STYLES_META.find((s) => s.id === (el.wallStyle || 'straight'));
        if (finishMode === 'aci') {
          colorHex = '#91979c';
          colorDesc = `Acian Semen Ekspos Halus — ${describeHexColorIndonesian(colorHex)}`;
        } else if (finishMode === 'paint' || el.customColor) {
          colorHex = el.paintColor || el.customColor || matSpec.color;
          colorDesc = `Cat Dinding Pilihan 3D — ${describeHexColorIndonesian(colorHex)}`;
        } else {
          colorDesc = `${matSpec.name} — ${describeHexColorIndonesian(colorHex)}`;
        }
        const railNote = hasWallTopRailing(el)
          ? ` + Railing Atas ${getWallRailingParams(el).styleSpec.shortName} (${getWallRailingParams(el).finishSpec.name}, H=${getWallRailingParams(el).height}m)`
          : '';
        const curvedNote = isCurvedWall(el) ? ` [${styleMeta?.shortName || 'Lengkung'} R=${el.curveRadius || '-'}m]` : '';
        civilNote = `Pasangan ${matSpec.name} t=${Math.round(d * 1000)}mm${curvedNote}, plester-aci 2 sisi + kolom praktis tiap 3m${railNote}.`;
      }
    } else if (el.type === 'floor') {
      if (el.floorTileType) {
        const tm = getFloorTileMeta(el.floorTileType);
        const sm = getFloorShapeMeta(el.floorTileShape || tm.defaultShape);
        colorHex = el.customColor || tm.baseColor;
        const groutHex = (el.floorGroutColor || tm.groutColor || '#cbd5e1').toUpperCase();
        colorDesc = `${tm.name} — ${describeHexColorIndonesian(colorHex)}, Pola ${sm.shortName}, Nat ${groutHex}`;
        civilNote = `Pelat beton bertulang t=${Math.round(h * 1000)}mm f'c 21.7 MPa + spesi 30mm + pasang ${tm.name} pola ${sm.shortName} rata waterpass.`;
      } else {
        colorDesc = `${matSpec.name} — ${describeHexColorIndonesian(colorHex)}`;
        civilNote = `Pelat lantai beton bertulang t=${Math.round(h * 1000)}mm f'c 21.7 MPa, wiremesh M8 2 lapis, cek lubang tangga (void).`;
      }
    } else if (el.type === 'ceiling') {
      colorDesc = `Plafon ${el.ceilingStyle || 'drop_led'} — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Rangka hollow galvanis 40×40/20×40 jarak 600mm, papan gypsum 9mm${el.hasDownlights !== false ? ' + titik downlight' : ''}${el.hasCoveLed ? ' + cove LED' : ''}.`;
    } else if (el.type === 'roof' && el.roofCoveringType === 'seng') {
      const sm = getSengRoofMeta(el.sengStyle);
      colorHex = el.customColor || sm.defaultColor;
      colorDesc = `Atap Seng 3D (${sm.shortName}) — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pasang ${sm.name} BMT ${el.sengBmt || '0.35'}mm (pitch ${el.pitchDeg ?? 22}°) di atas rangka ${el.roofTrussType || 'baja ringan C75.75'} + sekrup anti-bocor.`;
    } else if (el.type === 'roof') {
      const rStyle = ROOF_STYLES_META.find((r) => r.id === (el.roofStyle || 'hip'));
      colorDesc = `Penutup ${matSpec.name} — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Atap ${rStyle?.shortName || 'Limas'} kemiringan ${el.pitchDeg ?? 28}°, tritisan ${(el.overhang ?? 0.6).toFixed(1)}m, rangka baja ringan C75.75 + reng.`;
    } else if (el.type === 'door' || el.type === 'window') {
      const frameHex = el.frameColor || '#334155';
      const st = el.type === 'door' ? el.doorStyle || 'panel' : el.windowStyle || 'casement';
      colorDesc = `Daun ${describeHexColorIndonesian(colorHex)} | Kusen ${describeHexColorIndonesian(frameHex)}`;
      civilNote =
        st === 'empty_opening' || st === 'empty_arch'
          ? `Bukaan kosong (${st}) tanpa daun — beri balok lintel beton 150×150mm di atas bukaan, plester siku rapi.`
          : `Fabrikasi kusen + daun tipe "${st}", sill ${((el.sillHeight ?? (el.type === 'window' ? 0.95 : 0)) * 1000).toFixed(0)}mm, beri balok lintel di atas bukaan.`;
    } else if (el.type === 'column') {
      colorDesc = `Beton Struktur — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Kolom beton bertulang ${Math.round(w * 1000)}×${Math.round(d * 1000)}mm f'c 21.7 MPa (K-250), tulangan 4D13–8D16, sengkang Ø8-150mm, selimut 25mm.`;
    } else if (el.type === 'beam') {
      colorDesc = `Balok Beton — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Balok/Sloof beton bertulang ${Math.round(d * 1000)}×${Math.round(h * 1000)}mm f'c 21.7 MPa, tulangan pokok D13/D16 + sengkang Ø8-150mm.`;
    } else if (el.type === 'foundation') {
      colorDesc = `Pondasi Beton — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pondasi tapak/cakar ayam ${Math.round(w * 1000)}×${Math.round(d * 1000)}×${Math.round(h * 1000)}mm f'c 21.7 MPa, lantai kerja t=50mm, tulangan D13-150 2 arah.`;
    } else if (el.type === 'stair') {
      const sm = computeStairMetrics(el, levels);
      const vs = computeStairwellVoidSpec(el, levels);
      colorDesc = `Tangga ${sm.style} — ${describeHexColorIndonesian(colorHex)} + Railing Kaca/Baja`;
      civilNote = `Tangga ${sm.totalSteps} trap (optrede ${(sm.avgRiserH * 100).toFixed(1)}cm, antrede ${(sm.treadDepth * 100).toFixed(0)}cm), potong void atas ${vs.width}×${vs.length}m + balok pengaku + railing H=${vs.railingHeight}m.`;
    } else if (el.type === 'sengRoof') {
      const sm = getSengRoofMeta(el.sengStyle);
      colorHex = el.customColor || sm.defaultColor;
      colorDesc = `Atap Seng Exterior — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pasang ${sm.name} (pitch ${el.pitchDeg ?? 22}°, gelombang ${sm.ribHeightMm}mm) di atas reng baja ringan + sekrup/klip anti-bocor.`;
    } else if (el.type === 'moulding') {
      const mm = getMouldingMeta(el.mouldingStyle);
      const len = Array.isArray(el.mouldingPoints) ? computeMouldingPathLength(el.mouldingPoints) : w;
      colorHex = el.customColor || mm.color;
      colorDesc = `Lis ${mm.scope === 'exterior' ? 'Exterior' : 'Interior'} — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pasang ${mm.name} (${mm.widthMm}×${mm.heightMm}mm, L=${len}m'), potong sudut miter 45°/presisi rapat + compound sambungan.`;
    } else if (el.type === 'electricity') {
      const em = getElectricityMeta(el.mepItemId);
      colorHex = em.emissiveColor || '#38bdf8';
      colorDesc = `ELECTRICITY (${em.watts}W) — Cahaya/Bodi ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pasang tempel dinding + kabel NYM 3×1.5/2.5mm² dalam pipa conduit PVC 20mm dari Panel MCB sesuai PUIL 2011.`;
    } else if (el.type === 'pvcPipe') {
      const pm = getPvcPipeMeta(el.mepItemId);
      colorHex = el.customColor || pm.pipeColor;
      colorDesc = `Pipa PVC Ø${Math.round(pm.pipeDiameter * 1000)}mm — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pasang ${pm.name} tempel tembok dengan klem besi tiap 800mm + lem PVC khusus & uji tekan kebocoran.`;
    } else if (el.type === 'pool') {
      colorHex = '#0284c7';
      colorDesc = `Mozaik Keramik Biru Kolam (${colorHex.toUpperCase()}) + Decking Batu/Kayu`;
      civilNote = `Struktur beton kedap air (waterproofing integral) f'c 25 MPa t=200mm + ruang pompa & balancing tank.`;
    } else if (el.type === 'family') {
      const fam = families.find((f) => f.id === el.familyId);
      const firstPart = fam?.parts?.[0];
      colorHex = firstPart?.color || '#64748b';
      const partMatList = fam?.parts
        ? [...new Set(fam.parts.map((p) => p.materialId || p.color))].slice(0, 3).join(', ')
        : 'Custom';
      colorDesc = `Property Custom (${fam?.scope || 'interior'}) — Dominan ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Fabrikasi & pemasangan "${fam?.name || el.name}" (${fam?.parts?.length || 1} part: ${partMatList}), cek posisi presisi di Denah 2D.`;
    } else {
      colorDesc = `${matSpec.name} — ${describeHexColorIndonesian(colorHex)}`;
      civilNote = `Pelaksanaan sesuai gambar denah & elevasi referensi proyek (${el.levelId || 'L1'}).`;
    }

    specs.push({
      code,
      type: el.type,
      categoryLabel: TYPE_LABEL_ID[el.type] || el.type,
      name: el.name || el.id,
      levelId: el.levelId || 'L1',
      dimText,
      colorHex,
      colorDesc,
      civilNote,
    });
  }

  return specs;
}
