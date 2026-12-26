import { generateRABSummary } from './rabCalculator';

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtRp(n) {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
}

/**
 * Menghitung daftar belanja material riil (Semen, Bata, Besi, Keramik, Cat, Profil Aluminium)
 */
export function computeMaterialShoppingList(elements = []) {
  let concreteM3 = 0;
  let wallM2 = 0;
  let floorM2 = 0;
  let alumMeters = 0;

  for (const el of elements) {
    const [w, h, d] = el.dimensions || [1, 1, 1];
    if (['foundation', 'column', 'beam', 'stair'].includes(el.type)) {
      concreteM3 += w * h * d;
    } else if (el.type === 'floor') {
      concreteM3 += w * h * d;
      floorM2 += w * d;
    } else if (el.type === 'wall') {
      if (el.wallStyle === 'curtain_glass' || el.wallStyle === 'window_wall') {
        alumMeters += (w + h) * 2 + Math.ceil(w / 1.2) * h;
      } else {
        wallM2 += w * h;
      }
    } else if (el.type === 'window' || el.type === 'door') {
      alumMeters += (w + h) * 2;
    }
  }

  return [
    { name: 'Semen Portland 50 kg (SNI)', qty: Math.max(1, Math.ceil(concreteM3 * 7.2 + wallM2 * 0.28)), unit: 'sak', note: 'Cor struktur, plester & aci' },
    { name: 'Bata Ringan / Bata Merah', qty: Math.max(1, Math.ceil(wallM2 * 8.5)), unit: 'buah', note: 'Cadangan potong +3%' },
    { name: 'Besi Beton Ulir & Polos (12m)', qty: Math.max(1, Math.ceil(concreteM3 * 11.5)), unit: 'batang', note: 'D13 / D10 / Ø8 BJTS-420B' },
    { name: 'Keramik / Granit Lantai 60x60', qty: Math.max(1, Math.ceil((floorM2 * 1.08) / 1.44)), unit: 'dus', note: '1 dus = 1.44 m2 (+8% waste)' },
    { name: 'Cat Tembok Interior & Eksterior', qty: Math.max(1, Math.ceil((wallM2 * 2) / 95)), unit: 'pail (20kg)', note: '2 lapis aplikasi standar' },
    { name: 'Profil Aluminium Kusen/Curtain (6m)', qty: Math.max(1, Math.ceil(alumMeters / 6)), unit: 'batang', note: 'Profil 4 inch + sealant kaca' },
  ];
}

/**
 * Generator Laporan RAB & Daftar Belanja Material Siap Cetak PDF (@media print bersih)
 * Dilengkapi Kop Perusahaan pemegang lisensi & kolom tanda tangan resmi.
 */
export function openPdfRabReport({
  elements = [],
  levels = [],
  materials = {},
  families = [],
  budgetConfig = {},
  companyName = '3D-PR4Y Commercial BIM Studio',
  contractorMarginPct = 10,
  ppnPct = 11,
}) {
  const { rows, grandTotal } = generateRABSummary(elements, levels, materials, families);
  const projectName = budgetConfig?.projectName || 'Proyek Bangunan 3D-PR4Y';
  const todayStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const shopping = computeMaterialShoppingList(elements);

  const marginVal = Math.round(grandTotal * (contractorMarginPct / 100));
  const ppnVal = Math.round((grandTotal + marginVal) * (ppnPct / 100));
  const finalTotal = grandTotal + marginVal + ppnVal;

  const grouped = {};
  for (const r of rows) {
    if (!grouped[r.type]) grouped[r.type] = { type: r.type, count: 0, cost: 0 };
    grouped[r.type].count += 1;
    grouped[r.type].cost += Math.round(Number(r.totalCost) || 0);
  }

  const rabRowsHtml = Object.values(grouped)
    .map(
      (g, i) =>
        '<tr><td>' + (i + 1) + '</td><td><strong>' + escHtml(g.type.toUpperCase()) + '</strong></td><td class="num">' + g.count + ' item</td><td class="num">' + fmtRp(g.cost) + '</td></tr>'
    )
    .join('');

  const shopRowsHtml = shopping
    .map(
      (s, i) =>
        '<tr><td>' + (i + 1) + '</td><td><strong>' + escHtml(s.name) + '</strong></td><td class="num"><strong>' + s.qty + ' ' + escHtml(s.unit) + '</strong></td><td>' + escHtml(s.note) + '</td></tr>'
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan RAB &amp; Belanja Material — ${escHtml(projectName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; background: #f1f5f9; }
    .sheet { max-width: 210mm; margin: 0 auto; background: #ffffff; padding: 24px 28px; border-radius: 10px; box-shadow: 0 10px 30px rgba(15,23,42,0.12); }
    .letterhead { border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .company { font-size: 18px; font-weight: 900; letter-spacing: 0.4px; color: #0f172a; }
    .sub { font-size: 11px; color: #475569; margin-top: 2px; }
    .meta { text-align: right; font-size: 11px; color: #334155; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; margin: 18px 0 8px; border-left: 4px solid #0284c7; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #0f172a; color: #ffffff; font-size: 10.5px; text-transform: uppercase; }
    td.num, th.num { text-align: right; font-family: Consolas, monospace; }
    .totals-box { width: 62%; margin-left: auto; margin-top: 8px; }
    .totals-box tr.grand td { background: #ecfdf5; font-weight: 900; font-size: 13px; color: #065f46; }
    .sign-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 34px; text-align: center; font-size: 11px; }
    .sign-space { height: 58px; border-bottom: 1px solid #334155; margin: 8px 14px 6px; }
    .toolbar { max-width: 210mm; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 8px; }
    .toolbar button { background: #0284c7; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 12px; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  </div>
  <div class="sheet">
    <div class="letterhead">
      <div>
        <div class="company">${escHtml(companyName)}</div>
        <div class="sub">Laporan Rencana Anggaran Biaya (RAB) &amp; Daftar Belanja Material — 3D-PR4Y BIM</div>
      </div>
      <div class="meta">
        <div><strong>Proyek:</strong> ${escHtml(projectName)}</div>
        <div><strong>Tanggal:</strong> ${escHtml(todayStr)}</div>
        <div><strong>Total Elemen:</strong> ${elements.length} Objek 3D</div>
      </div>
    </div>

    <h2>1. Rekapitulasi Rencana Anggaran Biaya (RAB)</h2>
    <table>
      <thead>
        <tr><th style="width:36px">No</th><th>Kategori Pekerjaan</th><th class="num">Jumlah</th><th class="num">Subtotal (IDR)</th></tr>
      </thead>
      <tbody>${rabRowsHtml}</tbody>
    </table>

    <table class="totals-box">
      <tbody>
        <tr><td>Subtotal Pekerjaan Langsung</td><td class="num">${fmtRp(grandTotal)}</td></tr>
        <tr><td>Jasa Kontraktor &amp; Overhead (${contractorMarginPct}%)</td><td class="num">${fmtRp(marginVal)}</td></tr>
        <tr><td>PPN (${ppnPct}%)</td><td class="num">${fmtRp(ppnVal)}</td></tr>
        <tr class="grand"><td>GRAND TOTAL NILAI KONTRAK</td><td class="num">${fmtRp(finalTotal)}</td></tr>
      </tbody>
    </table>

    <h2>2. Rekap Daftar Belanja Material Toko Bangunan</h2>
    <table>
      <thead>
        <tr><th style="width:36px">No</th><th>Nama Material</th><th class="num">Estimasi Kebutuhan</th><th>Spesifikasi / Catatan</th></tr>
      </thead>
      <tbody>${shopRowsHtml}</tbody>
    </table>

    <div class="sign-grid">
      <div>
        <div>Disiapkan Oleh,</div>
        <div class="sign-space"></div>
        <strong>BIM Engineer / Estimator</strong>
      </div>
      <div>
        <div>Diperiksa Oleh,</div>
        <div class="sign-space"></div>
        <strong>${escHtml(companyName)}</strong>
      </div>
      <div>
        <div>Disetujui Oleh,</div>
        <div class="sign-space"></div>
        <strong>Pemilik Proyek / Klien</strong>
      </div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Laporan-RAB-PDF.html';
    a.click();
    URL.revokeObjectURL(url);
  }
}
