import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { loadGlbAssetBuffer } from '../utils/glbAssetDb';
import {
  createEnhancedGltfLoader,
  enhanceEmbeddedPbrMaterial,
  ensureGlbGeometryIntegrity,
  registerGlbAnimClips,
} from '../utils/glbMeshIntegrity';
import {
  analyzeGlbWallClearProfile,
  buildTopGapInfillBox,
} from '../utils/glbWallFit';

const parsedGlbCache = new Map();
const pendingGlbPromises = new Map();

async function resolveGlbBundle(cacheKey, { customGlbId, customGlbUrl, modelFormat = 'glb' }) {
  if (parsedGlbCache.has(cacheKey)) return parsedGlbCache.get(cacheKey);
  if (pendingGlbPromises.has(cacheKey)) return pendingGlbPromises.get(cacheKey);

  const isObj = modelFormat === 'obj' || /\.obj($|\?)/i.test(String(customGlbUrl || ''));
  const job = (async () => {
    const loader = createEnhancedGltfLoader();

    if (customGlbId) {
      const buffer = await loadGlbAssetBuffer(customGlbId).catch(() => null);
      if (buffer) {
        if (isObj) {
          const text = new TextDecoder().decode(buffer);
          const objRoot = new OBJLoader().parse(text);
          if (objRoot) {
            ensureGlbGeometryIntegrity(objRoot);
            const bundle = { scene: objRoot, animations: [] };
            parsedGlbCache.set(cacheKey, bundle);
            return bundle;
          }
        } else {
          const gltf = await new Promise((resolve, reject) => {
            loader.parse(buffer.slice(0), '', resolve, reject);
          });
          const root = gltf.scene || gltf.scenes?.[0];
          if (root) {
            ensureGlbGeometryIntegrity(root);
            const bundle = { scene: root, animations: gltf.animations || [] };
            parsedGlbCache.set(cacheKey, bundle);
            return bundle;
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
        ensureGlbGeometryIntegrity(objRoot);
        const bundle = { scene: objRoot, animations: [] };
        parsedGlbCache.set(cacheKey, bundle);
        return bundle;
      }
      const gltf = await new Promise((resolve, reject) => {
        loader.load(customGlbUrl, resolve, undefined, reject);
      });
      const root = gltf.scene || gltf.scenes?.[0];
      if (!root) throw new Error('Scene GLB kosong.');
      ensureGlbGeometryIntegrity(root);
      const bundle = { scene: root, animations: gltf.animations || [] };
      parsedGlbCache.set(cacheKey, bundle);
      return bundle;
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
  wallThickness = null,
  wallColor = '#e2e8f0',
  wallRoughness = 0.72,
  wallMetalness = 0.04,
}) {
  const [bundle, setBundle] = useState(null);
  const [failed, setFailed] = useState(false);
  const mixerRef = useRef(null);
  const actionsRef = useRef([]);
  const clipsRef = useRef([]);

  const [w, h, d] = element.dimensions || [1.0, 2.1, 0.24];
  const customGlbId = element.customGlbId || '';
  const customGlbUrl = element.customGlbUrl || '';
  const modelFormat = element.modelFormat || 'glb';
  const glbRotYDeg = Number(element.glbRotYDeg || 0);
  const glbScaleZ = Math.max(0.2, Math.min(3.0, Number(element.glbScaleZ ?? 1.0)));
  const glbOffsetZ = Number(element.glbOffsetZ || 0);
  const isOpening = element.type === 'door' || element.type === 'window';
  const cacheKey = (customGlbId ? 'id:' + customGlbId : 'url:' + customGlbUrl) + ':' + modelFormat;

  const glbAnimPlaying = Boolean(element.glbAnimPlaying);
  const glbAnimIndex = element.glbAnimIndex ?? 0;
  const glbAnimResetToken = element.glbAnimResetToken ?? 0;
  const glbAnimSpeed = Number(element.glbAnimSpeed) || 1;
  const openRatio = typeof element.openRatio === 'number' ? element.openRatio : null;
  const swingDirection = element.swingDirection || 'outward';

  const playingRef = useRef(false);
  playingRef.current = glbAnimPlaying;
  const speedRef = useRef(1);
  speedRef.current = glbAnimSpeed;

  useFrame((_, delta) => {
    if (mixerRef.current && playingRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05) * speedRef.current);
    }
  });

  useEffect(() => {
    let mounted = true;
    setFailed(false);
    if (!customGlbId && !customGlbUrl) {
      setBundle(null);
      return undefined;
    }
    resolveGlbBundle(cacheKey, { customGlbId, customGlbUrl, modelFormat })
      .then((resBundle) => {
        if (mounted) setBundle(resBundle);
      })
      .catch(() => {
        if (mounted) {
          setFailed(true);
          setBundle(null);
        }
      });
    return () => {
      mounted = false;
    };
  }, [cacheKey, customGlbId, customGlbUrl, modelFormat]);

  const isDoor = element.type === 'door';
  const inwardDeg = (isDoor || isOpening) && swingDirection === 'inward' ? 180 : 0;

  const fittedGroup = useMemo(() => {
    if (!bundle?.scene) return null;
    const wrapper = new THREE.Group();
    const rotPivot = new THREE.Group();
    const cloned = bundle.scene.clone(true);

    // Putar 180° tepat di poros tengah kusen saat opsi "Buka ke Dalam" aktif
    rotPivot.rotation.y = ((glbRotYDeg + inwardDeg) * Math.PI) / 180;
    rotPivot.add(cloned);
    rotPivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rotPivot);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const safeX = Math.max(0.001, size.x);
    const safeY = Math.max(0.001, size.y);
    const safeZ = Math.max(0.001, size.z);

    let sx;
    let sy;
    let sz;
    let alignCenterZ = center.z;

    if (isOpening) {
      // Detect true kusen/frame Z-bounds ignoring small protruding handles/knobs
      let coreMinZ = Infinity;
      let coreMaxZ = -Infinity;
      const tmpBox = new THREE.Box3();
      const tmpSize = new THREE.Vector3();
      let matchedCore = false;

      rotPivot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        tmpBox.setFromObject(obj);
        if (tmpBox.isEmpty()) return;
        tmpBox.getSize(tmpSize);
        const spansMainHeight = tmpSize.y >= safeY * 0.45;
        const spansMainWidth = tmpSize.x >= safeX * 0.45;
        if (spansMainHeight || spansMainWidth) {
          matchedCore = true;
          if (tmpBox.min.z < coreMinZ) coreMinZ = tmpBox.min.z;
          if (tmpBox.max.z > coreMaxZ) coreMaxZ = tmpBox.max.z;
        }
      });

      const coreDepth = matchedCore && coreMaxZ > coreMinZ ? coreMaxZ - coreMinZ : safeZ;
      if (matchedCore && coreMaxZ > coreMinZ) {
        alignCenterZ = (coreMinZ + coreMaxZ) / 2;
      }

      sx = w / safeX;
      sy = h / safeY;
      // Lock door frame depth directly to host wall thickness so it never sits forward/backward
      const hostWallThick = Math.max(0.06, Number(wallThickness) || Number(d) || 0.15);
      const rawScaleZ = hostWallThick / Math.max(0.001, coreDepth);
      const clampedScaleZ = Math.max(0.25, Math.min(4.0, rawScaleZ));
      sz = clampedScaleZ * glbScaleZ;
    } else {
      const uniform = Math.min(w / safeX, h / safeY, d / safeZ);
      sx = uniform;
      sy = uniform;
      sz = uniform * glbScaleZ;
    }

    rotPivot.position.set(-center.x * sx, -center.y * sy, -alignCenterZ * sz + glbOffsetZ);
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
        enhanceEmbeddedPbrMaterial(mat, { maxAnisotropy: 8, envMapIntensity: 1.25 });
        mat.wireframe = Boolean(isWireframe);
        mat.clippingPlanes = clippingPlanes || [];
        if (isXray) {
          mat.transparent = true;
          mat.opacity = 0.35;
          mat.depthWrite = false;
        }
        if (isSelected && mat.emissive) {
          mat.emissive.set('#0284c7');
          mat.emissiveIntensity = 0.22;
        }
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    wrapper.add(rotPivot);
    return { wrapper, cloned };
  }, [bundle, w, h, d, isOpening, glbRotYDeg, inwardDeg, glbScaleZ, glbOffsetZ, isSelected, isXray, isWireframe, clippingPlanes]);

  useEffect(() => {
    if (mixerRef.current) {
      mixerRef.current.stopAllAction();
      mixerRef.current = null;
      actionsRef.current = [];
      clipsRef.current = [];
    }
    const clips = bundle?.animations || [];
    if (element?.id) {
      registerGlbAnimClips(
        element.id,
        clips.map((c, idx) => c.name || `Animasi ${idx + 1}`)
      );
    }
    if (fittedGroup?.cloned && clips.length > 0) {
      const mixer = new THREE.AnimationMixer(fittedGroup.cloned);
      const actions = clips.map((clip) => {
        const act = mixer.clipAction(clip);
        act.play();
        return act;
      });
      mixerRef.current = mixer;
      actionsRef.current = actions;
      clipsRef.current = clips;
      mixer.setTime(0);
    }
    return () => {
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
        actionsRef.current = [];
        clipsRef.current = [];
      }
      if (!fittedGroup?.wrapper) return;
      fittedGroup.wrapper.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
      });
    };
  }, [fittedGroup, bundle, element?.id]);

  // Sync Play/Pause, selected clip, and openRatio scrub (arah bukaan sudah dibalik 180° di poros tengah!)
  useEffect(() => {
    const mixer = mixerRef.current;
    const actions = actionsRef.current;
    const clips = clipsRef.current;
    if (!mixer || !actions.length) return;

    actions.forEach((act, idx) => {
      const selected = glbAnimIndex === -1 || idx === glbAnimIndex;
      act.enabled = selected;
      act.setEffectiveWeight(selected ? 1 : 0);
      act.timeScale = 1;
      if (!act.isRunning()) act.play();
    });

    if (openRatio !== null && !glbAnimPlaying) {
      const clamped = Math.max(0, Math.min(1, openRatio));
      actions.forEach((act, idx) => {
        const clip = clips[idx];
        if (!clip || !act.enabled) return;
        act.time = clip.duration * clamped;
      });
      mixer.update(0);
    }
  }, [glbAnimIndex, glbAnimPlaying, openRatio, fittedGroup]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || !glbAnimResetToken) return;
    actionsRef.current.forEach((act) => {
      act.time = 0;
    });
    mixer.update(0);
  }, [glbAnimResetToken]);

  const infillBox = useMemo(() => {
    if (!isOpening || !fittedGroup?.wrapper) return null;
    const profile = analyzeGlbWallClearProfile(fittedGroup.wrapper);
    return buildTopGapInfillBox([w, h, d], profile, wallThickness || d);
  }, [isOpening, fittedGroup, w, h, d, wallThickness]);

  if (failed && fallback) return fallback;

  if (!fittedGroup?.wrapper) {
    return (
      fallback || (
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, Math.min(d, 0.14)]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.35} clippingPlanes={clippingPlanes} />
        </mesh>
      )
    );
  }

  return (
    <group>
      <primitive object={fittedGroup.wrapper} />
      {infillBox && (
        <mesh position={infillBox.position} castShadow={!isXray} receiveShadow={!isXray}>
          <boxGeometry args={infillBox.size} />
          <meshStandardMaterial
            color={wallColor}
            roughness={wallRoughness}
            metalness={wallMetalness}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
            wireframe={Boolean(isWireframe)}
            transparent={isXray}
            opacity={isXray ? 0.35 : 1}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      )}
    </group>
  );
}
