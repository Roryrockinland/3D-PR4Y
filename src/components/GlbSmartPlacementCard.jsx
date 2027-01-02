import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, CornerDownRight, Magnet, Tv } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  TV_INCH_PRESETS,
  classifyGlbRole,
  computeGravityDropY,
  computeTvDimensionsFromInch,
  findNearestWallSnap,
  findWallAndCornerMagnet,
  findWallTvMount,
} from '../utils/glbSmartPlacement';

/**
 * Compact smart-placement & gravity drop card for imported GLB models.
 * - Detects likely role (Pintu / Jendela / TV Dinding / Furnitur / Plafon / Prop)
 * - Drops cleanly onto floor/slab/table below (gravity)
 * - Snaps doors/windows centered onto the nearest wall axis
 * - Snaps furniture/appliances flush against a wall or corner with zero overlap
 * - Mounts TV GLBs flat against a wall with adjustable height & 16:9 inch sizing
 */
export default function GlbSmartPlacementCard({ element, updateElement }) {
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const [feedback, setFeedback] = useState('');
  const [showTvTools, setShowTvTools] = useState(false);

  const roleInfo = useMemo(
    () =>
      classifyGlbRole(
        element?.name || element?.glbSource || element?.customGlbName || '',
        element?.dimensions
      ),
    [element?.name, element?.glbSource, element?.customGlbName, element?.dimensions]
  );

  const isTvRole = roleInfo.role === 'wall_tv';
  const tvInch = useMemo(() => {
    if (Number(element?.tvInch) > 0) return Number(element.tvInch);
    const [w = 1.22, h = 0.69] = element?.dimensions || [1.22, 0.69, 0.055];
    const diagM = Math.hypot(w, h);
    const est = Math.round(diagM / 0.0254);
    return Math.max(24, Math.min(100, est || 55));
  }, [element?.tvInch, element?.dimensions]);

  const tvHeight = useMemo(() => {
    if (Number(element?.tvMountHeight) > 0) return Number(element.tvMountHeight);
    const level = (levels || []).find((l) => l.id === element?.levelId) || levels?.[0];
    const baseY = Number(level?.elevation) || 0;
    const rel = Number(element?.position?.[1] || 1.25) - baseY;
    return Number(Math.max(0.4, Math.min(2.6, rel > 0.2 ? rel : 1.25)).toFixed(2));
  }, [element?.tvMountHeight, element?.position, element?.levelId, levels]);

  if (!element) return null;

  const flash = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((cur) => (cur === msg ? '' : cur)), 2800);
  };

  const handleGravityDrop = () => {
    const nextY = computeGravityDropY(element, elements, levels);
    const [x = 0, , z = 0] = element.position || [0, 0, 0];
    updateElement(element.id, { position: [x, nextY, z] });
    flash(`Mendarat di Y = ${nextY.toFixed(2)} m`);
  };

  const handleSnapWall = () => {
    const snap = findNearestWallSnap(element, elements, levels, 3.0);
    if (!snap) {
      flash('Tidak ada tembok dalam radius 3 m.');
      return;
    }
    const curRot = element.rotation || [0, 0, 0];
    updateElement(element.id, {
      position: snap.position,
      rotation: [curRot[0] || 0, snap.rotationY, curRot[2] || 0],
      hostWallId: snap.wallId,
      glbOffsetZ: 0,
    });
    flash(`Snap ke ${snap.wallName} (tebal ${(snap.wallThickness * 100).toFixed(0)} cm)`);
  };

  const handleMagnetWallCorner = () => {
    const res = findWallAndCornerMagnet(element, elements, levels, 3.0);
    if (!res) {
      flash('Tidak ada tembok dalam radius 3 m.');
      return;
    }
    const curRot = element.rotation || [0, 0, 0];
    updateElement(element.id, {
      position: res.position,
      rotation: [curRot[0] || 0, res.rotationY, curRot[2] || 0],
      hostWallId: res.wallId,
    });
    flash(
      res.mode === 'corner'
        ? `Magnet sudut: ${res.wallName} (tanpa overlap)`
        : `Magnet lantai + tembok: ${res.wallName}`
    );
  };

  const applyTvMount = (nextInch, nextHeight) => {
    const inchVal = Number(nextInch) || tvInch;
    const heightVal = Number(nextHeight) || tvHeight;
    const mount = findWallTvMount(element, elements, levels, {
      mountHeight: heightVal,
      inch: inchVal,
      maxDist: 3.5,
    });
    if (mount) {
      const curRot = element.rotation || [0, 0, 0];
      updateElement(element.id, {
        position: mount.position,
        rotation: [curRot[0] || 0, mount.rotationY, curRot[2] || 0],
        dimensions: mount.dimensions,
        hostWallId: mount.wallId,
        tvInch: inchVal,
        tvMountHeight: mount.mountHeight,
      });
      flash(`TV ${inchVal}" menempel di ${mount.wallName} (T: ${mount.mountHeight.toFixed(2)} m)`);
      return;
    }
    // Fallback if no wall nearby: resize and update height in place
    const dims = computeTvDimensionsFromInch(inchVal, element?.dimensions?.[2] || 0.055);
    const level = (levels || []).find((l) => l.id === element?.levelId) || levels?.[0];
    const baseY = Number(level?.elevation) || 0;
    const [x = 0, , z = 0] = element.position || [0, 0, 0];
    updateElement(element.id, {
      dimensions: dims,
      position: [x, Number((baseY + heightVal).toFixed(3)), z],
      tvInch: inchVal,
      tvMountHeight: heightVal,
    });
    flash(`TV diset ${inchVal}" (${dims[0].toFixed(2)} × ${dims[1].toFixed(2)} m)`);
  };

  const tvPanelOpen = isTvRole || showTvTools;

  return (
    <div className="p-2.5 rounded-lg bg-sky-950/40 border border-sky-500/35 space-y-2 text-[10.5px]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold uppercase tracking-wide text-sky-300 text-[10px]">
          Penempatan Pintar
        </span>
        <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[9.5px] font-semibold">
          {roleInfo.label}
        </span>
      </div>

      <div className="text-[9.5px] text-slate-400 leading-snug">
        {roleInfo.hint}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleGravityDrop}
          className="flex items-center justify-center gap-1 py-1.5 rounded-md bg-emerald-600/80 hover:bg-emerald-500 border border-emerald-400/70 text-white font-semibold text-[10px] transition"
          title="Turunkan objek tepat ke permukaan lantai/meja di bawahnya"
        >
          <ArrowDownToLine size={12} />
          Gravitasi Drop
        </button>
        <button
          type="button"
          onClick={handleSnapWall}
          className="flex items-center justify-center gap-1 py-1.5 rounded-md bg-sky-600/80 hover:bg-sky-500 border border-sky-400/70 text-white font-semibold text-[10px] transition"
          title="Selaraskan pintu/jendela GLB tepat di tengah tembok terdekat"
        >
          <Magnet size={12} />
          Snap Tembok
        </button>
      </div>

      <button
        type="button"
        onClick={handleMagnetWallCorner}
        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-violet-600/80 hover:bg-violet-500 border border-violet-400/70 text-white font-semibold text-[10px] transition"
        title="Tempelkan furnitur/alat di lantai dan rata dinding atau sudut tanpa overlap"
      >
        <CornerDownRight size={12} />
        Magnet Lantai + Tembok / Sudut
      </button>

      {!isTvRole && (
        <button
          type="button"
          onClick={() => setShowTvTools((v) => !v)}
          className="w-full flex items-center justify-center gap-1 py-1 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-600/70 text-slate-300 text-[9.5px] font-medium transition"
        >
          <Tv size={11} />
          {showTvTools ? 'Sembunyikan Kontrol TV Dinding' : 'Mode TV Dinding (Inch & Tinggi)'}
        </button>
      )}

      {tvPanelOpen && (
        <div className="pt-2 border-t border-sky-500/25 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 font-bold text-cyan-300 text-[10px]">
              <Tv size={12} /> TV Tempel Tembok
            </span>
            <button
              type="button"
              onClick={() => applyTvMount(tvInch, tvHeight)}
              className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[9.5px]"
            >
              Tempel TV
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[9.5px] text-slate-300">
              <span>Tinggi Pasang</span>
              <span className="font-mono text-cyan-300">{tvHeight.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={2.4}
              step={0.05}
              value={tvHeight}
              onChange={(e) => applyTvMount(tvInch, parseFloat(e.target.value))}
              className="w-full accent-cyan-400 h-1.5"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[9.5px] text-slate-300">
              <span>Ukuran Layar (16:9)</span>
              <span className="font-mono text-cyan-300">{tvInch}&quot;</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {TV_INCH_PRESETS.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => applyTvMount(sz, tvHeight)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition ${
                    tvInch === sz
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-800/80 text-slate-300 border-slate-600 hover:border-cyan-400'
                  }`}
                >
                  {sz}&quot;
                </button>
              ))}
            </div>
            <input
              type="range"
              min={24}
              max={100}
              step={1}
              value={tvInch}
              onChange={(e) => applyTvMount(parseInt(e.target.value, 10), tvHeight)}
              className="w-full accent-cyan-400 h-1.5"
            />
          </div>
        </div>
      )}

      {feedback && (
        <div className="text-[9.5px] text-emerald-300 font-medium">{feedback}</div>
      )}
    </div>
  );
}
