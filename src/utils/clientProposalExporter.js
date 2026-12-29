/**
 * 1-Click Client Proposal HTML/PDF Exporter for 3D-PR4Y
 * Generates a clean print-ready presentation sheet combining:
 * - Company/studio branding & optional logo (from licenseInfo)
 * - 3D Shot & 2D Floor Plan previews
 * - Element counts & estimated RAB summary
 * - Print / Save as PDF directly via browser print dialog (no server needed!)
 */
import { calculateElementQuantity } from './rabCalculator.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRupiah(n) {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
}

export function exportClientProposalPrint({
  projectName = '3D-PR4Y Project',
  elements = [],
  levels = [],
  budgetConfig = null,
  licenseInfo = null,
  thumb3d = '',
  thumb2d = '',
  notes = [],
} = {}) {
  const companyName = licenseInfo?.companyName || '3D-PR4Y Architecture Studio';
  const logoHtml = licenseInfo?.logoDataUrl
    ? `<img src="${escapeHtml(licenseInfo.logoDataUrl)}" alt="Logo" style="height:44px;max-width:140px;object-fit:contain;" />`
    : `<div style="font-weight:900;font-size:18px;letter-spacing:0.08em;color:#0f172a;">3D-PR4Y</div>`;

  const counts = {};
  let totalCost = 0;
  const rows = [];

  for (const el of elements) {
    counts[el.type] = (counts[el.type] || 0) + 1;
    try {
      const q = calculateElementQuantity(el, budgetConfig);
      if (q && q.totalCost > 0) {
        totalCost += q.totalCost;
        rows.push({
          name: el.name || el.type,
          type: el.type,
          qty: `${Number(q.quantity || 0).toFixed(2)} ${q.unit || ''}`,
          cost: formatRupiah(q.totalCost),
        });
      }
    } catch {
      // skip non-costed items safely
    }
  }

  const today = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Proposal Klien — ${escapeHtml(projectName)}</title>
  <style>
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #fff; }
    .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0ea5e9; padding-bottom: 14px; margin-bottom: 20px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi div { background: #f1f5f9; border-radius: 8px; padding: 10px; }
    .kpi small { color: #64748b; display: block; font-size: 11px; }
    .kpi strong { font-size: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 7px 6px; text-align: left; }
    th { background: #0f172a; color: #fff; }
    .total { font-size: 16px; font-weight: 800; color: #0284c7; text-align: right; margin-top: 12px; }
    @media print { body { padding: 12px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px;text-align:right;">
    <button onclick="window.print()" style="padding:8px 16px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">Cetak / Simpan sebagai PDF</button>
  </div>
  <div class="hdr">
    <div>
      ${logoHtml}
      <div style="font-size:12px;color:#475569;margin-top:4px;">${escapeHtml(companyName)}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:20px;font-weight:800;">${escapeHtml(projectName)}</div>
      <div style="font-size:12px;color:#64748b;">Proposal Desain &amp; Estimasi RAB • ${escapeHtml(today)}</div>
    </div>
  </div>

  <div class="kpi">
    <div><small>Jumlah Lantai</small><strong>${levels.length} Level</strong></div>
    <div><small>Total Elemen BIM</small><strong>${elements.length}</strong></div>
    <div><small>Dinding / Pintu / Jendela</small><strong>${counts.wall || 0} / ${counts.door || 0} / ${counts.window || 0}</strong></div>
    <div><small>Estimasi RAB</small><strong style="color:#0284c7;">${formatRupiah(totalCost)}</strong></div>
  </div>

  ${thumb3d || thumb2d ? `<div class="grid2">
    <div class="card">
      <div style="font-size:11px;font-weight:700;margin-bottom:6px;">Visualisasi 3D</div>
      ${thumb3d ? `<img src="${thumb3d}" style="width:100%;max-height:260px;object-fit:contain;border-radius:6px;background:#0f172a;" />` : '<div style="color:#94a3b8;font-size:12px;">Belum ada tangkapan 3D</div>'}
    </div>
    <div class="card">
      <div style="font-size:11px;font-weight:700;margin-bottom:6px;">Denah 2D</div>
      ${thumb2d ? `<img src="${thumb2d}" style="width:100%;max-height:260px;object-fit:contain;border-radius:6px;background:#0f172a;" />` : '<div style="color:#94a3b8;font-size:12px;">Belum ada tangkapan 2D</div>'}
    </div>
  </div>` : ''}

  ${notes.length > 0 ? `<div class="card" style="margin-bottom:16px;">
    <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Catatan Teknis Arsitek</div>
    <ul style="margin:0;padding-left:18px;font-size:12px;color:#334155;">
      ${notes.slice(0, 8).map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
    </ul>
  </div>` : ''}

  <h3 style="font-size:14px;margin:14px 0 6px;">Ringkasan Item Pekerjaan &amp; Estimasi Biaya</h3>
  <table>
    <thead><tr><th>Elemen</th><th>Kategori</th><th>Volume</th><th style="text-align:right;">Estimasi Biaya</th></tr></thead>
    <tbody>
      ${rows.slice(0, 45).map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.type)}</td><td>${escapeHtml(r.qty)}</td><td style="text-align:right;">${escapeHtml(r.cost)}</td></tr>`).join('')}
    </tbody>
  </table>
  <div class="total">Total Estimasi RAB: ${formatRupiah(totalCost)}</div>
</body>
</html>`;

  const w = window.open('', '_blank');
  if (!w) {
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proposal-${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    return { ok: true, mode: 'download' };
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  return { ok: true, mode: 'window' };
}
