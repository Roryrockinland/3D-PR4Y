import { generateRABSummary } from '../utils/rabCalculator';

/**
 * Mesin RAB AHSP Kontraktor Indonesia + Konversi Daftar Belanja Toko Bangunan + Kurva-S (v36.0)
 */
export function buildAhspProcurementReport(elements = [], levels = [], materials = {}, families = [], config = {}) {
  const overheadPct = Number(config.overheadPct ?? 10);
  const ppnPct = Number(config.ppnPct ?? 11);
  const laborRatioPct = Number(config.laborRatioPct ?? 32);
  const toolRatioPct = Number(config.toolRatioPct ?? 6);
  const durationWeeks = Math.max(4, Math.min(52, Number(config.durationWeeks ?? 16)));

  const summary = generateRABSummary(elements, levels, materials, families);
  const rows = summary.rows || [];

  const phaseDefs = [
    { id: 'prep', name: '1. Persiapan & Bowplank', types: [], startFrac: 0.0, endFrac: 0.12, baseFix: 3500000 },
    { id: 'found', name: '2. Pekerjaan Pondasi & Tanah', types: ['foundation', 'pool'], startFrac: 0.08, endFrac: 0.28 },
    { id: 'struct', name: '3. Struktur Beton (Kolom, Balok, Tangga)', types: ['column', 'beam', 'stair'], startFrac: 0.22, endFrac: 0.52 },
    { id: 'wall', name: '4. Pasangan Dinding & Bukaan', types: ['wall', 'door', 'window'], startFrac: 0.36, endFrac: 0.68 },
    { id: 'roof', name: '5. Rangka & Penutup Atap (Seng/Genteng)', types: ['roof', 'sengRoof'], startFrac: 0.52, endFrac: 0.76 },
    { id: 'floorceil', name: '6. Lantai Keramik, Plafon & Lis', types: ['floor', 'ceiling', 'moulding', 'room'], startFrac: 0.64, endFrac: 0.88 },
    { id: 'mep', name: '7. Instalasi Listrik & Pipa Plumbing', types: ['electricity', 'pvcPipe', 'pipe', 'duct'], startFrac: 0.70, endFrac: 0.94 },
    { id: 'intext', name: '8. Interior, Sanitair, Pagar & Utilitas', types: ['family', 'glbmodel'], startFrac: 0.80, endFrac: 1.0 },
  ];

  let rawMaterialTotal = 0;
  let rawLaborTotal = 0;
  let rawToolTotal = 0;

  const phases = phaseDefs.map((pd) => {
    const matched = rows.filter((r) => pd.types.includes(r.type));
    const directCost = (pd.baseFix || 0) + matched.reduce((s, r) => s + (Number(r.totalCost) || 0), 0);
    const matFrac = Math.max(0.4, 1 - (laborRatioPct + toolRatioPct) / 100);
    const matCost = Math.round(directCost * matFrac);
    const laborCost = Math.round(directCost * (laborRatioPct / 100));
    const toolCost = Math.max(0, directCost - matCost - laborCost);
    rawMaterialTotal += matCost;
    rawLaborTotal += laborCost;
    rawToolTotal += toolCost;
    const startW = Math.max(1, Math.floor(pd.startFrac * durationWeeks) + 1);
    const endW = Math.max(startW, Math.min(durationWeeks, Math.ceil(pd.endFrac * durationWeeks)));
    return {
      id: pd.id,
      name: pd.name,
      itemCount: matched.length,
      matCost,
      laborCost,
      toolCost,
      subtotal: directCost,
      startWeek: startW,
      endWeek: endW,
    };
  });

  const directGrand = Math.max(1, phases.reduce((s, ph) => s + ph.subtotal, 0));
  phases.forEach((ph) => {
    ph.weightPct = Number(((ph.subtotal / directGrand) * 100).toFixed(2));
  });

  const overheadCost = Math.round(directGrand * (overheadPct / 100));
  const beforeTax = directGrand + overheadCost;
  const ppnCost = Math.round(beforeTax * (ppnPct / 100));
  const contractTotal = beforeTax + ppnCost;

  // --- DAFTAR BELANJA TOKO BANGUNAN (CONVERSION VOLUME -> SATUAN PASAR RIIL) ---
  let concreteM3 = 0;
  let wallM2 = 0;
  let floorM2 = 0;
  let roofTileM2 = 0;
  let roofSengM2 = 0;
  let pipeM = 0;
  let elecCount = 0;

  for (const el of elements) {
    if (el.hostId) continue;
    const [w, h, d] = el.dimensions || [1, 1, 1];
    if (['foundation', 'column', 'beam', 'stair'].includes(el.type)) concreteM3 += w * h * d;
    if (el.type === 'floor') { concreteM3 += w * h * d; floorM2 += w * d; }
    if (el.type === 'wall') wallM2 += w * h;
    if (el.type === 'roof' || el.type === 'sengRoof') {
      const area = (w * d) / Math.max(0.55, Math.cos(((el.pitchDeg || 25) * Math.PI) / 180));
      if (el.type === 'sengRoof' || el.roofCoveringType === 'seng') roofSengM2 += area;
      else roofTileM2 += area;
    }
    if (el.type === 'pvcPipe' || el.type === 'pipe') pipeM += Math.max(w, h);
    if (el.type === 'electricity') elecCount += 1;
  }

  const procurement = [
    { item: 'Semen Portland 50 kg (Struktur + Plester)', qty: Math.ceil(concreteM3 * 7.2 + wallM2 * 0.28), unit: 'sak', spec: 'SNI 2049 (Tiga Roda / Gresik)' },
    { item: 'Pasir Beton & Pasang', qty: Number((concreteM3 * 0.54 + wallM2 * 0.045).toFixed(1)), unit: 'm3', spec: 'Pasir Cor Lumajang / Muntilan' },
    { item: 'Batu Split Pecah 2/3', qty: Number((concreteM3 * 0.82).toFixed(1)), unit: 'm3', spec: 'Agregat Kasar Beton K-250' },
    { item: 'Bata Ringan Hebel (60x20x10cm)', qty: Math.ceil(wallM2 * 8.4), unit: 'buah', spec: '8.3 bh/m2 (+2% cadangan)' },
    { item: 'Besi Beton Ulir/Polos (Panjang 12m)', qty: Math.ceil(concreteM3 * 11.5), unit: 'batang', spec: 'D13/D10/O8 SNI BJTS-420B' },
    { item: 'Keramik / Granit Lantai 60x60cm', qty: Math.ceil((floorM2 * 1.08) / 1.44), unit: 'dus', spec: '1 dus = 1.44 m2 (+8% waste)' },
    { item: 'Genteng Susun (Plentong/Morando/Flat)', qty: Math.ceil(roofTileM2 * 18.5), unit: 'keping', spec: 'Rata-rata 18-25 pcs/m2' },
    { item: 'Atap Seng / Spandek 3m (Lebar Efektif 75cm)', qty: Math.ceil(roofSengM2 / 2.25), unit: 'lembar', spec: 'BMT 0.35mm SNI + Sekrup' },
    { item: 'Cat Tembok Interior & Eksterior (2 Lapis)', qty: Math.max(1, Math.ceil((wallM2 * 2) / 95)), unit: 'pail (20kg)', spec: 'Daya sebar ~95 m2/pail' },
    { item: 'Kabel Listrik NYM 3x1.5 / 2.5mm2', qty: Math.max(1, Math.ceil((elecCount * 6.5) / 50)), unit: 'roll (50m)', spec: 'SNI / LMK (PUIL 2011)' },
    { item: 'Pipa Peralon PVC AW (Panjang 4m)', qty: Math.max(1, Math.ceil((pipeM + 8) / 4)), unit: 'batang', spec: 'Kelas AW/D + Lem PVC' },
  ].filter((x) => x.qty > 0);

  // --- KURVA-S MINGGUAN (WEEK 1..N) ---
  const weeklyCurve = [];
  let cum = 0;
  for (let w = 1; w <= durationWeeks; w++) {
    let weekPct = 0;
    for (const ph of phases) {
      if (w >= ph.startWeek && w <= ph.endWeek) {
        const span = Math.max(1, ph.endWeek - ph.startWeek + 1);
        weekPct += ph.weightPct / span;
      }
    }
    cum = Math.min(100, cum + weekPct);
    weeklyCurve.push({ week: w, weeklyPct: Number(weekPct.toFixed(2)), cumPct: Number(cum.toFixed(2)) });
  }
  if (weeklyCurve.length > 0) weeklyCurve[weeklyCurve.length - 1].cumPct = 100;

  return {
    phases,
    procurement,
    weeklyCurve,
    durationWeeks,
    totals: {
      rawMaterialTotal,
      rawLaborTotal,
      rawToolTotal,
      directGrand,
      overheadPct,
      overheadCost,
      ppnPct,
      ppnCost,
      contractTotal,
    },
  };
}

export function downloadAhspCsv(report, projectName = '3D-PR4Y-Project') {
  const lines = [
    'REKAPITULASI RAB AHSP & DAFTAR BELANJA MATERIAL - ' + projectName,
    '',
    'TAHAP PEKERJAAN,ITEM,BAHAN (IDR),UPAH TUKANG (IDR),ALAT (IDR),SUBTOTAL (IDR),BOBOT (%)',
  ];
  for (const ph of report.phases) {
    lines.push('"' + ph.name + '",' + ph.itemCount + ',' + ph.matCost + ',' + ph.laborCost + ',' + ph.toolCost + ',' + ph.subtotal + ',' + ph.weightPct);
  }
  lines.push('');
  lines.push('SUBTOTAL LANGSUNG,,,,,' + report.totals.directGrand + ',100');
  lines.push('OVERHEAD & PROFIT (' + report.totals.overheadPct + '%),,,,,' + report.totals.overheadCost + ',');
  lines.push('PPN (' + report.totals.ppnPct + '%),,,,,' + report.totals.ppnCost + ',');
  lines.push('GRAND TOTAL KONTRAK,,,,,' + report.totals.contractTotal + ',');
  lines.push('');
  lines.push('DAFTAR BELANJA TOKO BANGUNAN,JUMLAH,SATUAN,SPESIFIKASI');
  for (const pr of report.procurement) {
    lines.push('"' + pr.item + '",' + pr.qty + ',' + pr.unit + ',"' + pr.spec + '"');
  }
  const csv = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = String(projectName || '3d-pr4y').toLowerCase().replace(/[^a-z0-9-_]+/g, '-') + '-RAB-AHSP.csv';
  a.click();
  URL.revokeObjectURL(url);
}
