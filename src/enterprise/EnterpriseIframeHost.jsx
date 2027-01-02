import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Layers, RotateCcw } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { BRIDGE_MSG, buildProjectSnapshotPayload } from './bridgeProtocol';
import { loadGlbAssetBuffer } from '../utils/glbAssetDb';
import { saveAngleShotToPortal } from '../utils/portalCloudSync';
import { render2dPlanThumbDataUrl } from '../utils/projectThumbnails';
import { recordViewportVideoWebm } from '../utils/turntableVideoExporter';
import { getEditionEntitlements } from './licenseVerifier';

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Integrated same-origin iframe host for the standalone WebGPU Enterprise Viewer (/enterprise/index.html).
 * Synchronizes useBimStore state 1:1 via postMessage without touching Core editor state or RAB.
 */
export default function EnterpriseIframeHost() {
  const iframeRef = useRef(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [viewerError, setViewerError] = useState('');

  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const materials = useBimStore((s) => s.materials);
  const families = useBimStore((s) => s.families);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const visualStyle = useBimStore((s) => s.visualStyle);
  const xrayConfig = useBimStore((s) => s.xrayConfig);
  const sectionCut = useBimStore((s) => s.sectionCut);
  const lightsEnabled = useBimStore((s) => s.lightsEnabled !== false);
  const sunPath = useBimStore((s) => s.sunPath);
  const environmentConfig = useBimStore((s) => s.environmentConfig);
  const companyName = useBimStore((s) => s.companyName);
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const enterpriseConfig = useBimStore((s) => s.enterpriseConfig);
  const selectElement = useBimStore((s) => s.selectElement);
  const selectElementsByIds = useBimStore((s) => s.selectElementsByIds);
  const startRoofHandleDrag = useBimStore((s) => s.startRoofHandleDrag);
  const updateRoofHandleDrag = useBimStore((s) => s.updateRoofHandleDrag);
  const endRoofHandleDrag = useBimStore((s) => s.endRoofHandleDrag);
  const setEnterpriseEngine = useBimStore((s) => s.setEnterpriseEngine);
  const setRenderQualityMode = useBimStore((s) => s.setRenderQualityMode);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const postToViewer = (type, payload) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ source: 'PR4Y_CORE', type, payload }, window.location.origin);
  };

  // Expose screenshot hook for Core tools when Enterprise Studio iframe is mounted
  useEffect(() => {
    const pendingResolvers = [];
    const onCaptureReply = (ev) => {
      if (ev.origin !== window.location.origin) return;
      const msg = ev.data;
      if (msg?.source === 'PR4Y_ENTERPRISE_VIEWER' && msg.type === BRIDGE_MSG.CAPTURE_RESULT) {
        const fn = pendingResolvers.shift();
        if (fn) fn(msg.payload?.dataUrl || null);
      }
    };
    window.addEventListener('message', onCaptureReply);
    window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ = () =>
      new Promise((resolve) => {
        pendingResolvers.push(resolve);
        postToViewer(BRIDGE_MSG.REQUEST_CAPTURE, { requestId: Date.now() });
        setTimeout(() => resolve(null), 8000);
      });
    return () => {
      window.removeEventListener('message', onCaptureReply);
      window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ = null;
    };
  }, []);

  // Listen for Viewer -> Core bridge messages (same-origin verified)
  useEffect(() => {
    const onMessage = (ev) => {
      if (ev.origin !== window.location.origin) return;
      const msg = ev.data;
      if (!msg || msg.source !== 'PR4Y_ENTERPRISE_VIEWER') return;

      if (msg.type === BRIDGE_MSG.VIEWER_READY) {
        setViewerReady(true);
        setViewerError('');
        const snapshot = buildProjectSnapshotPayload(useBimStore.getState());
        postToViewer(BRIDGE_MSG.INIT, snapshot);
        setStatusMessage('PR4Y Enterprise Studio terhubung (sync 1:1 aktif).');
        return;
      }

      if (msg.type === BRIDGE_MSG.SELECT_ELEMENT) {
        if (msg.payload?.id) {
          selectElement(msg.payload.id, Boolean(msg.payload.additive), Boolean(msg.payload.altKey));
        } else if (Array.isArray(msg.payload?.ids) && msg.payload.ids.length === 1) {
          selectElement(msg.payload.ids[0], Boolean(msg.payload.additive), Boolean(msg.payload.altKey));
        } else if (Array.isArray(msg.payload?.ids)) {
          selectElementsByIds(msg.payload.ids, 'Enterprise');
        }
        return;
      }

      if (msg.type === BRIDGE_MSG.DESELECT_ALL) {
        useBimStore.setState({ selectedId: null, selectedIds: [] });
        return;
      }

      if (msg.type === BRIDGE_MSG.HANDLE_DRAG_START && msg.payload?.elementId && msg.payload?.point) {
        startRoofHandleDrag(
          msg.payload.elementId,
          msg.payload.kind,
          msg.payload.index ?? 0,
          msg.payload.point
        );
        return;
      }

      if (msg.type === BRIDGE_MSG.HANDLE_DRAG_MOVE && msg.payload?.point) {
        updateRoofHandleDrag(msg.payload.point, Boolean(msg.payload.fineSnap));
        return;
      }

      if (msg.type === BRIDGE_MSG.HANDLE_DRAG_END) {
        endRoofHandleDrag();
        return;
      }

      if (msg.type === BRIDGE_MSG.VIEWER_ERROR) {
        setViewerError(msg.payload?.message || 'Enterprise Studio Viewer mengalami kendala.');
        return;
      }

      if (msg.type === 'PR4Y_CAMERA_STATE' && msg.payload?.pos && msg.payload?.target) {
        window.__PR4Y_LAST_CAM__ = msg.payload;
        return;
      }

      if (msg.type === 'PR4Y_SAVE_ANGLE_SHOT' && msg.payload?.dataUrl) {
        const st = useBimStore.getState();
        const thumb2d = render2dPlanThumbDataUrl(st.elements);
        saveAngleShotToPortal(st, msg.payload.dataUrl, msg.payload.label || 'Shot HD Enterprise', thumb2d)
          .then((res) => {
            if (res?.ok) {
              setStatusMessage(`Shot "${msg.payload.label || 'Shot HD'}" otomatis tersimpan ke akun Member Portal!`);
            }
          })
          .catch(() => {});
        return;
      }

      if (msg.type === 'PR4Y_RECORD_VIDEO') {
        const st = useBimStore.getState();
        setStatusMessage('Merender video preview (.webm) 4.5 detik...');
        const isProMode = getEditionEntitlements(st.licenseInfo).proActive;
        recordViewportVideoWebm({
          captureDataUrlFn: () =>
            typeof window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ === 'function'
              ? window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__()
              : null,
          durationMs: 4500,
          projectName: st.budgetConfig?.projectName || '3D-PR4Y Enterprise',
          isProMode,
        })
          .then(() => setStatusMessage('Video preview .WebM berhasil diunduh!'))
          .catch((err) => setStatusMessage(`Gagal merekam video: ${err?.message || err}`));
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [selectElement, selectElementsByIds, startRoofHandleDrag, updateRoofHandleDrag, endRoofHandleDrag, setStatusMessage]);

  const pushedGlbIdsRef = useRef(new Set());

  // Sync IndexedDB custom .glb/.obj model binaries to Enterprise Viewer iframe
  useEffect(() => {
    if (!viewerReady) return;
    const customItems = (elements || []).filter((e) => e && e.customGlbId && !pushedGlbIdsRef.current.has(e.customGlbId));
    if (!customItems.length) return;
    customItems.forEach((el) => {
      pushedGlbIdsRef.current.add(el.customGlbId);
      loadGlbAssetBuffer(el.customGlbId)
        .then((buffer) => {
          if (!buffer) return;
          postToViewer('PR4Y_GLB_BINARY', {
            customGlbId: el.customGlbId,
            modelFormat: el.modelFormat || 'glb',
            base64: arrayBufferToBase64(buffer),
          });
        })
        .catch(() => {
          pushedGlbIdsRef.current.delete(el.customGlbId);
        });
    });
  }, [viewerReady, elements]);

  const enterpriseOverlay = useBimStore((s) => s.enterpriseOverlay);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments);
  const hiddenElementIds = useBimStore((s) => s.hiddenElementIds);
  const dollhouseMode = useBimStore((s) => s.dollhouseMode);
  const lineArtMode = useBimStore((s) => s.lineArtMode);
  const showRccOverlay = useBimStore((s) => s.showRccOverlay);
  const showConduitXray = useBimStore((s) => s.showConduitXray);
  const showElectricityLabels = useBimStore((s) => s.showElectricityLabels);
  const siteConfig = useBimStore((s) => s.siteConfig);

  // Core -> Viewer HEAVY state sync (debounced 120ms so sliders/edits stay super smooth!)
  useEffect(() => {
    if (!viewerReady) return undefined;
    const t = setTimeout(() => {
      const curState = useBimStore.getState();
      const payload = buildProjectSnapshotPayload({
        elements,
        hiddenSegments,
        hiddenElementIds,
        levels,
        materials,
        families,
        activeLevel,
        selectedId: curState.selectedId,
        selectedIds: curState.selectedIds,
        visualStyle,
        xrayConfig,
        sectionCut,
        lightsEnabled,
        sunPath,
        environmentConfig,
        companyName,
        licenseInfo,
        enterpriseConfig,
        enterpriseOverlay,
        dollhouseMode,
        lineArtMode,
        showRccOverlay,
        showConduitXray,
        showElectricityLabels,
        siteConfig,
      });
      postToViewer(BRIDGE_MSG.SYNC_STATE, payload);
    }, 120);
    return () => clearTimeout(t);
  }, [viewerReady, elements, hiddenSegments, hiddenElementIds, levels, materials, families, activeLevel, visualStyle, xrayConfig, sectionCut, lightsEnabled, sunPath, environmentConfig, companyName, licenseInfo, enterpriseConfig, enterpriseOverlay, dollhouseMode, lineArtMode, showRccOverlay, showConduitXray, showElectricityLabels, siteConfig]);

  // Send Core's active camera angle to Enterprise immediately when iframe is ready (exact fov:45 handoff!)
  useEffect(() => {
    if (!viewerReady) return;
    const cam = window.__PR4Y_LAST_CAM__ || window.__PR4Y_GET_CAMERA_STATE__?.();
    if (cam?.pos && cam?.target) {
      postToViewer('PR4Y_SET_CAMERA', { ...cam, instant: true });
    }
  }, [viewerReady]);

  // Core -> Viewer LIGHTWEIGHT selection-only sync (zero geometry rebuild, < 5ms!)
  useEffect(() => {
    if (!viewerReady) return;
    postToViewer(BRIDGE_MSG.SET_SELECTION, {
      id: selectedId || null,
      ids: Array.isArray(selectedIds) ? selectedIds : selectedId ? [selectedId] : [],
    });
  }, [viewerReady, selectedId, selectedIds]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <iframe
        ref={iframeRef}
        src="/enterprise/index.html"
        title="PR4Y Enterprise Studio Viewer"
        className="w-full h-full border-0 block"
      />

      {/* Status badge only — mode switching now lives permanently in Viewport3D top-right bar */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-30 flex items-center gap-1.5 rounded-lg bg-slate-950/82 border border-violet-400/35 px-2 py-1 text-[10px] text-slate-200 shadow-lg backdrop-blur-md">
        <span className={`w-1.5 h-1.5 rounded-full ${viewerReady ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
        <span className="font-semibold text-violet-200">
          {viewerReady ? 'Enterprise Sync 1:1' : 'Memuat Studio...'}
        </span>
      </div>

      {/* Fallback banner if WebGPU crashes or fails to load */}
      {viewerError && (
        <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md rounded-2xl bg-slate-900 border border-rose-500/50 p-4 space-y-3 text-xs text-slate-100 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
              <AlertTriangle size={18} /> Kendala Enterprise Studio Viewer
            </div>
            <p className="text-slate-300 leading-snug">{viewerError}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenderQualityMode('standard')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold"
              >
                Kembali ke 3D Biasa
              </button>
              <button
                type="button"
                onClick={() => setEnterpriseEngine('webgl2')}
                className="px-3 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 font-black"
              >
                Pindah ke WebGL2 High-Grade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
