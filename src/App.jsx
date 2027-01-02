import React, { useEffect } from 'react';
import RibbonToolbar from './components/RibbonToolbar';
import AnnouncementBanner3D from './components/AnnouncementBanner3D';
import UiPolishAndBilingualBridge from './components/UiPolishAndBilingualBridge';
const AiArchitectModal = React.lazy(() => import('./components/AiArchitectModal'));
const FloorplanScannerModal = React.lazy(() => import('./components/FloorplanScannerModal'));
// v37.1-LAZY-MODALS: Muat modal komersial secara on-demand agar halaman pertama super ringan
const TemplateGalleryModal = React.lazy(() => import('./components/TemplateGalleryModal'));
const DrawingSheetModal = React.lazy(() => import('./components/DrawingSheetModal'));
const ClashDetectionPanel = React.lazy(() => import('./components/ClashDetectionPanel'));
const ProjectDbModal = React.lazy(() => import('./components/ProjectDbModal'));
import SunPathController from './components/SunPathController';
import FirstPersonWalkthrough from './components/FirstPersonWalkthrough';
import { saveAutoSaveSnapshot } from './utils/indexedDbStorage';
import { saveGlbAssetBuffer } from './utils/glbAssetDb';
import { startVisitorActivityLogger } from './utils/visitorActivityLogger';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from './utils/projectThumbnails';
import { saveProjectAutoBackup } from './utils/projectPersistence';
import {
  fetchPortalMemberLicense,
  fetchPortalProjectById,
  setActivePortalProjectId,
  syncProjectToPortalServer,
} from './utils/portalCloudSync';
import {
  loadAndVerifyActiveLicense,
  saveVerifiedLicenseRecord,
  verifyEnterpriseLicense,
} from './enterprise/licenseVerifier';
import V36EnterpriseSuite from './components/V36EnterpriseSuite';
import PropertiesPanel from './components/PropertiesPanel';
import Viewport3D from './components/Viewport3D';
import FloorPlan2D from './components/FloorPlan2D';
import ProjectBrowser from './components/ProjectBrowser';
import ScheduleModal from './components/ScheduleModal';
import FamilyEditorModal from './components/FamilyEditorModal';
import NewProjectModal from './components/NewProjectModal';
import MaterialPriceModal from './components/MaterialPriceModal';
import ToolsGuideModal from './components/ToolsGuideModal';
import SampleAssetsModal from './components/SampleAssetsModal';
import A3DrawingExportModal from './components/A3DrawingExportModal';
import AboutModal from './components/AboutModal';
import RenderRealLifeModal from './components/RenderRealLifeModal';
import LevelManagerModal from './components/LevelManagerModal';
import { useBimStore } from './store/useBimStore';

export default function App() {
  // Continuous background Auto-Save + 3D/2D Thumbnails + beforeunload / visibilitychange flush
  React.useEffect(() => {
    let lastThumbAt = 0;
    let cachedThumbs = { thumb3d: '', thumb2d: '' };

    const captureThumbsSafe = async (include3d = false) => {
      const st = useBimStore.getState();
      if (!Array.isArray(st.elements) || st.elements.length === 0) return cachedThumbs;
      const thumb2d = render2dPlanThumbDataUrl(st.elements);
      // Avoid expensive glReadPixels / toDataURL GPU stalls in Chrome/Firefox/Edge during active editing!
      const thumb3d = include3d && st.budgetConfig?.initialized ? await capture3dThumbDataUrl() : '';
      cachedThumbs = {
        thumb3d: thumb3d || cachedThumbs.thumb3d,
        thumb2d: thumb2d || cachedThumbs.thumb2d,
      };
      lastThumbAt = Date.now();
      return cachedThumbs;
    };

    let lastPortalSyncAt = 0;

    // Auto-verify saved localStorage or bundled /enterprise/license.json on boot,
    // and automatically pull signed Pro/Enterprise website license for logged-in Portal members.
    loadAndVerifyActiveLicense()
      .then((licRes) => {
        if (licRes?.valid && licRes.license) {
          useBimStore.getState().setLicenseInfo(licRes.license);
        }
        return fetchPortalMemberLicense();
      })
      .then(async (portalLic) => {
        if (!portalLic?.ok || !portalLic.license) return;
        const verified = await verifyEnterpriseLicense(portalLic.license);
        if (!verified?.valid || !verified.license) return;
        const current = useBimStore.getState().licenseInfo;
        // Never downgrade an active Enterprise license to a lower Pro license
        if (current?.tier === 'enterprise' && verified.license.tier !== 'enterprise') return;
        saveVerifiedLicenseRecord(verified.license);
        useBimStore.getState().setLicenseInfo(verified.license);
      })
      .catch(() => {});

    // Auto-load project from Portal server if opened via /3d/index.html?projectId=...
    try {
      const params = new URLSearchParams(window.location.search);
      const pid = params.get('projectId');
      if (pid) {
        fetchPortalProjectById(pid).then((prj) => {
          if (!prj?.payloadJson) return;
          try {
            const parsed = JSON.parse(prj.payloadJson);
            setActivePortalProjectId(prj.id);
            useBimStore.getState().loadFullProjectState(parsed, `Cloud: ${prj.name}`);
            useBimStore.getState().setShowNewProjectModal(false);
          } catch {
            // ignore malformed server payload
          }
        });
      }
    } catch {
      // ignore URL parsing error
    }

    const runSave = async (reason = 'autosave', forceThumb = false) => {
      const st = useBimStore.getState();
      if (!Array.isArray(st.elements) || st.elements.length === 0 || !st.budgetConfig?.initialized) return;
      saveProjectAutoBackup(st);
      const need2d = forceThumb || !cachedThumbs.thumb2d || Date.now() - lastThumbAt > 45000;
      const need3d = reason === 'exit' || !cachedThumbs.thumb3d;
      if (need2d || need3d) {
        await captureThumbsSafe(need3d);
      }
      await saveAutoSaveSnapshot(st, cachedThumbs, reason).catch(() => {});

      // Auto-sync to Portal server when logged in (throttled so server & browser stay super smooth!)
      if (reason === 'exit' || Date.now() - lastPortalSyncAt > 30000) {
        lastPortalSyncAt = Date.now();
        syncProjectToPortalServer(st, { ...cachedThumbs, reason }).catch(() => {});
      }
    };

    // Debounced auto-save when elements, sunPath, lights, or mode change (plain Zustand v4 compatible)
    let debounceTimer = null;
    const unsub = useBimStore.subscribe((s, prev) => {
      if (
        s.elements === prev.elements &&
        s.levels === prev.levels &&
        s.materials === prev.materials &&
        s.renderQualityMode === prev.renderQualityMode &&
        s.lightsEnabled === prev.lightsEnabled &&
        s.sunPath === prev.sunPath &&
        s.visualStyle === prev.visualStyle &&
        s.budgetConfig?.projectName === prev.budgetConfig?.projectName
      ) {
        return;
      }
      clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => runSave('autosave', false), 3500);
    });

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') runSave('autosave', false);
    }, 60000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') runSave('exit', false);
    };
    const onBeforeUnload = () => {
      const st = useBimStore.getState();
      if (st.budgetConfig?.initialized && st.elements?.length > 0) {
        saveProjectAutoBackup(st);
        saveAutoSaveSnapshot(st, cachedThumbs, 'exit').catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onBeforeUnload);

    // Real-time sync from standalone PR4Y Prop Studio tab (/studio/index.html)
    const stopVisitorLogger = startVisitorActivityLogger(useBimStore);
    let propChannel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        propChannel = new BroadcastChannel('pr4y-prop-sync');
        propChannel.onmessage = async (ev) => {
          if (ev?.data?.type !== 'PR4Y_PROP_SAVED' || !ev?.data?.payload) return;
          const p = ev.data.payload;
          const st = useBimStore.getState();
          const dims =
            Array.isArray(p.dimensions) && p.dimensions.length === 3
              ? p.dimensions.map((n) => Math.max(0.05, Number(n) || 0.5))
              : [0.8, 0.8, 0.8];
          const [W, H, D] = dims;
          const familyId = p.id || `prop_${Date.now().toString(36)}`;
          const customGlbId = p.glbBuffer ? `prop-glb-${familyId}-${Date.now().toString(36)}` : '';

          // Simpan buffer GLB langsung ke IndexedDB agar model 3D utuh tampil instan (100% offline/tanpa R2!)
          let savedGlbId = '';
          if (p.glbBuffer && (p.glbBuffer instanceof ArrayBuffer || ArrayBuffer.isView(p.glbBuffer))) {
            try {
              const ab = p.glbBuffer instanceof ArrayBuffer ? p.glbBuffer : p.glbBuffer.buffer.slice(0);
              await saveGlbAssetBuffer({
                id: customGlbId,
                name: p.name || 'Custom Prop',
                fileName: `${(p.name || 'prop').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.glb`,
                category: p.category || 'furniture',
                format: 'glb',
                source: 'pr4y-prop-studio',
                remoteUrl: p.glbUrl || '',
                buffer: ab,
              });
              savedGlbId = customGlbId;
            } catch {
              savedGlbId = '';
            }
          }

          // Konversi parts ke format family ternormalisasi (fallback untuk CustomFamilyRenderer / Outliner)
          const normParts = Array.isArray(p.parts)
            ? p.parts.map((pt, idx) => {
                const pos = Array.isArray(pt.pos) ? pt.pos : [0, H / 2, 0];
                const size = Array.isArray(pt.size) ? pt.size : [0.2, 0.2, 0.2];
                const rotDeg = Array.isArray(pt.rot) ? pt.rot : [0, 0, 0];
                return {
                  id: pt.id || `p_${idx}`,
                  name: pt.name || `Komponen ${idx + 1}`,
                  shape: ['box', 'cylinder', 'sphere', 'cone', 'torus'].includes(pt.kind) ? pt.kind : 'box',
                  relPos: [pos[0] / W, pos[1] / H - 0.5, pos[2] / D],
                  relSize: [Math.max(0.02, size[0] / W), Math.max(0.02, size[1] / H), Math.max(0.02, size[2] / D)],
                  rot: rotDeg.map((deg) => (Number(deg || 0) * Math.PI) / 180),
                  color: pt.color || '#8a5224',
                  roughness: pt.roughness ?? 0.5,
                  metalness: pt.metalness ?? 0.05,
                  opacity: pt.opacity ?? 1,
                };
              })
            : [];

          const famRecord = {
            id: familyId,
            name: p.name || 'Custom Prop',
            category: p.subcategory || p.category || 'Custom Bebas',
            scope: p.scope || 'interior',
            pricePerUnit: Number(p.pricePerUnit) || 0,
            defaultDimensions: dims,
            parts: normParts,
            customGlbId: savedGlbId || undefined,
            customGlbUrl: p.glbUrl || undefined,
            thumbUrl: p.thumbUrl || undefined,
            source: 'pr4y-prop-studio',
          };

          const curFams = Array.isArray(st.families) ? st.families : [];
          const famIdx = curFams.findIndex((f) => f.id === familyId);
          const nextFams = famIdx >= 0 ? curFams.map((f, i) => (i === famIdx ? famRecord : f)) : [famRecord, ...curFams];

          const newEl = {
            id: `el_${familyId}_${Date.now().toString(36)}`,
            type: 'family',
            familyId,
            name: p.name || 'Custom Prop',
            category: p.category || 'furniture',
            scope: p.scope || 'interior',
            subcategory: p.subcategory || undefined,
            pricePerUnit: Number(p.pricePerUnit) || undefined,
            levelId: st.activeLevelId || st.activeLevel || 'L1',
            position: [0, Math.max(0.1, dims[1] / 2), 0],
            dimensions: dims,
            rotation: [0, 0, 0],
            material: 'wood_hpl',
            customGlbId: savedGlbId || undefined,
            customGlbUrl: p.glbUrl || undefined,
            customGlbName: p.name || 'Custom Prop',
            modelFormat: 'glb',
            thumbUrl: p.thumbUrl || undefined,
            source: 'pr4y-prop-studio',
          };

          useBimStore.setState({ families: nextFams });
          if (typeof st.addElement === 'function') {
            st.addElement(newEl);
          } else {
            useBimStore.setState({ elements: [...(st.elements || []), newEl] });
          }
          st.setStatusMessage?.(
            `Prop "${newEl.name}" diterima dari PR4Y Studio${p.savedToR2 ? ' (Cloudflare R2)' : savedGlbId ? ' (GLB lokal instan)' : ' (fallback family)'}!`
          );
        };
      }
    } catch {
      // ignore if BroadcastChannel unavailable
    }

    return () => {
      clearTimeout(debounceTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (propChannel) propChannel.close();
      if (typeof stopVisitorLogger === 'function') stopVisitorLogger();
      if (typeof unsub === 'function') unsub();
    };
  }, []);
  const viewMode = useBimStore((s) => s.viewMode);
  const statusMessage = useBimStore((s) => s.statusMessage);
  const budgetConfig = useBimStore((s) => s.budgetConfig);
  const historyStack = useBimStore((s) => s.historyStack);
  const historyIndex = useBimStore((s) => s.historyIndex);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds);
  const deleteSelectedElements = useBimStore((s) => s.deleteSelectedElements);
  const selectAllOnActiveLevel = useBimStore((s) => s.selectAllOnActiveLevel);
  const clearSelection = useBimStore((s) => s.clearSelection);
  const undo = useBimStore((s) => s.undo);
  const redo = useBimStore((s) => s.redo);
  const activeTool = useBimStore((s) => s.activeTool);
  const setActiveTool = useBimStore((s) => s.setActiveTool);
  const finishWallChain = useBimStore((s) => s.finishWallChain);
  const duplicateSelectedElement = useBimStore((s) => s.duplicateSelectedElement);
  const rotateSelected90 = useBimStore((s) => s.rotateSelected90);
  const startJoinFromSelectedWall = useBimStore((s) => s.startJoinFromSelectedWall);
  const toggleOrthoLock = useBimStore((s) => s.toggleOrthoLock);
  const setShowAboutModal = useBimStore((s) => s.setShowAboutModal);
  const saveFullProjectToFile = useBimStore((s) => s.saveFullProjectToFile);

  useEffect(() => {
    let keyBuffer = '';
    let bufferTimer = null;

    const onKeyDown = (e) => {
      if (useBimStore.getState().walkthroughActive) return;
      const target = e.target;
      const isEditableTarget =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName);
      const isSelectAllOrSave = (e.ctrlKey || e.metaKey) && ['a', 's'].includes(e.key.toLowerCase());
      if (isEditableTarget && !isSelectAllOrSave) return;

      // Ctrl+Z / Ctrl+Y Undo & Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveFullProjectToFile();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAllOnActiveLevel();
        return;
      }

      if (e.key === 'F8') {
        e.preventDefault();
        toggleOrthoLock();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActiveTool(activeTool === 'panCanvas' ? 'select' : 'panCanvas');
        return;
      }

      if (e.key === 'Escape') {
        if (activeTool === 'wall') {
          finishWallChain();
        } else if (activeTool !== 'select') {
          setActiveTool('select');
        } else {
          clearSelection();
        }
        keyBuffer = '';
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedIds.length > 0 || selectedId)) {
        e.preventDefault();
        deleteSelectedElements();
        return;
      }

      // Revit 2-letter keyboard shortcuts (WA, DR, WN, FL, CE, RF, RM, CL, BM, FD, PI, DT, DI, CO, RO)
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-2);
        clearTimeout(bufferTimer);
        bufferTimer = setTimeout(() => {
          keyBuffer = '';
        }, 700);

        const shortcutMap = {
          md: () => setActiveTool('select'),
          pn: () => setActiveTool('panCanvas'),
          or: () => toggleOrthoLock(),
          mv: () => setActiveTool('moveWall'),
          tr: () => startJoinFromSelectedWall(),
          di: () => setActiveTool('measure'),
          wa: () => setActiveTool('wall'),
          dr: () => setActiveTool('door'),
          wn: () => setActiveTool('window'),
          fl: () => setActiveTool('floor'),
          st: () => setActiveTool('stair'),
          pl: () => setActiveTool('pool'),
          ws: () => setActiveTool('wallShape'),
          gw: () => setActiveTool('glassWall'),
          ce: () => setActiveTool('ceiling'),
          rf: () => setActiveTool('roof'),
          rm: () => setActiveTool('room'),
          cl: () => setActiveTool('column'),
          bm: () => setActiveTool('beam'),
          fd: () => setActiveTool('foundation'),
          pi: () => setActiveTool('pipe'),
          dt: () => setActiveTool('duct'),
          cm: () => setActiveTool('family'),
          co: () => duplicateSelectedElement(),
          ro: () => rotateSelected90(),
          de: () => deleteSelectedElements(),
        };

        if (shortcutMap[keyBuffer]) {
          shortcutMap[keyBuffer]();
          keyBuffer = '';
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(bufferTimer);
    };
  }, [undo, redo, selectedId, selectedIds, activeTool, setActiveTool, finishWallChain, deleteSelectedElements, selectAllOnActiveLevel, clearSelection, duplicateSelectedElement, rotateSelected90, startJoinFromSelectedWall, toggleOrthoLock, saveFullProjectToFile]);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <AnnouncementBanner3D />
      <RibbonToolbar />

      <main className="relative flex-1 flex min-h-0 min-w-0 overflow-hidden">
        <PropertiesPanel />

        <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden">
          {(viewMode === '2d' || viewMode === 'split') && <FloorPlan2D />}
          {(viewMode === '3d' || viewMode === 'split') && <Viewport3D />}
        </div>

        <ProjectBrowser />
      </main>

      <footer className="h-7 bg-slate-900 border-t border-slate-800 px-3 flex items-center justify-between text-[11px] text-slate-400">
        <span className="truncate">{statusMessage}</span>
        <span className="font-mono text-slate-400 shrink-0 ml-2 flex items-center gap-2">
          <button
            onClick={() => setShowAboutModal(true)}
            className="text-cyan-300 hover:text-amber-300 font-bold transition"
            title="Klik untuk membuka Credit & Kontak Developer"
          >
            3D-PR4Y v38.0 • by Rory Prayana
          </button>
          <span className="text-slate-600">|</span>
          <span>History {historyIndex + 1}/{historyStack.length}</span>
          <span className="text-slate-600">|</span>
          <span>
            {budgetConfig.mode === 'capped'
              ? `Limit: Rp ${Math.round(budgetConfig.maxBudget).toLocaleString('id-ID')}`
              : 'Mode: Hasil Kerja Total'}
          </span>
        </span>
      </footer>

      <NewProjectModal />
      <MaterialPriceModal />
      <ToolsGuideModal />
      <SampleAssetsModal />
      <A3DrawingExportModal />
      <AboutModal />
      <RenderRealLifeModal />
      <LevelManagerModal />
      <ScheduleModal />
      <FamilyEditorModal />
          <V36EnterpriseSuite />
      <React.Suspense fallback={null}>
        <TemplateGalleryModal />
        <DrawingSheetModal />
        <ClashDetectionPanel />
        <ProjectDbModal />
        <AiArchitectModal />
        <FloorplanScannerModal />
      </React.Suspense>
      <SunPathController />
      <FirstPersonWalkthrough />
          <UiPolishAndBilingualBridge />
    </div>
  );
}
