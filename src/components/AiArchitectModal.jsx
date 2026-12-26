import React, { useEffect, useRef, useState } from 'react';
import {
  X, Sparkles, Upload, Trash2, CheckCircle2, AlertTriangle, Settings, Play, Cpu,
  Send, RotateCcw, MessageSquare, User, Bot, Ruler, Home, Layers
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { useT } from '../utils/i18n';
import { buildFullProjectPayload } from '../utils/projectPersistence';
import { getOfflineAiEntitlement } from '../enterprise/licenseVerifier';
import {
  AI_PROVIDERS,
  loadAiConfig,
  saveAiConfig,
  generateProjectViaAi,
  buildOfflineAiSampleProject,
  applyOfflineRevisionPrompt,
} from '../utils/aiArchitectRouter';

const IMAGE_TAGS = ['Denah L1', 'Denah L2', 'Tampak / Atap', 'Catatan Bahan'];
const MAX_IMAGES = 6;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;

const BUILDING_SHAPES = [
  { id: 'minimalis', label: 'Persegi / Minimalis' },
  { id: 'l_shape', label: 'Letter L (L-Shape)' },
  { id: 'u_shape', label: 'Letter U (Courtyard)' },
  { id: 'tropis', label: 'Tropis Modern' },
  { id: 'industrial', label: 'Industrial / Loft' },
  { id: 'ruko', label: 'Ruko / Komersial' },
  { id: 'villa', label: 'Villa + Kolam Renang' },
  { id: 'klasik', label: 'Klasik / Mediterania' },
];

const ROOF_OPTIONS = [
  { id: 'auto', label: 'Otomatis (Sesuai Prompt)' },
  { id: 'hip', label: 'Limas (Hip)' },
  { id: 'gable', label: 'Pelana (Gable)' },
  { id: 'l_hip', label: 'Perisai L (L-Hip)' },
  { id: 'l_gable', label: 'Pelana L (L-Gable)' },
  { id: 'u_hip', label: 'Perisai U (U-Hip)' },
  { id: 't_hip', label: 'Perisai T (T-Hip)' },
  { id: 'shed', label: 'Miring (Shed)' },
  { id: 'flat', label: 'Datar / Dak Beton' },
];

const QUICK_PROMPTS = [
  'Rumah minimalis 2 kamar tidur, ruang tamu, dapur, kamar mandi, carport & taman belakang',
  'Villa modern letter L dengan kolam renang di halaman belakang dan bukaan kaca lebar',
  'Rumah 2 lantai 3 kamar tidur, balkon depan, ruang keluarga luas & tangga di sisi kanan',
  'Ruko komersial 2 lantai, area toko terbuka di lantai 1 dan hunian di lantai 2',
];

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar: ' + file.name));
    reader.onabort = () => reject(new Error('Pembacaan gambar dibatalkan: ' + file.name));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!/^data:image\/[\w.+-]+;base64,.+/i.test(dataUrl)) reject(new Error('Data gambar tidak valid: ' + file.name));
      else resolve(dataUrl);
    };
    try { reader.readAsDataURL(file); } catch { reject(new Error('Gagal membaca gambar: ' + file.name)); }
  });
}

function makeWelcomeMessage() {
  return {
    id: 'msg-welcome',
    role: 'assistant',
    text: 'Halo! Isi ukuran Lebar × Panjang tanah, pilih bentuk bangunan & jumlah lantai di atas, lalu ketik keinginan Anda di kolom chat. Anda juga bisa melampirkan gambar denah/tampak atau mengirim chat lanjutan untuk revisi.',
    ts: '',
  };
}

export default function AiArchitectModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.aiArchitect));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const isProMode = Boolean(licenseInfo?.signature && licenseInfo?.enterpriseAccess !== false);
  const { t } = useT();

  const [config, setConfig] = useState(() => {
    const loaded = loadAiConfig();
    if (licenseInfo?.signature && licenseInfo?.enterpriseAccess !== false && loaded.provider !== 'nvidia_nim') {
      const nim = AI_PROVIDERS.find((p) => p.id === 'nvidia_nim');
      return { ...loaded, provider: 'nvidia_nim', model: nim?.defaultModel || 'meta/llama-3.2-11b-vision-instruct' };
    }
    return loaded;
  });
  const [showSettings, setShowSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [prompt, setPrompt] = useState('');
  const [scaleWidthM, setScaleWidthM] = useState(8);
  const [landLengthM, setLandLengthM] = useState(12);
  const [floorCount, setFloorCount] = useState(1);
  const [buildingShape, setBuildingShape] = useState('minimalis');
  const [roofStyle, setRoofStyle] = useState('auto');
  const [images, setImages] = useState([]);
  const [chatMessages, setChatMessages] = useState(() => [makeWelcomeMessage()]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewResult, setPreviewResult] = useState(null);
  const [animateLiveBuild, setAnimateLiveBuild] = useState(true);
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [reading, setReading] = useState(false);
  const revision = useRef(0);
  const readingRef = useRef(false);
  const previewProjectRef = useRef(null);
  const chatEndRef = useRef(null);
  const invalidate = () => { revision.current += 1; previewProjectRef.current = null; setPreviewResult(null); };

  useEffect(() => {
    if (!isOpen) { revision.current += 1; setPreviewResult(null); }
  }, [isOpen]);

  // Mode Pro (Enterprise) strictly uses NVIDIA NIM only
  useEffect(() => {
    if (isProMode && config.provider !== 'nvidia_nim') {
      const nim = AI_PROVIDERS.find((p) => p.id === 'nvidia_nim');
      setConfig((prev) => ({
        ...prev,
        provider: 'nvidia_nim',
        model: nim?.defaultModel || 'meta/llama-3.2-11b-vision-instruct',
      }));
    }
  }, [isProMode, config.provider]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, busy]);

  if (!isOpen) return null;

  const isAiConfigured =
    config.provider === 'proxy'
      ? Boolean(String(config.proxyUrl || '').trim() && String(config.apiKey || '').trim())
      : Boolean(String(config.apiKey || '').trim());

  const currentShapeLabel = BUILDING_SHAPES.find((s) => s.id === buildingShape)?.label || buildingShape;

  const validateSpecs = () => {
    if (!Number.isFinite(scaleWidthM) || scaleWidthM < 3 || scaleWidthM > 100) {
      throw new Error('Lebar tanah harus antara 3 dan 100 meter.');
    }
    if (!Number.isFinite(landLengthM) || landLengthM < 3 || landLengthM > 100) {
      throw new Error('Panjang tanah harus antara 3 dan 100 meter.');
    }
  };

  const handleSaveSettings = () => {
    setErrorMsg('');
    setSettingsSavedMsg('');
    if (config.provider === 'proxy') {
      if (!String(config.proxyUrl || '').trim()) {
        setErrorMsg('URL Custom Proxy Server wajib diisi.');
        return;
      }
      if (!/^https?:\/\/.+/i.test(String(config.proxyUrl).trim())) {
        setErrorMsg('URL Proxy Server harus diawali http:// atau https://.');
        return;
      }
      if (!String(config.apiKey || '').trim()) {
        setErrorMsg('API Key Custom Proxy Server wajib diisi.');
        return;
      }
    } else if (!String(config.apiKey || '').trim()) {
      setErrorMsg('API Key provider wajib diisi.');
      return;
    }
    saveAiConfig(config);
    setSettingsSavedMsg('Pengaturan AI tersimpan.');
    setShowSettings(false);
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    if (readingRef.current) return;
    invalidate();
    setErrorMsg('');
    if (images.length + files.length > MAX_IMAGES || files.some((f) => !f.type.startsWith('image/') || f.size <= 0 || f.size > MAX_FILE_BYTES) || images.reduce((sum, im) => sum + im.size, 0) + files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL_BYTES) {
      setErrorMsg('Maksimal 6 gambar, masing-masing 5 MB dan total 15 MB; hanya file gambar yang tidak kosong.');
      return;
    }
    readingRef.current = true;
    setReading(true);
    const currentRevision = revision.current;
    try {
      const loaded = await Promise.all(files.map(async (f, index) => {
        const dataUrl = await readImage(f);
        return {
          id: 'img-' + Date.now() + '-' + index + '-' + Math.random().toString(36).slice(2, 8),
          name: f.name, mimeType: f.type, size: f.size, dataUrl,
          base64: dataUrl.slice(dataUrl.indexOf(',') + 1),
          tag: IMAGE_TAGS[Math.min(images.length + index, IMAGE_TAGS.length - 1)],
        };
      }));
      if (revision.current === currentRevision) setImages((prev) => [...prev, ...loaded]);
    } catch (err) {
      if (revision.current === currentRevision) setErrorMsg(err?.message || 'Gagal membaca gambar.');
    } finally {
      readingRef.current = false;
      setReading(false);
    }
  };

  const handleRunAi = async (customPromptText = null) => {
    const promptToSend = String(customPromptText ?? prompt).trim();
    if (!promptToSend && images.length === 0) {
      setErrorMsg('Ketik deskripsi bangunan di kolom chat atau unggah gambar denah terlebih dahulu.');
      return;
    }
    const prevResult = previewResult;
    const prevHistory = chatMessages.filter((m) => m.id !== 'msg-welcome');
    invalidate();
    const currentRevision = revision.current;
    setErrorMsg('');
    setBusy(true);

    const specBadge = `${scaleWidthM}×${landLengthM}m • ${floorCount} Lt • ${currentShapeLabel}`;
    const userMsg = {
      id: 'u-' + Date.now(),
      role: 'user',
      text: promptToSend || 'Analisis gambar denah terlampir dan bangun model BIM 3D-PR4Y.',
      specBadge,
      imageCount: images.length,
    };
    setChatMessages((prev) => [...prev, userMsg]);
    if (customPromptText === null) setPrompt('');

    try {
      validateSpecs();
      saveAiConfig(config);
      const projectBefore = JSON.stringify(buildFullProjectPayload(useBimStore.getState()).data);
      const res = await generateProjectViaAi({
        config,
        prompt: promptToSend,
        images,
        scaleWidthM,
        landLengthM,
        floorCount,
        buildingShape: currentShapeLabel,
        roofStyle,
        chatHistory: prevHistory,
        previousProject: prevResult,
        isProMode,
      });
      if (revision.current === currentRevision) {
        previewProjectRef.current = projectBefore;
        setPreviewResult(res);
        setChatMessages((prev) => [
          ...prev,
          {
            id: 'a-' + Date.now(),
            role: 'assistant',
            text: `Rancangan "${res.projectName}" siap (${res.levels.length} level, ${res.elements.length} elemen BIM). Silakan tinjau catatan di bawah lalu klik "Bangun ke 3D-PR4Y", atau ketik revisi jika ada perubahan.`,
            notes: res.civilNotes || [],
            resultSummary: { projectName: res.projectName, levels: res.levels.length, elements: res.elements.length },
          },
        ]);
      }
    } catch (err) {
      if (revision.current === currentRevision) {
        const msg = err?.message || 'Gagal memproses permintaan AI.';
        setErrorMsg(msg);
        setChatMessages((prev) => [
          ...prev,
          { id: 'e-' + Date.now(), role: 'assistant', isError: true, text: msg },
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOfflineDemo = () => {
    const lic = useBimStore.getState().licenseInfo;
    const entStatus = getOfflineAiEntitlement(lic);
    if (!entStatus.allowed) {
      setErrorMsg(entStatus.message);
      setChatMessages((prev) => [
        ...prev,
        { id: 'lic-' + Date.now(), role: 'assistant', isError: true, text: entStatus.message },
      ]);
      return;
    }
    const promptToUse = prompt.trim() || `Bangunan ${currentShapeLabel} ${floorCount} lantai di tanah ${scaleWidthM}×${landLengthM}m`;
    invalidate();
    setErrorMsg('');
    try {
      validateSpecs();
      const activeSnapshot = buildFullProjectPayload(useBimStore.getState()).data;
      previewProjectRef.current = JSON.stringify(activeSnapshot);
      const isRevisionPrompt = /(ubah|ganti|geser|hapus|hilangkan|cat|acian|bata ekspos|tinggi)/i.test(promptToUse) && activeSnapshot?.elements?.length > 2;
      const revised = isRevisionPrompt ? applyOfflineRevisionPrompt(activeSnapshot, promptToUse) : null;
      const res = revised || buildOfflineAiSampleProject(promptToUse, scaleWidthM, {
        landWidthM: scaleWidthM,
        landLengthM,
        floorCount,
        buildingShape,
        roofStyle,
      });
      setPreviewResult(res);
      setChatMessages((prev) => [
        ...prev,
        {
          id: 'u-' + Date.now(),
          role: 'user',
          text: promptToUse,
          specBadge: `${scaleWidthM}×${landLengthM}m • ${floorCount} Lt • ${currentShapeLabel} (Demo Offline)`,
        },
        {
          id: 'a-' + (Date.now() + 1),
          role: 'assistant',
          text: `Demo offline "${res.projectName}" dibuat (${res.levels.length} level, ${res.elements.length} elemen dasar).`,
          notes: res.civilNotes || [],
          resultSummary: { projectName: res.projectName, levels: res.levels.length, elements: res.elements.length },
        },
      ]);
    } catch (err) { setErrorMsg(err?.message || 'Gagal membuat demo.'); }
  };

  const handleResetChat = () => {
    invalidate();
    setErrorMsg('');
    setPrompt('');
    setChatMessages([makeWelcomeMessage()]);
  };

  const executeApplyToWorkspace = () => {
    setShowApplyConfirm(false);
    if (!previewResult || busy || reading) return;
    if (JSON.stringify(buildFullProjectPayload(useBimStore.getState()).data) !== previewProjectRef.current) {
      invalidate();
      setErrorMsg('Proyek berubah sejak analisis dimulai. Jalankan analisis ulang sebelum menerapkan.');
      return;
    }
    try {
      const payload = buildFullProjectPayload(useBimStore.getState());
      payload.data.levels = previewResult.levels;
      payload.data.activeLevel = previewResult.levels[0].id;
      payload.data.elements = previewResult.elements;
      payload.data.budgetConfig.projectName = previewResult.projectName;
      if (animateLiveBuild) {
        // Otomatis switch ke Split 2D + 3D agar proses pembangunan tampil di kedua view sekaligus!
        payload.data.viewMode = 'split';
      }
      const result = loadFullProjectState(payload, 'AI Architect');
      if (!result?.ok) throw new Error(result?.error || 'Gagal menerapkan hasil AI.');
      if (result.warning) {
        useBimStore.getState().setStatusMessage(result.warning);
      }
      setCommercialModal('aiArchitect', false);
      if (animateLiveBuild) {
        const appliedState = useBimStore.getState();
        useAiBuildStore.getState().startBuild({
          projectName: previewResult.projectName,
          levels: appliedState.levels,
          elements: appliedState.elements,
          speedMultiplier: 1,
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menerapkan hasil AI.');
    }
  };

  const handleBuildToWorkspace = () => {
    if (!previewResult || busy || reading) return;
    setShowApplyConfirm(true);
  };

  const handlePromptKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!busy && !reading) handleRunAi();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-cyan-500/50 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Cpu size={16} className="text-cyan-400" /> {t('aiArchitectTitle')}
            </h2>
            <p className="text-[11px] text-slate-400">
              Setup AI → atur tanah, lantai &amp; bentuk → chat prompt untuk langsung generate atau revisi model 3D. Hasil AI adalah perkiraan; verifikasi dengan profesional.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={
                'hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border ' +
                (isAiConfigured
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/50 text-amber-300')
              }
            >
              {isAiConfigured ? config.provider.toUpperCase() + ' siap' : 'Setup AI dulu'}
            </span>
            <button
              type="button"
              onClick={() => { setShowSettings((v) => !v); setSettingsSavedMsg(''); }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-xs font-bold flex items-center gap-1"
            >
              <Settings size={13} /> Provider AI
            </button>
            <button
              type="button"
              onClick={() => setCommercialModal('aiArchitect', false)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3 text-xs min-h-0">
          {/* Provider Settings Panel */}
          {showSettings && (
            <div className="p-3 rounded-xl bg-slate-950 border border-cyan-700/50 space-y-2.5 shrink-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    Provider Model AI{' '}
                    {isProMode ? (
                      <span className="text-emerald-300 font-bold">(Mode Pro: khusus NVIDIA NIM)</span>
                    ) : (
                      <span className="text-amber-300 font-semibold">(API selain Pro: 1 render video/hari)</span>
                    )}
                  </label>
                  <select
                    value={isProMode ? 'nvidia_nim' : config.provider}
                    onChange={(e) => {
                      if (isProMode && e.target.value !== 'nvidia_nim') return;
                      const found = AI_PROVIDERS.find((p) => p.id === e.target.value);
                      invalidate();
                      setConfig({ ...config, provider: e.target.value, model: found?.defaultModel || config.model });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                  >
                    {AI_PROVIDERS.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={isProMode && p.id !== 'nvidia_nim'}
                      >
                        {p.name}
                        {isProMode && p.id !== 'nvidia_nim' ? ' (Nonaktif di Mode Pro)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Nama Model</label>
                  <input
                    type="text"
                    value={config.model}
                    onChange={(e) => { invalidate(); setConfig({ ...config, model: e.target.value }); }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                  />
                </div>
              </div>

              {config.provider === 'proxy' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div className="md:col-span-2">
                      <label className="text-[10px] text-slate-300 block mb-1">
                        URL Custom Proxy Server <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={config.proxyUrl}
                        onChange={(e) => { invalidate(); setConfig({ ...config, proxyUrl: e.target.value }); }}
                        placeholder="https://your-proxy-endpoint.example/v1"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 block mb-1">Header Auth Proxy</label>
                      <select
                        value={config.proxyAuthHeader || 'bearer'}
                        onChange={(e) => { invalidate(); setConfig({ ...config, proxyAuthHeader: e.target.value }); }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                      >
                        <option value="bearer">Authorization: Bearer</option>
                        <option value="x-api-key">x-api-key</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Format Payload:</span>
                      <select
                        value={config.proxyFormat || 'auto'}
                        onChange={(e) => { invalidate(); setConfig({ ...config, proxyFormat: e.target.value }); }}
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-cyan-200 font-mono"
                      >
                        <option value="auto">Otomatis (/v1 → OpenAI)</option>
                        <option value="openai">OpenAI-Compatible (/chat/completions)</option>
                        <option value="custom">Custom JSON</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-1.5 text-emerald-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={config.useDevProxy !== false}
                        onChange={(e) => { invalidate(); setConfig({ ...config, useDevProxy: e.target.checked }); }}
                        className="accent-emerald-400"
                      />
                      <span>Gunakan Proxy Dev Lokal (anti-CORS saat npm run dev)</span>
                    </label>
                  </div>
                </div>
              )}

              {config.provider === 'nvidia_nim' && (
                <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/45 space-y-2 text-[10.5px]">
                  <div className="font-bold text-emerald-300 flex items-center justify-between gap-2 flex-wrap">
                    <span>Panduan API Key NVIDIA NIM (Gratis untuk Developer)</span>
                    <a
                      href="https://build.nvidia.com"
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-300 underline hover:text-cyan-200 font-mono"
                    >
                      build.nvidia.com ↗
                    </a>
                  </div>
                  <ol className="list-decimal list-inside space-y-0.5 text-slate-200 leading-snug">
                    <li>Buka <strong>build.nvidia.com</strong> dan login / daftar akun gratis <strong>NVIDIA Developer</strong>.</li>
                    <li>Pilih model (contoh Vision untuk baca denah: <code className="text-emerald-200">meta/llama-3.2-11b-vision-instruct</code>, atau teks cepat: <code className="text-emerald-200">meta/llama-3.3-70b-instruct</code>).</li>
                    <li>Klik tombol <strong>Get API Key</strong> → <strong>Generate Key</strong> di halaman model atau menu profil kanan atas.</li>
                    <li>Salin API key berawalan <code className="text-amber-300">nvapi-...</code> lalu tempel ke kolom API Key di bawah (disimpan lokal di browser Anda, tidak diunggah ke repo).</li>
                  </ol>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Llama 3.2 Vision', model: 'meta/llama-3.2-11b-vision-instruct' },
                        { label: 'Llama 3.3 70B', model: 'meta/llama-3.3-70b-instruct' },
                        { label: 'DeepSeek V3', model: 'deepseek-ai/deepseek-v3.1' },
                      ].map((preset) => (
                        <button
                          key={preset.model}
                          type="button"
                          onClick={() => { invalidate(); setConfig({ ...config, model: preset.model }); }}
                          className={`px-2 py-0.5 rounded border text-[9.5px] font-mono ${
                            config.model === preset.model
                              ? 'bg-emerald-600/40 border-emerald-400 text-emerald-100'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500/60'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-1.5 text-emerald-300 cursor-pointer select-none text-[10px]">
                      <input
                        type="checkbox"
                        checked={config.useDevProxy !== false}
                        onChange={(e) => { invalidate(); setConfig({ ...config, useDevProxy: e.target.checked }); }}
                        className="accent-emerald-400"
                      />
                      <span>Proxy Dev Lokal (anti-CORS)</span>
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[10px] text-slate-300 block mb-1">
                  {config.provider === 'proxy'
                    ? 'API Key Custom Proxy Server '
                    : config.provider === 'nvidia_nim'
                    ? 'API Key NVIDIA NIM (nvapi-...) '
                    : 'API Key Provider '}
                  <span className="text-rose-400">*</span>
                </label>
                <input
                  type="password"
                  required
                  value={config.apiKey}
                  onChange={(e) => { invalidate(); setConfig({ ...config, apiKey: e.target.value }); }}
                  placeholder={
                    config.provider === 'proxy'
                      ? 'Wajib diisi — dikirim ke Custom Proxy Server (disimpan lokal di browser)'
                      : config.provider === 'nvidia_nim'
                      ? 'Tempel API Key dari build.nvidia.com (awalan nvapi-)'
                      : 'Wajib diisi — disimpan lokal di browser Anda, tidak di-hardcode'
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <label className="flex items-center gap-1.5 text-[10px] text-amber-300/95 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(config.sessionOnlyKey)}
                    onChange={(e) => setConfig({ ...config, sessionOnlyKey: e.target.checked })}
                    className="accent-amber-400"
                  />
                  <span>
                    {config.sessionOnlyKey
                      ? 'API key hanya di sesi ini (sessionStorage — aman perangkat bersama)'
                      : 'Simpan hanya untuk sesi ini (sessionStorage, lebih aman)'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold shrink-0"
                >
                  Simpan Pengaturan AI
                </button>
              </div>
            </div>
          )}

          {settingsSavedMsg && !showSettings && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[11px] flex items-center gap-1.5 shrink-0">
              <CheckCircle2 size={13} /> {settingsSavedMsg}
            </div>
          )}

          {/* Structured Land, Floor & Shape Spec Bar */}
          <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Ruler size={10} className="text-cyan-400" /> Lebar Tanah (X)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="3"
                  max="100"
                  value={Number.isNaN(scaleWidthM) ? '' : scaleWidthM}
                  onChange={(e) => { invalidate(); setScaleWidthM(e.target.value === '' ? NaN : Number(e.target.value)); }}
                  className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                />
                <span className="text-[10px] text-slate-400">m</span>
              </div>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Ruler size={10} className="text-cyan-400" /> Panjang Tanah (Z)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="0.5"
                  min="3"
                  max="100"
                  value={Number.isNaN(landLengthM) ? '' : landLengthM}
                  onChange={(e) => { invalidate(); setLandLengthM(e.target.value === '' ? NaN : Number(e.target.value)); }}
                  className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                />
                <span className="text-[10px] text-slate-400">m</span>
              </div>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Layers size={10} className="text-cyan-400" /> Jumlah Lantai
              </label>
              <select
                value={floorCount}
                onChange={(e) => { invalidate(); setFloorCount(Number(e.target.value)); }}
                className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white"
              >
                <option value={1}>1 Lantai</option>
                <option value={2}>2 Lantai</option>
                <option value={3}>3 Lantai</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                <Home size={10} className="text-cyan-400" /> Bentuk Bangunan
              </label>
              <select
                value={buildingShape}
                onChange={(e) => { invalidate(); setBuildingShape(e.target.value); }}
                className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white"
              >
                {BUILDING_SHAPES.map((sh) => (
                  <option key={sh.id} value={sh.id}>{sh.label}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-[10px] text-slate-400 block mb-1">Tipe Atap</label>
              <select
                value={roofStyle}
                onChange={(e) => { invalidate(); setRoofStyle(e.target.value); }}
                className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white"
              >
                {ROOF_OPTIONS.map((ro) => (
                  <option key={ro.id} value={ro.id}>{ro.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Floorplan Image Attachments */}
          <div className="space-y-1.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-bold flex items-center gap-1.5 cursor-pointer text-[11px]">
                <Upload size={12} />
                <span>Lampirkan Denah / Tampak / Bahan (Opsional)</span>
                <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              </label>
              <span className="text-[10px] text-slate-400">
                Maks. 6 gambar (5 MB/gambar, 15 MB total) • Luas lahan: <b className="text-cyan-300 font-mono">{Number.isFinite(scaleWidthM * landLengthM) ? (scaleWidthM * landLengthM).toFixed(1) : '-'} m²</b>
              </span>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {images.map((im) => (
                  <div key={im.id} className="p-1 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                    <img src={im.dataUrl} alt={im.name} className="w-full h-14 object-cover rounded bg-slate-900" />
                    <div className="flex items-center justify-between gap-1">
                      <select
                        value={im.tag}
                        onChange={(e) => {
                          invalidate();
                          const tag = e.target.value;
                          setImages((prev) => prev.map((x) => (x.id === im.id ? { ...x, tag } : x)));
                        }}
                        className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[9px] text-cyan-200"
                      >
                        {IMAGE_TAGS.map((tg) => (
                          <option key={tg} value={tg}>{tg}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => { invalidate(); setImages((prev) => prev.filter((x) => x.id !== im.id)); }}
                        className="p-0.5 rounded hover:bg-rose-900 text-rose-300"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Chat Area */}
          <div className="flex-1 min-h-[210px] max-h-[340px] flex flex-col rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                <MessageSquare size={12} /> Chat Prompt AI Architect
              </span>
              <button
                type="button"
                onClick={handleResetChat}
                disabled={busy}
                className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 disabled:opacity-40"
              >
                <RotateCcw size={10} /> Reset Chat
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={'flex gap-2 ' + (msg.role === 'user' ? 'justify-end' : 'justify-start')}
                >
                  {msg.role !== 'user' && (
                    <div className={'w-6 h-6 rounded-full flex items-center justify-center shrink-0 ' + (msg.isError ? 'bg-rose-900/80 text-rose-200' : 'bg-cyan-900/80 text-cyan-200')}>
                      <Bot size={13} />
                    </div>
                  )}
                  <div
                    className={
                      'max-w-[82%] rounded-xl px-3 py-2 text-[11px] leading-relaxed ' +
                      (msg.role === 'user'
                        ? 'bg-sky-700/80 text-white border border-sky-500/50'
                        : msg.isError
                        ? 'bg-rose-950/80 text-rose-200 border border-rose-500/50'
                        : 'bg-slate-900 text-slate-100 border border-slate-700/80')
                    }
                  >
                    {msg.specBadge && (
                      <div className="text-[9px] font-mono text-sky-200/90 mb-1 opacity-90">
                        {msg.specBadge}{msg.imageCount > 0 ? ` • ${msg.imageCount} gambar` : ''}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                    {msg.notes?.length > 0 && (
                      <ul className="list-disc pl-4 mt-1.5 text-[10px] text-slate-300 space-y-0.5">
                        {msg.notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-6 h-6 rounded-full bg-sky-800/80 text-sky-100 flex items-center justify-center shrink-0">
                      <User size={13} />
                    </div>
                  )}
                </div>
              ))}
              {busy && (
                <div className="flex gap-2 items-center text-[11px] text-cyan-300">
                  <div className="w-6 h-6 rounded-full bg-cyan-900/80 flex items-center justify-center shrink-0">
                    <Sparkles size={12} className="animate-pulse" />
                  </div>
                  <span>AI sedang menyusun struktur, dinding, bukaan, dan atap ({config.provider.toUpperCase()})...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Suggestion Chips */}
            <div className="px-2.5 py-1.5 border-t border-slate-800/80 bg-slate-900/50 flex gap-1.5 overflow-x-auto shrink-0">
              {QUICK_PROMPTS.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || reading}
                  onClick={() => setPrompt(qp)}
                  className="px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300 whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  {qp.length > 42 ? qp.slice(0, 42) + '…' : qp}
                </button>
              ))}
            </div>

            {/* Chat Input Bar */}
            <div className="p-2 border-t border-slate-800 bg-slate-900 flex items-end gap-2 shrink-0">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handlePromptKeyDown}
                placeholder="Ketik desain yang diinginkan client (Enter untuk kirim, Shift+Enter baris baru). Contoh: Rumah 2 KT, carport kiri, taman belakang, atap limas..."
                className="flex-1 p-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs resize-none focus:outline-none focus:border-cyan-400"
              />
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  type="button"
                  disabled={busy || reading}
                  onClick={() => handleRunAi()}
                  className="py-1.5 px-3 rounded-lg bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 disabled:opacity-50 text-white font-black flex items-center justify-center gap-1"
                >
                  <Send size={12} />
                  <span>{busy ? 'Proses...' : 'Generate'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy || reading}
                  onClick={handleOfflineDemo}
                  className="py-1 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-200 font-bold text-[10px] flex items-center justify-center gap-1"
                >
                  <Play size={10} /> Demo Offline
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 flex items-center gap-2 shrink-0">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {previewResult && (
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="font-black text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 size={15} /> {previewResult.projectName}
                </div>
                <div className="font-mono text-[11px] text-slate-200">
                  {previewResult.levels.length} Level • {previewResult.elements.length} Elemen BIM siap diterapkan (perkiraan)
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <label className="flex items-center gap-1.5 text-[11px] text-cyan-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={animateLiveBuild}
                    onChange={(e) => setAnimateLiveBuild(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Animasi bangun live (AI Swarm multi-cursor)</span>
                </label>
                <button
                  type="button"
                  onClick={handleBuildToWorkspace}
                  className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-lg shrink-0"
                >
                  {t('aiBuildAction')}
                </button>
              </div>
            </div>
          )}

          {showApplyConfirm && previewResult && (
            <div className="p-3 rounded-xl bg-amber-950/85 border border-amber-500/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="text-[11px] text-amber-100 leading-snug">
                <strong className="text-amber-300">Konfirmasi:</strong> Terapkan <b>{previewResult.projectName}</b> dan ganti model di workspace? History Undo akan direset.
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowApplyConfirm(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={executeApplyToWorkspace}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow"
                >
                  Ya, Terapkan Sekarang
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
