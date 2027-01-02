import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Cable,
  Columns3,
  GripVertical,
  Layers,
  PenTool,
  Play,
  Plus,
  Trash2,
  Wrench,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useAiBuildStore } from '../store/useAiBuildStore';
import { smartConnectTwoPipes } from '../engine/mepAutoConnect';
import { buildAutoConduitOverlayData } from './RccRebarOverlay3D';

const LAB_POS_KEY = '3d-pr4y:lab-bar-pos:v1';

function readLabPos() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAB_POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return { x: p.x, y: p.y };
    return null;
  } catch {
    return null;
  }
}

function saveLabPos(pos) {
  if (typeof window === 'undefined') return;
  try {
    if (pos) window.localStorage.setItem(LAB_POS_KEY, JSON.stringify(pos));
    else window.localStorage.removeItem(LAB_POS_KEY);
  } catch {
    // ignore
  }
}

/**
 * Draggable, collapsible quick-test bar inside Viewport3D (zero overlap!).
 * Default position: clean top-left (`top-3 left-3`), drag by grip handle,
 * double-click grip handle to reset position.
 */
export default function StudioQuickToolbar3D({
  showRccOverlay,
  onToggleRccOverlay,
  showConduitXray,
  onToggleConduitXray,
  lineArtMode,
  onToggleLineArtMode,
  cameraScenes,
  onSaveScene,
  onJumpScene,
  onDeleteScene,
}) {
  const [expanded, setExpanded] = useState(false);
  const [connectMode, setConnectMode] = useState('auto');
  const [pos, setPos] = useState(() => readLabPos());
  const barRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const parent = barRef.current?.parentElement;
      const maxX = Math.max(8, (parent?.clientWidth || window.innerWidth) - 120);
      const maxY = Math.max(8, (parent?.clientHeight || window.innerHeight) - 48);
      const next = {
        x: Math.max(8, Math.min(maxX, dragRef.current.origX + dx)),
        y: Math.max(8, Math.min(maxY, dragRef.current.origY + dy)),
      };
      setPos(next);
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setPos((cur) => {
        saveLabPos(cur);
        return cur;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const onDragStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const el = barRef.current;
    const parent = el?.parentElement;
    const rect = el?.getBoundingClientRect();
    const pRect = parent?.getBoundingClientRect();
    const origX = pos ? pos.x : rect && pRect ? rect.left - pRect.left : 12;
    const origY = pos ? pos.y : rect && pRect ? rect.top - pRect.top : 12;
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX, origY };
  };

  const resetPos = () => {
    setPos(null);
    saveLabPos(null);
  };

  const handleConnectPipes = () => {
    const st = useBimStore.getState();
    const pipeTypes = new Set(['pvcPipe', 'pipe']);
    const selectedSet = new Set([...(st.selectedIds || []), ...(st.selectedId ? [st.selectedId] : [])]);
    let candidates = (st.elements || []).filter((e) => pipeTypes.has(e?.type) && selectedSet.has(e.id));
    if (candidates.length < 2) {
      candidates = (st.elements || []).filter((e) => pipeTypes.has(e?.type));
    }
    if (candidates.length < 2) {
      st.setStatusMessage('Tambahkan minimal 2 pipa PVC terlebih dahulu untuk mencoba Sambung Pipa Pintar.');
      return;
    }
    const [pA, pB] = candidates;
    const res = smartConnectTwoPipes(pA, pB, connectMode);
    if (!res.ok) {
      st.setStatusMessage(res.message);
      return;
    }
    for (const [id, patch] of Object.entries(res.patches || {})) {
      st.updateElement(id, patch);
    }
    if (Array.isArray(res.newSegments) && res.newSegments.length > 0 && typeof st.addElement === 'function') {
      for (const seg of res.newSegments) {
        const dx = seg.end[0] - seg.start[0];
        const dy = seg.end[1] - seg.start[1];
        const dz = seg.end[2] - seg.start[2];
        const len = Math.max(0.1, Math.hypot(dx, dy, dz));
        st.addElement({
          type: 'pvcPipe',
          name: `Pipa Jog 45° (${len.toFixed(2)}m)`,
          levelId: pA.levelId || st.currentLevelId,
          position: [
            (seg.start[0] + seg.end[0]) * 0.5,
            (seg.start[1] + seg.end[1]) * 0.5,
            (seg.start[2] + seg.end[2]) * 0.5,
          ],
          dimensions: [len, pA.dimensions?.[1] || 0.06, pA.dimensions?.[2] || 0.06],
          rotation: [0, Math.atan2(-dz, dx), 0],
          mepItemId: pA.mepItemId || 'pvc_1in',
        });
      }
    }
    st.setStatusMessage(`${res.message} (${res.fittings?.length || 0} fitting ditambahkan ke hitungan.)`);
  };

  const handleToggleConduit = () => {
    const next = !showConduitXray;
    onToggleConduitXray(next);
    if (next) {
      const st = useBimStore.getState();
      const data = buildAutoConduitOverlayData(st.elements, st.levels);
      st.setStatusMessage(
        `Conduit X-Ray: ${data.network.runs.length} jalur (${data.summary.conduitLengthM} m), ` +
          `${data.summary.tee} Tee, ${data.summary.cross} Cross, ${data.summary.elbow90} Elbow, ` +
          `Kabel L/N/PE: ${data.summary.totalWireLengthM} m.`
      );
    }
  };

  const handlePreview2dTo3d = () => {
    const st = useBimStore.getState();
    if (!st.elements?.length) {
      st.setStatusMessage('Buat atau muat project terlebih dahulu untuk Preview 2D → 3D Maket.');
      return;
    }
    useAiBuildStore.getState().startBuild({
      projectName: st.projectName || 'Preview 2D → 3D',
      elements: st.elements,
      levels: st.levels,
      speedMultiplier: 1,
      saveToHistory: false,
    });
    st.setStatusMessage('Preview Maket 2D → 3D aktif (zero-rebuild 60 FPS).');
  };

  const posStyle = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : undefined;

  return (
    <div
      ref={barRef}
      style={posStyle}
      className={`absolute z-30 flex flex-col gap-1.5 max-w-[min(86vw,760px)] pointer-events-auto select-none ${
        pos ? '' : 'top-12 left-3'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-700/85 bg-slate-950/92 px-1.5 py-1 shadow-xl backdrop-blur text-[10px]">
        <button
          type="button"
          onPointerDown={onDragStart}
          onDoubleClick={resetPos}
          title="Geser toolbar Lab • Klik 2× untuk reset posisi"
          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-cyan-300 p-0.5 rounded shrink-0"
        >
          <GripVertical size={12} />
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 px-1.5 py-1 rounded-lg text-cyan-300 font-bold hover:bg-slate-800"
          title="Tampilkan / sembunyikan fitur Lab cepat"
        >
          <Layers size={11} />
          <span>Lab</span>
          {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        </button>

        {expanded && (
          <>
            <button
              type="button"
              onClick={onToggleRccOverlay}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition ${
                showRccOverlay
                  ? 'bg-rose-600 text-white shadow'
                  : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title="Tampilkan besi tulangan kolom RCC, stek besi, cakar ayam, dan kuda-kuda rangka atap (InstancedMesh lazy-build)"
            >
              <Columns3 size={11} />
              RCC / Besi
            </button>

            <button
              type="button"
              onClick={handleToggleConduit}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition ${
                showConduitXray
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title="Tampilkan pipa conduit plafon + Tee/Cross + kabel warna L/N/PE di dalamnya"
            >
              <Cable size={11} />
              Conduit L/N/PE
            </button>

            <div className="flex items-center gap-0.5 rounded-lg bg-slate-900 border border-slate-700/80 p-0.5">
              <select
                value={connectMode}
                onChange={(e) => setConnectMode(e.target.value)}
                className="bg-slate-900 text-slate-200 text-[9.5px] font-semibold px-1 py-0.5 rounded focus:outline-none"
                title="Mode sambung pipa pintar"
              >
                <option value="auto">Auto</option>
                <option value="align">Segaris</option>
                <option value="elbow90">Elbow 90°</option>
                <option value="tee">Tee</option>
                <option value="offset45">2×45°</option>
              </select>
              <button
                type="button"
                onClick={handleConnectPipes}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold"
                title="Sambung 2 pipa PVC terpilih (atau 2 pipa pertama di scene)"
              >
                <Wrench size={10} />
                Sambung Pipa
              </button>
            </div>

            <button
              type="button"
              onClick={handlePreview2dTo3d}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              title="Jalankan animasi bangun Maket 2D → 3D langsung pada proyek saat ini (tanpa API)"
            >
              <Play size={10} />
              2D→3D Maket
            </button>

            <button
              type="button"
              onClick={onToggleLineArtMode}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition ${
                lineArtMode
                  ? 'bg-slate-100 text-slate-950 shadow'
                  : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
              }`}
              title="Mode sketsa arsitektur bersih (Architectural Line-Art)"
            >
              <PenTool size={11} />
              Line-Art
            </button>

            <div className="h-4 w-px bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={onSaveScene}
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-violet-600/85 hover:bg-violet-500 text-white font-bold"
              title="Simpan sudut kamera saat ini sebagai Scene bookmark"
            >
              <Plus size={10} />
              <Bookmark size={10} />
              Scene
            </button>

            {(cameraScenes || []).map((sc, idx) => (
              <div key={sc.id} className="inline-flex items-center rounded-lg bg-slate-800/90 border border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => onJumpScene(sc)}
                  className="px-1.5 py-0.5 text-[9.5px] font-semibold text-violet-200 hover:bg-violet-600/40"
                  title={`Pindah ke ${sc.name}`}
                >
                  {idx + 1}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteScene(sc.id)}
                  className="px-1 py-0.5 text-slate-400 hover:text-rose-300 hover:bg-rose-950/60"
                  title={`Hapus ${sc.name}`}
                >
                  <Trash2 size={9} />
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
