import React, { useState } from 'react';
import {
  X, DoorOpen, AppWindow, Box, Palette, Search, Upload,
  CheckCircle2, Sparkles, Globe, Plus, Loader2, ExternalLink
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  DOOR_3D_STYLES,
  WINDOW_3D_STYLES,
  SAMPLE_GLB_MODELS,
  SAMPLE_PBR_TEXTURES,
  searchPolyHavenOnline,
  resolvePolyHavenAssetUrl,
} from '../engine/sample3dCatalog';
import { PBR_3D_CATALOG, getPbrPreviewDataUrl } from '../engine/pbrTextureStudio';
import { getPropertyCardPreviewUrl } from '../engine/propertyPreviewRenderer';
import PropertyCatalog from './PropertyCatalog';
import { saveGlbAssetFile } from '../utils/glbAssetDb';

export default function SampleAssetsModal() {
  const show = useBimStore((s) => s.showSampleAssetsModal);
  const setShow = useBimStore((s) => s.setShowSampleAssetsModal);
  const elements = useBimStore((s) => s.elements);
  const selectedId = useBimStore((s) => s.selectedId);
  const materials = useBimStore((s) => s.materials);
  const activeDoorStyle = useBimStore((s) => s.activeDoorStyle);
  const activeWindowStyle = useBimStore((s) => s.activeWindowStyle);
  const setActiveDoorStyle = useBimStore((s) => s.setActiveDoorStyle);
  const setActiveWindowStyle = useBimStore((s) => s.setActiveWindowStyle);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const updateElement = useBimStore((s) => s.updateElement);
  const applyPbrTextureToMaterial = useBimStore((s) => s.applyPbrTextureToMaterial);
  const updateSelectedFinishBulk = useBimStore((s) => s.updateSelectedFinishBulk);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const placeGlbSampleIntoScene = useBimStore((s) => s.placeGlbSampleIntoScene);
  const customGlbAssets = useBimStore((s) => s.customGlbAssets);
  const registerCustomGlbAsset = useBimStore((s) => s.registerCustomGlbAsset);
  const families = useBimStore((s) => s.families);
  const setShowFamilyEditorModal = useBimStore((s) => s.setShowFamilyEditorModal);
  const setActiveFamilyId = useBimStore((s) => s.setActiveFamilyId);
  const placeCustomPropertyNow = useBimStore((s) => s.placeCustomPropertyNow);
  const setViewMode = useBimStore((s) => s.setViewMode);

  const [tab, setTab] = useState('property');
  const [familyPreviewModes, setFamilyPreviewModes] = useState({});
  const [doorPreviewModes, setDoorPreviewModes] = useState({});
  const [windowPreviewModes, setWindowPreviewModes] = useState({});
  const [customUrl, setCustomUrl] = useState('');
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState(3500000);
  const [targetMatKey, setTargetMatKey] = useState('brick');

  // Poly Haven Live Search state
  const [phQuery, setPhQuery] = useState('chair');
  const [phType, setPhType] = useState('models'); // models | textures
  const [phLoading, setPhLoading] = useState(false);
  const [phResults, setPhResults] = useState([]);
  const [phError, setPhError] = useState('');
  const [phResolvingId, setPhResolvingId] = useState(null);

  if (!show) return null;

  const selectedEl = elements.find((e) => e.id === selectedId);
  const allGlbModels = [...customGlbAssets, ...SAMPLE_GLB_MODELS];

  const handleSelectDoorStyle = (styleObj) => {
    setActiveDoorStyle(styleObj.id);
    if (selectedEl?.type === 'door') {
      updateElement(selectedEl.id, {
        doorStyle: styleObj.id,
        dimensions: [...styleObj.defaultDimensions],
        material: styleObj.defaultMaterial,
      });
    } else {
      setActiveTool('door');
    }
    setShow(false);
  };

  const handleSelectWindowStyle = (styleObj) => {
    setActiveWindowStyle(styleObj.id);
    if (selectedEl?.type === 'window') {
      updateElement(selectedEl.id, {
        windowStyle: styleObj.id,
        dimensions: [...styleObj.defaultDimensions],
        material: styleObj.defaultMaterial,
      });
    } else {
      setActiveTool('window');
    }
    setShow(false);
  };

  const handleUploadLocalGlb = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const extMatch = String(file.name || '').toLowerCase().match(/\.(glb|gltf|obj)$/);
    const modelFormat = extMatch ? extMatch[1] : 'glb';

    let savedId = '';
    try {
      const saved = await saveGlbAssetFile(file, 'furniture');
      savedId = saved?.id || '';
    } catch (err) {
      console.warn('Gagal menyimpan GLB lokal ke IndexedDB:', err);
    }

    const asset = {
      id: savedId || `glb-local-${Date.now().toString().slice(-4)}`,
      customGlbId: savedId,
      modelFormat,
      name: file.name.replace(/\.(glb|gltf|obj)$/i, ''),
      category: 'Upload Lokal',
      source: savedId ? 'File Lokal (Tersimpan Permanen)' : 'File Lokal (.glb/.gltf)',
      url: blobUrl,
      defaultDimensions: [1.5, 1.5, 1.5],
      pricePerUnit: Number(customPrice) || 3500000,
      previewColor: '#38bdf8',
      description: 'Model 3D GLB/glTF/OBJ yang disimpan permanen di browser Anda.',
    };
    registerCustomGlbAsset(asset);
    placeGlbSampleIntoScene(asset);
    setShow(false);
    e.target.value = '';
  };

  const handleAddUrlGlb = (e) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    const asset = {
      id: `glb-url-${Date.now().toString().slice(-4)}`,
      name: customName.trim() || 'Model 3D GLB Kustom',
      category: 'Custom URL',
      source: 'URL Eksternal GLB/glTF',
      url: customUrl.trim(),
      defaultDimensions: [1.6, 1.4, 1.2],
      pricePerUnit: Number(customPrice) || 3500000,
      previewColor: '#0ea5e9',
      description: 'Model 3D dimuat dari tautan eksternal.',
    };
    registerCustomGlbAsset(asset);
    placeGlbSampleIntoScene(asset);
    setCustomUrl('');
    setCustomName('');
    setShow(false);
  };

  const handleSearchPolyHaven = async (e) => {
    e?.preventDefault();
    setPhLoading(true);
    setPhError('');
    try {
      const results = await searchPolyHavenOnline(phType, phQuery);
      setPhResults(results);
      if (results.length === 0) setPhError('Tidak ada aset CC0 yang cocok dengan kata kunci tersebut.');
    } catch (err) {
      setPhError(`Gagal menghubungi Poly Haven API (${err.message}). Gunakan sample bawaan di atas atau upload .glb lokal.`);
    } finally {
      setPhLoading(false);
    }
  };

  const handleImportPolyHavenItem = async (item) => {
    setPhResolvingId(item.id);
    setPhError('');
    try {
      const resolved = await resolvePolyHavenAssetUrl(item.id, phType);
      if (phType === 'models') {
        const asset = {
          id: `ph-${item.id}`,
          name: item.name,
          category: item.categories[0] || 'Poly Haven 3D',
          source: 'Poly Haven CC0 (Live API)',
          url: resolved.url,
          defaultDimensions: [1.4, 1.4, 1.4],
          pricePerUnit: 4500000,
          previewColor: '#22c55e',
          description: `Aset 3D CC0 dari Poly Haven (${item.id}).`,
        };
        registerCustomGlbAsset(asset);
        placeGlbSampleIntoScene(asset);
        setShow(false);
      } else {
        applyPbrTextureToMaterial(targetMatKey, {
          customExternalTextureUrl: resolved.mapUrl,
          customExternalBumpUrl: resolved.bumpUrl,
          textureUrl: resolved.mapUrl,
          bumpUrl: resolved.bumpUrl,
          fallbackPattern: 'concrete',
          textureRepeat: [2, 2],
          textureName: `${item.name} (Poly Haven CC0)`,
        });
        setShow(false);
      }
    } catch (err) {
      setPhError(err.message);
    } finally {
      setPhResolvingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="text-cyan-400" size={20} />
            <div>
              <h2 className="text-sm font-bold text-white">
                Property Library — Interior, Exterior &amp; Family
              </h2>
              <p className="text-[11px] text-slate-400">
                Jelajahi aset berdasarkan jenis, pilih model pintu dan jendela, atau gunakan model GLB dan tekstur PBR.
              </p>
            </div>
          </div>
          <button onClick={() => setShow(false)} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300">
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center gap-2 flex-wrap">
          {[
            { id: 'property', label: 'Interior / Exterior', icon: Box },
            { id: 'doors', label: `Pintu (${DOOR_3D_STYLES.length})`, icon: DoorOpen },
            { id: 'windows', label: `Jendela (${WINDOW_3D_STYLES.length})`, icon: AppWindow },
            { id: 'family', label: `Family (${families.length})`, icon: Box },
            { id: 'glb', label: `Model GLB (${allGlbModels.length})`, icon: Box },
            { id: 'pbr', label: `Tekstur PBR 3D (${PBR_3D_CATALOG.length})`, icon: Palette },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-sky-600 text-white shadow'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'property' && <PropertyCatalog onClose={() => setShow(false)} />}

          {tab === 'family' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-700/60 bg-indigo-950/30 p-3">
                <p className="text-xs text-slate-300">Pilih family untuk dipasang atau buka editor parametrik. Gambar 2D/3D adalah ilustrasi pratinjau.</p>
                <button type="button" onClick={() => { setShow(false); setShowFamilyEditorModal(true); }} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500">Buka Family Editor</button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {families.map((family) => {
                  const mode = familyPreviewModes[family.id] || '2d';
                  const preview = getPropertyCardPreviewUrl('family', family, mode);
                  return (
                    <div key={family.id} className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950/75">
                      <div className="relative h-28 bg-slate-950">
                        {preview && <img src={preview} alt={`Pratinjau ${mode.toUpperCase()} ${family.name}`} className="h-full w-full object-contain" />}
                        <div className="absolute right-1 top-1 flex rounded border border-slate-600 bg-slate-950/90 p-0.5">
                          {['2d', '3d'].map((choice) => <button key={choice} type="button" aria-label={`Pratinjau ${choice.toUpperCase()} ${family.name}`} aria-pressed={mode === choice} onClick={() => setFamilyPreviewModes((prev) => ({ ...prev, [family.id]: choice }))} className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${mode === choice ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'}`}>{choice.toUpperCase()}</button>)}
                        </div>
                      </div>
                      <div className="space-y-2 p-2">
                        <div className="text-xs font-bold text-white">{family.name}</div>
                        <div className="text-[10px] text-slate-400">{family.category} · {(family.defaultDimensions || []).join(' × ')} m</div>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => { placeCustomPropertyNow(family.id); setViewMode('3d'); setShow(false); }} className="flex-1 rounded bg-emerald-700 px-2 py-1 text-[10px] font-bold text-white">+ 3D</button>
                          <button type="button" onClick={() => { setActiveFamilyId(family.id); setViewMode('2d'); setShow(false); }} className="flex-1 rounded bg-sky-700 px-2 py-1 text-[10px] font-bold text-white">Pilih & Pasang 2D</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1: DOORS 3D SAMPLES */}
          {tab === 'doors' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300 bg-sky-950/40 border border-sky-800/60 rounded-lg px-3 py-2">
                {selectedEl?.type === 'door'
                  ? `Elemen terpilih: "${selectedEl.name}". Klik salah satu varian di bawah untuk langsung mengganti bentuk 3D pintu tersebut.`
                  : 'Pilih varian model 3D pintu di bawah, lalu klik langsung pada Dinding di 3D/2D untuk memasang & melubangi dinding otomatis.'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {DOOR_3D_STYLES.map((st) => {
                  const isActive = activeDoorStyle === st.id;
                  const mode = doorPreviewModes[st.id] || '2d';
                  const preview = getPropertyCardPreviewUrl('door', st, mode);
                  return (
                    <div
                      key={st.id}
                      className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-3 ${
                        isActive
                          ? 'bg-sky-950/40 border-sky-500'
                          : 'bg-slate-800/60 border-slate-700 hover:border-sky-500/60'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="relative h-36 rounded-lg overflow-hidden border border-slate-700/80 bg-slate-950">
                          {preview && (
                            <img
                              src={preview}
                              alt={`Pratinjau ${mode.toUpperCase()} ${st.name}`}
                              className="h-full w-full object-contain"
                            />
                          )}
                          <div
                            className="absolute right-1.5 top-1.5 flex rounded-md border border-slate-600/90 bg-slate-950/90 p-0.5 shadow-lg backdrop-blur-sm"
                            data-no-translate="true"
                          >
                            {['2d', '3d'].map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                aria-label={`Tampilan ${choice.toUpperCase()} ${st.name}`}
                                aria-pressed={mode === choice}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDoorPreviewModes((prev) => ({ ...prev, [st.id]: choice }));
                                }}
                                className={`rounded px-1.5 py-0.5 text-[9.5px] font-black transition ${
                                  mode === choice
                                    ? 'bg-sky-600 text-white shadow'
                                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                }`}
                              >
                                {choice.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{st.name}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-semibold text-amber-300 shrink-0">
                              {st.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{st.description}</p>
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1">
                            <span>Dimensi: {st.defaultDimensions[0]}m × {st.defaultDimensions[1]}m</span>
                            <span className="text-emerald-300 font-bold">
                              Est. Rp {st.priceEstimate.toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleSelectDoorStyle(st)}
                        className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 size={14} />
                        {selectedEl?.type === 'door' ? 'Terapkan ke Pintu Terpilih' : 'Pilih & Pasang ke Dinding'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: WINDOWS 3D SAMPLES */}
          {tab === 'windows' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300 bg-sky-950/40 border border-sky-800/60 rounded-lg px-3 py-2">
                {selectedEl?.type === 'window'
                  ? `Elemen terpilih: "${selectedEl.name}". Klik salah satu varian di bawah untuk langsung mengganti bentuk 3D jendela tersebut.`
                  : 'Pilih varian model 3D jendela di bawah, lalu klik langsung pada Dinding di 3D/2D untuk memasang & memotong dinding otomatis.'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {WINDOW_3D_STYLES.map((st) => {
                  const isActive = activeWindowStyle === st.id;
                  const mode = windowPreviewModes[st.id] || '2d';
                  const preview = getPropertyCardPreviewUrl('window', st, mode);
                  return (
                    <div
                      key={st.id}
                      className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-3 ${
                        isActive
                          ? 'bg-sky-950/40 border-sky-500'
                          : 'bg-slate-800/60 border-slate-700 hover:border-sky-500/60'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="relative h-36 rounded-lg overflow-hidden border border-slate-700/80 bg-slate-950">
                          {preview && (
                            <img
                              src={preview}
                              alt={`Pratinjau ${mode.toUpperCase()} ${st.name}`}
                              className="h-full w-full object-contain"
                            />
                          )}
                          <div
                            className="absolute right-1.5 top-1.5 flex rounded-md border border-slate-600/90 bg-slate-950/90 p-0.5 shadow-lg backdrop-blur-sm"
                            data-no-translate="true"
                          >
                            {['2d', '3d'].map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                aria-label={`Tampilan ${choice.toUpperCase()} ${st.name}`}
                                aria-pressed={mode === choice}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWindowPreviewModes((prev) => ({ ...prev, [st.id]: choice }));
                                }}
                                className={`rounded px-1.5 py-0.5 text-[9.5px] font-black transition ${
                                  mode === choice
                                    ? 'bg-cyan-600 text-white shadow'
                                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                }`}
                              >
                                {choice.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{st.name}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-semibold text-cyan-300 shrink-0">
                              {st.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{st.description}</p>
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1">
                            <span>Dimensi: {st.defaultDimensions[0]}m × {st.defaultDimensions[1]}m</span>
                            <span className="text-emerald-300 font-bold">
                              Est. Rp {st.priceEstimate.toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => handleSelectWindowStyle(st)}
                        className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 size={14} />
                        {selectedEl?.type === 'window' ? 'Terapkan ke Jendela Terpilih' : 'Pilih & Pasang ke Dinding'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SAMPLE 3D GLB ONLINE + POLY HAVEN LIVE SEARCH + UPLOAD LOCAL */}
          {tab === 'glb' && (
            <div className="space-y-5">
              {/* Curated Verified GLB Models */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 mb-2.5">
                  Sample 3D GLB/glTF Siap Pakai (Khronos Group & Poly Haven CC0)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {allGlbModels.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700 hover:border-sky-500/70 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{item.name}</span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: item.previewColor || '#38bdf8' }}
                          />
                        </div>
                        <div className="text-[10px] text-sky-300 font-medium">{item.source}</div>
                        <p className="text-[11px] text-slate-400 leading-snug">{item.description}</p>
                        <div className="text-[10px] font-mono text-emerald-300 pt-1">
                          RAB: Rp {(item.pricePerUnit || 3500000).toLocaleString('id-ID')} / Unit
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          placeGlbSampleIntoScene(item);
                          setShow(false);
                        }}
                        className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1"
                      >
                        <Plus size={13} /> Masukkan ke Kanvas 3D
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upload Local GLB or Paste URL */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-xs font-bold uppercase text-amber-300">
                    Upload File .GLB / .GLTF Lokal atau Tempel URL 3D Eksternal
                  </h3>
                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer">
                    <Upload size={13} /> Upload File .GLB/.GLTF
                    <input type="file" accept=".glb,.gltf" onChange={handleUploadLocalGlb} className="hidden" />
                  </label>
                </div>

                <form onSubmit={handleAddUrlGlb} className="grid grid-cols-1 md:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Nama Model (misal: Pintu Minimalis GLB)"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="md:col-span-3 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="url"
                    required
                    placeholder="https://.../model.glb"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    className="md:col-span-5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-sky-300"
                  />
                  <input
                    type="number"
                    step="100000"
                    placeholder="Harga RAB (Rp)"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    className="md:col-span-2 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                  />
                  <button
                    type="submit"
                    className="md:col-span-2 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
                  >
                    Muat URL
                  </button>
                </form>
              </div>

              {/* Poly Haven Live CC0 Online Search */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                    <Globe size={14} /> Cari Ribuan Model 3D CC0 Langsung di Poly Haven API
                  </h3>
                  <a
                    href="https://polyhaven.com/models"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
                  >
                    polyhaven.com <ExternalLink size={11} />
                  </a>
                </div>
                <form onSubmit={handleSearchPolyHaven} className="flex gap-2">
                  <input
                    type="text"
                    value={phQuery}
                    onChange={(e) => {
                      setPhType('models');
                      setPhQuery(e.target.value);
                    }}
                    placeholder="Cari model CC0 (contoh: chair, table, lamp, cabinet, plant, sofa)..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={phLoading}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                  >
                    {phLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                    Cari CC0
                  </button>
                </form>

                {phError && <p className="text-xs text-rose-400">{phError}</p>}

                {phType === 'models' && phResults.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pt-1">
                    {phResults.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex flex-col justify-between gap-2"
                      >
                        <img
                          src={item.thumbnail}
                          alt={item.name}
                          className="w-full h-24 object-cover rounded bg-slate-950"
                          loading="lazy"
                        />
                        <div className="text-[11px] font-semibold text-white truncate">{item.name}</div>
                        <button
                          onClick={() => handleImportPolyHavenItem(item)}
                          disabled={phResolvingId === item.id}
                          className="w-full py-1 rounded bg-sky-600 hover:bg-sky-500 text-[11px] font-bold text-white"
                        >
                          {phResolvingId === item.id ? 'Memuat...' : '+ Pasang 3D'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: 14 TEKSTUR PBR 3D AKTIF (PREVIEW 100% IDENTIK DENGAN HASIL 3D!) */}
          {tab === 'pbr' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-300 space-y-0.5">
                  <div className="font-bold text-cyan-300">
                    Tekstur PBR 3D Resolusi Tinggi (Diffuse + Bump 3D + Roughness — 100% Aktif Instan)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {selectedEl
                      ? `Elemen terpilih: "${selectedEl.name}" — klik "Ke Objek" untuk langsung menerapkannya, atau "Ke Material" untuk seluruh material.`
                      : 'Pilih material target di kanan atau klik elemen di kanvas terlebih dahulu untuk menerapkan tekstur langsung.'}
                  </div>
                </div>
                <select
                  value={targetMatKey}
                  onChange={(e) => setTargetMatKey(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {Object.entries(materials).map(([key, m]) => (
                    <option key={key} value={key}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {PBR_3D_CATALOG.map((tex) => {
                  const thumbUrl = getPbrPreviewDataUrl(tex.id);
                  return (
                    <div
                      key={tex.id}
                      className="rounded-xl bg-slate-800/75 border border-slate-700 hover:border-cyan-500/70 overflow-hidden flex flex-col justify-between transition"
                    >
                      <div className="relative h-28 bg-slate-950 overflow-hidden">
                        {thumbUrl && (
                          <img
                            src={thumbUrl}
                            alt={tex.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-cyan-600/90 text-[9px] text-white font-bold uppercase">
                          PBR 3D
                        </span>
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] text-slate-200 font-semibold">
                          Bump + Roughness
                        </span>
                      </div>
                      <div className="p-3 space-y-2">
                        <div>
                          <div className="text-xs font-bold text-white leading-snug">{tex.name}</div>
                          <p className="text-[10px] text-slate-400 leading-snug mt-0.5 line-clamp-2">{tex.description}</p>
                        </div>
                        <div className="flex gap-1.5">
                          {(selectedEl || selectedIds.length > 0) && (
                            <button
                              onClick={() => {
                                updateSelectedFinishBulk(
                                  {
                                    finishMode: tex.id === 'aci_semen' ? 'aci' : 'pbr',
                                    pbrTextureId: tex.id,
                                    customColor: null,
                                  },
                                  `Tekstur PBR: ${tex.name}`
                                );
                                setShow(false);
                              }}
                              className="flex-1 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-[10px] font-bold text-white shadow"
                              title="Terapkan tekstur PBR 3D ini langsung ke elemen yang sedang dipilih"
                            >
                              Ke Objek
                            </button>
                          )}
                          <button
                            onClick={() => {
                              applyPbrTextureToMaterial(targetMatKey, {
                                pbrTextureId: tex.id,
                                swatchColor: tex.defaultColor,
                                textureRepeat: tex.defaultRepeat,
                                textureName: tex.name,
                                customExternalTextureUrl: null,
                                customExternalBumpUrl: null,
                              });
                              setShow(false);
                            }}
                            className="flex-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white"
                            title={`Terapkan ke material target (${materials[targetMatKey]?.name || targetMatKey})`}
                          >
                            Ke Material
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
