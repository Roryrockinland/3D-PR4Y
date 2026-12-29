import React, { useMemo, useRef, useState } from 'react';
import { Compass, MapPin, RotateCcw, Undo2, PenTool, Route } from 'lucide-react';
import {
  LAND_SHAPE_PRESETS,
  ROAD_SIDE_OPTIONS,
  buildLandPolygonPoints,
  buildRoadStrips,
  computeEdgeLengths,
  computeLandBounds,
  computePolygonAreaM2,
} from '../engine/siteLandEngine';

/**
 * Interactive 2D Land Shape & Road Blueprint Editor
 * Placed OUTSIDE and ABOVE the Starter Template section inside NewProjectModal.
 */
export default function LandBlueprintEditor({
  siteConfig,
  onChange,
  buildingLength = 8,
  buildingWidth = 6,
}) {
  const svgRef = useRef(null);
  const [dragIdx, setDragIdx] = useState(null);

  const pts = useMemo(() => {
    if (Array.isArray(siteConfig.points) && siteConfig.points.length >= 3) {
      return siteConfig.points;
    }
    return buildLandPolygonPoints(siteConfig);
  }, [siteConfig]);

  const areaM2 = useMemo(() => computePolygonAreaM2(pts), [pts]);
  const edges = useMemo(() => computeEdgeLengths(pts), [pts]);
  const bounds = useMemo(() => computeLandBounds(pts), [pts]);
  const roads = useMemo(() => buildRoadStrips({ ...siteConfig, points: pts }), [siteConfig, pts]);

  const bldgArea = Number((buildingLength * buildingWidth).toFixed(1));
  const kdbPct = areaM2 > 0 ? Math.min(999, Number(((bldgArea / areaM2) * 100).toFixed(1))) : 0;

  // Viewport framing (auto-fit land + roads + comfortable margin)
  const frame = useMemo(() => {
    let minX = bounds.minX;
    let maxX = bounds.maxX;
    let minZ = bounds.minZ;
    let maxZ = bounds.maxZ;
    for (const r of roads) {
      minX = Math.min(minX, r.x - r.w / 2);
      maxX = Math.max(maxX, r.x + r.w / 2);
      minZ = Math.min(minZ, r.z - r.d / 2);
      maxZ = Math.max(maxZ, r.z + r.d / 2);
    }
    const pad = 2.8;
    const spanX = Math.max(12, maxX - minX + pad * 2);
    const spanZ = Math.max(12, maxZ - minZ + pad * 2);
    const svgW = 360;
    const svgH = 228;
    const scale = Math.min((svgW - 24) / spanX, (svgH - 24) / spanZ);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    return {
      svgW,
      svgH,
      scale,
      cx,
      cz,
      toX: (wx) => svgW / 2 + (wx - cx) * scale,
      toY: (wz) => svgH / 2 + (wz - cz) * scale,
      toWorld: (clientX, clientY) => {
        const rect = svgRef.current?.getBoundingClientRect();
        if (!rect) return { x: 0, z: 0 };
        const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * svgW;
        const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * svgH;
        const wx = cx + (sx - svgW / 2) / scale;
        const wz = cz + (sy - svgH / 2) / scale;
        return {
          x: Number((Math.round(wx * 2) / 2).toFixed(2)),
          z: Number((Math.round(wz * 2) / 2).toFixed(2)),
        };
      },
    };
  }, [bounds, roads]);

  const updateSite = (patch) => {
    const next = { ...siteConfig, ...patch };
    const nextPts =
      patch.points !== undefined
        ? patch.points
        : buildLandPolygonPoints({
            shape: next.shape,
            widthM: next.widthM,
            depthM: next.depthM,
            backWidthRatio: next.backWidthRatio,
            customPoints: next.points,
          });
    onChange({
      ...next,
      points: nextPts,
      areaM2: computePolygonAreaM2(nextPts),
    });
  };

  const handleShapeSelect = (shapeId) => {
    if (shapeId === 'custom') {
      // Seed custom polygon from current preset shape so user can tweak or add vertices immediately
      onChange({
        ...siteConfig,
        shape: 'custom',
        points: pts.map((p) => ({ ...p })),
        areaM2: computePolygonAreaM2(pts),
      });
      return;
    }
    const nextPts = buildLandPolygonPoints({
      shape: shapeId,
      widthM: siteConfig.widthM,
      depthM: siteConfig.depthM,
      backWidthRatio: siteConfig.backWidthRatio,
    });
    onChange({
      ...siteConfig,
      shape: shapeId,
      points: nextPts,
      areaM2: computePolygonAreaM2(nextPts),
    });
  };

  const handleCanvasClick = (e) => {
    if (siteConfig.shape !== 'custom' || dragIdx !== null) return;
    if (e.target.dataset?.role === 'vertex') return;
    const pt = frame.toWorld(e.clientX, e.clientY);
    const nextPts = [...pts, pt];
    onChange({
      ...siteConfig,
      shape: 'custom',
      points: nextPts,
      areaM2: computePolygonAreaM2(nextPts),
    });
  };

  const handlePointerMove = (e) => {
    if (dragIdx === null) return;
    const pt = frame.toWorld(e.clientX, e.clientY);
    const nextPts = pts.map((p, idx) => (idx === dragIdx ? pt : p));
    const nb = computeLandBounds(nextPts);
    onChange({
      ...siteConfig,
      shape: 'custom',
      widthM: nb.widthM,
      depthM: nb.depthM,
      points: nextPts,
      areaM2: computePolygonAreaM2(nextPts),
    });
  };

  const handleUndoVertex = () => {
    if (pts.length <= 3) return;
    const nextPts = pts.slice(0, -1);
    onChange({ ...siteConfig, shape: 'custom', points: nextPts, areaM2: computePolygonAreaM2(nextPts) });
  };

  const handleResetRect = () => {
    const nextPts = buildLandPolygonPoints({
      shape: 'rect',
      widthM: siteConfig.widthM || 12,
      depthM: siteConfig.depthM || 15,
    });
    onChange({ ...siteConfig, shape: 'rect', points: nextPts, areaM2: computePolygonAreaM2(nextPts) });
  };

  const polyStr = pts.map((p) => `${frame.toX(p.x).toFixed(1)},${frame.toY(p.z).toFixed(1)}`).join(' ');
  const bldgLeft = frame.toX(-buildingLength / 2);
  const bldgTop = frame.toY(-buildingWidth / 2);
  const bldgPxW = Math.max(12, buildingLength * frame.scale);
  const bldgPxH = Math.max(12, buildingWidth * frame.scale);

  return (
    <div className="p-4 rounded-xl bg-slate-950/90 border border-emerald-500/55 space-y-3 shadow-lg">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin size={15} className="text-emerald-400" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Blueprint Tanah / Kavling &amp; Letak Jalan (2D)
            </div>
            <div className="text-[10px] text-slate-400">
              Atur bentuk lahan &amp; posisi jalan sebelum memilih template bangunan — tampil otomatis di 2D, 3D &amp; Site Plan A3.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/60 text-[10.5px] font-mono font-bold text-emerald-200">
            Luas: {areaM2.toFixed(1)} m²
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border text-[10.5px] font-mono font-bold ${
              kdbPct > 85
                ? 'bg-rose-950 border-rose-500/70 text-rose-200'
                : 'bg-sky-950 border-sky-500/60 text-sky-200'
            }`}
            title="Perkiraan Koefisien Dasar Bangunan (Footprint / Luas Tanah)"
          >
            KDB ~{kdbPct}%
          </span>
        </div>
      </div>

      {/* Main 2-column layout: Controls | Interactive 2D Blueprint */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
        {/* Left: Shape, Size & Road controls */}
        <div className="md:col-span-5 space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2.5">
            {/* Bentuk Tanah */}
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-300 block mb-1">
                Bentuk Tanah
              </label>
              <div className="grid grid-cols-2 gap-1">
                {LAND_SHAPE_PRESETS.map((sh) => {
                  const active = siteConfig.shape === sh.id;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => handleShapeSelect(sh.id)}
                      className={`py-1.5 px-2 rounded-lg border text-[10.5px] font-bold transition flex items-center justify-center gap-1 ${
                        active
                          ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100 shadow-sm'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {sh.id === 'custom' && <PenTool size={11} />}
                      <span>{sh.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ukuran Tanah */}
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-semibold text-cyan-300 block">
                Lebar Tanah (m)
                <input
                  type="number"
                  min={4}
                  max={120}
                  step={0.5}
                  value={siteConfig.widthM}
                  onChange={(e) => updateSite({ widthM: Math.max(4, Math.min(120, Number(e.target.value) || 12)) })}
                  className="mt-0.5 w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-white focus:outline-none"
                />
              </label>
              <label className="text-[10px] font-semibold text-emerald-300 block">
                Panjang Tanah (m)
                <input
                  type="number"
                  min={4}
                  max={120}
                  step={0.5}
                  value={siteConfig.depthM}
                  onChange={(e) => updateSite({ depthM: Math.max(4, Math.min(120, Number(e.target.value) || 15)) })}
                  className="mt-0.5 w-full bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-white focus:outline-none"
                />
              </label>
            </div>

            {siteConfig.shape === 'trapezoid' && (
              <label className="text-[10px] font-semibold text-amber-200 block">
                Rasio Lebar Belakang: {Math.round((siteConfig.backWidthRatio || 0.78) * 100)}%
                <input
                  type="range"
                  min={0.4}
                  max={1.35}
                  step={0.02}
                  value={siteConfig.backWidthRatio || 0.78}
                  onChange={(e) => updateSite({ backWidthRatio: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </label>
            )}

            {/* Letak & Lebar Jalan */}
            <div className="grid grid-cols-12 gap-2 items-end">
              <label className="col-span-8 text-[10px] font-bold uppercase text-amber-300 block">
                <span className="flex items-center gap-1 mb-0.5">
                  <Route size={11} /> Letak Jalan
                </span>
                <select
                  value={siteConfig.roadSide || 'south'}
                  onChange={(e) => updateSite({ roadSide: e.target.value })}
                  className="w-full bg-slate-900 border border-amber-500/45 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-amber-100 focus:outline-none focus:border-amber-400"
                >
                  {ROAD_SIDE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-4 text-[10px] font-semibold text-slate-300 block">
                Lebar Jln (m)
                <input
                  type="number"
                  min={2.5}
                  max={20}
                  step={0.5}
                  value={siteConfig.roadWidthM}
                  onChange={(e) => updateSite({ roadWidthM: Math.max(2.5, Math.min(20, Number(e.target.value) || 5)) })}
                  className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold text-white focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Toggle & custom drawing actions */}
          <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <label className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={siteConfig.showInViewport !== false}
                onChange={(e) => onChange({ ...siteConfig, showInViewport: e.target.checked })}
                className="accent-emerald-400"
              />
              <span>Tampil di 2D &amp; 3D</span>
            </label>
            <div className="flex items-center gap-1">
              {siteConfig.shape === 'custom' && (
                <button
                  type="button"
                  onClick={handleUndoVertex}
                  disabled={pts.length <= 3}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-[10px] font-bold text-slate-200 flex items-center gap-1"
                >
                  <Undo2 size={10} /> Titik
                </button>
              )}
              <button
                type="button"
                onClick={handleResetRect}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center gap-1"
              >
                <RotateCcw size={10} /> Reset
              </button>
            </div>
          </div>
        </div>

        {/* Right: Interactive 2D Blueprint SVG Canvas */}
        <div className="md:col-span-7 flex flex-col rounded-xl bg-[#071222] border border-cyan-500/40 overflow-hidden">
          <div className="px-2.5 py-1 bg-[#0b1b32] border-b border-cyan-900/60 flex items-center justify-between text-[9.5px]">
            <span className="font-mono font-bold text-cyan-300">
              BLUEPRINT 2D ({pts.length} titik • snap 0.5m)
            </span>
            <span className="flex items-center gap-1 text-slate-300 font-semibold">
              <Compass size={11} className="text-amber-300" /> U (Atas)
            </span>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${frame.svgW} ${frame.svgH}`}
            className="w-full h-52 sm:h-56 block select-none"
            style={{ cursor: siteConfig.shape === 'custom' ? 'crosshair' : 'default' }}
            onClick={handleCanvasClick}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDragIdx(null)}
            onPointerLeave={() => setDragIdx(null)}
          >
            <defs>
              <pattern id="bpGridSmall" width="14" height="14" patternUnits="userSpaceOnUse">
                <path d="M 14 0 L 0 0 0 14" fill="none" stroke="#132944" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bpGridSmall)" />

            {/* Roads */}
            {roads.map((r) => {
              const rx = frame.toX(r.x - r.w / 2);
              const ry = frame.toY(r.z - r.d / 2);
              const rwPx = Math.max(8, r.w * frame.scale);
              const rdPx = Math.max(8, r.d * frame.scale);
              const isH = r.orientation === 'h';
              return (
                <g key={r.id}>
                  <rect
                    x={rx}
                    y={ry}
                    width={rwPx}
                    height={rdPx}
                    fill="#334155"
                    stroke="#94a3b8"
                    strokeWidth="0.9"
                    rx="1.5"
                  />
                  <line
                    x1={isH ? rx + 4 : rx + rwPx / 2}
                    y1={isH ? ry + rdPx / 2 : ry + 4}
                    x2={isH ? rx + rwPx - 4 : rx + rwPx / 2}
                    y2={isH ? ry + rdPx / 2 : ry + rdPx - 4}
                    stroke="#fbbf24"
                    strokeWidth="1.2"
                    strokeDasharray="6 5"
                    opacity="0.85"
                  />
                  <text
                    x={rx + rwPx / 2}
                    y={ry + rdPx / 2 + 3}
                    textAnchor="middle"
                    fill="#fef3c7"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    transform={!isH ? `rotate(-90 ${rx + rwPx / 2} ${ry + rdPx / 2})` : undefined}
                  >
                    {r.label}
                  </text>
                </g>
              );
            })}

            {/* Land Polygon */}
            <polygon
              points={polyStr}
              fill="rgba(16,185,129,0.16)"
              stroke="#34d399"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Approximate Building Footprint preview inside the plot */}
            <rect
              x={bldgLeft}
              y={bldgTop}
              width={bldgPxW}
              height={bldgPxH}
              fill="rgba(56,189,248,0.18)"
              stroke="#38bdf8"
              strokeWidth="1.3"
              strokeDasharray="4 2"
              rx="1.5"
            />
            <text
              x={bldgLeft + bldgPxW / 2}
              y={bldgTop + bldgPxH / 2 + 3}
              textAnchor="middle"
              fill="#bae6fd"
              fontSize="7.5"
              fontFamily="monospace"
              fontWeight="bold"
            >
              Bangunan {buildingLength}×{buildingWidth}m
            </text>

            {/* Edge Length Labels */}
            {edges.map((ed) => {
              const mx = frame.toX(ed.midX);
              const my = frame.toY(ed.midZ);
              return (
                <text
                  key={`elbl-${ed.index}`}
                  x={mx}
                  y={my - 4}
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="8"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {ed.lengthM.toFixed(1)}m
                </text>
              );
            })}

            {/* Draggable Corner Vertices */}
            {pts.map((p, idx) => (
              <circle
                key={`vtx-${idx}`}
                data-role="vertex"
                cx={frame.toX(p.x)}
                cy={frame.toY(p.z)}
                r={dragIdx === idx ? 6.5 : 5}
                fill={dragIdx === idx ? '#fbbf24' : '#10b981'}
                stroke="#ecfdf5"
                strokeWidth="1.5"
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  setDragIdx(idx);
                }}
              />
            ))}
          </svg>
          <div className="px-2.5 py-1 bg-[#0b1b32] border-t border-cyan-900/60 text-[9.5px] text-slate-300 flex items-center justify-between gap-2">
            <span>
              {siteConfig.shape === 'custom'
                ? 'Klik area biru untuk tambah titik sudut • Drag titik hijau untuk ubah bentuk tanah.'
                : 'Drag titik sudut hijau langsung di blueprint untuk ubah bentuk bebas.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
