/**
 * 3D-PR4Y Core v38.0.0 — Tahap 8: Ekspor Laporan Audit PDF White-Label (Enterprise & Pro)
 * Mendukung cetak laporan Revision Diff / Addendum, Audit Renovasi & Ergonomi, dan Comfort Score 0-100
 * dengan kop, logo, kontak, dan pesan sambutan otomatis dari lisensi Enterprise aktif.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildWhiteLabelAuditHtml({
  title = 'Laporan Audit Teknis 3D-PR4Y',
  subtitle = '',
  projectName = 'Proyek 3D-PR4Y',
  licenseInfo = null,
  metrics = [],
  sections = [],
  footerNote = '',
} = {}) {
  const isEnterpriseBrand = Boolean(licenseInfo?.companyName);
  const brandName = licenseInfo?.companyName || '3D-PR4Y Studio v38.0.0';
  const brandEdition = licenseInfo?.edition || 'Standar / Uji Prosedur';
  const brandContact = licenseInfo?.contactInfo || '';
  const brandWelcome = licenseInfo?.welcomeMessage || '';
  const brandLogo = licenseInfo?.logoDataUrl || '';
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const metricCards = (Array.isArray(metrics) ? metrics : [])
    .map(
      (m) => `
      <div class="metric">
        <div class="metric-label">${escapeHtml(m.label)}</div>
        <div class="metric-value">${escapeHtml(m.value)}</div>
        ${m.note ? `<div class="metric-note">${escapeHtml(m.note)}</div>` : ''}
      </div>`
    )
    .join('');

  const sectionBlocks = (Array.isArray(sections) ? sections : [])
    .map((sec) => {
      const itemsHtml = (Array.isArray(sec.items) ? sec.items : [])
        .map((it) => `<li>${escapeHtml(it)}</li>`)
        .join('');
      return `
        <section class="card">
          <h2>${escapeHtml(sec.heading)}</h2>
          ${sec.summary ? `<p class="sec-summary">${escapeHtml(sec.summary)}</p>` : ''}
          ${itemsHtml ? `<ul>${itemsHtml}</ul>` : '<p class="empty">Tidak ada catatan tambahan.</p>'}
        </section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)} — ${escapeHtml(projectName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #ffffff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0ea5e9; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 44px; height: 44px; object-fit: contain; border-radius: 8px; border: 1px solid #cbd5e1; padding: 4px; }
    .brand-name { font-size: 16px; font-weight: 800; color: #0f172a; }
    .brand-meta { font-size: 11px; color: #475569; margin-top: 2px; }
    .doc-meta { text-align: right; font-size: 11px; color: #334155; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; background: ${isEnterpriseBrand ? '#ede9fe' : '#e0f2fe'}; color: ${isEnterpriseBrand ? '#5b21b6' : '#0369a1'}; }
    h1 { font-size: 20px; margin: 0 0 4px 0; color: #0f172a; }
    .subtitle { font-size: 12px; color: #475569; margin: 0 0 18px 0; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
    .metric { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; background: #f8fafc; }
    .metric-label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #475569; }
    .metric-value { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .metric-note { font-size: 10px; color: #64748b; margin-top: 2px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 14px; page-break-inside: avoid; }
    .card h2 { font-size: 13px; margin: 0 0 8px 0; color: #0369a1; text-transform: uppercase; letter-spacing: 0.03em; }
    .sec-summary { font-size: 12px; color: #334155; margin: 0 0 8px 0; }
    ul { margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.55; color: #1e293b; }
    .empty { font-size: 12px; color: #64748b; font-style: italic; margin: 0; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    @media print { body { padding: 14px; } }
  </style>
</head>
<body>
  <header class="header">
    <div class="brand">
      ${brandLogo ? `<img src="${escapeHtml(brandLogo)}" alt="Logo" />` : ''}
      <div>
        <div class="brand-name">${escapeHtml(brandName)}</div>
        <div class="brand-meta">${escapeHtml(brandEdition)}${brandContact ? ` · ${escapeHtml(brandContact)}` : ''}</div>
        ${brandWelcome ? `<div class="brand-meta">${escapeHtml(brandWelcome)}</div>` : ''}
      </div>
    </div>
    <div class="doc-meta">
      <div class="badge">${isEnterpriseBrand ? 'ENTERPRISE WHITE-LABEL' : '3D-PR4Y AUDIT REPORT'}</div>
      <div style="margin-top:6px;"><strong>Proyek:</strong> ${escapeHtml(projectName)}</div>
      <div><strong>Tanggal:</strong> ${escapeHtml(dateStr)}</div>
    </div>
  </header>

  <h1>${escapeHtml(title)}</h1>
  ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ''}

  <div class="metrics">${metricCards}</div>
  ${sectionBlocks}

  <footer class="footer">
    <span>${escapeHtml(footerNote || 'Dihasilkan otomatis oleh 3D-PR4Y Core v38.0.0')}</span>
    <span>${escapeHtml(brandName)}</span>
  </footer>
</body>
</html>`;
}

export function openWhiteLabelAuditPrint(params) {
  if (typeof window === 'undefined') return false;
  const html = buildWhiteLabelAuditHtml(params);
  const popup = window.open('', '_blank', 'width=960,height=720');
  if (!popup) return false;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  setTimeout(() => {
    try {
      popup.print();
    } catch {
      // ignore print dialog cancel
    }
  }, 250);
  return true;
}
