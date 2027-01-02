import * as THREE from 'three';

/**
 * Global per-WebGLRenderer PMREM environment cache.
 * Compiles each studio/sky environment ONCE per session so switching
 * 3D Biasa <-> Pro <-> Enterprise takes 0 ms with zero shader stutter.
 */
const rendererCaches = new WeakMap();

function getCacheMap(gl) {
  let map = rendererCaches.get(gl);
  if (!map) {
    map = new Map();
    rendererCaches.set(gl, map);
  }
  return map;
}

export function getOrBuildPmremTexture(gl, key, buildSceneFn, sigma = 0.03) {
  if (!gl || !key || typeof buildSceneFn !== 'function') return null;
  const cache = getCacheMap(gl);
  if (cache.has(key)) {
    return cache.get(key).texture;
  }

  let pmrem = null;
  let built = null;
  try {
    pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    built = buildSceneFn();
    const envScene = built?.envScene || built;
    const rt = pmrem.fromScene(envScene, sigma);
    cache.set(key, rt);
    return rt.texture;
  } catch {
    return null;
  } finally {
    try {
      if (built && typeof built.dispose === 'function') built.dispose();
    } catch {
      // ignore
    }
    try {
      if (pmrem) pmrem.dispose();
    } catch {
      // ignore
    }
  }
}
