import React, { useEffect, useRef, useState } from 'react';
import {
  X, Sparkles, Upload, Trash2, CheckCircle2, AlertTriangle, Settings, Play, Cpu,
  Send, RotateCcw, MessageSquare, User, Bot, Ruler, Home, Layers,
  Image as ImageIcon, Download, ExternalLink, Eye
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { useT } from '../utils/i18n';
import { buildFullProjectPayload } from '../utils/projectPersistence';
import { getEditionEntitlements, getOfflineAiEntitlement } from '../enterprise/licenseVerifier';
import PlanTo3dAutoDesignerTab from './PlanTo3dAutoDesignerTab';
import VideoTo3dRoomTab from './VideoTo3dRoomTab';
import AiImageCompareTab from './AiImageCompareTab';
import BeforeAfterSlider from './BeforeAfterSlider';
import AiMiniPlanPreview from './AiMiniPlanPreview';
import { listMediaHistory, deleteMediaHistoryItem } from '../utils/aiMediaHistoryDb';
import {
  buildFallbackTemplateProject,
  runUnifiedAiQualityGate,
} from '../engine/aiBlueprintEngine';
import {
  AI_PROVIDERS,
  loadAiConfig,
  saveAiConfig,
  generateProjectViaAi,
  buildOfflineAiSampleProject,
  applyOfflineRevisionPrompt,
  fetchPortalHostedModels,
} from '../utils/aiArchitectRouter';
import { generateRABSummary } from '../utils/rabCalculator';
import { BUILDING_CODE_LIST } from '../engine/buildingCodeProfiles';
import {
  runContractorSafetyAudit,
  autoRepairContractorSafety,
  evaluateContractorPushback,
  buildValueEngineeringPackage,
} from '../engine/contractorSafetyAudit';
import { enrichUserPrompt } from '../engine/aiPromptEnricher';
import { downscaleImageDataUrl } from '../engine/aiVisionFusion';
import {
  tryExecuteLocalFastPath,
  executeAiActions,
  generateThreeContractorScenarios,
  applyRumahTumbuhPhasing,
  build4dConstructabilityTimeline,
  buildContractorPitchSummary,
} from '../engine/aiActionExecutor';
import {
  checkPortalSession,
  clearMemberAiChatHistory,
  fetchMemberAiChatHistory,
  saveMemberAiChatHistory,
} from '../utils/portalCloudSync';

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

const AI_CHAT_STORAGE_PREFIX = 'pr4y_ai_chat_history_v2:';

function getChatStorageKey(userKey = 'local') {
  const safe = String(userKey || 'local').toLowerCase().replace(/[^a-z0-9@._-]+/g, '_');
  return `${AI_CHAT_STORAGE_PREFIX}${safe}`;
}

function loadSavedChatMessages(userKey = 'local') {
  if (typeof window === 'undefined') return [makeWelcomeMessage()];
  try {
    const raw =
      window.localStorage.getItem(getChatStorageKey(userKey)) ||
      (userKey === 'local' ? window.localStorage.getItem('pr4y_ai_chat_history_v1') : null);
    if (!raw) return [makeWelcomeMessage()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(-50);
  } catch { /* ignore */ }
  return [makeWelcomeMessage()];
}

export default function AiArchitectModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.aiArchitect));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const loadFullProjectState = useBimStore((s) => s.loadFullProjectState);
  const workspaceElementsCount = useBimStore((s) => (s.elements || []).length);
  const selectedElement = useBimStore((s) => s.elements.find((el) => el.id === s.selectedId) || null);
  const siteConfig = useBimStore((s) => s.budgetConfig?.siteConfig || null);
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const aiBuildingCodeId = useBimStore((s) => s.aiBuildingCodeId || 'ID_SNI');
  const setAiBuildingCodeId = useBimStore((s) => s.setAiBuildingCodeId);
  const projectDna = useBimStore((s) => s.projectDna);
  const aiBatchUndoCount = useBimStore((s) => (s.aiBatchUndoStack || []).length);
  const undoLastAiBatch = useBimStore((s) => s.undoLastAiBatch);
  const aiCoPilotDocked = useBimStore((s) => Boolean(s.aiCoPilotDocked));
  const setAiCoPilotDocked = useBimStore((s) => s.setAiCoPilotDocked);
  const isProMode = getEditionEntitlements(licenseInfo).proActive;
  const buildHistory = useAiBuildStore((s) => s.buildHistory || []);
  const replayHistoryItem = useAiBuildStore((s) => s.replayHistoryItem);
  const saveBuildSnapshotToHistory = useAiBuildStore((s) => s.saveBuildSnapshotToHistory);
  const deleteBuildHistoryItem = useAiBuildStore((s) => s.deleteBuildHistoryItem);
  const showSwarmHud = useAiBuildStore((s) => s.showHud);
  const { t } = useT();

  const [config, setConfig] = useState(() => loadAiConfig());
  const [portalModels, setPortalModels] = useState([]);
  const [portalMockMode, setPortalMockMode] = useState(false);
  const [portalLoggedIn, setPortalLoggedIn] = useState(false);
  const [portalUserKey, setPortalUserKey] = useState('local');
  const [portalHostedAllowed, setPortalHostedAllowed] = useState(false);
  const [chatHydrated, setChatHydrated] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showImageCompare, setShowImageCompare] = useState(false);
  const [showSwarmRecordings, setShowSwarmRecordings] = useState(false);
  const [showPlanTo3d, setShowPlanTo3d] = useState(false);
  const [showVideoTo3d, setShowVideoTo3d] = useState(false);
  const [mediaHistory, setMediaHistory] = useState([]);
  const [recordFilter, setRecordFilter] = useState('all'); // 'all' | 'image' | 'plan3d' | 'video3d' | 'swarm'
  const [viewingImageRecord, setViewingImageRecord] = useState(null);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [prompt, setPrompt] = useState('');
  const [scaleWidthM, setScaleWidthM] = useState(8);
  const [landLengthM, setLandLengthM] = useState(12);
  const [floorCount, setFloorCount] = useState(1);
  const [buildingShape, setBuildingShape] = useState('minimalis');
  const [roofStyle, setRoofStyle] = useState('auto');
  const [budgetTargetJt, setBudgetTargetJt] = useState(0);
  const [images, setImages] = useState([]);
  const [chatMessages, setChatMessages] = useState(() => loadSavedChatMessages());
  const [workMode, setWorkMode] = useState('continue'); // 'continue' | 'new'
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewResult, setPreviewResult] = useState(null);
  const [animateLiveBuild, setAnimateLiveBuild] = useState(true);
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [reading, setReading] = useState(false);
  const [rumahTumbuhMode, setRumahTumbuhMode] = useState(false);
  const [showBriefPreview, setShowBriefPreview] = useState(false);
  const [pushbackAlert, setPushbackAlert] = useState(null);
  const [threeScenarios, setThreeScenarios] = useState(null);
  const [contractorDrawer, setContractorDrawer] = useState(null); // null | 'safety' | 'timeline' | 'pitch'
  const revision = useRef(0);
  const readingRef = useRef(false);
  const previewProjectRef = useRef(null);
  const chatEndRef = useRef(null);
  const invalidate = () => { revision.current += 1; previewProjectRef.current = null; setPreviewResult(null); };

  useEffect(() => {
    if (!isOpen) return;
    const refresh = () => { listMediaHistory(60).then((items) => setMediaHistory(items)); };
    refresh();
    window.addEventListener('pr4y-media-history-changed', refresh);
    return () => window.removeEventListener('pr4y-media-history-changed', refresh);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) { revision.current += 1; setPreviewResult(null); return; }
    // Auto-sync land width/depth straight from the active project's Site Blueprint (`siteConfig`)!
    const stBudget = useBimStore.getState().budgetConfig || {};
    const sc = stBudget.siteConfig || null;
    if (sc && Number(sc.widthM) > 0 && Number(sc.depthM) > 0) {
      setScaleWidthM(Number(sc.widthM));
      setLandLengthM(Number(sc.depthM));
    } else if (Number(stBudget.buildingLength) > 0 && Number(stBudget.buildingWidth) > 0) {
      setScaleWidthM(Number(stBudget.buildingLength));
      setLandLengthM(Number(stBudget.buildingWidth));
    }
    let alive = true;
    Promise.all([checkPortalSession(false), fetchPortalHostedModels()]).then(async ([user, host]) => {
      if (!alive) return;
      const uKey = user?.id || user?.email || 'local';
      setPortalUserKey(uKey);
      setPortalLoggedIn(Boolean(user));
      setPortalModels(host.models || []);
      setPortalMockMode(Boolean(host.mockMode));
      setPortalHostedAllowed(Boolean(host.hostedAiAllowed));

      // Load per-user chat history (Portal server if logged in, else per-user localStorage)
      const localMsgs = loadSavedChatMessages(uKey);
      if (user) {
        const srv = await fetchMemberAiChatHistory();
        if (alive && srv?.ok && srv.messages.length > 0) {
          setChatMessages(srv.messages.slice(-50));
          try {
            window.localStorage.setItem(getChatStorageKey(uKey), JSON.stringify(srv.messages.slice(-50)));
          } catch { /* ignore */ }
        } else if (alive) {
          setChatMessages(localMsgs);
        }
      } else {
        setChatMessages(localMsgs);
      }
      if (alive) setChatHydrated(true);
      if (user && host.available && host.hostedAiAllowed) {
        const defModel = host.models.find((m) => m.isDefault) || host.models[0];
        setConfig((prev) => {
          if (prev.provider === 'portal_hosted' || !String(prev.apiKey || '').trim()) {
            const keepPrev = prev.model && host.models.some((m) => m.slug === prev.model);
            return {
              ...prev,
              provider: 'portal_hosted',
              model: keepPrev ? prev.model : (defModel?.slug || prev.model || 'default'),
            };
          }
          return prev;
        });
      } else {
        setConfig((prev) => {
          if (prev.provider === 'portal_hosted') {
            return {
              ...prev,
              provider: 'gemini',
              model: 'gemini-2.5-flash',
            };
          }
          return prev;
        });
      }
    });
    return () => { alive = false; };
  }, [isOpen]);

  useEffect(() => {
    if (!chatHydrated) return;
    try {
      window.localStorage.setItem(getChatStorageKey(portalUserKey), JSON.stringify(chatMessages.slice(-50)));
    } catch { /* ignore */ }
    if (portalLoggedIn) {
      saveMemberAiChatHistory(chatMessages.slice(-50)).catch(() => {});
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, busy, chatHydrated, portalUserKey, portalLoggedIn]);

  useEffect(() => {
    if (isOpen) {
      setWorkMode(workspaceElementsCount > 0 ? 'continue' : 'new');
    }
  }, [isOpen, workspaceElementsCount]);

  if (!isOpen) return null;

  const hasHostedAccess = Boolean(portalLoggedIn && portalHostedAllowed && portalModels.length > 0);
  const byokProviders = AI_PROVIDERS.filter((p) => p.id !== 'portal_hosted');
  const activeHostedModel = hasHostedAccess
    ? portalModels.find((m) => m.slug === config.model) || portalModels[0]
    : null;
  const activeProviderLabel =
    config.provider === 'portal_hosted' && activeHostedModel
      ? activeHostedModel.displayName
      : config.provider.toUpperCase();

  const isAiConfigured =
    config.provider === 'portal_hosted'
      ? hasHostedAccess
      : config.provider === 'proxy'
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

  const handleSelectHostedModel = (slug) => {
    if (!slug || !hasHostedAccess) return;
    invalidate();
    setErrorMsg('');
    const next = { ...config, provider: 'portal_hosted', model: slug, apiKey: '' };
    setConfig(next);
    saveAiConfig(next);
    const picked = portalModels.find((m) => m.slug === slug);
    setSettingsSavedMsg(`${picked?.displayName || slug} aktif.`);
  };

  const handleSaveSettings = () => {
    setErrorMsg('');
    setSettingsSavedMsg('');
    if (config.provider === 'portal_hosted') {
      setErrorMsg('Pilih provider BYOK (API key pribadi) terlebih dahulu. Untuk AI Pro & Enterprise, langsung pilih dari dropdown di bar kanan.');
      return;
    }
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
        const rawDataUrl = await readImage(f);
        const dataUrl = await downscaleImageDataUrl(rawDataUrl, { maxDim: 1280, quality: 0.82 });
        const mimeMatch = dataUrl.match(/^data:(image\/[\w.+-]+);base64,/i);
        return {
          id: 'img-' + Date.now() + '-' + index + '-' + Math.random().toString(36).slice(2, 8),
          name: f.name, mimeType: mimeMatch?.[1] || f.type, size: f.size, dataUrl,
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
    setPushbackAlert(null);
    const storeState = useBimStore.getState();

    // 1. Contractor Pushback Safety Guard (Tolak & Kasih Solusi)
    const pushback = evaluateContractorPushback(promptToSend, storeState.elements || [], { codeId: aiBuildingCodeId });
    if (pushback.blocked) {
      setPushbackAlert(pushback);
      return;
    }

    // 2. Local-First Fast Path (0 LLM Tokens for direct viewport/tool actions!)
    if (images.length === 0) {
      const fast = tryExecuteLocalFastPath(promptToSend, useBimStore);
      if (fast.handled) {
        setChatMessages((prev) => [
          ...prev,
          { id: 'u-' + Date.now(), role: 'user', text: promptToSend },
          { id: 'a-' + Date.now(), role: 'assistant', text: fast.message, ts: new Date().toISOString() },
        ]);
        if (customPromptText === null) setPrompt('');
        return;
      }
    }

    if (config.provider === 'portal_hosted' && !portalHostedAllowed) {
      setErrorMsg(
        'API Hosted AI dari Admin Panel hanya tersedia untuk member Pro & Enterprise. Untuk akun Free, silakan pilih provider BYOK (Gemini / OpenAI / Claude / Custom Proxy) dan masukkan API key pribadi Anda.'
      );
      setShowSettings(true);
      return;
    }
    const liveSnapshot = buildFullProjectPayload(storeState).data;
    const isContinuing = workMode === 'continue' && (liveSnapshot?.elements?.length || 0) > 0;
    const prevResult = isContinuing ? (previewResult || liveSnapshot) : previewResult;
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
      const rawRes = await generateProjectViaAi({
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
        selectedElement: isContinuing ? selectedElement : null,
        continueMode: isContinuing,
        siteConfig,
        budgetTargetIdr: Number(budgetTargetJt) > 0 ? Number(budgetTargetJt) * 1_000_000 : 0,
        buildingCodeId: aiBuildingCodeId,
        projectDna,
        userTier: getEditionEntitlements(licenseInfo).enterpriseActive
          ? 'ENTERPRISE'
          : isProMode
          ? 'PRO'
          : 'FREE',
        isProMode,
      });
      if (revision.current === currentRevision) {
        // Multi-Intent Direct Actions or Answer-Only Mode
        if (rawRes?.aiMode === 'actions' && Array.isArray(rawRes.aiActions)) {
          const actOut = executeAiActions(rawRes.aiActions, useBimStore);
          setChatMessages((prev) => [
            ...prev,
            {
              id: 'a-' + Date.now(),
              role: 'assistant',
              text: rawRes.aiAnswer || `Aksi langsung selesai: ${actOut.logs.join(' • ')}`,
              notes: rawRes.civilNotes || [],
              ts: new Date().toISOString(),
            },
          ]);
          return;
        }
        if (rawRes?.aiMode === 'answer') {
          setChatMessages((prev) => [
            ...prev,
            {
              id: 'a-' + Date.now(),
              role: 'assistant',
              text: rawRes.aiAnswer || 'Konsultasi teknis selesai.',
              notes: rawRes.civilNotes || [],
              ts: new Date().toISOString(),
            },
          ]);
          return;
        }

        const res = rumahTumbuhMode
          ? applyRumahTumbuhPhasing(rawRes, { materials: useBimStore.getState().materials, families: useBimStore.getState().families })
          : rawRes;
        if (res?.projectDna) {
          useBimStore.getState().setProjectDna?.(res.projectDna);
        }
        useBimStore.getState().pushAiUndoSnapshot?.(`Sebelum ${res.projectName || 'Generate AI'}`);
        previewProjectRef.current = projectBefore;
        setPreviewResult(res);
        const savedSwarmId = saveBuildSnapshotToHistory({
          projectName: res.projectName,
          levels: res.levels,
          elements: res.elements,
        });
        setChatMessages((prev) => [
          ...prev,
          {
            id: 'a-' + Date.now(),
            role: 'assistant',
            text: `Rancangan "${res.projectName}" siap (${res.levels.length} level, ${res.elements.length} elemen BIM). Gunakan tombol di bawah pesan ini untuk menerapkan atau memutar ulang animasi 3D Swarm kapan saja.`,
            notes: res.civilNotes || [],
            resultSummary: { projectName: res.projectName, levels: res.levels.length, elements: res.elements.length },
            layoutScore: res.layoutScore ? { score: res.layoutScore.score, grade: res.layoutScore.grade } : undefined,
            swarmHistoryId: savedSwarmId || undefined,
            ts: new Date().toISOString(),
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
      const isRevisionPrompt =
        workMode === 'continue' ||
        /(ubah|ganti|geser|hapus|hilangkan|cat|acian|bata ekspos|tinggi|betul|perbaik|lengkap|rapik|tambah|fix|fill)/i.test(promptToUse);
      const revised =
        isRevisionPrompt && activeSnapshot?.elements?.length > 0
          ? applyOfflineRevisionPrompt(activeSnapshot, promptToUse, selectedElement?.id || null)
          : null;
      const res = revised || buildOfflineAiSampleProject(promptToUse, scaleWidthM, {
        landWidthM: scaleWidthM,
        landLengthM,
        floorCount,
        buildingShape,
        roofStyle,
      });
      setPreviewResult(res);
      const savedSwarmId = saveBuildSnapshotToHistory({
        projectName: res.projectName,
        levels: res.levels,
        elements: res.elements,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: 'u-' + Date.now(),
          role: 'user',
          text: promptToUse,
          specBadge: `${scaleWidthM}×${landLengthM}m • ${floorCount} Lt • ${currentShapeLabel} (Demo Offline)`,
          ts: new Date().toISOString(),
        },
        {
          id: 'a-' + (Date.now() + 1),
          role: 'assistant',
          text: `Demo offline "${res.projectName}" dibuat (${res.levels.length} level, ${res.elements.length} elemen dasar).`,
          notes: res.civilNotes || [],
          resultSummary: { projectName: res.projectName, levels: res.levels.length, elements: res.elements.length },
          swarmHistoryId: savedSwarmId || undefined,
          ts: new Date().toISOString(),
        },
      ]);
    } catch (err) { setErrorMsg(err?.message || 'Gagal membuat demo.'); }
  };

  const handleResetChat = () => {
    invalidate();
    setErrorMsg('');
    setPrompt('');
    const reset = [makeWelcomeMessage()];
    setChatMessages(reset);
    try { window.localStorage.removeItem(getChatStorageKey(portalUserKey)); } catch { /* ignore */ }
    if (portalLoggedIn) clearMemberAiChatHistory().catch(() => {});
  };

  const handleReplayFromChat = (msg, { autoPlay = true } = {}) => {
    const histItem = msg?.swarmHistoryId
      ? buildHistory.find((h) => h.id === msg.swarmHistoryId)
      : msg?.resultSummary
      ? buildHistory.find((h) => h.projectName === msg.resultSummary.projectName)
      : null;

    if (!histItem?.payload?.elements?.length) {
      // Fallback: replay last available workspace/history build cleanly
      const fallback = buildHistory[0];
      if (!fallback?.payload?.elements?.length) {
        setErrorMsg('Rekaman 3D untuk pesan ini belum tersedia di perangkat ini. Klik Generate ulang untuk menyimpan snapshot baru.');
        return;
      }
      const base = buildFullProjectPayload(useBimStore.getState());
      base.data.levels = fallback.payload.levels;
      base.data.activeLevel = fallback.payload.levels[0]?.id || 'L1';
      base.data.elements = fallback.payload.elements;
      base.data.budgetConfig.projectName = fallback.projectName;
      if (autoPlay) base.data.viewMode = 'split';
      loadFullProjectState(base, `AI Chat: ${fallback.projectName}`);
      setCommercialModal('aiArchitect', false);
      if (autoPlay) replayHistoryItem(fallback.id);
      return;
    }

    const base = buildFullProjectPayload(useBimStore.getState());
    base.data.levels = histItem.payload.levels;
    base.data.activeLevel = histItem.payload.levels[0]?.id || 'L1';
    base.data.elements = histItem.payload.elements;
    base.data.budgetConfig.projectName = histItem.projectName;
    if (autoPlay) base.data.viewMode = 'split';
    loadFullProjectState(base, `AI Chat: ${histItem.projectName}`);
    setCommercialModal('aiArchitect', false);
    if (autoPlay) replayHistoryItem(histItem.id);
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
      const curState = useBimStore.getState();
      const payload = buildFullProjectPayload(curState);
      payload.data.levels = previewResult.levels;
      payload.data.activeLevel = previewResult.levels[0].id;
      payload.data.elements = previewResult.elements;
      payload.data.budgetConfig.projectName = previewResult.projectName;
      // Keep the user's configured land shape & road position locked in place!
      if (curState.budgetConfig?.siteConfig) {
        payload.data.budgetConfig.siteConfig = curState.budgetConfig.siteConfig;
      }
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

  const liveBrief = enrichUserPrompt(prompt, {
    scaleWidthM,
    landLengthM,
    floorCount,
    buildingShape,
    roofStyle,
    budgetTargetIdr: Number(budgetTargetJt) > 0 ? Number(budgetTargetJt) * 1_000_000 : 0,
    siteConfig,
    buildingCodeId: aiBuildingCodeId,
    projectDna,
    selectedElement,
    images,
    hasPreviousProject: workspaceElementsCount > 0,
    workMode,
  });

  const handleGenerateThreeScenarios = () => {
    const st = useBimStore.getState();
    const opts = generateThreeContractorScenarios({
      widthM: scaleWidthM,
      lengthM: landLengthM,
      floorCount,
      siteConfig,
      codeId: aiBuildingCodeId,
      materials: st.materials,
      families: st.families,
      computeRabFn: generateRABSummary,
    });
    setThreeScenarios(opts);
  };

  const handleApplyScenarioProject = (sc) => {
    const st = useBimStore.getState();
    st.pushAiUndoSnapshot?.(`Sebelum ${sc.badge}`);
    const proj = rumahTumbuhMode
      ? applyRumahTumbuhPhasing(sc.project, { materials: st.materials, families: st.families, computeRabFn: generateRABSummary })
      : sc.project;
    setPreviewResult(proj);
    loadFullProjectState({ ...buildFullProjectPayload(st).data, levels: proj.levels, elements: proj.elements });
    st.setStatusMessage?.(`${sc.badge} diterapkan ke Viewport 3D!`);
    setThreeScenarios(null);
  };

  const handleAutoRepairSafety = () => {
    const st = useBimStore.getState();
    st.pushAiUndoSnapshot?.('Sebelum Auto-Repair Safety');
    const repaired = autoRepairContractorSafety(st.elements || [], st.levels || [], {
      siteConfig,
      codeId: aiBuildingCodeId,
    });
    loadFullProjectState({ ...buildFullProjectPayload(st).data, elements: repaired.elements });
    st.setStatusMessage?.(repaired.repairs.length > 0 ? repaired.repairs.join(' ') : 'Model sudah lolos semua cek safety.');
  };

  const handleValueEngineering = () => {
    const st = useBimStore.getState();
    const pkg = buildValueEngineeringPackage(
      st.elements || [],
      st.levels || [],
      st.materials || {},
      st.families || [],
      Number(budgetTargetJt) > 0 ? Number(budgetTargetJt) * 1_000_000 : 0,
      generateRABSummary
    );
    if (pkg.changes.length === 0) {
      st.setStatusMessage?.('Finishing sudah optimal; struktur safety SNI tetap dikunci.');
      return;
    }
    st.pushAiUndoSnapshot?.('Sebelum Value Engineering');
    loadFullProjectState({ ...buildFullProjectPayload(st).data, elements: pkg.optimizedElements });
    st.setStatusMessage?.(`Value Engineering hemat Rp ${Math.round(pkg.savingsIdr / 1_000_000)} jt (${pkg.changes.length} finishing) — Safety struktur dikunci!`);
  };

  const liveSafetyAudit = contractorDrawer === 'safety' || contractorDrawer === 'pitch'
    ? runContractorSafetyAudit(useBimStore.getState().elements || [], useBimStore.getState().levels || [], {
        siteConfig,
        codeId: aiBuildingCodeId,
        clashes: useBimStore.getState().clashes || [],
      })
    : null;
  const liveTimeline = contractorDrawer === 'timeline'
    ? build4dConstructabilityTimeline(
        useBimStore.getState().elements || [],
        useBimStore.getState().levels || [],
        useBimStore.getState().materials || {},
        useBimStore.getState().families || [],
        generateRABSummary
      )
    : null;
  const livePitch = contractorDrawer === 'pitch'
    ? buildContractorPitchSummary(useBimStore.getState(), liveSafetyAudit, generateRABSummary)
    : null;

  return (
    <div
      className={aiCoPilotDocked
        ? 'fixed top-14 right-3 bottom-3 z-50 w-[420px] max-w-[94vw] flex flex-col pointer-events-auto'
        : 'fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4'}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className={`w-full ${aiCoPilotDocked ? 'h-full' : 'max-w-4xl max-h-[92vh]'} rounded-2xl bg-slate-900 border border-cyan-500/50 shadow-2xl overflow-hidden flex flex-col`}>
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
            <button
              type="button"
              onClick={() => {
                setShowImageCompare((v) => !v);
                setShowPlanTo3d(false);
                setShowVideoTo3d(false);
                setShowSwarmRecordings(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition ${
                showImageCompare
                  ? 'bg-emerald-600/40 border-emerald-400 text-emerald-100'
                  : 'bg-slate-800 hover:bg-slate-700 border-emerald-500/45 text-emerald-200'
              }`}
              title={
                isAiConfigured
                  ? `AI Gambar & Before/After Slider (${activeProviderLabel} siap)`
                  : 'AI Gambar & Before/After Slider'
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isAiConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <ImageIcon size={12} /> Gambar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPlanTo3d((v) => !v);
                setShowImageCompare(false);
                setShowVideoTo3d(false);
                setShowSwarmRecordings(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition ${
                showPlanTo3d
                  ? 'bg-cyan-600/35 border-cyan-400 text-cyan-100'
                  : 'bg-slate-800 hover:bg-slate-700 border-cyan-500/45 text-cyan-200'
              }`}
              title="Plan → 3D Auto Designer (Python CAD Worker + Auto-Furnishing + MEP + Audit)"
            >
              <Sparkles size={12} /> Plan → 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setShowVideoTo3d((v) => !v);
                setShowImageCompare(false);
                setShowPlanTo3d(false);
                setShowSwarmRecordings(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition ${
                showVideoTo3d
                  ? 'bg-amber-600/35 border-amber-400 text-amber-100'
                  : 'bg-slate-800 hover:bg-slate-700 border-amber-500/45 text-amber-200'
              }`}
              title="Video → 3D Room (Semua Mode • Skala Nyata + Evidence Report + Redesign)"
            >
              <Play size={12} /> Video → 3D
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSwarmRecordings((v) => !v);
                setShowImageCompare(false);
                setShowPlanTo3d(false);
                setShowVideoTo3d(false);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                showSwarmRecordings
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/35'
              }`}
              title="Lihat semua riwayat rekaman: Gambar, Plan 3D, Video 3D, dan AI Swarm"
            >
              <RotateCcw size={12} /> Rekaman ({buildHistory.length + mediaHistory.length})
            </button>
            <button
              type="button"
              onClick={() => { setShowSettings((v) => !v); setSettingsSavedMsg(''); }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-xs font-bold flex items-center gap-1"
              title="Pengaturan API Key Pribadi (BYOK / Input Manual)"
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
          {/* Agentic BIM Controller Bar (Kode Negara, Rumah Tumbuh, 3 Skenario, Safety/4D, Undo, Co-Pilot) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-2">
            <select
              value={aiBuildingCodeId}
              onChange={(e) => setAiBuildingCodeId?.(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-200"
              title="Standar Kode Bangunan Multi-Negara"
            >
              {BUILDING_CODE_LIST.map((c) => (
                <option key={c.id} value={c.id}>{c.shortLabel}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setRumahTumbuhMode((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition ${rumahTumbuhMode ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'}`}
              title="Mode Rumah Tumbuh: L1 siap struktur & stek besi L2 + zona tangga cadangan"
            >
              Rumah Tumbuh {rumahTumbuhMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={handleGenerateThreeScenarios}
              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-900/60 hover:bg-indigo-800 border border-indigo-500/50 text-indigo-200"
            >
              3 Skenario RAB
            </button>
            <button
              type="button"
              onClick={() => setContractorDrawer((d) => (d === 'safety' ? null : 'safety'))}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${contractorDrawer === 'safety' ? 'bg-amber-600/35 border-amber-400 text-amber-100' : 'bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800'}`}
            >
              Safety Gate
            </button>
            <button
              type="button"
              onClick={() => setContractorDrawer((d) => (d === 'timeline' ? null : 'timeline'))}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${contractorDrawer === 'timeline' ? 'bg-sky-600/35 border-sky-400 text-sky-100' : 'bg-slate-900 border-slate-700 text-sky-300 hover:bg-slate-800'}`}
            >
              4D Timeline
            </button>
            <button
              type="button"
              onClick={() => setContractorDrawer((d) => (d === 'pitch' ? null : 'pitch'))}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${contractorDrawer === 'pitch' ? 'bg-violet-600/35 border-violet-400 text-violet-100' : 'bg-slate-900 border-slate-700 text-violet-300 hover:bg-slate-800'}`}
            >
              Pitch &amp; DED
            </button>
            <button
              type="button"
              onClick={() => setShowBriefPreview((v) => !v)}
              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
            >
              {showBriefPreview ? 'Tutup Brief' : 'Lihat Brief Teknis'}
            </button>
            {aiBatchUndoCount > 0 && (
              <button
                type="button"
                onClick={() => undoLastAiBatch?.()}
                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-900/60 hover:bg-rose-800 border border-rose-500/50 text-rose-200"
              >
                Undo AI ({aiBatchUndoCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setAiCoPilotDocked?.(!aiCoPilotDocked)}
              className={`ml-auto px-2 py-1 rounded-lg text-[11px] font-bold border ${aiCoPilotDocked ? 'bg-cyan-600 text-white border-cyan-400' : 'bg-slate-900 border-slate-700 text-cyan-300 hover:bg-slate-800'}`}
              title="Mode Co-Pilot Mini docked di samping Viewport 3D"
            >
              {aiCoPilotDocked ? 'Perbesar Modal' : 'Co-Pilot Mini'}
            </button>
          </div>

          {/* Collapsible Silent Technical Brief + 3 Quick Clarification Cards */}
          {showBriefPreview && (
            <div className="rounded-xl bg-slate-950 border border-cyan-500/35 p-2.5 text-[11px] text-slate-300 whitespace-pre-wrap">
              {liveBrief.technicalBriefText}
            </div>
          )}
          {liveBrief.quickCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {liveBrief.quickCards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleRunAi(c.prompt)}
                  className="text-left p-2 rounded-xl bg-slate-950/90 hover:bg-cyan-950/50 border border-cyan-500/30 transition"
                >
                  <div className="font-bold text-cyan-200 text-[11px]">{c.title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{c.subtitle}</div>
                </button>
              ))}
            </div>
          )}

          {/* Contractor Pushback Alert */}
          {pushbackAlert && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/60 p-3 space-y-2">
              <div className="font-black text-rose-200 flex items-center gap-1.5">
                <AlertTriangle size={14} /> {pushbackAlert.title}
              </div>
              <p className="text-[11px] text-rose-100/90">{pushbackAlert.reason}</p>
              <div className="flex flex-wrap gap-1.5">
                {pushbackAlert.alternatives.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => { setPushbackAlert(null); handleRunAi(alt.prompt); }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold"
                  >
                    {alt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3-Scenario Contractor Comparison Cards */}
          {Array.isArray(threeScenarios) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {threeScenarios.map((sc) => (
                <div key={sc.id} className="rounded-xl bg-slate-950 border border-indigo-500/40 p-2.5 flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-black text-indigo-200 text-[11px]">{sc.badge}</div>
                    <p className="text-[10px] text-slate-400 mt-0.5">{sc.tagline}</p>
                    <div className="mt-2 text-[11px] space-y-0.5 text-slate-200">
                      <div>RAB: <b className="text-emerald-300">Rp {Math.round(sc.estimatedRabIdr / 1_000_000)} jt</b></div>
                      <div>Safety: <b>{sc.safetyScore}%</b> • Cahaya: <b>{sc.daylightScore}%</b></div>
                      <div>Ruang: {sc.roomCount} zona</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplyScenarioProject(sc)}
                    className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold"
                  >
                    Bangun Opsi Ini ke 3D
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Explainable Engineering Safety Gate Drawer */}
          {contractorDrawer === 'safety' && liveSafetyAudit && (
            <div className="rounded-xl bg-slate-950 border border-amber-500/45 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-black text-amber-200">
                  Contractor Safety Gate ({liveSafetyAudit.codeLabel}) — Skor {liveSafetyAudit.score}% ({liveSafetyAudit.grade})
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={handleAutoRepairSafety} className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold">
                    Auto-Repair 1-Klik
                  </button>
                  <button type="button" onClick={handleValueEngineering} className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 text-[11px] font-bold">
                    Value-Engineering RAB
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {liveSafetyAudit.cards.map((card) => (
                  <div key={card.id} className="rounded-lg bg-slate-900/90 border border-slate-800 p-2 flex items-start justify-between gap-2">
                    <div>
                      <div className={`font-bold text-[11px] ${card.severity === 'pass' ? 'text-emerald-300' : card.severity === 'warn' ? 'text-amber-300' : 'text-rose-300'}`}>
                        {card.title}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{card.recommendation}</div>
                    </div>
                    {card.targetId && (
                      <button
                        type="button"
                        onClick={() => executeAiActions([{ type: 'focus_element', targetId: card.targetId, overlay: card.recommendedOverlay }], useBimStore)}
                        className="shrink-0 px-2 py-1 rounded bg-cyan-900/70 hover:bg-cyan-700 text-cyan-100 text-[10px] font-bold"
                      >
                        Lihat di 3D
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4D BIM Constructability Timeline & Termin Cashflow Drawer */}
          {contractorDrawer === 'timeline' && liveTimeline && (
            <div className="rounded-xl bg-slate-950 border border-sky-500/45 p-3 space-y-2">
              <div className="font-black text-sky-200">
                4D BIM Constructability Timeline ({liveTimeline.totalWeeks} Minggu • Total RAB Rp {Math.round(liveTimeline.grandTotalIdr / 1_000_000)} jt)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {liveTimeline.phases.map((p) => (
                  <div key={p.id} className="rounded-lg bg-slate-900 border border-slate-800 p-2 text-[11px]">
                    <div className="flex justify-between font-bold text-sky-200">
                      <span>{p.weeks}</span>
                      <span className="text-emerald-300">Rp {Math.round(p.estimatedCostIdr / 1_000_000)} jt</span>
                    </div>
                    <div className="text-slate-200 font-semibold mt-0.5">{p.title}</div>
                    <div className="text-[10px] text-slate-400">{p.termin} • {p.count} elemen</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 1-Click Contractor Pitch & DED Package Drawer */}
          {contractorDrawer === 'pitch' && livePitch && (
            <div className="rounded-xl bg-slate-950 border border-violet-500/45 p-3 space-y-2">
              <div className="font-black text-violet-200">1-Click Contractor Pitch &amp; DED Package</div>
              <p className="text-[11px] text-slate-300">{livePitch.executiveNarrative}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    executeAiActions([{ type: 'jump_camera', preset: 'iso', label: 'Kamera Pitch Eksterior' }], useBimStore);
                    setCommercialModal('drawingSheet', true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold"
                >
                  Buka Lembar DED A3 &amp; Ekspor Paket
                </button>
              </div>
            </div>
          )}

          {/* AI Gambar & Before/After Slider */}
          {showImageCompare && (
            <AiImageCompareTab
              onHistorySaved={() => {
                listMediaHistory(60).then((items) => setMediaHistory(items));
              }}
            />
          )}

          {/* Plan -> 3D Auto Designer (Pro / Enterprise / Local Dev) */}
          {showPlanTo3d && (
            <PlanTo3dAutoDesignerTab
              onCloseModal={() => setCommercialModal('aiArchitect', false)}
            />
          )}

          {/* Video -> 3D Room (All Modes — Pro/Enterprise Graphics Prioritized) */}
          {showVideoTo3d && (
            <VideoTo3dRoomTab
              onCloseModal={() => setCommercialModal('aiArchitect', false)}
            />
          )}

          {/* Rekaman Terpadu: Gambar (Before/After), Plan 3D, Video 3D & AI Swarm */}
          {showSwarmRecordings && (() => {
            const unified = [
              ...mediaHistory.map((m) => ({
                uid: `media-${m.id}`,
                kind: m.kind || 'image',
                createdAt: Number(m.createdAt || 0),
                raw: m,
              })),
              ...buildHistory.map((h) => ({
                uid: `swarm-${h.id}`,
                kind: 'swarm',
                createdAt: Number(new Date(h.savedAt).getTime() || 0),
                raw: h,
              })),
            ].sort((a, b) => b.createdAt - a.createdAt);
            const filteredUnified =
              recordFilter === 'all' ? unified : unified.filter((x) => x.kind === recordFilter);

            const kindBadge = {
              image: { label: 'GAMBAR', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
              plan3d: { label: 'PLAN 3D', cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40' },
              video3d: { label: 'VIDEO 3D', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
              swarm: { label: 'SWARM', cls: 'bg-purple-500/20 text-purple-200 border-purple-500/40' },
            };

            return (
              <div className="p-3 rounded-xl bg-slate-950 border border-emerald-600/45 space-y-2.5 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-300">
                    Riwayat Rekaman Tersimpan ({unified.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'image', label: 'Gambar' },
                      { id: 'plan3d', label: 'Plan 3D' },
                      { id: 'video3d', label: 'Video 3D' },
                      { id: 'swarm', label: 'Swarm' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRecordFilter(f.id)}
                        className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold border transition ${
                          recordFilter === f.id
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                    {buildHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          showSwarmHud();
                          setCommercialModal('aiArchitect', false);
                        }}
                        className="ml-1 text-[10px] font-bold text-cyan-300 hover:underline"
                      >
                        Banner Swarm
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Before/After viewer when inspecting a saved Image record */}
                {viewingImageRecord && (
                  <div className="p-2.5 rounded-xl bg-slate-900/95 border border-emerald-500/50 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold text-emerald-200 truncate">
                        {viewingImageRecord.title}
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewingImageRecord(null)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                      >
                        Tutup
                      </button>
                    </div>
                    <BeforeAfterSlider
                      beforeSrc={viewingImageRecord.beforeDataUrl}
                      afterSrc={viewingImageRecord.afterDataUrl}
                      beforeLabel="BEFORE"
                      afterLabel="AFTER"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-300 line-clamp-2 max-w-[65%]">
                        {viewingImageRecord.prompt}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {viewingImageRecord.driveUrl && (
                          <a
                            href={viewingImageRecord.driveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1"
                          >
                            <ExternalLink size={11} /> Drive
                          </a>
                        )}
                        {viewingImageRecord.afterDataUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const a = document.createElement('a');
                              a.href = viewingImageRecord.afterDataUrl;
                              a.download = `pr4y-rekaman-${viewingImageRecord.id}.png`;
                              a.click();
                            }}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold flex items-center gap-1"
                          >
                            <Download size={11} /> Download
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {filteredUnified.length === 0 ? (
                  <p className="text-[10.5px] text-slate-400">
                    Belum ada rekaman untuk kategori ini. Hasil dari <strong>Gambar</strong>, <strong>Plan → 3D</strong>, <strong>Video → 3D</strong>, dan <strong>AI Swarm</strong> otomatis tersimpan di sini (IndexedDB browser).
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {filteredUnified.map((entry) => {
                      const b = kindBadge[entry.kind] || kindBadge.image;
                      if (entry.kind === 'swarm') {
                        const item = entry.raw;
                        return (
                          <div
                            key={entry.uid}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${b.cls}`}>
                                  {b.label}
                                </span>
                                <span className="font-bold text-white truncate text-[11px]">{item.projectName}</span>
                              </div>
                              <div className="text-[9.5px] text-slate-400 font-mono">
                                {item.elementCount} elemen • {item.levelCount} Lt •{' '}
                                {new Date(item.savedAt).toLocaleString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const base = buildFullProjectPayload(useBimStore.getState());
                                  loadFullProjectState(
                                    {
                                      ...base,
                                      data: {
                                        ...base.data,
                                        levels: item.payload.levels,
                                        elements: item.payload.elements,
                                        budgetConfig: {
                                          ...base.data.budgetConfig,
                                          projectName: item.projectName,
                                          initialized: true,
                                        },
                                      },
                                    },
                                    `Replay AI: ${item.projectName}`
                                  );
                                  replayHistoryItem(item.id);
                                  setCommercialModal('aiArchitect', false);
                                }}
                                className="px-2 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold flex items-center gap-1"
                              >
                                <Play size={10} /> Replay
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteBuildHistoryItem(item.id)}
                                className="p-1 rounded-md bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                                title="Hapus rekaman ini"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      const rec = entry.raw;
                      return (
                        <div
                          key={entry.uid}
                          className="flex items-center justify-between gap-2 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {rec.previewDataUrl ? (
                              <img
                                src={rec.previewDataUrl}
                                alt={rec.title}
                                className="h-9 w-12 rounded object-cover border border-slate-700 shrink-0 bg-slate-950"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`px-1.5 rounded border text-[9px] font-bold ${b.cls}`}>
                                  {b.label}
                                </span>
                                <span className="font-bold text-white truncate text-[11px]">{rec.title}</span>
                                {rec.driveUploaded && (
                                  <span className="px-1 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-[8.5px] font-bold">
                                    DRIVE
                                  </span>
                                )}
                              </div>
                              <div className="text-[9.5px] text-slate-400 truncate">
                                {rec.prompt || `${rec.elementCount} elemen • ${rec.levelCount} Lt`} •{' '}
                                {new Date(rec.createdAt).toLocaleString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {rec.kind === 'image' ? (
                              <button
                                type="button"
                                onClick={() => setViewingImageRecord(rec)}
                                className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1"
                              >
                                <Eye size={10} /> Lihat
                              </button>
                            ) : rec.payload ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const base = buildFullProjectPayload(useBimStore.getState());
                                  loadFullProjectState(
                                    {
                                      ...base,
                                      data: {
                                        ...base.data,
                                        levels: rec.payload.levels,
                                        elements: rec.payload.elements,
                                        mepLayers: rec.payload.mepLayers || undefined,
                                        budgetConfig: {
                                          ...base.data.budgetConfig,
                                          projectName: rec.title,
                                          initialized: true,
                                        },
                                      },
                                    },
                                    `Buka Rekaman: ${rec.title}`
                                  );
                                  setCommercialModal('aiArchitect', false);
                                }}
                                className="px-2 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold flex items-center gap-1"
                              >
                                <Play size={10} /> Buka
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                if (viewingImageRecord?.id === rec.id) setViewingImageRecord(null);
                                void deleteMediaHistoryItem(rec.id);
                              }}
                              className="p-1 rounded-md bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                              title="Hapus rekaman ini"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Provider Settings Panel (Strictly BYOK / Manual API Key) */}
          {showSettings && (
            <div className="p-3 rounded-xl bg-slate-950 border border-cyan-700/50 space-y-2.5 shrink-0">
              {hasHostedAccess && (
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-cyan-800/40 text-[10.5px] text-cyan-100/90">
                  Panel ini khusus <strong>API Key pribadi (BYOK / input manual)</strong>. Untuk AI dari Admin (Pro &amp; Enterprise), langsung pilih model di dropdown kanan sebelah <em>Auto-Fix &amp; Lengkapi</em> tanpa perlu simpan.
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">
                    Provider AI (BYOK / Manual){' '}
                    {isProMode ? (
                      <span className="text-emerald-300 font-semibold">(Semua provider terbuka • Video unlimited)</span>
                    ) : (
                      <span className="text-amber-300 font-semibold">(Non-Pro: 1 render video/hari)</span>
                    )}
                  </label>
                  <select
                    value={config.provider === 'portal_hosted' ? '' : config.provider}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      invalidate();
                      const found = byokProviders.find((p) => p.id === val);
                      setConfig({ ...config, provider: val, model: found?.defaultModel || config.model });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                  >
                    {config.provider === 'portal_hosted' && (
                      <option value="" disabled>
                        — Pilih provider BYOK (manual) —
                      </option>
                    )}
                    {byokProviders.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Nama Model</label>
                  <input
                    type="text"
                    disabled={config.provider === 'portal_hosted'}
                    value={config.provider === 'portal_hosted' ? '' : config.model}
                    placeholder={config.provider === 'portal_hosted' ? 'Pilih provider BYOK dulu...' : ''}
                    onChange={(e) => { invalidate(); setConfig({ ...config, model: e.target.value }); }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono disabled:opacity-50"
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

              {config.provider !== 'portal_hosted' && (
              <div>
                <label className="text-[10px] text-slate-300 block mb-1">
                  {config.provider === 'proxy'
                    ? 'API Key Custom Proxy Server '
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
                      : 'Wajib diisi — disimpan lokal di browser Anda, tidak di-hardcode'
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>
              )}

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
                  disabled={config.provider === 'portal_hosted'}
                  className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold shrink-0 disabled:opacity-40"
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

          {/* Mode Lanjutkan Proyek Aktif vs Buat Baru */}
          <div className="p-2 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWorkMode('continue')}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition ${
                  workMode === 'continue'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Lanjutkan / Edit Aktif ({workspaceElementsCount})
              </button>
              <button
                type="button"
                onClick={() => setWorkMode('new')}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition ${
                  workMode === 'new'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Buat Proyek Baru
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedElement ? (
                <span className="px-2 py-0.5 rounded bg-purple-950/80 border border-purple-500/40 text-purple-200 text-[10px] font-mono">
                  Fokus: {selectedElement.name || selectedElement.type}
                </span>
              ) : null}
              {hasHostedAccess ? (
                <select
                  aria-label="Pilih Model AI Admin"
                  value={config.provider === 'portal_hosted' ? (activeHostedModel?.slug || '') : ''}
                  onChange={(e) => handleSelectHostedModel(e.target.value)}
                  title={
                    portalMockMode
                      ? 'Pilih model AI dari Admin — langsung aktif tanpa simpan (mode uji lokal)'
                      : 'Pilih model AI dari Admin (Pro & Enterprise) — langsung aktif tanpa simpan'
                  }
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-cyan-500/50 text-cyan-100 text-[10.5px] font-semibold max-w-[200px] focus:outline-none focus:border-cyan-300 cursor-pointer"
                >
                  {config.provider !== 'portal_hosted' && (
                    <option value="">
                      BYOK: {config.provider.toUpperCase()}
                    </option>
                  )}
                  {portalModels.map((m) => (
                    <option key={m.slug} value={m.slug}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                onClick={() => handleRunAi('Betulkan & lengkapi semua objek, relasi host pintu/jendela, material, lantai, dan atap yang masih kosong pada proyek aktif.')}
                disabled={busy || reading || workspaceElementsCount === 0}
                className="px-2 py-0.5 rounded bg-amber-600/80 hover:bg-amber-500 text-white text-[10px] font-bold disabled:opacity-40"
              >
                Auto-Fix &amp; Lengkapi
              </button>
            </div>
          </div>

          {/* Active Project Land Plot & Road Lock Banner (auto-synced from New Project Blueprint) */}
          {siteConfig && Number(siteConfig.widthM) > 0 && Number(siteConfig.depthM) > 0 && (() => {
            const roadLabels = {
              south: 'Depan (+Z)',
              north: 'Belakang (-Z)',
              west: 'Kiri (-X)',
              east: 'Kanan (+X)',
              south_east: 'Hook Depan+Kanan',
              south_west: 'Hook Depan+Kiri',
              none: 'Tanpa Jalan',
            };
            const rLabel = roadLabels[siteConfig.roadSide] || 'Depan (+Z)';
            return (
              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-950/55 border border-emerald-500/50 flex flex-wrap items-center justify-between gap-2 text-[10.5px] shrink-0">
                <span className="font-semibold text-emerald-200">
                  Kavling Proyek Aktif: <strong className="font-mono text-white">{Number(siteConfig.widthM)}×{Number(siteConfig.depthM)}m ({Number(siteConfig.areaM2 || siteConfig.widthM * siteConfig.depthM).toFixed(1)} m²)</strong> • Bentuk: <strong className="text-cyan-200">{siteConfig.shape || 'rect'}</strong> • Jalan: <strong className="text-amber-300">{rLabel} ({Number(siteConfig.roadWidthM) || 5}m)</strong>
                </span>
                <span className="text-[9.5px] text-emerald-300/90 font-medium">
                  AI otomatis menyesuaikan bangunan di dalam batas &amp; menghadap jalan
                </span>
              </div>
            );
          })()}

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
            <div className="col-span-2 sm:col-span-1">
              <label className="text-[10px] text-slate-400 block mb-1">Target Budget (Jt)</label>
              <input
                type="number"
                min={0}
                step={25}
                value={budgetTargetJt || ''}
                onChange={(e) => setBudgetTargetJt(Number(e.target.value) || 0)}
                placeholder="Opsional"
                className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white"
              />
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
                    {msg.layoutScore && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 mb-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[9.5px] font-bold text-emerald-200 font-mono">
                        Skor Tata Ruang: {msg.layoutScore.score}% ({msg.layoutScore.grade})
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
                    {msg.role === 'assistant' && !msg.isError && (msg.swarmHistoryId || msg.resultSummary) && (
                      <div className="mt-2 pt-2 border-t border-slate-700/70 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleReplayFromChat(msg, { autoPlay: true });
                          }}
                          className="px-2.5 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold flex items-center gap-1 transition"
                        >
                          <Play size={10} /> Replay 3D Swarm
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleReplayFromChat(msg, { autoPlay: false });
                          }}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 transition"
                        >
                          <CheckCircle2 size={10} /> Terapkan ke 3D
                        </button>
                      </div>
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
                  <span>AI sedang menyusun struktur, dinding, bukaan, dan atap ({activeProviderLabel})...</span>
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
            <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="flex items-center gap-2">
                <AlertTriangle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const fb = buildFallbackTemplateProject(prompt, siteConfig);
                  setErrorMsg('');
                  previewProjectRef.current = JSON.stringify(buildFullProjectPayload(useBimStore.getState()).data);
                  setPreviewResult(fb);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10.5px] font-bold shrink-0"
              >
                Gunakan Fallback Template Rapi
              </button>
            </div>
          )}

          {previewResult && (
            <AiMiniPlanPreview
              previewResult={previewResult}
              siteConfig={siteConfig}
              qualityGate={runUnifiedAiQualityGate(
                previewResult.elements || [],
                previewResult.levels || [],
                {
                  siteConfig,
                  budgetTargetIdr: Number(budgetTargetJt) > 0 ? Number(budgetTargetJt) * 1_000_000 : 0,
                  lockedIds: (previewResult.elements || []).filter((e) => e.locked).map((e) => e.id),
                }
              )}
              onQuickRevision={(chip) => {
                setWorkMode('continue');
                setPrompt(chip);
              }}
            />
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
