/**
 * Unified IndexedDB history store for AI Gambar (Before/After), Plan -> 3D, and Video -> 3D.
 * Zero dependencies, handles large base64 images cleanly beyond localStorage's 5 MB limit.
 */

const DB_NAME = 'pr4y_ai_media_history_v1';
const DB_VERSION = 1;
const STORE_NAME = 'records';

function openHistoryDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('kind', 'kind', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB.'));
  });
}

export async function listMediaHistory(limit = 60) {
  try {
    const db = await openHistoryDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? req.result : [];
        items.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
        resolve(items.slice(0, limit));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveMediaHistoryItem(item) {
  const record = {
    id: item.id || `${item.kind || 'media'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: item.kind || 'image', // 'image' | 'plan3d' | 'video3d'
    title: item.title || 'Hasil AI',
    prompt: item.prompt || '',
    sourceLabel: item.sourceLabel || '',
    model: item.model || '',
    beforeDataUrl: item.beforeDataUrl || null,
    afterDataUrl: item.afterDataUrl || null,
    previewDataUrl: item.previewDataUrl || item.afterDataUrl || item.beforeDataUrl || null,
    videoUrl: item.videoUrl || null,
    driveUploaded: Boolean(item.driveUploaded),
    driveUrl: item.driveUrl || null,
    driveMessage: item.driveMessage || null,
    elementCount: Number(item.elementCount || 0),
    levelCount: Number(item.levelCount || 0),
    payload: item.payload || null,
    createdAt: Number(item.createdAt || Date.now()),
  };
  try {
    const db = await openHistoryDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pr4y-media-history-changed'));
    }
    return record;
  } catch {
    return record;
  }
}

export async function updateMediaHistoryItem(id, patch) {
  if (!id) return null;
  try {
    const db = await openHistoryDb();
    const existing = await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (!existing) return null;
    const updated = { ...existing, ...patch, id };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pr4y-media-history-changed'));
    }
    return updated;
  } catch {
    return null;
  }
}

export async function deleteMediaHistoryItem(id) {
  if (!id) return;
  try {
    const db = await openHistoryDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pr4y-media-history-changed'));
    }
  } catch {
    // ignore
  }
}
