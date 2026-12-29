import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Crown,
  ShieldAlert,
  Cpu,
  Package,
  CheckCircle2,
  AlertTriangle,
  X,
  Layers,
  Sparkles,
  KeyRound,
  Upload,
  Lock,
  Trash2,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { checkWebGpuSupport, probeEnterprisePackage } from './bridgeProtocol';
import {
  LOCAL_DEV_UNLOCK_ALL,
  verifyEnterpriseLicense,
  saveVerifiedLicenseRecord,
  clearSavedLicenseRecord,
  loadAndVerifyActiveLicense,
} from './licenseVerifier';

/**
 * Warning, pre-flight check & real ECDSA P-256 offline license activation modal
 * shown whenever the user chooses Mode -> Enterprise.
 *
 * - Verifies `license.json` OR compact `ENT1.<payload>.<sig>` token 100% offline.
 * - Private signing key lives strictly in the Owner Admin Panel / _owner_license_tools.
 * - Enforces Enterprise access & displays 30-day Offline AI trial vs Subscription status.
 */
export default function EnterpriseWarningModal() {
  const open = useBimStore((s) => Boolean(s.showEnterpriseWarning));
  const setOpen = useBimStore((s) => s.setShowEnterpriseWarning);
  const setRenderQualityMode = useBimStore((s) => s.setRenderQualityMode);
  const setEnterpriseEngine = useBimStore((s) => s.setEnterpriseEngine);
  const setLicenseInfo = useBimStore((s) => s.setLicenseInfo);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const [checking, setChecking] = useState(false);
  const [gpuInfo, setGpuInfo] = useState(null);
  const [pkgInfo, setPkgInfo] = useState(null);
  const [licenseInput, setLicenseInput] = useState('');
  const [verifiedState, setVerifiedState] = useState(null); // { valid, license, entitlements, source, error }
  const [verifying, setVerifying] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setChecking(true);
    Promise.all([checkWebGpuSupport(), probeEnterprisePackage(), loadAndVerifyActiveLicense()]).then(
      ([gpu, pkg, licRes]) => {
        if (!alive) return;
        setGpuInfo(gpu);
        setPkgInfo(pkg);
        setVerifiedState(licRes);
        if (licRes?.valid && licRes.license) {
          setLicenseInfo(licRes.license);
        } else {
          setLicenseInfo(null);
        }
        setChecking(false);
      }
    );
    return () => {
      alive = false;
    };
  }, [open, setLicenseInfo]);

  if (!open) return null;

  const isLicensed = Boolean(
    LOCAL_DEV_UNLOCK_ALL || (verifiedState?.valid && verifiedState?.entitlements?.enterpriseActive)
  );
  const isRealEntLicensed = Boolean(verifiedState?.valid && verifiedState?.entitlements?.enterpriseActive);
  const isProWebLicensed = Boolean(
    !LOCAL_DEV_UNLOCK_ALL &&
      verifiedState?.valid &&
      !verifiedState?.entitlements?.enterpriseActive &&
      verifiedState?.entitlements?.proActive
  );
  const activeLic = isRealEntLicensed
    ? verifiedState.license
    : LOCAL_DEV_UNLOCK_ALL
    ? {
        companyName: 'Local Testing Mode',
        licenseId: 'DEV-LOCAL-OPEN',
        edition: 'Enterprise Studio (Uji Lokal)',
        welcomeMessage: 'Lisensi Enterprise sementara dibuka untuk pengujian lokal. Kode lisensi tetap aman dan dapat diaktifkan kembali kapan saja.',
        enterpriseExpiresAt: null,
      }
    : null;
  const proWebLic = isProWebLicensed ? verifiedState.license : null;
  const ent = verifiedState?.entitlements || null;
  const canLaunchStandalone = Boolean(isLicensed && pkgInfo?.viewerHtmlFound);

  const runVerifyInput = async (rawValue, source = 'manual') => {
    setVerifying(true);
    try {
      const res = await verifyEnterpriseLicense(rawValue);
      setVerifiedState({ ...res, source });
      if (res.valid && res.license) {
        saveVerifiedLicenseRecord(res.license);
        setLicenseInfo(res.license);
        setLicenseInput('');
        setStatusMessage(`Lisensi Enterprise terverifikasi: ${res.license.companyName}`);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleLicenseFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await runVerifyInput(text, 'file');
    } catch {
      setVerifiedState({ valid: false, error: 'Gagal membaca file license.json.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleVerifyPaste = async () => {
    if (!licenseInput.trim()) return;
    await runVerifyInput(licenseInput.trim(), 'paste');
  };

  const handleClearLicense = () => {
    clearSavedLicenseRecord();
    setLicenseInfo(null);
    setVerifiedState({ valid: false, source: 'none', error: '' });
    setStatusMessage('Lisensi Enterprise telah dilepas dari browser ini.');
  };

  const launchInternalWebGL2 = () => {
    if (!isLicensed) return;
    setEnterpriseEngine('webgl2');
    setRenderQualityMode('enterprise');
    setOpen(false);
    setStatusMessage(`Mode PR4Y Enterprise (${activeLic.companyName}) aktif — WebGL2 Internal.`);
  };

  const launchStandaloneEnterprise = () => {
    if (!isLicensed || !pkgInfo?.viewerHtmlFound) return;
    setEnterpriseEngine('webgpu');
    setRenderQualityMode('enterprise');
    setOpen(false);
    setStatusMessage(
      `PR4Y Enterprise Studio (${activeLic.companyName}) aktif — sync 1:1 berjalan.`
    );
  };

  const formatDateId = (iso) => {
    if (!iso) return 'Tanpa batas';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-violet-500/45 shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-gradient-to-r from-violet-950/80 via-slate-900 to-cyan-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-500/25 border border-violet-400/50 flex items-center justify-center">
              <Crown size={18} className="text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                PR4Y Enterprise Mode
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                    isLicensed
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                  }`}
                >
                  {isLicensed ? 'LICENSED' : 'LOCKED'}
                </span>
              </h3>
              <p className="text-[10.5px] text-slate-300">
                Aktivasi Lisensi Digital ECDSA P-256 (100% Verifikasi Offline)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          {/* Verified License Card OR License Activation Input */}
          {isLicensed && activeLic ? (
            <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/45 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {activeLic.logoDataUrl ? (
                    <img
                      src={activeLic.logoDataUrl}
                      alt="Logo"
                      className="w-9 h-9 rounded-lg object-contain bg-white/10 p-0.5 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                      <CheckCircle2 size={18} className="text-emerald-300" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-emerald-100 text-[13px] truncate">
                      {activeLic.companyName}
                    </div>
                    <div className="text-[10px] font-mono text-emerald-300/90 truncate">
                      {activeLic.licenseId} • {activeLic.edition || 'Enterprise'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearLicense}
                  className="px-2 py-1 rounded-md bg-slate-900/80 hover:bg-rose-900/70 border border-slate-700 text-[10px] font-bold text-slate-300 hover:text-rose-200 flex items-center gap-1 shrink-0 transition"
                  title="Lepas atau ganti lisensi"
                >
                  <Trash2 size={10} /> Ganti
                </button>
              </div>

              {activeLic.welcomeMessage && (
                <p className="text-[11px] text-emerald-100/90 leading-snug">{activeLic.welcomeMessage}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] pt-1 border-t border-emerald-500/25">
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[9.5px]">Enterprise Studio</span>
                  <strong className="text-emerald-300">
                    {LOCAL_DEV_UNLOCK_ALL && !isRealEntLicensed
                      ? 'Terbuka (Uji Lokal)'
                      : `Aktif (${activeLic.enterpriseExpiresAt ? `s/d ${formatDateId(activeLic.enterpriseExpiresAt)}` : 'Permanen'})`}
                  </strong>
                </div>
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <span className="text-slate-400 block text-[9.5px]">
                    Offline AI ({ent?.offlineAiPlan === 'subscription' ? 'Langganan' : LOCAL_DEV_UNLOCK_ALL && !isRealEntLicensed ? 'Uji Lokal' : 'Trial 30 Hari'})
                  </span>
                  {LOCAL_DEV_UNLOCK_ALL && !isRealEntLicensed ? (
                    <strong className="text-cyan-300">Aktif • Tanpa kunci lokal</strong>
                  ) : ent?.clockTampered ? (
                    <strong className="text-rose-300">Perlu sinkronisasi (jam mundur)</strong>
                  ) : ent?.offlineAiActive ? (
                    <strong className="text-cyan-300">
                      Aktif • {ent.offlineAiDaysLeft !== null ? `sisa ${ent.offlineAiDaysLeft} hari` : 'Penuh'}
                    </strong>
                  ) : (
                    <strong className="text-amber-300">Berakhir ({formatDateId(activeLic.offlineAiExpiresAt)})</strong>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-950/85 border border-violet-500/40 space-y-2.5">
              {isProWebLicensed && proWebLic && (
                <div className="rounded-lg bg-sky-950/50 border border-sky-400/45 px-2.5 py-2 text-[10.5px] text-sky-100 flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-sky-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-sky-200">
                      Lisensi Pro Website Aktif ({proWebLic.licenseId})
                    </div>
                    <div className="text-sky-200/85">
                      {proWebLic.companyName} — Fitur Pro, update model 3D online, model konstruksi, &amp; video unlimited aktif. Masukkan lisensi <strong>Enterprise</strong> di bawah untuk membuka WebGPU Studio.
                    </div>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-violet-200 flex items-center gap-1.5">
                  <KeyRound size={13} className="text-amber-300" /> Masukkan Lisensi Enterprise
                </label>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-500 text-[10.5px] font-bold text-white flex items-center gap-1 transition"
                >
                  <Upload size={11} /> Upload license.json
                </button>
                <input ref={fileRef} type="file" accept=".json,.txt" className="hidden" onChange={handleLicenseFile} />
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value)}
                  placeholder="Tempel token ENT1.xxx.yyy atau isi license.json..."
                  className="flex-1 rounded-lg bg-slate-900 border border-slate-700 focus:border-violet-400 outline-none px-2.5 py-1.5 text-[11px] font-mono text-white"
                />
                <button
                  type="button"
                  onClick={handleVerifyPaste}
                  disabled={verifying || !licenseInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-[11px] font-bold text-white shrink-0"
                >
                  {verifying ? 'Cek...' : 'Verifikasi'}
                </button>
              </div>

              {verifiedState?.error && (
                <div className="text-[10.5px] text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                  <AlertTriangle size={12} className="shrink-0 mt-0.5 text-rose-400" />
                  <span>{verifiedState.error}</span>
                </div>
              )}

              <p className="text-[10px] text-slate-400 leading-snug">
                Letakkan <code className="text-violet-300">license.json</code> di dalam{' '}
                <code className="text-violet-300">public/enterprise/</code> agar terdeteksi otomatis, atau upload /
                tempel token yang diterbitkan dari Admin Panel. Pembelian ZIP Enterprise sudah termasuk{' '}
                <strong className="text-amber-200">Offline AI 1 bulan (trial_30d)</strong>.
              </p>
            </div>
          )}

          {/* Anti-Redistribution & Compatibility Notice */}
          <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/35 flex items-start gap-2 text-amber-100">
            <ShieldAlert size={15} className="text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[10.5px] leading-snug">
              Lisensi bersifat tunggal per perusahaan. <strong>Dilarang membagikan ulang file ZIP plugin atau license.json</strong>. Bentuk bangunan, sambungan atap, &amp; RAB tetap <strong>1:1</strong> dengan 3D Biasa &amp; V-Ray.
            </p>
          </div>

          {/* Pre-flight Diagnostics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
              <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Cpu size={12} className="text-cyan-400" /> Status GPU
              </div>
              {checking ? (
                <div className="text-[11px] text-slate-300">Memeriksa adapter GPU...</div>
              ) : gpuInfo?.supported ? (
                <div className="text-[11px] text-emerald-300 flex items-start gap-1">
                  <CheckCircle2 size={13} className="shrink-0 mt-0.5" />
                  <span>WebGPU Ready ({gpuInfo.adapterName})</span>
                </div>
              ) : (
                <div className="text-[11px] text-sky-300 flex items-start gap-1">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                  <span>WebGL2 HDR Fallback aktif</span>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
              <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Package size={12} className="text-violet-400" /> Paket /enterprise/
              </div>
              {checking ? (
                <div className="text-[11px] text-slate-300">Memeriksa folder plugin...</div>
              ) : (
                <div className="space-y-0.5 text-[10.5px]">
                  <div className={pkgInfo?.manifestFound ? 'text-emerald-300' : 'text-amber-300'}>
                    • manifest.json:{' '}
                    {pkgInfo?.manifestFound ? `Terdeteksi (v${pkgInfo.manifest?.version || '1.0'})` : 'Belum ada'}
                  </div>
                  <div className={pkgInfo?.viewerHtmlFound ? 'text-emerald-300' : 'text-rose-300'}>
                    • Studio Viewer:{' '}
                    {pkgInfo?.viewerHtmlFound ? 'Siap dijalankan' : 'Belum terpasang di public/enterprise/'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={launchInternalWebGL2}
              disabled={!isLicensed}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-violet-400/40 text-violet-200 font-bold flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isLicensed ? <Layers size={13} /> : <Lock size={12} />} WebGL2 Internal
            </button>
            <button
              type="button"
              onClick={launchStandaloneEnterprise}
              disabled={!canLaunchStandalone}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-amber-500 to-cyan-400 hover:from-amber-300 hover:to-cyan-300 text-slate-950 font-black flex items-center gap-1.5 shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed"
              title={
                !isLicensed
                  ? 'Verifikasi lisensi Enterprise terlebih dahulu'
                  : canLaunchStandalone
                  ? 'Aktifkan dan luncurkan PR4Y Enterprise Studio Viewer'
                  : 'Ekstrak paket ZIP plugin ke public/enterprise/ terlebih dahulu'
              }
            >
              {isLicensed ? <Sparkles size={13} /> : <Lock size={13} />} Aktivasi &amp; Launch Enterprise
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
