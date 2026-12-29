import React, { useMemo } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Compass } from 'lucide-react';
import { buildLandPolygonPoints, buildRoadStrips } from '../engine/siteLandEngine';

/**
 * Lightweight SVG 2D Mini-Plan Preview shown inside AiArchitectModal
 * BEFORE committing AI results into the full 3D workspace.
 * Displays walls, doors, windows, rooms, land polygon, road strip,
 * KDB %, quality gate score, budget fit, and explainable trace log pills.
 */
export default function AiMiniPlanPreview({
  previewResult,
  siteConfig,
  qualityGate,
  onQuickRevision,
}) {
  const geom = useMemo(() => {
    const els = Array.isArray(previewResult?.elements) ? previewResult.elements : [];
    const l1 = previewResult?.levels?.[0]?.id || 'L1';
    const walls = els.filter((e) => e.type === 'wall' && (!e.levelId || e.levelId === l1));
    const rooms = els.filter((e) => e.type === 'room' && (!e.levelId || e.levelId === l1));
    const doors = els.filter((e) => e.type === 'door' && (!e.levelId || e.levelId === l1));
    const floors = els.filter((e) => e.type === 'floor' && (!e.levelId || e.levelId === l1));

    const landPts =
      siteConfig?.points && siteConfig.points.length >= 3
        ? siteConfig.points
        : buildLandPolygonPoints({
            widthM: Number(siteConfig?.widthM) || 10,
            depthM: Number(siteConfig?.depthM) || 12,
          });
    const roadStrips = siteConfig?.roadSide && siteConfig.roadSide !== 'none'
      ? buildRoadStrips(landPts, siteConfig.roadSide, siteConfig.roadWidthM || 4)
      : [];

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const expand = (x, z) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    };
    landPts.forEach((p) => expand(p.x, p.z));
    walls.forEach((w) => {
      const [px = 0, , pz = 0] = w.position || [];
      const [len = 2, , th = 0.2] = w.dimensions || [];
      const r = Math.abs(Math.sin(w.rotation?.[1] || 0));
      const hx = (r < 0.5 ? len : th) / 2;
      const hz = (r < 0.5 ? th : len) / 2;
      expand(px - hx, pz - hz);
      expand(px + hx, pz + hz);
    });
    if (!Number.isFinite(minX)) {
      minX = -6; maxX = 6; minZ = -6; maxZ = 6;
    }
    const pad = 2.2;
    const vbX = minX - pad;
    const vbY = minZ - pad;
    const vbW = Math.max(8, maxX - minX + pad * 2);
    const vbH = Math.max(8, maxZ - minZ + pad * 2);

    const floorArea = floors.reduce((s, f) => s + (Number(f.dimensions?.[0]) || 0) * (Number(f.dimensions?.[2]) || 0), 0);
    const landArea = Number(siteConfig?.areaM2) || ((Number(siteConfig?.widthM) || 10) * (Number(siteConfig?.depthM) || 12));
    const kdbPct = landArea > 0 ? Math.min(100, Math.round((floorArea / landArea) * 100)) : 0;

    return { walls, rooms, doors, landPts, roadStrips, vbX, vbY, vbW, vbH, floorArea, landArea, kdbPct };
  }, [previewResult, siteConfig]);

  if (!previewResult) return null;
  const qg = qualityGate;
  const scoreColor =
    !qg ? 'text-slate-300 border-slate-600' : qg.score >= 85 ? 'text-emerald-300 border-emerald-500/60 bg-emerald-950/60' : qg.score >= 65 ? 'text-amber-300 border-amber-500/60 bg-amber-950/60' : 'text-rose-300 border-rose-500/60 bg-rose-950/60';

  const quickChips = [
    'Tukar posisi kamar mandi & gudang',
    'Perbesar jendela depan untuk cahaya',
    'Pastikan carport di sisi kanan',
    'Tambah overstek & kanopi depan',
  ];

  return (
    <div className="rounded-xl bg-slate-950/90 border border-slate-700/80 p-3 flex flex-col md:flex-row gap-3 shrink-0">
      {/* Mini 2D SVG Plan */}
      <div className="w-full md:w-44 h-36 rounded-lg bg-[#081022] border border-slate-800 relative overflow-hidden shrink-0">
        <svg viewBox={`${geom.vbX} ${geom.vbY} ${geom.vbW} ${geom.vbH}`} className="w-full h-full">
          {/* Road strip */}
          {geom.roadStrips.map((r) => (
            <rect
              key={r.id}
              x={r.x - r.w / 2}
              y={r.z - r.d / 2}
              width={r.w}
              height={r.d}
              fill="#1e293b"
              opacity={0.75}
            />
          ))}
          {/* Land polygon */}
          <polygon
            points={geom.landPts.map((p) => `${p.x},${p.z}`).join(' ')}
            fill="#064e3b"
            fillOpacity={0.14}
            stroke="#10b981"
            strokeWidth={0.18}
            strokeDasharray="0.4 0.25"
          />
          {/* Room fills */}
          {geom.rooms.map((rm) => {
            const [px = 0, , pz = 0] = rm.position || [];
            const [rw = 2, , rd = 2] = rm.dimensions || [];
            return (
              <g key={rm.id}>
                <rect
                  x={px - rw / 2}
                  y={pz - rd / 2}
                  width={rw}
                  height={rd}
                  fill="#0ea5e9"
                  fillOpacity={0.12}
                  stroke="#38bdf8"
                  strokeOpacity={0.3}
                  strokeWidth={0.08}
                />
                <text
                  x={px}
                  y={pz}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#bae6fd"
                  fontSize={0.58}
                  fontWeight="700"
                >
                  {String(rm.name || '').slice(0, 10)}
                </text>
              </g>
            );
          })}
          {/* Walls */}
          {geom.walls.map((w) => {
            const [px = 0, , pz = 0] = w.position || [];
            const [len = 2, , th = 0.2] = w.dimensions || [];
            const isVert = Math.abs(Math.sin(w.rotation?.[1] || 0)) > 0.5;
            const ww = isVert ? Math.max(0.18, th) : len;
            const dd = isVert ? len : Math.max(0.18, th);
            return (
              <rect
                key={w.id}
                x={px - ww / 2}
                y={pz - dd / 2}
                width={ww}
                height={dd}
                fill={w.locked ? '#f59e0b' : '#e2e8f0'}
              />
            );
          })}
          {/* Doors marker */}
          {geom.doors.map((d) => {
            const [px = 0, , pz = 0] = d.position || [];
            return <circle key={d.id} cx={px} cy={pz} r={0.32} fill="#fbbf24" opacity={0.9} />;
          })}
        </svg>
        <div className="absolute top-1 left-1.5 text-[9px] font-mono font-bold text-emerald-300 bg-slate-950/75 px-1.5 py-0.5 rounded">
          Mini-Denah 2D • KDB {geom.kdbPct}%
        </div>
        {qg?.tropical && (
          <div className="absolute bottom-1 right-1.5 text-[9px] font-mono text-cyan-300 bg-slate-950/75 px-1 py-0.5 rounded flex items-center gap-0.5">
            <Compass size={9} /> U {qg.tropical.northAngle}°
          </div>
        )}
      </div>

      {/* Trace Log & Quick Revisions */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-white">
            Quality Gate &amp; Explainable AI Trace Log
          </div>
          {qg && (
            <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-mono font-black ${scoreColor}`}>
              Skor {qg.score}/100 • {qg.grade}
            </span>
          )}
        </div>

        {qg?.traceLog && qg.traceLog.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {qg.traceLog.slice(0, 8).map((item, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                  item.status === 'pass'
                    ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                    : item.status === 'fail'
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                    : 'bg-amber-950/60 border-amber-500/35 text-amber-200'
                }`}
              >
                {item.status === 'pass' ? (
                  <CheckCircle2 size={10} />
                ) : item.status === 'fail' ? (
                  <XCircle size={10} />
                ) : (
                  <AlertTriangle size={10} />
                )}
                <span>{item.text}</span>
              </span>
            ))}
          </div>
        )}

        {onQuickRevision && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-slate-400">Revisi cepat:</span>
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onQuickRevision(chip)}
                className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-sky-700 text-[10px] text-slate-200 hover:text-white transition"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
