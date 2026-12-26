/**
 * Penyimpanan Proyek Lokal IndexedDB (PR4Y_BIM_DB) & Auto-Save 30 Detik
 * Menyimpan proyek lengkap: elements, levels, materials, families, budgetConfig.
 */

const DB_NAME = 'PR4Y_BIM_DB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const AUTOSAVE_ID = '__PR4Y_AUTOSAVE_SLOT__';

function safeClone(val) {
  return JSON.parse(JSON.stringify(val));
}

export function openPr4yDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Browser tidak mendukung IndexedDB.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka database PR4Y_BIM_DB.'));
  });
}

export function extractProjectDataFromState(state) {
  return {
    companyName: String(state.companyName || '3D-PR4Y Commercial BIM Studio'),
    elements: safeClone(state.elements || []),
    levels: safeClone(state.levels || []),
    materials: safeClone(state.materials || {}),
    families: safeClone(state.families || []),
    customGlbAssets: safeClone(state.customGlbAssets || []),
    hiddenElementIds: safeClone(state.hiddenElementIds || {}),
    hiddenSegments: safeClone(state.hiddenSegments || {}),
    ignoredClashKeys: safeClone(state.ignoredClashKeys || []),
    budgetConfig: safeClone({ ...(state.budgetConfig || {}), initialized: true }),
    activeLevel: state.activeLevel || state.activeLevelId || 'L1',
    viewMode: state.viewMode || '3d',
    visualStyle: state.visualStyle || 'shaded',
    xrayConfig: safeClone(state.xrayConfig || { enabled: false, opacity: 0.22, showCostLabels: true, highlightInternals: true, showAnatomy: true }),
    sectionCut: safeClone(state.sectionCut || { enabled: false, x: 10, y: 7.5, z: 10 }),
    measurements: safeClone(state.measurements || []),
    lightsEnabled: state.lightsEnabled !== false,
    showRoomLabels: state.showRoomLabels !== false,
    enablePbrTextures: state.enablePbrTextures !== false,
    orthoLock: state.orthoLock !== false,
    autoFloorEnabled: state.autoFloorEnabled !== false,
    activeDoorStyle: state.activeDoorStyle || 'panel',
    activeWindowStyle: state.activeWindowStyle || 'casement',
    activeStairStyle: state.activeStairStyle || 'u_shape',
    sunPath: safeClone(state.sunPath || { enabled: false, hour: 12.0, northDeg: 0 }),
    renderQualityMode: state.renderQualityMode || 'standard',
    realisticRenderEnabled: state.renderQualityMode === 'cinema_vray' || state.renderQualityMode === 'enterprise',
    cinemaConfig: safeClone(state.cinemaConfig || {}),
    enterpriseConfig: safeClone(state.enterpriseConfig || {}),
    environmentConfig: safeClone(state.environmentConfig || {}),
  };
}

export async function saveProjectToDb({ id, name, state, isAutoSave = false, thumb3d = '', thumb2d = '', reason = 'manual' }) {
  const db = await openPr4yDb();
  const nowIso = new Date().toISOString();
  const data = extractProjectDataFromState(state);
  const recordId = id || (isAutoSave ? AUTOSAVE_ID : 'proj-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6));

  // Preserve previous thumbnails if caller didn't pass fresh ones during fast debounced saves
  let prev3d = '';
  let prev2d = '';
  if (!thumb3d || !thumb2d) {
    const existing = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(recordId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    prev3d = existing?.thumb3d || '';
    prev2d = existing?.thumb2d || '';
  }

  const record = {
    id: recordId,
    name: name || data.budgetConfig?.projectName || 'Proyek 3D-PR4Y',
    isAutoSave: Boolean(isAutoSave),
    reason,
    renderQualityMode: data.renderQualityMode || 'standard',
    elementCount: data.elements.length,
    levelCount: data.levels.length,
    updatedAt: nowIso,
    thumb3d: thumb3d || prev3d,
    thumb2d: thumb2d || prev2d,
    data,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menyimpan proyek ke PR4Y_BIM_DB.'));
    };
  });
}

export async function listProjectsFromDb() {
  const db = await openPr4yDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result || []).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Gagal membaca daftar proyek IndexedDB.'));
    };
  });
}

export async function loadProjectFromDb(id) {
  const db = await openPr4yDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Gagal memuat proyek dari IndexedDB.'));
    };
  });
}

export async function duplicateProjectInDb(id) {
  const original = await loadProjectFromDb(id);
  if (!original) throw new Error('Proyek sumber tidak ditemukan.');
  const copyId = 'proj-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const copyRecord = {
    ...safeClone(original),
    id: copyId,
    isAutoSave: false,
    name: original.name + ' (Salinan)',
    updatedAt: new Date().toISOString(),
  };
  const db = await openPr4yDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(copyRecord);
    tx.oncomplete = () => {
      db.close();
      resolve(copyRecord);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menduplikasi proyek.'));
    };
  });
}

export async function deleteProjectFromDb(id) {
  const db = await openPr4yDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menghapus proyek.'));
    };
  });
}

export async function saveAutoSaveSnapshot(state, thumbs = {}, reason = 'autosave') {
  const cleanName = state.budgetConfig?.projectName || 'Proyek Aktif';
  const saved = await saveProjectToDb({
    id: AUTOSAVE_ID,
    name: cleanName,
    state,
    isAutoSave: true,
    thumb3d: thumbs.thumb3d || '',
    thumb2d: thumbs.thumb2d || '',
    reason,
  });

  // Also keep rolling history snapshot (up to 4 extra) on exit / explicit snapshots
  if (reason === 'exit' || reason === 'before_new') {
    const slotId = `proj-recent-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`;
    await saveProjectToDb({
      id: slotId,
      name: cleanName,
      state,
      isAutoSave: false,
      thumb3d: thumbs.thumb3d || saved.thumb3d || '',
      thumb2d: thumbs.thumb2d || saved.thumb2d || '',
      reason,
    }).catch(() => {});
  }
  return saved;
}

export async function loadAutoSaveSnapshot() {
  return loadProjectFromDb(AUTOSAVE_ID);
}

export async function listRecentGalleryProjects(limit = 6) {
  try {
    const all = await listProjectsFromDb();
    return all.filter((r) => (r.elementCount || r.data?.elements?.length || 0) > 0).slice(0, limit);
  } catch {
    return [];
  }
}
