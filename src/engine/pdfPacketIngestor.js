/**
 * PR4Y 3-Stage Client PDF Packet Ingestion & Photo Facade Recipe Helpers
 * ---------------------------------------------------------------------------
 * Stage A: Classify each page (SITE_PLAN / DENAH / TAMPAK / POTONGAN / MEP / SPEK_RKS / BOQ_RAB)
 * Stage B: Extract dimensions, room counts, material specs, budget, and roof style
 * Stage C: Detect cross-page conflicts & merge into 1 Master Blueprint
 *
 * Also includes 2-Point Scale Calibration & Photo-to-BIM Facade Recipe parsing.
 */

export const PDF_PAGE_TAGS = [
  'SITE_PLAN',
  'DENAH',
  'TAMPAK',
  'POTONGAN',
  'MEP',
  'SPEK_RKS',
  'BOQ_RAB',
  'UMUM',
];

export function classifyPdfPageText(text = '', pageIndex = 0) {
  const t = String(text || '').toLowerCase();
  if (/rab\b|boq\b|rencana anggaran|harga satuan|volume.*satuan|total biaya/.test(t)) return 'BOQ_RAB';
  if (/rks\b|spesifikasi teknis|kak\b|kerangka acuan|syarat-syarat|uraian pekerjaan|spek material/.test(t)) return 'SPEK_RKS';
  if (/potongan\s+[a-z]-[a-z]|section\s+[a-z]|detail pondasi|kuda-kuda/.test(t)) return 'POTONGAN';
  if (/tampak\s+(depan|belakang|samping|kiri|kanan)|elevation|fasad/.test(t)) return 'TAMPAK';
  if (/site\s*plan|situasi|batas tanah|sempadan|gsb|kdb/.test(t)) return 'SITE_PLAN';
  if (/mcb|saklar|stop kontak|lampu|pipa air|instalasi listrik|plumbing|sanitasi|septic/.test(t)) return 'MEP';
  if (/denah|ruang tamu|kamar tidur|k\.?\s*mandi|dapur|carport|teras|floor\s*plan/.test(t)) return 'DENAH';
  return pageIndex === 0 && t.length > 200 ? 'SPEK_RKS' : 'UMUM';
}

export function extractSpecsFromPageText(text = '') {
  const raw = String(text || '');
  const t = raw.toLowerCase();

  // Dimensions like "8 x 12 m", "6×10m", "lebar 7m panjang 15m"
  let landWidthM = null;
  let landDepthM = null;
  const dimMatch = t.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m\b/);
  if (dimMatch) {
    landWidthM = Number(dimMatch[1].replace(',', '.'));
    landDepthM = Number(dimMatch[2].replace(',', '.'));
  } else {
    const wMatch = t.match(/lebar\s*(?:tanah|lahan|muka)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/);
    const dMatch = t.match(/(?:panjang|dalam)\s*(?:tanah|lahan)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/);
    if (wMatch) landWidthM = Number(wMatch[1].replace(',', '.'));
    if (dMatch) landDepthM = Number(dMatch[1].replace(',', '.'));
  }

  // Floors / stories
  let stories = null;
  const floorMatch = t.match(/(\d)\s*(?:lantai|lt\b)/);
  if (floorMatch) stories = Math.max(1, Math.min(6, Number(floorMatch[1])));

  // Bedrooms
  let bedrooms = null;
  const ktMatch = t.match(/(\d)\s*(?:kamar\s*tidur|kt\b)/);
  if (ktMatch) bedrooms = Math.max(0, Math.min(20, Number(ktMatch[1])));

  // Bathrooms
  let bathrooms = null;
  const kmMatch = t.match(/(\d)\s*(?:kamar\s*mandi|km\b|wc\b)/);
  if (kmMatch) bathrooms = Math.max(0, Math.min(15, Number(kmMatch[1])));

  // Target budget in IDR
  let budgetIdr = 0;
  const bMil = t.match(/(?:budget|anggaran|dana|rab)\s*[:=]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(?:miliar|milyar|\bm\b)/);
  const bJt = t.match(/(?:budget|anggaran|dana|rab)\s*[:=]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(?:juta|jt\b)/);
  if (bMil) budgetIdr = Math.round(Number(bMil[1].replace(',', '.')) * 1_000_000_000);
  else if (bJt) budgetIdr = Math.round(Number(bJt[1].replace(',', '.')) * 1_000_000);

  // Roof style
  let roofStyle = null;
  if (/limasan|limas|hip/.test(t)) roofStyle = 'hip';
  else if (/pelana|gable/.test(t)) roofStyle = 'gable';
  else if (/spandek|flat|dak beton/.test(t)) roofStyle = 'spandek';

  // Material keywords
  const materials = [];
  if (/granit\s*60/.test(t)) materials.push('Granit 60×60');
  if (/keramik\s*50/.test(t)) materials.push('Keramik 50×50');
  if (/hebel|bata ringan/.test(t)) materials.push('Bata ringan (Hebel)');
  if (/bata merah/.test(t)) materials.push('Bata merah');
  if (/baja ringan/.test(t)) materials.push('Rangka baja ringan');
  if (/aluminium|kusen al/.test(t)) materials.push('Kusen aluminium');
  if (/batu alam/.test(t)) materials.push('Aksen batu alam');
  if (/kisi[- ]?kisi|louver/.test(t)) materials.push('Kisi-kisi / louver');

  // Ceiling / wall height from section pages
  let wallHeightM = null;
  const hMatch = t.match(/(?:tinggi\s*(?:plafon|dinding|tembok|lantai)|h\s*=)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m/);
  if (hMatch) {
    const hv = Number(hMatch[1].replace(',', '.'));
    if (hv >= 2.4 && hv <= 6.0) wallHeightM = hv;
  }

  return {
    landWidthM,
    landDepthM,
    stories,
    bedrooms,
    bathrooms,
    budgetIdr,
    roofStyle,
    wallHeightM,
    materials,
  };
}

/**
 * Cross-checks extracted summaries across pages and flags mismatches
 * so the user can confirm with 1 click before building 3D.
 */
export function detectPdfCrossPageConflicts(pages = []) {
  const conflicts = [];
  const widths = [];
  const depths = [];
  const bedroomsList = [];
  const storiesList = [];

  for (const p of pages) {
    const tag = p.tag || 'UMUM';
    const sp = p.specs || {};
    if (sp.landWidthM) widths.push({ page: p.pageNumber, tag, value: sp.landWidthM });
    if (sp.landDepthM) depths.push({ page: p.pageNumber, tag, value: sp.landDepthM });
    if (sp.bedrooms !== null && sp.bedrooms !== undefined) bedroomsList.push({ page: p.pageNumber, tag, value: sp.bedrooms });
    if (sp.stories) storiesList.push({ page: p.pageNumber, tag, value: sp.stories });
  }

  const checkSpread = (arr, field, label, tol = 0.25) => {
    if (arr.length < 2) return;
    const min = Math.min(...arr.map((a) => a.value));
    const max = Math.max(...arr.map((a) => a.value));
    if (max - min > tol) {
      conflicts.push({
        field,
        label,
        options: arr,
        message: `Konflik ${label}: halaman ${arr.map((a) => `Hal ${a.page} (${a.tag}: ${a.value})`).join(' vs ')}`,
      });
    }
  };

  checkSpread(widths, 'landWidthM', 'Lebar Tanah (m)', 0.3);
  checkSpread(depths, 'landDepthM', 'Panjang Tanah (m)', 0.3);
  checkSpread(bedroomsList, 'bedrooms', 'Jumlah Kamar Tidur', 0);
  checkSpread(storiesList, 'stories', 'Jumlah Lantai', 0);

  return conflicts;
}

/**
 * Combines classified PDF pages into 1 Master Blueprint draft + conflict checklist.
 */
export function buildMasterBlueprintFromPdfPacket(rawPages = [], siteConfig = null) {
  const pages = rawPages.map((p, idx) => {
    const text = String(p?.text || '');
    const tag = p?.tag && PDF_PAGE_TAGS.includes(p.tag) ? p.tag : classifyPdfPageText(text, idx);
    const specs = p?.specs || extractSpecsFromPageText(text);
    return {
      pageNumber: Number(p?.pageNumber) || idx + 1,
      tag,
      textPreview: text.slice(0, 260),
      specs,
    };
  });

  const conflicts = detectPdfCrossPageConflicts(pages);

  // Merge specs with priority: SITE_PLAN/DENAH/POTONGAN > SPEK_RKS > UMUM
  const merged = {
    landWidthM: siteConfig?.widthM || null,
    landDepthM: siteConfig?.depthM || null,
    stories: 1,
    bedrooms: 2,
    bathrooms: 1,
    budgetIdr: 0,
    roofStyle: 'auto',
    wallHeightM: 3.2,
    materials: [],
  };

  const matSet = new Set();
  for (const p of pages) {
    const s = p.specs || {};
    if (!merged.landWidthM && s.landWidthM) merged.landWidthM = s.landWidthM;
    if (!merged.landDepthM && s.landDepthM) merged.landDepthM = s.landDepthM;
    if (s.stories) merged.stories = s.stories;
    if (s.bedrooms !== null && s.bedrooms !== undefined) merged.bedrooms = s.bedrooms;
    if (s.bathrooms !== null && s.bathrooms !== undefined) merged.bathrooms = s.bathrooms;
    if (s.budgetIdr > 0) merged.budgetIdr = s.budgetIdr;
    if (s.roofStyle && merged.roofStyle === 'auto') merged.roofStyle = s.roofStyle;
    if (s.wallHeightM && p.tag === 'POTONGAN') merged.wallHeightM = s.wallHeightM;
    for (const m of s.materials || []) matSet.add(m);
  }
  merged.materials = Array.from(matSet);

  const summaryLines = [
    `Paket PDF (${pages.length} halaman): ${pages.map((p) => `Hal ${p.pageNumber} [${p.tag}]`).join(', ')}.`,
    `Spesifikasi terdeteksi: ${merged.stories} lantai, ${merged.bedrooms} KT, ${merged.bathrooms} KM, tinggi ${merged.wallHeightM}m, atap ${merged.roofStyle}.`,
    merged.materials.length > 0 ? `Material: ${merged.materials.join(', ')}.` : '',
    merged.budgetIdr > 0 ? `Target Budget: Rp ${Math.round(merged.budgetIdr / 1_000_000)} jt.` : '',
  ].filter(Boolean);

  return {
    pages,
    conflicts,
    merged,
    summaryPrompt: summaryLines.join(' '),
  };
}

/**
 * 2-Point Scale Calibration helper for floorplan images/scans.
 * User clicks two points along a known wall length and enters realMeters (e.g. 3.0 m).
 */
export function computeTwoPointScale(p1, p2, realMeters) {
  const dx = Number(p2?.x || 0) - Number(p1?.x || 0);
  const dy = Number(p2?.y || 0) - Number(p1?.y || 0);
  const pixelDist = Math.hypot(dx, dy);
  const real = Number(realMeters);
  if (!Number.isFinite(pixelDist) || pixelDist <= 1 || !Number.isFinite(real) || real <= 0) {
    return { valid: false, metersPerPixel: 0, pixelsPerMeter: 0, pixelDist: 0 };
  }
  return {
    valid: true,
    pixelDist: Number(pixelDist.toFixed(2)),
    metersPerPixel: Number((real / pixelDist).toFixed(6)),
    pixelsPerMeter: Number((pixelDist / real).toFixed(2)),
  };
}

/**
 * Extracts a Photo-to-BIM Facade Recipe from Vision AI notes or user prompt
 * so exterior style matches the photo while keeping 100% clean BIM geometry.
 */
export function extractFacadeRecipeFromText(text = '') {
  const t = String(text || '').toLowerCase();
  const roofStyle = /limas|hip/.test(t)
    ? 'hip'
    : /pelana|gable/.test(t)
    ? 'gable'
    : /flat|dak|spandek|kotak/.test(t)
    ? 'spandek'
    : 'hip';
  const style = /industrial/.test(t)
    ? 'industrial'
    : /klasik|classic|american/.test(t)
    ? 'classic'
    : /skandinavia|scandi|japandi/.test(t)
    ? 'japandi'
    : /joglo/.test(t)
    ? 'joglo'
    : 'minimalis_tropis';
  return {
    style,
    roofStyle,
    wallPalette: /gelap|abu|dark|hitam/.test(t) ? '#cbd5e1' : /krem|cream|hangat|warm/.test(t) ? '#f5efe6' : '#f8fafc',
    hasStoneAccent: /batu alam|andesit|palimanan/.test(t),
    hasWoodLouver: /kisi|louver|kayu|conwood/.test(t),
    hasGlassCanopy: /kanopi|canopy|kaca/.test(t),
    hasCarport: /carport|garasi/.test(t),
    roofColor: /hitam|charcoal|gelap/.test(t) ? '#334155' : /merah|terakota|genteng/.test(t) ? '#9c3d22' : '#475569',
  };
}
