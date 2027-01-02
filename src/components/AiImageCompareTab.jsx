import React, { useEffect, useRef, useState } from 'react';
import {
  Camera, CheckCircle2, CloudOff, CloudUpload, Download, ExternalLink,
  Image as ImageIcon, Loader2, Sparkles, Upload, AlertTriangle
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import BeforeAfterSlider from './BeforeAfterSlider';
import { saveMediaHistoryItem, updateMediaHistoryItem } from '../utils/aiMediaHistoryDb';

const QUICK_PROMPTS = [
  {
    label: 'Modern Tropis',
    text: 'Ubah fasad menjadi arsitektur modern tropis dengan aksen kayu ulin, kaca lebar, dinding putih bersih, taman hijau rindang, pencahayaan alami realistis, foto arsitektur profesional.',
  },
  {
    label: 'Golden Hour',
    text: 'Render fotorealistis saat sore golden hour, sinar matahari hangat keemasan, lampu eksterior menyala lembut, langit dramatis, refleksi kaca tajam, detail material nyata.',
  },
  {
    label: 'Malam Mewah',
    text: 'Suasana malam mewah, pencahayaan warm LED di kanopi, fasad dan taman, langit senja biru tua, refleksi kaca hangat, foto arsitektur ultra realistis.',
  },
  {
    label: 'Skandinavia',
    text: 'Gaya minimalis Skandinavia bersih, warna putih gading & kayu terang, kaca hitam ramping, halaman rapi dengan kerikil dan tanaman hijau sederhana.',
  },
  {
    label: 'Interior Japandi',
    text: 'Render interior gaya Japandi hangat, dinding plester putih krem, furnitur kayu oak terang, pencahayaan alami lembut dari jendela, tekstur kain linen realistis, foto arsitektur majalah.',
  },
  {
    label: 'Interior Luxury',
    text: 'Interior modern luxury dengan aksen marmer putih urat abu, warm LED cove lighting di plafon, sofa velvet nyaman, refleksi lantai granit halus, detail fotorealistis.',
  },
  {
    label: 'Cafe Industrial',
    text: 'Interior kafe industrial estetik, dinding bata ekspos, beton poles, lampu gantung Edison hangat, aksen besi hitam & kayu jati, suasana cozy realistis.',
  },
];

function downloadDataUrl(dataUrl, fileName) {
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
}

export default function AiImageCompareTab({
  onStatusChange,
  onHistorySaved,
}) {
  const projectName = useBimStore((s) => s.budgetConfig?.projectName || '3d-pr4y');
  const fileInputRef = useRef(null);

  const [beforeSrc, setBeforeSrc] = useState(null);
  const [sourceLabel, setSourceLabel] = useState('');
  const [prompt, setPrompt] = useState(QUICK_PROMPTS[0].text);
  const [afterSrc, setAfterSrc] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mediaStatus, setMediaStatus] = useState(null);
  const [driveState, setDriveState] = useState(null); // { uploaded, url, folder, message, reason }
  const [savedRecordId, setSavedRecordId] = useState(null);
  const [uploadingDrive, setUploadingDrive] = useState(false);

  const refreshStatus = async () => {
    try {
      const res = await fetch('/api/v1/ai/media/status', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        setMediaStatus(json);
        onStatusChange?.(json);
      }
    } catch {
      // offline/standalone fallback
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const handleUploadFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar (PNG, JPG, atau WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setBeforeSrc(String(reader.result));
      setSourceLabel(`Unggahan: ${file.name}`);
      setAfterSrc(null);
      setDriveState(null);
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureViewport = () => {
    setErrorMsg('');
    try {
      let dataUrl = null;
      if (typeof window.__PR4Y_CAPTURE_VIEWPORT__ === 'function') {
        dataUrl = window.__PR4Y_CAPTURE_VIEWPORT__();
      }
      if (!dataUrl) {
        const canvas = document.querySelector('canvas');
        if (canvas) dataUrl = canvas.toDataURL('image/png');
      }
      if (!dataUrl) {
        setErrorMsg('Viewport 3D belum siap. Pastikan tampilan 3D aktif lalu coba lagi.');
        return;
      }
      setBeforeSrc(dataUrl);
      setSourceLabel('Sudut Editor Aktif');
      setAfterSrc(null);
      setDriveState(null);
    } catch {
      setErrorMsg('Gagal menangkap layar editor 3D. Coba unggah screenshot manual.');
    }
  };

  const handleGenerate = async () => {
    if (!beforeSrc) {
      setErrorMsg('Pilih gambar dulu: Unggah Gambar atau ambil dari Sudut Editor Aktif.');
      return;
    }
    if (!prompt.trim()) {
      setErrorMsg('Masukkan prompt perubahan gambar terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setDriveState(null);
    try {
      const slug = projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 32) || 'pr4y';
      const res = await fetch('/api/v1/ai/image', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          imageDataUrl: beforeSrc,
          saveToDrive: true,
          fileNamePrefix: slug,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || `Gagal generate gambar (HTTP ${res.status}).`);
      }

      setAfterSrc(json.afterDataUrl);
      const nextDrive = {
        uploaded: Boolean(json.driveUploaded),
        url: json.driveUrl || null,
        folder: json.driveFolder || '3D-PR4Y Hasil AI',
        reason: json.driveReason || null,
        message: json.driveMessage || null,
      };
      setDriveState(nextDrive);

      const saved = await saveMediaHistoryItem({
        kind: 'image',
        title: `${projectName} — AI Gambar`,
        prompt: prompt.trim(),
        sourceLabel: sourceLabel || 'Gambar',
        model: json.model || mediaStatus?.image?.model || 'AI Gambar',
        beforeDataUrl: beforeSrc,
        afterDataUrl: json.afterDataUrl,
        previewDataUrl: json.afterDataUrl,
        driveUploaded: nextDrive.uploaded,
        driveUrl: nextDrive.url,
        driveMessage: nextDrive.message,
      });
      setSavedRecordId(saved.id);
      onHistorySaved?.(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi server AI Gambar.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryDriveUpload = async () => {
    if (!afterSrc) return;
    setUploadingDrive(true);
    setErrorMsg('');
    try {
      const slug = projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 32) || 'pr4y';
      const res = await fetch('/api/v1/member/drive/upload', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: afterSrc,
          fileName: `${slug}-after-${Date.now()}.png`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.uploaded) {
        setDriveState({
          uploaded: false,
          url: null,
          reason: json.reason || 'upload_failed',
          message: json.message || 'Gagal upload ke Google Drive.',
        });
        return;
      }
      const nextDrive = {
        uploaded: true,
        url: json.driveUrl,
        folder: json.folderName || '3D-PR4Y Hasil AI',
        reason: null,
        message: json.message,
      };
      setDriveState(nextDrive);
      if (savedRecordId) {
        await updateMediaHistoryItem(savedRecordId, {
          driveUploaded: true,
          driveUrl: nextDrive.url,
          driveMessage: nextDrive.message,
        });
        onHistorySaved?.();
      }
    } finally {
      setUploadingDrive(false);
    }
  };

  const imageRouteReady = Boolean(mediaStatus?.image?.ready);
  const driveConnected = Boolean(mediaStatus?.googleDriveConnected);
  const slug = projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 32) || 'pr4y';

  return (
    <div className="p-3 rounded-xl bg-slate-950/95 border border-emerald-500/45 space-y-3 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[12px] font-black text-emerald-200 flex items-center gap-1.5">
            <ImageIcon size={14} className="text-emerald-300" />
            AI Gambar &amp; Before/After Slider
          </div>
          <p className="text-[10.5px] text-slate-400">
            Unggah gambar atau ambil sudut editor 3D aktif → masukkan prompt → bandingkan hasil dengan slider interaktif.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
              imageRouteReady
                ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                : 'bg-amber-950/70 border-amber-500/50 text-amber-300'
            }`}
          >
            {imageRouteReady
              ? `Siap • ${mediaStatus.image.model} (${mediaStatus.image.creditCost} kr)`
              : 'Jalur Admin Belum Diisi'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${
              driveConnected
                ? 'bg-cyan-950/70 border-cyan-500/40 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {driveConnected ? 'Drive Terhubung' : 'Drive Belum Aktif'}
          </span>
        </div>
      </div>

      {/* Source selector buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-[11px] font-bold flex items-center gap-1.5"
        >
          <Upload size={13} className="text-cyan-300" /> Unggah Gambar
        </button>
        <button
          type="button"
          onClick={handleCaptureViewport}
          className="px-3 py-1.5 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 border border-emerald-500/60 text-white text-[11px] font-bold flex items-center gap-1.5"
        >
          <Camera size={13} /> Ambil Sudut Editor Aktif
        </button>
        {sourceLabel ? (
          <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/50 border border-cyan-800/50 px-2 py-0.5 rounded">
            {sourceLabel}
          </span>
        ) : null}
      </div>

      {/* Preview before generation */}
      {beforeSrc && !afterSrc && (
        <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
          <img
            src={beforeSrc}
            alt="Preview sumber gambar"
            className="w-full max-h-56 object-contain bg-slate-950"
          />
        </div>
      )}

      {/* Interactive Before / After Slider after generation */}
      {beforeSrc && afterSrc && (
        <BeforeAfterSlider
          beforeSrc={beforeSrc}
          afterSrc={afterSrc}
          beforeLabel="BEFORE"
          afterLabel="AFTER"
        />
      )}

      {/* Prompt input & quick presets */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              onClick={() => setPrompt(qp.text)}
              className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold border border-slate-700"
            >
              {qp.label}
            </button>
          ))}
        </div>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Tulis instruksi perubahan gambar (gaya fasad, pencahayaan, material, taman)..."
          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-[11.5px] text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">
            Hasil otomatis tersimpan ke <strong>Rekaman</strong> (IndexedDB browser){driveConnected ? ' & Google Drive.' : '.'}
          </span>
          <button
            type="button"
            disabled={busy || !beforeSrc || !imageRouteReady}
            onClick={handleGenerate}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11.5px] font-bold flex items-center gap-1.5 disabled:opacity-45"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {busy ? 'Memproses Gambar...' : 'Generate Gambar AI'}
          </button>
        </div>
      </div>

      {!imageRouteReady && (
        <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[10.5px] flex items-start gap-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-300" />
          <span>
            Jalur AI Gambar belum diaktifkan oleh Admin. Silakan isi di <strong>Admin Panel → AI Models → Jalur Khusus AI Gambar &amp; AI Video</strong>.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
          {errorMsg}
        </div>
      )}

      {/* Google Drive Result Message Box */}
      {afterSrc && driveState && (
        <div
          className={`p-3 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            driveState.uploaded
              ? 'bg-emerald-950/55 border-emerald-500/50 text-emerald-100'
              : 'bg-slate-900/95 border-amber-500/45 text-amber-100'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {driveState.uploaded ? (
              <CheckCircle2 size={16} className="text-emerald-300 shrink-0 mt-0.5" />
            ) : (
              <CloudOff size={16} className="text-amber-300 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold">
                {driveState.uploaded
                  ? `Tersimpan otomatis ke Google Drive (${driveState.folder || '3D-PR4Y Hasil AI'})`
                  : 'Belum ter-upload ke Google Drive'}
              </div>
              <div className="text-[10px] opacity-85">
                {driveState.uploaded
                  ? 'Anda juga tetap bisa mengunduh atau melihat ulang kapan saja di menu Rekaman.'
                  : `${driveState.message || 'Silakan unduh hasil gambar secara manual atau hubungkan Google Drive.'}`}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {driveState.uploaded && driveState.url ? (
              <a
                href={driveState.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] flex items-center gap-1"
              >
                <ExternalLink size={12} /> Buka Google Drive
              </a>
            ) : driveConnected ? (
              <button
                type="button"
                disabled={uploadingDrive}
                onClick={handleRetryDriveUpload}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-[10.5px] flex items-center gap-1 disabled:opacity-50"
              >
                <CloudUpload size={12} /> {uploadingDrive ? 'Mengunggah...' : 'Upload ke Drive'}
              </button>
            ) : (
              <a
                href="/api/v1/auth/google?drive=1&next=/3d"
                className="px-2.5 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white font-bold text-[10.5px] flex items-center gap-1"
              >
                <CloudUpload size={12} /> Hubungkan Drive
              </a>
            )}
            <button
              type="button"
              onClick={() => downloadDataUrl(afterSrc, `${slug}-after.png`)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-[10.5px] flex items-center gap-1"
            >
              <Download size={12} /> Download
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
