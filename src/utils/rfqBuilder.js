/**
 * 3D-PR4Y Core v38.0.0 — Tahap 8: RFQ 1-Klik ke Industrial Contact / Supplier Lokal
 * Merangkum kebutuhan material proyek dari elemen 3D aktif dan menyusun pesan
 * permintaan penawaran (WhatsApp / Email / Salin Teks) secara otomatis.
 */

export function summarizeProjectMaterialNeeds(elements = [], levels = []) {
  const els = Array.isArray(elements) ? elements : [];
  let wallCount = 0;
  let wallAreaM2 = 0;
  let doorCount = 0;
  let windowCount = 0;
  let glassAreaM2 = 0;
  let columnCount = 0;
  let beamCount = 0;
  let floorAreaM2 = 0;
  let furnitureCount = 0;

  for (const el of els) {
    if (!el || el.hidden) continue;
    const w = Math.max(0, Number(el.dimensions?.[0] ?? el.width ?? 0));
    const h = Math.max(0, Number(el.dimensions?.[1] ?? el.height ?? 0));
    const d = Math.max(0, Number(el.dimensions?.[2] ?? el.depth ?? 0));

    switch (el.type) {
      case 'wall':
        wallCount += 1;
        wallAreaM2 += (w || 3) * (h || 3);
        break;
      case 'door':
        doorCount += 1;
        break;
      case 'window':
        windowCount += 1;
        glassAreaM2 += (w || 1.2) * (h || 1.2);
        break;
      case 'column':
        columnCount += 1;
        break;
      case 'beam':
        beamCount += 1;
        break;
      case 'floor':
        floorAreaM2 += (w || 4) * (d || 4);
        break;
      case 'furniture':
      case 'sanitair':
      case 'family':
        furnitureCount += 1;
        break;
      default:
        break;
    }
  }

  return {
    levelCount: Math.max(1, Array.isArray(levels) ? levels.length : 1),
    totalElements: els.filter((e) => e && !e.hidden).length,
    wallCount,
    wallAreaM2: Number(wallAreaM2.toFixed(1)),
    doorCount,
    windowCount,
    glassAreaM2: Number(glassAreaM2.toFixed(1)),
    columnCount,
    beamCount,
    floorAreaM2: Number(floorAreaM2.toFixed(1)),
    furnitureCount,
  };
}

function normalizePhoneForWhatsApp(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function buildSupplierRfqPayload({
  company = {},
  projectName = 'Proyek 3D-PR4Y',
  elements = [],
  levels = [],
  rabTotal = 0,
  companySender = '',
} = {}) {
  const summary = summarizeProjectMaterialNeeds(elements, levels);
  const targetName = company.companyName || 'Tim Supplier';
  const specialty = company.specialty || 'Material Bangunan';
  const senderLabel = companySender ? `dari ${companySender}` : 'melalui 3D-PR4Y Studio';

  const lines = [
    `Halo ${targetName},`,
    `Saya ${senderLabel} ingin meminta penawaran harga (RFQ) bidang *${specialty}* untuk proyek "${projectName}".`,
    '',
    'Ringkasan Kebutuhan Proyek (Hasil Hitung 3D-PR4Y v38):',
    `- Jumlah Lantai: ${summary.levelCount} lantai (${summary.totalElements} elemen 3D)`,
    `- Luas Lantai: ~${summary.floorAreaM2} m2 | Luas Dinding: ~${summary.wallAreaM2} m2`,
    `- Bukaan: ${summary.doorCount} Pintu, ${summary.windowCount} Jendela (~${summary.glassAreaM2} m2 kaca)`,
    `- Struktur Utama: ${summary.columnCount} Kolom, ${summary.beamCount} Balok`,
  ];

  if (summary.furnitureCount > 0) {
    lines.push(`- Interior & Sanitair: ${summary.furnitureCount} unit`);
  }
  if (Number(rabTotal) > 0) {
    lines.push(`- Estimasi Total RAB Proyek: Rp${Math.round(Number(rabTotal)).toLocaleString('id-ID')}`);
  }

  lines.push('', 'Mohon info katalog, estimasi harga satuan, dan lead time pengiriman ke lokasi proyek. Terima kasih.');

  const message = lines.join('\n');
  const subject = `Permintaan Penawaran (RFQ) ${specialty} — ${projectName}`;
  const waPhone = normalizePhoneForWhatsApp(company.phone);
  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  const mailtoUrl = company.email
    ? `mailto:${encodeURIComponent(company.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
    : '';

  return {
    subject,
    message,
    whatsappUrl,
    mailtoUrl,
    summary,
  };
}
