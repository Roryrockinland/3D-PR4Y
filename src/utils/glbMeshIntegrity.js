/**
 * Shared GLB integrity, Draco decoding, outward normal verification,
 * smooth shading, and embedded PBR material preservation utility.
 * Used across ALL rendering modes: 3D Biasa (standard), Pro (cinema_vray), and Enterprise.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
let sharedDraco = null;

export function createEnhancedGltfLoader() {
  const loader = new GLTFLoader();
  loader.setCrossOrigin('anonymous');
  try {
    if (!sharedDraco) {
      sharedDraco = new DRACOLoader();
      sharedDraco.setDecoderPath(DRACO_DECODER_URL);
    }
    loader.setDRACOLoader(sharedDraco);
  } catch {
    // Fallback gracefully if Draco isn't available offline
  }
  return loader;
}

/**
 * Checks signed volume of a closed triangle mesh: sum(v0 · (v1 × v2)) / 6.
 * If negative (inverted winding), flips triangle indices [0, 2, 1] and recomputes normals
 * so walls, curved shells, and hollows never look see-through or inside-out.
 */
export function computeSignedVolume(geometry) {
  const pos = geometry?.attributes?.position;
  if (!pos) return 0;
  const idx = geometry.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  if (triCount <= 0 || triCount > 120000) return 0; // Skip empty or ultra-heavy meshes

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let vol = 0;

  for (let i = 0; i < triCount; i++) {
    const a = idx ? idx.getX(i * 3) : i * 3;
    const b = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
    const c = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
    v0.fromBufferAttribute(pos, a);
    v1.fromBufferAttribute(pos, b);
    v2.fromBufferAttribute(pos, c);
    cross.crossVectors(v1, v2);
    vol += v0.dot(cross) / 6;
  }
  return vol;
}

function flipGeometryWinding(geometry) {
  if (!geometry) return;
  if (geometry.index) {
    const arr = geometry.index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    geometry.index.needsUpdate = true;
  } else {
    for (const key of Object.keys(geometry.attributes)) {
      const attr = geometry.attributes[key];
      const itemSize = attr.itemSize;
      const arr = attr.array;
      for (let i = 0; i < attr.count; i += 3) {
        const bStart = (i + 1) * itemSize;
        const cStart = (i + 2) * itemSize;
        for (let k = 0; k < itemSize; k++) {
          const tmp = arr[bStart + k];
          arr[bStart + k] = arr[cStart + k];
          arr[cStart + k] = tmp;
        }
      }
      attr.needsUpdate = true;
    }
  }
  geometry.computeVertexNormals();
}

/**
 * Checks whether a triangle mesh is closed/watertight (every undirected edge
 * shared by exactly 2 triangles). Prevents auto-flipping open shells such as
 * curtains, lampshades, rugs, or cushions whose signed volume is arbitrary.
 */
function isClosedWatertightMesh(geometry) {
  const pos = geometry?.attributes?.position;
  if (!pos) return false;
  const idx = geometry.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  if (triCount < 4 || triCount > 60000) return false;

  const edgeCounts = new Map();
  const keyFor = (u, v) => (u < v ? `${u}_${v}` : `${v}_${u}`);
  for (let i = 0; i < triCount; i++) {
    const a = idx ? idx.getX(i * 3) : i * 3;
    const b = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
    const c = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const k = keyFor(u, v);
      const next = (edgeCounts.get(k) || 0) + 1;
      if (next > 2) return false;
      edgeCounts.set(k, next);
    }
  }
  for (const count of edgeCounts.values()) {
    if (count !== 2) return false;
  }
  return true;
}

/**
 * Ensures loaded GLB geometries keep smooth curved normals, solid outward winding,
 * and clean bounding volumes.
 */
export function ensureGlbGeometryIntegrity(root) {
  if (!root) return root;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry;

    // 1. Recompute missing normals so curved geometry is never flat/blocky
    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }

    // 2. Verify signed volume ONLY on closed watertight meshes and fix inverted winding
    if (isClosedWatertightMesh(geo)) {
      const signedVol = computeSignedVolume(geo);
      if (signedVol < -1e-6) {
        flipGeometryWinding(geo);
      }
    }

    // 3. Ensure smooth AO attribute mapping for embedded metallicRoughness/AO textures
    if (geo.attributes.uv && !geo.attributes.uv1) {
      // Three.js r151+ uses uv1 for aoMap by default; alias only when needed
      // to keep embedded AO intact without duplicating memory unnecessarily.
      geo.setAttribute('uv1', geo.attributes.uv);
    }
  });
  return root;
}

/**
 * Enhances texture sampling & preserves embedded PBR maps faithfully
 * (exact albedo, tangent-space normal, roughness, metalness, AO, emissive)
 * without altering original geometry, colors, roughness, or side mode.
 */
export function enhanceEmbeddedPbrMaterial(
  material,
  { maxAnisotropy = 8, envMapIntensity = 1.1, preserveOriginal = true } = {}
) {
  if (!material) return material;

  const setMapProps = (tex, isSrgb = false) => {
    if (!tex) return;
    const targetSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if ('colorSpace' in tex && tex.colorSpace !== targetSpace) {
      tex.colorSpace = targetSpace;
      tex.needsUpdate = true;
    }
    if ('anisotropy' in tex) {
      const nextAniso = Math.min(16, Math.max(1, maxAnisotropy));
      if (tex.anisotropy !== nextAniso) {
        tex.anisotropy = nextAniso;
        tex.needsUpdate = true;
      }
    }
  };

  setMapProps(material.map, true);
  setMapProps(material.emissiveMap, true);
  setMapProps(material.normalMap, false);
  setMapProps(material.roughnessMap, false);
  setMapProps(material.metalnessMap, false);
  setMapProps(material.aoMap, false);

  // Preserve original shading/material properties faithfully unless explicitly overridden
  if (!preserveOriginal && 'flatShading' in material && material.flatShading) {
    material.flatShading = false;
    material.needsUpdate = true;
  }

  if ('envMapIntensity' in material && (material.envMapIntensity == null || material.envMapIntensity < 0.85)) {
    material.envMapIntensity = envMapIntensity;
  }

  return material;
}

// Lightweight registry so PropertiesPanel knows which loaded GLB elements have animation clips
// without mutating undo history or autosave state during loading.
const glbAnimRegistry = new Map();
const glbAnimListeners = new Set();

export function registerGlbAnimClips(elementId, clipNames = []) {
  if (!elementId) return;
  const list = Array.isArray(clipNames) ? clipNames.filter(Boolean) : [];
  const prev = glbAnimRegistry.get(elementId) || [];
  if (prev.length === list.length && prev.every((v, i) => v === list[i])) return;
  if (list.length > 0) {
    glbAnimRegistry.set(elementId, list);
  } else {
    glbAnimRegistry.delete(elementId);
  }
  glbAnimListeners.forEach((fn) => {
    try { fn(elementId, list); } catch {}
  });
}

export function getGlbAnimClips(elementId) {
  if (!elementId) return [];
  return glbAnimRegistry.get(elementId) || [];
}

export function subscribeGlbAnimClips(listener) {
  glbAnimListeners.add(listener);
  return () => glbAnimListeners.delete(listener);
}
