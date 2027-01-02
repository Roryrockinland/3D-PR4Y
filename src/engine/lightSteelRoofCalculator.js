/**
 * Parametric Light-Steel Roof Truss (Baja Ringan) BOM & 6-Item RAB Calculator.
 * Inspired by real Indonesian light-steel roof workflows (C75.75 / R32.45 / 6m bars).
 */

export const CANAL_PROFILES = [
  { id: 'C75.65', label: 'Kanal C75.65 (0.65 mm)', pricePerBar6m: 82000, weightKgPerM: 0.78 },
  { id: 'C75.75', label: 'Kanal C75.75 (0.75 mm)', pricePerBar6m: 95000, weightKgPerM: 0.90 },
  { id: 'C75.100', label: 'Kanal C75.100 (1.00 mm)', pricePerBar6m: 128000, weightKgPerM: 1.21 },
];

export const RENG_PROFILES = [
  { id: 'R30.45', label: 'Reng R30.45 (0.45 mm)', pricePerBar6m: 41000, spacingM: 0.25 },
  { id: 'R32.45', label: 'Reng R32.45 (0.45 mm)', pricePerBar6m: 45000, spacingM: 0.30 },
];

export function calculateLightSteelRoofBom(element = {}) {
  const [rawW = 8, rawH = 1.8, rawD = 6] = Array.isArray(element.dimensions) ? element.dimensions : [8, 1.8, 6];
  const style = String(element.roofStyle || 'hip').toLowerCase();
  if (style === 'flat' || style === 'dome') {
    return {
      applicable: false,
      trussCount: 0,
      slopedAreaM2: 0,
      canalBars6m: 0,
      rengBars6m: 0,
      screws: 0,
      dynabolts: 0,
      brackets: 0,
      items: [],
      totalIdr: 0,
    };
  }

  const lengthM = Math.max(2, Math.max(rawW, rawD));
  const widthM = Math.max(2, Math.min(rawW, rawD));
  const pitchDeg = Math.max(8, Math.min(45, Number(element.pitchDeg) || 26));
  const cosP = Math.max(0.5, Math.cos((pitchDeg * Math.PI) / 180));
  const spacingM = Math.max(0.75, Math.min(1.8, (Number(element.trussSpacingCm) || 120) / 100));

  const canalMeta = CANAL_PROFILES.find((p) => p.id === element.roofTrussProfile) || CANAL_PROFILES[1];
  const rengMeta = RENG_PROFILES.find((p) => p.id === element.roofRengProfile) || RENG_PROFILES[1];

  const isHip = style === 'hip' || style === 'mansard' || style === 'l_hip' || style === 'u_hip' || style === 't_hip';
  const slopedAreaM2 = Math.round(((lengthM * widthM) / cosP) * 100) / 100;

  // Main trusses + tapering hip jack rafters
  const ridgeLen = isHip ? Math.max(0.5, lengthM - widthM) : lengthM;
  const mainTrussCount = Math.max(2, Math.round(ridgeLen / spacingM) + 1);
  const jackCount = isHip ? Math.max(4, Math.round((widthM * 2) / spacingM)) : 0;
  const trussCount = mainTrussCount + jackCount;

  const rafterLen = (widthM * 0.5) / cosP;
  const avgWebPerTruss = rafterLen * 2 + widthM + rawH * 1.4;
  const hipExtraLen = isHip ? 4 * Math.hypot(widthM * 0.5, widthM * 0.5, rawH) + ridgeLen : ridgeLen;
  const totalCanalM = mainTrussCount * avgWebPerTruss + jackCount * (rafterLen * 0.72) + hipExtraLen + (lengthM + widthM) * 2;
  const canalBars6m = Math.max(4, Math.ceil((totalCanalM * 1.08) / 6));

  const rengLinesPerSide = Math.max(4, Math.ceil(rafterLen / rengMeta.spacingM));
  const totalRengM = rengLinesPerSide * 2 * lengthM * (isHip ? 1.04 : 1.0);
  const rengBars6m = Math.max(4, Math.ceil((totalRengM * 1.08) / 6));

  const screws = Math.round(canalBars6m * 16 + rengBars6m * 12);
  const dynabolts = Math.max(8, Math.ceil(((lengthM + widthM) * 2) / 0.9));
  const brackets = Math.max(8, mainTrussCount * 2 + jackCount);
  const laborRatePerM2 = 45000;

  const items = [
    {
      code: 'XIII.1',
      name: `${canalMeta.label} batang 6 m (kuda-kuda + jurai)`,
      qty: canalBars6m,
      unit: 'btg',
      unitPrice: canalMeta.pricePerBar6m,
      total: canalBars6m * canalMeta.pricePerBar6m,
    },
    {
      code: 'XIII.2',
      name: `${rengMeta.label} batang 6 m (reng seluruh lereng)`,
      qty: rengBars6m,
      unit: 'btg',
      unitPrice: rengMeta.pricePerBar6m,
      total: rengBars6m * rengMeta.pricePerBar6m,
    },
    {
      code: 'XIII.3',
      name: 'Sekrup baja ringan (roofing screw)',
      qty: screws,
      unit: 'bh',
      unitPrice: 250,
      total: screws * 250,
    },
    {
      code: 'XIII.4',
      name: 'Dynabolt angkur top plate ke ring balok',
      qty: dynabolts,
      unit: 'bh',
      unitPrice: 5000,
      total: dynabolts * 5000,
    },
    {
      code: 'XIII.5',
      name: 'Bracket / L-plate tumpuan kuda-kuda',
      qty: brackets,
      unit: 'bh',
      unitPrice: 4000,
      total: brackets * 4000,
    },
    {
      code: 'XIII.6',
      name: 'Upah pasang rangka atap baja ringan',
      qty: slopedAreaM2,
      unit: 'm²',
      unitPrice: laborRatePerM2,
      total: Math.round(slopedAreaM2 * laborRatePerM2),
    },
  ];

  const totalIdr = items.reduce((s, it) => s + it.total, 0);
  return {
    applicable: true,
    canalProfile: canalMeta.id,
    rengProfile: rengMeta.id,
    trussSpacingCm: Math.round(spacingM * 100),
    trussCount,
    slopedAreaM2,
    canalBars6m,
    rengBars6m,
    screws,
    dynabolts,
    brackets,
    items,
    totalIdr,
  };
}

export function computeFinalRabWithMarkup({
  subtotalIdr = 0,
  overheadPct = 10,
  ppnEnabled = true,
  ppnPct = 11,
} = {}) {
  const base = Math.max(0, Number(subtotalIdr) || 0);
  const ohRate = Math.max(0, Math.min(50, Number(overheadPct) || 0)) / 100;
  const overheadIdr = Math.round(base * ohRate);
  const beforeTax = base + overheadIdr;
  const ppnIdr = ppnEnabled ? Math.round(beforeTax * (Math.max(0, Number(ppnPct) || 0) / 100)) : 0;
  return {
    subtotalIdr: base,
    overheadPct: Math.round(ohRate * 100),
    overheadIdr,
    beforeTaxIdr: beforeTax,
    ppnEnabled: Boolean(ppnEnabled),
    ppnPct: ppnEnabled ? Number(ppnPct) : 0,
    ppnIdr,
    grandTotalIdr: beforeTax + ppnIdr,
  };
}
