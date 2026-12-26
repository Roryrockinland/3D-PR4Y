/**
 * Penyimpanan Lokal & Cache Aset 3D .GLB (IndexedDB: PR4Y_GLB_ASSETS)
 * Menyimpan file .GLB unggahan lokal maupun hasil unduhan dari GitHub/jsDelivr CDN
 * agar pemakaian berikutnya instan 0 detik dan aman dipakai saat offline.
 */

const DB_NAME = 'PR4Y_GLB_ASSETS';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

function openGlbDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Browser tidak mendukung IndexedDB untuk cache GLB.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka database PR4Y_GLB_ASSETS.'));
  });
}

export async function saveGlbAssetBuffer({ id, name, fileName, category = 'door', format = 'glb', source = 'local', remoteUrl = '', buffer }) {
  if (!buffer || !(buffer instanceof ArrayBuffer)) {
    throw new Error('Buffer file model 3D tidak valid.');
  }
  const extMatch = String(fileName || '').toLowerCase().match(/\.(glb|gltf|obj)$/);
  const safeFormat = format || (extMatch ? extMatch[1] : 'glb');
  const safeId = id || ('glb-' + category + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6));
  const record = {
    id: safeId,
    name: name || String(fileName || 'Model 3D').replace(/\.(glb|gltf|obj)$/i, ''),
    fileName: fileName || `${safeId}.${safeFormat}`,
    category,
    format: safeFormat,
    source,
    remoteUrl,
    sizeBytes: buffer.byteLength,
    createdAt: new Date().toISOString(),
    buffer,
  };

  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      const { buffer: _b, ...meta } = record;
      resolve(meta);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menyimpan aset .GLB ke IndexedDB.'));
    };
  });
}

export async function saveGlbAssetFile(file, category = 'door') {
  if (!file) throw new Error('File model 3D tidak valid.');
  const buffer = await file.arrayBuffer();
  const extMatch = String(file.name || '').toLowerCase().match(/\.(glb|gltf|obj)$/);
  return saveGlbAssetBuffer({
    name: file.name.replace(/\.(glb|gltf|obj)$/i, ''),
    fileName: file.name,
    category,
    format: extMatch ? extMatch[1] : 'glb',
    source: 'local',
    buffer,
  });
}

export async function listGlbAssets(category = null) {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result || [])
        .filter((r) => !category || r.category === category)
        .map(({ buffer: _b, ...meta }) => meta)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Gagal membaca daftar aset .GLB.'));
    };
  });
}

export async function loadGlbAssetBuffer(id) {
  if (!id) return null;
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result?.buffer || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Gagal memuat buffer .GLB.'));
    };
  });
}

export async function deleteGlbAsset(id) {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menghapus aset .GLB.'));
    };
  });
}

export async function clearAllGlbCache() {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal membersihkan cache GLB.'));
    };
  });
}

export async function getGlbCacheStats() {
  const all = await listGlbAssets(null);
  const totalBytes = all.reduce((s, r) => s + (Number(r.sizeBytes) || 0), 0);
  return { count: all.length, totalBytes };
}
