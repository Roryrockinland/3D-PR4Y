/**
 * PR4Y Portal Online Sync Bridge (Server + IndexedDB + Download)
 * Connects 3D-PR4Y Core seamlessly to 3D-PR4Y-Portal when hosted on the same origin
 * (e.g., http://localhost:3000/3d/index.html).
 *
 * When running standalone/offline/GitHub (no Portal backend), every function fails silently
 * with ZERO console errors and keeps IndexedDB local auto-save 100% intact.
 */
import { buildFullProjectPayload } from './projectPersistence.js';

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
 * Upserts the active project (3D/2D thumbnails + full JSON payload) to Portal server.
 * Never throws; returns { ok, project, skippedReason }.
 */
export async function syncProjectToPortalServer(state, { thumb3d = '', thumb2d = '', reason = 'autosave', extraAngles = null } = {}) {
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
