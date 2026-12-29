import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  Building2,
  Layers,
  ArrowRight,
  Search,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { COMMERCIAL_PROJECT_TEMPLATES } from '../data/projectTemplates';
import {
  INDONESIA_HOUSE_TEMPLATES,
  buildIndonesiaTemplateProject,
} from '../engine/indonesiaHouseTemplates';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import {
  CATEGORY_LABEL_MAP,
  TEMPLATE_CATEGORIES,
  fetchPortalTemplates,
  mergeTemplateCatalog,
} from '../utils/templateCatalogClient';

function formatRupiahShort(val) {
  const n = Number(val || 0);
  if (!n || n <= 0) return '';
  if (n >= 1_000_000_000) return 'Rp ' + (n / 1_000_000_000).toFixed(2).replace('.', ',') + ' M';
  return 'Rp ' + Math.round(n / 1_000_000).toLocaleString('id-ID') + ' jt';
}

export default function TemplateGalleryModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.templateGallery));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const loadTemplateProject = useBimStore((s) => s.loadTemplateProject);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const licenseInfo = useBimStore((s) => s.licenseInfo);

  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [remoteData, setRemoteData] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const entitlements = useMemo(() => getEditionEntitlements(licenseInfo), [licenseInfo]);

  const syncFromAdmin = useCallback(async () => {
    setSyncing(true);
    const data = await fetchPortalTemplates();
    if (data) setRemoteData(data);
    setSyncing(false);
  }, []);

  useEffect(() => {
    if (isOpen) syncFromAdmin();
  }, [isOpen, syncFromAdmin]);

  const allTemplates = useMemo(
    () =>
      mergeTemplateCatalog({
        houseTemplates: INDONESIA_HOUSE_TEMPLATES,
        buildHouseTemplate: buildIndonesiaTemplateProject,
        commercialTemplates: COMMERCIAL_PROJECT_TEMPLATES,
        remoteData,
      }),
    [remoteData]
  );

  const categoryCounts = useMemo(() => {
    const counts = { all: allTemplates.length };
    for (const c of TEMPLATE_CATEGORIES) {
      if (c.id !== 'all') counts[c.id] = 0;
    }
    for (const tpl of allTemplates) {
      counts[tpl.category] = (counts[tpl.category] || 0) + 1;
    }
    return counts;
  }, [allTemplates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTemplates
      .filter((t) => (category === 'all' ? true : t.category === category))
      .filter((t) =>
        q
          ? t.name.toLowerCase().includes(q) ||
            t.subtitle.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.tag.toLowerCase().includes(q) ||
            (CATEGORY_LABEL_MAP[t.category] || '').toLowerCase().includes(q)
          : true
      );
  }, [allTemplates, category, query]);

  if (!isOpen) return null;

  const canUseTier = (tier) => {
    const t = String(tier || 'FREE').toUpperCase();
    if (t === 'FREE') return true;
    if (t === 'PRO') return Boolean(entitlements.proActive);
    if (t === 'ENTERPRISE') return Boolean(entitlements.enterpriseActive);
    return true;
  };

  const handleSelectTemplate = (tpl) => {
    if (!canUseTier(tpl.tier)) {
      setStatusMessage?.(`Template "${tpl.name}" memerlukan lisensi ${tpl.tier}.`);
      return;
    }
    if (!tpl.canBuild) {
      setStatusMessage?.(`Template "${tpl.name}" belum memiliki file geometri 3D dari admin.`);
      return;
    }
    const built = tpl.build();
    if (!built || !Array.isArray(built.elements) || built.elements.length === 0) {
      setStatusMessage?.(`Data 3D template "${tpl.name}" kosong atau belum valid.`);
      return;
    }
    loadTemplateProject(built);
    setStatusMessage?.(
      `Salinan "${tpl.name}" dimuat (${built.elements.length} elemen) — bebas diedit & simpan ke proyek pribadi Anda.`
    );
    setCommercialModal('templateGallery', false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') setCommercialModal('templateGallery', false);
      }}
    >
      <div className="w-full max-w-5xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Building2 size={17} className="text-sky-400" />
              Galeri Template Bangunan Terpadu ({allTemplates.length} Model)
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
              <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
              <span>
                Setiap template dimuat sebagai <strong>salinan pribadi</strong> — edit &amp; simpan sesuka hati tanpa mengubah template sistem/admin.
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={syncFromAdmin}
              title="Sinkronkan daftar & update template terbaru dari Admin Panel"
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-cyan-300 flex items-center gap-1.5 transition"
            >
              <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Sinkron...' : 'Sinkron Admin'}
            </button>
            <button
              type="button"
              onClick={() => setCommercialModal('templateGallery', false)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category tabs + Search */}
        <div className="px-5 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {TEMPLATE_CATEGORIES.map((c) => {
              const count = categoryCounts[c.id] || 0;
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition flex items-center gap-1.5 ${
                    active
                      ? 'bg-sky-600 text-white shadow'
                      : 'bg-slate-950 border border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-white'
                  }`}
                >
                  <span>{c.label}</span>
                  <span className={`px-1.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-60">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari rumah, ruko, kos, gedung..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-400">
              Belum ada template pada kategori atau pencarian ini.
              <div className="mt-1 text-[11px] text-slate-500">
                Admin dapat menambah template baru (Gedung, Toko, Kos, Rumah) melalui Admin Panel → Template Bangunan.
              </div>
            </div>
          ) : (
            filtered.map((tpl) => {
              const allowed = canUseTier(tpl.tier);
              const priceLabel = formatRupiahShort(tpl.priceIdr);
              return (
                <div
                  key={`${tpl.source}-${tpl.id}`}
                  className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-sky-500/70 transition flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    {tpl.previewUrl ? (
                      <div className="w-full h-28 rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                        <img src={tpl.previewUrl} alt={tpl.name} className="w-full h-full object-cover" />
                      </div>
                    ) : null}

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9.5px] font-bold text-slate-300 uppercase">
                            {CATEGORY_LABEL_MAP[tpl.category] || 'Lainnya'}
                          </span>
                          {tpl.source === 'admin' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-[9.5px] font-bold text-amber-300 inline-flex items-center gap-0.5">
                              <Sparkles size={9} /> Admin
                            </span>
                          )}
                          {tpl.source === 'house12' && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-[9.5px] font-bold text-emerald-300">
                              + Furnitur
                            </span>
                          )}
                          {tpl.hasCustomJson && tpl.source !== 'admin' && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-[9.5px] font-bold text-cyan-300">
                              Update Admin
                            </span>
                          )}
                        </div>
                        <h3 className="text-[13px] font-extrabold text-white leading-snug">{tpl.name}</h3>
                        <div className="text-[10.5px] font-semibold text-cyan-300 mt-0.5">{tpl.subtitle}</div>
                      </div>
                      {tpl.tier && tpl.tier !== 'FREE' && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-950 border border-purple-500/40 text-[9.5px] font-bold text-purple-200 shrink-0">
                          {tpl.tier}
                        </span>
                      )}
                    </div>

                    {tpl.description && (
                      <p className="text-[10.5px] text-slate-400 leading-relaxed line-clamp-3">{tpl.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300 pt-0.5">
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 flex items-center gap-1">
                        <Layers size={10} className="text-amber-400" /> {tpl.stories} Lt
                      </span>
                      {tpl.areaM2 > 0 && (
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                          LB {tpl.areaM2} m²
                        </span>
                      )}
                      {tpl.landAreaM2 > 0 && (
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                          LT {tpl.landAreaM2} m²
                        </span>
                      )}
                      {priceLabel && (
                        <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/35 text-emerald-300">
                          {priceLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    disabled={!allowed || !tpl.canBuild}
                    className={`w-full py-2 rounded-xl text-[11.5px] font-extrabold flex items-center justify-center gap-1.5 shadow transition ${
                      !allowed
                        ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                        : !tpl.canBuild
                        ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                        : 'bg-sky-600 hover:bg-sky-500 text-white'
                    }`}
                  >
                    {!allowed ? (
                      <>
                        <Lock size={12} /> Khusus {tpl.tier}
                      </>
                    ) : !tpl.canBuild ? (
                      <span>Menunggu JSON 3D Admin</span>
                    ) : (
                      <>
                        <span>Gunakan Salinan Template</span>
                        <ArrowRight size={13} />
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
