/**
 * Vision Pipeline — Skenario A (Photo-Only) & Skenario B (Dual-Authority Fusion)
 * ---------------------------------------------------------------------------
 * - Classifies uploaded images into Skenario A (building photo only) vs
 *   Skenario B (2D floorplan + building photo Dual-Authority Fusion).
 * - Provides local browser canvas image downscaling (max 1280px, JPEG 82%)
 *   to slash Vision API token cost.
 * - Maintains a session Vision Architectural DNA Cache so follow-up revisions
 *   do NOT re-upload heavy base64 images (> 80% token savings).
 */

const sessionVisionDnaCache = new Map();

export function classifyVisionScenario(images = []) {
  const list = Array.isArray(images) ? images : [];
  if (list.length === 0) {
    return { scenario: 'none', floorplans: [], photos: [], notes: [] };
  }

  const floorplans = [];
  const photos = [];
  const notes = [];

  for (const im of list) {
    const label = `${im?.tag || ''} ${im?.name || ''}`.toLowerCase();
    if (/denah|floor\s*plan|plan|blueprint|layout|l1|l2/.test(label)) {
      floorplans.push(im);
    } else if (/catatan|note|spek|bahan|material|rab/.test(label)) {
      notes.push(im);
    } else {
      photos.push(im);
    }
  }

  if (floorplans.length > 0 && photos.length > 0) {
    return { scenario: 'B_DUAL_FUSION', floorplans, photos, notes };
  }
  if (photos.length > 0 && floorplans.length === 0) {
    return { scenario: 'A_PHOTO_ONLY', floorplans, photos, notes };
  }
  return { scenario: 'FLOORPLAN_ONLY', floorplans, photos, notes };
}

/**
 * Builds the targeted Vision extraction prompt for Skenario A vs Skenario B.
 */
export function buildVisionExtractionPrompt(images = [], { widthM = 8, lengthM = 12, codeLabel = 'SNI (ID)' } = {}) {
  const cls = classifyVisionScenario(images);

  if (cls.scenario === 'B_DUAL_FUSION') {
    return [
      'MODE DUAL-AUTHORITY FUSION (DENAH 2D + FOTO BANGUNAN) — Arsitek Senior & Kontraktor BIM 3D-PR4Y:',
      `Acuan Lahan: ${widthM}×${lengthM} m | Standar: ${codeLabel}.`,
      'ATURAN OTORITAS MUTLAK (WAJIB DIPATUHI):',
      '1. DENAH 2D = OTORITAS MUTLAK GEOMETRI & TATA RUANG: baca urutan ruang, ukuran, dinding luar/sekat, posisi pintu (+ arah ayunan), jendela, tangga L1→L2 & keselarasan lantai atas (stairwell void).',
      '2. FOTO BANGUNAN = OTORITAS MUTLAK ELEVASI, ATAP, FASAD, & MATERIAL: baca tinggi lantai/plafon, bentuk & kemiringan atap, gaya kusen, kanopi/balkon, warna/material dinding & atap.',
      '3. REKONSILIASI KONFLIK: jika denah 2D dan foto berbeda (misal jendela tampak vs denah), PRIORITASKAN DENAH 2D untuk geometri/ruang dan catat selisihnya di bagian "Konflik Terdeteksi".',
      'Tuliskan hasil ekstraksi ringkas (maks 14 baris) sebagai Architectural DNA JSON/poin terstruktur: (a) Dimensi & Orientasi, (b) Daftar Ruang L1/L2 dari Denah, (c) Elevasi & Atap dari Foto, (d) Material & Fasad dari Foto, (e) Konflik Terdeteksi.',
    ].join('\n');
  }

  if (cls.scenario === 'A_PHOTO_ONLY') {
    return [
      'MODE PHOTO-TO-BIM (FOTO BANGUNAN SAJA) — Arsitek Senior & Kontraktor BIM 3D-PR4Y:',
      `Acuan Lahan: ${widthM}×${lengthM} m | Standar: ${codeLabel}.`,
      'EKSTRAK FACADE ARCHITECTURAL DNA:',
      '1. Kalibrasi skala dari acuan standar (tinggi pintu utama ≈ 2.1 m, tinggi per lantai ≈ 3.2 m) untuk memperkirakan lebar fasad, jumlah lantai, & tinggi atap.',
      '2. Petakan Fasad Berzona (Kiri / Tengah / Kanan per lantai): posisi pintu utama, jendela besar, kanopi/carport, balkon, pilar teras, dan aksen dinding.',
      '3. Identifikasi geometri atap (limas/pelana/datar/miring, overstek) & palet material dominan (cat dinding, batu alam, kayu, warna kusen, genteng).',
      '4. SINTESIS INTERIOR LOGIS KONTRAKTOR: selaraskan ruang dalam dengan bukaan fasad (pintu utama → ruang tamu/teras, jendela depan → kamar tidur depan, zona basah KM/dapur terklaster di belakang, tangga L1→L2 jika 2 lantai).',
      'Tuliskan ringkasan terstruktur maks 12 baris agar langsung bisa dirakit menjadi model 3D akurat.',
    ].join('\n');
  }

  // Floorplan only
  return [
    'MODE DENAH 2D TO BIM — Arsitek Senior Indonesia:',
    `Acuan Lahan: ${widthM}×${lengthM} m | Standar: ${codeLabel}.`,
    'Tuliskan ringkasan terstruktur singkat (maks 10 baris) berisi: (1) Ukuran total & orientasi depan (+Z); (2) Daftar semua ruangan beserta posisi relatif (kiri/tengah/kanan, depan/belakang) & ukuran; (3) Dinding luar & sekat; (4) Pintu (+ ayunan) & jendela; (5) Teras/carport & tangga; (6) Kolom sudut saja; (7) Tipe atap.',
  ].join('\n');
}

/**
 * Computes a deterministic lightweight fingerprint for an uploaded image array
 * so we can cache and reuse extracted Vision Architectural DNA across revisions.
 */
export function computeImagesFingerprint(images = []) {
  if (!Array.isArray(images) || images.length === 0) return '';
  return images
    .map((im) => {
      const b64 = String(im?.base64 || '');
      return `${im?.tag || ''}:${im?.name || ''}:${b64.length}:${b64.slice(0, 24)}:${b64.slice(-16)}`;
    })
    .join('|');
}

export function cacheVisionDna(sessionKey = 'default', fingerprint = '', dnaText = '', scenario = 'A_PHOTO_ONLY') {
  if (!dnaText) return null;
  const entry = {
    fingerprint: String(fingerprint || ''),
    scenario,
    dnaText: String(dnaText).trim(),
    cachedAt: Date.now(),
  };
  sessionVisionDnaCache.set(String(sessionKey || 'default'), entry);
  return entry;
}

export function getCachedVisionDna(sessionKey = 'default', fingerprint = '') {
  const entry = sessionVisionDnaCache.get(String(sessionKey || 'default'));
  if (!entry) return null;
  if (fingerprint && entry.fingerprint && entry.fingerprint !== fingerprint) return null;
  return entry;
}

export function clearCachedVisionDna(sessionKey = 'default') {
  sessionVisionDnaCache.delete(String(sessionKey || 'default'));
}

/**
 * Client-side local image downscaler (max 1280px, JPEG 82%) to cut Vision API token cost.
 * Safe no-op in Node/headless test environments.
 */
export async function downscaleImageDataUrl(dataUrl, { maxDim = 1280, quality = 0.82 } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !String(dataUrl || '').startsWith('data:image/')) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h || (w <= maxDim && h <= maxDim)) {
          resolve(dataUrl);
          return;
        }
        const scale = maxDim / Math.max(w, h);
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, tw, th);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
