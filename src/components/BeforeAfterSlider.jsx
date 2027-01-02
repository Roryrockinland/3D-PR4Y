import React, { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

/**
 * Interactive Before/After Image Comparison Slider (Split-Screen).
 * Supports mouse drag, touch drag, click-to-jump, and keyboard arrows.
 */
export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'BEFORE',
  afterLabel = 'AFTER',
  className = '',
  initialPercent = 50,
}) {
  const containerRef = useRef(null);
  const draggingRef = useRef(false);
  const [percent, setPercent] = useState(initialPercent);

  const updateFromClientX = (clientX) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(0, Math.min(100, next)));
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPercent((p) => Math.max(0, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPercent((p) => Math.min(100, p + 4));
    }
  };

  if (!beforeSrc && !afterSrc) return null;

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Slider perbandingan Before dan After"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative w-full select-none overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 touch-none cursor-ew-resize focus:outline-none focus:ring-2 focus:ring-cyan-400/70 ${className}`}
      style={{ aspectRatio: '16 / 10' }}
    >
      {/* After image (right/full background) */}
      <img
        src={afterSrc || beforeSrc}
        alt={afterLabel}
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain bg-slate-950 pointer-events-none"
      />

      {/* Before image clipped to left side */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
      >
        <img
          src={beforeSrc || afterSrc}
          alt={beforeLabel}
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain bg-slate-950 pointer-events-none"
        />
      </div>

      {/* Labels */}
      <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-200 ring-1 ring-amber-400/40">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-200 ring-1 ring-emerald-400/40">
        {afterLabel}
      </span>

      {/* Divider line & drag handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.65)]"
        style={{ left: `${percent}%` }}
      >
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-slate-950/90 text-white shadow-xl">
          <MoveHorizontal size={16} />
        </div>
      </div>

      {/* Helper pill */}
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-2.5 py-0.5 text-[9.5px] font-medium text-slate-200 backdrop-blur-sm">
        Geser garis kiri / kanan ({Math.round(percent)}%)
      </span>
    </div>
  );
}
