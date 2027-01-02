/**
 * Asisten Validasi Desain Arsitektur, SNI / Multi-Country Code & PBG Otomatis (3D-PR4Y v38.0)
 */
import { getBuildingCodeProfile } from './buildingCodeProfiles.js';
import { runContractorSafetyAudit } from './contractorSafetyAudit.js';

export function runSniDesignAudit(elements = [], levels = [], clashes = [], options = {}) {
  const codeId = options?.codeId || 'ID_SNI';
  const siteConfig = options?.siteConfig || null;
  const profile = getBuildingCodeProfile(codeId);

  const items = [];
  const walls = elements.filter((e) => e.type === 'wall');
  const doors = elements.filter((e) => e.type === 'door');
  const windows = elements.filter((e) => e.type === 'window');
  const floors = elements.filter((e) => e.type === 'floor');
  const stairs = elements.filter((e) => e.type === 'stair');
  const roofs = elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof');
  const elecs = elements.filter((e) => e.type === 'electricity');
  const families = elements.filter((e) => e.type === 'family');

  const totalFloorArea = floors.reduce((s, f) => s + (f.dimensions?.[0] || 0) * (f.dimensions?.[2] || 0), 0);
  const totalWindowArea = windows.reduce((s, w) => s + (w.dimensions?.[0] || 0) * (w.dimensions?.[1] || 0), 0);
  const glassWallArea = walls
    .filter((w) => w.wallStyle === 'curtain_glass' || w.wallStyle === 'window_wall')
    .reduce((s, w) => s + (w.dimensions?.[0] || 0) * (w.dimensions?.[1] || 0) * 0.7, 0);
  const ventRatioPct = totalFloorArea > 0 ? ((totalWindowArea + glassWallArea) / totalFloorArea) * 100 : 0;
  const minVent = profile.minVentilationRatioPct;

  // 1. Cek Ventilasi & Pencahayaan Alami
  items.push({
    id: 'sni-vent',
    category: `Kenyamanan & ${profile.shortLabel}`,
    status: ventRatioPct >= minVent ? 'pass' : ventRatioPct >= minVent * 0.5 ? 'warn' : 'fail',
    title: 'Rasio Bukaan Cahaya & Ventilasi (' + ventRatioPct.toFixed(1) + '%)',
    detail: 'Luas bukaan jendela/kaca ' + (totalWindowArea + glassWallArea).toFixed(1) + ' m2 terhadap total luas lantai ' + totalFloorArea.toFixed(1) + ' m2.',
    recommendation:
      ventRatioPct >= minVent
        ? `Memenuhi standar pencahayaan alami & sirkulasi udara ${profile.shortLabel} (>= ${minVent}%).`
        : `Tambahkan jendela atau bovenlight agar rasio bukaan minimal ${minVent}% dari luas lantai.`,
    targetId: windows[0]?.id || walls[0]?.id || null,
  });

  // 2. Cek Akses Pintu Masuk
  items.push({
    id: 'sni-door',
    category: 'Sirkulasi & Akses',
    status: doors.length > 0 ? 'pass' : 'fail',
    title: 'Akses Pintu Bangunan (' + doors.length + ' unit)',
    detail: doors.length > 0 ? 'Tersedia ' + doors.length + ' pintu akses pada dinding.' : 'Belum ditemukan pintu akses masuk pada bangunan.',
    recommendation:
      doors.length > 0
        ? `Pastikan lebar pintu utama minimal ${Math.round(profile.minMainDoorWidthM * 100)} cm sesuai ${profile.shortLabel}.`
        : 'Pasang minimal 1 Pintu Utama pada dinding fasad.',
    targetId: doors[0]?.id || walls[0]?.id || null,
  });

  // 3. Cek Sirkulasi Vertikal Multi-Lantai
  const occupiedLevels = new Set(walls.map((w) => w.levelId));
  const needsStair = occupiedLevels.size > 1;
  items.push({
    id: 'sni-stair',
    category: 'Sirkulasi Vertikal',
    status: !needsStair || stairs.length > 0 ? 'pass' : 'fail',
    title: needsStair ? 'Tangga Multi-Lantai (' + stairs.length + ' unit)' : 'Bangunan 1 Lantai (Bebas Tangga)',
    detail: needsStair ? 'Terdeteksi dinding pada ' + occupiedLevels.size + ' level lantai.' : 'Semua ruang berada di lantai dasar.',
    recommendation:
      !needsStair || stairs.length > 0
        ? `Sirkulasi vertikal terhubung (rumus ${profile.shortLabel}: 2O+A = ${profile.stair2OPlusAMinCm}-${profile.stair2OPlusAMaxCm} cm).`
        : 'Tambahkan Tangga Multi-Lantai untuk menghubungkan L1 ke L2.',
    targetId: stairs[0]?.id || null,
  });

  // 4. Cek Penutup Atap
  items.push({
    id: 'sni-roof',
    category: 'Pelindung Cuaca',
    status: roofs.length > 0 ? 'pass' : 'warn',
    title: 'Penutup Atap Bangunan (' + roofs.length + ' unit)',
    detail: roofs.length > 0 ? 'Atap pelindung cuaca sudah terpasang.' : 'Model belum memiliki penutup atap.',
    recommendation: roofs.length > 0 ? 'Pastikan kemiringan genteng >= 25 deg atau seng/spandek >= 10 deg.' : 'Pasang Atap (Genteng Susun 3D atau Seng Kaku) di atas ring balok.',
    targetId: roofs[0]?.id || null,
  });

  // 5. Cek Kelistrikan
  const totalWatts = elecs.reduce((s, e) => s + (Number(e.watts) || 18), 0);
  const hasMcb = elecs.some((e) => e.mepItemId === 'elec_mcb_box');
  items.push({
    id: 'sni-elec',
    category: `MEP Listrik (${profile.shortLabel})`,
    status: elecs.length === 0 ? 'warn' : hasMcb ? 'pass' : 'warn',
    title: 'Instalasi Listrik (' + elecs.length + ' titik • ' + totalWatts + ' W)',
    detail: hasMcb ? 'Panel Box MCB utama terpasang & terhubung kabel otomatis.' : 'Belum ada Box Panel MCB atau titik lampu listrik.',
    recommendation: `Pisahkan minimal 2 grup MCB & jaga jarak aman zona basah >= ${profile.minWetElectricalClearanceM} m.`,
    targetId: elecs[0]?.id || null,
  });

  // 6. Cek Sanitasi & Utilitas PBG (khusus kode yang mewajibkan Septic + Toren)
  if (profile.requiresSepticAndToren) {
    const hasSeptic = families.some((f) => f.familyId === 'fam-util-septictank');
    const hasToren = families.some((f) => f.familyId === 'fam-util-toren');
    items.push({
      id: 'sni-pbg',
      category: 'Utilitas & PBG',
      status: hasSeptic && hasToren ? 'pass' : hasSeptic || hasToren ? 'warn' : 'warn',
      title: 'Utilitas Sanitasi PBG (Septic: ' + (hasSeptic ? 'ADA' : 'BELUM') + ' | Toren: ' + (hasToren ? 'ADA' : 'BELUM') + ')',
      detail: 'Standar PBG/IMB mewajibkan pengolahan limbah (Septic Tank Biofilter) & cadangan air bersih (min. 1000L).',
      recommendation: hasSeptic && hasToren ? 'Kelengkapan utilitas sanitasi PBG sudah terpenuhi.' : 'Tambahkan Septic Tank Biofilter & Menara Toren Air dari tab Property -> Exterior.',
      targetId: families.find((f) => f.familyId === 'fam-util-septictank' || f.familyId === 'fam-util-toren')?.id || null,
    });
  }

  // 7. Integrasi Contractor Safety Gate (Load Path, Pondasi, Bentang, GSB)
  const safety = runContractorSafetyAudit(elements, levels, { siteConfig, codeId, clashes });
  for (const card of safety.cards) {
    if (card.id === 'safety-mep-clash') continue; // covered below
    items.push({
      id: card.id,
      category: card.category,
      status: card.severity,
      title: card.title,
      detail: card.detail,
      recommendation: card.recommendation,
      targetId: card.targetId,
      recommendedOverlay: card.recommendedOverlay,
      autoFixable: card.autoFixable,
    });
  }

  // 8. Clash Detection 3D
  items.push({
    id: 'sni-clash',
    category: 'Koordinasi BIM',
    status: clashes.length === 0 ? 'pass' : 'fail',
    title: 'Tabrakan Geometri / Clash (' + clashes.length + ' titik)',
    detail: clashes.length === 0 ? '0 Clash terdeteksi — model bersih siap konstruksi.' : 'Masih terdapat ' + clashes.length + ' titik tabrakan antar elemen.',
    recommendation: clashes.length === 0 ? 'Siap ekspor ke DED A3, IFC4, atau RAB Kontrak.' : 'Buka panel Clash di kanan lalu klik Auto-Fix Semua Clash.',
    targetId: clashes[0]?.elementAId || null,
  });

  const pts = items.reduce((s, it) => s + (it.status === 'pass' ? 100 : it.status === 'warn' ? 65 : 20), 0);
  const score = Math.round(pts / Math.max(1, items.length));
  const grade =
    score >= 90
      ? `A (Siap Konstruksi • ${profile.shortLabel})`
      : score >= 75
      ? `B (Layak, Perlu Penyempurnaan • ${profile.shortLabel})`
      : `C (Perlu Perbaikan Teknis • ${profile.shortLabel})`;

  return { score, grade, codeId: profile.id, codeLabel: profile.label, items, safety };
}
