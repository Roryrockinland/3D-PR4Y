/**
 * Global Multi-Country Architectural Style Catalog & Cross-Climate Style Morphing
 * -------------------------------------------------------------------------------
 * Menyediakan katalog gaya arsitektur lintas negara (Indonesia, Amerika, Eropa,
 * Asia, Timur Tengah, Australia) + adaptasi iklim otomatis (Cross-Climate Morphing)
 * agar 1 klik mengubah palet material, warna, dan spesifikasi atap/overhang.
 */

export const GLOBAL_ARCHITECTURAL_STYLES = [
  // INDONESIA
  {
    id: 'id_tropical_modern',
    region: 'Indonesia',
    countryCode: 'ID',
    name: 'Tropis Modern Nusantara',
    subtitle: 'Bukaan lebar, overstek dalam, kayu ulin/jati & dinding putih hangat',
    climate: 'tropical',
    roofPitchDeg: 30,
    overhangM: 1.2,
    swatch: '#d97706',
    palette: {
      wallColor: '#f8fafc',
      accentWallColor: '#e2e8f0',
      floorColor: '#d6c7b2',
      roofColor: '#7c2d12',
      doorColor: '#78350f',
      windowFrameColor: '#1e293b',
      ceilingColor: '#ffffff',
    },
  },
  {
    id: 'id_joglo_modern',
    region: 'Indonesia',
    countryCode: 'ID',
    name: 'Joglo / Limasan Modern',
    subtitle: 'Atap tajug/limasan kayu jati, bata ekspos & teras pendopo',
    climate: 'tropical',
    roofPitchDeg: 35,
    overhangM: 1.5,
    swatch: '#92400e',
    palette: {
      wallColor: '#f5f0e6',
      accentWallColor: '#b45309',
      floorColor: '#c2a684',
      roofColor: '#7c2d12',
      doorColor: '#5c2d0c',
      windowFrameColor: '#5c2d0c',
      ceilingColor: '#f3e8d2',
    },
  },
  {
    id: 'id_bali_villa',
    region: 'Indonesia',
    countryCode: 'ID',
    name: 'Bali Resort Villa',
    subtitle: 'Batu paras palimanan, kayu bengkirai, kolam & taman tropis',
    climate: 'tropical',
    roofPitchDeg: 32,
    overhangM: 1.35,
    swatch: '#ca8a04',
    palette: {
      wallColor: '#faf6ef',
      accentWallColor: '#d6c3a5',
      floorColor: '#e7dcc8',
      roofColor: '#57534e',
      doorColor: '#713f12',
      windowFrameColor: '#44403c',
      ceilingColor: '#f5efe6',
    },
  },

  // AMERIKA
  {
    id: 'us_craftsman',
    region: 'Amerika',
    countryCode: 'US',
    name: 'American Craftsman',
    subtitle: 'Siding horizontal, kolom batu teras depan & atap pelana rendah',
    climate: 'temperate',
    roofPitchDeg: 26,
    overhangM: 0.75,
    swatch: '#475569',
    palette: {
      wallColor: '#e2e8f0',
      accentWallColor: '#475569',
      floorColor: '#b08968',
      roofColor: '#334155',
      doorColor: '#1e3a5f',
      windowFrameColor: '#f8fafc',
      ceilingColor: '#ffffff',
    },
  },
  {
    id: 'us_midcentury',
    region: 'Amerika',
    countryCode: 'US',
    name: 'Mid-Century Modern',
    subtitle: 'Garis datar, kaca floor-to-ceiling, aksen kayu walnut & batu alam',
    climate: 'temperate',
    roofPitchDeg: 8,
    overhangM: 0.9,
    swatch: '#0f766e',
    palette: {
      wallColor: '#f4f4f0',
      accentWallColor: '#9a5b2c',
      floorColor: '#cbd5e1',
      roofColor: '#27272a',
      doorColor: '#0f766e',
      windowFrameColor: '#18181b',
      ceilingColor: '#f8fafc',
    },
  },

  // EROPA
  {
    id: 'eu_scandinavian',
    region: 'Eropa',
    countryCode: 'SE',
    name: 'Nordic Scandinavian',
    subtitle: 'Putih cerah, kayu oak muda, atap pelana curam & efisiensi termal',
    climate: 'cold',
    roofPitchDeg: 40,
    overhangM: 0.45,
    swatch: '#94a3b8',
    palette: {
      wallColor: '#ffffff',
      accentWallColor: '#cbd5e1',
      floorColor: '#e5d3b3',
      roofColor: '#1e293b',
      doorColor: '#d6bfa3',
      windowFrameColor: '#334155',
      ceilingColor: '#ffffff',
    },
  },
  {
    id: 'eu_mediterranean',
    region: 'Eropa',
    countryCode: 'IT',
    name: 'Mediterranean Villa',
    subtitle: 'Stucco krem hangat, genteng terakota & lengkungan fasad klasik',
    climate: 'arid',
    roofPitchDeg: 22,
    overhangM: 0.65,
    swatch: '#ea580c',
    palette: {
      wallColor: '#fef3c7',
      accentWallColor: '#fde68a',
      floorColor: '#d9b99b',
      roofColor: '#c2410c',
      doorColor: '#7c2d12',
      windowFrameColor: '#78350f',
      ceilingColor: '#fffbeb',
    },
  },
  {
    id: 'eu_classic_paris',
    region: 'Eropa',
    countryCode: 'FR',
    name: 'European Classic',
    subtitle: 'Limestone gading, moulding fasad, jendela tinggi & atap slate gelap',
    climate: 'temperate',
    roofPitchDeg: 38,
    overhangM: 0.4,
    swatch: '#64748b',
    palette: {
      wallColor: '#f5f5f4',
      accentWallColor: '#d6d3d1',
      floorColor: '#c7b299',
      roofColor: '#334155',
      doorColor: '#1e293b',
      windowFrameColor: '#f8fafc',
      ceilingColor: '#ffffff',
    },
  },

  // ASIA
  {
    id: 'as_japandi',
    region: 'Asia',
    countryCode: 'JP',
    name: 'Japanese Zen / Japandi',
    subtitle: 'Kisi kayu cedar, plester abu-hangat, proporsi tenang & natural',
    climate: 'temperate',
    roofPitchDeg: 24,
    overhangM: 0.95,
    swatch: '#a16207',
    palette: {
      wallColor: '#f3f1ec',
      accentWallColor: '#d4c8b8',
      floorColor: '#c9b393',
      roofColor: '#292524',
      doorColor: '#8c6239',
      windowFrameColor: '#292524',
      ceilingColor: '#f7f5f0',
    },
  },
  {
    id: 'as_korean_minimal',
    region: 'Asia',
    countryCode: 'KR',
    name: 'Korean Minimalist',
    subtitle: 'Monokrom lembut, beton ekspos halus & pencahayaan indirect',
    climate: 'temperate',
    roofPitchDeg: 18,
    overhangM: 0.55,
    swatch: '#6b7280',
    palette: {
      wallColor: '#f8fafc',
      accentWallColor: '#d1d5db',
      floorColor: '#e2d9cd',
      roofColor: '#374151',
      doorColor: '#4b5563',
      windowFrameColor: '#1f2937',
      ceilingColor: '#ffffff',
    },
  },

  // TIMUR TENGAH & AUSTRALIA
  {
    id: 'me_desert_modern',
    region: 'Timur Tengah',
    countryCode: 'AE',
    name: 'Desert Modern',
    subtitle: 'Fasad sandstone, atap datar parapet & kisi peneduh mashrabiya',
    climate: 'arid',
    roofPitchDeg: 5,
    overhangM: 0.85,
    swatch: '#d97706',
    palette: {
      wallColor: '#f5ebe0',
      accentWallColor: '#d5bdaf',
      floorColor: '#e3d5ca',
      roofColor: '#b08968',
      doorColor: '#6f4e37',
      windowFrameColor: '#3d2c2e',
      ceilingColor: '#faf5ef',
    },
  },
  {
    id: 'au_coastal',
    region: 'Australia',
    countryCode: 'AU',
    recommendedCodeId: 'AU_NCC',
    name: 'Australian Coastal Pavilion',
    subtitle: 'Terang, lapang, atap metal ringan & koneksi indoor-outdoor',
    climate: 'temperate',
    roofPitchDeg: 15,
    overhangM: 1.1,
    swatch: '#0284c7',
    palette: {
      wallColor: '#ffffff',
      accentWallColor: '#e0f2fe',
      floorColor: '#d8c5a8',
      roofColor: '#64748b',
      doorColor: '#9a7b56',
      windowFrameColor: '#475569',
      ceilingColor: '#ffffff',
    },
  },

  // AMERIKA LATIN
  {
    id: 'la_mexican_courtyard',
    region: 'Amerika Latin',
    countryCode: 'MX',
    recommendedCodeId: 'US_IRC',
    name: 'Mexican Hacienda Courtyard',
    subtitle: 'Dinding plester terakota hangat, courtyard tengah & kayu gelap',
    climate: 'arid',
    roofPitchDeg: 18,
    overhangM: 0.85,
    swatch: '#c2410c',
    palette: {
      wallColor: '#fed7aa',
      accentWallColor: '#c2410c',
      floorColor: '#b45309',
      roofColor: '#9a3412',
      doorColor: '#431407',
      windowFrameColor: '#7c2d12',
      ceilingColor: '#fff7ed',
    },
  },
  {
    id: 'la_brazilian_modern',
    region: 'Amerika Latin',
    countryCode: 'BR',
    recommendedCodeId: 'ID_SNI',
    name: 'Brazilian Tropical Modern',
    subtitle: 'Beton ekspos hangat, kisi kayu brise-soleil & bukaan taman tropis',
    climate: 'tropical',
    roofPitchDeg: 10,
    overhangM: 1.3,
    swatch: '#15803d',
    palette: {
      wallColor: '#e7e5e4',
      accentWallColor: '#a16207',
      floorColor: '#d6d3d1',
      roofColor: '#44403c',
      doorColor: '#713f12',
      windowFrameColor: '#292524',
      ceilingColor: '#f5f5f4',
    },
  },
];

export const STYLE_REGIONS = Array.from(new Set(GLOBAL_ARCHITECTURAL_STYLES.map((s) => s.region)));

const REGION_DEFAULT_CODE = {
  Indonesia: 'ID_SNI',
  Amerika: 'US_IRC',
  Eropa: 'EU_EUROCODE',
  Asia: 'JP_BSL',
  'Timur Tengah': 'EU_EUROCODE',
  Australia: 'AU_NCC',
  'Amerika Latin': 'ID_SNI',
};

export function getGlobalArchitecturalStyle(styleId) {
  const found = GLOBAL_ARCHITECTURAL_STYLES.find((s) => s.id === styleId) || GLOBAL_ARCHITECTURAL_STYLES[0];
  return {
    ...found,
    recommendedCodeId: found.recommendedCodeId || REGION_DEFAULT_CODE[found.region] || 'ID_SNI',
  };
}

/**
 * Menerapkan gaya bangunan multi-negara ke seluruh elemen model 3D.
 * Mendukung Cross-Climate Style Morphing (misal gaya Eropa/Amerika diadaptasi ke iklim Tropis Indonesia
 * dengan memperpanjang overstek atap >= 1.1m dan kemiringan hujan tropis >= 28 deg).
 */
export function applyGlobalArchitecturalStyle(elements = [], styleId = 'id_tropical_modern', options = {}) {
  const style = getGlobalArchitecturalStyle(styleId);
  const adaptToTropical = Boolean(options?.adaptToTropical);
  const effectiveOverhangM = adaptToTropical ? Math.max(style.overhangM, 1.15) : style.overhangM;
  const effectivePitchDeg = adaptToTropical ? Math.max(style.roofPitchDeg, 28) : style.roofPitchDeg;

  const updated = (elements || []).map((el) => {
    if (!el || typeof el !== 'object') return el;
    const next = { ...el };
    if (el.type === 'wall') {
      next.color = style.palette.wallColor;
    } else if (el.type === 'floor') {
      next.color = style.palette.floorColor;
    } else if (el.type === 'roof' || el.type === 'sengRoof') {
      next.color = style.palette.roofColor;
      next.roofPitchDeg = effectivePitchDeg;
      next.overhangM = effectiveOverhangM;
    } else if (el.type === 'door') {
      next.color = style.palette.doorColor;
    } else if (el.type === 'window') {
      next.color = style.palette.windowFrameColor;
    } else if (el.type === 'ceiling') {
      next.color = style.palette.ceilingColor;
    } else if (el.type === 'column' || el.type === 'beam') {
      next.color = style.palette.accentWallColor;
    }
    next.architecturalStyleId = style.id;
    return next;
  });

  return {
    style,
    elements: updated,
    climateAdaptation: {
      adaptToTropical,
      effectivePitchDeg,
      effectiveOverhangM,
      note: adaptToTropical
        ? `Gaya ${style.name} (${style.region}) diadaptasi ke iklim Tropis: overstek ${effectiveOverhangM} m & kemiringan atap ${effectivePitchDeg}°.`
        : `Gaya ${style.name} (${style.region}) diterapkan dengan proporsi asli.`,
    },
  };
}
