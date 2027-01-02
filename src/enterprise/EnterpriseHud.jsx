import React, { useState } from 'react';
import { Crown, Camera, Video, Grid3X3, PenTool, Sparkles, Layers, RefreshCw, Box } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { ENTERPRISE_PRESETS, ENTERPRISE_VERSION } from './materialLibrary';
import { scanEnterpriseGlbSources } from './assetUpgrader';
import { saveAngleShotToPortal } from '../utils/portalCloudSync';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from '../utils/projectThumbnails';
import { recordViewportVideoWebm } from '../utils/turntableVideoExporter';
import { getEditionEntitlements } from './licenseVerifier';

const PRESET_LIST = Object.values(ENTERPRISE_PRESETS);

/**
 * Compact inline PR4Y Enterprise control panel docked inside top-left Modify/Info card.
 * Visible ONLY when renderQualityMode === 'enterprise'.
 */
export default function EnterpriseHud() {
  const [syncingGlb, setSyncingGlb] = useState(false);
  const isEnterprise = useBimStore((s) => s.renderQualityMode === 'enterprise');
  const config = useBimStore((s) => s.enterpriseConfig);
  const updateEnterpriseConfig = useBimStore((s) => s.updateEnterpriseConfig);
  const glbCatalog = useBimStore((s) => s.enterpriseGlbCatalog);
  const setEnterpriseGlbCatalog = useBimStore((s) => s.setEnterpriseGlbCatalog);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const projectName = useBimStore((s) => s.budgetConfig?.projectName || '3d-pr4y');

  if (!isEnterprise) return null;

  const activePreset = config?.preset || 'atelier_day';
  const quality = config?.quality || 'balanced';
  const showGrid = config?.showGrid !== false;
  const showTrimDetails = config?.showTrimDetails !== false;
  const dualFinish = Boolean(config?.dualFinish);
  const autoUpgradeGlb = config?.autoUpgradeGlb !== false;
  const showEdges = Boolean(config?.showEdges);

  const handleSyncGlb = async () => {
    setSyncingGlb(true);
    try {
      const cat = await scanEnterpriseGlbSources();
      setEnterpriseGlbCatalog(cat);
      setStatusMessage(cat.message);
    } catch {
      setStatusMessage('Gagal memindai katalog GLB GitHub/Enterprise.');
    } finally {
      setSyncingGlb(false);
    }
  };

  const handleShotHd = async () => {
    try {
      const dataUrl =
        typeof window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ === 'function'
          ? await window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__()
          : typeof window.__PR4Y_CAPTURE_VIEWPORT__ === 'function'
          ? window.__PR4Y_CAPTURE_VIEWPORT__()
          : document.querySelector('canvas')?.toDataURL('image/png');
      if (!dataUrl) {
        setStatusMessage('Tidak dapat menangkap gambar 3D Enterprise.');
        return;
      }
      const slug = String(projectName).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${slug}-enterprise-${activePreset}.png`;
      a.click();
      const st = useBimStore.getState();
      const thumb2d = render2dPlanThumbDataUrl(st.elements);
      saveAngleShotToPortal(st, dataUrl, `Shot HD (${activePreset})`, thumb2d)
        .then((res) => {
          if (res?.ok) {
            setStatusMessage(`Enterprise Shot HD tersimpan & tersync ke Portal!`);
          } else {
            setStatusMessage(`Enterprise Shot HD tersimpan: ${a.download}`);
          }
        })
        .catch(() => {
          setStatusMessage(`Enterprise Shot HD tersimpan: ${a.download}`);
        });
    } catch {
      setStatusMessage('Gagal menyimpan screenshot Enterprise.');
    }
  };

  const handleRecordVideo = async () => {
    const st = useBimStore.getState();
    setStatusMessage('Merender video preview (.webm) 4.5 detik...');
    try {
      const captureFn =
        typeof window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__ === 'function'
          ? window.__PR4Y_REQUEST_ENTERPRISE_CAPTURE__
          : () => capture3dThumbDataUrl();
      const isProMode = getEditionEntitlements(st.licenseInfo).proActive;
      await recordViewportVideoWebm({
        captureDataUrlFn: captureFn,
        durationMs: 4500,
        projectName: st.budgetConfig?.projectName || '3D-PR4Y Enterprise',
        isProMode,
      });
      setStatusMessage('Video preview .WebM berhasil diunduh!');
    } catch (err) {
      setStatusMessage(`Gagal merekam video: ${err?.message || err}`);
    }
  };

  const sliderRow = (label, value, min, max, step, onChange, display) => (
    <label className="flex items-center gap-1.5 text-[10px]">
      <span className="w-14 text-slate-300 font-semibold shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-violet-400 h-1.5 cursor-pointer min-w-0"
      />
      <span className="w-9 text-right font-mono text-violet-200 shrink-0">{display}</span>
    </label>
  );

  return (
    <div className="mt-2 pt-2 border-t border-violet-400/40 space-y-2 text-[10.5px]">
      <div className="flex items-center justify-between gap-1">
        <div>
          <div className="text-[10px] font-black uppercase tracking-wider text-violet-300 flex items-center gap-1">
            <Crown size={11} className="text-amber-300" /> PR4Y Enterprise
            <span className="px-1 rounded bg-emerald-500/30 text-[8.5px] text-emerald-200">PRO</span>
          </div>
          <div className="text-[8.5px] text-slate-400 font-mono">WebGL2 High-Grade • v{ENTERPRISE_VERSION}</div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleShotHd}
            title="Simpan foto Shot HD (.png) & sync ke Dashboard Portal"
            className="px-2 py-0.5 rounded-lg font-black text-[9.5px] flex items-center gap-1 bg-gradient-to-r from-violet-400 to-cyan-400 hover:from-violet-300 hover:to-cyan-300 text-slate-950 shadow transition"
          >
            <Camera size={10} /> Shot HD
          </button>
          <button
            type="button"
            onClick={handleRecordVideo}
            title="Rekam & download video preview (.webm) dari tampilan 3D saat ini"
            className="px-2 py-0.5 rounded-lg font-black text-[9.5px] flex items-center gap-1 bg-slate-800 hover:bg-violet-600 border border-violet-400/50 text-violet-200 hover:text-white shadow transition"
          >
            <Video size={10} /> Video
          </button>
        </div>
      </div>

      {/* 4 Studio Presets */}
      <div className="grid grid-cols-4 gap-1 text-[9.5px]">
        {PRESET_LIST.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.title}
            onClick={() =>
              updateEnterpriseConfig({
                preset: p.id,
                exposure: p.exposure,
                aoStrength: p.aoStrength,
              })
            }
            className={`py-1 px-1 rounded-lg font-bold transition ${
              activePreset === p.id
                ? 'bg-violet-500 text-white shadow'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Quality Tier: Balanced (2K Shadow + MSAA 2x) | Ultra (4K Shadow + MSAA 4x) */}
      <div className="grid grid-cols-2 gap-1 bg-slate-950/75 border border-slate-800 rounded-lg p-0.5 text-[9.5px]">
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ quality: 'balanced' })}
          className={`py-1 rounded font-bold flex items-center justify-center gap-1 transition ${
            quality !== 'ultra' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers size={10} /> Balanced (2K)
        </button>
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ quality: 'ultra' })}
          className={`py-1 rounded font-bold flex items-center justify-center gap-1 transition ${
            quality === 'ultra' ? 'bg-violet-600 text-white shadow' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles size={10} /> Ultra (4K)
        </button>
      </div>

      {/* Live Sliders */}
      <div className="space-y-1">
        {sliderRow('Exposure', Number(config?.exposure ?? 0.90), 0.55, 1.25, 0.02, (v) => updateEnterpriseConfig({ exposure: v }), Number(config?.exposure ?? 0.90).toFixed(2))}
        {sliderRow('Sun Angle', Number(config?.sunAzimuth ?? 0), -180, 180, 5, (v) => updateEnterpriseConfig({ sunAzimuth: v }), `${Math.round(Number(config?.sunAzimuth ?? 0))}°`)}
        {sliderRow('AO', Number(config?.aoStrength ?? 0.58), 0, 1.2, 0.04, (v) => updateEnterpriseConfig({ aoStrength: v }), Number(config?.aoStrength ?? 0.58).toFixed(2))}
        {sliderRow('Clarity', Number(config?.clarity ?? 0.16), 0, 0.45, 0.02, (v) => updateEnterpriseConfig({ clarity: v }), Number(config?.clarity ?? 0.16).toFixed(2))}
      </div>

      {/* Toggles */}
      <div className="grid grid-cols-4 gap-1 text-[9px]">
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ showGrid: !showGrid })}
          className={`py-1 rounded font-bold border transition flex items-center justify-center gap-0.5 ${
            showGrid ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
        >
          <Grid3X3 size={9} /> Grid
        </button>
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ showTrimDetails: !showTrimDetails })}
          className={`py-1 rounded font-bold border transition ${
            showTrimDetails ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
          title="Plint bawah, cornice atas, micro-bevel, reveal & ambang jendela"
        >
          Trim
        </button>
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ dualFinish: !dualFinish })}
          className={`py-1 rounded font-bold border transition ${
            dualFinish ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
          title="Dual-Finish dinding: sisi interior & eksterior beda tone (non-destruktif)"
        >
          Dual
        </button>
        <button
          type="button"
          onClick={() => updateEnterpriseConfig({ showEdges: !showEdges })}
          className={`py-1 rounded font-bold border transition flex items-center justify-center gap-0.5 ${
            showEdges ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
        >
          <PenTool size={9} /> Edge
        </button>
      </div>

      {/* GitHub & Local GLB Enterprise Auto-Upgrade */}
      <div className="pt-1.5 border-t border-slate-800 space-y-1">
        <div className="flex items-center justify-between gap-1 text-[9.5px]">
          <button
            type="button"
            onClick={() => updateEnterpriseConfig({ autoUpgradeGlb: !autoUpgradeGlb })}
            className={`px-2 py-1 rounded font-bold border flex items-center gap-1 transition ${
              autoUpgradeGlb
                ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
            title="Otomatis upgrade pintu/jendela ke model .glb dari GitHub bila tersedia"
          >
            <Box size={10} /> GLB: {autoUpgradeGlb ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={handleSyncGlb}
            disabled={syncingGlb}
            className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1 transition disabled:opacity-60"
            title="Pindai public/models/* di GitHub roryrockinland/3D-PR4Y & public/enterprise/manifest.json"
          >
            <RefreshCw size={10} className={syncingGlb ? 'animate-spin' : ''} />
            <span>{syncingGlb ? 'Scanning...' : 'Sync GLB'}</span>
          </button>
        </div>
        {glbCatalog && (
          <div className="text-[8.5px] font-mono text-slate-400 leading-tight px-0.5">
            D:{glbCatalog.door?.length || 0} · W:{glbCatalog.window?.length || 0} · F:{glbCatalog.furniture?.length || 0} · S:{glbCatalog.sanitair?.length || 0} ({glbCatalog.repo})
          </div>
        )}
      </div>
    </div>
  );
}
