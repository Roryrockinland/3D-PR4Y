/**
 * Katalog Sample 3D (Pintu, Jendela, Model GLB Online & Tekstur PBR CC0)
 * Sumber open-source terverifikasi dengan dukungan CORS langsung di browser:
 * - KhronosGroup/glTF-Sample-Assets (via jsDelivr CDN)
 * - Poly Haven CC0 Public Assets & API (dl.polyhaven.org & api.polyhaven.com)
 * - Three.js Official Example Textures (mrdoob/three.js)
 */

export const DOOR_3D_STYLES = [
  {
    id: 'panel',
    name: 'Pintu Panel Kayu Klasik (6-Panel)',
    category: 'Residential',
    defaultMaterial: 'wood',
    defaultDimensions: [1.0, 2.15, 0.24],
    priceEstimate: 2850000,
    description: 'Daun pintu kayu solid dengan 6 panel ukiran timbul, kusen keliling, dan gagang kuningan.',
  },
  {
    id: 'french',
    name: 'Pintu Ganda Kaca (French Door)',
    category: 'Architectural',
    defaultMaterial: 'wood',
    defaultDimensions: [1.6, 2.2, 0.24],
    priceEstimate: 4650000,
    description: 'Pintu dua daun simetris dengan panel kaca transparan berkisi kayu/aluminium dan handle ganda.',
  },
  {
    id: 'sliding',
    name: 'Pintu Geser Aluminium Kaca (Sliding)',
    category: 'Modern',
    defaultMaterial: 'glass_alum',
    defaultDimensions: [2.2, 2.2, 0.24],
    priceEstimate: 5200000,
    description: 'Dua daun pintu kaca geser overlap pada rel aluminium atas-bawah, ideal untuk teras & taman.',
  },
  {
    id: 'pivot',
    name: 'Pintu Pivot Modern Minimalis',
    category: 'Luxury',
    defaultMaterial: 'wood_hpl',
    defaultDimensions: [1.25, 2.4, 0.24],
    priceEstimate: 5850000,
    description: 'Pintu pivot lebar dengan strip kaca vertikal samping dan pull-handle bar stainless steel panjang.',
  },
  {
    id: 'arched_double',
    name: 'Pintu Busur Ganda Lengkung (Arched Double)',
    category: 'Curved / Luxury',
    defaultMaterial: 'wood',
    defaultDimensions: [1.8, 2.55, 0.24],
    priceEstimate: 7850000,
    description: 'Pintu ganda melengkung setengah lingkaran (busur klasik) lengkap dengan kusen lengkung, panel kaca atas & handle kuningan.',
  },
  {
    id: 'curved_sliding',
    name: 'Pintu Geser Kaca Lengkung (Curved Sliding)',
    category: 'Curved / Modern',
    defaultMaterial: 'glass_alum',
    defaultDimensions: [2.8, 2.35, 0.24],
    priceEstimate: 11200000,
    description: 'Pintu kaca geser melengkung mengikuti radius dinding (2 kaca tetap + 2 daun geser silindris) dengan rel aluminium lengkung.',
  },
  {
    id: 'curved_pivot',
    name: 'Pintu Pivot Lengkung Modern (Curved Pivot)',
    category: 'Curved / Luxury',
    defaultMaterial: 'wood_hpl',
    defaultDimensions: [1.45, 2.5, 0.24],
    priceEstimate: 8950000,
    description: 'Daun pintu pivot melengkung mengikuti kontur dinding dengan strip kaca vertikal & pull-handle stainless panjang.',
  },
  {
    id: 'empty_opening',
    name: 'Pintu Kosong (Lubang Pintu Tanpa Daun)',
    category: 'Open Access',
    defaultMaterial: 'gypsum',
    defaultDimensions: [1.2, 2.25, 0.24],
    priceEstimate: 450000,
    description: 'Bukaan pintu kosong tanpa daun pintu & tanpa gagang — ideal untuk akses antar ruang, lorong, atau ruang makan terbuka.',
  },
  {
    id: 'empty_arch',
    name: 'Pintu Kosong Lengkung (Archway Tanpa Daun)',
    category: 'Curved / Open Access',
    defaultMaterial: 'gypsum',
    defaultDimensions: [1.4, 2.45, 0.24],
    priceEstimate: 780000,
    description: 'Bukaan pintu lengkung busur (archway) murni tanpa daun pintu — tampilan bersih modern Mediterania / tropis.',
  },
];

export const WINDOW_3D_STYLES = [
  {
    id: 'casement',
    name: 'Jendela Casement Ganda',
    category: 'Standard',
    defaultMaterial: 'glass',
    defaultDimensions: [1.6, 1.35, 0.24],
    priceEstimate: 1950000,
    description: 'Jendela dua daun buka samping dengan rangka kusen perimeter, mullion tengah, dan kaca reflektif.',
  },
  {
    id: 'sliding',
    name: 'Jendela Geser Aluminium (Sliding)',
    category: 'Modern',
    defaultMaterial: 'glass_alum',
    defaultDimensions: [1.8, 1.25, 0.24],
    priceEstimate: 1650000,
    description: 'Dua panel kaca geser bertingkat dengan rel aluminium ramping dan pengunci tengah.',
  },
  {
    id: 'louver',
    name: 'Jendela Boven / Jalusi Kisi (Louver)',
    category: 'Ventilation',
    defaultMaterial: 'glass_alum',
    defaultDimensions: [1.2, 0.75, 0.24],
    priceEstimate: 1250000,
    description: 'Jendela ventilasi dengan deretan bilah kisi horizontal (louver) 3D untuk sirkulasi udara alami.',
  },
  {
    id: 'classicGrid',
    name: 'Jendela Kisi Klasik 6-Kotak (Colonial)',
    category: 'Classic',
    defaultMaterial: 'glass',
    defaultDimensions: [1.5, 1.6, 0.24],
    priceEstimate: 2450000,
    description: 'Jendela bergaya klasik dengan pembagi kisi grid vertikal-horizontal 6 kotak dan sill bawah tebal.',
  },
  {
    id: 'arched_classic',
    name: 'Jendela Busur Klasik (Arched Fanlight)',
    category: 'Curved / Classic',
    defaultMaterial: 'glass',
    defaultDimensions: [1.5, 1.95, 0.24],
    priceEstimate: 4250000,
    description: 'Jendela busur setengah lingkaran dengan kisi kipas fanlight, mullion tengah, sill tebal, dan lubang dinding melengkung.',
  },
  {
    id: 'curved_panorama',
    name: 'Jendela Panorama Lengkung (Curved Bay)',
    category: 'Curved / Modern',
    defaultMaterial: 'glass_alum',
    defaultDimensions: [2.8, 1.55, 0.24],
    priceEstimate: 7400000,
    description: 'Jendela kaca panorama lengkung mengikuti busur radius dinding dengan pembagian mullion multi-segmen (2–6 bay).',
  },
  {
    id: 'oculus_round',
    name: 'Jendela Bulat Oculus (Circular Round)',
    category: 'Curved / Accent',
    defaultMaterial: 'glass',
    defaultDimensions: [1.35, 1.35, 0.24],
    priceEstimate: 3650000,
    description: 'Jendela bundar arsitektural penuh dengan kusen cincin 3D, kaca pivot bundar, pilihan kisi Sunburst/Silang, & lubang dinding bulat.',
  },
  {
    id: 'empty_opening',
    name: 'Jendela Kosong (Lubang Dinding Tanpa Kaca & Daun)',
    category: 'Open Access',
    defaultMaterial: 'gypsum',
    defaultDimensions: [1.5, 1.25, 0.24],
    priceEstimate: 350000,
    description: 'Lubang jendela kosong tembus tanpa kaca dan tanpa daun jendela — cocok untuk bar dapur, ventilasi terbuka, atau aksen bukaan.',
  },
];

export const SAMPLE_GLB_MODELS = [
  {
    id: 'glb-glam-sofa',
    name: 'Sofa Velvet Interior Modern',
    category: 'Furniture',
    source: 'Khronos glTF-Sample-Assets (Wayfair CC-BY 4.0)',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/GlamVelvetSofa/glTF-Binary/GlamVelvetSofa.glb',
    defaultDimensions: [2.1, 0.85, 0.95],
    pricePerUnit: 8500000,
    previewColor: '#be123c',
    description: 'Model 3D GLB sofa ruang tamu berlapis beludru PBR dengan detail bantal realistis.',
  },
  {
    id: 'glb-sheen-chair',
    name: 'Kursi Lounge Ruang Tamu',
    category: 'Furniture',
    source: 'Khronos glTF-Sample-Assets (Wayfair CC-BY 4.0)',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/SheenChair/glTF-Binary/SheenChair.glb',
    defaultDimensions: [0.85, 0.92, 0.85],
    pricePerUnit: 3200000,
    previewColor: '#b45309',
    description: 'Model 3D GLB kursi accent dengan kaki kayu dan kain bertekstur sheen PBR.',
  },
  {
    id: 'glb-lantern',
    name: 'Lampu Lentera Eksterior / Taman',
    category: 'Lighting / MEP',
    source: 'Khronos glTF-Sample-Assets (CC0)',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Lantern/glTF-Binary/Lantern.glb',
    defaultDimensions: [0.45, 0.75, 0.45],
    pricePerUnit: 1250000,
    previewColor: '#d97706',
    description: 'Model 3D GLB lampu taman/teras klasik berbahan logam dan kaca.',
  },
  {
    id: 'glb-commercial-fridge',
    name: 'Lemari Kaca / Display Komersial',
    category: 'Equipment',
    source: 'Khronos glTF-Sample-Assets (CC-BY 4.0)',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CommercialRefrigerator/glTF-Binary/CommercialRefrigerator.glb',
    defaultDimensions: [0.95, 2.05, 0.85],
    pricePerUnit: 11500000,
    previewColor: '#0284c7',
    description: 'Model 3D GLB lemari kaca pintu transparan untuk dapur komersial, kafe, atau minimarket.',
  },
  {
    id: 'ph-chandelier-01',
    name: 'Lampu Gantung Chandelier Klasik 01',
    category: 'Lighting / Ceiling',
    source: 'Poly Haven (CC0 Public Domain)',
    polyHavenId: 'Chandelier_01',
    url: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Chandelier_01/Chandelier_01_1k.gltf',
    defaultDimensions: [1.1, 1.1, 1.1],
    pricePerUnit: 4900000,
    previewColor: '#eab308',
    description: 'Model 3D CC0 lampu gantung kuningan dengan 6 kap lampu dari Poly Haven.',
  },
  {
    id: 'ph-chandelier-03',
    name: 'Lampu Gantung Kristal Chandelier 03',
    category: 'Lighting / Ceiling',
    source: 'Poly Haven (CC0 Public Domain)',
    polyHavenId: 'Chandelier_03',
    url: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/Chandelier_03/Chandelier_03_1k.gltf',
    defaultDimensions: [1.2, 1.25, 1.2],
    pricePerUnit: 6400000,
    previewColor: '#f59e0b',
    description: 'Model 3D CC0 lampu gantung kristal mewah untuk ruang tamu / void tangga.',
  },
];

export const SAMPLE_PBR_TEXTURES = [
  {
    id: 'tex-brick-threejs',
    name: 'Bata Merah Expose (Three.js PBR)',
    targetCategory: 'wall',
    recommendedMaterial: 'brick',
    source: 'Three.js Official Examples',
    mapUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/brick_diffuse.jpg',
    bumpUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/brick_bump.jpg',
    fallbackPattern: 'brick',
    swatchColor: '#b45309',
    repeat: [2, 2],
  },
  {
    id: 'tex-brick-ph10',
    name: 'Dinding Bata Merah 10 (Poly Haven CC0)',
    targetCategory: 'wall',
    recommendedMaterial: 'brick',
    source: 'Poly Haven CC0 (brick_wall_10)',
    mapUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_10/brick_wall_10_diff_1k.jpg',
    bumpUrl: null,
    fallbackPattern: 'brick',
    swatchColor: '#9a3412',
    repeat: [2, 2],
  },
  {
    id: 'tex-plaster-brick-ph',
    name: 'Dinding Bata Plester Rustic (Poly Haven CC0)',
    targetCategory: 'wall',
    recommendedMaterial: 'hebel',
    source: 'Poly Haven CC0 (wall_bricks_plaster)',
    mapUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wall_bricks_plaster/wall_bricks_plaster_diff_1k.jpg',
    bumpUrl: null,
    fallbackPattern: 'plaster',
    swatchColor: '#d6d3d1',
    repeat: [2, 2],
  },
  {
    id: 'tex-concrete-ph02',
    name: 'Beton Ekspos / Struktur (Poly Haven CC0)',
    targetCategory: 'structure',
    recommendedMaterial: 'concrete',
    source: 'Poly Haven CC0 (concrete_floor_02)',
    mapUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_02/concrete_floor_02_diff_1k.jpg',
    bumpUrl: null,
    fallbackPattern: 'concrete',
    swatchColor: '#94a3b8',
    repeat: [2, 2],
  },
  {
    id: 'tex-hardwood-threejs',
    name: 'Kayu Jati / Parket (Three.js PBR)',
    targetCategory: 'door',
    recommendedMaterial: 'wood',
    source: 'Three.js Official Examples',
    mapUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/hardwood2_diffuse.jpg',
    bumpUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/hardwood2_bump.jpg',
    fallbackPattern: 'wood',
    swatchColor: '#854d0e',
    repeat: [1, 1],
  },
  {
    id: 'tex-wooden-floor-ph01',
    name: 'Lantai Kayu Natural 01 (Poly Haven CC0)',
    targetCategory: 'room',
    recommendedMaterial: 'room_granite',
    source: 'Poly Haven CC0 (wooden_floor_01)',
    mapUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wooden_floor_01/wooden_floor_01_diff_1k.jpg',
    bumpUrl: null,
    fallbackPattern: 'wood',
    swatchColor: '#a16207',
    repeat: [3, 3],
  },
  {
    id: 'tex-roof-planks-ph',
    name: 'Atap Sirap / Papan Kayu (Poly Haven CC0)',
    targetCategory: 'roof',
    recommendedMaterial: 'roofTile',
    source: 'Poly Haven CC0 (roof_planks)',
    mapUrl: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_planks/roof_planks_diff_1k.jpg',
    bumpUrl: null,
    fallbackPattern: 'roof',
    swatchColor: '#7f1d1d',
    repeat: [3, 3],
  },
  {
    id: 'tex-tile-checker-threejs',
    name: 'Lantai Keramik Motif Kotak (Three.js PBR)',
    targetCategory: 'structure',
    recommendedMaterial: 'concrete_k225',
    source: 'Three.js Official Examples',
    mapUrl: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/floors/FloorsCheckerboard_S_Diffuse.jpg',
    bumpUrl: null,
    fallbackPattern: 'tile',
    swatchColor: '#64748b',
    repeat: [4, 4],
  },
];

/**
 * Pencarian Live Aset 3D Model / Tekstur PBR CC0 langsung dari Public API Poly Haven (CORS Open).
 */
export async function searchPolyHavenOnline(type = 'models', query = '') {
  const endpoint = `https://api.polyhaven.com/assets?t=${type}`;
  const res = await fetch(endpoint);
  if (!res.ok) throw new Error(`Poly Haven API error (${res.status})`);
  const data = await res.json();
  const q = query.trim().toLowerCase();

  const list = Object.entries(data)
    .map(([id, meta]) => ({
      id,
      name: meta.name || id,
      categories: meta.categories || [],
      tags: meta.tags || [],
      thumbnail: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=256`,
    }))
    .filter((item) => {
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.categories.some((c) => c.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .slice(0, 18);

  return list;
}

/**
 * Mengambil URL file 1k glTF / Diffuse JPG langsung dari endpoint files Poly Haven.
 */
export async function resolvePolyHavenAssetUrl(assetId, type = 'models') {
  const res = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(assetId)}`);
  if (!res.ok) throw new Error('Gagal memuat detail file Poly Haven');
  const data = await res.json();

  if (type === 'models') {
    const gltf1k = data?.gltf?.['1k']?.gltf?.url || data?.gltf?.['2k']?.gltf?.url;
    if (gltf1k) return { url: gltf1k };
    throw new Error('Format glTF 1k tidak tersedia untuk aset ini.');
  } else {
    const diff1k =
      data?.Diffuse?.['1k']?.jpg?.url ||
      data?.Diffuse?.['1k']?.png?.url ||
      data?.Albedo?.['1k']?.jpg?.url;
    const bump1k = data?.nor_gl?.['1k']?.jpg?.url || data?.Bump?.['1k']?.jpg?.url || null;
    if (diff1k) return { mapUrl: diff1k, bumpUrl: bump1k };
    throw new Error('Peta tekstur Diffuse 1k tidak ditemukan.');
  }
}
