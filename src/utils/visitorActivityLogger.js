/**
 * PR4Y Lightweight Visitor & Building Activity Telemetry Logger
 * ---------------------------------------------------------------------------
 * Silently sends session activity heartbeats to `/api/v1/telemetry/activity`
 * so the Portal Admin Panel can see:
 *   - Buildings created in 2D / 3D / Split mode
 *   - Visitor IP & Country (resolved server-side by Portal headers)
 *   - Active time spent building (`durationSec`)
 *   - Compact thumbnail + `.json` building snapshot for Admin Download & Top 10
 *
 * Offline / GitHub standalone safety: fails silently with ZERO console errors
 * and never blocks editing or leaks secrets/API keys.
 */
import { buildFullProjectPayload } from './projectPersistence.js';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from './projectThumbnails.js';

const SESSION_KEY_STORAGE = '3d-pr4y:visitor-session:v1';
const HEARTBEAT_MS = 45_000;

export function getOrCreateVisitorSessionId() {
  if (typeof window === 'undefined') return 'vs_local';
  try {
    let sid = window.sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (!sid) {
      sid = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(SESSION_KEY_STORAGE, sid);
    }
    return sid;
  } catch {
    return `vs_${Date.now().toString(36)}`;
  }
}

let startedAtMs = Date.now();
let timerId = null;
let lastSignature = '';

export function computeElapsedBuildSec(startMs = startedAtMs, nowMs = Date.now()) {
  return Math.max(0, Math.round((nowMs - startMs) / 1000));
}

export function buildTelemetryPayload(state, sessionId, { includeSnapshot = false } = {}) {
  const elements = Array.isArray(state?.elements) ? state.elements : [];
  const levels = Array.isArray(state?.levels) ? state.levels : [];
  const viewMode = state?.viewMode === '2d' || state?.viewMode === 'split' ? state.viewMode : '3d';
  const projectName = state?.budgetConfig?.projectName || 'Proyek Tanpa Nama';
  const durationSec = computeElapsedBuildSec();

  let thumbnailDataUrl = '';
  if (includeSnapshot && typeof window !== 'undefined' && elements.length > 0) {
    try {
      thumbnailDataUrl =
        viewMode === '2d'
          ? render2dPlanThumbDataUrl(elements, levels, { width: 320, height: 200 }) || ''
          : capture3dThumbDataUrl({ width: 320, height: 200 }) || '';
      if (thumbnailDataUrl.length > 150_000) thumbnailDataUrl = '';
    } catch {
      thumbnailDataUrl = '';
    }
  }

  let projectPayload = null;
  if (includeSnapshot && elements.length > 0) {
    try {
      const full = buildFullProjectPayload(state);
      // Strip any transient UI/API fields — keep clean BIM geometry only
      const safePayload = {
        format: full.format,
        version: full.version,
        projectName,
        exportedAt: new Date().toISOString(),
        data: {
          levels: full.data.levels,
          elements: full.data.elements,
          budgetConfig: full.data.budgetConfig,
        },
      };
      if (JSON.stringify(safePayload).length <= 1_800_000) {
        projectPayload = safePayload;
      }
    } catch {
      projectPayload = null;
    }
  }

  return {
    sessionId,
    projectName,
    viewMode,
    elementCount: elements.length,
    levelsCount: Math.max(1, levels.length),
    durationSec,
    thumbnailDataUrl,
    projectPayload,
  };
}

async function sendActivity(useBimStore, { includeSnapshot = false, useBeacon = false } = {}) {
  if (typeof window === 'undefined') return;
  const state = useBimStore.getState();
  const sig = `${state?.budgetConfig?.projectName || ''}|${state?.viewMode || '3d'}|${state?.elements?.length || 0}`;
  const shouldInclude = includeSnapshot || sig !== lastSignature;
  lastSignature = sig;

  const payload = buildTelemetryPayload(state, getOrCreateVisitorSessionId(), {
    includeSnapshot: shouldInclude,
  });
  const bodyStr = JSON.stringify(payload);

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([bodyStr], { type: 'application/json' });
      navigator.sendBeacon('/api/v1/telemetry/activity', blob);
      return;
    } catch {
      // fall through
    }
  }

  try {
    await fetch('/api/v1/telemetry/activity', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
    });
  } catch {
    // silent offline / standalone mode
  }
}

export function startVisitorActivityLogger(useBimStore) {
  if (typeof window === 'undefined' || timerId) return () => {};
  startedAtMs = Date.now();

  // Initial ping shortly after first render
  const initialTimer = setTimeout(() => {
    sendActivity(useBimStore, { includeSnapshot: true });
  }, 8_000);

  timerId = setInterval(() => {
    if (document.visibilityState === 'visible') {
      sendActivity(useBimStore, { includeSnapshot: false });
    }
  }, HEARTBEAT_MS);

  const handleBeforeUnload = () => {
    sendActivity(useBimStore, { includeSnapshot: true, useBeacon: true });
  };
  window.addEventListener('beforeunload', handleBeforeUnload);

  return () => {
    clearTimeout(initialTimer);
    if (timerId) clearInterval(timerId);
    timerId = null;
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
}
