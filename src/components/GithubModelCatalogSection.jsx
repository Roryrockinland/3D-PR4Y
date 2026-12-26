import React, { useEffect, useState } from 'react';
import {
  Upload,
  Download,
  RotateCw,
  Trash2,
  CheckCircle2,
  Box,
  Sparkles,
  Cloud,
  HardDrive,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useT } from '../utils/i18n';
import {
  saveGlbAssetFile,
  listGlbAssets,
  deleteGlbAsset,
  clearAllGlbCache,
  getGlbCacheStats,
} from '../utils/glbAssetDb';
import {
  loadGithubCatalogConfig,
  saveGithubCatalogConfig,
  fetchGithubCategoryModels,
  downloadAndCacheGithubModel,
} from '../utils/githubModelCatalog';

function inferCatalogCategory(selected) {
  if (!selected) return 'door';
  if (selected.type === 'door') return 'door';
  if (selected.type === 'window') return 'window';
  const nm = String(selected.name || selected.familyId || '').toLowerCase();
  if (nm.includes('kloset') || nm.includes('toilet') || nm.includes('wastafel') || nm.includes('shower') || nm.includes('bath') || nm.includes('sink')) {
    return 'sanitair';
  }
  return 'furniture';
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
  return (b / (1024 * 1024)).toFixed(2) + ' MB';
}

function CardBlueprintPreview({ category, mode }) {
  if (mode === '3d') {
    return (
      <svg viewBox="0 0 120 68" className="w-full h-full">
        <defs>
          <linearGradient id="glbIsoBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
        </defs>
        <rect width="120" height="68" fill="url(#glbIsoBg)" />
        {category === 'door' ? (
          <g>
            <polygon points="40,12 76,6 82,10 82,58 46,64 40,60" fill="#78350f" stroke="#fbbf24" strokeWidth="1.2" />
            <polygon points="46,16 76,11 76,56 46,61" fill="#92400e" />
            <circle cx="71" cy="36" r="2.2" fill="#fde68a" />
          </g>
        ) : category === 'window' ? (
          <g>
            <polygon points="32,16 86,10 86,52 32,58" fill="#0ea5e9" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1.6" />
            <line x1="59" y1="13" x2="59" y2="55" stroke="#e0f2fe" strokeWidth="1.5" />
          </g>
        ) : (
          <g>
            <polygon points="30,36 60,22 90,36 60,50" fill="#38bdf8" fillOpacity="0.3" stroke="#38bdf8" strokeWidth="1.3" />
            <polygon points="30,36 60,50 60,62 30,48" fill="#1e3a5f" stroke="#38bdf8" strokeWidth="1" />
            <polygon points="90,36 60,50 60,62 90,48" fill="#0f2942" stroke="#38bdf8" strokeWidth="1" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 68" className="w-full h-full" style={{ background: '#071b33' }}>
      <line x1="12" y1="52" x2="108" y2="52" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 2" />
      {category === 'door' ? (
        <g>
          <rect x="34" y="48" width="4" height="8" fill="#e0f2fe" />
          <rect x="82" y="48" width="4" height="8" fill="#e0f2fe" />
          <line x1="38" y1="52" x2="38" y2="12" stroke="#fbbf24" strokeWidth="2.2" />
          <path d="M 38 12 A 44 44 0 0 1 82 52" fill="none" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="3 2" />
        </g>
      ) : category === 'window' ? (
        <g>
          <rect x="24" y="46" width="72" height="10" fill="rgba(56,189,248,0.2)" stroke="#e0f2fe" strokeWidth="1.5" />
          <line x1="24" y1="51" x2="96" y2="51" stroke="#38bdf8" strokeWidth="1.5" />
        </g>
      ) : (
        <g>
          <rect x="34" y="18" width="52" height="30" rx="3" fill="rgba(56,189,248,0.18)" stroke="#e0f2fe" strokeWidth="1.4" />
          <line x1="34" y1="26" x2="86" y2="26" stroke="#38bdf8" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}

export default function GithubModelCatalogSection({ selected }) {
  const updateElement = useBimStore((s) => s.updateElement);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const { t } = useT();

  const category = inferCatalogCategory(selected);
  const [config, setConfig] = useState(() => loadGithubCatalogConfig());
  const [showRepoCfg, setShowRepoCfg] = useState(false);
  const [remoteModels, setRemoteModels] = useState([]);
  const [cachedAssets, setCachedAssets] = useState([]);
  const [cacheStats, setCacheStats] = useState({ count: 0, totalBytes: 0 });
  const [cardModes, setCardModes] = useState({});
  const [selectedCard, setSelectedCard] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);
  const [notice, setNotice] = useState('');

  const refreshLocalCache = async () => {
    try {
      const [list, stats] = await Promise.all([listGlbAssets(category), getGlbCacheStats()]);
      setCachedAssets(list);
      setCacheStats(stats);
    } catch {
      // IndexedDB tidak tersedia
    }
  };

  const refreshRemoteCatalog = async (cfgToUse = config) => {
    if (!cfgToUse.repo) {
      setRemoteModels([]);
      return;
    }
    setLoadingList(true);
    setNotice('');
    try {
      const res = await fetchGithubCategoryModels(category, cfgToUse);
      setRemoteModels(res.items || []);
      setNotice(res.message || '');
    } catch (err) {
      setNotice(err?.message || 'Gagal membaca katalog GitHub.');
      setRemoteModels([]);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    refreshLocalCache();
    if (config.repo) refreshRemoteCatalog(config);
    setSelectedCard(null);
  }, [selected?.id, category]);

  if (!selected || !['door', 'window', 'family'].includes(selected.type)) return null;

  const isUsingGlb = Boolean(selected.customGlbId || selected.customGlbUrl);
  const cachedIdSet = new Set(cachedAssets.map((c) => c.id));

  const applyModelToElement = (meta) => {
    updateElement(selected.id, {
      customGlbId: meta.id,
      customGlbName: meta.name,
      customGlbUrl: meta.remoteUrl || '',
      glbRotYDeg: selected.glbRotYDeg ?? 0,
      glbScaleZ: selected.glbScaleZ ?? 1.0,
      glbOffsetZ: selected.glbOffsetZ ?? 0,
    });
    if (typeof setStatusMessage === 'function') {
      setStatusMessage('Model .GLB "' + meta.name + '" diterapkan pada ' + (selected.name || selected.type) + '.');
    }
  };

  const handleSaveRepoConfig = () => {
    saveGithubCatalogConfig(config);
    setShowRepoCfg(false);
    refreshRemoteCatalog(config);
  };

  const handleDownloadAndApply = async () => {
    if (!selectedCard) return;
    const existing = cachedAssets.find((c) => c.id === selectedCard.id);
    if (existing) {
      applyModelToElement(existing);
      return;
    }

    setDownloading(true);
    setDownloadPct(5);
    setNotice('');
    try {
      const saved = await downloadAndCacheGithubModel(selectedCard, (pct) => setDownloadPct(pct), config);
      await refreshLocalCache();
      applyModelToElement(saved);
      setNotice('Berhasil diunduh & disimpan ke cache offline!');
    } catch (err) {
      setNotice(err?.message || 'Gagal mengunduh model .GLB.');
    } finally {
      setDownloading(false);
    }
  };

  const handleUploadLocal = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDownloading(true);
    setNotice('');
    try {
      const saved = await saveGlbAssetFile(file, category);
      await refreshLocalCache();
      applyModelToElement(saved);
      setNotice('File lokal "' + saved.name + '" tersimpan permanen.');
    } catch (err) {
      setNotice(err?.message || 'Gagal mengunggah .GLB.');
    } finally {
      setDownloading(false);
    }
  };

  const handleApplyToAllSameType = () => {
    if (!isUsingGlb) return;
    useBimStore.setState((s) => ({
      elements: (s.elements || []).map((el) =>
        el.type === selected.type
          ? {
              ...el,
              customGlbId: selected.customGlbId || '',
              customGlbUrl: selected.customGlbUrl || '',
              customGlbName: selected.customGlbName || 'Model GLB',
              glbRotYDeg: selected.glbRotYDeg ?? 0,
              glbScaleZ: selected.glbScaleZ ?? 1.0,
              glbOffsetZ: selected.glbOffsetZ ?? 0,
            }
          : el
      ),
      statusMessage: 'Model .GLB diterapkan ke seluruh elemen "' + selected.type + '"!',
    }));
  };

  const handleResetStandard = () => {
    updateElement(selected.id, { customGlbId: '', customGlbUrl: '', customGlbName: '' });
  };

  const handleClearCache = async () => {
    await clearAllGlbCache();
    await refreshLocalCache();
    setNotice('Seluruh cache GLB IndexedDB telah dibersihkan.');
  };

  return (
    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-950/90 border border-cyan-500/50 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-1">
        <span className="font-extrabold text-cyan-300 flex items-center gap-1.5 text-[11px]">
          <Box size={13} /> {t('glbCatalogTitle')}
        </span>
        <div className="flex items-center gap-1">
          {isUsingGlb && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-500/50 text-[9px] font-bold text-emerald-300">
              GLB
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowRepoCfg((v) => !v)}
            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Atur Repository GitHub (/models/door, /windows, /furniture, /sanitair)"
          >
            <Settings size={12} />
          </button>
        </div>
      </div>

      {showRepoCfg && (
        <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 space-y-1.5 text-[10.5px]">
          <div className="font-bold text-sky-300 flex items-center gap-1">
            <Cloud size={11} /> Konfigurasi Repo GitHub (.GLB)
          </div>
          <input
            type="text"
            value={config.repo}
            onChange={(e) => setConfig({ ...config, repo: e.target.value })}
            placeholder="username/nama-repo"
            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10.5px]"
          />
          <div className="grid grid-cols-2 gap-1">
            <input
              type="text"
              value={config.branch}
              onChange={(e) => setConfig({ ...config, branch: e.target.value })}
              placeholder="main"
              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10.5px]"
            />
            <input
              type="password"
              value={config.token}
              onChange={(e) => setConfig({ ...config, token: e.target.value })}
              placeholder="Token (opsional private)"
              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10.5px]"
            />
          </div>
          <input
            type="text"
            value={config.proxyBaseUrl}
            onChange={(e) => setConfig({ ...config, proxyBaseUrl: e.target.value })}
            placeholder="Proxy URL (opsional untuk repo private publik)"
            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-mono text-[10px]"
          />
          <button
            type="button"
            onClick={handleSaveRepoConfig}
            className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold"
          >
            Simpan &amp; Muat Folder /models/{category}
          </button>
        </div>
      )}

      {config.repo ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span className="truncate font-mono text-sky-300">{config.repo}/models/{category}</span>
            <button
              type="button"
              onClick={() => refreshRemoteCatalog(config)}
              className="p-1 rounded hover:bg-slate-800 text-slate-300"
              title="Muat ulang daftar dari GitHub"
            >
              <RefreshCw size={11} className={loadingList ? 'animate-spin' : ''} />
            </button>
          </div>

          {remoteModels.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {remoteModels.map((item) => {
                const mode = cardModes[item.id] || '2d';
                const isCardSel = selectedCard?.id === item.id;
                const isCached = cachedIdSet.has(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedCard(item)}
                    className={
                      'rounded-lg border overflow-hidden cursor-pointer transition flex flex-col ' +
                      (isCardSel
                        ? 'border-cyan-400 bg-cyan-950/60 ring-1 ring-cyan-400/50'
                        : 'border-slate-800 bg-slate-900/90 hover:border-slate-600')
                    }
                  >
                    <div className="relative h-16 border-b border-slate-800">
                      <CardBlueprintPreview category={category} mode={mode} />
                      <div className="absolute top-1 right-1 flex rounded overflow-hidden border border-slate-600 bg-slate-950/90">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCardModes((prev) => ({ ...prev, [item.id]: '2d' }));
                          }}
                          className={'px-1 py-0.5 text-[8.5px] font-bold ' + (mode === '2d' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300')}
                        >
                          2D
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCardModes((prev) => ({ ...prev, [item.id]: '3d' }));
                          }}
                          className={'px-1 py-0.5 text-[8.5px] font-bold ' + (mode === '3d' ? 'bg-amber-400 text-slate-950' : 'text-slate-300')}
                        >
                          3D
                        </button>
                      </div>
                      {isCached && (
                        <span className="absolute bottom-1 left-1 px-1 py-0.2 rounded bg-emerald-950/90 border border-emerald-500/50 text-[8px] font-bold text-emerald-300">
                          OFFLINE
                        </span>
                      )}
                    </div>
                    <div className="p-1.5">
                      <div className="text-[10px] font-bold text-white truncate">{item.name}</div>
                      <div className="text-[8.5px] font-mono text-slate-400">{formatBytes(item.sizeBytes)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {selectedCard && (
            <div className="p-2 rounded-lg bg-slate-900 border border-cyan-500/50 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-white truncate">{selectedCard.name}</span>
                <span className="font-mono text-amber-300">{formatBytes(selectedCard.sizeBytes)}</span>
              </div>
              {downloading && (
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-cyan-400 transition-all" style={{ width: downloadPct + '%' }} />
                </div>
              )}
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadAndApply}
                className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[10.5px] flex items-center justify-center gap-1.5"
              >
                <Download size={12} />
                <span>
                  {downloading
                    ? 'Mengunduh ' + downloadPct + '%...'
                    : cachedIdSet.has(selectedCard.id)
                    ? t('applyCached')
                    : t('continueDownload')}
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowRepoCfg(true)}
          className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-dashed border-cyan-500/50 text-[10.5px] text-cyan-200 font-semibold flex items-center justify-center gap-1.5"
        >
          <Cloud size={12} /> Hubungkan Repo GitHub (/models/{category})
        </button>
      )}

      <label className="w-full py-1.5 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10.5px] flex items-center justify-center gap-1.5 cursor-pointer transition">
        <Upload size={12} />
        <span>Unggah .GLB Lokal (Sculta / Blender)</span>
        <input type="file" accept=".glb,.gltf" onChange={handleUploadLocal} className="hidden" disabled={downloading} />
      </label>

      {notice && (
        <div className="p-1.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-cyan-200">
          {notice}
        </div>
      )}

      {cachedAssets.length > 0 && (
        <div className="space-y-1 pt-1 border-t border-slate-800">
          <div className="flex items-center justify-between text-[9.5px] text-slate-400">
            <span className="flex items-center gap-1">
              <HardDrive size={10} className="text-emerald-400" /> Cache ({cacheStats.count} file • {formatBytes(cacheStats.totalBytes)})
            </span>
            <button type="button" onClick={handleClearCache} className="text-rose-300 hover:text-rose-200 font-bold">
              {t('clearGlbCache')}
            </button>
          </div>
          <div className="max-h-24 overflow-y-auto space-y-1">
            {cachedAssets.map((a) => {
              const active = selected.customGlbId === a.id;
              return (
                <div
                  key={a.id}
                  className={
                    'flex items-center justify-between gap-1 px-2 py-1 rounded border text-[10px] ' +
                    (active ? 'bg-cyan-950/70 border-cyan-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-300')
                  }
                >
                  <button
                    type="button"
                    onClick={() => applyModelToElement(a)}
                    className="flex items-center gap-1 min-w-0 flex-1 text-left truncate font-semibold"
                  >
                    {active && <CheckCircle2 size={10} className="text-emerald-400 shrink-0" />}
                    <span className="truncate">{a.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteGlbAsset(a.id);
                      if (selected.customGlbId === a.id) handleResetStandard();
                      await refreshLocalCache();
                    }}
                    className="p-0.5 rounded hover:bg-rose-900 text-rose-300"
                    title="Hapus aset ini"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isUsingGlb && (
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
            <RotateCw size={11} /> Kalibrasi Model .GLB
          </div>
          <div className="grid grid-cols-4 gap-1 text-[10px]">
            {[0, 90, 180, 270].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => updateElement(selected.id, { glbRotYDeg: deg })}
                className={
                  'py-1 rounded font-mono font-bold border ' +
                  ((selected.glbRotYDeg ?? 0) === deg
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-300')
                }
              >
                {deg}°
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div>
              <span className="text-slate-400 block">Tebal Z ({Number(selected.glbScaleZ ?? 1).toFixed(2)}×)</span>
              <input
                type="range"
                min="0.3"
                max="2.2"
                step="0.05"
                value={selected.glbScaleZ ?? 1}
                onChange={(e) => updateElement(selected.id, { glbScaleZ: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <span className="text-slate-400 block">Geser Z ({Number(selected.glbOffsetZ ?? 0).toFixed(2)}m)</span>
              <input
                type="range"
                min="-0.2"
                max="0.2"
                step="0.01"
                value={selected.glbOffsetZ ?? 0}
                onChange={(e) => updateElement(selected.id, { glbOffsetZ: parseFloat(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleApplyToAllSameType}
              className="py-1.5 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center gap-1"
            >
              <Sparkles size={11} /> {t('applyToAllCategory')}
            </button>
            <button
              type="button"
              onClick={handleResetStandard}
              className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-rose-900/80 text-slate-200 font-bold text-[10px] border border-slate-700"
            >
              {t('resetStandard')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
