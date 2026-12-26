import React, { useState } from 'react';
import { X, ExternalLink, Copy, Check, Sparkles, Layers, ShieldCheck, Cpu } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import BrandLogo3DPr4y from './BrandLogo3DPr4y';

function InstagramSvgIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ig-grad-pr4y" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#facc15" />
          <stop offset="35%" stopColor="#f97316" />
          <stop offset="68%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#ig-grad-pr4y)" />
      <rect x="5.2" y="5.2" width="13.6" height="13.6" rx="3.8" stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.2" stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="16.2" cy="7.8" r="1.05" fill="#ffffff" />
    </svg>
  );
}

function FacebookSvgIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1877F2" />
      <path
        d="M15.65 12.78L16.1 9.85H13.28V7.95C13.28 7.15 13.67 6.37 14.93 6.37H16.21V3.88C16.21 3.88 15.05 3.68 13.94 3.68C11.62 3.68 10.1 5.08 10.1 7.63V9.85H7.53V12.78H10.1V19.86C10.62 19.94 11.15 19.98 11.69 19.98C12.23 19.98 12.76 19.94 13.28 19.86V12.78H15.65Z"
        fill="#ffffff"
      />
    </svg>
  );
}

function EmailSvgIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="mail-grad-pr4y" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#mail-grad-pr4y)" />
      <rect x="5" y="7" width="14" height="10" rx="1.8" stroke="#ffffff" strokeWidth="1.6" />
      <path d="M5.6 7.8L12 12.8L18.4 7.8" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AboutModal() {
  const show = useBimStore((s) => s.showAboutModal);
  const setShow = useBimStore((s) => s.setShowAboutModal);
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (!show) return null;

  const emailAddress = 'roryprayana@yahoo.co.id';

  const handleCopyEmail = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(emailAddress).catch(() => {});
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setShow(false)}
    >
      <div
        className="relative bg-slate-900 border border-cyan-500/40 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sinar Glow Dekoratif dari Samping Kiri Modal */}
        <div
          className="pointer-events-none absolute -left-16 top-1/2 -translate-y-1/2 w-48 h-72 rounded-full blur-3xl opacity-35"
          style={{ background: 'radial-gradient(circle, #22d3ee 0%, #3b82f6 55%, transparent 100%)' }}
        />

        {/* Header */}
        <div className="relative px-6 py-5 bg-gradient-to-r from-slate-950 via-slate-900 to-sky-950/50 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo3DPr4y size={60} animated={true} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black tracking-wider bg-gradient-to-r from-cyan-200 via-sky-400 to-amber-300 bg-clip-text text-transparent">
                  3D-PR4Y
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/50 text-[10px] font-mono font-bold text-cyan-300">
                  v36.0 BIM STUDIO
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium mt-0.5">
                Next-Gen Web Architectural 3D BIM, RAB &amp; DED A3 Modeler
              </p>
            </div>
          </div>

          <button
            onClick={() => setShow(false)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="relative p-6 space-y-5">
          {/* Developer Credit Card */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-slate-950/90 to-sky-950/35 border border-sky-500/30 space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-cyan-400">
              <Sparkles size={13} />
              <span>Official Developer Credit</span>
            </div>
            <div className="text-base font-extrabold text-white leading-snug">
              Software Developer &amp; System Architect by{' '}
              <span className="bg-gradient-to-r from-cyan-300 to-amber-300 bg-clip-text text-transparent">
                Rory Prayana
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              &ldquo;Contact saya jika ingin menambahkan sesuatu yang mungkin kurang dari software saya ini.&rdquo;
            </p>
          </div>

          {/* Social Media & Contact Buttons */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Follow &amp; Hubungi Developer
            </div>

            {/* Instagram */}
            <a
              href="https://instagram.com/RORYROCKINLAND"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700 hover:border-pink-500/60 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <InstagramSvgIcon size={32} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-pink-300">
                    Follow Instagram
                  </div>
                  <div className="text-sm font-bold text-white truncate">@RORYROCKINLAND</div>
                </div>
              </div>
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-600/20 group-hover:bg-pink-600 border border-pink-500/40 text-xs font-bold text-pink-200 group-hover:text-white transition shrink-0">
                Follow <ExternalLink size={12} />
              </span>
            </a>

            {/* Facebook */}
            <a
              href="https://www.facebook.com/search/top?q=Rory%20Prayana"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700 hover:border-blue-500/60 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FacebookSvgIcon size={32} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-blue-300">
                    Facebook
                  </div>
                  <div className="text-sm font-bold text-white truncate">Rory Prayana</div>
                </div>
              </div>
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 group-hover:bg-blue-600 border border-blue-500/40 text-xs font-bold text-blue-200 group-hover:text-white transition shrink-0">
                Kunjungi <ExternalLink size={12} />
              </span>
            </a>

            {/* Email + Copy */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/70 border border-slate-700 hover:border-cyan-500/60 transition gap-2">
              <a
                href={`mailto:${emailAddress}?subject=Request%20Fitur%20%2F%20Feedback%203D-PR4Y`}
                className="flex items-center gap-3 min-w-0 flex-1 group"
              >
                <EmailSvgIcon size={32} />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-cyan-300">
                    Email Resmi Developer
                  </div>
                  <div className="text-sm font-bold font-mono text-white group-hover:text-cyan-300 truncate transition">
                    {emailAddress}
                  </div>
                </div>
              </a>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleCopyEmail}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                    copiedEmail
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-900 hover:bg-slate-700 border-slate-600 text-slate-200'
                  }`}
                  title="Salin alamat email ke clipboard"
                >
                  {copiedEmail ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedEmail ? 'Tersalin!' : 'Salin'}</span>
                </button>
                <a
                  href={`mailto:${emailAddress}?subject=Request%20Fitur%20%2F%20Feedback%203D-PR4Y`}
                  className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white transition"
                >
                  Kirim
                </a>
              </div>
            </div>
          </div>

          {/* Tech Stack & Core Features Pill Row */}
          <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
            <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center gap-1.5 text-slate-300">
              <Layers size={13} className="text-sky-400 shrink-0" />
              <span>8 Roof + Cross-Gable</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center gap-1.5 text-slate-300">
              <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
              <span>RAB &amp; Clash Auto-Fix</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center gap-1.5 text-slate-300">
              <Cpu size={13} className="text-amber-400 shrink-0" />
              <span>DED A3, IFC4 &amp; AI Swarm</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} 3D-PR4Y • Rory Prayana</span>
          <button
            onClick={() => setShow(false)}
            className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
