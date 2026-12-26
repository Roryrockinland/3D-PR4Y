import React, { useState } from 'react';
import {
  X, Layers, Plus, ArrowLeft, ArrowRight, ArrowUp, ArrowDown,
  Trash2, CheckCircle2, Move, TrendingUp, Copy, BoxSelect
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { getSortedLevels } from '../engine/stairGeometry';

export default function LevelManagerModal() {
  const show = useBimStore((s) => s.showLevelManagerModal);
  const setShow = useBimStore((s) => s.setShowLevelManagerModal);
  const levels = useBimStore((s) => s.levels);
  const activeLevel = useBimStore((s) => s.activeLevel);
  const setActiveLevel = useBimStore((s) => s.setActiveLevel);
  const elements = useBimStore((s) => s.elements);
  const createFloorLevel = useBimStore((s) => s.createFloorLevel);
  const moveLevelElements = useBimStore((s) => s.moveLevelElements);
  const updateLevelElevation = useBimStore((s) => s.updateLevelElevation);
  const selectLevelElements = useBimStore((s) => s.selectLevelElements);
  const deleteLevel = useBimStore((s) => s.deleteLevel);
  const addDakToLevel = useBimStore((s) => s.addDakToLevel);

  const sortedLevels = getSortedLevels(levels);
  const nextFloorNum = levels.length + 1;
  const highestElev = sortedLevels[sortedLevels.length - 1]?.elevation ?? 0;

  const [newName, setNewName] = useState('');
  const [floorHeight, setFloorHeight] = useState(3.5);
  const [floorTemplate, setFloorTemplate] = useState('copyBelow'); // 'copyBelow' | 'slabOnly' | 'empty'
  const [liftRoof, setLiftRoof] = useState(true);
  const [autoExtendStairs, setAutoExtendStairs] = useState(true);
  const [addDakSlab, setAddDakSlab] = useState(true);
  const [addTopRoofDak, setAddTopRoofDak] = useState(false);

  if (!show) return null;

  const handleCreateFloor = (e) => {
    e.preventDefault();
    const hVal = Math.max(2.4, Math.min(6.0, parseFloat(floorHeight) || 3.5));
    createFloorLevel({
      name: newName.trim() || `Level ${nextFloorNum} - Lantai ${nextFloorNum}`,
      elevation: Number((highestElev + hVal).toFixed(2)),
      floorHeight: hVal,
      mode: floorTemplate,
      liftRoof,
      autoExtendStairs,
      addDakSlab,
      addTopRoofDak,
    });
    setNewName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setShow(false)}
    >
      <div
        className="bg-slate-900 border border-sky-500/40 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-950 via-slate-900 to-sky-950/60 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600/20 border border-sky-400/50 flex items-center justify-center text-sky-400">
              <Layers size={19} />
            </div>
            <div>
              <h2 className="text-sm font-black text-white">
                Manajer Lantai Multi-Story (Buat Lantai 2 s/d Lantai N &amp; Geser Lantai)
              </h2>
              <p className="text-[11px] text-slate-400">
                Tambah lantai bertingkat lengkap dengan pelat dak, salin struktur dinding, angkat atap otomatis, &amp; geser posisi tiap lantai
              </p>
            </div>
          </div>
          <button
            onClick={() => setShow(false)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT (5): Form Buat Lantai Baru */}
          <form onSubmit={handleCreateFloor} className="lg:col-span-5 p-4 rounded-xl bg-slate-950/80 border border-sky-700/50 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-sky-400 flex items-center gap-1.5">
                <Plus size={14} /> Buat Lantai Baru (L{nextFloorNum})
              </span>
              <span className="text-[10px] font-mono text-cyan-300 bg-sky-950 px-2 py-0.5 rounded border border-sky-700">
                El. +{(highestElev + (parseFloat(floorHeight) || 3.5)).toFixed(2)}m
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Nama Lantai</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={`Level ${nextFloorNum} - Lantai ${nextFloorNum}`}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">Tinggi Antar-Lantai (m)</label>
                <input
                  type="number"
                  min="2.4"
                  max="6.0"
                  step="0.1"
                  value={floorHeight}
                  onChange={(e) => setFloorHeight(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                />
              </div>
            </div>

            {/* 3 Opsi Template Lantai Baru */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase text-slate-400 block">
                Isi Otomatis Lantai Baru
              </label>
              {[
                {
                  id: 'copyBelow',
                  title: 'Salin Denah & Struktur Lantai Bawah',
                  desc: 'Otomatis pasang Pelat Dak + Dinding + Kolom + Balok siap edit di 3D & 2D.',
                  icon: Copy,
                },
                {
                  id: 'slabOnly',
                  title: 'Pelat Dak Lantai Saja',
                  desc: 'Memasang pelat dak beton lantai baru agar Anda bebas menggambar dinding sendiri.',
                  icon: BoxSelect,
                },
                {
                  id: 'empty',
                  title: 'Lantai Kosong (+ Opsi Dak)',
                  desc: 'Menambahkan lantai baru tanpa dinding (tetap bisa pasang Pelat Dak otomatis di bawah).',
                  icon: Layers,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = floorTemplate === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFloorTemplate(opt.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition space-y-0.5 ${
                      active
                        ? 'bg-sky-950/70 border-sky-400 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5 text-sky-300">
                      <Icon size={13} /> {opt.title}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-1 text-xs">
              <label className="flex items-center gap-2 text-cyan-200 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={addDakSlab}
                  onChange={(e) => setAddDakSlab(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span className="text-[11px]">Otomatis Tambah Pelat Dak Beton Lantai Baru</span>
              </label>
              <label className="flex items-center gap-2 text-sky-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addTopRoofDak}
                  onChange={(e) => setAddTopRoofDak(e.target.checked)}
                  className="accent-sky-400"
                />
                <span className="text-[11px]">Tambahkan juga Dak Atap Beton di puncak lantai</span>
              </label>
              <label className="flex items-center gap-2 text-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liftRoof}
                  onChange={(e) => setLiftRoof(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span className="text-[11px]">Angkat Atap Utama ke puncak lantai baru</span>
              </label>
              <label className="flex items-center gap-2 text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoExtendStairs}
                  onChange={(e) => setAutoExtendStairs(e.target.checked)}
                  className="accent-amber-400"
                />
                <span className="text-[11px]">Sambungkan Tangga otomatis sampai lantai baru</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-emerald-600 hover:from-sky-500 hover:to-emerald-500 text-xs font-black text-white shadow-lg flex items-center justify-center gap-1.5"
            >
              <Plus size={14} /> Buat Lantai {nextFloorNum} &amp; Mulai Edit
            </button>
          </form>

          {/* RIGHT (7): Daftar Lantai + Geser Lantai (X/Z/Elevasi) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5">
                <Move size={14} /> Daftar Lantai &amp; Kontrol Geser Lantai ({sortedLevels.length} Level)
              </span>
              <span className="text-[10px] text-slate-400">Klik lantai untuk langsung aktif mengedit di 3D &amp; 2D</span>
            </div>

            <div className="space-y-2.5">
              {[...sortedLevels].reverse().map((lvl) => {
                const isAct = activeLevel === lvl.id;
                const count = elements.filter((e) => e.levelId === lvl.id && !e.hostId).length;
                return (
                  <div
                    key={lvl.id}
                    className={`p-3 rounded-xl border transition space-y-2.5 ${
                      isAct
                        ? 'bg-sky-950/50 border-sky-400 shadow-lg'
                        : 'bg-slate-800/60 border-slate-700/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          setActiveLevel(lvl.id);
                        }}
                        className="flex items-center gap-2 text-left"
                      >
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-xs font-black ${
                            isAct ? 'bg-sky-500 text-white' : 'bg-slate-900 text-sky-300 border border-slate-700'
                          }`}
                        >
                          {lvl.id}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            {lvl.name}
                            {isAct && <CheckCircle2 size={13} className="text-emerald-400" />}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Elevasi +{Number(lvl.elevation).toFixed(2)}m • {count} elemen
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => addDakToLevel(lvl.id, 'floor')}
                          className="px-2 py-1 rounded-lg bg-cyan-950/80 hover:bg-cyan-600 border border-cyan-600/70 text-[10px] font-bold text-cyan-200 hover:text-white"
                          title={`Tambahkan Pelat Dak Beton pada ${lvl.name}`}
                        >
                          + Dak
                        </button>
                        <button
                          onClick={() => {
                            selectLevelElements(lvl.id);
                            setShow(false);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-sky-600 border border-slate-700 text-[10px] font-bold text-sky-300 hover:text-white"
                          title="Pilih semua elemen di lantai ini agar bisa langsung di-drag bebas di 3D/2D"
                        >
                          Pilih Semua
                        </button>
                        {lvl.id !== 'L1' && (
                          <button
                            onClick={() => deleteLevel(lvl.id)}
                            className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-700 border border-rose-800 text-rose-300 hover:text-white"
                            title={`Hapus ${lvl.name}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Bar Geser Lantai (Horizontal X/Z & Elevasi Y) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/60 text-[10px]">
                      <div className="flex items-center gap-1">
                        <span className="text-slate-400 font-semibold mr-1">Geser Lantai (0.5m):</span>
                        <button onClick={() => moveLevelElements(lvl.id, -0.5, 0, 0)} className="p-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700" title="Geser seluruh lantai ke Kiri (-X)">
                          <ArrowLeft size={12} />
                        </button>
                        <button onClick={() => moveLevelElements(lvl.id, 0.5, 0, 0)} className="p-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700" title="Geser seluruh lantai ke Kanan (+X)">
                          <ArrowRight size={12} />
                        </button>
                        <button onClick={() => moveLevelElements(lvl.id, 0, 0, -0.5)} className="p-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700" title="Geser seluruh lantai ke Utara (-Z)">
                          <ArrowUp size={12} />
                        </button>
                        <button onClick={() => moveLevelElements(lvl.id, 0, 0, 0.5)} className="p-1 rounded bg-slate-900 hover:bg-sky-600 text-slate-200 border border-slate-700" title="Geser seluruh lantai ke Selatan (+Z)">
                          <ArrowDown size={12} />
                        </button>
                      </div>

                      {lvl.id !== 'L1' && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400">Elevasi (m):</span>
                          <input
                            type="number"
                            step="0.25"
                            value={lvl.elevation}
                            onChange={(e) => updateLevelElevation(lvl.id, parseFloat(e.target.value))}
                            className="w-16 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-amber-300"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-800/60 text-[11px] text-cyan-200 leading-relaxed flex items-start gap-2">
              <TrendingUp size={15} className="text-cyan-400 shrink-0 mt-0.5" />
              <span>
                <strong>Tips Arsitek:</strong> Di <strong>3D View</strong>, gunakan mode <strong>Fokus Lt</strong> atau <strong>Potong</strong> di pojok kiri atas untuk mengedit interior Lantai 2 secara leluasa tanpa terhalang atap. Di <strong>2D View</strong>, klik tab lantai di atas untuk mengedit tiap lantai terpisah tanpa tumpang tindih!
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
