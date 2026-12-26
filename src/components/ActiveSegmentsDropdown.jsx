import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, ChevronRight, ChevronDown, RotateCcw, Layers, MousePointerClick } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';

const SEGMENT_META = {
  wall: { label: 'Dinding & Sekat', color: '#38bdf8' },
  roof: { label: 'Atap Utama', color: '#f97316' },
  sengRoof: { label: 'Atap Seng / Spandek', color: '#fb923c' },
  floor: { label: 'Pelat Lantai & Carport', color: '#94a3b8' },
  ceiling: { label: 'Plafon', color: '#a78bfa' },
  door: { label: 'Pintu', color: '#fbbf24' },
  window: { label: 'Jendela', color: '#22d3ee' },
  column: { label: 'Kolom & Pilar', color: '#cbd5e1' },
  beam: { label: 'Balok & Ring Balok', color: '#64748b' },
  foundation: { label: 'Pondasi', color: '#78716c' },
  stair: { label: 'Tangga', color: '#34d399' },
  family: { label: 'Furnitur, Pagar & Utilitas', color: '#10b981' },
  pool: { label: 'Kolam Renang', color: '#0ea5e9' },
  moulding: { label: 'Lis Bangunan', color: '#f472b6' },
  electricity: { label: 'Listrik & Lampu', color: '#facc15' },
  pvcPipe: { label: 'Pipa Peralon PVC', color: '#2dd4bf' },
  pipe: { label: 'Pipa Plumbing', color: '#14b8a6' },
  duct: { label: 'Ducting HVAC', color: '#60a5fa' },
  room: { label: 'Area Ruangan', color: '#818cf8' },
  glbmodel: { label: 'Model 3D Impor', color: '#c084fc' },
};

/**
 * Daftar Segmen Aktif Interaktif (Panel Kanan — Segmen Aktif & RAB)
 * - Klik 2x (Double-Click) pada nama segmen untuk membuka dropdown daftar elemen spesifik
 *   (misal: Dinding Fasad, Dinding Kiri, Dinding Kanan, Atap, dst.).
 * - Sembunyikan hanya 1 atau beberapa elemen tertentu agar bisa melihat & mengedit isi di dalam ruangan.
 */
export default function ActiveSegmentsDropdown() {
  const elements = useBimStore((s) => s.elements || []);
  const levels = useBimStore((s) => s.levels || []);
  const selectedId = useBimStore((s) => s.selectedId);
  const selectedIds = useBimStore((s) => s.selectedIds || []);
  const hiddenSegments = useBimStore((s) => s.hiddenSegments || {});
  const hiddenElementIds = useBimStore((s) => s.hiddenElementIds || {});
  const toggleSegmentVisibility = useBimStore((s) => s.toggleSegmentVisibility);
  const toggleElementVisibility = useBimStore((s) => s.toggleElementVisibility);
  const showAllHiddenElements = useBimStore((s) => s.showAllHiddenElements);
  const selectElement = useBimStore((s) => s.selectElement);
  const selectElementsByIds = useBimStore((s) => s.selectElementsByIds);
  const setStatusMessage = useBimStore((s) => s.setStatusMessage);

  const [expandedTypes, setExpandedTypes] = useState({});
  const [levelFilter, setLevelFilter] = useState('ALL');

  const toggleExpand = (typeKey) => {
    setExpandedTypes((prev) => ({ ...prev, [typeKey]: !prev[typeKey] }));
  };

  const handleToggleCategoryVis = (typeKey) => {
    if (typeof toggleSegmentVisibility === 'function') {
      toggleSegmentVisibility(typeKey);
    } else {
      useBimStore.setState((st) => ({
        hiddenSegments: { ...(st.hiddenSegments || {}), [typeKey]: !st.hiddenSegments?.[typeKey] },
      }));
    }
  };

  const handleToggleItemVis = (el) => {
    if (typeof toggleElementVisibility === 'function') {
      toggleElementVisibility(el.id);
    } else {
      useBimStore.setState((st) => ({
        hiddenElementIds: { ...(st.hiddenElementIds || {}), [el.id]: !st.hiddenElementIds?.[el.id] },
      }));
    }
    const willHide = !hiddenElementIds[el.id];
    if (typeof setStatusMessage === 'function') {
      setStatusMessage(
        (willHide ? 'Menyembunyikan "' : 'Menampilkan kembali "') +
          (el.name || el.type) +
          '" — klik ikon mata lagi untuk mengembalikan.'
      );
    }
  };

  const groupedSegments = useMemo(() => {
    const map = new Map();
    for (const el of elements) {
      if (levelFilter !== 'ALL' && el.levelId !== levelFilter) continue;
      const t = el.type || 'other';
      if (!map.has(t)) map.set(t, []);
      map.get(t).push(el);
    }

    const order = Object.keys(SEGMENT_META);
    return Array.from(map.entries())
      .map(([type, items]) => {
        const meta = SEGMENT_META[type] || { label: type.toUpperCase(), color: '#94a3b8' };
        const hiddenCount = items.filter((it) => Boolean(hiddenElementIds[it.id])).length;
        return { type, label: meta.label, color: meta.color, items, hiddenCount };
      })
      .sort((a, b) => {
        const ia = order.indexOf(a.type);
        const ib = order.indexOf(b.type);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
  }, [elements, hiddenElementIds, levelFilter]);

  const totalIndivHidden = useMemo(
    () => elements.filter((el) => Boolean(hiddenElementIds[el.id])).length,
    [elements, hiddenElementIds]
  );

  const totalCatHidden = useMemo(
    () => Object.values(hiddenSegments).filter(Boolean).length,
    [hiddenSegments]
  );

  const handleResetAllVisibility = () => {
    if (typeof showAllHiddenElements === 'function') {
      showAllHiddenElements(null);
    } else {
      useBimStore.setState({ hiddenElementIds: {} });
    }
    useBimStore.setState({ hiddenSegments: {} });
    if (typeof setStatusMessage === 'function') {
      setStatusMessage('Seluruh segmen & elemen yang disembunyikan telah ditampilkan kembali.');
    }
  };

  return (
    <div className="space-y-2 text-xs select-none">
      {/* Info Petunjuk + Filter Lantai */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
        <span className="text-[10px] text-cyan-300 flex items-center gap-1 font-medium">
          <MousePointerClick size={11} className="shrink-0" />
          Klik segmen = pilih semua &amp; buka Properties • ▾ = per item
        </span>
        {levels.length > 1 && (
          <div className="flex items-center gap-1">
            <Layers size={10} className="text-slate-400" />
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="ALL">Semua Lt</option>
              {levels.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.id}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Banner Cepat Tampilkan Semua jika ada segmen/item tersembunyi */}
      {(totalIndivHidden > 0 || totalCatHidden > 0) && (
        <button
          type="button"
          onClick={handleResetAllVisibility}
          className="w-full py-1.5 px-2.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/50 text-amber-200 text-[10.5px] font-bold flex items-center justify-between transition"
        >
          <span>
            Tersembunyi: {totalIndivHidden} item{totalCatHidden > 0 ? ' + ' + totalCatHidden + ' grup' : ''}
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <RotateCcw size={11} /> Tampilkan Semua
          </span>
        </button>
      )}

      {/* Daftar Kategori Segmen (Klik 2x untuk buka Dropdown Item) */}
      <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
        {groupedSegments.map((seg) => {
          const isExpanded = Boolean(expandedTypes[seg.type]);
          const isCatHidden = Boolean(hiddenSegments[seg.type]);
          const hasPartialHidden = !isCatHidden && seg.hiddenCount > 0;
          const visibleItems = seg.items.filter(
            (it) =>
              !isCatHidden &&
              !hiddenElementIds[it.id] &&
              !(it.hostId && hiddenElementIds[it.hostId])
          );
          const isSegmentSelected =
            visibleItems.length > 0 &&
            selectedIds.length === visibleItems.length &&
            visibleItems.every((it) => selectedIds.includes(it.id));

          const handleSelectSegmentAll = () => {
            if (visibleItems.length === 0) {
              if (typeof setStatusMessage === 'function') {
                setStatusMessage(`Semua item di segmen ${seg.label} sedang disembunyikan — klik ikon mata untuk menampilkan.`);
              }
              return;
            }
            if (typeof selectElementsByIds === 'function') {
              selectElementsByIds(
                visibleItems.map((it) => it.id),
                seg.label
              );
            } else if (typeof selectElement === 'function') {
              selectElement(visibleItems[0].id);
            }
          };

          return (
            <div
              key={seg.type}
              className={
                'rounded-lg border overflow-hidden transition ' +
                (isSegmentSelected
                  ? 'bg-sky-950/75 border-cyan-400 shadow-sm shadow-cyan-950/60'
                  : isExpanded
                  ? 'bg-slate-900/95 border-cyan-500/50'
                  : 'bg-slate-950/75 border-slate-800 hover:border-slate-700')
              }
            >
              {/* Baris Induk Kategori: Single-Click pilih semua & buka Properties; panah/2x klik untuk dropdown per item */}
              <div
                onClick={handleSelectSegmentAll}
                onDoubleClick={() => toggleExpand(seg.type)}
                title={`Klik untuk pilih semua ${seg.label} (${visibleItems.length}) & buka panel Properties (Cat/Aci massal). Klik panah/2x untuk lihat per item.`}
                className="flex items-center justify-between gap-1.5 px-2 py-1.5 cursor-pointer hover:bg-slate-800/60"
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleExpand(seg.type);
                    }}
                    className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-cyan-300 shrink-0"
                    title="Buka/Tutup daftar item (atau klik 2x baris)"
                  >
                    {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: isCatHidden ? '#475569' : seg.color }}
                  />
                  <span
                    className={
                      'text-[11px] font-bold truncate ' +
                      (isCatHidden
                        ? 'text-slate-500 line-through'
                        : isSegmentSelected
                        ? 'text-cyan-200'
                        : 'text-slate-100')
                    }
                  >
                    {seg.label}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">({seg.items.length})</span>
                  {hasPartialHidden && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono font-bold shrink-0">
                      -{seg.hiddenCount}
                    </span>
                  )}
                </div>

                {/* Tombol Sembunyikan/Tampilkan Seluruh Kategori */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleCategoryVis(seg.type);
                  }}
                  className={
                    'p-1 rounded-md transition shrink-0 ' +
                    (isCatHidden
                      ? 'bg-rose-950/70 text-rose-300 hover:bg-rose-900'
                      : 'bg-slate-800/90 text-sky-300 hover:bg-slate-700')
                  }
                  title={isCatHidden ? 'Tampilkan seluruh ' + seg.label : 'Sembunyikan seluruh ' + seg.label}
                >
                  {isCatHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </div>

              {/* Dropdown Daftar Elemen Individual di dalam Segmen */}
              {isExpanded && (
                <div className="border-t border-slate-800/90 bg-slate-950/90 px-1.5 py-1.5 space-y-1">
                  {seg.hiddenCount > 0 && (
                    <div className="flex justify-end px-1 pb-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof showAllHiddenElements === 'function') {
                            showAllHiddenElements(seg.type);
                          }
                        }}
                        className="text-[9.5px] font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1"
                      >
                        <RotateCcw size={10} /> Tampilkan semua {seg.label}
                      </button>
                    </div>
                  )}

                  {seg.items.map((el) => {
                    const isItemHidden = Boolean(hiddenElementIds[el.id]);
                    const isHostHidden = Boolean(el.hostId && hiddenElementIds[el.hostId]);
                    const effectiveHidden = isCatHidden || isItemHidden || isHostHidden;
                    const isSel = selectedId === el.id;
                    const dims = Array.isArray(el.dimensions)
                      ? el.dimensions.map((v) => Number(v || 0).toFixed(1)).join('×')
                      : '';

                    return (
                      <div
                        key={el.id}
                        className={
                          'flex items-center justify-between gap-1.5 px-2 py-1 rounded-md border text-[10.5px] transition ' +
                          (isSel
                            ? 'bg-sky-950/80 border-cyan-400/70 text-white'
                            : effectiveHidden
                            ? 'bg-slate-900/40 border-slate-800/60 text-slate-500'
                            : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-200')
                        }
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof selectElement === 'function') selectElement(el.id);
                            useBimStore.setState({ propertiesPanelCollapsed: false });
                          }}
                          className="text-left min-w-0 flex-1 truncate"
                          title={'Klik untuk pilih & edit: ' + (el.name || el.id)}
                        >
                          <div className={'truncate font-semibold ' + (effectiveHidden ? 'line-through text-slate-500' : '')}>
                            {el.name || el.id}
                          </div>
                          <div className="text-[9px] font-mono text-slate-400 flex items-center gap-1.5">
                            <span>{el.levelId || 'L1'}</span>
                            {dims && <span>• {dims}m</span>}
                            {isHostHidden && !isItemHidden && <span className="text-amber-400">(induk sembunyi)</span>}
                          </div>
                        </button>

                        {/* Tombol Mata Per-Item (Sembunyikan hanya elemen ini saja!) */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleItemVis(el);
                          }}
                          className={
                            'p-1 rounded transition shrink-0 ' +
                            (isItemHidden
                              ? 'bg-amber-600/30 text-amber-300 border border-amber-500/50 hover:bg-amber-600/50'
                              : 'bg-slate-800 text-emerald-300 hover:bg-slate-700')
                          }
                          title={
                            isItemHidden
                              ? 'Tampilkan kembali "' + (el.name || el.id) + '"'
                              : 'Sembunyikan hanya "' + (el.name || el.id) + '" untuk melihat & edit bagian dalam'
                          }
                        >
                          {isItemHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
