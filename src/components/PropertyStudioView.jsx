import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Grid, Edges } from '@react-three/drei';
import {
  Plus, Trash2, Copy, Save, CheckCircle2, Boxes, Eye, Square,
  MousePointer, Sparkles, ArrowLeft, Layers, RotateCcw
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import {
  PROPERTY_MATERIAL_PRESETS,
  PROPERTY_SUBCATEGORIES,
  getPropertyMaterialPreset,
  buildPropertyStarterTemplate,
} from '../engine/customPropertyEngine';
import { createResilientWebGLRenderer } from '../utils/webglRenderer';
import ErrorBoundary from './ErrorBoundary';

const VIEW_PLANES_2D = [
  { id: 'top', label: 'Atas (Top)', hAxis: 0, vAxis: 2, dAxis: 1, hSign: 1, vSign: 1, hLabel: 'X (Panjang)', vLabel: 'Z (Lebar)' },
  { id: 'front', label: 'Depan (Front)', hAxis: 0, vAxis: 1, dAxis: 2, hSign: 1, vSign: -1, hLabel: 'X (Panjang)', vLabel: 'Y (Tinggi)' },
  { id: 'back', label: 'Belakang (Back)', hAxis: 0, vAxis: 1, dAxis: 2, hSign: -1, vSign: -1, hLabel: '-X (Panjang)', vLabel: 'Y (Tinggi)' },
  { id: 'right', label: 'Samping Kanan', hAxis: 2, vAxis: 1, dAxis: 0, hSign: -1, vSign: -1, hLabel: '-Z (Lebar)', vLabel: 'Y (Tinggi)' },
  { id: 'left', label: 'Samping Kiri', hAxis: 2, vAxis: 1, dAxis: 0, hSign: 1, vSign: -1, hLabel: 'Z (Lebar)', vLabel: 'Y (Tinggi)' },
  { id: 'bottom', label: 'Bawah (Bottom)', hAxis: 0, vAxis: 2, dAxis: 1, hSign: 1, vSign: -1, hLabel: 'X (Panjang)', vLabel: '-Z (Lebar)' },
];

const CAMERA_PRESETS_3D = [
  { id: 'iso', label: '3D Iso', dir: [1.35, 0.95, 1.45] },
  { id: 'top', label: 'Atas', dir: [0.01, 2.2, 0.01] },
  { id: 'front', label: 'Depan', dir: [0, 0.12, 2.1] },
  { id: 'back', label: 'Belakang', dir: [0, 0.12, -2.1] },
  { id: 'right', label: 'Kanan', dir: [2.1, 0.12, 0] },
  { id: 'left', label: 'Kiri', dir: [-2.1, 0.12, 0] },
  { id: 'bottom', label: 'Bawah', dir: [0.01, -2.2, 0.05] },
];

function StudioCameraRig({ camRequest, maxDim }) {
  const { camera } = useThree();
  const controlsRef = useRef(null);

  useEffect(() => {
    if (!camRequest) return;
    const preset = CAMERA_PRESETS_3D.find((c) => c.id === camRequest.id) || CAMERA_PRESETS_3D[0];
    const dist = Math.max(2.2, maxDim * 1.45);
    camera.position.set(preset.dir[0] * dist, preset.dir[1] * dist, preset.dir[2] * dist);
    camera.lookAt(0, 0, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [camRequest, maxDim, camera]);

  return <OrbitControls ref={controlsRef} makeDefault minPolarAngle={0.02} maxPolarAngle={Math.PI - 0.02} />;
}

export default function PropertyStudioView() {
  const families = useBimStore((s) => s.families);
  const editingPropertyId = useBimStore((s) => s.editingPropertyId);
  const saveCustomFamily = useBimStore((s) => s.saveCustomFamily);
  const placeCustomPropertyNow = useBimStore((s) => s.placeCustomPropertyNow);
  const setViewMode = useBimStore((s) => s.setViewMode);

  const [draft, setDraft] = useState(() => {
    if (editingPropertyId) {
      const found = families.find((f) => f.id === editingPropertyId);
      if (found) return JSON.parse(JSON.stringify(found));
    }
    return buildPropertyStarterTemplate('blank', families.length);
  });

  const [selectedPartId, setSelectedPartId] = useState(null);
  const [plane2D, setPlane2D] = useState('front');
  const [studioTool, setStudioTool] = useState('draw');
  const [activeShape, setActiveShape] = useState('box');
  const [activeMatId, setActiveMatId] = useState('kayu_solid');
  const [defaultDepthRatio, setDefaultDepthRatio] = useState(0.08);
  const [camRequest, setCamRequest] = useState({ id: 'iso', seq: 1 });
  const [savedNotice, setSavedNotice] = useState('');

  const svgRef = useRef(null);
  const [drawRect, setDrawRect] = useState(null);
  const [dragPart, setDragPart] = useState(null);

  useEffect(() => {
    if (!editingPropertyId) return;
    const found = families.find((f) => f.id === editingPropertyId);
    if (found && found.id !== draft.id) {
      setDraft(JSON.parse(JSON.stringify(found)));
      setSelectedPartId(found.parts?.[0]?.id || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingPropertyId]);

  const [W, H, D] = draft.defaultDimensions || [1.6, 2.0, 0.6];
  const maxDim = Math.max(W, H, D, 1.2);
  const dimsArr = [W, H, D];
  const planeCfg = VIEW_PLANES_2D.find((p) => p.id === plane2D) || VIEW_PLANES_2D[1];

  const spanH = Math.max(0.2, dimsArr[planeCfg.hAxis]);
  const spanV = Math.max(0.2, dimsArr[planeCfg.vAxis]);
  const svgScale = Math.min(240 / spanH, 210 / spanV);

  const selectedPart = draft.parts.find((p) => p.id === selectedPartId) || null;
  const activeMatPreset = getPropertyMaterialPreset(activeMatId);

  const clientToNormalized2D = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { h: 0, v: 0 };
    const rect = svg.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const px = clientX - rect.left - cx;
    const py = clientY - rect.top - cy;
    const rawM_H = (px / svgScale) * planeCfg.hSign;
    const rawM_V = (py / svgScale) * planeCfg.vSign;
    const snapM_H = Math.round(rawM_H * 50) / 50;
    const snapM_V = Math.round(rawM_V * 50) / 50;
    const nh = Math.max(-0.5, Math.min(0.5, snapM_H / spanH));
    const nv = Math.max(-0.5, Math.min(0.5, snapM_V / spanV));
    return { h: Number(nh.toFixed(4)), v: Number(nv.toFixed(4)) };
  };

  const handleSvgMouseDown = (e) => {
    if (e.button !== 0) return;
    const pt = clientToNormalized2D(e.clientX, e.clientY);
    if (studioTool === 'draw') {
      setDrawRect({ h0: pt.h, v0: pt.v, h1: pt.h, v1: pt.v });
    } else {
      setSelectedPartId(null);
    }
  };

  const handleSvgMouseMove = (e) => {
    if (drawRect) {
      const pt = clientToNormalized2D(e.clientX, e.clientY);
      setDrawRect((prev) => (prev ? { ...prev, h1: pt.h, v1: pt.v } : null));
      return;
    }
    if (dragPart) {
      const pt = clientToNormalized2D(e.clientX, e.clientY);
      const dh = pt.h - dragPart.startH;
      const dv = pt.v - dragPart.startV;
      setDraft((prev) => ({
        ...prev,
        parts: prev.parts.map((part) => {
          if (part.id !== dragPart.id) return part;
          const nextPos = [...part.relPos];
          nextPos[planeCfg.hAxis] = Number(Math.max(-0.5, Math.min(0.5, dragPart.origH + dh)).toFixed(4));
          nextPos[planeCfg.vAxis] = Number(Math.max(-0.5, Math.min(0.5, dragPart.origV + dv)).toFixed(4));
          return { ...part, relPos: nextPos };
        }),
      }));
    }
  };

  const handleSvgMouseUp = () => {
    if (dragPart) setDragPart(null);
    if (drawRect) {
      const sizeH = Math.abs(drawRect.h1 - drawRect.h0);
      const sizeV = Math.abs(drawRect.v1 - drawRect.v0);
      const isTinyClick = sizeH < 0.02 && sizeV < 0.02;

      const finalSizeH = isTinyClick ? 0.25 : Math.max(0.025, sizeH);
      const finalSizeV = isTinyClick ? 0.25 : Math.max(0.025, sizeV);
      const centerH = isTinyClick ? drawRect.h0 : (drawRect.h0 + drawRect.h1) / 2;
      const centerV = isTinyClick ? drawRect.v0 : (drawRect.v0 + drawRect.v1) / 2;

      const relPos = [0, 0, 0];
      const relSize = [0.1, 0.1, 0.1];
      relPos[planeCfg.hAxis] = Number(centerH.toFixed(4));
      relPos[planeCfg.vAxis] = Number(centerV.toFixed(4));
      relPos[planeCfg.dAxis] = plane2D === 'back' || plane2D === 'bottom' ? -0.45 : 0;

      relSize[planeCfg.hAxis] = Number(finalSizeH.toFixed(4));
      relSize[planeCfg.vAxis] = Number(finalSizeV.toFixed(4));
      relSize[planeCfg.dAxis] = Number(Math.max(0.02, Math.min(1.0, defaultDepthRatio)).toFixed(4));

      const newId = `part-${Date.now().toString(36).slice(-4)}-${draft.parts.length + 1}`;
      const newPart = {
        id: newId,
        name: `${activeMatPreset.name.split(' ')[0]} #${draft.parts.length + 1}`,
        shape: activeShape,
        materialId: activeMatPreset.id,
        relPos,
        relSize,
        rot: [0, 0, 0],
        color: activeMatPreset.color,
        roughness: activeMatPreset.roughness,
        metalness: activeMatPreset.metalness,
        opacity: activeMatPreset.opacity,
      };

      setDraft((prev) => ({ ...prev, parts: [...prev.parts, newPart] }));
      setSelectedPartId(newId);
      setDrawRect(null);
    }
  };

  const addQuickPart = () => {
    const newId = `part-${Date.now().toString(36).slice(-4)}-${draft.parts.length + 1}`;
    const newPart = {
      id: newId,
      name: `${activeMatPreset.name.split(' ')[0]} #${draft.parts.length + 1}`,
      shape: activeShape,
      materialId: activeMatPreset.id,
      relPos: [0, 0, 0],
      relSize: [0.35, 0.35, 0.35],
      rot: [0, 0, 0],
      color: activeMatPreset.color,
      roughness: activeMatPreset.roughness,
      metalness: activeMatPreset.metalness,
      opacity: activeMatPreset.opacity,
    };
    setDraft((prev) => ({ ...prev, parts: [...prev.parts, newPart] }));
    setSelectedPartId(newId);
  };

  const updateSelectedPart = (patch) => {
    if (!selectedPartId) return;
    setDraft((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === selectedPartId ? { ...p, ...patch } : p)),
    }));
  };

  const duplicateSelectedPart = () => {
    if (!selectedPart) return;
    const copyId = `part-${Date.now().toString(36).slice(-4)}-${draft.parts.length + 1}`;
    const clone = {
      ...JSON.parse(JSON.stringify(selectedPart)),
      id: copyId,
      name: `${selectedPart.name} (Copy)`,
      relPos: [
        Number(Math.min(0.48, selectedPart.relPos[0] + 0.06).toFixed(4)),
        selectedPart.relPos[1],
        selectedPart.relPos[2],
      ],
    };
    setDraft((prev) => ({ ...prev, parts: [...prev.parts, clone] }));
    setSelectedPartId(copyId);
  };

  const deleteSelectedPart = () => {
    if (!selectedPartId) return;
    setDraft((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== selectedPartId) }));
    setSelectedPartId(null);
  };

  const handleSaveProperty = (placeAfter = false) => {
    const cleanToSave = {
      ...draft,
      name: draft.name?.trim() || 'Property Custom',
      isCustomProperty: true,
      parts:
        draft.parts.length > 0
          ? draft.parts
          : [
              {
                id: 'p-default',
                name: 'Panel Utama',
                shape: 'box',
                materialId: activeMatPreset.id,
                relPos: [0, 0, 0],
                relSize: [0.9, 0.9, 0.9],
                rot: [0, 0, 0],
                color: activeMatPreset.color,
                roughness: activeMatPreset.roughness,
                metalness: activeMatPreset.metalness,
                opacity: activeMatPreset.opacity,
              },
            ],
    };
    saveCustomFamily(cleanToSave);
    if (placeAfter) {
      placeCustomPropertyNow(cleanToSave.id);
      setViewMode('3d');
    } else {
      setSavedNotice(`"${cleanToSave.name}" tersimpan di library Property → Interior / Exterior!`);
      setTimeout(() => setSavedNotice(''), 3500);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-950 text-slate-100 overflow-hidden">
      <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setViewMode('3d')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200"
          >
            <ArrowLeft size={13} /> Kembali 3D
          </button>

          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-indigo-950/60 border border-indigo-500/50">
            <Boxes size={14} className="text-indigo-400" />
            <span className="text-xs font-black text-indigo-200">PROP STUDIO (BIM Family Editor)</span>
          </div>

          <input
            type="text"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Nama Property (misal: Lemari 2 Pintu)"
            className="w-48 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
          />

          <div className="flex items-center bg-slate-950 rounded-lg p-0.5 border border-slate-700 text-[11px]">
            {[
              { id: 'interior', label: 'Interior' },
              { id: 'exterior', label: 'Exterior' },
            ].map((sc) => (
              <button
                key={sc.id}
                onClick={() => setDraft({ ...draft, scope: sc.id })}
                className={`px-2 py-0.5 rounded font-bold transition ${
                  (draft.scope || 'interior') === sc.id
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <select
            value={draft.category || PROPERTY_SUBCATEGORIES[0]}
            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
          >
            {PROPERTY_SUBCATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-[10px]">
            <span className="text-cyan-300 font-bold">P:</span>
            <input
              type="number"
              min="0.2"
              max="20"
              step="0.1"
              value={W}
              onChange={(e) => setDraft({ ...draft, defaultDimensions: [Math.max(0.2, parseFloat(e.target.value) || 1), H, D] })}
              className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[11px] font-mono text-white"
            />
            <span className="text-amber-300 font-bold">T:</span>
            <input
              type="number"
              min="0.2"
              max="20"
              step="0.1"
              value={H}
              onChange={(e) => setDraft({ ...draft, defaultDimensions: [W, Math.max(0.2, parseFloat(e.target.value) || 1), D] })}
              className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[11px] font-mono text-white"
            />
            <span className="text-emerald-300 font-bold">L:</span>
            <input
              type="number"
              min="0.1"
              max="20"
              step="0.1"
              value={D}
              onChange={(e) => setDraft({ ...draft, defaultDimensions: [W, H, Math.max(0.1, parseFloat(e.target.value) || 0.6)] })}
              className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-[11px] font-mono text-white"
            />
            <span className="text-slate-400">m</span>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-[10px]">
            <span className="text-emerald-400 font-bold">Rp</span>
            <input
              type="number"
              step="100000"
              value={draft.pricePerUnit || 3500000}
              onChange={(e) => setDraft({ ...draft, pricePerUnit: Math.max(50000, parseInt(e.target.value, 10) || 0) })}
              className="w-24 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono text-emerald-300"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            defaultValue=""
            onChange={(e) => {
              if (!e.target.value) return;
              const tpl = buildPropertyStarterTemplate(e.target.value, families.length);
              setDraft(tpl);
              setSelectedPartId(tpl.parts[0]?.id || null);
              e.target.value = '';
            }}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-amber-300 font-semibold"
          >
            <option value="">+ Template Cepat...</option>
            <option value="blank">Kanvas Kosong (Baru)</option>
            <option value="wardrobe">Lemari Pakaian 2 Pintu</option>
            <option value="kitchen_cabinet">Kitchen Set Marmer</option>
            <option value="desk_steel">Meja Kerja Besi Kayu</option>
            <option value="pergola_exterior">Kanopi Aluminium Kaca</option>
          </select>

          <button
            onClick={() => handleSaveProperty(false)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white shadow"
          >
            <Save size={13} /> Simpan Property
          </button>
          <button
            onClick={() => handleSaveProperty(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow"
          >
            <CheckCircle2 size={13} /> Simpan &amp; Pasang ke 3D
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-1.5 bg-emerald-950/90 border-b border-emerald-600 text-xs text-emerald-200 font-bold text-center">
          ✓ {savedNotice}
        </div>
      )}

      <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden">
        <div className="relative flex-1 min-w-0 min-h-0 border-r border-slate-800 bg-slate-950">
          <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1 bg-slate-900/90 border border-slate-700 px-2 py-1 rounded-xl text-[10px] backdrop-blur">
            <span className="font-black text-sky-400 mr-1 flex items-center gap-1">
              <Eye size={11} /> 3D PREVIEW
            </span>
            {CAMERA_PRESETS_3D.map((cp) => (
              <button
                key={cp.id}
                onClick={() => setCamRequest({ id: cp.id, seq: Date.now() })}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-sky-600 text-slate-200 hover:text-white font-semibold transition"
              >
                {cp.label}
              </button>
            ))}
          </div>

          <div className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-slate-900/85 border border-slate-700 text-[10px] font-mono text-slate-300">
            Dimensi Total: <strong className="text-cyan-300">{W}m × {H}m × {D}m</strong> • {draft.parts.length} Komponen
          </div>

          <ErrorBoundary title="Preview 3D Property Studio membutuhkan WebGL 2.0 (editor 2D Sketch di sebelah kanan tetap berjalan normal)">
          <Canvas
            shadows
            dpr={[1, 2]}
            gl={(glProps) => createResilientWebGLRenderer(glProps?.canvas || glProps)}
            camera={{ position: [maxDim * 1.4, maxDim * 1.0, maxDim * 1.5], fov: 42, near: 0.05, far: 120 }}
          >
            <color attach="background" args={['#090f1d']} />
            <ambientLight intensity={0.65} />
            <hemisphereLight args={['#e0f2fe', '#334155', 0.65]} />
            <directionalLight position={[5, 9, 6]} intensity={1.35} castShadow />
            <directionalLight position={[-5, 4, -5]} intensity={0.45} color="#bae6fd" />

            <Grid
              position={[0, -H / 2 - 0.005, 0]}
              args={[12, 12]}
              cellSize={0.25}
              cellThickness={0.6}
              cellColor="#1e293b"
              sectionSize={1}
              sectionThickness={1.2}
              sectionColor="#334155"
              fadeDistance={16}
              side={THREE.DoubleSide}
            />

            <mesh raycast={() => null}>
              <boxGeometry args={[W, H, D]} />
              <meshBasicMaterial visible={false} />
              <Edges color="#38bdf8" threshold={1} />
            </mesh>

            {draft.parts.map((part) => {
              const pw = Math.max(0.015, part.relSize[0] * W);
              const ph = Math.max(0.015, part.relSize[1] * H);
              const pd = Math.max(0.015, part.relSize[2] * D);
              const px = part.relPos[0] * W;
              const py = part.relPos[1] * H;
              const pz = part.relPos[2] * D;
              const rot = Array.isArray(part.rot) ? part.rot : [0, 0, 0];
              const isSel = selectedPartId === part.id;
              const opacity = part.opacity ?? 1;

              return (
                <mesh
                  key={part.id}
                  position={[px, py, pz]}
                  rotation={rot}
                  castShadow={opacity >= 0.8}
                  receiveShadow
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPartId(part.id);
                  }}
                >
                  {part.shape === 'cylinder' ? (
                    <cylinderGeometry args={[pw / 2, pw / 2, ph, 20]} />
                  ) : part.shape === 'cone' ? (
                    <coneGeometry args={[pw / 2, ph, 20]} />
                  ) : part.shape === 'torus' ? (
                    <torusGeometry args={[Math.min(pw, ph) * 0.4, Math.max(0.01, Math.min(pw, ph) * 0.12), 12, 24]} />
                  ) : (
                    <boxGeometry args={[pw, ph, pd]} />
                  )}
                  <meshStandardMaterial
                    color={isSel ? '#38bdf8' : part.color || '#94a3b8'}
                    roughness={part.roughness ?? 0.45}
                    metalness={part.metalness ?? 0.15}
                    transparent={opacity < 1}
                    opacity={opacity}
                    depthWrite={opacity >= 0.95}
                    side={THREE.DoubleSide}
                  />
                  <Edges threshold={20} color={isSel ? '#ffffff' : '#0f172a'} />
                </mesh>
              );
            })}

            <StudioCameraRig camRequest={camRequest} maxDim={maxDim} />
          </Canvas>
          </ErrorBoundary>
        </div>

        <div className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-slate-950">
          <div className="px-2.5 py-1.5 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-black text-emerald-400 mr-1">2D SKETCH:</span>
              {VIEW_PLANES_2D.map((vp) => (
                <button
                  key={vp.id}
                  onClick={() => {
                    setPlane2D(vp.id);
                    setCamRequest({ id: vp.id, seq: Date.now() });
                  }}
                  className={`px-2 py-0.5 rounded font-bold border transition ${
                    plane2D === vp.id
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {vp.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setStudioTool('draw')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded font-bold border ${
                  studioTool === 'draw'
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <Square size={11} /> Gambar Objek
              </button>
              <button
                onClick={() => setStudioTool('select')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded font-bold border ${
                  studioTool === 'select'
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <MousePointer size={11} /> Pilih &amp; Geser
              </button>
              <button
                onClick={addQuickPart}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                title="Tambah 1 part langsung di tengah"
              >
                <Plus size={11} /> Part
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 overflow-hidden select-none">
            <svg
              ref={svgRef}
              onMouseDown={handleSvgMouseDown}
              onMouseMove={handleSvgMouseMove}
              onMouseUp={handleSvgMouseUp}
              onMouseLeave={handleSvgMouseUp}
              className={`w-full h-full ${studioTool === 'draw' ? 'cursor-crosshair' : 'cursor-default'}`}
            >
              <defs>
                <pattern id="propGrid2d" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1e293b" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#propGrid2d)" />

              <g transform={`translate(${(svgRef.current?.clientWidth || 440) / 2}, ${(svgRef.current?.clientHeight || 340) / 2})`}>
                <line x1={-spanH * svgScale * 0.65} y1={0} x2={spanH * svgScale * 0.65} y2={0} stroke="#334155" strokeDasharray="5 3" />
                <line x1={0} y1={-spanV * svgScale * 0.65} x2={0} y2={spanV * svgScale * 0.65} stroke="#334155" strokeDasharray="5 3" />

                <rect
                  x={(-spanH / 2) * svgScale}
                  y={(-spanV / 2) * svgScale}
                  width={spanH * svgScale}
                  height={spanV * svgScale}
                  fill="rgba(14,165,233,0.05)"
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  strokeDasharray="6 3"
                />
                <text x={0} y={(-spanV / 2) * svgScale - 8} textAnchor="middle" fill="#7dd3fc" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  {planeCfg.hLabel}: {spanH.toFixed(2)} m
                </text>
                <text x={(spanH / 2) * svgScale + 8} y={4} fill="#6ee7b7" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  {planeCfg.vLabel}: {spanV.toFixed(2)} m
                </text>

                {draft.parts.map((part) => {
                  const cxPx = part.relPos[planeCfg.hAxis] * spanH * svgScale * planeCfg.hSign;
                  const cyPx = part.relPos[planeCfg.vAxis] * spanV * svgScale * planeCfg.vSign;
                  const pwPx = Math.max(8, part.relSize[planeCfg.hAxis] * spanH * svgScale);
                  const phPx = Math.max(8, part.relSize[planeCfg.vAxis] * spanV * svgScale);
                  const isSel = selectedPartId === part.id;
                  return (
                    <g
                      key={`s2d-${part.id}`}
                      onMouseDown={(e) => {
                        if (studioTool !== 'select') return;
                        e.stopPropagation();
                        setSelectedPartId(part.id);
                        const pt = clientToNormalized2D(e.clientX, e.clientY);
                        setDragPart({
                          id: part.id,
                          startH: pt.h,
                          startV: pt.v,
                          origH: part.relPos[planeCfg.hAxis],
                          origV: part.relPos[planeCfg.vAxis],
                        });
                      }}
                      className={studioTool === 'select' ? 'cursor-move' : ''}
                    >
                      {part.shape === 'cylinder' && (plane2D === 'top' || plane2D === 'bottom') ? (
                        <ellipse
                          cx={cxPx}
                          cy={cyPx}
                          rx={pwPx / 2}
                          ry={phPx / 2}
                          fill={part.color || '#64748b'}
                          fillOpacity={Math.max(0.28, (part.opacity ?? 1) * 0.78)}
                          stroke={isSel ? '#38bdf8' : '#f8fafc'}
                          strokeWidth={isSel ? 2.4 : 1.1}
                        />
                      ) : (
                        <rect
                          x={cxPx - pwPx / 2}
                          y={cyPx - phPx / 2}
                          width={pwPx}
                          height={phPx}
                          fill={part.color || '#64748b'}
                          fillOpacity={Math.max(0.28, (part.opacity ?? 1) * 0.78)}
                          stroke={isSel ? '#38bdf8' : '#f8fafc'}
                          strokeWidth={isSel ? 2.4 : 1.1}
                        />
                      )}
                      {pwPx > 28 && phPx > 14 && (
                        <text x={cxPx} y={cyPx + 3} textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="bold" pointerEvents="none">
                          {part.name.slice(0, 14)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {drawRect && (() => {
                  const xA = drawRect.h0 * spanH * svgScale * planeCfg.hSign;
                  const xB = drawRect.h1 * spanH * svgScale * planeCfg.hSign;
                  const yA = drawRect.v0 * spanV * svgScale * planeCfg.vSign;
                  const yB = drawRect.v1 * spanV * svgScale * planeCfg.vSign;
                  const rx = Math.min(xA, xB);
                  const ry = Math.min(yA, yB);
                  const rw = Math.max(4, Math.abs(xB - xA));
                  const rh = Math.max(4, Math.abs(yB - yA));
                  return (
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill={activeMatPreset.color}
                      fillOpacity="0.45"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                      pointerEvents="none"
                    />
                  );
                })()}
              </g>
            </svg>

            {draft.parts.length === 0 && (
              <div className="pointer-events-none absolute inset-x-6 bottom-4 p-2.5 rounded-xl bg-slate-900/90 border border-sky-500/50 text-center text-[11px] text-sky-200">
                Kanvas kosong siap gambar! Pilih material di bawah lalu <strong>klik &amp; seret persegi di sini</strong> untuk menggambar komponen dari tampak <strong>{planeCfg.label}</strong>.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="h-52 bg-slate-900 border-t border-slate-800 p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 shrink-0 overflow-y-auto">
        <div className="lg:col-span-4 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold uppercase text-cyan-300">Material &amp; Bentuk Objek</span>
            <div className="flex items-center gap-1">
              {[
                { id: 'box', label: 'Kotak' },
                { id: 'cylinder', label: 'Pipa' },
                { id: 'cone', label: 'Kerucut' },
                { id: 'torus', label: 'Cincin' },
              ].map((sh) => (
                <button
                  key={sh.id}
                  onClick={() => {
                    setActiveShape(sh.id);
                    if (selectedPart) updateSelectedPart({ shape: sh.id });
                  }}
                  className={`px-1.5 py-0.5 rounded font-bold border ${
                    (selectedPart ? selectedPart.shape : activeShape) === sh.id
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {sh.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 max-h-24 overflow-y-auto pr-0.5">
            {PROPERTY_MATERIAL_PRESETS.map((mat) => {
              const active = (selectedPart ? selectedPart.materialId : activeMatId) === mat.id;
              return (
                <button
                  key={mat.id}
                  onClick={() => {
                    setActiveMatId(mat.id);
                    if (selectedPart) {
                      updateSelectedPart({
                        materialId: mat.id,
                        color: mat.color,
                        roughness: mat.roughness,
                        metalness: mat.metalness,
                        opacity: mat.opacity,
                      });
                    }
                  }}
                  className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg border text-[10px] text-left transition ${
                    active
                      ? 'bg-sky-950/75 border-cyan-400 text-white font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                  title={mat.name}
                >
                  <span
                    className="w-3.5 h-3.5 rounded border border-white/40 shrink-0"
                    style={{ backgroundColor: mat.color, opacity: Math.max(0.4, mat.opacity) }}
                  />
                  <span className="truncate">{mat.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[10px] pt-0.5">
            <span className="text-slate-400 shrink-0">Tebal Default Gambar:</span>
            <input
              type="range"
              min="0.02"
              max="1"
              step="0.02"
              value={defaultDepthRatio}
              onChange={(e) => setDefaultDepthRatio(parseFloat(e.target.value))}
              className="flex-1 accent-cyan-400 h-1.5"
            />
            <span className="font-mono text-cyan-300 w-10 text-right">{Math.round(defaultDepthRatio * 100)}%</span>
          </div>
        </div>

        <div className="lg:col-span-5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
          {selectedPart ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={selectedPart.name}
                  onChange={(e) => updateSelectedPart({ name: e.target.value })}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs font-bold text-white"
                />
                <input
                  type="color"
                  value={selectedPart.color || '#64748b'}
                  onChange={(e) => updateSelectedPart({ color: e.target.value })}
                  className="w-7 h-6 rounded bg-transparent border border-slate-600 cursor-pointer"
                  title="Ubah warna kustom sub-part"
                />
                <button onClick={duplicateSelectedPart} className="p-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-200" title="Duplikasi komponen">
                  <Copy size={12} />
                </button>
                <button onClick={deleteSelectedPart} className="p-1 rounded bg-rose-950 hover:bg-rose-700 text-rose-300 hover:text-white" title="Hapus komponen">
                  <Trash2 size={12} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                {[
                  { lbl: 'Panjang X (m)', idx: 0, dim: W },
                  { lbl: 'Tinggi Y (m)', idx: 1, dim: H },
                  { lbl: 'Lebar Z (m)', idx: 2, dim: D },
                ].map((f) => (
                  <div key={f.lbl}>
                    <span className="text-slate-400 block">{f.lbl}</span>
                    <input
                      type="number"
                      min="0.01"
                      max="20"
                      step="0.02"
                      value={Number((selectedPart.relSize[f.idx] * f.dim).toFixed(3))}
                      onChange={(e) => {
                        const valM = Math.max(0.01, parseFloat(e.target.value) || 0.02);
                        const nextSz = [...selectedPart.relSize];
                        nextSz[f.idx] = Number((valM / Math.max(0.05, f.dim)).toFixed(4));
                        updateSelectedPart({ relSize: nextSz });
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-cyan-300"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                {[
                  { lbl: 'Pos X (m)', idx: 0, dim: W },
                  { lbl: 'Pos Y (m)', idx: 1, dim: H },
                  { lbl: 'Pos Z (m)', idx: 2, dim: D },
                ].map((f) => (
                  <div key={f.lbl}>
                    <span className="text-slate-400 block">{f.lbl}</span>
                    <input
                      type="number"
                      step="0.02"
                      value={Number((selectedPart.relPos[f.idx] * f.dim).toFixed(3))}
                      onChange={(e) => {
                        const valM = parseFloat(e.target.value) || 0;
                        const nextPos = [...selectedPart.relPos];
                        nextPos[f.idx] = Number((valM / Math.max(0.05, f.dim)).toFixed(4));
                        updateSelectedPart({ relPos: nextPos });
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-amber-300"
                    />
                  </div>
                ))}
                <div>
                  <span className="text-slate-400 block">Opasitas</span>
                  <input
                    type="number"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={selectedPart.opacity ?? 1}
                    onChange={(e) => updateSelectedPart({ opacity: Math.max(0.1, Math.min(1, parseFloat(e.target.value) || 1)) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs font-mono text-white"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-1">
              <Sparkles size={18} className="text-sky-400" />
              <span>Klik komponen di 3D / 2D atau daftar kanan untuk mengatur Panjang, Lebar, Tinggi &amp; Posisinya secara presisi.</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col min-h-0">
          <div className="flex items-center justify-between text-[10px] mb-1.5">
            <span className="font-bold uppercase text-indigo-300 flex items-center gap-1">
              <Layers size={11} /> Komponen ({draft.parts.length})
            </span>
            {draft.parts.length > 0 && (
              <button
                onClick={() => {
                  setDraft((prev) => ({ ...prev, parts: [] }));
                  setSelectedPartId(null);
                }}
                className="text-rose-400 hover:underline flex items-center gap-0.5"
              >
                <RotateCcw size={10} /> Kosongkan
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {draft.parts.map((part) => (
              <button
                key={part.id}
                onClick={() => setSelectedPartId(part.id)}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-[10px] transition ${
                  selectedPartId === part.id
                    ? 'bg-sky-600 text-white font-bold'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-sm border border-white/40 shrink-0" style={{ backgroundColor: part.color }} />
                  <span className="truncate">{part.name}</span>
                </span>
                <span className="font-mono text-[9px] opacity-75 shrink-0">{part.shape}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
