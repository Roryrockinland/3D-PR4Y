import React, { useState } from 'react';
import { X, Tags, Plus, CheckCircle2, RefreshCw } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { DEFAULT_MATERIALS, getMaterialPriceValue } from '../engine/budgetEngine';

const CATEGORY_LABELS = {
  all: 'Semua Kategori',
  structure: 'Struktur (Lantai, Kolom, Balok, Pondasi)',
  wall: 'Dinding',
  ceiling: 'Plafon',
  room: 'Finishing Ruang (m²)',
  door: 'Pintu',
  window: 'Jendela',
  roof: 'Atap',
  pipe: 'Pipa MEP',
  duct: 'Ducting HVAC',
};

const TIER_BADGE = {
  economy: 'bg-emerald-950 text-emerald-300 border-emerald-700/70',
  standard: 'bg-sky-950 text-sky-300 border-sky-700/70',
  premium: 'bg-amber-950 text-amber-300 border-amber-700/70',
};

export default function MaterialPriceModal() {
  const show = useBimStore((s) => s.showMaterialPriceModal);
  const setShow = useBimStore((s) => s.setShowMaterialPriceModal);
  const materials = useBimStore((s) => s.materials);
  const updateMaterialPrice = useBimStore((s) => s.updateMaterialPrice);
  const addCustomMaterial = useBimStore((s) => s.addCustomMaterial);

  const [filterCat, setFilterCat] = useState('all');
  const [newMat, setNewMat] = useState({
    name: '',
    category: 'wall',
    tier: 'standard',
    unitType: 'm3',
    price: 750000,
    color: '#94a3b8',
    opacity: 1,
  });

  if (!show) return null;

  const filteredEntries = Object.entries(materials).filter(
    ([, m]) => filterCat === 'all' || m.category === filterCat
  );

  const handlePriceChange = (key, mat, rawVal) => {
    const val = Math.max(0, parseFloat(rawVal) || 0);
    if (mat.unitType === 'unit') {
      updateMaterialPrice(key, { pricePerUnit: val });
    } else if (mat.unitType === 'meter') {
      updateMaterialPrice(key, { pricePerMeter: val });
    } else if (mat.unitType === 'm2') {
      updateMaterialPrice(key, { pricePerM2: val });
    } else {
      updateMaterialPrice(key, { pricePerM3: val });
    }
  };

  const handleAddMaterial = (e) => {
    e.preventDefault();
    if (!newMat.name.trim()) return;
    const priceNum = Math.max(1000, Number(newMat.price) || 100000);
    const def = {
      name: newMat.name.trim(),
      category: newMat.category,
      tier: newMat.tier,
      unitType: newMat.unitType,
      color: newMat.color,
      ...(newMat.opacity < 1 ? { opacity: newMat.opacity } : {}),
      ...(newMat.unitType === 'unit'
        ? { pricePerUnit: priceNum, pricePerM3: priceNum }
        : newMat.unitType === 'meter'
        ? { pricePerMeter: priceNum }
        : newMat.unitType === 'm2'
        ? { pricePerM2: priceNum }
        : { pricePerM3: priceNum }),
    };
    addCustomMaterial(def);
    setNewMat({ ...newMat, name: '' });
  };

  const handleResetDefault = (key) => {
    if (DEFAULT_MATERIALS[key]) {
      updateMaterialPrice(key, DEFAULT_MATERIALS[key]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Tags className="text-amber-400" size={20} />
            <div>
              <h2 className="text-sm font-bold text-white">Katalog & Editor Harga Material (AHSP Real-Time)</h2>
              <p className="text-[11px] text-slate-400">
                Ubah harga satuan material kapan saja — seluruh RAB, Label X-Ray 3D, dan Limit Anggaran langsung tersinkronisasi
              </p>
            </div>
          </div>
          <button
            onClick={() => setShow(false)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5 flex-wrap">
          {Object.entries(CATEGORY_LABELS).map(([catKey, label]) => (
            <button
              key={catKey}
              onClick={() => setFilterCat(catKey)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                filterCat === catKey
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-800/90 text-slate-300 border-b border-slate-700">
                <th className="py-2.5 px-3">Warna</th>
                <th className="py-2.5 px-3">Nama Material</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3">Tier</th>
                <th className="py-2.5 px-3">Satuan</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan (Rp)</th>
                <th className="py-2.5 px-3 text-center">Reset</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredEntries.map(([key, mat]) => {
                const priceVal = getMaterialPriceValue(mat);
                const unitLabel =
                  mat.unitType === 'unit'
                    ? 'Unit'
                    : mat.unitType === 'meter'
                    ? "m'"
                    : mat.unitType === 'm2'
                    ? 'm²'
                    : 'm³';
                return (
                  <tr key={key} className="hover:bg-slate-800/40">
                    <td className="py-2 px-3">
                      <input
                        type="color"
                        value={mat.color || '#94a3b8'}
                        onChange={(e) => updateMaterialPrice(key, { color: e.target.value })}
                        className="w-6 h-6 rounded bg-transparent cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-3 font-medium text-white">{mat.name}</td>
                    <td className="py-2 px-3 text-slate-400 capitalize">{mat.category || 'umum'}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                          TIER_BADGE[mat.tier] || TIER_BADGE.standard
                        }`}
                      >
                        {mat.tier || 'standard'}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-sky-400">/ {unitLabel}</td>
                    <td className="py-2 px-3 text-right">
                      <input
                        type="number"
                        step="25000"
                        min="0"
                        value={priceVal}
                        onChange={(e) => handlePriceChange(key, mat, e.target.value)}
                        className="w-36 text-right bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono text-emerald-300 focus:border-sky-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      {DEFAULT_MATERIALS[key] && (
                        <button
                          onClick={() => handleResetDefault(key)}
                          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                          title="Reset ke harga default"
                        >
                          <RefreshCw size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddMaterial}
          className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="text-[10px] text-slate-400 block mb-1">Tambah Material Kustom</label>
            <input
              type="text"
              required
              placeholder="Contoh: Marmer Carrara / Kayu Merbau"
              value={newMat.name}
              onChange={(e) => setNewMat({ ...newMat, name: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Kategori</label>
            <select
              value={newMat.category}
              onChange={(e) => {
                const cat = e.target.value;
                const unitType =
                  cat === 'door' || cat === 'window'
                    ? 'unit'
                    : cat === 'pipe' || cat === 'duct'
                    ? 'meter'
                    : cat === 'ceiling' || cat === 'room'
                    ? 'm2'
                    : 'm3';
                setNewMat({ ...newMat, category: cat, unitType });
              }}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              <option value="wall">Dinding</option>
              <option value="structure">Struktur</option>
              <option value="ceiling">Plafon (m²)</option>
              <option value="room">Finishing Ruang (m²)</option>
              <option value="roof">Atap</option>
              <option value="door">Pintu</option>
              <option value="window">Jendela</option>
              <option value="pipe">Pipa MEP</option>
              <option value="duct">Duct HVAC</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Tier</label>
            <select
              value={newMat.tier}
              onChange={(e) => setNewMat({ ...newMat, tier: e.target.value })}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
            >
              <option value="economy">Ekonomis</option>
              <option value="standard">Standar</option>
              <option value="premium">Premium</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Harga (Rp)</label>
            <input
              type="number"
              step="50000"
              min="1000"
              value={newMat.price}
              onChange={(e) => setNewMat({ ...newMat, price: e.target.value })}
              className="w-32 bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-emerald-300"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Warna</label>
            <input
              type="color"
              value={newMat.color}
              onChange={(e) => setNewMat({ ...newMat, color: e.target.value })}
              className="w-8 h-7 rounded bg-transparent cursor-pointer"
            />
          </div>
          <button
            type="submit"
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
          >
            <Plus size={14} /> Tambah
          </button>
          <button
            type="button"
            onClick={() => setShow(false)}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
          >
            <CheckCircle2 size={14} /> Selesai
          </button>
        </form>
      </div>
    </div>
  );
}
