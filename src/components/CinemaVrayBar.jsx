import React, { useState } from 'react';
import {
  Sun, Sunset, Moon, Bone, Layers, Camera, Video, SlidersHorizontal,
  RotateCcw, Grid3X3, PenTool, X, Building2, Home, Palette,
  Activity, GitCommitHorizontal, Scissors, Eye, EyeOff
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { VRAY_FACADE_PRESETS } from '../engine/structureAnalytics';
import { saveAngleShotToPortal } from '../utils/portalCloudSync';
import { capture3dThumbDataUrl, render2dPlanThumbDataUrl } from '../utils/projectThumbnails';
import { recordViewportVideoWebm } from '../utils/turntableVideoExporter';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';

const MOODS = [
  { id: 'daylight', label: 'Daylight', icon: Sun, title: 'Cahaya studio siang netral (PR4Y Studio)' },
  { id: 'golden', label: 'Golden Hour', icon: Sunset, title: 'Cahaya sore keemasan hangat & bayangan diagonal panjang' },
  { id: 'blue_hour', label: 'Blue Hour', icon: Moon, title: 'Senja biru dramatis + lampu interior hangat otomatis' },
];

const FACADE_STYLES = [
  { id: 'original', label: 'Asli', dot: '#64748b' },
  { id: 'classic_ivory', label: 'Gading', dot: '#f3ede0' },
  { id: 'paris', label: 'Paris', dot: '#2e3a4a' },
  { id: 'monochrome', label: 'Monokrom', dot: '#9aa3b0' },
  { id: 'warm', label: 'Hangat', dot: '#6f3723' },
];

const STRUCT_VIEWS = [
  { id: 'concrete', label: 'Beton', icon: Building2 },
  { id: 'rebar', label: 'Pembesian', icon: Bone },
  { id: 'load_path', label: 'Aliran Beban', icon: GitCommitHorizontal },
  { id: 'ratio', label: 'Rasio', icon: Activity },
];

const STRUCT_CUTS = [
  { id: 'full', label: 'Utuh' },
  { id: 'longitudinal', label: 'Memanjang' },
  { id: 'transverse', label: 'Melintang' },
];

const CAM_PRESETS = [
  { id: 'aerial', label: 'Udara' },
  { id: 'front', label: 'Depan' },
  { id: 'side', label: 'Samping' },
  { id: 'top', label: 'Atas' },
];

/**
 * Unified floating Cinema V-Ray Studio Bar (visible ONLY when Cinema V-Ray mode is active).
 * Features Arsitektur | Struktur workspace switch, 3 moods, facade presets,
 * concrete/rebar/load-path/ratio modes, section cuts, quick camera presets, Tune popover, and Shot HD.
 */
export default function CinemaVrayBar() {
  const [tuneOpen, setTuneOpen] = useState(false);

  const isCinema = useBimStore(
    (s) =>
      s.renderQualityMode !== 'enterprise' &&
      (s.renderQualityMode === 'cinema_vray' || Boolean(s.realisticRenderEnabled))
  );
  const cinemaConfig = useBimStore((s) => s.cinemaConfig);
  const updateCinemaConfig = useBimStore((s) => s.updateCinemaConfig);
  const setCinemaMood = useBimStore((s) => s.setCinemaMood);
  const setVrayCameraPreset = useBimStore((s) => s.setVrayCameraPreset);
  const sectionCut = useBimStore((s) => s.sectionCut);
  const updateSectionCut = useBimStore((s) => s.updateSectionCut);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const projectName = useBimStore((s) => s.budgetConfig?.projectName || '3d-pr4y');

  if (!isCinema) return null;

  const workspaceMode = cinemaConfig?.workspaceMode || 'architecture';
  const mood = cinemaConfig?.mood || 'golden';
  const stylePreset = cinemaConfig?.stylePreset || 'original';
  const structureShell = cinemaConfig?.structureShell || 'transparent';
  const structureView = cinemaConfig?.structureView || 'concrete';
  const structureCut = cinemaConfig?.structureCut || 'full';
  const isExploded = Boolean(sectionCut?.enabled && sectionCut?.exploded);
  const showStudioGrid = cinemaConfig?.showStudioGrid !== false;
  const showEdges = Boolean(cinemaConfig?.showEdges);

  const toggleExploded = () => {
    const next = !isExploded;
    updateSectionCut({ enabled: next, exploded: next, explodeFactor: 0.65 });
  };

  const handleSelectFacade = (id) => {
    const preset = VRAY_FACADE_PRESETS[id];
    updateCinemaConfig({ stylePreset: id });
    if (preset?.mood) setCinemaMood(preset.mood);
    setStatusMessage(`Gaya Fasad V-Ray (Preview non-destruktif): ${preset?.label || id}`);
  };

  const handleResetTune = () => {
    setCinemaMood(mood);
    updateCinemaConfig({
      sunAzimuth: 0,
      showStudioGrid: true,
      showEdges: false,
      enableContactShadows: true,
      stylePreset: 'original',
    });
  };

  const handleShotHd = () => {
    try {
      const dataUrl =
        typeof window.__PR4Y_CAPTURE_VIEWPORT__ === 'function'
          ? window.__PR4Y_CAPTURE_VIEWPORT__()
          : document.querySelector('canvas')?.toDataURL('image/png');
      if (!dataUrl) {
        setStatusMessage('Tidak dapat menangkap gambar 3D. Pastikan tampilan 3D aktif.');
        return;
      }
      const slug = String(projectName).toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${slug}-vray-${workspaceMode}-${workspaceMode === 'structure' ? structureView : mood}.png`;
      a.click();
      const st = useBimStore.getState();
      const thumb2d = render2dPlanThumbDataUrl(st.elements);
      saveAngleShotToPortal(st, dataUrl, `V-Ray Shot HD (${workspaceMode === 'structure' ? structureView : mood})`, thumb2d)
        .then((res) => {
          if (res?.ok) {
            setStatusMessage(`Shot HD tersimpan & tersync ke Dashboard Portal!`);
          } else {
            setStatusMessage(`Shot HD tersimpan: ${a.download}`);
          }
        })
        .catch(() => {
          setStatusMessage(`Shot HD tersimpan: ${a.download}`);
        });
    } catch {
      setStatusMessage('Gagal menyimpan screenshot Cinema V-Ray.');
    }
  };

  const handleRecordVideo = async () => {
    const st = useBimStore.getState();
    setStatusMessage('Merender video preview (.webm) 4.5 detik...');
    try {
      const isProMode = getEditionEntitlements(st.licenseInfo).proActive;
      await recordViewportVideoWebm({
        captureDataUrlFn: () => capture3dThumbDataUrl(),
        durationMs: 4500,
        projectName: st.budgetConfig?.projectName || '3D-PR4Y V-Ray',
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
        className="flex-1 accent-amber-400 h-1.5 cursor-pointer min-w-0"
      />
      <span className="w-9 text-right font-mono text-amber-200 shrink-0">{display}</span>
    </label>
  );

  return (
    <div className="mt-2 pt-2 border-t border-amber-400/35 space-y-2 text-[10.5px]">
      {/* Header mini + Arsitektur / Struktur switch */}
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
          <Sun size={11} /> Cinema V-Ray
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleShotHd}
            title="Simpan foto bersih Cinema V-Ray (.png) & sync ke Portal"
            className="px-2 py-0.5 rounded-lg font-black text-[9.5px] flex items-center gap-1 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow transition"
          >
            <Camera size={10} /> Shot HD
          </button>
          <button
            type="button"
            onClick={handleRecordVideo}
            title="Rekam & download video preview (.webm) langsung dari tampilan 3D saat ini"
            className="px-2 py-0.5 rounded-lg font-black text-[9.5px] flex items-center gap-1 bg-slate-800 hover:bg-violet-600 border border-violet-400/50 text-violet-200 hover:text-white shadow transition"
          >
            <Video size={10} /> Video
          </button>
        </div>
      </div>

      {/* Mode Switch: Arsitektur | Struktur */}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950/90 border border-slate-700/80 p-0.5 text-[10px]">
        <button
          type="button"
          onClick={() => updateCinemaConfig({ workspaceMode: 'architecture', structureCut: 'full' })}
          className={`py-1 rounded-md font-bold flex items-center justify-center gap-1 transition ${
            workspaceMode === 'architecture'
              ? 'bg-white text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Home size={11} /> Arsitektur
        </button>
        <button
          type="button"
          onClick={() => updateCinemaConfig({ workspaceMode: 'structure' })}
          className={`py-1 rounded-md font-bold flex items-center justify-center gap-1 transition ${
            workspaceMode === 'structure'
              ? 'bg-cyan-400 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Building2 size={11} /> Struktur
        </button>
      </div>

      {/* Quick Camera Presets */}
      <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-slate-950/75 border border-slate-800 p-0.5 text-[9.5px]">
        {CAM_PRESETS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setVrayCameraPreset(c.id)}
            className="py-0.5 rounded font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition"
            title={`Kamera ${c.label}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {workspaceMode === 'architecture' ? (
        <div className="space-y-1.5">
          {/* 3 Mood Lighting */}
          <div className="grid grid-cols-3 gap-1 text-[9.5px]">
            {MOODS.map((m) => {
              const Icon = m.icon;
              const active = mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCinemaMood(m.id)}
                  title={m.title}
                  className={`py-1 px-1 rounded-lg font-bold flex items-center justify-center gap-1 transition ${
                    active
                      ? m.id === 'blue_hour'
                        ? 'bg-indigo-600 text-white shadow'
                        : m.id === 'golden'
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'bg-sky-500 text-slate-950 shadow'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon size={10} />
                  <span>{m.id === 'golden' ? 'Golden' : m.id === 'blue_hour' ? 'Blue' : 'Day'}</span>
                </button>
              );
            })}
          </div>

          {/* Non-destructive Facade Style Presets */}
          <div className="space-y-1">
            <div className="text-[9.5px] text-slate-400 font-semibold flex items-center gap-1">
              <Palette size={10} /> Gaya Fasad (Preview)
            </div>
            <div className="grid grid-cols-5 gap-0.5 text-[9px]">
              {FACADE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectFacade(st.id)}
                  title={`Preview gaya fasad: ${st.label} (tidak mengubah RAB/file proyek)`}
                  className={`py-1 px-0.5 rounded font-bold flex flex-col items-center gap-0.5 border transition ${
                    stylePreset === st.id
                      ? 'bg-amber-400/20 border-amber-400/70 text-amber-100'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full border border-black/40" style={{ backgroundColor: st.dot }} />
                  <span className="truncate w-full text-center">{st.label === 'Monokrom' ? 'Mono' : st.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Exploded & Tune toggles */}
          <div className="grid grid-cols-2 gap-1 text-[10px]">
            <button
              type="button"
              onClick={toggleExploded}
              title="Pecah vertikal per zona lantai dengan leader-line callout"
              className={`py-1 rounded-lg font-bold flex items-center justify-center gap-1 border transition ${
                isExploded
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow'
                  : 'bg-slate-800/80 border-slate-700 text-emerald-200 hover:bg-slate-700'
              }`}
            >
              <Layers size={11} /> Exploded
            </button>
            <button
              type="button"
              onClick={() => setTuneOpen((v) => !v)}
              title="Pengaturan live V-Ray: Exposure, Sudut Matahari, AO, Bloom, Fog, Grid & Outline"
              className={`py-1 rounded-lg font-bold flex items-center justify-center gap-1 border transition ${
                tuneOpen
                  ? 'bg-violet-500 border-violet-400 text-white shadow'
                  : 'bg-slate-800/80 border-slate-700 text-violet-200 hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal size={11} /> Tune
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          {/* Kulit Arsitektur: Transparan | Sembunyi */}
          <div className="grid grid-cols-2 gap-1 bg-slate-950/75 border border-slate-800 rounded-lg p-0.5 text-[9.5px]">
            <button
              type="button"
              onClick={() => updateCinemaConfig({ structureShell: 'transparent' })}
              className={`py-1 rounded font-bold flex items-center justify-center gap-1 transition ${
                structureShell === 'transparent' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye size={10} /> Transparan
            </button>
            <button
              type="button"
              onClick={() => updateCinemaConfig({ structureShell: 'hidden' })}
              className={`py-1 rounded font-bold flex items-center justify-center gap-1 transition ${
                structureShell === 'hidden' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <EyeOff size={10} /> Sembunyi
            </button>
          </div>

          {/* Tampilan Struktur: Beton | Pembesian | Aliran Beban | Rasio */}
          <div className="grid grid-cols-2 gap-1 text-[9.5px]">
            {STRUCT_VIEWS.map((sv) => {
              const Icon = sv.icon;
              const active = structureView === sv.id;
              return (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => updateCinemaConfig({ structureView: sv.id })}
                  className={`py-1 px-1.5 rounded-lg font-bold flex items-center justify-center gap-1 transition ${
                    active
                      ? sv.id === 'ratio'
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : sv.id === 'load_path'
                        ? 'bg-sky-500 text-slate-950 shadow'
                        : 'bg-cyan-400 text-slate-950 shadow'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon size={10} />
                  <span>{sv.label}</span>
                </button>
              );
            })}
          </div>

          {/* Potong: Utuh | Memanjang | Melintang */}
          <div className="flex items-center gap-0.5 bg-slate-950/75 border border-slate-800 rounded-lg p-0.5 text-[9.5px]">
            <Scissors size={10} className="text-slate-400 ml-1 mr-0.5 shrink-0" />
            {STRUCT_CUTS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => updateCinemaConfig({ structureCut: sc.id })}
                className={`flex-1 py-0.5 rounded font-bold transition ${
                  structureCut === sc.id ? 'bg-cyan-500/30 border border-cyan-400/60 text-cyan-100' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Inline Tune Section (tidak menutupi canvas maupun Tool Dock!) */}
      {tuneOpen && workspaceMode === 'architecture' && (
        <div className="rounded-xl bg-slate-950/85 border border-violet-400/35 p-2 space-y-1.5 text-slate-200">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1">
            <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
              <SlidersHorizontal size={10} /> Tune Live
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleResetTune}
                title="Reset preset mood saat ini"
                className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <RotateCcw size={10} />
              </button>
              <button
                type="button"
                onClick={() => setTuneOpen(false)}
                className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X size={10} />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            {sliderRow('Exposure', Number(cinemaConfig?.exposure ?? 0.90), 0.55, 1.35, 0.02, (v) => updateCinemaConfig({ exposure: v }), Number(cinemaConfig?.exposure ?? 0.90).toFixed(2))}
            {sliderRow('Sun Angle', Number(cinemaConfig?.sunAzimuth ?? 0), -180, 180, 5, (v) => updateCinemaConfig({ sunAzimuth: v }), `${Math.round(Number(cinemaConfig?.sunAzimuth ?? 0))}°`)}
            {sliderRow('AO', Number(cinemaConfig?.aoStrength ?? 0.65), 0, 1.2, 0.04, (v) => updateCinemaConfig({ aoStrength: v, enableAo: v > 0.01 }), Number(cinemaConfig?.aoStrength ?? 0.65).toFixed(2))}
            {sliderRow('Bloom', Number(cinemaConfig?.bloomStrength ?? 0.12), 0, 0.65, 0.02, (v) => updateCinemaConfig({ bloomStrength: v, enableBloom: v > 0.01 }), Number(cinemaConfig?.bloomStrength ?? 0.12).toFixed(2))}
            {sliderRow('Fog', Number(cinemaConfig?.fogDensity ?? 0.005), 0, 0.024, 0.001, (v) => updateCinemaConfig({ fogDensity: v }), (Number(cinemaConfig?.fogDensity ?? 0.005) * 1000).toFixed(1))}
          </div>

          <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-800 text-[9.5px]">
            <button
              type="button"
              onClick={() => updateCinemaConfig({ showStudioGrid: !showStudioGrid })}
              className={`py-1 px-1.5 rounded font-bold flex items-center justify-center gap-1 border transition ${
                showStudioGrid
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Grid3X3 size={10} /> Grid: {showStudioGrid ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => updateCinemaConfig({ showEdges: !showEdges })}
              className={`py-1 px-1.5 rounded font-bold flex items-center justify-center gap-1 border transition ${
                showEdges
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <PenTool size={10} /> Outline: {showEdges ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
