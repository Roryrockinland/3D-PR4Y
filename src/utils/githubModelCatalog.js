import { saveGlbAssetBuffer, loadGlbAssetBuffer } from './glbAssetDb';

export const CATALOG_REPO = 'roryrockinland/3D-PR4Y';
export const CATALOG_BRANCH = 'main';
export const CATEGORY_FOLDER_MAP = {
  door: 'public/models/doors',
  window: 'public/models/windows',
  furniture: 'public/models/furniture',
  sanitair: 'public/models/sanitair',
};
export const MAX_GLB_BYTES = 50 * 1024 * 1024;
const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';

const CONFIG_STORAGE_KEY = 'pr4y_github_glb_config';
const LEGACY_FOLDERS = { door: 'models/door', window: 'models/windows', furniture: 'models/furniture', sanitair: 'models/sanitair' };
export function loadGithubCatalogConfig() {
  const fallback = { repo: '', branch: 'main', token: '', proxyBaseUrl: '' };
  try {
    const saved = JSON.parse(window.localStorage.getItem(CONFIG_STORAGE_KEY) || '{}');
    return { repo: String(saved.repo || '').trim(), branch: String(saved.branch || 'main').trim() || 'main', token: String(saved.token || '').trim(), proxyBaseUrl: String(saved.proxyBaseUrl || '').trim() };
  } catch { return fallback; }
}
export function saveGithubCatalogConfig(cfg) {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify({ repo: String(cfg?.repo || '').trim(), branch: String(cfg?.branch || 'main').trim() || 'main', token: String(cfg?.token || '').trim(), proxyBaseUrl: String(cfg?.proxyBaseUrl || '').trim() }));
  } catch { /* Storage may be unavailable. */ }
}

function safePath(path) {
  const parts = String(path || '').split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || /[\\?#\u0000-\u001f]/.test(part))) throw new Error('Path katalog tidak valid.');
  return parts.map(encodeURIComponent).join('/');
}
export function buildRawGithubUrl(repo, branch, path) {
  const cleanRepo = String(repo || '').replace(/^https?:\/\/github\.com\//i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(cleanRepo)) throw new Error('Repository tidak valid.');
  return `${RAW}/${cleanRepo}/${encodeURIComponent(branch || 'main')}/${safePath(path)}`;
}
export function buildJsDelivrUrl(repo, branch, path) {
  const cleanRepo = String(repo || '').replace(/^https?:\/\/github\.com\//i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(cleanRepo)) throw new Error('Repository tidak valid.');
  return `https://cdn.jsdelivr.net/gh/${cleanRepo}@${encodeURIComponent(branch || 'main')}/${safePath(path)}`;
}

export async function fetchPublicGithubCategoryModels(category = 'door') {
  const folder = CATEGORY_FOLDER_MAP[category];
  if (!folder) throw new Error('Kategori katalog tidak dikenal.');

  // 1. Utamakan manifest statis public/models/catalog.json via raw.githubusercontent.com (bebas rate limit 60/jam API)
  try {
    const manifestUrl = buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, 'public/models/catalog.json');
    const mRes = await fetch(manifestUrl, { cache: 'no-cache' });
    if (mRes.ok) {
      const manifest = await mRes.json();
      const rawList = manifest?.categories?.[category];
      if (Array.isArray(rawList)) {
        const items = rawList
          .filter((e) => e && typeof e.fileName === 'string' && /\.glb$/i.test(e.fileName) && !/[\\/]/.test(e.fileName))
          .map((e) => {
            const relPath = `${folder}/${e.fileName}`;
            const toRaw = (p) => (p && typeof p === 'string' && p.startsWith('public/models/') ? buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, p) : '');
            return {
              id: `github:${CATALOG_REPO}:${CATALOG_BRANCH}:${relPath}:${e.sha || e.sizeBytes || ''}`,
              name: e.name || e.fileName.replace(/\.glb$/i, '').replace(/[-_]+/g, ' '),
              fileName: e.fileName,
              relPath,
              category,
              sizeBytes: Number(e.sizeBytes) || 0,
              sha: e.sha || '',
              downloadUrl: buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, relPath),
              preview2d: toRaw(e.preview2d),
              preview3d: toRaw(e.preview3d),
            };
          });
        return {
          items,
          source: 'github-manifest',
          message: items.length ? `${items.length} model tersedia.` : 'Belum ada model GLB di kategori ini.',
        };
      }
    }
  } catch {
    // Fallback ke GitHub REST API jika catalog.json belum tersedia di branch
  }

  // 2. Fallback: GitHub REST API (terbatas 60 req/jam per IP tanpa token)
  const url = `${API}/repos/${CATALOG_REPO}/contents/${safePath(folder)}?ref=${CATALOG_BRANCH}`;
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' }, redirect: 'error' });
  if (res.status === 404) return { items: [], source: 'github', message: `Repository atau folder ${folder} tidak tersedia secara publik pada cabang ${CATALOG_BRANCH}.` };
  if (!res.ok) throw new Error(`Katalog tidak dapat dibaca (HTTP ${res.status}); coba lagi nanti.`);
  const entries = await res.json();
  if (!Array.isArray(entries)) throw new Error('Respons katalog tidak valid.');
  const files = new Set(entries.filter((e) => e.type === 'file' && typeof e.name === 'string').map((e) => e.name));
  const imageFor = (stem, mode) => {
    const name = ['png', 'jpg', 'jpeg', 'webp'].map((ext) => `${stem}.${mode}.${ext}`).find((candidate) => files.has(candidate));
    return name ? buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, `${folder}/${name}`) : '';
  };
  const items = entries.filter((e) => e.type === 'file' && typeof e.name === 'string' && /\.glb$/i.test(e.name) && !/[\\/]/.test(e.name)).map((e) => {
    const stem = e.name.replace(/\.glb$/i, '');
    const relPath = `${folder}/${e.name}`;
    return {
      id: `github:${CATALOG_REPO}:${CATALOG_BRANCH}:${relPath}:${e.sha || ''}`,
      name: stem.replace(/[-_]+/g, ' '), fileName: e.name, relPath, category,
      sizeBytes: Number(e.size) || 0, sha: e.sha || '',
      downloadUrl: buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, relPath),
      preview2d: imageFor(stem, '2d'), preview3d: imageFor(stem, '3d'),
    };
  });
  return { items, source: 'github', message: items.length ? `${items.length} model tersedia.` : 'Belum ada model GLB di kategori ini.' };
}

export async function downloadAndCachePublicGithubModel(item, onProgress) {
  const folder = CATEGORY_FOLDER_MAP[item?.category];
  if (!folder || typeof item.fileName !== 'string' || !/\.glb$/i.test(item.fileName) || /[\\/]/.test(item.fileName) || item.relPath !== `${folder}/${item.fileName}`) throw new Error('Model katalog tidak valid.');
  const url = buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, item.relPath);
  if (item.downloadUrl !== url || new URL(url).hostname !== 'raw.githubusercontent.com') throw new Error('Host unduhan tidak valid.');
  if (item.sizeBytes > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
  const cached = await loadGlbAssetBuffer(item.id);
  if (cached) return { id: item.id, name: item.name, remoteUrl: url };
  const res = await fetch(url, { redirect: 'error' });
  if (!res.ok) throw new Error(`Gagal mengunduh model (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || item.sizeBytes || 0;
  if (total > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
  if (!res.body?.getReader) throw new Error('Browser tidak mendukung unduhan terbatas.');
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
      chunks.push(value);
      onProgress?.(total ? Math.min(99, Math.round(received / total * 100)) : 0, received, total);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (received < 12 || new DataView(bytes.buffer).getUint32(0, true) !== 0x46546c67 || new DataView(bytes.buffer).getUint32(4, true) !== 2 || new DataView(bytes.buffer).getUint32(8, true) !== received) throw new Error('File bukan GLB 2.0 yang valid.');
  const result = await saveGlbAssetBuffer({ id: item.id, name: item.name, fileName: item.fileName, category: item.category, source: 'github', remoteUrl: url, buffer: bytes.buffer });
  onProgress?.(100, received, received);
  return result;
}

export async function fetchGithubCategoryModels(category = 'door', configOverride = null) {
  const cfg = configOverride || loadGithubCatalogConfig();
  const repo = String(cfg.repo || '').replace(/^https?:\/\/github\.com\//i, '').replace(/^\/+|\/+$/g, '');
  if (!repo) return { items: [], source: 'unconfigured', message: 'Isi "username/nama-repo" GitHub terlebih dahulu.' };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Repository tidak valid.');
  const branch = cfg.branch || 'main';
  const folder = LEGACY_FOLDERS[category] || `models/${category}`;
  safePath(folder);
  const proxy = String(cfg.proxyBaseUrl || '').replace(/\/+$/, '');
  if (proxy && !/^https?:$/.test(new URL(proxy).protocol)) throw new Error('Proxy tidak valid.');
  const headers = { Accept: 'application/vnd.github+json' };
  if (cfg.token && !proxy) headers.Authorization = `Bearer ${cfg.token}`;
  let meta = {};
  try {
    const metaUrl = proxy ? `${proxy}/catalog.json` : cfg.token ? `${API}/repos/${repo}/contents/catalog.json?ref=${encodeURIComponent(branch)}` : buildJsDelivrUrl(repo, branch, 'catalog.json');
    const response = await fetch(metaUrl, cfg.token && !proxy ? { headers, redirect: 'error' } : { redirect: 'error' });
    if (response.ok) {
      const data = await response.json();
      const obj = data?.content ? JSON.parse(atob(data.content.replace(/\s/g, ''))) : data;
      for (const entry of (Array.isArray(obj) ? obj : obj?.models || [])) {
        if (entry.path) meta[entry.path.replace(/^\/+/, '')] = entry;
        if (entry.file) meta[entry.file] = entry;
      }
    }
  } catch { /* Optional manifest. */ }
  const listUrl = proxy ? `${proxy}/list?folder=${encodeURIComponent(folder)}` : `${API}/repos/${repo}/contents/${safePath(folder)}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(listUrl, { headers: proxy ? {} : headers, redirect: 'error' });
  if (!res.ok) throw new Error(`Folder "${folder}" tidak dapat dibaca (HTTP ${res.status}).`);
  const entries = await res.json();
  if (!Array.isArray(entries)) return { items: [], source: 'github', message: 'Folder kosong.' };
  const items = entries.filter((it) => it?.type === 'file' && /\.(glb|gltf)$/i.test(it.name || '') && !/[\\/]/.test(it.name)).map((it) => {
    const relPath = `${folder}/${it.name}`;
    const extra = meta[relPath] || meta[it.name] || {};
    const downloadUrl = proxy ? `${proxy}/raw/${safePath(relPath)}` : cfg.token ? buildRawGithubUrl(repo, branch, relPath) : buildJsDelivrUrl(repo, branch, relPath);
    return { id: `gh-${repo.replace(/[^a-z0-9]+/gi, '-')}-${relPath.replace(/[^a-z0-9]+/gi, '-')}`, name: extra.name || it.name.replace(/\.(glb|gltf)$/i, '').replace(/[-_]+/g, ' '), fileName: it.name, relPath, category, sizeBytes: Number(it.size || extra.sizeBytes || 0), price: Number(extra.price || 0), dimensions: Array.isArray(extra.dimensions) ? extra.dimensions : null, downloadUrl, sha: it.sha || '' };
  });
  return { items, source: 'github', message: `${items.length} model ditemukan di /${folder}` };
}

export async function downloadAndCacheGithubModel(item, onProgress, configOverride = null) {
  const cfg = configOverride || loadGithubCatalogConfig();
  const url = new URL(item.downloadUrl);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('URL unduhan tidak valid.');
  const headers = {};
  if (cfg.token && !cfg.proxyBaseUrl && url.protocol === 'https:' && url.hostname === 'raw.githubusercontent.com' && !url.port && !url.username && !url.password) headers.Authorization = `Bearer ${cfg.token}`;
  if (Number(item.sizeBytes) > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
  const res = await fetch(url.href, { headers, redirect: 'error' });
  if (!res.ok) throw new Error(`Gagal mengunduh model (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || Number(item.sizeBytes) || 0;
  if (total > MAX_GLB_BYTES || !res.body?.getReader) throw new Error('Unduhan tidak didukung atau melebihi batas 50 MB.');
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
      chunks.push(value);
      onProgress?.(total ? Math.min(99, Math.round(received / total * 100)) : 0, received, total);
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const result = await saveGlbAssetBuffer({ id: item.id, name: item.name, fileName: item.fileName, category: item.category, source: 'github', remoteUrl: item.downloadUrl, buffer: bytes.buffer });
  onProgress?.(100, received, received);
  return result;
}
