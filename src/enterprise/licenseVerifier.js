/**
 * PR4Y Enterprise Offline License Verifier (ECDSA P-256 + SHA-256, IEEE P1363)
 * - Verifies `license.json` OR compact `ENT1.<payloadB64Url>.<sigB64Url>` tokens 100% offline via Web Crypto API.
 * - Embeds ONLY the PUBLIC key — private signing key lives strictly in Owner Admin Panel / _owner_license_tools.
 * - Separates Enterprise Studio access (`enterpriseAccess` / `enterpriseExpiresAt`) from
 *   Offline AI entitlement (`offlineAiPlan: 'trial_30d' | 'subscription'`, `offlineAiExpiresAt`).
 * - Includes soft monotonic clock-rollback guard (`lastSeenAt`) to discourage backdating system clock.
 */

export const ENTERPRISE_LICENSE_PUBLIC_JWK = {
  kty: 'EC',
  x: 'f0SPBCxPOaAPlIvFQVU2ALIHxXfCo-9WOZ9rZaYuAUc',
  y: 'qX0en-hd3PmDO7UkDN9d-38diiANjCkOvQ14idu4jww',
  crv: 'P-256',
};

/**
 * PRODUCTION LICENSE LOCK FLAG:
 * `false` enforces real ECDSA P-256 signed licenses for Pro, Enterprise, and Offline AI.
 * Issued from the Owner Admin Panel License Generator (choose Pro or Enterprise Studio).
 */
export const LOCAL_DEV_UNLOCK_ALL = false;

const STORAGE_KEY = '3d-pr4y:ent:license:v1';
const CLOCK_GUARD_KEY = '3d-pr4y:ent:clock-guard:v1';
const CLOCK_ROLLBACK_TOLERANCE_MS = 24 * 3600 * 1000; // 24 hours tolerance for timezone/DST adjustments

function base64UrlToUint8Array(b64url) {
  const normalized = String(b64url || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToUtf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Produces the exact canonical JSON string matching the Owner Admin Panel signer.
 */
export function canonicalLicensePayload(raw) {
  const clean = {
    version: Number(raw?.version || 1),
    licenseId: String(raw?.licenseId || '').trim(),
    companyName: String(raw?.companyName || '').trim(),
    welcomeMessage: String(raw?.welcomeMessage || '').trim(),
    companyLogo: String(raw?.companyLogo || '').trim(),
    edition: String(raw?.edition || 'Enterprise').trim(),
    issuedAt: String(raw?.issuedAt || '').trim(),
    enterpriseAccess: Boolean(raw?.enterpriseAccess),
    enterpriseExpiresAt: raw?.enterpriseExpiresAt ? String(raw.enterpriseExpiresAt).trim() : null,
    offlineAiPlan: raw?.offlineAiPlan === 'subscription' ? 'subscription' : 'trial_30d',
    offlineAiExpiresAt: raw?.offlineAiExpiresAt ? String(raw.offlineAiExpiresAt).trim() : null,
  };
  return { clean, canonical: JSON.stringify(clean) };
}

function sanitizeLogoUrl(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^data:image\/(png|jpeg|webp|svg\+xml);base64,/i.test(s)) return s;
  if (/^https:\/\//i.test(s)) return s;
  return '';
}

function parseRawLicenseInput(input) {
  if (!input) throw new Error('Input lisensi kosong.');
  if (typeof input === 'object') {
    const signature = String(input.signature || '').trim();
    if (!signature) throw new Error('File lisensi tidak memiliki tanda tangan (signature).');
    return { payload: input, signature, rawToken: input.token || '' };
  }
  const trimmed = String(input).trim();
  if (!trimmed) throw new Error('Input lisensi kosong.');

  if (trimmed.startsWith('ENT1.')) {
    const parts = trimmed.split('.');
    if (parts.length !== 3) throw new Error('Format token lisensi ENT1 tidak valid.');
    let payload;
    try {
      const payloadJson = uint8ArrayToUtf8(base64UrlToUint8Array(parts[1]));
      payload = JSON.parse(payloadJson);
    } catch {
      throw new Error('Format token lisensi ENT1 tidak valid atau rusak.');
    }
    return { payload, signature: parts[2], rawToken: trimmed };
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Format file/teks lisensi bukan JSON atau token ENT1 yang valid.');
  }
  if (parsed?.token && String(parsed.token).startsWith('ENT1.') && !parsed.signature) {
    return parseRawLicenseInput(parsed.token);
  }
  const signature = String(parsed?.signature || '').trim();
  if (!signature) throw new Error('JSON lisensi tidak memiliki field "signature".');
  return { payload: parsed, signature, rawToken: parsed?.token || '' };
}

let cachedCryptoKey = null;
async function getPublicCryptoKey() {
  if (cachedCryptoKey) return cachedCryptoKey;
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Browser tidak mendukung Web Crypto API untuk verifikasi lisensi.');
  }
  cachedCryptoKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    ENTERPRISE_LICENSE_PUBLIC_JWK,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );
  return cachedCryptoKey;
}

function checkAndUpdateClockGuard(licenseId, issuedAtMs) {
  const now = Date.now();
  try {
    const raw = window.localStorage.getItem(CLOCK_GUARD_KEY);
    const guard = raw ? JSON.parse(raw) : {};
    const prev = Number(guard[licenseId] || 0);
    if (prev > 0 && now + CLOCK_ROLLBACK_TOLERANCE_MS < prev) {
      return { clockTampered: true, lastSeenAt: prev };
    }
    const next = Math.max(now, prev, Number.isFinite(issuedAtMs) ? issuedAtMs : 0);
    guard[licenseId] = next;
    window.localStorage.setItem(CLOCK_GUARD_KEY, JSON.stringify(guard));
    return { clockTampered: false, lastSeenAt: next };
  } catch {
    return { clockTampered: false, lastSeenAt: now };
  }
}

export function evaluateLicenseEntitlements(clean, { clockTampered = false } = {}) {
  const now = Date.now();
  const entExpMs = clean.enterpriseExpiresAt ? Date.parse(clean.enterpriseExpiresAt) : null;
  const enterpriseExpired = entExpMs !== null && Number.isFinite(entExpMs) && now > entExpMs;
  const enterpriseActive = Boolean(clean.enterpriseAccess && !enterpriseExpired);
  const enterpriseDaysLeft =
    entExpMs !== null && Number.isFinite(entExpMs)
      ? Math.max(0, Math.ceil((entExpMs - now) / (24 * 3600 * 1000)))
      : null;

  const aiExpMs = clean.offlineAiExpiresAt ? Date.parse(clean.offlineAiExpiresAt) : null;
  const aiExpired = aiExpMs !== null && Number.isFinite(aiExpMs) && now > aiExpMs;
  const offlineAiActive = Boolean(enterpriseActive && !aiExpired && !clockTampered);
  const offlineAiDaysLeft =
    aiExpMs !== null && Number.isFinite(aiExpMs)
      ? Math.max(0, Math.ceil((aiExpMs - now) / (24 * 3600 * 1000)))
      : null;

  return {
    enterpriseActive,
    enterpriseExpired,
    enterpriseDaysLeft,
    offlineAiActive,
    offlineAiExpired: aiExpired,
    offlineAiDaysLeft,
    offlineAiPlan: clean.offlineAiPlan,
    clockTampered,
  };
}

/**
 * Cryptographically verifies a license JSON object, JSON string, or `ENT1.` token.
 */
export async function verifyEnterpriseLicense(input) {
  try {
    const { payload, signature, rawToken } = parseRawLicenseInput(input);
    const { clean, canonical } = canonicalLicensePayload(payload);
    if (!clean.licenseId || !clean.companyName) {
      return { valid: false, error: 'Lisensi tidak lengkap (wajib ada licenseId & companyName).' };
    }

    const pubKey = await getPublicCryptoKey();
    const sigBytes = base64UrlToUint8Array(signature);
    const dataBytes = new TextEncoder().encode(canonical);

    const isSigValid = await globalThis.crypto.subtle.verify(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      pubKey,
      sigBytes,
      dataBytes
    );
    if (!isSigValid) {
      return { valid: false, error: 'Tanda tangan digital lisensi TIDAK VALID atau file telah diubah.' };
    }

    const issuedAtMs = clean.issuedAt ? Date.parse(clean.issuedAt) : 0;
    const guard = typeof window !== 'undefined' ? checkAndUpdateClockGuard(clean.licenseId, issuedAtMs) : { clockTampered: false };
    const ent = evaluateLicenseEntitlements(clean, guard);
    const isProEdition = /^pro(\s|$)/i.test(clean.edition || '');

    if (!ent.enterpriseActive && !isProEdition) {
      return {
        valid: false,
        error: ent.enterpriseExpired
          ? `Masa aktif lisensi Enterprise telah berakhir (${clean.enterpriseExpiresAt}).`
          : 'Lisensi ini tidak memiliki akses Enterprise/Pro aktif.',
        license: clean,
        entitlements: ent,
      };
    }

    if (isProEdition && ent.enterpriseExpired) {
      return {
        valid: false,
        error: `Masa aktif lisensi Pro telah berakhir (${clean.enterpriseExpiresAt}).`,
        license: clean,
        entitlements: ent,
      };
    }

    const tierName = ent.enterpriseActive ? 'enterprise' : 'pro';
    const licenseInfo = {
      ...clean,
      logoDataUrl: sanitizeLogoUrl(clean.companyLogo),
      tier: tierName,
      signature,
      token: rawToken || undefined,
      verifiedAt: new Date().toISOString(),
      entitlements: {
        ...ent,
        proActive: true,
        canUpdateModels: true,
        canUseConstructionModels: true,
        canUseUndergroundView: true,
        isEnterpriseAll: tierName === 'enterprise',
      },
    };

    return {
      valid: true,
      license: licenseInfo,
      entitlements: licenseInfo.entitlements,
    };
  } catch (err) {
    return {
      valid: false,
      error: err?.message || 'Format lisensi tidak dikenali.',
    };
  }
}

export function saveVerifiedLicenseRecord(licenseInfo) {
  if (typeof window === 'undefined' || !licenseInfo) return;
  try {
    const raw = {
      version: licenseInfo.version || 1,
      licenseId: licenseInfo.licenseId,
      companyName: licenseInfo.companyName,
      welcomeMessage: licenseInfo.welcomeMessage || '',
      companyLogo: licenseInfo.companyLogo || '',
      edition: licenseInfo.edition || 'Enterprise',
      issuedAt: licenseInfo.issuedAt || '',
      enterpriseAccess: Boolean(licenseInfo.enterpriseAccess),
      enterpriseExpiresAt: licenseInfo.enterpriseExpiresAt || null,
      offlineAiPlan: licenseInfo.offlineAiPlan === 'subscription' ? 'subscription' : 'trial_30d',
      offlineAiExpiresAt: licenseInfo.offlineAiExpiresAt || null,
      signature: licenseInfo.signature,
      token: licenseInfo.token || undefined,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedLicenseRecord() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function readSavedLicenseRecordRaw() {
  if (typeof window === 'undefined') return null;
  try {
    const s = window.localStorage.getItem(STORAGE_KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

/**
 * Checks saved localStorage license first, then falls back to `/enterprise/license.json` bundled inside ZIP.
 */
export async function loadAndVerifyActiveLicense() {
  const saved = readSavedLicenseRecordRaw();
  if (saved) {
    const res = await verifyEnterpriseLicense(saved);
    if (res.valid) return { ...res, source: 'storage' };
  }

  try {
    const fetchRes = await fetch('/enterprise/license.json', { cache: 'no-store' });
    const ct = fetchRes.headers?.get?.('content-type') || '';
    if (fetchRes.ok && ct.includes('application/json')) {
      const json = await fetchRes.json();
      const res = await verifyEnterpriseLicense(json);
      if (res.valid) {
        saveVerifiedLicenseRecord(res.license);
        return { ...res, source: 'bundled_zip' };
      }
      return { ...res, source: 'bundled_zip' };
    }
  } catch {
    // No bundled license.json present
  }

  return { valid: false, source: 'none', error: '' };
}

/**
 * Unified Edition Entitlement Helper (Offline / Free vs Pro License vs Enterprise License).
 * - Offline / Free (no valid license): built-in features only, NO model/catalog updates.
 * - Pro License: Pro features + construction models + online 3D model updates.
 * - Enterprise License: ALL features, ALL models, ALL updates, WebGPU/HDRI Studio.
 */
export function getEditionEntitlements(licenseInfo, { respectLocalUnlock = true } = {}) {
  if (!licenseInfo || !licenseInfo.signature) {
    if (respectLocalUnlock && LOCAL_DEV_UNLOCK_ALL) {
      return {
        editionTier: 'enterprise',
        proActive: true,
        enterpriseActive: true,
        canUpdateModels: true,
        canUseConstructionModels: true,
        canUseUndergroundView: true,
        canUseR2: true,
        canUseCloudSync: true,
        isEnterpriseAll: true,
        localDevUnlocked: true,
        message: 'Mode Uji Lokal aktif: semua fitur Pro & Enterprise dibuka sementara (tanpa lisensi).',
      };
    }
    return {
      editionTier: 'offline',
      proActive: false,
      enterpriseActive: false,
      canUpdateModels: false,
      canUseConstructionModels: false,
      canUseUndergroundView: true,
      canUseR2: false,
      canUseCloudSync: false,
      isEnterpriseAll: false,
      message: 'Mode Offline / Gratis: hanya fitur & model 3D lokal (tanpa Cloudflare R2 / update cloud). Aktifkan lisensi Pro atau Enterprise untuk membuka R2 & update model 3D.',
    };
  }
  const { clean } = canonicalLicensePayload(licenseInfo);
  const ent = evaluateLicenseEntitlements(clean, {
    clockTampered: Boolean(licenseInfo?.entitlements?.clockTampered),
  });
  const isProEdition = /^pro(\s|$)/i.test(clean.edition || '');
  const proActive = Boolean((ent.enterpriseActive || (isProEdition && !ent.enterpriseExpired)) && !ent.clockTampered);
  const isEnterpriseAll = Boolean(ent.enterpriseActive && !ent.clockTampered);
  return {
    editionTier: isEnterpriseAll ? 'enterprise' : proActive ? 'pro' : 'offline',
    proActive,
    enterpriseActive: isEnterpriseAll,
    canUpdateModels: proActive,
    canUseConstructionModels: proActive,
    canUseUndergroundView: true,
    canUseR2: proActive,
    canUseCloudSync: proActive,
    isEnterpriseAll,
    message: isEnterpriseAll
      ? 'Lisensi Enterprise Aktif: semua fitur & update model 3D terbuka penuh.'
      : proActive
      ? 'Lisensi Pro Aktif: fitur Pro, model konstruksi, & update model 3D aktif.'
      : 'Lisensi tidak aktif atau kedaluwarsa — berjalan dalam Mode Offline tanpa update.',
  };
}

/**
 * Live Offline AI status helper for AiArchitectModal & FloorplanScannerModal.
 * - If user has an Enterprise license: strictly enforces `offlineAiExpiresAt` (1 month trial_30d vs subscription) + clock guard.
 * - If NO Enterprise license is loaded: returns `allowed: false, needsLicense: true` message when called for Enterprise-gated offline AI.
 */
export function getOfflineAiEntitlement(licenseInfo, { respectLocalUnlock = true } = {}) {
  if (respectLocalUnlock && LOCAL_DEV_UNLOCK_ALL && (!licenseInfo || !licenseInfo.signature)) {
    return {
      allowed: true,
      plan: 'local_dev',
      daysLeft: null,
      expiresAt: null,
      localDevUnlocked: true,
      message: 'Offline AI aktif (Mode Uji Lokal — lisensi belum dikunci).',
    };
  }
  if (!licenseInfo || !licenseInfo.signature) {
    return {
      allowed: false,
      needsLicense: true,
      plan: 'none',
      daysLeft: 0,
      message:
        'Offline AI termasuk dalam paket lisensi Enterprise (trial 1 bulan offline / aktif terus dengan langganan Enterprise). Aktifkan license.json di Mode → Enterprise.',
    };
  }

  const { clean } = canonicalLicensePayload(licenseInfo);
  const ent = evaluateLicenseEntitlements(clean, {
    clockTampered: Boolean(licenseInfo?.entitlements?.clockTampered),
  });

  if (ent.clockTampered) {
    return {
      allowed: false,
      needsRenewal: true,
      plan: ent.offlineAiPlan,
      daysLeft: 0,
      message:
        'Perubahan mundur tanggal sistem terdeteksi. Hubungkan token perpanjangan lisensi Enterprise dari Admin Panel untuk membuka Offline AI kembali.',
    };
  }

  if (!ent.offlineAiActive) {
    return {
      allowed: false,
      needsRenewal: true,
      plan: ent.offlineAiPlan,
      daysLeft: 0,
      message:
        ent.offlineAiPlan === 'trial_30d'
          ? 'Masa aktif Offline AI 1 bulan (trial_30d) pada ZIP Enterprise Anda telah berakhir. Berlangganan Enterprise untuk melanjutkan Offline AI (editor & render 3D tetap aktif).'
          : 'Masa aktif langganan Offline AI Enterprise Anda telah berakhir. Perbarui token/lisensi dari Admin Panel.',
    };
  }

  return {
    allowed: true,
    plan: ent.offlineAiPlan,
    daysLeft: ent.offlineAiDaysLeft,
    expiresAt: clean.offlineAiExpiresAt,
    message:
      ent.offlineAiPlan === 'subscription'
        ? `Offline AI aktif (Langganan Enterprise${ent.offlineAiDaysLeft !== null ? ` • sisa ${ent.offlineAiDaysLeft} hari` : ''}).`
        : `Offline AI Trial 30 Hari aktif (sisa ${ent.offlineAiDaysLeft ?? 0} hari).`,
  };
}
