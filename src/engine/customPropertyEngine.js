export const PROPERTY_MATERIAL_PRESETS = [
  { id: 'kayu_solid', name: 'Kayu Jati Solid', scope: 'both', color: '#8a5224', roughness: 0.48, metalness: 0.05, opacity: 1.0 },
  { id: 'triplek_plywood', name: 'Triplek / Plywood', scope: 'interior', color: '#d4b483', roughness: 0.66, metalness: 0.02, opacity: 1.0 },
  { id: 'hpl_putih', name: 'HPL Putih Doff', scope: 'interior', color: '#f1f5f9', roughness: 0.42, metalness: 0.05, opacity: 1.0 },
  { id: 'aluminium', name: 'Aluminium Silver', scope: 'both', color: '#cbd5e1', roughness: 0.24, metalness: 0.86, opacity: 1.0 },
  { id: 'aluminium_hitam', name: 'Aluminium Hitam', scope: 'both', color: '#1e293b', roughness: 0.28, metalness: 0.78, opacity: 1.0 },
  { id: 'besi_hollow', name: 'Besi Hollow / Steel', scope: 'both', color: '#334155', roughness: 0.34, metalness: 0.82, opacity: 1.0 },
  { id: 'stainless_steel', name: 'Stainless Steel', scope: 'both', color: '#e2e8f0', roughness: 0.14, metalness: 0.94, opacity: 1.0 },
  { id: 'kaca_bening', name: 'Kaca Tempered Bening', scope: 'both', color: '#7dd3fc', roughness: 0.08, metalness: 0.22, opacity: 0.38 },
  { id: 'kaca_smoke', name: 'Kaca Smoke Gelap', scope: 'both', color: '#334155', roughness: 0.09, metalness: 0.28, opacity: 0.56 },
  { id: 'keramik_marmer', name: 'Keramik / Marmer Putih', scope: 'both', color: '#e9eef2', roughness: 0.18, metalness: 0.08, opacity: 1.0 },
  { id: 'granit_beton', name: 'Granit / Beton Abu', scope: 'exterior', color: '#64748b', roughness: 0.55, metalness: 0.06, opacity: 1.0 },
  { id: 'kuningan', name: 'Kuningan / Handle Gold', scope: 'interior', color: '#d4a024', roughness: 0.22, metalness: 0.88, opacity: 1.0 },
];

export const PROPERTY_SUBCATEGORIES = [
  'Lemari / Wardrobe',
  'Kitchen Set / Kabinet',
  'Meja / Kursi',
  'Rak / Partisi',
  'Kanopi / Pergola',
  'Pagar / Gerbang',
  'Sanitari / Keramik',
  'Custom Bebas',
];

export function getPropertyMaterialPreset(matId = 'kayu_solid') {
  return PROPERTY_MATERIAL_PRESETS.find((m) => m.id === matId) || PROPERTY_MATERIAL_PRESETS[0];
}

export function createEmptyCustomProperty(count = 0, scope = 'interior') {
  return {
    id: `prop-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
    name: `Property Custom #${count + 1}`,
    scope,
    category: scope === 'exterior' ? 'Kanopi / Pergola' : 'Lemari / Wardrobe',
    defaultDimensions: [1.6, 2.0, 0.6],
    pricePerUnit: 3500000,
    isCustomProperty: true,
    parts: [],
  };
}

export function buildPropertyStarterTemplate(templateId = 'blank', count = 0) {
  const baseId = `prop-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;

  if (templateId === 'wardrobe') {
    return {
      id: baseId,
      name: `Lemari Pakaian 2 Pintu #${count + 1}`,
      scope: 'interior',
      category: 'Lemari / Wardrobe',
      defaultDimensions: [1.4, 2.1, 0.6],
      pricePerUnit: 4850000,
      isCustomProperty: true,
      parts: [
        { id: 'p-left', name: 'Sisi Kiri (Triplek)', shape: 'box', materialId: 'triplek_plywood', relPos: [-0.48, 0, 0], relSize: [0.04, 1.0, 1.0], rot: [0, 0, 0], color: '#d4b483', roughness: 0.6, metalness: 0.02, opacity: 1 },
        { id: 'p-right', name: 'Sisi Kanan (Triplek)', shape: 'box', materialId: 'triplek_plywood', relPos: [0.48, 0, 0], relSize: [0.04, 1.0, 1.0], rot: [0, 0, 0], color: '#d4b483', roughness: 0.6, metalness: 0.02, opacity: 1 },
        { id: 'p-top', name: 'Papan Atas', shape: 'box', materialId: 'kayu_solid', relPos: [0, 0.485, 0], relSize: [1.0, 0.03, 1.0], rot: [0, 0, 0], color: '#8a5224', roughness: 0.48, metalness: 0.05, opacity: 1 },
        { id: 'p-bot', name: 'Papan Bawah + Plint', shape: 'box', materialId: 'kayu_solid', relPos: [0, -0.47, 0], relSize: [1.0, 0.06, 1.0], rot: [0, 0, 0], color: '#8a5224', roughness: 0.48, metalness: 0.05, opacity: 1 },
        { id: 'p-back', name: 'Papan Belakang', shape: 'box', materialId: 'triplek_plywood', relPos: [0, 0, -0.48], relSize: [0.96, 0.96, 0.03], rot: [0, 0, 0], color: '#c4a474', roughness: 0.66, metalness: 0.02, opacity: 1 },
        { id: 'p-shelf1', name: 'Ambalan Rak 1', shape: 'box', materialId: 'triplek_plywood', relPos: [0, 0.16, -0.02], relSize: [0.92, 0.025, 0.88], rot: [0, 0, 0], color: '#d4b483', roughness: 0.62, metalness: 0.02, opacity: 1 },
        { id: 'p-shelf2', name: 'Ambalan Rak 2', shape: 'box', materialId: 'triplek_plywood', relPos: [0, -0.15, -0.02], relSize: [0.92, 0.025, 0.88], rot: [0, 0, 0], color: '#d4b483', roughness: 0.62, metalness: 0.02, opacity: 1 },
        { id: 'p-doorL', name: 'Pintu Kiri (HPL)', shape: 'box', materialId: 'hpl_putih', relPos: [-0.245, 0.01, 0.49], relSize: [0.47, 0.92, 0.03], rot: [0, 0, 0], color: '#f1f5f9', roughness: 0.4, metalness: 0.05, opacity: 1 },
        { id: 'p-doorR', name: 'Pintu Kanan (Kaca Smoke)', shape: 'box', materialId: 'kaca_smoke', relPos: [0.245, 0.01, 0.49], relSize: [0.47, 0.92, 0.025], rot: [0, 0, 0], color: '#334155', roughness: 0.09, metalness: 0.28, opacity: 0.52 },
        { id: 'p-hdlL', name: 'Handle Kiri (Stainless)', shape: 'cylinder', materialId: 'stainless_steel', relPos: [-0.05, 0.0, 0.52], relSize: [0.02, 0.22, 0.04], rot: [0, 0, 0], color: '#e2e8f0', roughness: 0.14, metalness: 0.94, opacity: 1 },
        { id: 'p-hdlR', name: 'Handle Kanan (Stainless)', shape: 'cylinder', materialId: 'stainless_steel', relPos: [0.05, 0.0, 0.52], relSize: [0.02, 0.22, 0.04], rot: [0, 0, 0], color: '#e2e8f0', roughness: 0.14, metalness: 0.94, opacity: 1 },
      ],
    };
  }

  if (templateId === 'kitchen_cabinet') {
    return {
      id: baseId,
      name: `Kitchen Set Meja Marmer #${count + 1}`,
      scope: 'interior',
      category: 'Kitchen Set / Kabinet',
      defaultDimensions: [2.4, 0.9, 0.65],
      pricePerUnit: 7200000,
      isCustomProperty: true,
      parts: [
        { id: 'kc-body', name: 'Kabinet Bawah (Kayu)', shape: 'box', materialId: 'kayu_solid', relPos: [0, -0.05, -0.02], relSize: [0.96, 0.86, 0.9], rot: [0, 0, 0], color: '#8a5224', roughness: 0.48, metalness: 0.05, opacity: 1 },
        { id: 'kc-top', name: 'Top Table Marmer Keramik', shape: 'box', materialId: 'keramik_marmer', relPos: [0, 0.45, 0], relSize: [1.0, 0.09, 1.0], rot: [0, 0, 0], color: '#f1f5f9', roughness: 0.16, metalness: 0.08, opacity: 1 },
        { id: 'kc-sink', name: 'Bak Cuci Stainless', shape: 'box', materialId: 'stainless_steel', relPos: [0.22, 0.495, 0], relSize: [0.28, 0.02, 0.68], rot: [0, 0, 0], color: '#e2e8f0', roughness: 0.14, metalness: 0.94, opacity: 1 },
        { id: 'kc-d1', name: 'Pintu Laci 1', shape: 'box', materialId: 'hpl_putih', relPos: [-0.31, -0.04, 0.45], relSize: [0.3, 0.78, 0.04], rot: [0, 0, 0], color: '#f8fafc', roughness: 0.4, metalness: 0.05, opacity: 1 },
        { id: 'kc-d2', name: 'Pintu Laci 2', shape: 'box', materialId: 'hpl_putih', relPos: [0.0, -0.04, 0.45], relSize: [0.3, 0.78, 0.04], rot: [0, 0, 0], color: '#f8fafc', roughness: 0.4, metalness: 0.05, opacity: 1 },
        { id: 'kc-d3', name: 'Pintu Laci 3', shape: 'box', materialId: 'hpl_putih', relPos: [0.31, -0.04, 0.45], relSize: [0.3, 0.78, 0.04], rot: [0, 0, 0], color: '#f8fafc', roughness: 0.4, metalness: 0.05, opacity: 1 },
      ],
    };
  }

  if (templateId === 'desk_steel') {
    return {
      id: baseId,
      name: `Meja Kerja Besi Kayu #${count + 1}`,
      scope: 'interior',
      category: 'Meja / Kursi',
      defaultDimensions: [1.5, 0.76, 0.75],
      pricePerUnit: 2450000,
      isCustomProperty: true,
      parts: [
        { id: 'dk-top', name: 'Daun Meja Kayu Solid', shape: 'box', materialId: 'kayu_solid', relPos: [0, 0.46, 0], relSize: [1.0, 0.07, 1.0], rot: [0, 0, 0], color: '#8a5224', roughness: 0.45, metalness: 0.05, opacity: 1 },
        { id: 'dk-l1', name: 'Kaki Besi Kiri Depan', shape: 'box', materialId: 'besi_hollow', relPos: [-0.46, -0.02, 0.44], relSize: [0.045, 0.92, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.3, metalness: 0.8, opacity: 1 },
        { id: 'dk-l2', name: 'Kaki Besi Kiri Belakang', shape: 'box', materialId: 'besi_hollow', relPos: [-0.46, -0.02, -0.44], relSize: [0.045, 0.92, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.3, metalness: 0.8, opacity: 1 },
        { id: 'dk-r1', name: 'Kaki Besi Kanan Depan', shape: 'box', materialId: 'besi_hollow', relPos: [0.46, -0.02, 0.44], relSize: [0.045, 0.92, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.3, metalness: 0.8, opacity: 1 },
        { id: 'dk-r2', name: 'Kaki Besi Kanan Belakang', shape: 'box', materialId: 'besi_hollow', relPos: [0.46, -0.02, -0.44], relSize: [0.045, 0.92, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.3, metalness: 0.8, opacity: 1 },
        { id: 'dk-bar', name: 'Palang Pengaku Bawah', shape: 'box', materialId: 'besi_hollow', relPos: [0, -0.35, -0.44], relSize: [0.92, 0.05, 0.05], rot: [0, 0, 0], color: '#1e293b', roughness: 0.3, metalness: 0.8, opacity: 1 },
      ],
    };
  }

  if (templateId === 'pergola_exterior') {
    return {
      id: baseId,
      name: `Kanopi Aluminium Kaca #${count + 1}`,
      scope: 'exterior',
      category: 'Kanopi / Pergola',
      defaultDimensions: [3.2, 2.7, 2.2],
      pricePerUnit: 8900000,
      isCustomProperty: true,
      parts: [
        { id: 'pg-c1', name: 'Tiang Alum. Kiri Depan', shape: 'box', materialId: 'aluminium_hitam', relPos: [-0.47, -0.02, 0.46], relSize: [0.05, 0.96, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.28, metalness: 0.8, opacity: 1 },
        { id: 'pg-c2', name: 'Tiang Alum. Kanan Depan', shape: 'box', materialId: 'aluminium_hitam', relPos: [0.47, -0.02, 0.46], relSize: [0.05, 0.96, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.28, metalness: 0.8, opacity: 1 },
        { id: 'pg-c3', name: 'Tiang Alum. Kiri Belakang', shape: 'box', materialId: 'aluminium_hitam', relPos: [-0.47, -0.02, -0.46], relSize: [0.05, 0.96, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.28, metalness: 0.8, opacity: 1 },
        { id: 'pg-c4', name: 'Tiang Alum. Kanan Belakang', shape: 'box', materialId: 'aluminium_hitam', relPos: [0.47, -0.02, -0.46], relSize: [0.05, 0.96, 0.06], rot: [0, 0, 0], color: '#1e293b', roughness: 0.28, metalness: 0.8, opacity: 1 },
        { id: 'pg-beam', name: 'Rangka Keliling Atas', shape: 'box', materialId: 'aluminium_hitam', relPos: [0, 0.46, 0], relSize: [1.0, 0.055, 1.0], rot: [0, 0, 0], color: '#1e293b', roughness: 0.28, metalness: 0.8, opacity: 1 },
        { id: 'pg-glass', name: 'Atap Kaca Tempered', shape: 'box', materialId: 'kaca_bening', relPos: [0, 0.49, 0], relSize: [0.96, 0.018, 0.96], rot: [0, 0, 0], color: '#7dd3fc', roughness: 0.08, metalness: 0.22, opacity: 0.42 },
      ],
    };
  }

  return createEmptyCustomProperty(count, 'interior');
}
