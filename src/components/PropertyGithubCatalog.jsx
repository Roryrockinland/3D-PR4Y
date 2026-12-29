import React, { useEffect, useState } from 'react';
import { useBimStore } from '../store/useBimStore';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import { CATEGORY_FOLDER_MAP, downloadAndCachePublicGithubModel, fetchPublicGithubCategoryModels, MAX_GLB_BYTES } from '../utils/githubModelCatalog';

const LABELS = { door: 'Pintu', window: 'Jendela', furniture: 'Furnitur', sanitair: 'Sanitair' };

export default function PropertyGithubCatalog() {
  const selectedId = useBimStore((s) => s.selectedId);
  const selected = useBimStore((s) => s.elements.find((el) => el.id === s.selectedId));
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const edition = getEditionEntitlements(licenseInfo);
  const [policy, setPolicy] = useState(null);
  const [category, setCategory] = useState('door');
  const [items, setItems] = useState([]);
  const [modes, setModes] = useState({});
  const [failedImages, setFailedImages] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState(0);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch('/api/v1/features/policy', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.policy) setPolicy(d.policy);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const canUpdateCatalog = Boolean(
    edition.canUpdateModels ||
    (policy && policy.offlineAllowUpdates === true)
  );

  useEffect(() => {
    if (!canUpdateCatalog) {
      setLoading(false);
      setItems([]);
      setMessage('Mode Offline / Gratis: hanya dapat memakai fitur bawaan tanpa update. Aktifkan lisensi Pro atau Enterprise untuk update model 3D.');
      return;
    }
    let alive = true;
    setLoading(true);
    setItems([]);
    setMessage('');
    fetchPublicGithubCategoryModels(category).then((result) => {
      if (alive) { setItems(result.items); setMessage(result.message); }
    }).catch((err) => { if (alive) setMessage(err.message || 'Gagal membaca katalog.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [category, revision, canUpdateCatalog]);

  const compatible = selected && (category === 'door' ? selected.type === 'door' : category === 'window' ? selected.type === 'window' : selected.type === 'family');
  const apply = async (item) => {
    if (!compatible || busy) return;
    const targetId = selectedId;
    setBusy(item.id);
    setProgress(0);
    setMessage('');
    try {
      const asset = await downloadAndCachePublicGithubModel(item, setProgress);
      const state = useBimStore.getState();
      const target = state.elements.find((el) => el.id === targetId);
      if (!target || state.selectedId !== targetId) {
        setMessage('Model tersimpan di cache; pilih kembali elemen untuk memasangnya.');
        return;
      }
      state.updateElement(targetId, { customGlbId: asset.id, customGlbName: asset.name, customGlbUrl: asset.remoteUrl || '', glbRotYDeg: target.glbRotYDeg ?? 0, glbScaleZ: target.glbScaleZ ?? 1, glbOffsetZ: target.glbOffsetZ ?? 0 });
      const updated = useBimStore.getState().elements.find((el) => el.id === targetId);
      if (!updated || updated.customGlbId !== asset.id || updated.customGlbName !== asset.name) {
        setMessage('Model tersimpan di cache, tetapi perubahan elemen tidak diterapkan.');
        return;
      }
      useBimStore.getState().setStatusMessage(`Model "${asset.name}" diterapkan pada ${target.name || target.type}.`);
      setMessage(`Model "${asset.name}" terpasang.`);
    } catch (err) { setMessage(err.message || 'Gagal mengunduh model.'); }
    finally { setBusy(''); }
  };

  return (
    <section className="rounded-xl border border-cyan-700/60 bg-slate-950/80 p-2 space-y-2 text-xs" aria-label="Katalog model GitHub">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-cyan-300">
          Katalog model 3D{' '}
          <span className="ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold bg-purple-700/60 text-purple-100 uppercase">
            {edition.editionTier}
          </span>
        </strong>
        {canUpdateCatalog ? (
          <button type="button" className="text-sky-300 hover:text-white" onClick={() => { setFailedImages({}); setRevision((n) => n + 1); }} disabled={loading}>Muat ulang</button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1">
        {Object.keys(CATEGORY_FOLDER_MAP).map((key) => <button type="button" key={key} onClick={() => setCategory(key)} aria-pressed={category === key} className={`px-2 py-1 rounded ${category === key ? 'bg-cyan-700 text-white' : 'bg-slate-800 text-slate-300'}`}>{LABELS[key]}</button>)}
      </div>
      <p className="text-slate-400">Pilih {category === 'door' ? 'elemen pintu' : category === 'window' ? 'elemen jendela' : 'elemen family'} untuk memasang. Pratinjau hanya gambar; GLB diunduh saat dipasang (maks. 50 MB). Model custom belum tentu ikut dalam ekspor 3D.</p>
      {loading && <p className="text-slate-400">Memuat katalog…</p>}
      {message && <p role="status" className="text-slate-300">{message}</p>}
      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => {
          const mode = modes[item.id] || '2d';
          const image = mode === '2d' ? item.preview2d : item.preview3d;
          return <div key={item.id} className="rounded-lg border border-slate-700 p-1.5 space-y-1">
            <div className="relative h-20 bg-slate-900 flex items-center justify-center overflow-hidden rounded">
              {image && !failedImages[image] ? <img src={image} alt={`Pratinjau ${mode.toUpperCase()} ${item.name}`} loading="lazy" className="w-full h-full object-contain" onError={() => setFailedImages((prev) => ({ ...prev, [image]: true }))} /> : <span className="text-slate-500 text-center">Gambar {mode.toUpperCase()} tidak tersedia</span>}
              <div className="absolute top-1 right-1 flex gap-0.5 rounded bg-slate-950/90 p-0.5">{['2d', '3d'].map((m) => <button key={m} type="button" aria-label={`Pratinjau ${m.toUpperCase()} ${item.name}`} aria-pressed={mode === m} onClick={() => setModes((prev) => ({ ...prev, [item.id]: m }))} className={`px-1.5 rounded ${mode === m ? 'bg-cyan-700 text-white' : 'bg-slate-800 text-slate-400'}`}>{m.toUpperCase()}</button>)}</div>
            </div>
            <div className="text-slate-200 break-words">{item.name}</div>
            <button type="button" disabled={!compatible || !!busy || item.sizeBytes > MAX_GLB_BYTES} onClick={() => apply(item)} className="w-full rounded bg-sky-700 px-1 py-1 text-white disabled:opacity-40">{busy === item.id ? `Mengunduh ${progress}%` : 'Unduh & pasang'}</button>
          </div>;
        })}
      </div>
    </section>
  );
}
