/**
 * Multi-Country Building Code Profiles (3D-PR4Y Agentic BIM Controller)
 * ---------------------------------------------------------------------------
 * Provides structured architectural, structural, ergonomic, and MEP safety
 * thresholds across Indonesia (SNI/PUIL/PBG), USA (IRC/IBC), Europe
 * (Eurocode/DIN/UK), Japan (BSL), and Australia (NCC).
 */

export const BUILDING_CODE_PROFILES = {
  ID_SNI: {
    id: 'ID_SNI',
    country: 'Indonesia',
    label: 'Indonesia — SNI / PBG / PUIL 2011',
    shortLabel: 'SNI (ID)',
    unitSystem: 'metric',
    standards: ['SNI 2847 (Beton)', 'SNI 1726 (Gempa)', 'SNI 03-1733 (Hunian)', 'SNI 03-6572 (Ventilasi)', 'PUIL 2011'],
    minVentilationRatioPct: 10,
    minMainDoorWidthM: 0.9,
    minInteriorDoorWidthM: 0.8,
    minBathDoorWidthM: 0.68,
    minDoorHeightM: 2.05,
    minCeilingHeightM: 2.8,
    recommendedCeilingHeightM: 3.2,
    defaultWallThicknessExtM: 0.2,
    defaultWallThicknessIntM: 0.15,
    maxUnbracedBeamSpanM: 4.5,
    minColumnSizeM: 0.2,
    stair2OPlusAMinCm: 57,
    stair2OPlusAMaxCm: 66,
    minStairWidthM: 0.85,
    minStairHeadroomM: 2.0,
    minWetElectricalClearanceM: 0.6,
    defaultGsbFrontM: 3.0,
    defaultSetbackSideM: 0.0,
    defaultSetbackBackM: 1.5,
    maxKdbPct: 60,
    requiresSepticAndToren: true,
    climateFocus: 'tropical_humid',
  },
  US_IRC: {
    id: 'US_IRC',
    country: 'United States',
    label: 'USA — IRC / IBC / NEC',
    shortLabel: 'IRC/IBC (US)',
    unitSystem: 'imperial_metric',
    standards: ['IRC 2021 (Residential)', 'IBC (Commercial)', 'NEC (Electrical)', 'ASCE 7 (Loads)'],
    minVentilationRatioPct: 8,
    minMainDoorWidthM: 0.91, // 36 in
    minInteriorDoorWidthM: 0.81, // 32 in
    minBathDoorWidthM: 0.71, // 28 in
    minDoorHeightM: 2.03, // 80 in
    minCeilingHeightM: 2.44, // 8 ft (7 ft habitable min)
    recommendedCeilingHeightM: 2.74, // 9 ft
    defaultWallThicknessExtM: 0.18,
    defaultWallThicknessIntM: 0.12,
    maxUnbracedBeamSpanM: 4.8,
    minColumnSizeM: 0.2,
    stair2OPlusAMinCm: 61,
    stair2OPlusAMaxCm: 66,
    minStairWidthM: 0.91, // 36 in
    minStairHeadroomM: 2.03, // 6 ft 8 in
    minWetElectricalClearanceM: 0.9, // GFCI zone
    defaultGsbFrontM: 6.0,
    defaultSetbackSideM: 1.5,
    defaultSetbackBackM: 3.0,
    maxKdbPct: 45,
    requiresSepticAndToren: false,
    climateFocus: 'temperate_mixed',
  },
  EU_EUROCODE: {
    id: 'EU_EUROCODE',
    country: 'Europe',
    label: 'Europe — Eurocode / DIN / UK Building Regs',
    shortLabel: 'Eurocode (EU)',
    unitSystem: 'metric',
    standards: ['EN 1992 (Eurocode 2)', 'EN 1998 (Seismic)', 'DIN 18065 (Stairs)', 'UK Part K/M'],
    minVentilationRatioPct: 10,
    minMainDoorWidthM: 0.9,
    minInteriorDoorWidthM: 0.8,
    minBathDoorWidthM: 0.75,
    minDoorHeightM: 2.05,
    minCeilingHeightM: 2.5,
    recommendedCeilingHeightM: 2.8,
    defaultWallThicknessExtM: 0.24, // insulated cavity wall
    defaultWallThicknessIntM: 0.14,
    maxUnbracedBeamSpanM: 4.5,
    minColumnSizeM: 0.22,
    stair2OPlusAMinCm: 59,
    stair2OPlusAMaxCm: 65,
    minStairWidthM: 0.9,
    minStairHeadroomM: 2.0,
    minWetElectricalClearanceM: 0.6, // IP44 Zone 2
    defaultGsbFrontM: 4.0,
    defaultSetbackSideM: 2.5,
    defaultSetbackBackM: 3.0,
    maxKdbPct: 50,
    requiresSepticAndToren: false,
    climateFocus: 'temperate_cold',
  },
  JP_BSL: {
    id: 'JP_BSL',
    country: 'Japan',
    label: 'Japan — Building Standards Law (BSL)',
    shortLabel: 'BSL (JP)',
    unitSystem: 'metric',
    standards: ['BSL Japan (Kenchiku Kijunho)', 'Shin-Taishin (Seismic)', 'JIS Architectural'],
    minVentilationRatioPct: 14, // 1/7 floor area daylight rule
    minMainDoorWidthM: 0.85,
    minInteriorDoorWidthM: 0.75,
    minBathDoorWidthM: 0.65,
    minDoorHeightM: 2.0,
    minCeilingHeightM: 2.4,
    recommendedCeilingHeightM: 2.6,
    defaultWallThicknessExtM: 0.18,
    defaultWallThicknessIntM: 0.12,
    maxUnbracedBeamSpanM: 3.64, // 2 ken seismic module
    minColumnSizeM: 0.2,
    stair2OPlusAMinCm: 58,
    stair2OPlusAMaxCm: 65,
    minStairWidthM: 0.75,
    minStairHeadroomM: 2.0,
    minWetElectricalClearanceM: 0.6,
    defaultGsbFrontM: 2.0,
    defaultSetbackSideM: 0.5,
    defaultSetbackBackM: 1.0,
    maxKdbPct: 60,
    requiresSepticAndToren: false,
    climateFocus: 'seismic_high',
  },
  AU_NCC: {
    id: 'AU_NCC',
    country: 'Australia',
    label: 'Australia — National Construction Code (NCC)',
    shortLabel: 'NCC (AU)',
    unitSystem: 'metric',
    standards: ['NCC Vol. 2 (Housing)', 'AS 3600 (Concrete)', 'AS/NZS 3000 (Wiring)'],
    minVentilationRatioPct: 10,
    minMainDoorWidthM: 0.87,
    minInteriorDoorWidthM: 0.82,
    minBathDoorWidthM: 0.72,
    minDoorHeightM: 2.04,
    minCeilingHeightM: 2.4,
    recommendedCeilingHeightM: 2.7,
    defaultWallThicknessExtM: 0.22,
    defaultWallThicknessIntM: 0.12,
    maxUnbracedBeamSpanM: 4.5,
    minColumnSizeM: 0.2,
    stair2OPlusAMinCm: 55,
    stair2OPlusAMaxCm: 70,
    minStairWidthM: 0.9,
    minStairHeadroomM: 2.0,
    minWetElectricalClearanceM: 0.6,
    defaultGsbFrontM: 4.5,
    defaultSetbackSideM: 1.0,
    defaultSetbackBackM: 3.0,
    maxKdbPct: 55,
    requiresSepticAndToren: false,
    climateFocus: 'sunny_dry_tropical',
  },
};

export const BUILDING_CODE_LIST = Object.values(BUILDING_CODE_PROFILES);

export function getBuildingCodeProfile(codeId = 'ID_SNI') {
  const key = String(codeId || 'ID_SNI').toUpperCase();
  return BUILDING_CODE_PROFILES[key] || BUILDING_CODE_PROFILES.ID_SNI;
}

export function detectBuildingCodeFromText(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/\b(irc|ibc|usa|amerika|us\s+code|feet|ft)\b/.test(lower)) return 'US_IRC';
  if (/\b(eurocode|din|eropa|europe|uk\s+reg|british)\b/.test(lower)) return 'EU_EUROCODE';
  if (/\b(bsl|jepang|japan|taishin|japandi\s+code)\b/.test(lower)) return 'JP_BSL';
  if (/\b(ncc|australia|aussie|as\/nzs)\b/.test(lower)) return 'AU_NCC';
  return 'ID_SNI';
}

export function formatBuildingCodePromptBlock(codeId = 'ID_SNI') {
  const p = getBuildingCodeProfile(codeId);
  return [
    `STANDAR KODE BANGUNAN AKTIF: ${p.label} (${p.standards.join(', ')}).`,
    `- Rasio bukaan cahaya/ventilasi min. ${p.minVentilationRatioPct}% luas lantai; tinggi plafon rekomendasi ${p.recommendedCeilingHeightM}m (min. ${p.minCeilingHeightM}m).`,
    `- Pintu utama min. ${p.minMainDoorWidthM}m, pintu dalam min. ${p.minInteriorDoorWidthM}m, pintu KM min. ${p.minBathDoorWidthM}m.`,
    `- Bentang balok/dinding tanpa kolom perantara maks. ${p.maxUnbracedBeamSpanM}m; kolom min. ${p.minColumnSizeM}x${p.minColumnSizeM}m.`,
    `- Ergonomi tangga: 2*optrade + antrade = ${p.stair2OPlusAMinCm}-${p.stair2OPlusAMaxCm} cm, lebar min. ${p.minStairWidthM}m, headroom min. ${p.minStairHeadroomM}m.`,
    `- Jarak aman listrik dari zona basah min. ${p.minWetElectricalClearanceM}m; KDB maks. ${p.maxKdbPct}%.`,
  ].join('\n');
}
