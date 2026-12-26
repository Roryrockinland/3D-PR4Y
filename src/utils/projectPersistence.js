import { DEFAULT_MATERIALS } from '../engine/budgetEngine.js';
import { DEFAULT_FAMILIES } from '../engine/familyEngine.js';

const AUTOSAVE_STORAGE_KEY = '3d-pr4y:autosave:v16';

function sanitizeFileName(name) {
  return (
    String(name || '3d-pr4y-project')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || '3d-pr4y-project'
  );
}

/**
 * Mengumpulkan seluruh state proyek 3D-PR4Y secara utuh (tanpa ada properti yang hilang)
 * agar saat di-load kembali menghasilkan tampilan 3D, 2D, RAB, atap kustom, aksesori, & pengaturan identik 100%.
 */
function safeClone(val) {
  return JSON.parse(JSON.stringify(val));
}

export function buildFullProjectPayload(state) {

  return {
    format: '3D-PR4Y-PROJECT',
    version: '16.0',
    software: '3D-PR4Y by Rory Prayana',
    savedAt: new Date().toISOString(),
    summary: {
      projectName: state.budgetConfig?.projectName || '3D-PR4Y Project',
      elementCount: Array.isArray(state.elements) ? state.elements.length : 0,
      levelCount: Array.isArray(state.levels) ? state.levels.length : 0,
    },
    data: {
      companyName: String(state.companyName || '3D-PR4Y Commercial BIM Studio'),
      levels: safeClone(state.levels || []),
      activeLevel: state.activeLevel || 'L1',
      elements: safeClone(state.elements || []),
      materials: safeClone(state.materials || DEFAULT_MATERIALS),
      families: safeClone(state.families || DEFAULT_FAMILIES),
      customGlbAssets: safeClone(state.customGlbAssets || []),
      budgetConfig: safeClone({
        ...(state.budgetConfig || {}),
        initialized: true,
      }),
      viewMode: state.viewMode || '3d',
      visualStyle: state.visualStyle || 'shaded',
      xrayConfig: safeClone(state.xrayConfig || { enabled: false, opacity: 0.22, showCostLabels: true, highlightInternals: true }),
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
      sunPath: safeClone(state.sunPath || { enabled: false, hour: 12.0, northDeg: 0 }),
      realisticRenderEnabled: state.renderQualityMode === 'cinema_vray' || state.renderQualityMode === 'enterprise',
      renderQualityMode: ['standard', 'cinema_vray', 'enterprise'].includes(state.renderQualityMode) ? state.renderQualityMode : 'standard',
      enterpriseConfig: safeClone(state.enterpriseConfig || {}),
      cinemaConfig: safeClone(state.cinemaConfig || { enableAo: true, aoStrength: 0.58, enableBloom: true, bloomStrength: 0.36, enableContactShadows: true, enableColorGrade: true, exposure: 1.15, contrast: 1.07, vignette: 0.22 }),
      measurements: safeClone(state.measurements || []),
      environmentConfig: safeClone(state.environmentConfig || { showTerrain: true, terrainType: 'empty_dark', terrainTransparent: true, terrainOpacity: 0.42, timePreset: 'noon', sunHour: 12.5, autoCycle: false, showTrees: true, showMountains: true }),
    },
  };
}

/**
 * Mengunduh file proyek lengkap `.3dpr4y.json` sekaligus menyimpannya ke Auto-Save browser.
 */
export function downloadFullProjectFile(state) {
  const payload = buildFullProjectPayload(state);
  saveProjectAutoBackup(state);

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const baseName = sanitizeFileName(payload.summary.projectName);
  a.href = url;
  a.download = `${baseName}.3dpr4y.json`;
  a.click();
  URL.revokeObjectURL(url);
  return a.download;
}

/**
 * Memvalidasi dan menormalisasi file `.3dpr4y.json` (maupun file `.json` versi lama v1-v15)
 * sehingga semua elemen, sudut kustom, aksesori atap, material kustom, & level pulih 100% sempurna.
 */
export function parseProjectPayload(rawObject) {
  if (!rawObject || typeof rawObject !== 'object') {
    throw new Error('Format file proyek tidak valid.');
  }

  // Mendukung format baru v16 (`payload.data`) maupun format lama (`payload.elements` langsung)
  const src = rawObject.data && typeof rawObject.data === 'object' ? rawObject.data : rawObject;

  if (!Array.isArray(src.elements)) {
    throw new Error('File proyek tidak memiliki data elemen BIM.');
  }

  const levels =
    Array.isArray(src.levels) && src.levels.length > 0
      ? JSON.parse(JSON.stringify(src.levels))
      : [
          { id: 'L1', name: 'Level 1 - Ground Floor', elevation: 0 },
          { id: 'L2', name: 'Level 2 - Upper / Roof', elevation: 3.5 },
          { id: 'L3', name: 'Level 3 - Penthouse', elevation: 7.0 },
        ];

  // Gabungkan DEFAULT_MATERIALS dengan material tersimpan agar tidak ada key material yang hilang
  const mergedMaterials = {
    ...JSON.parse(JSON.stringify(DEFAULT_MATERIALS)),
    ...(src.materials && typeof src.materials === 'object' ? JSON.parse(JSON.stringify(src.materials)) : {}),
  };

  const families =
    Array.isArray(src.families) && src.families.length > 0
      ? JSON.parse(JSON.stringify(src.families))
      : JSON.parse(JSON.stringify(DEFAULT_FAMILIES));

  const toFiniteVector = (value, fallback, field, elementId) => {
    if (!Array.isArray(value) || value.length !== 3) return fallback;
    const vector = value.map(Number);
    if (vector.some((component) => !Number.isFinite(component))) {
      throw new Error(`Elemen ${elementId} memiliki nilai ${field} yang tidak valid.`);
    }
    return vector;
  };

  const elements = JSON.parse(JSON.stringify(src.elements)).map((el, idx) => {
    const id = el.id || `el-loaded-${idx + 1}`;
    return {
      ...el,
      id,
      levelId: el.levelId || levels[0].id,
      position: toFiniteVector(el.position, [0, 0, 0], 'position', id),
      dimensions: toFiniteVector(el.dimensions, [1, 1, 1], 'dimensions', id),
      rotation: toFiniteVector(el.rotation, [0, 0, 0], 'rotation', id),
      hostId: el.hostId ?? null,
    };
  });

  const validLevelIds = new Set(levels.map((l) => l.id));
  const activeLevel = validLevelIds.has(src.activeLevel) ? src.activeLevel : levels[0].id;

  const budgetConfig = {
    projectName: src.budgetConfig?.projectName || rawObject.summary?.projectName || '3D-PR4Y Project',
    mode: src.budgetConfig?.mode === 'capped' ? 'capped' : 'open',
    maxBudget: Number(src.budgetConfig?.maxBudget) || 120000000,
    strictLock: src.budgetConfig?.strictLock ?? true,
    autoDowngradeMaterial: src.budgetConfig?.autoDowngradeMaterial ?? true,
    buildingLength: Number(src.budgetConfig?.buildingLength) || 8,
    buildingWidth: Number(src.budgetConfig?.buildingWidth) || 6,
    wallHeight: Number(src.budgetConfig?.wallHeight) || 3.5,
    budgetInjections: Array.isArray(src.budgetConfig?.budgetInjections) ? [...src.budgetConfig.budgetInjections] : [],
    initialized: true,
  };

  return {
    companyName: typeof src.companyName === 'string' && src.companyName.trim() ? src.companyName.trim() : null,
    levels,
    activeLevel,
    elements,
    materials: mergedMaterials,
    families,
    customGlbAssets: Array.isArray(src.customGlbAssets) ? JSON.parse(JSON.stringify(src.customGlbAssets)) : [],
    budgetConfig,
    viewMode: ['2d', '3d', 'split', 'prop'].includes(src.viewMode) ? src.viewMode : '3d',
    visualStyle: ['shaded', 'rawBrick', 'hiddenLine', 'wireframe', 'xray'].includes(src.visualStyle) ? src.visualStyle : 'shaded',
    xrayConfig: {
      enabled: Boolean(src.xrayConfig?.enabled),
      opacity: Number(src.xrayConfig?.opacity ?? 0.22),
      showCostLabels: src.xrayConfig?.showCostLabels !== false,
      highlightInternals: src.xrayConfig?.highlightInternals !== false,
      showAnatomy: src.xrayConfig?.showAnatomy !== false,
    },
    sectionCut: {
      enabled: Boolean(src.sectionCut?.enabled),
      x: Number(src.sectionCut?.x ?? 10),
      y: Number(src.sectionCut?.y ?? 7.5),
      z: Number(src.sectionCut?.z ?? 10),
      exploded: Boolean(src.sectionCut?.exploded),
      explodeFactor: Number(src.sectionCut?.explodeFactor ?? 0.65),
      showStructureInExplode: src.sectionCut?.showStructureInExplode !== false,
      semiTransparentShell: Boolean(src.sectionCut?.semiTransparentShell),
    },
    hiddenSegments: src.hiddenSegments && typeof src.hiddenSegments === 'object' ? { ...src.hiddenSegments } : {},
    hiddenElementIds: Object.fromEntries(elements.filter((el) => src.hiddenElementIds?.[el.id] === true).map((el) => [el.id, true])),
    ignoredClashKeys: Array.isArray(src.ignoredClashKeys) ? [...src.ignoredClashKeys] : [],
    activeDoorStyle: src.activeDoorStyle || 'panel',
    activeWindowStyle: src.activeWindowStyle || 'casement',
    activeStairStyle: src.activeStairStyle || 'u_shape',
    enablePbrTextures: src.enablePbrTextures !== false,
    orthoLock: src.orthoLock !== false,
    autoFloorEnabled: src.autoFloorEnabled !== false,
    showRoomLabels: src.showRoomLabels !== false,
    lightsEnabled: src.lightsEnabled !== false,
    sunPath: src.sunPath && typeof src.sunPath === 'object' ? { enabled: Boolean(src.sunPath.enabled), hour: Number(src.sunPath.hour ?? 12), northDeg: Number(src.sunPath.northDeg ?? 0) } : { enabled: false, hour: 12.0, northDeg: 0 },
    realisticRenderEnabled: src.renderQualityMode === 'cinema_vray' || src.renderQualityMode === 'enterprise',
    renderQualityMode: ['standard', 'cinema_vray', 'enterprise'].includes(src.renderQualityMode) ? src.renderQualityMode : 'standard',
    enterpriseConfig: src.enterpriseConfig && typeof src.enterpriseConfig === 'object' ? safeClone(src.enterpriseConfig) : null,
    cinemaConfig: src.cinemaConfig && typeof src.cinemaConfig === 'object' ? { enableAo: true, aoStrength: 0.58, enableBloom: true, bloomStrength: 0.36, enableContactShadows: true, enableColorGrade: true, exposure: 1.15, contrast: 1.07, vignette: 0.22, ...src.cinemaConfig } : { enableAo: true, aoStrength: 0.58, enableBloom: true, bloomStrength: 0.36, enableContactShadows: true, enableColorGrade: true, exposure: 1.15, contrast: 1.07, vignette: 0.22 },
    measurements: Array.isArray(src.measurements) ? safeClone(src.measurements) : [],
    environmentConfig: src.environmentConfig && typeof src.environmentConfig === 'object' ? { terrainType: 'empty_dark', terrainTransparent: true, terrainOpacity: 0.42, ...src.environmentConfig } : { showTerrain: true, terrainType: 'empty_dark', terrainTransparent: true, terrainOpacity: 0.42, timePreset: 'noon', sunHour: 12.5, autoCycle: false, showTrees: true, showMountains: true },
    savedAt: rawObject.savedAt || null,
  };
}

export function saveProjectAutoBackup(state) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const payload = buildFullProjectPayload(state);
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function readProjectAutoBackup() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      raw: parsed,
      summary: parsed.summary || {
        projectName: parsed.data?.budgetConfig?.projectName || 'Auto-Save Project',
        elementCount: parsed.data?.elements?.length || 0,
      },
      savedAt: parsed.savedAt || null,
    };
  } catch {
    return null;
  }
}
