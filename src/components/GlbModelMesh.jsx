import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { Edges, Html } from '@react-three/drei';
import { loadGlbAssetBuffer } from '../utils/glbAssetDb';

const modelTemplateCache = new Map();

async function loadModelScene({ url, customGlbId, modelFormat = 'glb' }) {
  const key = customGlbId ? `id:${customGlbId}:${modelFormat}` : `url:${url}:${modelFormat}`;
  if (modelTemplateCache.has(key)) return modelTemplateCache.get(key);

  const isObj = modelFormat === 'obj' || /\.obj($|\?)/i.test(String(url || ''));

  // 1. Prefer IndexedDB persisted buffer (survives browser refresh & auto-save!)
  if (customGlbId) {
    const buffer = await loadGlbAssetBuffer(customGlbId).catch(() => null);
    if (buffer) {
      let sceneObj;
      if (isObj) {
        const text = new TextDecoder().decode(buffer);
        sceneObj = new OBJLoader().parse(text);
      } else {
        const gltf = await new Promise((resolve, reject) => {
          new GLTFLoader().parse(buffer.slice(0), '', resolve, reject);
        });
        sceneObj = gltf.scene;
      }
      if (sceneObj) {
        modelTemplateCache.set(key, sceneObj);
        return sceneObj;
      }
    }
  }

  // 2. Fallback to blob/remote URL
  if (!url) throw new Error('Model 3D tidak tersedia.');
  let sceneObj;
  if (isObj) {
    const res = await fetch(url);
    const text = await res.text();
    sceneObj = new OBJLoader().parse(text);
  } else {
    const gltf = await new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(url, resolve, undefined, reject);
    });
    sceneObj = gltf.scene;
  }
  modelTemplateCache.set(key, sceneObj);
  return sceneObj;
}

/**
 * Merender model 3D .glb / .gltf / .obj eksternal atau upload lokal dengan:
 * - Penyimpanan permanen IndexedDB (anti-hilang saat refresh!)
 * - Auto-normalisasi ukuran sesuai dimensi BIM [w, h, d] (bisa di-resize/putar/geser!)
 * - Warna override (`customColor`), Hidden Line (Tech), Wireframe, X-Ray, Section Cut & Selection Highlight
 */
export default function GlbModelMesh({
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
}) {
  const [status, setStatus] = useState('loading');
  const [fittedObject, setFittedObject] = useState(null);
  const [w, h, d] = dimensions;

  useEffect(() => {
    let active = true;
    if (!url && !customGlbId) {
      setStatus('error');
      return;
    }
    setStatus('loading');

    loadModelScene({ url, customGlbId, modelFormat })
      .then((templateScene) => {
        if (!active) return;
        const clone = templateScene.clone(true);

        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const safeX = size.x > 0.0001 ? size.x : 1;
        const safeY = size.y > 0.0001 ? size.y : 1;
        const safeZ = size.z > 0.0001 ? size.z : 1;

        const sx = w / safeX;
        const sy = h / safeY;
        const sz = d / safeZ;
        const uniformScale = Math.min(sx, sy, sz);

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
                  if (tintColor && cm.color) cm.color.copy(tintColor);
                  if (isXray) {
                    cm.transparent = true;
                    cm.opacity = Math.min(0.6, xrayOpacity + 0.25);
                  }
                  if (isSelected && cm.emissive) {
                    cm.emissive.set('#1d4ed8');
                    cm.emissiveIntensity = 0.35;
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

          // Add crisp ink edges in Hidden Line (Tech) mode!
          if (isHiddenLine && child.geometry) {
            const eg = new THREE.EdgesGeometry(child.geometry, 18);
            const lm = new THREE.LineBasicMaterial({ color: isSelected ? '#2563eb' : '#0f172a' });
            const ls = new THREE.LineSegments(eg, lm);
            ls.userData._edgeHelper = true;
            child.add(ls);
          }
        });

        setFittedObject(wrapper);
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [url, customGlbId, modelFormat, customColor, w, h, d, isSelected, isClashing, isXray, xrayOpacity, visualStyle, clippingPlanes, fallbackColor]);

  if (status === 'ready' && fittedObject) {
    return (
      <group>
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
      {status === 'loading' && (
        <Html zIndexRange={[5, 0]} position={[0, h / 2 + 0.25, 0]} center>
          <div className="px-2 py-0.5 rounded bg-slate-900/90 border border-sky-500/60 text-[10px] text-sky-300 whitespace-nowrap font-mono">
            Memuat {String(modelFormat).toUpperCase()}...
          </div>
        </Html>
      )}
    </group>
  );
}
