/**
 * src/utils/glbWallFit.js
 * Analisis profil bukaan bersih GLB (Clear-Height Opening) untuk pintu/jendela
 * yang memiliki bagian kayu/kusen menyembul di sisi kiri–kanan atas.
 */
import * as THREE from 'three';

const profileCache = new WeakMap();

/**
 * Menghitung tinggi bukaan bersih bagian tengah (bukan puncak tiang samping)
 * serta area celah atas untuk diisi wall header infill agar 100% rapat
 * dari ujung kiri sampai ujung kanan (tanpa lubang samping).
 */
export function analyzeGlbWallClearProfile(root) {
  if (!root) {
    return {
      hasProtrudingTopJambs: false,
      clearTopRatio: 1.0,
      headerGapRatio: 0.0,
    };
  }

  if (profileCache.has(root)) return profileCache.get(root);

  root.updateMatrixWorld(true);
  const fullBox = new THREE.Box3().setFromObject(root);
  const size = fullBox.getSize(new THREE.Vector3());
  const min = fullBox.min;
  const max = fullBox.max;

  const w = Math.max(0.001, size.x);
  const h = Math.max(0.001, size.y);

  // Bagi lebar menjadi zona samping tipis (0–15% dan 85–100%) dan zona tengah (15–85%)
  const leftLimit = min.x + w * 0.15;
  const rightLimit = max.x - w * 0.15;
  const topBandMinY = min.y + h * 0.65;

  let centerTopY = min.y;
  let sideTopY = min.y;

  const v = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      if (v.y < topBandMinY) continue;

      if (v.x < leftLimit || v.x > rightLimit) {
        if (v.y > sideTopY) sideTopY = v.y;
      } else if (v.y > centerTopY) {
        centerTopY = v.y;
      }
    }
  });

  // Jika bagian tengah kosong lebih rendah >= 2% dari puncak tiang samping → ada celah atas!
  const topDiff = Math.max(0, sideTopY - centerTopY);
  const headerGapRatio = Math.min(0.32, topDiff / h);
  const hasProtrudingTopJambs = headerGapRatio >= 0.02;

  const result = {
    hasProtrudingTopJambs,
    clearTopRatio: hasProtrudingTopJambs ? Math.max(0.68, 1 - headerGapRatio) : 1.0,
    headerGapRatio: hasProtrudingTopJambs ? headerGapRatio : 0.0,
  };

  profileCache.set(root, result);
  return result;
}

/**
 * Menghitung ukuran & posisi segmen wall infill (penutup celah atas)
 * selebar PENUH bukaan (kiri–tengah–kanan tertutup rapat tanpa bolong di samping)
 * dan sedikit overlap ke atas/samping agar menyatu tanpa garis celah.
 */
export function buildTopGapInfillBox(openingDims = [1, 2.1, 0.15], profile, wallThickness = 0.15) {
  if (!profile?.hasProtrudingTopJambs || profile.headerGapRatio <= 0.015) return null;
  const [w = 1, h = 2.1] = openingDims;
  const gapH = h * profile.headerGapRatio + 0.024; // overlap tipis atas & bawah anti-celah
  const fullW = w + 0.02; // penuh sampai kiri & kanan (tidak sisakan lubang samping!)

  return {
    size: [fullW, gapH, Math.max(0.08, wallThickness) + 0.002],
    position: [0, h / 2 - gapH / 2 + 0.012, 0],
  };
}
