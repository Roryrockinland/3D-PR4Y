import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { Edges, Html } from '@react-three/drei';
import { loadGlbAssetBuffer } from '../utils/glbAssetDb';
import {
  createEnhancedGltfLoader,
  enhanceEmbeddedPbrMaterial,
  ensureGlbGeometryIntegrity,
  registerGlbAnimClips,
} from '../utils/glbMeshIntegrity';
import { registerGlbActualSize } from '../utils/glbSmartPlacement';

const modelTemplateCache = new Map();

async function loadModelBundle({ url, customGlbId, modelFormat = 'glb' }) {
  const key = customGlbId ? `id:${customGlbId}:${modelFormat}` : `url:${url}:${modelFormat}`;
  if (modelTemplateCache.has(key)) return modelTemplateCache.get(key);

  const isObj = modelFormat === 'obj' || /\.obj($|\?)/i.test(String(url || ''));

  if (customGlbId) {
    const buffer = await loadGlbAssetBuffer(customGlbId).catch(() => null);
    if (buffer) {
      let bundle;
      if (isObj) {
        const text = new TextDecoder().decode(buffer);
        const sceneObj = new OBJLoader().parse(text);
        ensureGlbGeometryIntegrity(sceneObj);
        bundle = { scene: sceneObj, animations: [] };
      } else {
        const loader = createEnhancedGltfLoader();
        const gltf = await new Promise((resolve, reject) => {
          loader.parse(buffer.slice(0), '', resolve, reject);
        });
        const sceneObj = gltf.scene || gltf.scenes?.[0];
        if (sceneObj) ensureGlbGeometryIntegrity(sceneObj);
        bundle = { scene: sceneObj, animations: gltf.animations || [] };
      }
      if (bundle.scene) {
        modelTemplateCache.set(key, bundle);
        return bundle;
      }
    }
  }

  if (!url) throw new Error('Model 3D tidak tersedia.');
  let bundle;
  if (isObj) {
    const res = await fetch(url);
    const text = await res.text();
    const sceneObj = new OBJLoader().parse(text);
    ensureGlbGeometryIntegrity(sceneObj);
    bundle = { scene: sceneObj, animations: [] };
  } else {
    const loader = createEnhancedGltfLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
    const sceneObj = gltf.scene || gltf.scenes?.[0];
    if (sceneObj) ensureGlbGeometryIntegrity(sceneObj);
    bundle = { scene: sceneObj, animations: gltf.animations || [] };
  }
  modelTemplateCache.set(key, bundle);
  return bundle;
}

/**
 * Merender model 3D .glb / .gltf / .obj eksternal atau upload lokal dengan:
 * - Dukungan Draco GLB & cek signed volume normal keluar (anti-bolong)
 * - Pelestarian tekstur PBR tertanam 512x512 & smooth shading
 * - Skala seragam (uniform scale) agar lengkungan tetap utuh
 * - Kontrol animasi glTF bawaan: default BERHENTI (tidak bergerak sendiri), bisa Play/Pause/Stop
 * - Kontrol arah bukaan pintu (outward / inward) & slider openRatio 0..100%
 */
export default function GlbModelMesh({
  elementId = '',
  url,
  customGlbId = '',
  modelFormat = 'glb',
  customColor = null,
  dimensions,
  isSelected,
  isClashing,
  isXray,
  xrayOpacity = 0.25,
  visualStyle,
  clippingPlanes,
  fallbackColor = '#38bdf8',
  glbAnimPlaying = false,
  glbAnimIndex = 0,
  glbAnimResetToken = 0,
  glbAnimSpeed = 1,
  openRatio = null,
  swingDirection = 'outward',
}) {
  const [status, setStatus] = useState('loading');
  const [fittedObject, setFittedObject] = useState(null);
  const mixerRef = useRef(null);
  const actionsRef = useRef([]);
  const clipsRef = useRef([]);
  const playingRef = useRef(false);
  playingRef.current = Boolean(glbAnimPlaying);
  const speedRef = useRef(1);
  speedRef.current = Number(glbAnimSpeed) || 1;
  const [w, h, d] = dimensions;

  useFrame((_, delta) => {
    if (mixerRef.current && playingRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05) * speedRef.current);
    }
  });

  useEffect(() => {
    let active = true;
    if (mixerRef.current) {
      mixerRef.current.stopAllAction();
      mixerRef.current = null;
      actionsRef.current = [];
      clipsRef.current = [];
    }
    if (!url && !customGlbId) {
      setStatus('error');
      return;
    }
    setStatus('loading');

    loadModelBundle({ url, customGlbId, modelFormat })
      .then((bundle) => {
        if (!active || !bundle?.scene) return;
        const clone = bundle.scene.clone(true);

        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const safeX = size.x > 0.0001 ? size.x : 1;
        const safeY = size.y > 0.0001 ? size.y : 1;
        const safeZ = size.z > 0.0001 ? size.z : 1;

        const uniformScale = Math.min(w / safeX, h / safeY, d / safeZ);
        if (elementId) {
          registerGlbActualSize(elementId, [
            safeX * uniformScale,
            safeY * uniformScale,
            safeZ * uniformScale,
          ]);
        }

        const wrapper = new THREE.Group();
        clone.position.set(-center.x, -center.y, -center.z);
        wrapper.add(clone);
        wrapper.scale.setScalar(uniformScale);

        const isHiddenLine = visualStyle === 'hiddenLine';
        const tintColor = customColor ? new THREE.Color(customColor) : null;

        wrapper.traverse((child) => {
          if (!child.isMesh) return;
          child.castShadow = !isXray && !isHiddenLine;
          child.receiveShadow = !isXray && !isHiddenLine;
          const srcMats = child.material ? (Array.isArray(child.material) ? child.material : [child.material]) : [];
          const clonedMats =
            srcMats.length > 0
              ? srcMats.map((m) => {
                  const cm = m.clone ? m.clone() : new THREE.MeshStandardMaterial({ color: customColor || '#cbd5e1', roughness: 0.55 });
                  cm.clippingPlanes = clippingPlanes || [];
                  cm.wireframe = visualStyle === 'wireframe';
                  if (isHiddenLine) {
                    return new THREE.MeshStandardMaterial({
                      color: isSelected ? '#93c5fd' : '#f8fafc',
                      roughness: 0.92,
                      metalness: 0,
                      clippingPlanes: clippingPlanes || [],
                    });
                  }
                  enhanceEmbeddedPbrMaterial(cm, { maxAnisotropy: 8, envMapIntensity: 1.25 });
                  if (tintColor && cm.color) cm.color.copy(tintColor);
                  if (isXray) {
                    cm.transparent = true;
                    cm.opacity = Math.min(0.6, xrayOpacity + 0.25);
                  }
                  if (isSelected && cm.emissive) {
                    cm.emissive.set('#1d4ed8');
                    cm.emissiveIntensity = 0.25;
                  } else if (isClashing && cm.emissive) {
                    cm.emissive.set('#dc2626');
                    cm.emissiveIntensity = 0.45;
                  }
                  cm.needsUpdate = true;
                  return cm;
                })
              : [
                  new THREE.MeshStandardMaterial({
                    color: isHiddenLine ? (isSelected ? '#93c5fd' : '#f8fafc') : customColor || fallbackColor || '#cbd5e1',
                    roughness: isHiddenLine ? 0.92 : 0.52,
                    metalness: 0.08,
                    wireframe: visualStyle === 'wireframe',
                    clippingPlanes: clippingPlanes || [],
                  }),
                ];
          child.material = Array.isArray(child.material) ? clonedMats : clonedMats[0];

          if (isHiddenLine && child.geometry) {
            const eg = new THREE.EdgesGeometry(child.geometry, 18);
            const lm = new THREE.LineBasicMaterial({ color: isSelected ? '#2563eb' : '#0f172a' });
            const ls = new THREE.LineSegments(eg, lm);
            ls.userData._edgeHelper = true;
            child.add(ls);
          }
        });

        // Register animation clip names & create mixer paused at frame 0 (user-controlled!)
        const clips = bundle.animations || [];
        if (elementId) {
          registerGlbAnimClips(
            elementId,
            clips.map((c, idx) => c.name || `Animasi ${idx + 1}`)
          );
        }
        if (clips.length > 0) {
          const mixer = new THREE.AnimationMixer(clone);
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

        setFittedObject(wrapper);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
        actionsRef.current = [];
        clipsRef.current = [];
      }
    };
  }, [elementId, url, customGlbId, modelFormat, customColor, w, h, d, isSelected, isClashing, isXray, xrayOpacity, visualStyle, clippingPlanes, fallbackColor]);

  // Switch active clip / openRatio scrub (rotasi 180° di poros tengah menangani buka ke dalam!)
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

    if (typeof openRatio === 'number' && !glbAnimPlaying) {
      const clamped = Math.max(0, Math.min(1, openRatio));
      actions.forEach((act, idx) => {
        const clip = clips[idx];
        if (!clip || !act.enabled) return;
        act.time = clip.duration * clamped;
      });
      mixer.update(0);
    }
  }, [glbAnimIndex, glbAnimPlaying, openRatio, fittedObject]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || !glbAnimResetToken) return;
    actionsRef.current.forEach((act) => {
      act.time = 0;
    });
    mixer.update(0);
  }, [glbAnimResetToken]);

  if (status === 'ready' && fittedObject) {
    const swingRotY = swingDirection === 'inward' ? Math.PI : 0;
    return (
      <group rotation={[0, swingRotY, 0]}>
        <primitive object={fittedObject} />
        {isSelected && (
          <mesh>
            <boxGeometry args={[w, h, d]} />
            <meshBasicMaterial visible={false} />
            <Edges color="#38bdf8" />
          </mesh>
        )}
      </group>
    );
  }

  return (
    <group>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={status === 'loading' ? '#0ea5e9' : fallbackColor}
          transparent
          opacity={status === 'loading' ? 0.35 : 0.75}
          wireframe={status === 'loading'}
          clippingPlanes={clippingPlanes}
        />
        <Edges color={isSelected ? '#93c5fd' : '#38bdf8'} />
      </mesh>
      {status === 'loading' ? (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.25, 0]} center>
          <div className="px-2 py-0.5 rounded bg-slate-900/90 border border-sky-500/60 text-[10px] text-sky-300 whitespace-nowrap font-mono">
            Memuat {String(modelFormat).toUpperCase()}...
          </div>
        </Html>
      ) : (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.25, 0]} center>
          <div className="px-2 py-0.5 rounded bg-rose-950/95 border border-rose-500/70 text-[9.5px] text-rose-200 whitespace-nowrap font-semibold shadow">
            ⚠ File .{String(modelFormat).toLowerCase()} lokal tidak ditemukan — unggah ulang
          </div>
        </Html>
      )}
    </group>
  );
}
