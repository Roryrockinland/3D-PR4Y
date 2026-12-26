import React from 'react';
import { Sky } from '@react-three/drei';
import { Sun, Compass, X } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { GRAPHICS_QUALITY_PRESETS } from './GraphicsQualitySelector';

export function computeSunVector(hour = 12, northDeg = 0) {
  const clampedHour = Math.max(6, Math.min(18, Number(hour) || 12));
  const elevAngle = ((clampedHour - 6) / 12) * Math.PI; // 0 at 06:00, PI/2 at 12:00, PI at 18:00
  const azimuthRad = ((Number(northDeg) || 0) * Math.PI) / 180;
  const radius = 38;
  const y = Math.max(2.5, Math.sin(elevAngle) * radius);
  const horiz = Math.cos(elevAngle) * radius;
  const x = horiz * Math.cos(azimuthRad) - 10 * Math.sin(azimuthRad);
  const z = horiz * Math.sin(azimuthRad) + 10 * Math.cos(azimuthRad);
  return [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];
}

/**
 * Rig 3D Matahari & <Sky /> dari @react-three/drei — dipasang di dalam <Canvas> Viewport3D.
 */
export function SunPathRig3D() {
  const sunPath = useBimStore((s) => s.sunPath);
  const graphicsQuality = useBimStore((s) => s.graphicsQuality || 'medium');
  const renderQualityMode = useBimStore((s) => s.renderQualityMode || 'standard');
  // In V-Ray & Enterprise, their native high-grade sun/sky/shadow rigs read sunPath directly
  // (avoids duplicate shadow lights & washed-out double Sky domes).
  if (!sunPath?.enabled || renderQualityMode === 'cinema_vray' || renderQualityMode === 'enterprise') return null;

  const qualitySpec = GRAPHICS_QUALITY_PRESETS[graphicsQuality] || GRAPHICS_QUALITY_PRESETS.medium;
  const sunPos = computeSunVector(sunPath.hour, sunPath.northDeg);
  const isGolden = sunPath.hour <= 8 || sunPath.hour >= 16;

  return (
    <group>
      <Sky
        distance={450000}
        sunPosition={sunPos}
        inclination={0.49}
        azimuth={0.25}
        turbidity={isGolden ? 8 : 3.5}
        rayleigh={isGolden ? 2.4 : 0.9}
      />
      <directionalLight
        position={sunPos}
        intensity={isGolden ? 1.85 : 2.15}
        color={isGolden ? '#fdba74' : '#fffbeb'}
        castShadow={qualitySpec.shadows}
        shadow-mapSize-width={qualitySpec.shadowMapSize || 1024}
        shadow-mapSize-height={qualitySpec.shadowMapSize || 1024}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0003}
      />
    </group>
  );
}

function formatHourClock(h) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
}

export default function SunPathController() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.sunPathHud));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const sunPath = useBimStore((s) => s.sunPath || { enabled: false, hour: 12, northDeg: 0 });
  const updateSunPath = useBimStore((s) => s.updateSunPath);
  const updateEnvironmentConfig = useBimStore((s) => s.updateEnvironmentConfig);

  const applySun = (patch) => {
    updateSunPath(patch);
    if (patch.hour !== undefined) {
      const h = Number(patch.hour);
      const preset = h < 9.5 ? 'morning' : h < 15.5 ? 'noon' : h < 18.8 ? 'evening' : 'night';
      updateEnvironmentConfig({ sunHour: h, timePreset: preset, autoCycle: false });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed top-16 left-4 z-50 w-72 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-amber-500/60 shadow-2xl p-3.5 space-y-3 text-xs"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <span className="font-black text-amber-300 flex items-center gap-1.5">
          <Sun size={15} /> Simulasi Matahari (Sun Path)
        </span>
        <button onClick={() => setCommercialModal('sunPathHud', false)} className="text-slate-400 hover:text-white">
          <X size={14} />
        </button>
      </div>

      <label className="flex items-center justify-between cursor-pointer text-slate-200 font-semibold">
        <span>Aktifkan Langit &amp; Matahari Real-Time</span>
        <input
          type="checkbox"
          checked={Boolean(sunPath.enabled)}
          onChange={(e) => applySun({ enabled: e.target.checked })}
          className="accent-amber-400"
        />
      </label>

      <div className="grid grid-cols-3 gap-1 text-[10.5px]">
        {[
          { label: 'Pagi 07:30', h: 7.5 },
          { label: 'Siang 12:00', h: 12.0 },
          { label: 'Sore 16:30', h: 16.5 },
        ].map((pr) => (
          <button
            key={pr.label}
            onClick={() => applySun({ enabled: true, hour: pr.h })}
            className={
              'py-1.5 rounded-lg font-bold border transition ' +
              (Math.abs((sunPath.hour ?? 12) - pr.h) < 0.25
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800')
            }
          >
            {pr.label}
          </button>
        ))}
      </div>

      <div>
        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
          <span>Jam Matahari (06:00–18:00)</span>
          <span className="font-mono font-bold text-amber-300">{formatHourClock(sunPath.hour ?? 12)}</span>
        </div>
        <input
          type="range"
          min="6"
          max="18"
          step="0.25"
          value={sunPath.hour ?? 12}
          onChange={(e) => applySun({ enabled: true, hour: parseFloat(e.target.value) })}
          className="w-full accent-amber-400"
        />
      </div>

      <div>
        <div className="flex justify-between text-[11px] text-slate-300 mb-1">
          <span className="flex items-center gap-1"><Compass size={11} className="text-sky-400" /> Arah Utara (Azimuth)</span>
          <span className="font-mono font-bold text-sky-300">{Math.round(sunPath.northDeg ?? 0)}°</span>
        </div>
        <input
          type="range"
          min="0"
          max="360"
          step="5"
          value={sunPath.northDeg ?? 0}
          onChange={(e) => applySun({ enabled: true, northDeg: parseInt(e.target.value, 10) })}
          className="w-full accent-sky-400"
        />
      </div>
    </div>
  );
}
