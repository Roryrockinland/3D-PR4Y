import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, Megaphone, Save, X } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { exportCompressedProjectBundle } from '../utils/projectBundle';

function formatRemaining(ms) {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Silent, offline-safe public announcement banner inside 3D-PR4Y editor.
 * Automatically stays hidden when offline or when no announcement is active.
 */
export default function AnnouncementBanner3D() {
  const [data, setData] = useState(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dismissedKey, setDismissedKey] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    let alive = true;
    const load = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch('/api/v1/announcement', { cache: 'no-store' });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const json = await res.json();
        if (!alive || !json?.announcement) return;
        setData(json.announcement);
        if (json.serverNow) {
          const srv = Date.parse(json.serverNow);
          if (Number.isFinite(srv)) setClockOffsetMs(srv - Date.now());
        }
      } catch {
        // Offline / standalone mode — stay completely silent
      }
    };
    load();
    const poll = setInterval(load, 30_000);
    const onVis = () => {
      if (!document.hidden) load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!data?.enabled) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [data?.enabled]);

  if (!data?.enabled) return null;

  const instanceKey = `${data.startsAt || ''}|${data.updatedAt}`;
  if (dismissedKey === instanceKey) return null;

  const endsAtMs = data.endsAt ? Date.parse(data.endsAt) : NaN;
  const hasTimer = Number.isFinite(endsAtMs);
  const remainingMs = hasTimer ? endsAtMs - (nowMs + clockOffsetMs) : 0;
  const finished = hasTimer && remainingMs <= 0;

  const handleQuickSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const st = useBimStore.getState();
      const info = await exportCompressedProjectBundle(st);
      st.setStatusMessage(`Project berhasil disimpan ke ${info.filename} (${info.glbCount} GLB).`);
    } catch (err) {
      useBimStore.getState().setStatusMessage(`Gagal simpan cepat: ${err?.message || 'Error'}`);
    } finally {
      setSaving(false);
    }
  };

  const tone =
    finished || data.severity === 'critical'
      ? 'border-rose-400/50 bg-rose-950 text-rose-100'
      : data.severity === 'info'
      ? 'border-sky-400/50 bg-sky-950 text-sky-100'
      : 'border-amber-400/60 bg-amber-950 text-amber-100';

  const badgeTone =
    finished || data.severity === 'critical'
      ? 'bg-rose-500 text-white'
      : data.severity === 'info'
      ? 'bg-sky-500 text-slate-950'
      : 'bg-amber-400 text-slate-950';

  const Icon =
    finished || data.severity === 'critical'
      ? AlertTriangle
      : data.severity === 'info'
      ? Info
      : Megaphone;

  return (
    <div
      role="alert"
      className={`shrink-0 w-full border-b px-3 py-1.5 text-[11.5px] shadow-md z-[60] ${tone}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Icon size={14} className="shrink-0" />
          <div className="truncate">
            <strong className="uppercase tracking-wide mr-1">{data.title}:</strong>
            <span>
              {finished
                ? 'Hitung mundur selesai — pembaruan sedang berlangsung. Simpan lokal ke file .3dpr4y jika belum.'
                : data.message}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasTimer ? (
            <span className={`px-2 py-0.5 rounded font-mono font-extrabold text-[11px] ${badgeTone}`}>
              {finished ? 'UPDATING' : formatRemaining(remainingMs)}
            </span>
          ) : null}
          {data.requireSavePrompt !== false ? (
            <button
              type="button"
              onClick={handleQuickSave}
              disabled={saving}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10.5px] disabled:opacity-60"
              title="Simpan seluruh project + aset GLB ke file .3dpr4y sekarang"
            >
              <Save size={11} />
              {saving ? 'Menyimpan...' : 'Simpan .3dpr4y'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setDismissedKey(instanceKey)}
            className="p-0.5 rounded opacity-75 hover:opacity-100 hover:bg-white/15"
            aria-label="Sembunyikan pengumuman sementara"
            title="Sembunyikan sementara"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
