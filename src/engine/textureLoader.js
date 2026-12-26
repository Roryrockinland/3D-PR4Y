import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  PBR_3D_CATALOG,
  MATERIAL_DEFAULT_PBR,
  getProceduralPbrSet,
  getCementHexByTone,
  getSheenProps,
} from './pbrTextureStudio';
import { getFloorTilePbrSet } from './floorTileStudio';

const externalTexCache = new Map();

function loadExternalTexture(url, repeat = [2, 2], isColor = true) {
  return new Promise((resolve, reject) => {
    const key = `${url}|${repeat[0]}x${repeat[1]}|${isColor}`;
    if (externalTexCache.has(key)) {
      resolve(externalTexCache.get(key));
      return;
    }
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeat[0] || 2, repeat[1] || 2);
        tex.anisotropy = 8;
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        externalTexCache.set(key, tex);
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

function resolveFallbackPbrId(matSpec, element) {
  if (element?.pbrTextureId) return element.pbrTextureId;
  if (matSpec?.pbrTextureId) return matSpec.pbrTextureId;
  if (element?.material && MATERIAL_DEFAULT_PBR[element.material]) {
    return MATERIAL_DEFAULT_PBR[element.material];
  }
  const pat = matSpec?.fallbackPattern;
  if (pat === 'brick') return 'bata_merah';
  if (pat === 'wood') return 'kayu_jati';
  if (pat === 'roof') return 'genteng_terakota';
  if (pat === 'tile') return 'keramik_granit';
  if (pat === 'plaster') return 'aci_semen';
  if (pat === 'concrete') return 'beton_ekspos';
  if (element?.type === 'wall') return 'bata_merah';
  if (element?.type === 'roof') return 'genteng_terakota';
  if (element?.type === 'door') return 'kayu_jati';
  if (element?.type === 'ceiling') return 'cat_tembok';
  return 'aci_semen';
}

/**
 * Menghitung repeat UV proporsional berdasarkan ukuran elemen agar bata/kayu/keramik/acian selalu rapi.
 */
function computeSmartRepeat(element, matSpec, baseRepeat = [2, 2]) {
  const scaleMul = Math.max(0.4, Math.min(4.0, Number(element?.textureScale) || 1.0));
  const rxBase = matSpec?.textureRepeat?.[0] ?? baseRepeat[0] ?? 2;
  const ryBase = matSpec?.textureRepeat?.[1] ?? baseRepeat[1] ?? 2;

  if (!element?.dimensions) {
    return [Number((rxBase * scaleMul).toFixed(2)), Number((ryBase * scaleMul).toFixed(2))];
  }

  const [w, h, d] = element.dimensions;
  // Wall straight/curved & roof sudah memakai UV berbasis meter (~0.5 UV/m), cukup kalikan scaleMul!
  if (element.type === 'wall' || element.type === 'roof') {
    return [Number((0.75 * scaleMul).toFixed(2)), Number((0.75 * scaleMul).toFixed(2))];
  }
  // BoxGeometry (floor, ceiling, column, beam, foundation, door) memiliki UV 0..1 -> sesuaikan rasio meter
  if (element.type === 'floor' || element.type === 'ceiling') {
    return [
      Number(Math.max(1, (w / 2.2) * scaleMul).toFixed(2)),
      Number(Math.max(1, (d / 2.2) * scaleMul).toFixed(2)),
    ];
  }
  if (element.type === 'column') {
    return [Number((0.6 * scaleMul).toFixed(2)), Number(Math.max(1, (h / 1.8) * scaleMul).toFixed(2))];
  }
  if (element.type === 'beam') {
    return [Number(Math.max(1, (w / 2.0) * scaleMul).toFixed(2)), Number((0.5 * scaleMul).toFixed(2))];
  }

  return [Number((rxBase * scaleMul).toFixed(2)), Number((ryBase * scaleMul).toFixed(2))];
}

/**
 * Hook PBR 3D Utama (Instan + Sinkron + Zero Shader Bug):
 * Mendukung 4 mode finishing per elemen:
 * - 'aci'      : Acian Semen Halus (warna semen standar/muda/ekspos atau langsung dicat!)
 * - 'paint'    : Cat Tembok / Warna Kustom Bebas (dengan pilihan Matte/Satin/Glossy)
 * - 'pbr'      : Tekstur PBR 3D pilihan dari 14 katalog (Diffuse + Bump + Roughness)
 * - 'material' : Tekstur PBR bawaan material
 */
export function usePbrMaterialTextures(matSpec, enabled = true, element = null) {
  const [externalMaps, setExternalMaps] = useState({ url: null, map: null, bumpMap: null });

  const finishMode = element?.finishMode || 'material';
  const customColor = element?.customColor || null;
  const cementTone = element?.cementTone || 'standar';
  const paintSheen = element?.paintSheen || 'matte';
  const bumpIntensity = element?.bumpIntensity !== undefined ? Number(element.bumpIntensity) : 1.0;

  // Cek apakah ada URL tekstur eksternal khusus (misal dari Poly Haven Live Search)
  const customExtUrl =
    finishMode === 'material' && matSpec?.customExternalTextureUrl
      ? matSpec.customExternalTextureUrl
      : null;
  const customExtBumpUrl =
    finishMode === 'material' && matSpec?.customExternalBumpUrl
      ? matSpec.customExternalBumpUrl
      : null;

  const pbrId = useMemo(() => {
    if (finishMode === 'aci') return 'aci_semen';
    if (finishMode === 'paint') return 'cat_tembok';
    if (finishMode === 'pbr') return element?.pbrTextureId || resolveFallbackPbrId(matSpec, element);
    return resolveFallbackPbrId(matSpec, element);
  }, [finishMode, element, matSpec]);

  const presetMeta = useMemo(
    () => PBR_3D_CATALOG.find((p) => p.id === pbrId) || PBR_3D_CATALOG[0],
    [pbrId]
  );

  const repeat = useMemo(
    () => computeSmartRepeat(element, matSpec, presetMeta.defaultRepeat),
    [element, matSpec, presetMeta]
  );

  // Tentukan warna aktif (warna semen acian, warna cat pilihan, atau tint PBR)
  const effectiveHex = useMemo(() => {
    if (finishMode === 'aci') {
      return customColor || getCementHexByTone(cementTone);
    }
    if (finishMode === 'paint') {
      return customColor || matSpec?.color || '#f5f2ea';
    }
    if (finishMode === 'pbr') {
      return customColor || presetMeta.defaultColor;
    }
    return customColor || (matSpec?.pbrTextureId ? presetMeta.defaultColor : matSpec?.color || presetMeta.defaultColor);
  }, [finishMode, customColor, cementTone, matSpec, presetMeta]);

  // Muat tekstur eksternal HANYA jika pengguna secara khusus mengimpor tekstur Poly Haven Online
  useEffect(() => {
    let alive = true;
    if (!enabled || !customExtUrl) {
      setExternalMaps({ url: null, map: null, bumpMap: null });
      return;
    }
    Promise.all([
      loadExternalTexture(customExtUrl, repeat, true).catch(() => null),
      customExtBumpUrl ? loadExternalTexture(customExtBumpUrl, repeat, false).catch(() => null) : Promise.resolve(null),
    ]).then(([map, bumpMap]) => {
      if (alive && map) {
        setExternalMaps({ url: customExtUrl, map, bumpMap });
      }
    });
    return () => {
      alive = false;
    };
  }, [enabled, customExtUrl, customExtBumpUrl, repeat]);

  // Bangun tekstur PBR 3D 512x512 SECARA SINKRON (Instan muncul 100% di 3D tanpa menunggu jaringan!)
  return useMemo(() => {
    const sheen = getSheenProps(paintSheen);

    if (enabled && element?.type === 'floor' && element?.floorTileType) {
      const tileScale = Math.max(0.3, Math.min(4.0, Number(element.floorTileScale) || 1.0));
      const fW = element.dimensions?.[0] || 6;
      const fD = element.dimensions?.[2] || 6;
      const fRepeat = [
        Number(Math.max(0.5, (fW / 2.2) * tileScale).toFixed(2)),
        Number(Math.max(0.5, (fD / 2.2) * tileScale).toFixed(2)),
      ];
      const fSet = getFloorTilePbrSet(
        element.floorTileType,
        element.floorTileShape || null,
        element.customColor || null,
        element.floorGroutColor || null,
        fRepeat
      );
      return {
        map: fSet.map,
        bumpMap: fSet.bumpMap,
        normalMap: null,
        normalScale: undefined,
        roughnessMap: fSet.roughnessMap,
        roughness: element.floorRoughness !== undefined ? Number(element.floorRoughness) : fSet.roughness,
        metalness: fSet.metalness,
        bumpScale: Number((fSet.bumpScale * bumpIntensity).toFixed(4)),
        solidColor: fSet.solidColor,
        materialKey: `${fSet.materialKey}-r${element.floorRoughness ?? 'd'}`,
      };
    }

    if (!enabled) {
      return {
        map: null,
        bumpMap: null,
        normalMap: null,
        normalScale: undefined,
        roughnessMap: null,
        roughness: finishMode === 'paint' ? sheen.roughness : 0.65,
        metalness: finishMode === 'paint' ? sheen.metalness : 0.05,
        bumpScale: 0,
        solidColor: effectiveHex,
        materialKey: `flat-${effectiveHex}-${finishMode}`,
      };
    }

    // Jika tekstur online Poly Haven sudah dimuat khusus, pakai itu
    if (customExtUrl && externalMaps.url === customExtUrl && externalMaps.map) {
      return {
        map: externalMaps.map,
        bumpMap: externalMaps.bumpMap,
        normalMap: null,
        normalScale: undefined,
        roughnessMap: null,
        roughness: 0.65,
        metalness: 0.05,
        bumpScale: 0.03 * bumpIntensity,
        solidColor: '#ffffff',
        materialKey: `ext-${customExtUrl}-${repeat[0]}x${repeat[1]}`,
      };
    }

    const pbrSet = getProceduralPbrSet(pbrId, effectiveHex, repeat);
    const finalRoughness = finishMode === 'paint' ? sheen.roughness : pbrSet.defaultRoughness;
    const finalMetalness = finishMode === 'paint' ? sheen.metalness : pbrId === 'keramik_marmer' ? 0.08 : 0.04;
    const finalBumpScale = Number((pbrSet.defaultBumpScale * bumpIntensity).toFixed(4));
    const nStrength = Number(((pbrSet.defaultNormalScale ?? 0.65) * bumpIntensity).toFixed(3));
    const normalScale = new THREE.Vector2(nStrength, nStrength);

    return {
      map: pbrSet.map,
      bumpMap: pbrSet.bumpMap,
      normalMap: pbrSet.normalMap || null,
      normalScale,
      roughnessMap: finishMode === 'paint' ? null : pbrSet.roughnessMap,
      roughness: finalRoughness,
      metalness: finalMetalness,
      bumpScale: finalBumpScale,
      solidColor: effectiveHex,
      materialKey: `pbr-${pbrId}-${effectiveHex}-${finishMode}-${paintSheen}-${repeat[0]}x${repeat[1]}`,
    };
  }, [enabled, finishMode, paintSheen, bumpIntensity, effectiveHex, customExtUrl, externalMaps, pbrId, repeat]);
}

export function getProceduralFallbackTexture(pattern = 'aci_semen', baseColor = '#91979c') {
  return getProceduralPbrSet(pattern, baseColor, [2, 2]).map;
}
