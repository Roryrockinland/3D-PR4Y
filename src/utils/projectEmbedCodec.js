export const PR4Y_EMBED_START = '3DPR4Y_STATE_B64_START:';
export const PR4Y_EMBED_END = ':3DPR4Y_STATE_B64_END';

/**
 * Membuat snapshot payload proyek 3D-PR4Y lengkap & aman untuk disematkan
 * di seluruh format file export (.3dpr4y.json, .glb, .py, .dae, .rb, .ifc, .dxf, .html, .svg, .csv).
 */
export function buildPr4ySnapshotObject(state) {
  if (!state) return null;
  const safeClone = (val) => JSON.parse(JSON.stringify(val));

  return {
    format: '3D-PR4Y-PROJECT',
    version: '24.0',
    software: '3D-PR4Y by Rory Prayana',
    savedAt: new Date().toISOString(),
    summary: {
      projectName: state.budgetConfig?.projectName || '3D-PR4Y Project',
      elementCount: Array.isArray(state.elements) ? state.elements.length : 0,
      levelCount: Array.isArray(state.levels) ? state.levels.length : 0,
    },
    data: {
      levels: safeClone(state.levels || []),
      activeLevel: state.activeLevel || 'L1',
      elements: safeClone(state.elements || []),
      materials: safeClone(state.materials || {}),
      families: safeClone(state.families || []),
      customGlbAssets: safeClone(state.customGlbAssets || []),
      budgetConfig: safeClone({
        ...(state.budgetConfig || {}),
        initialized: true,
      }),
      viewMode: state.viewMode || '3d',
      visualStyle: state.visualStyle || 'shaded',
      xrayConfig: safeClone(
        state.xrayConfig || { enabled: false, opacity: 0.2, showCostLabels: true, highlightInternals: true, showAnatomy: true }
      ),
      sectionCut: safeClone(state.sectionCut || { enabled: false, x: 10, y: 7.5, z: 10 }),
      hiddenSegments: safeClone(state.hiddenSegments || {}),
      hiddenElementIds: safeClone(state.hiddenElementIds || {}),
      ignoredClashKeys: safeClone(state.ignoredClashKeys || []),
      activeDoorStyle: state.activeDoorStyle || 'panel',
      activeWindowStyle: state.activeWindowStyle || 'casement',
      activeStairStyle: state.activeStairStyle || 'u_shape',
      enablePbrTextures: state.enablePbrTextures !== false,
      orthoLock: state.orthoLock !== false,
      autoFloorEnabled: state.autoFloorEnabled !== false,
      showRoomLabels: state.showRoomLabels !== false,
      lightsEnabled: state.lightsEnabled !== false,
      realisticRenderEnabled: state.renderQualityMode === 'cinema_vray',
      renderQualityMode: state.renderQualityMode === 'cinema_vray' ? 'cinema_vray' : 'standard',
      cinemaConfig: safeClone(state.cinemaConfig || { enableAo: true, aoStrength: 0.58, enableBloom: true, bloomStrength: 0.36, enableContactShadows: true, enableColorGrade: true, exposure: 1.15, contrast: 1.07, vignette: 0.22 }),
      measurements: safeClone(state.measurements || []),
      environmentConfig: safeClone(
        state.environmentConfig || {
          showTerrain: true,
          terrainType: 'empty_dark', terrainTransparent: true, terrainOpacity: 0.42,
          timePreset: 'noon',
          sunHour: 12.5,
          autoCycle: false,
          showTrees: true,
          showMountains: true,
        }
      ),
    },
  };
}

export function encodePr4yProjectBase64(state) {
  if (!state) return '';
  try {
    const payload = buildPr4ySnapshotObject(state);
    const jsonStr = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(jsonStr);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  } catch {
    return '';
  }
}

export function decodePr4yProjectBase64(b64String) {
  const cleaned = String(b64String || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!cleaned) return null;
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const jsonStr = new TextDecoder().decode(bytes);
  return JSON.parse(jsonStr);
}

/**
 * Mengekstrak state proyek 3D-PR4Y yang tertanam di dalam file teks hasil export apa saja
 * (mendukung komentar 1 baris maupun multi-baris DXF group 999 / # / XML / STEP).
 */
export function extractEmbeddedPr4yPayloadFromText(text) {
  if (!text || typeof text !== 'string') return null;
  const startIdx = text.indexOf(PR4Y_EMBED_START);
  if (startIdx < 0) return null;
  const afterStart = startIdx + PR4Y_EMBED_START.length;
  const endIdx = text.indexOf(PR4Y_EMBED_END, afterStart);
  if (endIdx < 0) return null;

  let rawBlock = text.slice(afterStart, endIdx);
  rawBlock = rawBlock
    .replace(/\r?\n\s*999\s*\r?\n/g, '')
    .replace(/\r?\n\s*#\s*/g, '')
    .replace(/\s+/g, '');

  try {
    return decodePr4yProjectBase64(rawBlock);
  } catch {
    return null;
  }
}
