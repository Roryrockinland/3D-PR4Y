import { parseIFCString } from '../engine/ifcEngine';
import { extractEmbeddedPr4yPayloadFromText } from './projectEmbedCodec';
import { saveGlbAssetBuffer } from './glbAssetDb';

export const SUPPORTED_IMPORT_FORMATS = [
  { ext: '.3dpr4y.json', label: 'Project JSON', color: 'text-emerald-300 border-emerald-600/60 bg-emerald-950/50' },
  { ext: '.glb/.gltf', label: '3D GLB', color: 'text-cyan-300 border-cyan-600/60 bg-cyan-950/50' },
  { ext: '.obj', label: '3D OBJ', color: 'text-fuchsia-300 border-fuchsia-600/60 bg-fuchsia-950/50' },
  { ext: '.py', label: 'Blender .py', color: 'text-orange-300 border-orange-600/60 bg-orange-950/50' },
  { ext: '.dae', label: 'SketchUp .dae', color: 'text-rose-300 border-rose-600/60 bg-rose-950/50' },
  { ext: '.rb', label: 'SketchUp .rb', color: 'text-amber-300 border-amber-600/60 bg-amber-950/50' },
  { ext: '.ifc', label: 'BIM IFC4', color: 'text-yellow-300 border-yellow-600/60 bg-yellow-950/50' },
  { ext: '.dxf', label: 'AutoCAD DXF', color: 'text-sky-300 border-sky-600/60 bg-sky-950/50' },
  { ext: '.html', label: 'HTML5 3D / DED A3', color: 'text-violet-300 border-violet-600/60 bg-violet-950/50' },
  { ext: '.svg', label: 'DED A3 SVG', color: 'text-indigo-300 border-indigo-600/60 bg-indigo-950/50' },
  { ext: '.csv', label: 'RAB CSV', color: 'text-teal-300 border-teal-600/60 bg-teal-950/50' },
];

export const SUPPORTED_IMPORT_ACCEPT =
  '.json,.3dpr4y.json,.glb,.gltf,.obj,.py,.dae,.rb,.ifc,.dxf,.html,.htm,.svg,.csv';

function inferTypeFromTagOrName(rawType, rawName = '') {
  const s = `${rawType || ''} ${rawName || ''}`.toLowerCase();
  if (s.includes('wall') || s.includes('dinding')) return 'wall';
  if (s.includes('roof') || s.includes('atap')) return 'roof';
  if (s.includes('floor') || s.includes('slab') || s.includes('lantai')) return 'floor';
  if (s.includes('ceiling') || s.includes('plafon')) return 'ceiling';
  if (s.includes('column') || s.includes('kolom')) return 'column';
  if (s.includes('beam') || s.includes('balok')) return 'beam';
  if (s.includes('foundation') || s.includes('pondasi')) return 'foundation';
  if (s.includes('stair') || s.includes('tangga')) return 'stair';
  if (s.includes('pool') || s.includes('kolam')) return 'pool';
  if (s.includes('pipe') || s.includes('pipa')) return 'pipe';
  if (s.includes('duct')) return 'duct';
  if (s.includes('room') || s.includes('ruang')) return 'room';
  return 'wall';
}

function defaultMaterialForType(type) {
  const map = {
    wall: 'brick',
    roof: 'roofTile',
    floor: 'concrete',
    ceiling: 'ceiling_gypsum',
    column: 'concrete',
    beam: 'concrete',
    foundation: 'concrete',
    stair: 'stair_concrete',
    pool: 'pool_mosaic',
    pipe: 'pvcPipe',
    duct: 'steelDuct',
    room: 'room_granite',
  };
  return map[type] || 'concrete';
}

function makeElementFromBounds(name, bimType, minX, maxX, minY, maxY, minZ, maxZ, idx, activeLevel = 'L1') {
  const w = Number(Math.max(0.15, maxX - minX).toFixed(2));
  const h = Number(Math.max(0.08, maxY - minY).toFixed(2));
  const d = Number(Math.max(0.15, maxZ - minZ).toFixed(2));
  const cx = Number(((minX + maxX) / 2).toFixed(3));
  const cy = Number(((minY + maxY) / 2).toFixed(3));
  const cz = Number(((minZ + maxZ) / 2).toFixed(3));
  const type = inferTypeFromTagOrName(bimType, name);

  return {
    id: `el-imp-${type}-${Date.now().toString().slice(-4)}-${idx + 1}`,
    type,
    name: name || `${type.toUpperCase()} (${idx + 1})`,
    levelId: activeLevel,
    position: [cx, cy, cz],
    dimensions: [w, h, d],
    rotation: [0, 0, 0],
    material: defaultMaterialForType(type),
    hostId: null,
    ...(type === 'roof' ? { roofStyle: 'hip', pitchDeg: 28, overhang: 0.6, ridgeAxis: w >= d ? 'x' : 'z' } : {}),
  };
}

function parseGlbJsonChunk(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength < 20) return null;
  const view = new DataView(arrayBuffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) return null;
  const chunk0Len = view.getUint32(12, true);
  const chunk0Type = view.getUint32(16, true);
  if (chunk0Type !== 0x4e4f534a) return null;
  const jsonBytes = new Uint8Array(arrayBuffer, 20, Math.min(chunk0Len, arrayBuffer.byteLength - 20));
  const jsonText = new TextDecoder().decode(jsonBytes);
  return JSON.parse(jsonText);
}

function findPr4yPayloadInGltfJson(gltfJson) {
  if (!gltfJson || typeof gltfJson !== 'object') return null;
  if (gltfJson.asset?.extras?.pr4yProject) return gltfJson.asset.extras.pr4yProject;
  if (Array.isArray(gltfJson.scenes)) {
    for (const sc of gltfJson.scenes) {
      if (sc?.extras?.pr4yProject) return sc.extras.pr4yProject;
    }
  }
  if (Array.isArray(gltfJson.nodes)) {
    for (const nd of gltfJson.nodes) {
      if (nd?.extras?.pr4yProject) return nd.extras.pr4yProject;
    }
  }
  return null;
}

function parseLegacyStandaloneHtml(htmlText) {
  const elMatch = htmlText.match(/const\s+elements\s*=\s*(\[[\s\S]*?\]);\s*\r?\n\s*const\s+materials/);
  if (!elMatch) return null;
  try {
    const parsedEls = JSON.parse(elMatch[1]).map((el) => {
      const clean = { ...el };
      delete clean._stairPrimitives;
      delete clean._stairCurves;
      delete clean._stairGlass;
      delete clean._stairAnatomy;
      return clean;
    });
    let parsedMats = null;
    let parsedFams = null;
    const matMatch = htmlText.match(/const\s+materials\s*=\s*(\{[\s\S]*?\});\s*\r?\n\s*const\s+families/);
    if (matMatch) parsedMats = JSON.parse(matMatch[1]);
    const famMatch = htmlText.match(/const\s+families\s*=\s*(\[[\s\S]*?\]);/);
    if (famMatch) parsedFams = JSON.parse(famMatch[1]);
    const titleMatch = htmlText.match(/<title>(.*?)<\/title>/i);
    const projectName = titleMatch ? titleMatch[1].split('—')[0].trim() : 'Imported HTML5 3D';

    return {
      format: '3D-PR4Y-PROJECT',
      data: {
        elements: parsedEls,
        ...(parsedMats ? { materials: parsedMats } : {}),
        ...(parsedFams ? { families: parsedFams } : {}),
        budgetConfig: { projectName, mode: 'open', initialized: true },
      },
    };
  } catch {
    return null;
  }
}

function parseLegacyScriptMeshes(text, isRuby = false, activeLevel = 'L1') {
  const elements = [];
  const regex = isRuby
    ? /pr4y_add_mesh\([^,]+,[^,]+,[^,]+,\s*"([^"]+)",\s*"([^"]+)",\s*(\[\[[\s\S]*?\]\]),\s*\[/g
    : /create_mesh_object\("([^"]+)",\s*"([^"]+)",\s*(\[\([\s\S]*?\)\]),\s*\[/g;

  let m;
  let idx = 0;
  while ((m = regex.exec(text)) !== null) {
    const name = m[1];
    const cat = m[2];
    const vertsRaw = m[3];
    const tupRegex = isRuby
      ? /\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g
      : /\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/g;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    let count = 0;
    let tm;
    while ((tm = tupRegex.exec(vertsRaw)) !== null) {
      const bx = parseFloat(tm[1]);
      const by = parseFloat(tm[2]);
      const bz = parseFloat(tm[3]);
      const wx = bx;
      const wy = bz;
      const wz = -by;
      if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
      if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz;
      count++;
    }
    if (count >= 3 && Number.isFinite(minX)) {
      elements.push(makeElementFromBounds(name, cat, minX, maxX, minY, maxY, minZ, maxZ, idx++, activeLevel));
    }
  }
  return elements;
}

function parseLegacyColladaDAE(xmlText, activeLevel = 'L1') {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const geoms = Array.from(doc.getElementsByTagName('geometry'));
  const elements = [];

  geoms.forEach((geom, idx) => {
    const name = geom.getAttribute('name') || geom.getAttribute('id') || `DAE_Mesh_${idx + 1}`;
    const floatArr = geom.getElementsByTagName('float_array')[0];
    if (!floatArr || !floatArr.textContent) return;
    const nums = floatArr.textContent.trim().split(/\s+/).map(Number).filter(Number.isFinite);
    if (nums.length < 9) return;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i + 2 < nums.length; i += 3) {
      const x = nums[i], y = nums[i + 1], z = nums[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    elements.push(makeElementFromBounds(name, name, minX, maxX, minY, maxY, minZ, maxZ, idx, activeLevel));
  });
  return elements;
}

function parseLegacyDXF(dxfText, activeLevel = 'L1') {
  const lines = dxfText.split(/\r?\n/).map((l) => l.trim());
  const segments = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i] === '0' && lines[i + 1] === 'LINE') {
      let layer = 'BIM_WALL';
      let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
      let j = i + 2;
      while (j < lines.length - 1 && lines[j] !== '0') {
        const code = lines[j];
        const val = lines[j + 1];
        if (code === '8') layer = val;
        else if (code === '10') x1 = parseFloat(val) || 0;
        else if (code === '20') y1 = parseFloat(val) || 0;
        else if (code === '11') x2 = parseFloat(val) || 0;
        else if (code === '21') y2 = parseFloat(val) || 0;
        j += 2;
      }
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len >= 0.4) {
        segments.push({ layer, x1, z1: -y1, x2, z2: -y2, len });
      }
      i = j - 1;
    }
  }

  return segments.slice(0, 120).map((seg, idx) => {
    const cx = Number(((seg.x1 + seg.x2) / 2).toFixed(3));
    const cz = Number(((seg.z1 + seg.z2) / 2).toFixed(3));
    const rotY = Number(Math.atan2(-(seg.z2 - seg.z1), seg.x2 - seg.x1).toFixed(5));
    const type = inferTypeFromTagOrName(seg.layer, seg.layer);
    return {
      id: `el-dxf-${Date.now().toString().slice(-4)}-${idx + 1}`,
      type: type === 'floor' || type === 'roof' ? 'wall' : type,
      name: `DXF ${seg.layer} (${idx + 1})`,
      levelId: activeLevel,
      position: [cx, 1.75, cz],
      dimensions: [Number(seg.len.toFixed(2)), 3.5, 0.2],
      rotation: [0, rotY, 0],
      material: 'brick',
      hostId: null,
    };
  });
}

export async function importAnyProjectFile(file, fallbackActiveLevel = 'L1') {
  if (!file) throw new Error('Tidak ada file yang dipilih.');
  const name = file.name || 'project';
  const lower = name.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    return { kind: 'fullProject', payload: parsed, formatLabel: '3D-PR4Y Project JSON' };
  }

  if (lower.endsWith('.glb') || lower.endsWith('.gltf') || lower.endsWith('.obj')) {
    const isObj = lower.endsWith('.obj');
    const isGlb = lower.endsWith('.glb');
    const buf = await file.arrayBuffer();

    if (isGlb) {
      try {
        const gltfJson = parseGlbJsonChunk(buf);
        const embedded = findPr4yPayloadInGltfJson(gltfJson);
        if (embedded) {
          return { kind: 'fullProject', payload: embedded, formatLabel: '3D-PR4Y Binary GLB (100% Utuh)' };
        }
      } catch {
        // fallback ke external GLB
      }
    } else if (!isObj) {
      const text = new TextDecoder().decode(buf);
      try {
        const gltfJson = JSON.parse(text);
        const embedded = findPr4yPayloadInGltfJson(gltfJson);
        if (embedded) {
          return { kind: 'fullProject', payload: embedded, formatLabel: '3D-PR4Y glTF (100% Utuh)' };
        }
      } catch {
        // fallback ke external glTF
      }
    }

    // Persist raw model buffer in IndexedDB so it survives refresh & auto-save!
    const modelFormat = isObj ? 'obj' : isGlb ? 'glb' : 'gltf';
    const assetId = `${modelFormat}-imp-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`;
    try {
      await saveGlbAssetBuffer({
        id: assetId,
        name: name.replace(/\.(glb|gltf|obj)$/i, ''),
        fileName: name,
        category: 'model',
        format: modelFormat,
        source: 'local',
        buffer: buf.slice(0),
      });
    } catch {
      // Proceed with blob fallback if IndexedDB unavailable
    }

    const blobUrl = URL.createObjectURL(new Blob([buf]));
    return {
      kind: 'glbAsset',
      formatLabel: isObj ? 'Model 3D OBJ (Editable)' : 'Model 3D GLB/glTF (Editable)',
      asset: {
        id: assetId,
        customGlbId: assetId,
        modelFormat,
        name: name.replace(/\.(glb|gltf|obj)$/i, ''),
        category: isObj ? 'Imported OBJ' : 'Imported GLB',
        source: `File ${name}`,
        url: blobUrl,
        defaultDimensions: [4.0, 3.0, 4.0],
        pricePerUnit: 5000000,
        previewColor: isObj ? '#c084fc' : '#38bdf8',
        description: `Model 3D ${modelFormat.toUpperCase()} yang dimuat dari ${name} (bisa digeser, di-resize, diputar, & diwarnai).`,
      },
    };
  }

  const text = await file.text();

  // Langkah A: Cek Embedded Lossless 3D-PR4Y Project Snapshot (100% Sempurna untuk semua export v24.0+!)
  const embedded = extractEmbeddedPr4yPayloadFromText(text);
  if (embedded) {
    const extTag = lower.split('.').pop()?.toUpperCase() || 'FILE';
    return {
      kind: 'fullProject',
      payload: embedded,
      formatLabel: `3D-PR4Y Export .${extTag} (100% Utuh)`,
    };
  }

  // Langkah B: Fallback Native Parsers untuk file versi lama maupun file eksternal
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const legacyHtml = parseLegacyStandaloneHtml(text);
    if (legacyHtml) {
      return { kind: 'fullProject', payload: legacyHtml, formatLabel: 'HTML5 3D Standalone' };
    }
    throw new Error('File HTML ini tidak mengandung data model 3D-PR4Y. Gunakan file export HTML5 3D atau DED A3 terbaru.');
  }

  if (lower.endsWith('.ifc')) {
    const parsedIfc = parseIFCString(text);
    if (parsedIfc.length > 0) {
      return { kind: 'elementsBatch', elements: parsedIfc, formatLabel: 'BIM IFC4 (.ifc)' };
    }
    throw new Error('File IFC terbaca, tetapi tidak ditemukan geometri bangunan yang dapat diimpor.');
  }

  if (lower.endsWith('.py')) {
    const parsedPy = parseLegacyScriptMeshes(text, false, fallbackActiveLevel);
    if (parsedPy.length > 0) {
      return { kind: 'elementsBatch', elements: parsedPy, formatLabel: 'Blender Python (.py)' };
    }
    throw new Error('Script Python (.py) ini tidak berisi data geometri 3D-PR4Y yang dikenali.');
  }

  if (lower.endsWith('.rb')) {
    const parsedRb = parseLegacyScriptMeshes(text, true, fallbackActiveLevel);
    if (parsedRb.length > 0) {
      return { kind: 'elementsBatch', elements: parsedRb, formatLabel: 'SketchUp Ruby (.rb)' };
    }
    throw new Error('Script Ruby (.rb) ini tidak berisi data geometri 3D-PR4Y yang dikenali.');
  }

  if (lower.endsWith('.dae')) {
    const parsedDae = parseLegacyColladaDAE(text, fallbackActiveLevel);
    if (parsedDae.length > 0) {
      return { kind: 'elementsBatch', elements: parsedDae, formatLabel: 'SketchUp COLLADA (.dae)' };
    }
    throw new Error('File COLLADA (.dae) tidak memiliki mesh geometri yang valid.');
  }

  if (lower.endsWith('.dxf')) {
    const parsedDxf = parseLegacyDXF(text, fallbackActiveLevel);
    if (parsedDxf.length > 0) {
      return { kind: 'elementsBatch', elements: parsedDxf, formatLabel: 'AutoCAD DXF (.dxf)' };
    }
    throw new Error('File DXF tidak memiliki entitas garis (LINE) untuk dikonversi menjadi denah.');
  }

  if (lower.endsWith('.svg') || lower.endsWith('.csv')) {
    throw new Error(`File ${name} belum memiliki data proyek 3D-PR4Y tertanam. Export ulang dari 3D-PR4Y v24.0+ agar dapat dibuka kembali 100% utuh.`);
  }

  throw new Error(`Format file "${name}" belum didukung. Gunakan file hasil export 3D-PR4Y (.3dpr4y.json, .glb, .py, .dae, .rb, .ifc, .dxf, .html, .svg, .csv).`);
}
