/**
 * PR4Y Enterprise — Core ↔ WebGPU Viewer Bridge Protocol (Stage A)
 * Same-origin postMessage contract keeping useBimStore as the single source of truth.
 * Guarantees 1:1 geometry parity across 3D Biasa, V-Ray, WebGL2 Enterprise, and WebGPU Viewer.
 */

import { calculateElementQuantity } from '../utils/rabCalculator';

export const BRIDGE_MSG = {
  // Core -> Viewer
  INIT: 'PR4Y_INIT',
  SYNC_STATE: 'PR4Y_SYNC_STATE',
  SET_SELECTION: 'PR4Y_SET_SELECTION',
  SET_CAMERA: 'PR4Y_SET_CAMERA',
  REQUEST_CAPTURE: 'PR4Y_REQUEST_CAPTURE',
  // Viewer -> Core
  VIEWER_READY: 'PR4Y_VIEWER_READY',
  SELECT_ELEMENT: 'PR4Y_SELECT_ELEMENT',
  DESELECT_ALL: 'PR4Y_DESELECT_ALL',
  HANDLE_DRAG_START: 'PR4Y_HANDLE_DRAG_START',
  HANDLE_DRAG_MOVE: 'PR4Y_HANDLE_DRAG_MOVE',
  HANDLE_DRAG_END: 'PR4Y_HANDLE_DRAG_END',
  CAPTURE_RESULT: 'PR4Y_CAPTURE_RESULT',
  VIEWER_ERROR: 'PR4Y_VIEWER_ERROR',
};

export const BRIDGE_PROTOCOL_VERSION = '1.0';

export function buildProjectSnapshotPayload(state) {
  const rawElements = state.elements || [];
  const levels = state.levels || [];
  const materials = state.materials || {};
  const families = state.families || [];
  const hiddenSegments = state.hiddenSegments || {};
  const hiddenElementIds = state.hiddenElementIds || {};
  const elById = new Map();
  for (const el of rawElements) {
    if (el?.id) elById.set(el.id, el);
  }
  const elements = rawElements.map((el) => {
    if (!el) return el;
    const hostEl = el.hostId ? elById.get(el.hostId) : null;
    const isHidden = Boolean(
      el.hidden ||
        hiddenSegments[el.type] ||
        hiddenElementIds[el.id] ||
        (hostEl && (hiddenSegments[hostEl.type] || hiddenElementIds[hostEl.id]))
    );
    return isHidden === Boolean(el.hidden) ? el : { ...el, hidden: isHidden };
  });
  const rabById = {};
  let rabTotal = 0;
  for (const el of rawElements) {
    if (!el?.id) continue;
    try {
      const q = calculateElementQuantity(el, rawElements, materials, families, levels);
      const cost = Math.round(Number(q?.totalCost) || 0);
      rabById[el.id] = {
        totalCost: cost,
        quantity: Number((Number(q?.quantity) || 0).toFixed(1)),
        unit: q?.unit || '',
      };
      rabTotal += cost;
    } catch {
      // skip unmeasurable helper element
    }
  }
  return {
    protocolVersion: BRIDGE_PROTOCOL_VERSION,
    timestamp: Date.now(),
    elements,
    hiddenSegments,
    hiddenElementIds,
    levels,
    materials,
    families,
    rabById,
    rabTotal,
    activeLevel: state.activeLevel || 'L1',
    selectedId: state.selectedId || null,
    selectedIds: state.selectedIds || [],
    visualStyle: state.visualStyle || 'shaded',
    xrayConfig: state.xrayConfig || { enabled: false, opacity: 0.25 },
    sectionCut: state.sectionCut || { enabled: false, x: 10, y: 7.5, z: 10 },
    lightsEnabled: state.lightsEnabled !== false,
    sunPath: state.sunPath || { enabled: false, hour: 12.0, northDeg: 0 },
    sunHour: state.environmentConfig?.sunHour ?? 12.5,
    companyName: state.licenseInfo?.companyName || state.companyName || 'PR4Y Enterprise Studio',
    welcomeMessage: state.licenseInfo?.welcomeMessage || '',
    companyContact: state.licenseInfo?.contactInfo || '',
    companyEdition: state.licenseInfo?.edition || 'Enterprise DEV',
    companyLogo: state.licenseInfo?.logoDataUrl || './branding/logo-placeholder.svg',
    preset: state.enterpriseConfig?.preset || 'atelier_day',
    quality: state.enterpriseConfig?.quality || 'balanced',
    showGrid: state.enterpriseConfig?.showGrid !== false,
    showTrimDetails: state.enterpriseConfig?.showTrimDetails !== false,
    dualFinish: Boolean(state.enterpriseConfig?.dualFinish),
    dollhouseMode: Boolean(state.dollhouseMode),
    lineArtMode: Boolean(state.lineArtMode || state.visualStyle === 'hiddenLine'),
    showRccOverlay: Boolean(state.showRccOverlay),
    showConduitXray: Boolean(state.showConduitXray),
    showElectricityLabels: state.showElectricityLabels !== false,
    siteConfig: state.siteConfig || null,
    cameraScenes: Array.isArray(state.cameraScenes) ? state.cameraScenes : [],
    measurements: Array.isArray(state.measurements) ? state.measurements : [],
    revisionOverlayById: state.enterpriseOverlay?.revisionOverlayById || {},
    renovationOverlayById: buildRenovationOverlayMap(elements, state.enterpriseOverlay?.renovationOverlayById),
    comfortSummary: state.enterpriseOverlay?.comfortSummary || null,
  };
}

function buildRenovationOverlayMap(elements = [], explicitMap = null) {
  const out = {};
  for (const el of elements) {
    if (!el?.id) continue;
    if (el.renovationRole === 'demolish') {
      out[el.id] = { status: 'demolish', color: '#ef4444' };
    } else if (el.locked || el.userLocked) {
      out[el.id] = { status: 'locked', color: '#f59e0b' };
    }
  }
  if (explicitMap && typeof explicitMap === 'object') {
    Object.assign(out, explicitMap);
  }
  return out;
}

/**
 * Checks whether the current browser & GPU expose a usable WebGPU adapter.
 */
export async function checkWebGpuSupport() {
  if (typeof navigator === 'undefined' || !('gpu' in navigator) || !navigator.gpu) {
    return { supported: false, reason: 'Browser ini belum mengaktifkan WebGPU (gunakan Chrome/Edge terbaru).' };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, reason: 'Adapter GPU WebGPU tidak ditemukan pada perangkat ini.' };
    }
    const info = adapter.info || {};
    const label = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'WebGPU GPU Adapter';
    return { supported: true, adapterName: label, reason: '' };
  } catch {
    return { supported: false, reason: 'Gagal meminta adapter WebGPU dari browser.' };
  }
}

/**
 * Probes /enterprise/manifest.json and /enterprise/index.html safely (never throws).
 */
export async function probeEnterprisePackage() {
  const result = {
    manifestFound: false,
    manifest: null,
    viewerHtmlFound: false,
    viewerUrl: '/enterprise/index.html',
  };
  try {
    const mRes = await fetch('/enterprise/manifest.json', { cache: 'no-store' });
    if (mRes.ok) {
      const ct = mRes.headers.get('content-type') || '';
      if (ct.includes('json')) {
        result.manifest = await mRes.json();
        result.manifestFound = true;
      }
    }
  } catch {
    // Manifest missing or unreachable
  }

  try {
    const gRes = await fetch('/enterprise/index.html', { cache: 'no-store' });
    if (gRes.ok) {
      const text = await gRes.text();
      // Avoid Vite SPA fallback returning the main app's index.html
      if (text && !text.includes('3D-PR4Y — Architectural BIM Studio')) {
        result.viewerHtmlFound = true;
      }
    }
  } catch {
    // Viewer HTML not installed yet
  }

  return result;
}
