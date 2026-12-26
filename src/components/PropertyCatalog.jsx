import React, { useState } from 'react';
import { Boxes, Plus, Edit3, Trash2 } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { MOULDING_CATALOG } from '../engine/mouldingCatalog';
import { ELECTRICITY_CATALOG, PVC_PIPE_CATALOG, buildAutoElectricityCables } from '../engine/mepPropertyCatalog';
import { getPropertyCardPreviewUrl } from '../engine/propertyPreviewRenderer';
import { SENG_ROOF_CATALOG } from '../engine/sengRoofCatalog';
import PropertyGithubCatalog from './PropertyGithubCatalog';

const SUB_GROUPS = [
  { id: 'lis', label: 'Lis' },
  { id: 'electricity', label: 'Listrik' },
  { id: 'pvc', label: 'Pipa' },
  { id: 'seng', label: 'Seng' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'sanitair', label: 'Sanitair' },
  { id: 'bukaan', label: 'Bukaan' },
  { id: 'struktur', label: 'Struktur' },
  { id: 'utilitas', label: 'Utilitas' },
  { id: 'kendaraan', label: 'Kendaraan' },
  { id: 'custom', label: 'Custom' },
];

function getFamilySubGroup(fam) {
  const category = typeof fam.category === 'string' ? fam.category.trim().toLowerCase() : '';
  const name = typeof fam.name === 'string' ? fam.name.trim().toLowerCase() : '';
  const categories = {
    furniture: 'furniture', furnitur: 'furniture', mebel: 'furniture',
    'lemari / wardrobe': 'furniture', 'kitchen set / kabinet': 'furniture',
    'meja / kursi': 'furniture', 'rak / partisi': 'furniture',
    sanitair: 'sanitair', sanitary: 'sanitair', 'sanitari / keramik': 'sanitair',
    bukaan: 'bukaan', opening: 'bukaan', door: 'bukaan', window: 'bukaan', 'pagar / gerbang': 'bukaan',
    structure: 'struktur', struktur: 'struktur', structural: 'struktur', 'kanopi / pergola': 'struktur',
    utility: 'utilitas', utilitas: 'utilitas', vehicle: 'kendaraan', kendaraan: 'kendaraan',
  };
  if (Object.prototype.hasOwnProperty.call(categories, category)) return categories[category];
  if (/\b(kitchen set|island dapur|lemari|wardrobe|sofa|meja|kursi|tempat tidur|kabinet|credenza)\b/.test(name)) return 'furniture';
  if (/\b(kloset|toilet|wastafel|shower|bathtub|kitchen sink)\b/.test(name)) return 'sanitair';
  if (/\b(pintu|jendela|gerbang|pagar|door|window)\b/.test(name)) return 'bukaan';
  if (/\b(mobil|motor|kendaraan|car|vehicle)\b/.test(name)) return 'kendaraan';
  if (/\b(septic|toren|pompa|tangki|tank)\b/.test(name)) return 'utilitas';
  if (/\b(kolom|balok|tangga|kanopi|column|beam)\b/.test(name)) return 'struktur';
  return 'custom';
}

export default function PropertyCatalog({ onClose = () => {} }) {
  const [propScopeFilter, setPropScopeFilter] = useState('interior');
  const [propSubFilter, setPropSubFilter] = useState('all');
  const [propDefaultThumbMode, setPropDefaultThumbMode] = useState('2d');
  const [propCardModes, setPropCardModes] = useState({});
  const elements = useBimStore((s) => s.elements);
  const levels = useBimStore((s) => s.levels);
  const families = useBimStore((s) => s.families);
  const openPropertyStudio = useBimStore((s) => s.openPropertyStudio);
  const placeCustomPropertyNow = useBimStore((s) => s.placeCustomPropertyNow);
  const deleteCustomFamily = useBimStore((s) => s.deleteCustomFamily);
  const setActiveFamilyId = useBimStore((s) => s.setActiveFamilyId);
  const setViewMode = useBimStore((s) => s.setViewMode);
  const activeTool = useBimStore((s) => s.activeTool);
  const activeMouldingStyle = useBimStore((s) => s.activeMouldingStyle);
  const activeElectricityItem = useBimStore((s) => s.activeElectricityItem);
  const activePvcPipeItem = useBimStore((s) => s.activePvcPipeItem);
  const activeSengStyle = useBimStore((s) => s.activeSengStyle);
  const triggerSmartPropertyAttach = useBimStore((s) => s.triggerSmartPropertyAttach);
  const concealedCables = useBimStore((s) => s.concealedCables);
  const toggleConcealedCables = useBimStore((s) => s.toggleConcealedCables);
  const lightsEnabled = useBimStore((s) => s.lightsEnabled);
  const toggleLightsEnabled = useBimStore((s) => s.toggleLightsEnabled);

  const elecSummary = buildAutoElectricityCables(elements, levels);
  const toggleCardMode = (cardKey, nextMode) =>
    setPropCardModes((prev) => ({ ...prev, [cardKey]: nextMode }));
  const getCardMode = (cardKey) => propCardModes[cardKey] || propDefaultThumbMode;

  // Gabungkan seluruh item property yang siap pakai dalam 1 daftar terstruktur (Interior vs Exterior)
  const allCatalogItems = [
    ...MOULDING_CATALOG.map((m) => ({
      key: `moulding:${m.id}`,
      kind: 'moulding',
      id: m.id,
      name: m.name,
      shortName: m.shortName,
      scope: m.scope,
      subGroup: 'lis',
      badge: 'LIS',
      specLine: `${m.widthMm}×${m.heightMm}mm • Rp ${(m.pricePerM / 1000).toFixed(0)}rb/m'`,
      active: activeTool === 'moulding' && activeMouldingStyle === m.id,
      onSelect: () => { triggerSmartPropertyAttach('moulding', m.id); onClose(); },
    })),
    ...ELECTRICITY_CATALOG.map((e) => ({
      key: `electricity:${e.id}`,
      kind: 'electricity',
      id: e.id,
      name: e.name,
      shortName: e.shortName,
      scope: e.scope,
      subGroup: 'electricity',
      badge: 'ELECTRICITY',
      specLine: `${e.watts > 0 ? `${e.watts}W • ` : ''}Rp ${(e.pricePerUnit / 1000).toFixed(0)}rb`,
      active: activeTool === 'electricity' && activeElectricityItem === e.id,
      onSelect: () => { triggerSmartPropertyAttach('electricity', e.id); onClose(); },
    })),
    ...SENG_ROOF_CATALOG.map((sg) => ({
      key: `sengRoof:${sg.id}`,
      kind: 'sengRoof',
      id: sg.id,
      name: sg.name,
      shortName: sg.shortName,
      scope: 'exterior',
      subGroup: 'seng',
      badge: 'SENG 3D',
      specLine: `P${sg.pitchMm} H${sg.ribHeightMm}mm • Rp ${(sg.pricePerM2 / 1000).toFixed(0)}rb/m²`,
      active: activeTool === 'sengRoof' && activeSengStyle === sg.id,
      onSelect: () => { triggerSmartPropertyAttach('sengRoof', sg.id); onClose(); },
    })),
    ...PVC_PIPE_CATALOG.map((p) => ({
      key: `pvcPipe:${p.id}`,
      kind: 'pvcPipe',
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      scope: p.scope,
      subGroup: 'pvc',
      badge: 'PIPA PVC',
      specLine: `Ø${Math.round(p.pipeDiameter * 1000)}mm • Rp ${(p.pricePerUnit / 1000).toFixed(0)}rb`,
      active: activeTool === 'pvcPipe' && activePvcPipeItem === p.id,
      onSelect: () => { triggerSmartPropertyAttach('pvcPipe', p.id); onClose(); },
    })),
    ...families.map((fam) => {
      const [fw, fh, fd] = fam.defaultDimensions || [1.5, 1.5, 1.0];
      const scope = typeof fam.scope === 'string' ? fam.scope.toLowerCase().trim() : '';
      const category = typeof fam.category === 'string' ? fam.category.toLowerCase().trim() : '';
      const sc = scope === 'interior' || scope === 'exterior' || scope === 'both'
        ? scope
        : category === 'exterior' || category === 'structure' || fam.id === 'fam-canopy-glass'
        ? 'exterior'
        : 'interior';
      return {
        key: `family:${fam.id}`,
        kind: 'family',
        id: fam.id,
        fam,
        name: fam.name,
        shortName: fam.name,
        scope: sc,
        subGroup: getFamilySubGroup(fam),
        badge: fam.isCustomProperty ? 'CUSTOM' : 'FAMILY',
        specLine: `${fw}×${fh}×${fd}m • Rp ${Math.round(fam.pricePerUnit || 2500000).toLocaleString('id-ID')}`,
        active: false,
        onSelect: () => {
          placeCustomPropertyNow(fam.id);
          setViewMode('3d');
          onClose();
        },
      };
    }),
  ];

  const scopedItems = allCatalogItems.filter((item) => item.scope === propScopeFilter || item.scope === 'both');
  const filteredItems = scopedItems.filter((item) => propSubFilter === 'all' || item.subGroup === propSubFilter);

  const interiorCount = allCatalogItems.filter((i) => i.scope === 'interior' || i.scope === 'both').length;
  const exteriorCount = allCatalogItems.filter((i) => i.scope === 'exterior' || i.scope === 'both').length;

  return (
    <div className="space-y-2">
      {/* Header & Grup Utama: Property Interior vs Property Exterior */}
      <div className="p-2 rounded-xl bg-indigo-950/45 border border-indigo-600/60 space-y-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10px] font-black uppercase text-indigo-300 flex items-center gap-1">
            <Boxes size={12} /> Property Interior &amp; Exterior
          </span>
          <button
            onClick={toggleLightsEnabled}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${
              lightsEnabled
                ? 'bg-amber-400 border-amber-200 text-slate-950 shadow'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
            title="Nyalakan / Matikan seluruh lampu Neon, LED & Cove LED"
          >
            ⚡ {lightsEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={toggleConcealedCables}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${
              concealedCables
                ? 'bg-slate-800 border-cyan-500/60 text-cyan-200'
                : 'bg-sky-600 border-sky-300 text-white'
            }`}
            title="Inbow: Kabel tersembunyi rapi di dalam plafon & tembok (lihat via X-Ray). Outbow: Kabel terlihat."
          >
            Kabel: {concealedCables ? 'Inbow' : 'Outbow'}
          </button>
        </div>

        {/* 2 Grup Utama: Property Interior | Property Exterior */}
        <div className="grid grid-cols-2 gap-1 bg-slate-950/80 p-1 rounded-lg border border-slate-800 text-[10px]">
          <button
            type="button"
            aria-pressed={propScopeFilter === 'interior'}
            onClick={() => { setPropScopeFilter('interior'); setPropSubFilter('all'); }}
            className={`py-1.5 px-1.5 rounded-md font-bold transition ${
              propScopeFilter === 'interior'
                ? 'bg-cyan-600 text-white shadow'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Property Interior ({interiorCount})
          </button>
          <button
            type="button"
            aria-pressed={propScopeFilter === 'exterior'}
            onClick={() => { setPropScopeFilter('exterior'); setPropSubFilter('all'); }}
            className={`py-1.5 px-1.5 rounded-md font-bold transition ${
              propScopeFilter === 'exterior'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Property Exterior ({exteriorCount})
          </button>
        </div>

        {/* Sub-Kategori: Semua | Lis | Listrik | Pipa PVC | Seng | Custom */}
        <div className="grid grid-cols-3 gap-1 text-[9px]">
          {[
            { id: 'all', label: 'Semua' },
            ...SUB_GROUPS,
          ].filter((sf) => sf.id === 'all' || scopedItems.some((item) => item.subGroup === sf.id)).map((sf) => (
            <button
              key={sf.id}
              type="button"
              aria-pressed={propSubFilter === sf.id}
              onClick={() => setPropSubFilter(sf.id)}
              className={`py-1 rounded font-bold border transition ${
                propSubFilter === sf.id
                  ? 'bg-sky-600 border-sky-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {sf.label} ({sf.id === 'all' ? scopedItems.length : scopedItems.filter((item) => item.subGroup === sf.id).length})
            </button>
          ))}
        </div>

        {/* Toggle Global Blueprint 2D / 3D + Buat Custom Baru */}
        <div className="flex items-center justify-between gap-1 pt-0.5">
          <div className="flex items-center bg-slate-950 rounded border border-slate-700 p-0.5 text-[9px]">
            <button
              onClick={() => { setPropDefaultThumbMode('2d'); setPropCardModes({}); }}
              className={`px-1.5 py-0.5 rounded font-bold ${
                propDefaultThumbMode === '2d' ? 'bg-sky-600 text-white' : 'text-slate-400'
              }`}
            >
              Blueprint 2D
            </button>
            <button
              onClick={() => { setPropDefaultThumbMode('3d'); setPropCardModes({}); }}
              className={`px-1.5 py-0.5 rounded font-bold ${
                propDefaultThumbMode === '3d' ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              3D
            </button>
          </div>
          <button
            onClick={() => { openPropertyStudio(null); onClose(); }}
            className="flex-1 py-1 px-2 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-bold text-white flex items-center justify-center gap-1"
          >
            <Plus size={11} /> Buat Custom
          </button>
        </div>
      </div>

      <details className="rounded-xl border border-slate-700 bg-slate-950/60 p-2">
        <summary className="cursor-pointer text-xs font-bold text-cyan-300">Katalog model GitHub</summary>
        <div className="mt-2"><PropertyGithubCatalog /></div>
      </details>

      {/* Ringkasan Listrik & Kabel Otomatis (jika ada elemen electricity) */}
      {elecSummary.totalWatts > 0 || elecSummary.totalCableMeters > 0 ? (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-600/55 flex items-center justify-between text-[9.5px] font-mono text-amber-200">
          <span>⚡ {elecSummary.totalWatts}W ({elecSummary.mcbAmpere}A MCB)</span>
          <span className="text-cyan-300">Kabel: {elecSummary.totalCableMeters}m&apos;</span>
        </div>
      ) : null}

      {filteredItems.length === 0 && (
        <p className="p-3 rounded-lg border border-slate-700 text-center text-[10px] text-slate-400">
          Belum ada property {propScopeFilter === 'interior' ? 'interior' : 'exterior'} pada kategori ini.
        </p>
      )}

      {/* Grid Kartu Property dengan Gambar Blueprint 2D / 3D + Tombol Kecil [2D | 3D] di Atas Gambarnya! */}
      {SUB_GROUPS.map((group) => {
        const groupItems = filteredItems.filter((item) => item.subGroup === group.id);
        if (!groupItems.length) return null;
        return (
          <section key={group.id} className="space-y-1.5">
            <h3 className="text-[10px] font-bold uppercase text-slate-300">{group.label} ({groupItems.length})</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {groupItems.map((item) => {
          const cardMode = getCardMode(item.key);
          const imgUrl = getPropertyCardPreviewUrl(item.kind, item.kind === 'family' ? item.fam : item.id, cardMode);
          return (
            <div
              key={item.key}
              className={`rounded-xl border overflow-hidden transition flex flex-col justify-between ${
                item.active
                  ? 'bg-sky-950/75 border-cyan-400 ring-1 ring-cyan-400 shadow-lg'
                  : 'bg-slate-950/75 border-slate-700/80 hover:border-sky-500/70'
              }`}
            >
              {/* Area Gambar Blueprint 2D / 3D + Tombol Kecil [2D | 3D] di Pojok Kanan Atas */}
              <div className="relative h-20 w-full bg-slate-950 overflow-hidden">
                {imgUrl && (
                  <img
                    src={imgUrl}
                    alt={item.name}
                    onClick={item.onSelect}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                )}
                {/* Badge Kategori di Kiri Atas */}
                <span
                  className={`absolute top-1 left-1 px-1 py-0.5 rounded text-[7.5px] font-black uppercase tracking-tight shadow ${
                    item.badge === 'ELECTRICITY'
                      ? 'bg-amber-400 text-slate-950'
                      : item.badge === 'PIPA PVC'
                      ? 'bg-sky-500 text-slate-950'
                      : item.badge === 'LIS'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-indigo-500 text-white'
                  }`}
                >
                  {item.badge}
                </span>
                {/* Tombol Kecil [2D | 3D] tepat di Kanan Atas Gambar! */}
                <div className="absolute top-1 right-1 flex items-center bg-slate-950/90 border border-slate-600/80 rounded p-[1px] text-[8px] font-bold shadow">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); toggleCardMode(item.key, '2d'); }}
                    className={`px-1 py-[1px] rounded ${cardMode === '2d' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'}`}
                    title="Tampilkan Blueprint 2D"
                  >
                    2D
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); toggleCardMode(item.key, '3d'); }}
                    className={`px-1 py-[1px] rounded ${cardMode === '3d' ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:text-white'}`}
                    title="Tampilkan Model 3D"
                  >
                    3D
                  </button>
                </div>
              </div>

              {/* Info & Tombol Aksi */}
              <div className="p-1.5 space-y-1">
                <div className="text-[10px] font-bold text-white leading-tight line-clamp-1" title={item.name}>
                  {item.shortName}
                </div>
                <div className="text-[8.5px] font-mono text-slate-400 truncate">{item.specLine}</div>

                {item.kind === 'family' ? (
                  <div className="flex items-center gap-0.5 pt-0.5">
                    <button
                      onClick={item.onSelect}
                      className="flex-1 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[9px] font-bold text-white"
                    >
                      + 3D
                    </button>
                    <button
                      onClick={() => { setActiveFamilyId(item.id); setViewMode('2d'); onClose(); }}
                      className="px-1.5 py-0.5 rounded bg-sky-700 hover:bg-sky-600 text-[9px] font-bold text-white"
                    >
                      2D
                    </button>
                    <button
                      onClick={() => { openPropertyStudio(item.id); onClose(); }}
                      className="p-0.5 rounded bg-slate-800 hover:bg-indigo-600 text-indigo-300 hover:text-white"
                      title="Edit di Prop Studio"
                    >
                      <Edit3 size={10} />
                    </button>
                    {families.length > 1 && (
                      <button
                        onClick={() => deleteCustomFamily(item.id)}
                        className="p-0.5 rounded bg-rose-950 hover:bg-rose-700 text-rose-300 hover:text-white"
                        title="Hapus"
                      >
                        <Trash2 size={9} />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={item.onSelect}
                    className={`w-full py-1 rounded text-[9px] font-bold transition ${
                      item.active
                        ? 'bg-cyan-500 text-slate-950 shadow'
                        : 'bg-slate-800 hover:bg-sky-600 text-sky-200 hover:text-white'
                    }`}
                  >
                    {item.active
                      ? item.kind === 'sengRoof'
                        ? '✓ Klik Atap'
                        : item.kind === 'electricity'
                        ? '✓ Klik Plafon/Tembok'
                        : '✓ Klik Dinding'
                      : 'Tempel'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
