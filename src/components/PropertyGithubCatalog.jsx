import React, { useEffect, useMemo, useState } from 'react';
import { useBimStore } from '../store/useBimStore';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import { saveGlbAssetBuffer, loadGlbAssetBuffer } from '../utils/glbAssetDb';
import {
  CATEGORY_FOLDER_MAP,
  downloadAndCachePublicGithubModel,
  fetchPublicGithubCategoryModels,
  MAX_GLB_BYTES,
} from '../utils/githubModelCatalog';

const LABELS = {
  door: 'Pintu',
  window: 'Jendela',
  furniture: 'Furnitur',
  sanitair: 'Sanitair',
  construction: 'Konstruksi',
  structure: 'Struktur',
  underground: 'Underground',
};

const TIER_BADGES = {
  FREE: 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40',
  PRO: 'bg-sky-500/20 text-sky-200 border border-sky-400/40',
  ENTERPRISE: 'bg-purple-500/25 text-purple-200 border border-purple-400/40',
};

async function downloadAndCacheExternalGlb(item, onProgress) {
  const rawUrl = String(item?.downloadUrl || '').trim();
  const parsed = new URL(rawUrl, window.location.origin);
  if (parsed.protocol !== 'https:' && parsed.origin !== window.location.origin) {
    throw new Error('URL model harus menggunakan HTTPS yang aman.');
  }
  if (Number(item?.sizeBytes) > MAX_GLB_BYTES) {
    throw new Error('Model melebihi batas 50 MB.');
  }
  const cached = await loadGlbAssetBuffer(item.id);
  if (cached) return { id: item.id, name: item.name, remoteUrl: parsed.href };

  const res = await fetch(parsed.href);
  if (!res.ok) throw new Error(`Gagal mengunduh model (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || Number(item.sizeBytes) || 0;
  if (total > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
  if (!res.body?.getReader) throw new Error('Browser tidak mendukung unduhan bertahap.');

  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > MAX_GLB_BYTES) throw new Error('Model melebihi batas 50 MB.');
      chunks.push(value);
      onProgress?.(total ? Math.min(99, Math.round((received / total) * 100)) : 0, received, total);
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }

  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const dv = new DataView(bytes.buffer);
  if (received < 12 || dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) {
    throw new Error('File bukan format GLB 2.0 yang valid.');
  }
  const fileName = item.fileName || `${String(item.name || 'model').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}.glb`;
  const result = await saveGlbAssetBuffer({
    id: item.id,
    name: item.name,
    fileName,
    category: item.category || 'furniture',
    source: item.source || 'portal',
    remoteUrl: parsed.href,
    buffer: bytes.buffer,
  });
  onProgress?.(100, received, received);
  return result;
}

function canUserAccessModelTier(tier, edition, policy) {
  const normalized = String(tier || 'FREE').toUpperCase();
  if (normalized === 'FREE') return true;
  if (policy && policy.freeAllModels === true) return true;
  if (policy && policy.proRequiresLicense === false && normalized === 'PRO') return true;
  if (normalized === 'PRO') return Boolean(edition.canUpdateModels || edition.isPro || edition.isEnterprise);
  if (normalized === 'ENTERPRISE') return Boolean(edition.isEnterprise);
  return false;
}

export default function PropertyGithubCatalog() {
  const selectedId = useBimStore((s) => s.selectedId);
  const selected = useBimStore((s) => s.elements.find((el) => el.id === s.selectedId));
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const edition = getEditionEntitlements(licenseInfo);

  const [policy, setPolicy] = useState(null);
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const [portalModels, setPortalModels] = useState([]);
  const [category, setCategory] = useState('door');
  const [githubItems, setGithubItems] = useState([]);
  const [modes, setModes] = useState({});
  const [failedImages, setFailedImages] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(0);
  const [revision, setRevision] = useState(0);

  // Pull BOTH policy AND enabled Admin-curated models from Portal API (if running online)
  useEffect(() => {
    let alive = true;
    fetch('/api/v1/features/policy', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) return null;
        const ct = r.headers.get('content-type') || '';
        return ct.includes('application/json') ? r.json() : null;
      })
      .then((d) => {
        if (!alive) return;
        if (d?.policy) setPolicy(d.policy);
        if (Array.isArray(d?.models)) {
          setPortalModels(d.models.filter((m) => m && m.enabled !== false && m.downloadUrl));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setPolicyLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [revision]);

  const portalDownloadItems = useMemo(() => {
    return portalModels
      .filter((m) => m.category === category && m.downloadUrl)
      .map((m) => ({
        id: `portal:${m.id}`,
        name: m.name,
        fileName: m.fileName || '',
        relPath: '',
        category: m.category,
        tier: m.tier || 'FREE',
        source: m.source || 'portal',
        sizeBytes: Number(m.sizeBytes) || 0,
        downloadUrl: m.downloadUrl,
        preview2d: m.preview2dUrl || m.previewUrl || '',
        preview3d: m.preview3dUrl || m.previewUrl || '',
        fromPortal: true,
      }));
  }, [portalModels, category]);

  const availableCategories = useMemo(() => {
    const base = Object.keys(CATEGORY_FOLDER_MAP);
    const extras = new Set(portalModels.map((m) => m.category).filter((c) => LABELS[c] && !base.includes(c)));
    return [...base, ...extras];
  }, [portalModels]);

  const canUpdateCatalog = Boolean(
    edition.canUpdateModels ||
    (policy && (policy.freeAllModels === true || policy.offlineAllowUpdates === true))
  );

  useEffect(() => {
    if (!policyLoaded) return;
    if (!canUpdateCatalog) {
      setLoading(false);
      setGithubItems([]);
      setMessage('Mode Offline / Gratis: hanya dapat memakai fitur bawaan tanpa update. Aktifkan lisensi Pro atau Enterprise untuk membuka update model 3D.');
      return;
    }
    // Skip redundant GitHub fetch if Portal already provides downloadable items for this category
    if (portalDownloadItems.length > 0) {
      setLoading(false);
      setGithubItems([]);
      setMessage(`${portalDownloadItems.length} model dari katalog Admin tersedia.`);
      return;
    }
    if (!CATEGORY_FOLDER_MAP[category]) {
      setLoading(false);
      setGithubItems([]);
      setMessage('Belum ada model GLB di kategori ini.');
      return;
    }

    let alive = true;
    setLoading(true);
    setGithubItems([]);
    setMessage('');
    fetchPublicGithubCategoryModels(category)
      .then((result) => {
        if (alive) {
          setGithubItems(result.items.map((it) => ({ ...it, tier: 'FREE', fromPortal: false })));
          setMessage(result.message);
        }
      })
      .catch((err) => {
        if (alive) setMessage(err.message || 'Gagal membaca katalog.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [category, revision, canUpdateCatalog, policyLoaded, portalDownloadItems.length]);

  const items = portalDownloadItems.length > 0 ? portalDownloadItems : githubItems;

  const compatible =
    selected &&
    (category === 'door'
      ? selected.type === 'door'
      : category === 'window'
      ? selected.type === 'window'
      : selected.type === 'family' || selected.type === 'column' || selected.type === 'glbmodel');

  const apply = async (item) => {
    if (!compatible || busy) return;
    const allowed = canUserAccessModelTier(item.tier, edition, policy);
    if (!allowed) {
      setMessage(`Model ini khusus lisensi ${item.tier === 'ENTERPRISE' ? 'Enterprise (Premium)' : 'Pro / Enterprise (Premium)'}.`);
      return;
    }
    const targetId = selectedId;
    setBusy(item.id);
    setProgress(0);
    setMessage('');
    try {
      const asset = item.fromPortal
        ? await downloadAndCacheExternalGlb(item, setProgress)
        : await downloadAndCachePublicGithubModel(item, setProgress);
      const state = useBimStore.getState();
      const target = state.elements.find((el) => el.id === targetId);
      if (!target || state.selectedId !== targetId) {
        setMessage('Model tersimpan di cache; pilih kembali elemen untuk memasangnya.');
        return;
      }
      state.updateElement(targetId, {
        customGlbId: asset.id,
        customGlbName: asset.name,
        customGlbUrl: asset.remoteUrl || '',
        glbRotYDeg: target.glbRotYDeg ?? 0,
        glbScaleZ: target.glbScaleZ ?? 1,
        glbOffsetZ: target.glbOffsetZ ?? 0,
      });
      const updated = useBimStore.getState().elements.find((el) => el.id === targetId);
      if (!updated || updated.customGlbId !== asset.id || updated.customGlbName !== asset.name) {
        setMessage('Model tersimpan di cache, tetapi perubahan elemen tidak diterapkan.');
        return;
      }
      useBimStore.getState().setStatusMessage(`Model "${asset.name}" diterapkan pada ${target.name || target.type}.`);
      setMessage(`Model "${asset.name}" terpasang.`);
    } catch (err) {
      setMessage(err.message || 'Gagal mengunduh model.');
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="rounded-xl border border-cyan-700/60 bg-slate-950/80 p-2 space-y-2 text-xs" aria-label="Katalog model 3D">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-cyan-300 flex items-center gap-1 flex-wrap">
          Katalog model 3D
          <span className="rounded px-1.5 py-0.5 text-[10px] font-bold bg-purple-700/60 text-purple-100 uppercase">
            {edition.editionTier}
          </span>
          {policy?.freeAllModels ? (
            <span className="rounded px-1.5 py-0.5 text-[9.5px] font-bold bg-emerald-600/30 text-emerald-200 border border-emerald-400/40">
              ALL FREE
            </span>
          ) : null}
        </strong>
        {canUpdateCatalog ? (
          <button
            type="button"
            className="text-sky-300 hover:text-white"
            onClick={() => {
              setFailedImages({});
              setRevision((n) => n + 1);
            }}
            disabled={loading}
          >
            Muat ulang
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1">
        {availableCategories.map((key) => (
          <button
            type="button"
            key={key}
            onClick={() => setCategory(key)}
            aria-pressed={category === key}
            className={`px-2 py-1 rounded ${category === key ? 'bg-cyan-700 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            {LABELS[key] || key}
          </button>
        ))}
      </div>

      <p className="text-slate-400">
        Pilih {category === 'door' ? 'elemen pintu' : category === 'window' ? 'elemen jendela' : 'elemen family/objek'} untuk memasang. Pratinjau hanya gambar; GLB diunduh saat dipasang (maks. 50 MB).
      </p>

      {loading && <p className="text-slate-400">Memuat katalog…</p>}
      {message && (
        <p role="status" className="text-slate-300">
          {message}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => {
          const mode = modes[item.id] || '2d';
          const image = mode === '2d' ? item.preview2d : item.preview3d;
          const allowed = canUserAccessModelTier(item.tier, edition, policy);
          const effectiveBadge = policy?.freeAllModels ? 'FREE' : String(item.tier || 'FREE').toUpperCase();
          return (
            <div key={item.id} className="rounded-lg border border-slate-700 p-1.5 space-y-1">
              <div className="relative h-20 bg-slate-900 flex items-center justify-center overflow-hidden rounded">
                {image && !failedImages[image] ? (
                  <img
                    src={image}
                    alt={`Pratinjau ${mode.toUpperCase()} ${item.name}`}
                    loading="lazy"
                    className="w-full h-full object-contain"
                    onError={() => setFailedImages((prev) => ({ ...prev, [image]: true }))}
                  />
                ) : (
                  <span className="text-slate-500 text-center text-[10px] px-1">
                    Gambar {mode.toUpperCase()} tidak tersedia
                  </span>
                )}
                <span className={`absolute top-1 left-1 rounded px-1 py-0.5 text-[8.5px] font-bold ${TIER_BADGES[effectiveBadge] || TIER_BADGES.FREE}`}>
                  {effectiveBadge}
                </span>
                <div className="absolute top-1 right-1 flex gap-0.5 rounded bg-slate-950/90 p-0.5">
                  {['2d', '3d'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-label={`Pratinjau ${m.toUpperCase()} ${item.name}`}
                      aria-pressed={mode === m}
                      onClick={() => setModes((prev) => ({ ...prev, [item.id]: m }))}
                      className={`px-1.5 rounded ${mode === m ? 'bg-cyan-700 text-white' : 'bg-slate-800 text-slate-400'}`}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-slate-200 break-words leading-tight">{item.name}</div>
              <button
                type="button"
                disabled={!compatible || !!busy || !allowed || item.sizeBytes > MAX_GLB_BYTES}
                onClick={() => apply(item)}
                className="w-full rounded bg-sky-700 px-1 py-1 text-white disabled:opacity-40"
              >
                {busy === item.id
                  ? `Mengunduh ${progress}%`
                  : !allowed
                  ? `Khusus ${item.tier}`
                  : 'Unduh & pasang'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
