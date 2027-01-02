/**
 * PR4Y Enterprise — GitHub & Local GLB Asset Upgrader
 * Automatically discovers GLB models from:
 *   1. Local plugin manifest: /enterprise/manifest.json (public/enterprise/models/)
 *   2. Public GitHub repository: roryrockinland/3D-PR4Y (branch: main)
 *      folders: public/models/doors, windows, furniture, sanitair
 *      (also safely checks PascalCase aliases Door / Window if lowercase folder is empty).
 * Automatically upgrades loaded GLB materials to PR4Y Enterprise PBR / Physical Glass standards
 * and fits the model bounding box 1:1 to element [w, h, d] without modifying RAB or coordinates.
 */
import * as THREE from 'three';
import {
  createEnhancedGltfLoader,
  enhanceEmbeddedPbrMaterial,
  ensureGlbGeometryIntegrity,
} from '../utils/glbMeshIntegrity';
import {
  CATALOG_REPO,
  CATALOG_BRANCH,
  CATEGORY_FOLDER_MAP,
  fetchPublicGithubCategoryModels,
  buildRawGithubUrl,
} from '../utils/githubModelCatalog';
import { enterpriseRegistry } from './sceneRegistry';

const glbSceneCache = new Map();
const glbPromiseCache = new Map();

const ALT_GITHUB_FOLDERS = {
  door: ['public/models/Door', 'Public/Models/Door'],
  window: ['public/models/Window', 'Public/Models/Window'],
  furniture: ['public/models/Furniture', 'Public/Models/Furniture'],
  sanitair: ['public/models/Sanitair', 'Public/Models/Sanitair'],
};

async function fetchAltFolderModels(category) {
  const candidates = ALT_GITHUB_FOLDERS[category] || [];
  for (const folder of candidates) {
    try {
      const apiUrl = `https://api.github.com/repos/${CATALOG_REPO}/contents/${folder}?ref=${CATALOG_BRANCH}`;
      const res = await fetch(apiUrl, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) continue;
      const entries = await res.json();
      if (!Array.isArray(entries)) continue;
      const items = entries
        .filter((e) => e.type === 'file' && typeof e.name === 'string' && /\.glb$/i.test(e.name))
        .map((e) => ({
          id: `github:${CATALOG_REPO}:${CATALOG_BRANCH}:${folder}/${e.name}`,
          name: e.name.replace(/\.glb$/i, '').replace(/[-_]+/g, ' '),
          fileName: e.name,
          relPath: `${folder}/${e.name}`,
          category,
          sizeBytes: Number(e.size) || 0,
          downloadUrl: buildRawGithubUrl(CATALOG_REPO, CATALOG_BRANCH, `${folder}/${e.name}`),
        }));
      if (items.length > 0) return items;
    } catch {
      // Continue gracefully if rate-limited or offline
    }
  }
  return [];
}

/**
 * Scans both local Enterprise manifest and public GitHub repository folders.
 * Returns normalized catalog summary by category (never throws).
 */
export async function scanEnterpriseGlbSources() {
  const result = {
    repo: CATALOG_REPO,
    branch: CATALOG_BRANCH,
    door: [],
    window: [],
    furniture: [],
    sanitair: [],
    total: 0,
    checkedAt: Date.now(),
    message: '',
  };

  // 1. Check local /enterprise/manifest.json first
  try {
    const manifest = await enterpriseRegistry.loadManifestOnce();
    if (manifest?.models && typeof manifest.models === 'object') {
      for (const cat of Object.keys(CATEGORY_FOLDER_MAP)) {
        const list = manifest.models[cat];
        if (Array.isArray(list)) {
          for (const item of list) {
            if (typeof item === 'string') {
              result[cat].push({
                id: `local:${cat}:${item}`,
                name: item.split('/').pop().replace(/\.glb$/i, '').replace(/[-_]+/g, ' '),
                fileName: item.split('/').pop(),
                category: cat,
                downloadUrl: item,
                source: 'local',
              });
            } else if (item?.url || item?.downloadUrl) {
              result[cat].push({ ...item, category: cat, downloadUrl: item.downloadUrl || item.url, source: 'local' });
            }
          }
        }
      }
    }
  } catch {
    // Ignore local manifest errors
  }

  // 2. Scan GitHub public repo folders (lowercase standard + PascalCase fallback)
  for (const cat of Object.keys(CATEGORY_FOLDER_MAP)) {
    try {
      const gh = await fetchPublicGithubCategoryModels(cat);
      if (gh?.items?.length) {
        result[cat].push(...gh.items.map((it) => ({ ...it, source: 'github' })));
      } else {
        const alt = await fetchAltFolderModels(cat);
        if (alt.length) result[cat].push(...alt.map((it) => ({ ...it, source: 'github' })));
      }
    } catch {
      // GitHub offline / rate limited — try alt silently then proceed
    }
  }

  result.total = result.door.length + result.window.length + result.furniture.length + result.sanitair.length;
  result.message =
    result.total > 0
      ? `Ditemukan ${result.total} model GLB (Doors: ${result.door.length}, Windows: ${result.window.length}, Furniture: ${result.furniture.length}, Sanitair: ${result.sanitair.length}).`
      : `Belum ada file .glb di ${CATALOG_REPO} (public/models/*) atau public/enterprise/models/. Upload .glb Anda ke GitHub lalu klik Sync GLB.`;

  return result;
}

/**
 * Upgrades every material inside a loaded GLB scene to PR4Y Enterprise WebGL2 PBR quality.
 */
export function upgradeGlbMaterialsForEnterprise(root, maxAnisotropy = 8, preset = 'atelier_day') {
  const isTwilight = preset === 'twilight';
  const isClay = preset === 'studio_clay';

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const upgraded = srcMats.map((m) => {
      if (!m) return m;
      const matName = String(m.name || '').toLowerCase();
      const meshName = String(obj.name || '').toLowerCase();
      const isGlass =
        matName.includes('glass') ||
        matName.includes('kaca') ||
        meshName.includes('glass') ||
        meshName.includes('kaca') ||
        (m.transparent && (m.opacity ?? 1) < 0.82);

      if (isGlass) {
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(isTwilight ? '#2b3e57' : '#203347'),
          transparent: true,
          opacity: isTwilight ? 0.6 : 0.72,
          roughness: 0.03,
          metalness: 0.42,
          reflectivity: 1.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.025,
          envMapIntensity: 2.45,
          emissive: new THREE.Color(isTwilight ? '#ffb969' : '#000000'),
          emissiveIntensity: isTwilight ? 0.36 : 0,
        });
      }

      const cloned = m.clone();
      if (isClay) {
        cloned.map = null;
        cloned.color = new THREE.Color('#e8e4dc');
        cloned.roughness = 0.84;
        cloned.metalness = 0.04;
      } else {
        enhanceEmbeddedPbrMaterial(cloned, {
          maxAnisotropy: Math.min(16, maxAnisotropy),
          envMapIntensity: isTwilight ? 0.95 : 1.25,
        });
      }
      cloned.needsUpdate = true;
      return cloned;
    });

    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
  });
}

/**
 * Loads, caches, clones, fits to [w, h, d], verifies outward normals,
 * and upgrades a GLB model for Enterprise mode.
 */
export async function loadEnterpriseGlb(url, targetDims = [1, 2, 0.2], gl = null, preset = 'atelier_day', { uniformScale = false } = {}) {
  if (!url) return null;
  let baseScene = glbSceneCache.get(url);

  if (!baseScene) {
    let p = glbPromiseCache.get(url);
    if (!p) {
      const loader = createEnhancedGltfLoader();
      p = new Promise((resolve, reject) => {
        loader.load(
          url,
          (gltf) => {
            const sceneRoot = gltf.scene || gltf.scenes?.[0];
            if (sceneRoot) ensureGlbGeometryIntegrity(sceneRoot);
            glbSceneCache.set(url, sceneRoot);
            resolve(sceneRoot);
          },
          undefined,
          (err) => reject(err)
        );
      });
      glbPromiseCache.set(url, p);
    }
    try {
      baseScene = await p;
    } catch {
      glbPromiseCache.delete(url);
      return null;
    }
  }

  const clone = baseScene.clone(true);
  const maxAniso =
    gl && typeof gl.capabilities?.getMaxAnisotropy === 'function'
      ? gl.capabilities.getMaxAnisotropy()
      : 8;
  upgradeGlbMaterialsForEnterprise(clone, maxAniso, preset);

  // Auto-fit bounding box cleanly to element [w, h, d] centered at origin
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const [tw = 1, th = 2, td = 0.2] = targetDims;
  let sx = size.x > 0.001 ? tw / size.x : 1;
  let sy = size.y > 0.001 ? th / size.y : 1;
  let sz = size.z > 0.001 ? td / size.z : 1;
  if (uniformScale) {
    const u = Math.min(sx, sy, sz);
    sx = u;
    sy = u;
    sz = u;
  }
  clone.scale.set(sx, sy, sz);
  clone.position.set(-center.x * sx, -center.y * sy, -center.z * sz);

  const wrapper = new THREE.Group();
  wrapper.name = 'pr4y-enterprise-glb-fitted';
  wrapper.add(clone);
  return wrapper;
}
