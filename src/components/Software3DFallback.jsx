import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, LayoutGrid, RefreshCw, AlertTriangle } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';

function getDiagSummary() {
  try {
    const d = typeof window !== 'undefined' ? window.__PR4Y_WEBGL_DIAGNOSTIC__ : null;
    if (!d) return '';
    const bits = [
      `WebGL2: ${d.webgl2Supported ? 'OK' : 'N/A'}`,
      `WebGL1: ${d.webgl1Supported ? 'OK' : 'N/A'}`,
    ];
    if (d.creationError) bits.push(d.creationError);
    return bits.join(' • ');
  } catch {
    return '';
  }
}

const TYPE_COLORS = {
  wall: { fill: '#e2e8f0', side: '#cbd5e1', top: '#f8fafc', stroke: '#475569' },
  glassWall: { fill: 'rgba(125,211,252,0.45)', side: 'rgba(56,189,248,0.35)', top: 'rgba(186,230,253,0.6)', stroke: '#0ea5e9' },
  floor: { fill: '#94a3b8', side: '#64748b', top: '#cbd5e1', stroke: '#334155' },
  ceiling: { fill: '#f1f5f9', side: '#cbd5e1', top: '#ffffff', stroke: '#64748b' },
  roof: { fill: '#ea580c', side: '#c2410c', top: '#f97316', stroke: '#7c2d12' },
  sengRoof: { fill: '#475569', side: '#334155', top: '#64748b', stroke: '#1e293b' },
  door: { fill: '#b45309', side: '#92400e', top: '#d97706', stroke: '#451a03' },
  window: { fill: 'rgba(56,189,248,0.62)', side: 'rgba(14,165,233,0.52)', top: '#bae6fd', stroke: '#0284c7' },
  column: { fill: '#94a3b8', side: '#64748b', top: '#cbd5e1', stroke: '#334155' },
  beam: { fill: '#64748b', side: '#475569', top: '#94a3b8', stroke: '#1e293b' },
  foundation: { fill: '#64748b', side: '#475569', top: '#94a3b8', stroke: '#334155' },
  stair: { fill: '#cbd5e1', side: '#94a3b8', top: '#e2e8f0', stroke: '#334155' },
  pool: { fill: 'rgba(14,165,233,0.72)', side: '#0284c7', top: '#38bdf8', stroke: '#0369a1' },
  canopy: { fill: 'rgba(186,230,253,0.55)', side: '#334155', top: 'rgba(224,242,254,0.75)', stroke: '#0ea5e9' },
};

const DEFAULT_COLOR = { fill: '#cbd5e1', side: '#94a3b8', top: '#e2e8f0', stroke: '#334155' };

function getBoxFaces(el) {
  const px = Number(el?.position?.[0]) || 0;
  const py = Number(el?.position?.[1]) || 0;
  const pz = Number(el?.position?.[2]) || 0;
  const w = Math.max(0.08, Number(el?.dimensions?.[0]) || 0.2);
  const h = Math.max(0.06, Number(el?.dimensions?.[1]) || 0.2);
  const d = Math.max(0.08, Number(el?.dimensions?.[2]) || 0.2);
  const rotY = Number(el?.rotation?.[1]) || 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);

  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  const localVerts = [
    [-hw, -hh, -hd],
    [hw, -hh, -hd],
    [hw, -hh, hd],
    [-hw, -hh, hd],
    [-hw, hh, -hd],
    [hw, hh, -hd],
    [hw, hh, hd],
    [-hw, hh, hd],
  ];

  const worldVerts = localVerts.map(([lx, ly, lz]) => [
    px + lx * cos + lz * sin,
    py + ly,
    pz - lx * sin + lz * cos,
  ]);

  const palette = TYPE_COLORS[el?.type] || DEFAULT_COLOR;
  const isRoof = el?.type === 'roof' || el?.type === 'sengRoof';

  if (isRoof) {
    // Simple pitched hip-like ridge silhouette for crisp software preview
    const ridgeOffset = Math.min(hw, hd) * 0.55;
    const ridgeA = [px - (hw >= hd ? Math.max(0.1, hw - ridgeOffset) : 0) * cos, py + hh, pz + (hw >= hd ? Math.max(0.1, hw - ridgeOffset) : 0) * sin];
    const ridgeB = [px + (hw >= hd ? Math.max(0.1, hw - ridgeOffset) : 0) * cos, py + hh, pz - (hw >= hd ? Math.max(0.1, hw - ridgeOffset) : 0) * sin];
    if (hd > hw) {
      ridgeA[0] = px - Math.max(0.1, hd - ridgeOffset) * sin;
      ridgeA[2] = pz - Math.max(0.1, hd - ridgeOffset) * cos;
      ridgeB[0] = px + Math.max(0.1, hd - ridgeOffset) * sin;
      ridgeB[2] = pz + Math.max(0.1, hd - ridgeOffset) * cos;
    }
    const base = [worldVerts[0], worldVerts[1], worldVerts[2], worldVerts[3]];
    if (hw >= hd) {
      return [
        { pts: [base[0], base[1], ridgeB, ridgeA], color: palette.fill, stroke: palette.stroke },
        { pts: [base[2], base[3], ridgeA, ridgeB], color: palette.top, stroke: palette.stroke },
        { pts: [base[1], base[2], ridgeB], color: palette.side, stroke: palette.stroke },
        { pts: [base[3], base[0], ridgeA], color: palette.side, stroke: palette.stroke },
      ];
    }
    return [
      { pts: [base[3], base[0], ridgeA, ridgeB], color: palette.fill, stroke: palette.stroke },
      { pts: [base[1], base[2], ridgeB, ridgeA], color: palette.top, stroke: palette.stroke },
      { pts: [base[0], base[1], ridgeA], color: palette.side, stroke: palette.stroke },
      { pts: [base[2], base[3], ridgeB], color: palette.side, stroke: palette.stroke },
    ];
  }

  return [
    { pts: [worldVerts[0], worldVerts[1], worldVerts[5], worldVerts[4]], color: palette.side, stroke: palette.stroke },
    { pts: [worldVerts[2], worldVerts[3], worldVerts[7], worldVerts[6]], color: palette.fill, stroke: palette.stroke },
    { pts: [worldVerts[1], worldVerts[2], worldVerts[6], worldVerts[5]], color: palette.fill, stroke: palette.stroke },
    { pts: [worldVerts[3], worldVerts[0], worldVerts[4], worldVerts[7]], color: palette.side, stroke: palette.stroke },
    { pts: [worldVerts[4], worldVerts[5], worldVerts[6], worldVerts[7]], color: palette.top, stroke: palette.stroke },
  ];
}

/**
 * Zero-WebGL 2D Canvas Isometric/Orbit 3D Preview Fallback.
 * Automatically displayed when the user's browser/webview reports
 * WebGL unavailable (e.g. FEATURE_FAILURE_EGL_NO_CONFIG / disabled GPU acceleration).
 */
export default function Software3DFallback({ onRetry, onSwitchTo2D }) {
  const elements = useBimStore((s) => s.elements);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const dragRef = useRef(null);

  const [yaw, setYaw] = useState(0.72);
  const [pitch, setPitch] = useState(0.52);
  const [zoom, setZoom] = useState(1.0);
  const [showDiag, setShowDiag] = useState(false);

  const diag = useMemo(() => getDiagSummary(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    const onNativeWheel = (e) => {
      e.preventDefault();
      setZoom((z) => Math.max(0.45, Math.min(2.8, z * (e.deltaY > 0 ? 0.92 : 1.08))));
    };
    container.addEventListener('wheel', onNativeWheel, { passive: false });

    const render = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(200, Math.floor(rect.width));
      const height = Math.max(200, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Subtle architectural blueprint backdrop
      const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
      grad.addColorStop(0, '#102038');
      grad.addColorStop(1, '#050914');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Compute scene center
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const el of elements || []) {
        const px = Number(el?.position?.[0]) || 0;
        const pz = Number(el?.position?.[2]) || 0;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minZ = Math.min(minZ, pz);
        maxZ = Math.max(maxZ, pz);
      }
      const cx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0;
      const cz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0;
      const span = Number.isFinite(minX) ? Math.max(8, maxX - minX, maxZ - minZ) : 10;
      const scale = (Math.min(width, height) / (span * 1.95)) * zoom;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const project = ([wx, wy, wz]) => {
        const x = wx - cx;
        const z = wz - cz;
        const rx = x * cosY - z * sinY;
        const rz = x * sinY + z * cosY;
        const ry = wy * cosP - rz * sinP;
        const depth = wy * sinP + rz * cosP;
        return {
          x: width * 0.5 + rx * scale,
          y: height * 0.56 - ry * scale,
          z: depth,
        };
      };

      // Draw ground grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      const gHalf = Math.ceil(Math.max(8, span * 1.1));
      for (let i = -gHalf; i <= gHalf; i += 2) {
        const a = project([cx + i, 0, cz - gHalf]);
        const b = project([cx + i, 0, cz + gHalf]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        const c = project([cx - gHalf, 0, cz + i]);
        const d = project([cx + gHalf, 0, cz + i]);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }

      // Collect & painter-sort faces
      const faces = [];
      for (const el of elements || []) {
        if (!el?.position || !el?.dimensions) continue;
        if (el.type === 'room' || el.type === 'electricity') continue;
        for (const f of getBoxFaces(el)) {
          const projPts = f.pts.map(project);
          const avgZ = projPts.reduce((acc, p) => acc + p.z, 0) / projPts.length;
          faces.push({ pts: projPts, avgZ, color: f.color, stroke: f.stroke });
        }
      }
      faces.sort((a, b) => a.avgZ - b.avgZ);

      for (const f of faces) {
        ctx.beginPath();
        f.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = f.color;
        ctx.fill();
        ctx.strokeStyle = f.stroke;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    };

    render();
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(render);
      ro.observe(container);
    }
    return () => {
      container.removeEventListener('wheel', onNativeWheel);
      if (ro) ro.disconnect();
    };
  }, [elements, yaw, pitch, zoom]);

  const onPointerDown = (e) => {
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
  };
  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setYaw(dragRef.current.yaw + dx * 0.008);
    setPitch(Math.max(0.12, Math.min(1.38, dragRef.current.pitch + dy * 0.006)));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[260px] overflow-hidden bg-slate-950 select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />

      {/* Compact Non-Blocking Notice Banner */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 w-[min(94%,640px)] rounded-xl bg-slate-900/92 border border-amber-500/50 shadow-2xl backdrop-blur-md px-3.5 py-2.5 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-snug">
              <strong className="text-amber-200">Software 3D Preview (No WebGL GPU):</strong>{' '}
              Browser/tab ini tidak menyediakan WebGL 2.0. Drag kanvas untuk memutar model, atau buka di Chrome/Edge dengan Hardware Acceleration aktif untuk grafis penuh.
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onSwitchTo2D && (
              <button
                type="button"
                onClick={onSwitchTo2D}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-[10.5px] font-bold text-white"
              >
                <LayoutGrid size={11} /> 2D Plan
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-[10.5px] font-bold text-white"
              >
                <RefreshCw size={11} /> Retry WebGL
              </button>
            )}
            <button
              type="button"
              onClick={() => { setYaw(0.72); setPitch(0.52); setZoom(1.0); }}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Reset sudut pandang"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>
        {diag && (
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowDiag((v) => !v)}
              className="text-[10px] text-sky-300 hover:underline"
            >
              {showDiag ? 'Hide GPU diagnostic' : 'Show GPU diagnostic'}
            </button>
            {showDiag && (
              <span className="text-[9.5px] font-mono text-slate-300 truncate">{diag}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
