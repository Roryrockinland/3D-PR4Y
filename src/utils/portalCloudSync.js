/**
 * PR4Y Portal Online Sync Bridge (Server + IndexedDB + Download)
 * Connects 3D-PR4Y Core seamlessly to 3D-PR4Y-Portal when hosted on the same origin
 * (e.g., http://localhost:3000/3d/index.html).
 *
 * When running standalone/offline/GitHub (no Portal backend), every function fails silently
 * with ZERO console errors and keeps IndexedDB local auto-save 100% intact.
 */
import { buildFullProjectPayload } from './projectPersistence.js';
import { getEditionEntitlements } from '../enterprise/licenseVerifier.js';

const CLIENT_PROJECT_KEY_STORAGE = '3d-pr4y:portal:client-key:v1';
let sessionChecked = false;
let cachedUser = null;
let lastServerProjectId = null;

export function getOrCreateClientProjectKey() {
  if (typeof window === 'undefined') return 'prj_local_default';
  try {
    let key = window.sessionStorage.getItem(CLIENT_PROJECT_KEY_STORAGE);
    if (!key) {
      key = `ck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(CLIENT_PROJECT_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return 'prj_local_default';
  }
}

export function setActivePortalProjectId(id) {
  lastServerProjectId = id || null;
}

export function getActivePortalProjectId() {
  return lastServerProjectId;
}

export async function checkPortalSession(force = false) {
  if (typeof window === 'undefined') return null;
  if (sessionChecked && !force) return cachedUser;
  sessionChecked = true;
  try {
    const res = await fetch('/api/v1/auth/me', {
      credentials: 'include',
      cache: 'no-store',
    });
    const ct = res.headers?.get?.('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      cachedUser = null;
      return null;
    }
    const json = await res.json().catch(() => null);
    cachedUser = json?.user || null;
    return cachedUser;
  } catch {
    cachedUser = null;
    return null;
  }
}

export async function fetchPortalProjectById(projectId) {
  if (!projectId) return null;
  try {
    const res = await fetch(`/api/v1/member/projects/${encodeURIComponent(projectId)}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return json?.project || null;
  } catch {
    return null;
  }
}

/**
 * Fetches the signed Pro/Enterprise website license bound to the currently logged-in Portal member.
 * Fails silently when running standalone/offline or unauthenticated (0 console errors).
 */
export async function fetchPortalMemberLicense() {
  if (typeof window === 'undefined') return { ok: false, skippedReason: 'ssr' };
  try {
    const res = await fetch('/api/v1/member/license', {
      credentials: 'include',
      cache: 'no-store',
    });
    const ct = res.headers?.get?.('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { ok: false, skippedReason: `http_${res.status}` };
    }
    const json = await res.json().catch(() => null);
    if (!json?.license) {
      return { ok: false, eligible: Boolean(json?.eligible), skippedReason: json?.signerMissing ? 'signer_missing' : 'no_license' };
    }
    return {
      ok: true,
      eligible: Boolean(json.eligible),
      targetTier: json.targetTier || 'pro',
      license: json.license,
    };
  } catch {
    return { ok: false, skippedReason: 'network' };
  }
}

/**
 * Per-user AI Architect Chat History Sync (Portal Server).
 * Fails silently with zero console errors when offline or unauthenticated.
 */
export async function fetchMemberAiChatHistory() {
  if (typeof window === 'undefined') return { ok: false, messages: [] };
  try {
    const res = await fetch('/api/v1/member/ai-chats', {
      credentials: 'include',
      cache: 'no-store',
    });
    const ct = res.headers?.get?.('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return { ok: false, messages: [] };
    const json = await res.json().catch(() => null);
    return {
      ok: Boolean(json?.ok),
      updatedAt: json?.updatedAt || null,
      messages: Array.isArray(json?.messages) ? json.messages : [],
    };
  } catch {
    return { ok: false, messages: [] };
  }
}

export async function saveMemberAiChatHistory(messages = []) {
  if (typeof window === 'undefined') return { ok: false };
  try {
    // Strip heavy embedded snapshots before sending to JSON chat store (kept locally in Swarm History)
    const light = (Array.isArray(messages) ? messages : []).slice(-50).map((m) => ({
      id: String(m.id || ''),
      role: m.role === 'user' ? 'user' : 'assistant',
      text: String(m.text || '').slice(0, 12000),
      isError: m.isError ? true : undefined,
      specBadge: m.specBadge ? String(m.specBadge).slice(0, 240) : undefined,
      imageCount: typeof m.imageCount === 'number' ? m.imageCount : undefined,
      notes: Array.isArray(m.notes) ? m.notes.slice(0, 30).map((n) => String(n).slice(0, 600)) : undefined,
      resultSummary: m.resultSummary
        ? {
            projectName: String(m.resultSummary.projectName || '').slice(0, 200),
            levels: Number(m.resultSummary.levels || 0),
            elements: Number(m.resultSummary.elements || 0),
          }
        : undefined,
      swarmHistoryId: m.swarmHistoryId ? String(m.swarmHistoryId).slice(0, 100) : undefined,
      ts: m.ts ? String(m.ts).slice(0, 64) : undefined,
    }));

    const res = await fetch('/api/v1/member/ai-chats', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: light }),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

export async function clearMemberAiChatHistory() {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const res = await fetch('/api/v1/member/ai-chats', {
      method: 'DELETE',
      credentials: 'include',
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

/**
 * Upserts the active project (3D/2D thumbnails + full JSON payload) to Portal server.
 * Never throws; returns { ok, project, skippedReason }.
 */
export async function syncProjectToPortalServer(state, { thumb3d = '', thumb2d = '', reason = 'autosave', extraAngles = null } = {}) {
  if (!getEditionEntitlements(state?.licenseInfo).canUseCloudSync) {
    return { ok: false, skippedReason: 'offline_no_license' };
  }
  const user = await checkPortalSession(false);
  if (!user) return { ok: false, skippedReason: 'no_session' };

  try {
    const payload = buildFullProjectPayload(state);
    const projectName = String(state.budgetConfig?.projectName || '3D-PR4Y Project').trim();
    const elementCount = Array.isArray(state.elements) ? state.elements.length : 0;
    const levelCount = Array.isArray(state.levels) ? state.levels.length : 1;

    const body = {
      id: lastServerProjectId || undefined,
      clientProjectKey: getOrCreateClientProjectKey(),
      name: projectName,
      projectType: state.viewMode === '2d' ? '2D' : '3D',
      description: `${levelCount} lantai • ${elementCount} elemen • Auto-sync (${reason})`,
      screenshotUrl: thumb3d || undefined,
      screenshot2dUrl: thumb2d || undefined,
      angles: Array.isArray(extraAngles) ? extraAngles : undefined,
      payloadJson: JSON.stringify(payload),
      source: '3d-pr4y-online',
    };

    const res = await fetch('/api/v1/member/projects', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, skippedReason: `http_${res.status}` };
    const json = await res.json().catch(() => null);
    if (json?.project?.id) lastServerProjectId = json.project.id;
    return { ok: true, project: json?.project || null };
  } catch {
    return { ok: false, skippedReason: 'network' };
  }
}

/**
 * Captures and attaches a named camera angle shot to the active Portal project
 * so it appears immediately inside /dashboard -> Display Preview & Generate Image/Videos.
 */
export async function saveAngleShotToPortal(state, imageDataUrl, label = 'Sudut 3D', thumb2d = '') {
  if (!imageDataUrl) return { ok: false, skippedReason: 'empty_image' };
  const angle = {
    id: `ang_${Date.now().toString(36)}`,
    label: String(label || 'Sudut 3D').slice(0, 60),
    imageUrl: imageDataUrl,
    capturedAt: new Date().toISOString(),
  };
  return syncProjectToPortalServer(state, {
    thumb3d: imageDataUrl,
    thumb2d,
    reason: 'angle_shot',
    extraAngles: [angle],
  });
}

/**
 * Uploads a .glb/.obj, Shot HD PNG, or .webm Blob directly from browser to Portal's
 * Cloudflare R2 Multi-Account Pool via short-lived presigned PUT URL (zero secrets in frontend!).
 * Fails silently when running standalone/offline or when R2 is not configured yet.
 */
export async function uploadAssetToPortalR2(fileOrBlob, { filename = 'asset.glb', kind = 'asset', licenseInfo = null } = {}) {
  if (!getEditionEntitlements(licenseInfo).canUseR2) {
    return { ok: false, skippedReason: 'r2_requires_pro_or_enterprise_license' };
  }
  const user = await checkPortalSession(false);
  if (!user) return { ok: false, skippedReason: 'no_session' };

  try {
    const contentType = fileOrBlob?.type || undefined;
    const sizeBytes = Number(fileOrBlob?.size || 0);
    if (!sizeBytes) return { ok: false, skippedReason: 'empty_file' };

    const presignRes = await fetch('/api/v1/storage/presign', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: fileOrBlob?.name || filename,
        contentType,
        sizeBytes,
        kind,
      }),
    });
    const ct = presignRes.headers?.get?.('content-type') || '';
    if (!presignRes.ok || !ct.includes('application/json')) {
      return { ok: false, skippedReason: `presign_${presignRes.status}` };
    }
    const meta = await presignRes.json();
    if (!meta?.uploadUrl) return { ok: false, skippedReason: 'missing_upload_url' };

    const putRes = await fetch(meta.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': meta.contentType || contentType || 'application/octet-stream' },
      body: fileOrBlob,
    });
    if (!putRes.ok) {
      return { ok: false, skippedReason: `r2_put_${putRes.status}` };
    }

    return {
      ok: true,
      publicUrl: meta.publicUrl,
      objectKey: meta.objectKey,
      accountRefId: meta.accountRefId,
      bucket: meta.bucket,
    };
  } catch {
    return { ok: false, skippedReason: 'network' };
  }
}

/**
 * Downloads the full .3dpr4y.json project file directly to user's device.
 */
export function downloadProjectJsonSnapshot(state) {
  try {
    const payload = buildFullProjectPayload(state);
    const name = String(state.budgetConfig?.projectName || '3d-pr4y-project')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.3dpr4y.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

const OFFLINE_INDUSTRIAL_FALLBACK = [
  {
    id: 'ind-id-door-1',
    country: 'Indonesia',
    region: 'Jawa Tengah',
    companyName: 'Nusantara Solid Door & Kusen',
    specialty: 'Produsen Pintu',
    phone: '+62 812-2700-1101',
    email: 'sales@nusantaradoor.id',
    address: 'Jl. Raya Industri No. 18, Semarang, Jawa Tengah',
    mapsUrl: 'https://maps.google.com/?q=Semarang+Jawa+Tengah',
    verified: true,
  },
  {
    id: 'ind-id-glass-1',
    country: 'Indonesia',
    region: 'DKI Jakarta',
    companyName: 'Prima Tempered Glass & Facade',
    specialty: 'Kaca Tempered & Fasad',
    phone: '+62 21-5550-2210',
    email: 'project@primatempered.co.id',
    address: 'Kawasan Industri Pulogadung, Jakarta Timur',
    mapsUrl: 'https://maps.google.com/?q=Pulogadung+Jakarta',
    verified: true,
  },
  {
    id: 'ind-id-steel-1',
    country: 'Indonesia',
    region: 'Jawa Timur',
    companyName: 'Baja Nusantara Konstruksi',
    specialty: 'Besi & Baja Struktur',
    phone: '+62 31-8410-990',
    email: 'quote@bajanusantara.id',
    address: 'Rungkut Industri, Surabaya, Jawa Timur',
    mapsUrl: 'https://maps.google.com/?q=Rungkut+Surabaya',
    verified: true,
  },
  {
    id: 'ind-us-win-1',
    country: 'United States',
    region: 'California',
    companyName: 'Pacific Architectural Windows',
    specialty: 'Produsen Jendela & Kusen',
    phone: '+1 415-555-0192',
    email: 'hello@pacificarchwindows.com',
    address: 'San Francisco Bay Area, CA',
    mapsUrl: 'https://maps.google.com/?q=San+Francisco+CA',
    verified: true,
  },
];

/**
 * Mengambil direktori Industrial Contact dari 3D-PR4Y Portal (/api/v1/directory).
 * Jika berjalan offline/standalone, otomatis memakai katalog fallback lokal tanpa error.
 */
export async function fetchPortalIndustrialDirectory({ country = 'ALL', specialty = 'ALL' } = {}) {
  let contacts = OFFLINE_INDUSTRIAL_FALLBACK;
  let source = 'offline_fallback';

  if (typeof fetch === 'function' && typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/v1/directory', { cache: 'no-store' });
      const ct = res.headers?.get?.('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const json = await res.json();
        if (Array.isArray(json?.industrialContacts) && json.industrialContacts.length > 0) {
          contacts = json.industrialContacts;
          source = 'portal_live';
        }
      }
    } catch {
      // tetap gunakan offline fallback
    }
  }

  const filtered = contacts.filter((c) => {
    if (country && country !== 'ALL' && c.country !== country) return false;
    if (specialty && specialty !== 'ALL' && c.specialty !== specialty) return false;
    return true;
  });

  return {
    source,
    contacts: filtered,
    countries: Array.from(new Set(contacts.map((c) => c.country))).sort(),
    specialties: Array.from(new Set(contacts.map((c) => c.specialty))).sort(),
  };
}
