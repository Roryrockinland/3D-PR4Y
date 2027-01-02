/**
 * Portable Zero-Server Project Bundle (.3dpr4y)
 * Bundles full BIM project JSON + ALL referenced binary .glb/.gltf/.obj assets
 * from IndexedDB (PR4Y_GLB_ASSETS) into a single gzip-compressed file using
 * native browser CompressionStream / DecompressionStream (0 backend load, 0 extra deps).
 */

import { buildFullProjectPayload, saveProjectAutoBackup } from './projectPersistence';
import { listGlbAssets, loadGlbAssetBuffer, saveGlbAssetBuffer } from './glbAssetDb';

const MAGIC = new Uint8Array([0x50, 0x52, 0x34, 0x59, 0x42, 0x4e, 0x44, 0x4c]); // "PR4YBNDL"
const BUNDLE_VERSION = 1;

function sanitizeFileName(name) {
  return (
    String(name || '3d-pr4y-project')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || '3d-pr4y-project'
  );
}

function hasMagic(bytes) {
  if (!bytes || bytes.length < MAGIC.length + 8) return false;
  for (let i = 0; i < MAGIC.length; i += 1) {
    if (bytes[i] !== MAGIC[i]) return false;
  }
  return true;
}

function isGzip(bytes) {
  return bytes && bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

async function gzipCompress(uint8) {
  if (typeof CompressionStream === 'undefined') return uint8;
  const cs = new CompressionStream('gzip');
  const stream = new Blob([uint8]).stream().pipeThrough(cs);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function gzipDecompress(uint8) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser ini belum mendukung DecompressionStream untuk membaca paket .3dpr4y terkompresi.');
  }
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([uint8]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Checks whether a File object should be treated as a .3dpr4y binary bundle
 * (vs legacy .3dpr4y.json text JSON).
 */
export function isCompressedProjectBundleFile(file) {
  const name = String(file?.name || '').toLowerCase();
  return name.endsWith('.3dpr4y') && !name.endsWith('.3dpr4y.json');
}

/**
 * Exports full project + all referenced GLB/GLTF/OBJ binaries into a single
 * gzip-compressed `.3dpr4y` file downloaded directly to the user's device.
 * Zero server / cloud bandwidth used.
 */
export async function exportCompressedProjectBundle(state) {
  const payload = buildFullProjectPayload(state);
  saveProjectAutoBackup(state);

  // Gather unique customGlbId references from all elements & customGlbAssets
  const idSet = new Set();
  for (const el of state?.elements || []) {
    if (el?.customGlbId) idSet.add(el.customGlbId);
  }
  for (const a of state?.customGlbAssets || []) {
    if (a?.customGlbId) idSet.add(a.customGlbId);
  }

  let allMeta = [];
  try {
    allMeta = await listGlbAssets(null);
  } catch {
    allMeta = [];
  }
  const metaMap = new Map(allMeta.map((m) => [m.id, m]));

  const glbEntries = [];
  const binaryChunks = [];
  let offset = 0;

  for (const id of idSet) {
    const buffer = await loadGlbAssetBuffer(id).catch(() => null);
    if (!buffer || !(buffer instanceof ArrayBuffer) || buffer.byteLength === 0) continue;
    const meta = metaMap.get(id) || {};
    const bytes = new Uint8Array(buffer);
    glbEntries.push({
      id,
      name: meta.name || id,
      fileName: meta.fileName || `${id}.${meta.format || 'glb'}`,
      category: meta.category || 'furniture',
      format: meta.format || 'glb',
      source: meta.source || 'local',
      remoteUrl: meta.remoteUrl || '',
      sizeBytes: bytes.byteLength,
      offset,
      length: bytes.byteLength,
    });
    binaryChunks.push(bytes);
    offset += bytes.byteLength;
  }

  const headerObj = {
    version: BUNDLE_VERSION,
    project: payload,
    glbAssets: glbEntries,
  };
  const headerBytes = new TextEncoder().encode(JSON.stringify(headerObj));

  // Container layout: [8B MAGIC][4B VERSION LE][4B HEADER_LEN LE][HEADER JSON][RAW GLB CHUNKS]
  const rawLen = MAGIC.length + 8 + headerBytes.byteLength + offset;
  const rawBytes = new Uint8Array(rawLen);
  const view = new DataView(rawBytes.buffer);

  rawBytes.set(MAGIC, 0);
  view.setUint32(8, BUNDLE_VERSION, true);
  view.setUint32(12, headerBytes.byteLength, true);
  rawBytes.set(headerBytes, 16);

  let writePos = 16 + headerBytes.byteLength;
  for (const chunk of binaryChunks) {
    rawBytes.set(chunk, writePos);
    writePos += chunk.byteLength;
  }

  const compressed = await gzipCompress(rawBytes);
  const baseName = sanitizeFileName(payload.summary.projectName);
  const filename = `${baseName}.3dpr4y`;

  const blob = new Blob([compressed], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    filename,
    glbCount: glbEntries.length,
    rawBytes: rawBytes.byteLength,
    compressedBytes: compressed.byteLength,
  };
}

/**
 * Reads a `.3dpr4y` compressed project bundle, extracts every embedded GLB/GLTF/OBJ
 * back into IndexedDB (PR4Y_GLB_ASSETS) on the current device/browser, and returns
 * the parsed project payload ready for `loadFullProjectState`.
 */
export async function importCompressedProjectBundle(file) {
  const arrBuf = await file.arrayBuffer();
  let bytes = new Uint8Array(arrBuf);

  if (isGzip(bytes)) {
    bytes = await gzipDecompress(bytes);
  }

  if (!hasMagic(bytes)) {
    throw new Error('Header file .3dpr4y tidak valid atau file rusak.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLen = view.getUint32(12, true);
  const headerStart = 16;
  const headerEnd = headerStart + headerLen;
  if (headerEnd > bytes.byteLength) {
    throw new Error('Isi header file .3dpr4y terpotong.');
  }

  const headerText = new TextDecoder().decode(bytes.subarray(headerStart, headerEnd));
  const header = JSON.parse(headerText);
  const payload = header?.project;
  const glbAssets = Array.isArray(header?.glbAssets) ? header.glbAssets : [];

  let restoredGlbCount = 0;
  for (const entry of glbAssets) {
    const start = headerEnd + (Number(entry.offset) || 0);
    const len = Number(entry.length) || 0;
    if (!entry.id || len <= 0 || start + len > bytes.byteLength) continue;

    // Copy slice into a standalone ArrayBuffer so IndexedDB stores clean bytes
    const glbSlice = bytes.slice(start, start + len).buffer;
    try {
      await saveGlbAssetBuffer({
        id: entry.id,
        name: entry.name || entry.id,
        fileName: entry.fileName || `${entry.id}.${entry.format || 'glb'}`,
        category: entry.category || 'furniture',
        format: entry.format || 'glb',
        source: entry.source || 'bundle',
        remoteUrl: entry.remoteUrl || '',
        buffer: glbSlice,
      });
      restoredGlbCount += 1;
    } catch (err) {
      console.warn('Gagal memulihkan aset GLB dari bundle:', entry.id, err);
    }
  }

  return {
    payload,
    glbCount: restoredGlbCount,
  };
}
