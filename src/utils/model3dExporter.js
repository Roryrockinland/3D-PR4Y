import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';

function shouldExcludeFromExport(obj) {
  if (!obj) return true;
  if (obj.visible === false) return true;
  if (obj.isCamera || obj.isLight || obj.isGridHelper || obj.isAxesHelper || obj.isLineSegments || obj.isLine) return true;
  if (obj.userData?.noExport || obj.userData?.isGizmo || obj.userData?.noGtao) return true;
  const nm = String(obj.name || '').toLowerCase();
  if (nm.includes('grid') || nm.includes('gizmo') || nm.includes('helper') || nm.includes('handle')) return true;
  if (obj.isMesh && obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    if (mats.every((m) => !m || m.visible === false)) return true;
  }
  return false;
}

/**
 * Menyalin seluruh mesh arsitektur bersih dari Three.js Scene ke Group ekspor
 * tanpa menyertakan GridHelper, Gizmo, Handle, Camera, atau Light.
 */
function buildCleanExportGroup(sourceScene) {
  const exportRoot = new THREE.Group();
  exportRoot.name = '3D_PR4Y_Commercial_Export';
  if (!sourceScene) return exportRoot;

  sourceScene.updateMatrixWorld(true);
  sourceScene.traverse((obj) => {
    if (!obj.isMesh || shouldExcludeFromExport(obj)) return;
    // Pastikan tidak ada ancestor yang hidden/excluded
    let cur = obj.parent;
    while (cur && cur !== sourceScene) {
      if (cur.visible === false || cur.userData?.noExport || cur.userData?.isGizmo || cur.userData?.noGtao) {
        return;
      }
      cur = cur.parent;
    }
    if (!obj.geometry) return;
    const geomClone = obj.geometry.clone();
    geomClone.applyMatrix4(obj.matrixWorld);
    const matSrc = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const matClone = matSrc && typeof matSrc.clone === 'function'
      ? matSrc.clone()
      : new THREE.MeshStandardMaterial({ color: '#cbd5e1' });
    const cleanMesh = new THREE.Mesh(geomClone, matClone);
    cleanMesh.name = obj.name || 'BIM_Mesh';
    exportRoot.add(cleanMesh);
  });

  return exportRoot;
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Ekspor Three.js Scene aktif ke biner GLB (.glb) tanpa grid helper, gizmo, atau kamera.
 */
export function exportSceneToGLB(scene, fileName = '3D-PR4Y-Model.glb') {
  return new Promise((resolve, reject) => {
    if (!scene) {
      reject(new Error('Scene 3D belum siap. Pastikan mode tampilan 3D aktif.'));
      return;
    }
    const cleanGroup = buildCleanExportGroup(scene);
    const exporter = new GLTFExporter();
    exporter.parse(
      cleanGroup,
      (result) => {
        if (result instanceof ArrayBuffer) {
          triggerDownload(new Blob([result], { type: 'model/gltf-binary' }), fileName);
          resolve(fileName);
        } else {
          const jsonStr = JSON.stringify(result, null, 2);
          triggerDownload(new Blob([jsonStr], { type: 'model/gltf+json' }), fileName.replace(/.glb$/i, '.gltf'));
          resolve(fileName);
        }
      },
      (err) => reject(err || new Error('Gagal mengekspor GLB.')),
      { binary: true }
    );
  });
}

/**
 * Ekspor Three.js Scene aktif ke Wavefront OBJ (.obj) tanpa grid helper, gizmo, atau kamera.
 */
export function exportSceneToOBJ(scene, fileName = '3D-PR4Y-Model.obj') {
  if (!scene) {
    throw new Error('Scene 3D belum siap. Pastikan mode tampilan 3D aktif.');
  }
  const cleanGroup = buildCleanExportGroup(scene);
  const exporter = new OBJExporter();
  const objText = exporter.parse(cleanGroup);
  triggerDownload(new Blob([objText], { type: 'text/plain;charset=utf-8' }), fileName);
  return fileName;
}
