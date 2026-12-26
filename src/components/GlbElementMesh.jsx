import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { loadGlbAssetBuffer } from '../utils/glbAssetDb';

const parsedGlbCache = new Map();
const pendingGlbPromises = new Map();

function createLoader() {
  const loader = new GLTFLoader();
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);
  } catch {
    // Tetap dukung GLB standar tanpa Draco
  }
  return loader;
}

async function resolveGlbScene(cacheKey, { customGlbId, customGlbUrl, modelFormat = 'glb' }) {
  if (parsedGlbCache.has(cacheKey)) return parsedGlbCache.get(cacheKey);
  if (pendingGlbPromises.has(cacheKey)) return pendingGlbPromises.get(cacheKey);

  const isObj = modelFormat === 'obj' || /\.obj($|\?)/i.test(String(customGlbUrl || ''));
  const job = (async () => {
    const loader = createLoader();

    if (customGlbId) {
      const buffer = await loadGlbAssetBuffer(customGlbId).catch(() => null);
      if (buffer) {
        if (isObj) {
          const text = new TextDecoder().decode(buffer);
          const objRoot = new OBJLoader().parse(text);
          if (objRoot) {
            parsedGlbCache.set(cacheKey, objRoot);
            return objRoot;
          }
        } else {
          const gltf = await new Promise((resolve, reject) => {
            loader.parse(buffer.slice(0), '', resolve, reject);
          });
          const root = gltf.scene || gltf.scenes?.[0];
          if (root) {
            parsedGlbCache.set(cacheKey, root);
            return root;
          }
        }
      }
    }

    if (customGlbUrl) {
      if (isObj) {
        const res = await fetch(customGlbUrl);
        const text = await res.text();
        const objRoot = new OBJLoader().parse(text);
        if (!objRoot) throw new Error('Scene OBJ kosong.');
        parsedGlbCache.set(cacheKey, objRoot);
        return objRoot;
      }
      const gltf = await new Promise((resolve, reject) => {
        loader.load(customGlbUrl, resolve, undefined, reject);
      });
      const root = gltf.scene || gltf.scenes?.[0];
      if (!root) throw new Error('Scene GLB kosong.');
      parsedGlbCache.set(cacheKey, root);
      return root;
    }

    throw new Error('Aset GLB/OBJ tidak ditemukan di cache maupun URL.');
  })();

  pendingGlbPromises.set(cacheKey, job);
  try {
    return await job;
  } finally {
    pendingGlbPromises.delete(cacheKey);
  }
}

export default function GlbElementMesh({
  element,
  isSelected = false,
  isXray = false,
  isWireframe = false,
  clippingPlanes = [],
  fallback = null,
}) {
  const [templateScene, setTemplateScene] = useState(null);
  const [failed, setFailed] = useState(false);

  const [w, h, d] = element.dimensions || [1.0, 2.1, 0.24];
  const customGlbId = element.customGlbId || '';
  const customGlbUrl = element.customGlbUrl || '';
  const modelFormat = element.modelFormat || 'glb';
  const glbRotYDeg = Number(element.glbRotYDeg || 0);
  const glbScaleZ = Math.max(0.2, Math.min(3.0, Number(element.glbScaleZ ?? 1.0)));
  const glbOffsetZ = Number(element.glbOffsetZ || 0);
  const isOpening = element.type === 'door' || element.type === 'window';
  const cacheKey = (customGlbId ? 'id:' + customGlbId : 'url:' + customGlbUrl) + ':' + modelFormat;

  useEffect(() => {
    let mounted = true;
    setFailed(false);
    if (!customGlbId && !customGlbUrl) {
      setTemplateScene(null);
      return undefined;
    }
    resolveGlbScene(cacheKey, { customGlbId, customGlbUrl, modelFormat })
      .then((sceneObj) => {
        if (mounted) setTemplateScene(sceneObj);
      })
      .catch(() => {
        if (mounted) {
          setFailed(true);
          setTemplateScene(null);
        }
      });
    return () => {
      mounted = false;
    };
  }, [cacheKey, customGlbId, customGlbUrl]);

  const fittedGroup = useMemo(() => {
    if (!templateScene) return null;
    const wrapper = new THREE.Group();
    const rotPivot = new THREE.Group();
    const cloned = templateScene.clone(true);

    rotPivot.rotation.y = (glbRotYDeg * Math.PI) / 180;
    rotPivot.add(cloned);
    rotPivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rotPivot);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const safeX = Math.max(0.001, size.x);
    const safeY = Math.max(0.001, size.y);
    const safeZ = Math.max(0.001, size.z);

    const sx = w / safeX;
    const sy = h / safeY;
    let sz;
    if (isOpening) {
      const naturalZ = safeZ * Math.min(sx, sy);
      const targetZ = Math.min(Math.max(d, 0.24), Math.max(0.06, naturalZ));
      sz = (targetZ / safeZ) * glbScaleZ;
    } else {
      sz = (d / safeZ) * glbScaleZ;
    }

    rotPivot.position.set(-center.x * sx, -center.y * sy, -center.z * sz + glbOffsetZ);
    rotPivot.scale.set(sx, sy, sz);

    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = !isXray;
      obj.receiveShadow = !isXray;
      const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = srcMats.map((m) => {
        const mat = m && typeof m.clone === 'function'
          ? m.clone()
          : new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.55 });
        mat.wireframe = Boolean(isWireframe);
        mat.clippingPlanes = clippingPlanes || [];
        if (isXray) {
          mat.transparent = true;
          mat.opacity = 0.35;
          mat.depthWrite = false;
        }
        if (isSelected && mat.emissive) {
          mat.emissive.set('#0284c7');
          mat.emissiveIntensity = 0.25;
        }
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    wrapper.add(rotPivot);
    return wrapper;
  }, [templateScene, w, h, d, isOpening, glbRotYDeg, glbScaleZ, glbOffsetZ, isSelected, isXray, isWireframe, clippingPlanes]);

  useEffect(() => {
    return () => {
      if (!fittedGroup) return;
      fittedGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
      });
    };
  }, [fittedGroup]);

  if (failed && fallback) return fallback;

  if (!fittedGroup) {
    return (
      fallback || (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, Math.min(d, 0.14)]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.35} clippingPlanes={clippingPlanes} />
        </mesh>
      )
    );
  }

  return <primitive object={fittedGroup} />;
}
