import React, { useId } from 'react';

/**
 * Icon Khusus 3D-PR4Y — Monolit Arsitektur Isometrik dengan Efek Sinar Glow dari Samping (Side Rim-Light).
 * Menggunakan useId() agar aman dirender di banyak lokasi (Toolbar, Splash, About) tanpa bentrok ID SVG.
 */
export default function BrandLogo3DPr4y({
  size = 36,
  showWordmark = false,
  subtitle = null,
  animated = true,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const bgId = `pr4y-bg-${uid}`;
  const sideGlowId = `pr4y-side-${uid}`;
  const beamId = `pr4y-beam-${uid}`;
  const rimId = `pr4y-rim-${uid}`;
  const leftId = `pr4y-left-${uid}`;
  const topId = `pr4y-top-${uid}`;
  const rightId = `pr4y-right-${uid}`;
  const wingId = `pr4y-wing-${uid}`;
  const filterId = `pr4y-glow-${uid}`;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`relative shrink-0 rounded-xl ${animated ? 'pr4y-icon-wrap' : ''}`}
        style={{ width: size, height: size }}
      >
        {/* Aura Sinar Glow dari Samping Kiri */}
        <div
          className={`pointer-events-none absolute -inset-1 rounded-2xl blur-md ${
            animated ? 'pr4y-side-aura' : 'opacity-75'
          }`}
          style={{
            background:
              'radial-gradient(circle at 0% 50%, rgba(34,211,238,0.85) 0%, rgba(56,189,248,0.35) 38%, rgba(245,158,11,0.12) 70%, transparent 100%)',
          }}
        />

        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 block drop-shadow-lg"
        >
          <defs>
            <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0b172a" />
              <stop offset="55%" stopColor="#040914" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>

            {/* Sumber Cahaya Kuat dari Samping Kiri */}
            <radialGradient id={sideGlowId} cx="4%" cy="48%" r="78%">
              <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.95" />
              <stop offset="22%" stopColor="#22d3ee" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#0284c7" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>

            {/* Berkas Sinar Diagonal Menembus dari Samping */}
            <linearGradient id={beamId} x1="0%" y1="30%" x2="88%" y2="70%">
              <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.55" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>

            <linearGradient id={rimId} x1="0%" y1="45%" x2="100%" y2="55%">
              <stop offset="0%" stopColor="#ecfeff" />
              <stop offset="22%" stopColor="#22d3ee" />
              <stop offset="60%" stopColor="#1e3a5f" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>

            <linearGradient id={leftId} x1="0%" y1="15%" x2="100%" y2="85%">
              <stop offset="0%" stopColor="#f0f9ff" />
              <stop offset="28%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>

            <linearGradient id={topId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="48%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>

            <linearGradient id={rightId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0b1120" />
            </linearGradient>

            <linearGradient id={wingId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>

            <filter id={filterId} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Base Obsidian Squircle */}
          <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgId})`} stroke={`url(#${rimId})`} strokeWidth="2" />
          {/* Side Glow Wash */}
          <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${sideGlowId})`} />
          {/* Diagonal Light Sweep from Left Edge */}
          <polygon points="3,14 58,28 58,48 3,48" fill={`url(#${beamId})`} />

          {/* Side Neon Edge Flare (Sinar Glow Samping Kiri) */}
          <line
            x1="3.4"
            y1="14"
            x2="3.4"
            y2="50"
            stroke="#cffafe"
            strokeWidth="2.6"
            strokeLinecap="round"
            filter={`url(#${filterId})`}
          />

          {/* Isometric Architectural 3D Prism Monogram (P + 4 + Roofline) */}
          <g transform="translate(0, 0.5)">
            {/* Atap / Top Face */}
            <polygon points="16,22 33,12 49,21 32,31" fill={`url(#${topId})`} />
            {/* Sisi Kiri Terkena Sinar Langsung */}
            <polygon points="16,22 32,31 32,52 16,43" fill={`url(#${leftId})`} />
            {/* Garis Blueprint Halus pada Sisi Kiri */}
            <line x1="20" y1="29" x2="28" y2="33.5" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.9" />
            <line x1="20" y1="35" x2="28" y2="39.5" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="0.9" />

            {/* Sisi Kanan Berbayang (Kontras Arsitektur) */}
            <polygon
              points="32,31 49,21 49,35 39,40.8 39,34 32,38"
              fill={`url(#${rightId})`}
              stroke="#38bdf8"
              strokeWidth="0.65"
              strokeOpacity="0.5"
            />

            {/* Pilar Bawah Kanan */}
            <polygon
              points="32,43.5 39,39.5 39,50.5 32,54.5"
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth="0.65"
              strokeOpacity="0.65"
            />

            {/* Sayap Kantilever Emas-Amber (Membentuk Karakter '4' & Aksen Ikonik) */}
            <polygon points="35.5,37.8 51.5,28.5 51.5,36.2 35.5,45.5" fill={`url(#${wingId})`} filter={`url(#${filterId})`} />

            {/* Rim Specular Putih Terang di Sudut Kiri yang Terkena Sinar */}
            <polyline
              points="16,43 16,22 33,12"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter={`url(#${filterId})`}
            />
            <circle cx="16" cy="22" r="1.7" fill="#ffffff" filter={`url(#${filterId})`} />
          </g>
        </svg>
      </div>

      {showWordmark && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black tracking-wider bg-gradient-to-r from-cyan-200 via-sky-400 to-amber-300 bg-clip-text text-transparent">
              3D-PR4Y
            </span>
          </div>
          {subtitle && (
            <p className="text-[10px] text-cyan-400/90 font-medium truncate max-w-[140px]">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
