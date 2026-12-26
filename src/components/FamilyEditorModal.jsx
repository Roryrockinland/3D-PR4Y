import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Edges } from '@react-three/drei';
import { X, Plus, Trash2, Save, Boxes, Check } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { createBlankFamily } from '../engine/familyEngine';
import { createResilientWebGLRenderer } from '../utils/webglRenderer';
import ErrorBoundary from './ErrorBoundary';

export default function FamilyEditorModal() {
  const show = useBimStore((s) => s.showFamilyEditorModal);
  const setShow = useBimStore((s) => s.setShowFamilyEditorModal);
  const families = useBimStore((s) => s.families);
  const saveCustomFamily = useBimStore((s) => s.saveCustomFamily);
  const setActiveFamilyId = useBimStore((s) => s.setActiveFamilyId);

  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(families[0])));

  if (!show) return null;

  const [w, h, d] = draft.defaultDimensions;

  const selectTemplate = (fam) => {
    setDraft(JSON.parse(JSON.stringify(fam)));
  };

  const handleNewFamily = () => {
    setDraft(createBlankFamily(families.length));
  };

  const updatePart = (partId, patch) => {
    setDraft((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === partId ? { ...p, ...patch } : p)),
    }));
  };

  const addPart = () => {
    const idx = draft.parts.length + 1;
    setDraft((prev) => ({
      ...prev,
      parts: [
        ...prev.parts,
        {
          id: `p-${Date.now().toString().slice(-4)}`,
          name: `Sub-Part ${idx}`,
          shape: 'box',
          relPos: [0, 0, 0],
          relSize: [0.4, 0.4, 0.4],
          color: '#38bdf8',
          opacity: 1,
        },
      ],
    }));
  };

  const removePart = (partId) => {
    setDraft((prev) => ({
      ...prev,
      parts: prev.parts.filter((p) => p.id !== partId),
    }));
  };

  const handleSaveAndPlace = () => {
    saveCustomFamily(draft);
    setActiveFamilyId(draft.id);
    setShow(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-6xl h-[86vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <Boxes className="text-indigo-400" size={20} />
            <div>
              <h2 className="text-sm font-bold text-white">Parametric BIM Family Editor</h2>
              <p className="text-[11px] text-slate-400">
                Rancang komponen 3D kustom proporsional (Flexing W/H/D) lalu tempatkan ke dalam proyek
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleNewFamily}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
            >
              <Plus size={14} /> Family Baru
            </button>
            <button
              onClick={() => saveCustomFamily(draft)}
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
            >
              <Save size={14} /> Simpan Library
            </button>
            <button
              onClick={handleSaveAndPlace}
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
            >
              <Check size={14} /> Simpan & Tempatkan
            </button>
            <button
              onClick={() => setShow(false)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body 3 Columns */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Family Library List */}
          <div className="w-56 bg-slate-950/60 border-r border-slate-800 p-3 overflow-y-auto space-y-2">
            <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">Family Library ({families.length})</div>
            {families.map((fam) => (
              <button
                key={fam.id}
                onClick={() => selectTemplate(fam)}
                className={`w-full text-left p-2.5 rounded border text-xs transition ${
                  draft.id === fam.id
                    ? 'bg-indigo-950/70 border-indigo-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="font-semibold truncate">{fam.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {fam.category} • {fam.parts.length} parts
                </div>
              </button>
            ))}
          </div>

          {/* Center: Live 3D Preview */}
          <div className="flex-1 relative bg-slate-950 border-r border-slate-800">
            <div className="absolute top-3 left-3 z-10 bg-slate-900/90 border border-slate-700 px-3 py-1 rounded text-[11px] text-slate-300">
              Preview 3D — Dimensi: <strong className="text-sky-400">{w}m × {h}m × {d}m</strong>
            </div>
            <ErrorBoundary title="Preview 3D Family Editor membutuhkan WebGL 2.0 (editor parameter di sebelah kanan tetap berjalan normal)">
            <Canvas
              gl={(glProps) => createResilientWebGLRenderer(glProps?.canvas || glProps)}
              camera={{ position: [4, 3.2, 4.5], fov: 45 }}
            >
              <color attach="background" args={['#090f1d']} />
              <ambientLight intensity={0.75} />
              <directionalLight position={[6, 10, 6]} intensity={1.3} />
              <Grid position={[0, -h / 2, 0]} args={[10, 10]} cellSize={0.5} cellColor="#1e293b" sectionColor="#334155" />
              <group>
                {draft.parts.map((part) => {
                  const pw = Math.max(0.02, part.relSize[0] * w);
                  const ph = Math.max(0.02, part.relSize[1] * h);
                  const pd = Math.max(0.02, part.relSize[2] * d);
                  return (
                    <mesh
                      key={part.id}
                      position={[part.relPos[0] * w, part.relPos[1] * h, part.relPos[2] * d]}
                    >
                      {part.shape === 'cylinder' ? (
                        <cylinderGeometry args={[pw / 2, pw / 2, ph, 20]} />
                      ) : part.shape === 'cone' ? (
                        <coneGeometry args={[pw / 2, ph, 20]} />
                      ) : (
                        <boxGeometry args={[pw, ph, pd]} />
                      )}
                      <meshStandardMaterial
                        color={part.color}
                        transparent={(part.opacity ?? 1) < 1}
                        opacity={part.opacity ?? 1}
                        roughness={0.45}
                      />
                      <Edges threshold={18} color="#0f172a" />
                    </mesh>
                  );
                })}
              </group>
              <OrbitControls makeDefault />
            </Canvas>
            </ErrorBoundary>
          </div>

          {/* Right: Parameters & Sub-Parts Editor */}
          <div className="w-96 bg-slate-900 p-4 overflow-y-auto space-y-4">
            <div className="space-y-2 border-b border-slate-800 pb-3">
              <label className="text-[11px] font-bold uppercase text-slate-400 block">Identitas Family</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">Kategori</span>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  >
                    <option value="Architecture">Architecture</option>
                    <option value="Structure">Structure</option>
                    <option value="MEP">MEP</option>
                    <option value="Furniture">Furniture</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Harga RAB / Unit (Rp)</span>
                  <input
                    type="number"
                    step="100000"
                    value={draft.pricePerUnit}
                    onChange={(e) => setDraft({ ...draft, pricePerUnit: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['Default W (m)', 'Default H (m)', 'Default D (m)'].map((lbl, idx) => (
                  <div key={lbl}>
                    <span className="text-[10px] text-slate-500 block">{lbl}</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={draft.defaultDimensions[idx]}
                      onChange={(e) => {
                        const next = [...draft.defaultDimensions];
                        next[idx] = Math.max(0.1, parseFloat(e.target.value) || 0.1);
                        setDraft({ ...draft, defaultDimensions: next });
                      }}
                      className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Sub-Parts */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-slate-400">
                  Geometri Sub-Parts ({draft.parts.length})
                </span>
                <button
                  onClick={addPart}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[11px] font-semibold text-white"
                >
                  <Plus size={12} /> Tambah Part
                </button>
              </div>

              {draft.parts.map((part) => (
                <div key={part.id} className="p-2.5 rounded bg-slate-800/70 border border-slate-700 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={part.name}
                      onChange={(e) => updatePart(part.id, { name: e.target.value })}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                    />
                    <select
                      value={part.shape}
                      onChange={(e) => updatePart(part.id, { shape: e.target.value })}
                      className="bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-sky-300"
                    >
                      <option value="box">Box</option>
                      <option value="cylinder">Cylinder</option>
                      <option value="cone">Cone</option>
                    </select>
                    <input
                      type="color"
                      value={part.color}
                      onChange={(e) => updatePart(part.id, { color: e.target.value })}
                      className="w-6 h-6 rounded bg-transparent cursor-pointer"
                    />
                    <button
                      onClick={() => removePart(part.id)}
                      className="p-1 rounded bg-rose-950/60 text-rose-400 hover:bg-rose-900"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    {['PosX', 'PosY', 'PosZ'].map((lbl, idx) => (
                      <div key={lbl}>
                        <span className="text-slate-500">{lbl} (rel)</span>
                        <input
                          type="number"
                          step="0.05"
                          value={part.relPos[idx]}
                          onChange={(e) => {
                            const next = [...part.relPos];
                            next[idx] = parseFloat(e.target.value) || 0;
                            updatePart(part.id, { relPos: next });
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                    {['SizeW', 'SizeH', 'SizeD'].map((lbl, idx) => (
                      <div key={lbl}>
                        <span className="text-slate-500">{lbl}</span>
                        <input
                          type="number"
                          step="0.05"
                          min="0.02"
                          value={part.relSize[idx]}
                          onChange={(e) => {
                            const next = [...part.relSize];
                            next[idx] = Math.max(0.02, parseFloat(e.target.value) || 0.05);
                            updatePart(part.id, { relSize: next });
                          }}
                          className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                        />
                      </div>
                    ))}
                    <div>
                      <span className="text-slate-500">Opacity</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        max="1"
                        value={part.opacity ?? 1}
                        onChange={(e) => updatePart(part.id, { opacity: Math.min(1, Math.max(0.1, parseFloat(e.target.value) || 1)) })}
                        className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
