import * as THREE from 'three';

export const SENG_ROOF_CATALOG = [
  { id: 'seng_gelombang_bulat', name: 'Seng Gelombang Bulat Klasik (BJLS)', shortName: 'Seng Bulat', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'sinusoidal', finishDefault: 'glossy', pitchMm: 76, ribHeightMm: 22, sheetThickMm: 10, pricePerM2: 78000, defaultColor: '#cbd5e1', roughness: 0.22, metalness: 0.82, description: 'Gelombang sinus bulat klasik standar seng/galvalum BJLS mengkilap (glossy).' },
  { id: 'spandek_gelombang_5', name: 'Atap Spandek Gelombang 5 (Zincalume)', shortName: 'Spandek 5', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'trapezoid_5', finishDefault: 'glossy', pitchMm: 190, ribHeightMm: 34, sheetThickMm: 10, pricePerM2: 96000, defaultColor: '#94a3b8', roughness: 0.20, metalness: 0.86, description: 'Profil trapesium 5 gelombang kaku dengan tekukan tegas (glossy zincalume).' },
  { id: 'spandek_gelombang_9', name: 'Atap Spandek Gelombang 9 Rapat', shortName: 'Spandek 9', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'trapezoid_9', finishDefault: 'glossy', pitchMm: 108, ribHeightMm: 26, sheetThickMm: 10, pricePerM2: 104000, defaultColor: '#64748b', roughness: 0.22, metalness: 0.86, description: 'Gelombang trapesium 9 puncak lebih rapat & kaku.' },
  { id: 'trimdek_high_rib', name: 'Trimdek High-Rib Industrial', shortName: 'Trimdek', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'trimdek', finishDefault: 'glossy', pitchMm: 200, ribHeightMm: 44, sheetThickMm: 11, pricePerM2: 132000, defaultColor: '#334155', roughness: 0.20, metalness: 0.88, description: 'Rusuk trapesium tinggi (44mm) kaku berketebalan solid.' },
  { id: 'kliplok_hidden_clip', name: 'Atap Kliplok / Standing Seam (Tanpa Sekrup)', shortName: 'Kliplok Seam', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'kliplok', finishDefault: 'glossy', pitchMm: 230, ribHeightMm: 48, sheetThickMm: 11, pricePerM2: 168000, defaultColor: '#475569', roughness: 0.19, metalness: 0.88, description: 'Sistem klip tersembunyi tanpa sekrup tembus air dengan rusuk berdiri tegas.' },
  { id: 'spandek_pasir', name: 'Atap Spandek Pasir Peredam Suara (Doff)', shortName: 'Spandek Pasir', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'trapezoid_5', finishDefault: 'doff', pitchMm: 190, ribHeightMm: 34, sheetThickMm: 11, hasSandTexture: true, pricePerM2: 148000, defaultColor: '#7c2d12', roughness: 0.90, metalness: 0.08, description: 'Spandek galvalum berlapis pasir halus doff peredam suara hujan.' },
  { id: 'genteng_metal_pasir', name: 'Genteng Metal Berpasir (Step-Tile 2x4 Doff)', shortName: 'Genteng Metal', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'metal_tile', finishDefault: 'doff', pitchMm: 185, ribHeightMm: 30, stepPitchMm: 380, sheetThickMm: 11, hasSandTexture: true, pricePerM2: 162000, defaultColor: '#991b1b', roughness: 0.88, metalness: 0.10, description: 'Lembaran baja lapis zinc-aluminium berpasir doff dengan undakan profil genteng.' },
  { id: 'spandek_lengkung_crimp', name: 'Atap Seng / Spandek Lengkung (Crimp Curve)', shortName: 'Seng Lengkung', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'curved_crimp', finishDefault: 'glossy', pitchMm: 150, ribHeightMm: 30, sheetThickMm: 10, pricePerM2: 142000, defaultColor: '#0284c7', roughness: 0.22, metalness: 0.84, description: 'Gelombang spandek kaku melengkung busur untuk kanopi & bangunan modern.' },
  { id: 'spandek_transparan', name: 'Atap Seng / Spandek Transparan (Skylight)', shortName: 'Seng Bening', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'sinusoidal', finishDefault: 'glossy', pitchMm: 76, ribHeightMm: 22, sheetThickMm: 9, isTranslucent: true, pricePerM2: 128000, defaultColor: '#bae6fd', roughness: 0.12, metalness: 0.12, opacity: 0.48, description: 'Lembaran polikarbonat bergelombang bening tahan UV.' },
  { id: 'spandek_insulasi_foam', name: 'Atap Spandek Insulasi PU / Foil Thermal', shortName: 'Spandek Thermal', scope: 'exterior', category: 'Atap Seng', coveringGroup: 'seng', badge: 'SENG 3D', waveKind: 'trimdek', finishDefault: 'glossy', pitchMm: 200, ribHeightMm: 42, sheetThickMm: 14, hasInsulation: true, pricePerM2: 215000, defaultColor: '#e2e8f0', roughness: 0.25, metalness: 0.78, description: 'Spandek rib tinggi dengan insulasi peredam panas & suara.' },
];

export const GENTENG_ROOF_CATALOG = [
  { id: 'genteng_plentong', name: '1. Genteng Plentong (Tanah Liat Klasik)', shortName: 'Plentong', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'plentong', waveKind: 'metal_tile', finishDefault: 'doff', defaultPattern: 'grid', lenCm: 30, widCm: 22, rengCm: 23, effWidCm: 17.5, pcsPerM2: 25, weightKg: 1.8, thickM: 0.015, waveH: 0.022, pitchMm: 220, ribHeightMm: 24, stepPitchMm: 230, sheetThickMm: 15, hasSandTexture: true, pricePerM2: 115000, defaultColor: '#b8502e', roughness: 0.88, metalness: 0.03, description: 'Gelombang tunggal rendah + kuncian samping klasik tanah liat susun satu-persatu.' },
  { id: 'genteng_kodok', name: '2. Genteng Kodok / Prentul (Sokka)', shortName: 'Kodok / Prentul', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'kodok', hasPrentul: true, waveKind: 'metal_tile', finishDefault: 'doff', defaultPattern: 'grid', lenCm: 28.5, widCm: 21, rengCm: 23, effWidCm: 18.0, pcsPerM2: 24, weightKg: 1.9, thickM: 0.015, waveH: 0.018, pitchMm: 210, ribHeightMm: 22, stepPitchMm: 230, sheetThickMm: 15, hasSandTexture: true, pricePerM2: 128000, defaultColor: '#a84426', roughness: 0.88, metalness: 0.03, description: 'Tonjolan kait tengah 3D ("prentul") + 2 saluran air khas Sokka Kebumen.' },
  { id: 'genteng_morando', name: '3. Genteng Morando (Jatiwangi / Sokka)', shortName: 'Morando', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'morando', waveKind: 'metal_tile', finishDefault: 'doff', defaultPattern: 'grid', lenCm: 33, widCm: 23, rengCm: 27, effWidCm: 20.5, pcsPerM2: 18, weightKg: 2.3, thickM: 0.017, waveH: 0.036, pitchMm: 230, ribHeightMm: 36, stepPitchMm: 270, sheetThickMm: 17, hasSandTexture: true, pricePerM2: 145000, defaultColor: '#9c3d22', roughness: 0.88, metalness: 0.03, description: 'Gelombang tunggal dalam tegas + sayap interlock datar.' },
  { id: 'genteng_mantili', name: '4. Genteng Mantili (Sokka Jumbo)', shortName: 'Mantili Jumbo', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'mantili', waveKind: 'metal_tile', finishDefault: 'doff', defaultPattern: 'grid', lenCm: 32.5, widCm: 23, rengCm: 26, effWidCm: 19.5, pcsPerM2: 20, weightKg: 2.1, thickM: 0.016, waveH: 0.038, pitchMm: 230, ribHeightMm: 38, stepPitchMm: 260, sheetThickMm: 16, hasSandTexture: true, pricePerM2: 138000, defaultColor: '#b34b2a', roughness: 0.88, metalness: 0.03, description: 'Gelombang puncak asimetris tinggi + lembah alur air datar lebar.' },
  { id: 'genteng_keramik_glazur', name: '5. Genteng Keramik Glazur (KIA / Kanmuri)', shortName: 'Keramik Glazur', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'scurve', waveKind: 'metal_tile', finishDefault: 'glossy', defaultPattern: 'grid', lenCm: 31.2, widCm: 31.4, rengCm: 26.5, effWidCm: 26.0, pcsPerM2: 14.5, weightKg: 2.9, thickM: 0.018, waveH: 0.034, pitchMm: 314, ribHeightMm: 34, stepPitchMm: 265, sheetThickMm: 18, pricePerM2: 235000, defaultColor: '#7c2d12', roughness: 0.16, metalness: 0.08, clearcoat: 0.95, description: 'Gelombang S-Curve mulus + double interlock & kilap glasur permanen.' },
  { id: 'genteng_keramik_flat', name: '6. Genteng Keramik Full Flat (Kanmuri)', shortName: 'Keramik Flat', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'keramik_flat', waveKind: 'flat_tile', finishDefault: 'glossy', defaultPattern: 'staggered', lenCm: 34.8, widCm: 35, rengCm: 28, effWidCm: 31.0, pcsPerM2: 11.5, weightKg: 3.4, thickM: 0.020, waveH: 0.008, pitchMm: 350, ribHeightMm: 10, stepPitchMm: 280, sheetThickMm: 20, pricePerM2: 248000, defaultColor: '#334155', roughness: 0.18, metalness: 0.08, clearcoat: 0.90, description: 'Kepingan keramik datar presisi bevel tegas + pola susun bata modern.' },
  { id: 'genteng_beton_flat', name: '7. Genteng Beton Flat Minimalis', shortName: 'Beton Flat', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'beton_flat', waveKind: 'flat_tile', finishDefault: 'doff', defaultPattern: 'staggered', lenCm: 42, widCm: 33, rengCm: 27, effWidCm: 30.0, pcsPerM2: 10, weightKg: 4.2, thickM: 0.028, waveH: 0.007, pitchMm: 330, ribHeightMm: 12, stepPitchMm: 270, sheetThickMm: 28, hasSandTexture: true, pricePerM2: 165000, defaultColor: '#475569', roughness: 0.88, metalness: 0.04, description: 'Profil beton tebal kokoh dengan bibir tetes depan tegas & pola susun bata.' },
  { id: 'genteng_sirap_ulin', name: '8. Genteng Sirap Kayu Ulin / Bitumen', shortName: 'Sirap Ulin', scope: 'exterior', category: 'Genteng', coveringGroup: 'tile', isIndividualTile: true, badge: 'GENTENG 3D', profile: 'sirap', waveKind: 'flat_tile', finishDefault: 'doff', defaultPattern: 'staggered', lenCm: 40, widCm: 14, rengCm: 16, effWidCm: 14.2, pcsPerM2: 38, weightKg: 0.45, thickM: 0.009, waveH: 0.004, pitchMm: 142, ribHeightMm: 6, stepPitchMm: 160, sheetThickMm: 9, hasSandTexture: true, pricePerM2: 265000, defaultColor: '#5c3a21', roughness: 0.90, metalness: 0.02, description: 'Kepingan tipis kayu ulin / sirap bertumpuk rapat pola bata.' },
];

export const INDIVIDUAL_TILE_CATALOG = GENTENG_ROOF_CATALOG;
export const ALL_ROOF_COVERINGS = [...SENG_ROOF_CATALOG, ...GENTENG_ROOF_CATALOG];

export const ROOF_TRUSS_MATERIALS = [
  { id: 'baja_ringan', name: 'Baja Ringan Kanal-C 75.75 + Reng (SNI)', shortName: 'Baja Ringan', color: '#cbd5e1', accentColor: '#94a3b8', roughness: 0.28, metalness: 0.85, rafterThick: 0.055, rafterDepth: 0.085, purlinSize: 0.036, pricePerM2: 135000 },
  { id: 'kayu_kamper', name: 'Kuda-Kuda Kayu Solid (Kamper / Jati 8x12)', shortName: 'Rangka Kayu', color: '#9a5b2c', accentColor: '#783f18', roughness: 0.78, metalness: 0.04, rafterThick: 0.085, rafterDepth: 0.125, purlinSize: 0.048, pricePerM2: 185000 },
  { id: 'baja_wf', name: 'Struktur Baja WF / Hollow Hitam (Industrial)', shortName: 'Baja WF', color: '#1e293b', accentColor: '#334155', roughness: 0.36, metalness: 0.78, rafterThick: 0.075, rafterDepth: 0.135, purlinSize: 0.044, pricePerM2: 245000 },
];

export const SENG_ROOF_COLORS = [
  { id: 'zinc_silver', name: 'Zincalume Silver', hex: '#cbd5e1' },
  { id: 'galvalum_grey', name: 'Galvalum Abu Baja', hex: '#64748b' },
  { id: 'charcoal_slate', name: 'Charcoal Gelap', hex: '#334155' },
  { id: 'matte_black', name: 'Hitam Onyx', hex: '#1e293b' },
  { id: 'terracotta_red', name: 'Terakota Natural', hex: '#b8502e' },
  { id: 'maroon_glaze', name: 'Maroon Glazur', hex: '#7f1d1d' },
  { id: 'coffee_brown', name: 'Coklat Glazur', hex: '#7c2d12' },
  { id: 'wood_ulin', name: 'Kayu Ulin / Kopi', hex: '#5c3a21' },
  { id: 'ocean_blue', name: 'Biru Tropis', hex: '#0284c7' },
  { id: 'forest_green', name: 'Hijau Lumut', hex: '#166534' },
  { id: 'warm_sand', name: 'Krem Pasir', hex: '#c8b090' },
  { id: 'clear_skylight', name: 'Bening Skylight', hex: '#bae6fd' },
];

const LEGACY_COVERING_ALIAS = {
  genteng_tanah_liat: 'genteng_morando',
  genteng_keramik_matte: 'genteng_plentong',
  atap_bitumen_sirap: 'genteng_sirap_ulin',
  atap_upvc_twinwall: 'spandek_gelombang_5',
};

export function getSengRoofMeta(sengId = 'spandek_gelombang_5') {
  const resolvedId = LEGACY_COVERING_ALIAS[sengId] || sengId;
  return ALL_ROOF_COVERINGS.find((s) => s.id === resolvedId) || SENG_ROOF_CATALOG[1];
}

export function getRoofTrussMeta(trussId = 'baja_ringan') {
  return ROOF_TRUSS_MATERIALS.find((t) => t.id === trussId) || ROOF_TRUSS_MATERIALS[0];
}

export function isIndividualTileCovering(meta) {
  return Boolean(meta && meta.isIndividualTile);
}

export function evalIndividualTileProfileY(tile, uRaw) {
  const u = THREE.MathUtils.clamp(Number(uRaw) || 0, 0, 1);
  const H = Math.max(0.004, Number(tile?.waveH) || 0.022);
  switch (tile?.profile) {
    case 'plentong': {
      if (u < 0.12) return H * 0.35;
      const t = THREE.MathUtils.clamp((u - 0.12) / 0.88, 0, 1);
      return H * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 1.1);
    }
    case 'kodok': {
      if (u < 0.10 || u > 0.90) return H * 0.85;
      if (u > 0.36 && u < 0.64) return H * 0.55;
      return H * 0.08;
    }
    case 'morando': {
      if (u < 0.30) return H * 0.12;
      const t = THREE.MathUtils.clamp((u - 0.30) / 0.70, 0, 1);
      return H * Math.max(0, Math.sin(t * Math.PI));
    }
    case 'mantili': {
      if (u < 0.42) return H * 0.08;
      const t = THREE.MathUtils.clamp((u - 0.42) / 0.58, 0, 1);
      return H * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.75);
    }
    case 'scurve':
      return H * 0.5 * (1 - Math.cos(u * Math.PI * 2));
    case 'keramik_flat': {
      if (u < 0.08 || u > 0.92) return 0;
      if (u < 0.14 || u > 0.86) return H;
      return H * 0.85;
    }
    case 'beton_flat': {
      if (u < 0.06 || u > 0.94) return 0;
      const g1 = Math.abs(u - 0.35) < 0.025 ? -H * 0.35 : 0;
      const g2 = Math.abs(u - 0.65) < 0.025 ? -H * 0.35 : 0;
      return H + g1 + g2;
    }
    case 'sirap':
      return u < 0.05 || u > 0.95 ? 0 : H;
    default:
      return 0;
  }
}

export function buildSingleTileGeometry(tileInput, crispShrink = 0.004) {
  const tile = typeof tileInput === 'string' ? getSengRoofMeta(tileInput) : tileInput || GENTENG_ROOF_CATALOG[2];
  const w = Math.max(0.08, (tile.widCm || 23) / 100 - crispShrink);
  const L = Math.max(0.14, (tile.lenCm || 33) / 100 - crispShrink * 0.5);
  const thick = Math.max(0.008, tile.thickM || 0.016);
  // v37.1-FAST-TILE-LOD: Kurangi segmen tak terlihat tanpa mengurangi ketajaman profil 3D
  const segU = tile.profile === 'sirap' || tile.profile === 'beton_flat' ? 4 : 7;
  const segV = 1;
  const positions = [];
  const uvs = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(a[0] * 3, a[2] * 3, b[0] * 3, b[2] * 3, c[0] * 3, c[2] * 3);
  };
  const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
  const evalPt = (iu, iv, isTop) => {
    const u = iu / segU;
    const v = iv / segV;
    const x = (u - 0.5) * w;
    const z = (v - 0.5) * L;
    const wy = evalIndividualTileProfileY(tile, u);
    const noseDrop = v > 0.85 && !isTop ? -0.004 : 0;
    return [x, wy + (isTop ? thick : noseDrop), z];
  };
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      pushQuad(evalPt(iu, iv, true), evalPt(iu, iv + 1, true), evalPt(iu + 1, iv + 1, true), evalPt(iu + 1, iv, true));
    }
  }
  for (let iu = 0; iu < segU; iu++) {
    pushQuad(evalPt(iu, segV, true), evalPt(iu, segV, false), evalPt(iu + 1, segV, false), evalPt(iu + 1, segV, true));
    pushQuad(evalPt(iu + 1, 0, true), evalPt(iu + 1, 0, false), evalPt(iu, 0, false), evalPt(iu, 0, true));
  }
  for (let iv = 0; iv < segV; iv++) {
    pushQuad(evalPt(0, iv, true), evalPt(0, iv, false), evalPt(0, iv + 1, false), evalPt(0, iv + 1, true));
    pushQuad(evalPt(segU, iv + 1, true), evalPt(segU, iv + 1, false), evalPt(segU, iv, false), evalPt(segU, iv, true));
  }
  if (tile.hasPrentul) {
    const bw = w * 0.24, bl = L * 0.24, bh = 0.022;
    const y0 = evalIndividualTileProfileY(tile, 0.5) + thick - 0.002;
    const zc = -L * 0.10;
    const pt = (dx, dy, dz) => [dx, y0 + dy, zc + dz];
    const b00 = pt(-bw / 2, 0, -bl / 2), b10 = pt(bw / 2, 0, -bl / 2), b11 = pt(bw / 2, 0, bl / 2), b01 = pt(-bw / 2, 0, bl / 2);
    const t00 = pt(-bw * 0.34, bh, -bl * 0.34), t10 = pt(bw * 0.34, bh, -bl * 0.34), t11 = pt(bw * 0.34, bh, bl * 0.34), t01 = pt(-bw * 0.34, bh, bl * 0.34);
    pushQuad(t00, t01, t11, t10); pushQuad(b01, b11, t11, t01); pushQuad(b10, b00, t00, t10); pushQuad(b00, b01, t01, t00); pushQuad(b11, b10, t10, t11);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function buildSingleNokGeometry(lenM = 0.30, radM = 0.085, thickM = 0.018) {
  const segA = 10, positions = [], uvs = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(a[0] * 3, a[2] * 3, b[0] * 3, b[2] * 3, c[0] * 3, c[2] * 3);
  };
  const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
  const pt = (ia, iz, isOut) => {
    const ang = (ia / segA) * Math.PI;
    const z = (iz - 0.5) * lenM;
    const r = (isOut ? radM : radM - thickM) * (iz === 1 ? 1.06 : 0.98);
    return [Math.cos(ang) * r, Math.sin(ang) * r, z];
  };
  for (let ia = 0; ia < segA; ia++) {
    pushQuad(pt(ia, 0, true), pt(ia + 1, 0, true), pt(ia + 1, 1, true), pt(ia, 1, true));
    pushQuad(pt(ia, 0, false), pt(ia, 1, false), pt(ia + 1, 1, false), pt(ia + 1, 0, false));
    pushQuad(pt(ia, 1, true), pt(ia + 1, 1, true), pt(ia + 1, 1, false), pt(ia, 1, false));
    pushQuad(pt(ia + 1, 0, true), pt(ia, 0, true), pt(ia, 0, false), pt(ia + 1, 0, false));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function evaluateSengWaveHeightM(meta, uMeter, vMeter = 0, waveScale = 1.0, slopeLength = 3.0) {
  const pitchM = Math.max(0.055, ((meta.pitchMm || 190) / 1000) / Math.max(0.5, waveScale));
  const ampM = Math.max(0.01, (meta.ribHeightMm || 32) / 1000);
  const pNorm = (((uMeter / pitchM) % 1) + 1) % 1;
  if (meta.waveKind === 'sinusoidal') return (Math.sin(pNorm * Math.PI * 2) * 0.5 + 0.5) * ampM;
  if (meta.waveKind === 'curved_crimp') {
    const baseWave = (Math.sin(pNorm * Math.PI * 2) * 0.5 + 0.5) * ampM;
    const safeLen = Math.max(0.6, slopeLength || 3.0);
    const vNorm = Math.min(1, Math.max(0, vMeter / safeLen));
    return baseWave + Math.sin(vNorm * Math.PI) * Math.min(0.22, safeLen * 0.05);
  }
  if (meta.waveKind === 'flat_tile') {
    const stepPitchM = Math.max(0.20, (meta.stepPitchMm || 350) / 1000);
    const sNorm = (((vMeter / stepPitchM) % 1) + 1) % 1;
    const seamNotch = pNorm < 0.04 || pNorm > 0.96 ? -0.005 : 0;
    return (1 - sNorm) * ampM * 0.95 + seamNotch;
  }
  if (meta.waveKind === 'metal_tile') {
    const arch = Math.pow(Math.max(0, Math.sin(pNorm * Math.PI)), 1.35) * ampM;
    const stepPitchM = Math.max(0.24, (meta.stepPitchMm || 360) / 1000);
    const sNorm = (((vMeter / stepPitchM) % 1) + 1) % 1;
    return arch + (1 - sNorm) * 0.022;
  }
  const topW = meta.waveKind === 'kliplok' ? 0.14 : meta.waveKind === 'trimdek' ? 0.22 : 0.24;
  const slopeW = meta.waveKind === 'kliplok' ? 0.06 : 0.09;
  let val = 0;
  if (pNorm < slopeW) val = pNorm / slopeW;
  else if (pNorm < slopeW + topW) val = 1.0;
  else if (pNorm < slopeW * 2 + topW) val = 1.0 - (pNorm - slopeW - topW) / slopeW;
  else {
    const panStart = slopeW * 2 + topW;
    const panNorm = (pNorm - panStart) / Math.max(0.05, 1 - panStart);
    if ((meta.waveKind === 'trapezoid_5' || meta.waveKind === 'trimdek') && ((panNorm > 0.28 && panNorm < 0.36) || (panNorm > 0.64 && panNorm < 0.72))) val = 0.16;
  }
  return val * ampM;
}

const roofTexCache = new Map();
export function getRoofProceduralTexture(kind = 'zinc') {
  if (typeof document === 'undefined') return null;
  if (roofTexCache.has(kind)) return roofTexCache.get(kind);
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (kind === 'sand') {
    ctx.fillStyle = '#dcdcdc'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const x = (i * 73) % 256, y = (i * 137 + Math.floor(i / 256) * 19) % 256, v = 175 + ((i * 29) % 68);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; ctx.fillRect(x, y, 2, 2);
    }
  } else {
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (i * 67) % 256, y = (i * 113) % 256, sz = 6 + (i % 14), v = 212 + ((i * 17) % 36);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.42)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sz, y + (i % 5) - 2); ctx.lineTo(x + sz * 0.6, y + sz * 0.8); ctx.closePath(); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  roofTexCache.set(kind, tex);
  return tex;
}

export function buildRigidRoofSlopeGeometry({ meta, uMin, uMax, vMaxAtU, toWorld, waveScale = 1.0, cutawayHalf = false, flipWinding = false }) {
  const resolvedMeta = typeof meta === 'string' ? getSengRoofMeta(meta) : meta || SENG_ROOF_CATALOG[1];
  const actualUMin = cutawayHalf ? Math.max(uMin, 0.0) : uMin;
  const spanU = Math.max(0.1, uMax - actualUMin);
  const thickM = Math.max(0.01, (resolvedMeta.sheetThickMm || 10) / 1000);
  const pitchM = Math.max(0.06, ((resolvedMeta.pitchMm || 190) / 1000) / Math.max(0.5, waveScale));
  const samplesPerPitch = resolvedMeta.waveKind === 'sinusoidal' ? 8 : resolvedMeta.waveKind === 'flat_tile' ? 4 : 7;
  const segU = Math.max(20, Math.min(180, Math.round((spanU / pitchM) * samplesPerPitch)));
  const positions = [], uvs = [];
  const pushTri = (a, b, c, ua, ub, uc) => {
    if (flipWinding) { positions.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]); uvs.push(ua[0], ua[1], uc[0], uc[1], ub[0], ub[1]); }
    else { positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); }
  };
  const pushQuad = (a, b, c, d, u0, u1, v0, v1) => { pushTri(a, b, c, [u0, v0], [u1, v0], [u1, v1]); pushTri(a, c, d, [u0, v0], [u1, v1], [u0, v1]); };
  const midVMax = Math.max(0.2, vMaxAtU((actualUMin + uMax) / 2));
  const segV = resolvedMeta.waveKind === 'metal_tile' || resolvedMeta.waveKind === 'flat_tile' ? Math.max(8, Math.min(28, Math.round(midVMax / 0.32))) : resolvedMeta.waveKind === 'curved_crimp' ? 12 : 2;
  for (let iu = 0; iu < segU; iu++) {
    const u0 = actualUMin + (spanU * iu) / segU, u1 = actualUMin + (spanU * (iu + 1)) / segU;
    const vm0 = Math.max(0, vMaxAtU(u0)), vm1 = Math.max(0, vMaxAtU(u1));
    if (vm0 < 0.008 && vm1 < 0.008) continue;
    for (let iv = 0; iv < segV; iv++) {
      const t0 = iv / segV, t1 = (iv + 1) / segV;
      const v00 = vm0 * t0, v01 = vm0 * t1, v10 = vm1 * t0, v11 = vm1 * t1;
      const wy00 = evaluateSengWaveHeightM(resolvedMeta, u0, v00, waveScale, midVMax);
      const wy01 = evaluateSengWaveHeightM(resolvedMeta, u0, v01, waveScale, midVMax);
      const wy10 = evaluateSengWaveHeightM(resolvedMeta, u1, v10, waveScale, midVMax);
      const wy11 = evaluateSengWaveHeightM(resolvedMeta, u1, v11, waveScale, midVMax);
      const T00 = toWorld(u0, v00, wy00 + thickM), T10 = toWorld(u1, v10, wy10 + thickM), T11 = toWorld(u1, v11, wy11 + thickM), T01 = toWorld(u0, v01, wy01 + thickM);
      pushQuad(T00, T10, T11, T01, u0 * 0.5, u1 * 0.5, v00 * 0.5, v01 * 0.5);
      const B00 = toWorld(u0, v00, wy00), B10 = toWorld(u1, v10, wy10), B11 = toWorld(u1, v11, wy11), B01 = toWorld(u0, v01, wy01);
      pushQuad(B01, B11, B10, B00, u0 * 0.5, u1 * 0.5, v00 * 0.5, v01 * 0.5);
      if (iv === 0) pushQuad(B00, B10, T10, T00, 0, 1, 0, 1);
      if (iv === segV - 1) pushQuad(T01, T11, B11, B01, 0, 1, 0, 1);
      if (iu === 0) pushQuad(B01, B00, T00, T01, 0, 1, 0, 1);
      if (iu === segU - 1) pushQuad(B10, B11, T11, T10, 0, 1, 0, 1);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

export function buildCorrugatedSengGeometry(sengId = 'spandek_gelombang_5', width = 2.6, length = 3.2, thickness = 0.014, waveScale = 1.0) {
  const meta = getSengRoofMeta(sengId);
  return buildRigidRoofSlopeGeometry({ meta: { ...meta, sheetThickMm: Math.max(8, thickness * 1000) }, uMin: -width / 2, uMax: width / 2, vMaxAtU: () => length, toWorld: (u, v, wy) => [u, wy, length / 2 - v], waveScale, cutawayHalf: false });
}
