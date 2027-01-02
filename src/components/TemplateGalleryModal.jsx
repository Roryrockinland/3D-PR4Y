import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Building2,
  Layers,
  ArrowRight,
  Search,
  ShieldCheck,
  Sparkles,
  Lock,
  Globe,
  Box,
  LayoutGrid,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { COMMERCIAL_PROJECT_TEMPLATES } from '../data/projectTemplates';
import {
  INDONESIA_HOUSE_TEMPLATES,
  buildIndonesiaTemplateProject,
} from '../engine/indonesiaHouseTemplates';
import {
  GLOBAL_ARCHITECTURAL_STYLES,
  applyGlobalArchitecturalStyle,
} from '../engine/architecturalStyleCatalog';
import { getEditionEntitlements } from '../enterprise/licenseVerifier';
import {
  CATEGORY_LABEL_MAP,
  TEMPLATE_CATEGORIES,
  TEMPLATE_COUNTRIES,
  fetchPortalTemplates,
  mergeTemplateCatalog,
} from '../utils/templateCatalogClient';
import {
  render2dPlanThumbDataUrl,
  render3dIsoThumbDataUrl,
} from '../utils/projectThumbnails';

function formatRupiahShort(val) {
  const n = Number(val || 0);
  if (!n || n <= 0) return '';
  if (n >= 1_000_000_000) return 'Rp ' + (n / 1_000_000_000).toFixed(2).replace('.', ',') + ' M';
  return 'Rp ' + Math.round(n / 1_000_000).toLocaleString('id-ID') + ' jt';
}

function PreviewImage({ elements, fallbackUrl, mode, onChangeMode, cacheKey, cacheRef, accentColor }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    const key = `${mode}:${cacheKey}`;
    if (cacheRef.current.has(key)) {
      setSrc(cacheRef.current.get(key));
      return;
    }
    if (Array.isArray(elements) && elements.length > 0) {
      const rendered =
        mode === '2d'
          ? render2dPlanThumbDataUrl(elements, 440, 260)
          : render3dIsoThumbDataUrl(elements, 440, 260, { accentColor });
      if (rendered) {
        cacheRef.current.set(key, rendered);
        setSrc(rendered);
        return;
      }
    }
    setSrc(fallbackUrl || '');
  }, [elements, fallbackUrl, mode, cacheKey, cacheRef, accentColor]);

  const toggleBar = onChangeMode ? (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute top-2 right-2 z-10 inline-flex items-center rounded-lg bg-slate-950/90 border border-slate-700/90 p-0.5 text-[9.5px] font-extrabold shadow-lg backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={() => onChangeMode('2d')}
        className={`px-1.5 py-0.5 rounded-md flex items-center gap-0.5 transition ${
          mode === '2d' ? 'bg-cyan-600 text-white shadow' : 'text-slate-300 hover:text-white'
        }`}
        title="Lihat Denah 2D"
      >
        <LayoutGrid size={10} /> 2D
      </button>
      <button
        type="button"
        onClick={() => onChangeMode('3d')}
        className={`px-1.5 py-0.5 rounded-md flex items-center gap-0.5 transition ${
          mode === '3d' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
        }`}
        title="Lihat Model 3D"
      >
        <Box size={10} /> 3D
      </button>
    </div>
  ) : null;

  if (!src) {
    return (
      <div className="w-full h-36 rounded-xl border border-slate-800 bg-slate-900/90 flex items-center justify-center text-[10.5px] text-slate-500 font-mono relative">
        {toggleBar}
        {mode === '2d' ? 'Preview 2D belum tersedia' : 'Preview 3D belum tersedia'}
      </div>
    );
  }

  return (
    <div className="w-full h-36 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 relative">
      {toggleBar}
      <img src={src} alt={cacheKey} className="w-full h-full object-contain bg-[#182235]" loading="lazy" />
    </div>
  );
}

function LazyTemplateCardPreview({ tpl, displayMode, cardMode, onChangeCardMode, cacheRef }) {
  const effectiveMode = cardMode || (tpl.displayMode === '2d' ? '2d' : tpl.displayMode === '3d' ? '3d' : displayMode);
  const elements = useMemo(() => {
    if (!tpl.canBuild) return [];
    const builtKey = `__built:${tpl.source}:${tpl.id}`;
    if (cacheRef.current.has(builtKey)) return cacheRef.current.get(builtKey);
    try {
      const built = tpl.build();
      const els = Array.isArray(built?.elements) ? built.elements : [];
      cacheRef.current.set(builtKey, els);
      return els;
    } catch {
      return [];
    }
  }, [tpl, cacheRef]);

  return (
    <PreviewImage
      elements={elements}
      fallbackUrl={tpl.previewUrl}
      mode={effectiveMode}
      onChangeMode={onChangeCardMode}
      cacheKey={`tpl:${tpl.source}:${tpl.id}`}
      cacheRef={cacheRef}
      accentColor={tpl.accentColor}
    />
  );
}

export default function TemplateGalleryModal() {
  const isOpen = useBimStore((s) => Boolean(s.commercialModals?.templateGallery));
  const setCommercialModal = useBimStore((s) => s.setCommercialModal);
  const loadTemplateProject = useBimStore((s) => s.loadTemplateProject);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);
  const licenseInfo = useBimStore((s) => s.licenseInfo);
  const activeElements = useBimStore((s) => s.elements);

  const [galleryTab, setGalleryTab] = useState('templates'); // 'templates' | 'styles'
  const [displayMode, setDisplayMode] = useState('3d'); // '3d' | '2d'
  const [cardDisplayModes, setCardDisplayModes] = useState({}); // per-card override { [key]: '2d' | '3d' }
  const [category, setCategory] = useState('all');
  const [country, setCountry] = useState('all');
  const [adaptToTropical, setAdaptToTropical] = useState(true);
  const [query, setQuery] = useState('');
  const [remoteData, setRemoteData] = useState(null);
  const previewCacheRef = useRef(new Map());

  const entitlements = useMemo(() => getEditionEntitlements(licenseInfo), [licenseInfo]);

  useEffect(() => {
    if (!isOpen) return;
    previewCacheRef.current.clear();
    let active = true;
    fetchPortalTemplates().then((data) => {
      if (active && data) setRemoteData(data);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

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

  // Merge Admin Panel overrides for Multi-Country Architectural Styles
  const mergedStyles = useMemo(() => {
    const styleOverrides =
      remoteData && remoteData.styleSettings && typeof remoteData.styleSettings === 'object'
        ? remoteData.styleSettings
        : {};
    return GLOBAL_ARCHITECTURAL_STYLES.map((st) => {
      const ov = styleOverrides[st.id];
      if (!ov) return { ...st, country: st.region, hidden: false, modified: false };
      return {
        ...st,
        name: ov.name || st.name,
        subtitle: ov.subtitle || st.subtitle,
        region: ov.country || st.region,
        country: ov.country || st.region,
        roofPitchDeg: ov.roofPitchDeg ?? st.roofPitchDeg,
        overhangM: ov.overhangM ?? st.overhangM,
        hidden: Boolean(ov.hidden),
        modified: true,
      };
    }).filter((st) => !st.hidden);
  }, [remoteData]);

  // Base sample house elements for live Style preview if workspace is empty
  const stylePreviewBaseElements = useMemo(() => {
    if (Array.isArray(activeElements) && activeElements.length >= 4) return activeElements;
    try {
      const sample = buildIndonesiaTemplateProject('tipe_45_90');
      return Array.isArray(sample?.elements) ? sample.elements : [];
    } catch {
      return [];
    }
  }, [activeElements]);

  const countryOptions = useMemo(() => {
    const seen = new Set(TEMPLATE_COUNTRIES.map((c) => c.id));
    const extras = [];
    for (const t of allTemplates) {
      if (t.country && !seen.has(t.country)) {
        seen.add(t.country);
        extras.push({ id: t.country, label: t.country });
      }
    }
    for (const s of mergedStyles) {
      if (s.country && !seen.has(s.country)) {
        seen.add(s.country);
        extras.push({ id: s.country, label: s.country });
      }
    }
    return [...TEMPLATE_COUNTRIES, ...extras];
  }, [allTemplates, mergedStyles]);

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

  const countryCounts = useMemo(() => {
    const list = galleryTab === 'styles' ? mergedStyles : allTemplates;
    const counts = { all: list.length };
    for (const item of list) {
      const k = item.country || 'Indonesia';
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [galleryTab, mergedStyles, allTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTemplates
      .filter((t) => (category === 'all' ? true : t.category === category))
      .filter((t) => (country === 'all' ? true : (t.country || 'Indonesia') === country))
      .filter((t) =>
        q
          ? t.name.toLowerCase().includes(q) ||
            t.subtitle.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.tag.toLowerCase().includes(q) ||
            (t.country || '').toLowerCase().includes(q) ||
            (CATEGORY_LABEL_MAP[t.category] || '').toLowerCase().includes(q)
          : true
      );
  }, [allTemplates, category, country, query]);

  const filteredStyles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedStyles
      .filter((s) => (country === 'all' ? true : s.country === country))
      .filter((s) =>
        q
          ? s.name.toLowerCase().includes(q) ||
            s.subtitle.toLowerCase().includes(q) ||
            s.country.toLowerCase().includes(q) ||
            (s.climate || '').toLowerCase().includes(q)
          : true
      );
  }, [mergedStyles, country, query]);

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

  const handleApplyStyle = (style) => {
    const st = useBimStore.getState();
    const res = applyGlobalArchitecturalStyle(st.elements || [], style.id, { adaptToTropical });
    // Keep any admin overrides for pitch/overhang/name reflected nicely
    const effectivePitch = adaptToTropical ? Math.max(style.roofPitchDeg, 28) : style.roofPitchDeg;
    const effectiveOverhang = adaptToTropical ? Math.max(style.overhangM, 1.15) : style.overhangM;
    const adjustedEls = res.elements.map((el) =>
      el?.type === 'roof' || el?.type === 'sengRoof'
        ? { ...el, roofPitchDeg: effectivePitch, overhangM: effectiveOverhang }
        : el
    );
    useBimStore.setState({ elements: adjustedEls });
    st.setStatusMessage?.(
      adaptToTropical
        ? `Gaya ${style.name} (${style.country}) diadaptasi ke iklim Tropis: overstek ${effectiveOverhang} m & kemiringan ${effectivePitch}°.`
        : `Gaya ${style.name} (${style.country}) diterapkan ke bangunan.`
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
      <div className="w-full max-w-6xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Building2 size={17} className="text-sky-400" />
              Galeri Template &amp; Gaya Bangunan Multi-Negara
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
              <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
              <span>
                Semua template &amp; gaya dimuat sebagai <strong>salinan aman</strong> — dapat diatur &amp; dikategorikan per negara lewat <strong>Admin Panel</strong>.
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* Switch 2D / 3D Display */}
            <div className="inline-flex items-center rounded-xl bg-slate-900 border border-slate-700 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setDisplayMode('2d');
                  setCardDisplayModes({});
                }}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition ${
                  displayMode === '2d'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Ubah semua kartu ke Denah 2D"
              >
                <LayoutGrid size={12} /> 2D
              </button>
              <button
                type="button"
                onClick={() => {
                  setDisplayMode('3d');
                  setCardDisplayModes({});
                }}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition ${
                  displayMode === '3d'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Ubah semua kartu ke Model 3D Isometrik"
              >
                <Box size={12} /> 3D
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCommercialModal('templateGallery', false)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Main Gallery Tabs + Search */}
        <div className="px-5 py-2.5 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setGalleryTab('templates')}
                className={`px-3 py-1 rounded-lg flex items-center gap-1.5 transition ${
                  galleryTab === 'templates'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 size={12} /> Template Bangunan ({allTemplates.length})
              </button>
              <button
                type="button"
                onClick={() => setGalleryTab('styles')}
                className={`px-3 py-1 rounded-lg flex items-center gap-1.5 transition ${
                  galleryTab === 'styles'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe size={12} /> Gaya Multi-Negara ({mergedStyles.length})
              </button>
            </div>

            {galleryTab === 'styles' && (
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adaptToTropical}
                  onChange={(e) => setAdaptToTropical(e.target.checked)}
                  className="accent-cyan-400"
                />
                Adaptasi Iklim Tropis
              </label>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={galleryTab === 'styles' ? 'Cari gaya, negara, iklim...' : 'Cari rumah, ruko, kos, negara...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Category & Country Filter Bars */}
        <div className="px-5 py-2.5 bg-slate-950/60 border-b border-slate-800 space-y-2">
          {/* Country / Region filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-cyan-400 mr-1 inline-flex items-center gap-1">
              <Globe size={11} /> Negara:
            </span>
            {countryOptions.map((c) => {
              const count = countryCounts[c.id] || 0;
              if (c.id !== 'all' && count === 0) return null;
              const active = country === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCountry(c.id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition flex items-center gap-1 ${
                    active
                      ? 'bg-cyan-600 text-white shadow'
                      : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-500/60 hover:text-white'
                  }`}
                >
                  <span>{c.label}</span>
                  <span className={`px-1 rounded-full text-[9.5px] ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Building Type Category filter (only on Templates tab) */}
          {galleryTab === 'templates' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-sky-400 mr-1">Tipe:</span>
              {TEMPLATE_CATEGORIES.map((c) => {
                const count = categoryCounts[c.id] || 0;
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition flex items-center gap-1 ${
                      active
                        ? 'bg-sky-600 text-white shadow'
                        : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-white'
                    }`}
                  >
                    <span>{c.label}</span>
                    <span className={`px-1 rounded-full text-[9.5px] ${active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Grid */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto">
          {galleryTab === 'templates' ? (
            filteredTemplates.length === 0 ? (
              <div className="col-span-full py-12 text-center text-xs text-slate-400">
                Belum ada template pada filter negara/kategori ini.
                <div className="mt-1 text-[11px] text-slate-500">
                  Admin dapat menambah atau mengatur negara template melalui Admin Panel → Template Bangunan.
                </div>
              </div>
            ) : (
              filteredTemplates.map((tpl) => {
                const allowed = canUseTier(tpl.tier);
                const priceLabel = formatRupiahShort(tpl.priceIdr);
                return (
                  <div
                    key={`${tpl.source}-${tpl.id}`}
                    className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-sky-500/70 transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <LazyTemplateCardPreview
                        tpl={tpl}
                        displayMode={displayMode}
                        cardMode={cardDisplayModes[`tpl:${tpl.source}:${tpl.id}`]}
                        onChangeCardMode={(nextMode) =>
                          setCardDisplayModes((prev) => ({
                            ...prev,
                            [`tpl:${tpl.source}:${tpl.id}`]: nextMode,
                          }))
                        }
                        cacheRef={previewCacheRef}
                      />

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1 mb-1">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9.5px] font-bold text-slate-300 uppercase">
                              {CATEGORY_LABEL_MAP[tpl.category] || 'Lainnya'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/35 text-[9.5px] font-bold text-cyan-200 inline-flex items-center gap-0.5">
                              <Globe size={9} /> {tpl.country || 'Indonesia'}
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
                        <p className="text-[10.5px] text-slate-400 leading-relaxed line-clamp-2">{tpl.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300">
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
                        !allowed || !tpl.canBuild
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
            )
          ) : filteredStyles.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-400">
              Belum ada gaya bangunan pada filter negara atau pencarian ini.
            </div>
          ) : (
            filteredStyles.map((style) => {
              const styledEls = applyGlobalArchitecturalStyle(stylePreviewBaseElements, style.id, {
                adaptToTropical,
              }).elements;
              const effPitch = adaptToTropical ? Math.max(style.roofPitchDeg, 28) : style.roofPitchDeg;
              const effOverhang = adaptToTropical ? Math.max(style.overhangM, 1.15) : style.overhangM;
              return (
                <div
                  key={style.id}
                  className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-cyan-500/70 transition flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <PreviewImage
                      elements={styledEls}
                      fallbackUrl=""
                      mode={cardDisplayModes[`style:${style.id}`] || displayMode}
                      onChangeMode={(nextMode) =>
                        setCardDisplayModes((prev) => ({
                          ...prev,
                          [`style:${style.id}`]: nextMode,
                        }))
                      }
                      cacheKey={`style:${style.id}:${adaptToTropical ? 't' : 'o'}:${stylePreviewBaseElements.length}`}
                      cacheRef={previewCacheRef}
                      accentColor={style.swatch}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/35 text-[9.5px] font-bold text-cyan-200 inline-flex items-center gap-0.5">
                          <Globe size={9} /> {style.country}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9.5px] font-bold text-slate-300 uppercase">
                          {style.climate || 'Global'}
                        </span>
                        {style.modified && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-[9.5px] font-bold text-amber-300">
                            Admin
                          </span>
                        )}
                      </div>
                      <h3 className="text-[13px] font-extrabold text-white flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: style.swatch }}
                        />
                        {style.name}
                      </h3>
                      <p className="text-[10.5px] text-slate-400 mt-1 leading-relaxed">{style.subtitle}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300">
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        Atap {effPitch}°
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        Overstek {effOverhang} m
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: style.palette.wallColor }} />
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: style.palette.roofColor }} />
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: style.palette.doorColor }} />
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyStyle(style)}
                    className="w-full py-2 rounded-xl text-[11.5px] font-extrabold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center gap-1.5 shadow transition"
                  >
                    <span>Terapkan Gaya ke Bangunan</span>
                    <ArrowRight size={13} />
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
