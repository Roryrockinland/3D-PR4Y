import { create } from 'zustand';

const PHASE_DEFS = [
  { order: 0, name: 'Pondasi & Pelat', cursorName: 'AI-Pondasi', color: '#f59e0b', types: ['foundation', 'pool', 'floor'] },
  { order: 1, name: 'Struktur Kolom & Balok', cursorName: 'AI-Struktur', color: '#fb7185', types: ['column', 'beam'] },
  { order: 2, name: 'Dinding & Ruang', cursorName: 'AI-Dinding', color: '#38bdf8', types: ['wall', 'glassWall', 'room'] },
  { order: 3, name: 'Pintu, Jendela & Tangga', cursorName: 'AI-Kusen', color: '#34d399', types: ['door', 'window', 'stair'] },
  { order: 4, name: 'Plafon & MEP', cursorName: 'AI-MEP', color: '#c084fc', types: ['ceiling', 'pipe', 'duct', 'pvcPipe', 'electricity', 'moulding'] },
  { order: 5, name: 'Atap & Finishing', cursorName: 'AI-Atap', color: '#22d3ee', types: ['roof', 'sengRoof', 'family', 'glbmodel'] },
];

const TYPE_PHASE_MAP = new Map();
for (const p of PHASE_DEFS) {
  for (const t of p.types) TYPE_PHASE_MAP.set(t, p);
}

const LANE_OFFSETS = [
  [-6.0, 5.2, 4.2],
  [6.0, 5.0, 4.0],
  [-5.8, 5.5, -4.2],
  [5.8, 5.3, -4.0],
  [0.0, 6.8, 5.5],
  [0.0, 6.5, -5.5],
];

const FALLBACK_COLORS = {
  foundation: '#a8a29e',
  pool: '#06b6d4',
  floor: '#94a3b8',
  column: '#e2e8f0',
  beam: '#facc15',
  wall: '#ea580c',
  glassWall: '#38bdf8',
  room: '#10b981',
  door: '#d97706',
  window: '#7dd3fc',
  stair: '#fb923c',
  ceiling: '#f1f5f9',
  roof: '#ef4444',
  sengRoof: '#64748b',
  family: '#a78bfa',
  glbmodel: '#22d3ee',
};

function getPhaseForType(type) {
  return TYPE_PHASE_MAP.get(type) || PHASE_DEFS[5];
}

function buildSchedule(elements = [], levels = []) {
  const elevMap = new Map((levels || []).map((l) => [l.id, Number(l.elevation) || 0]));
  const grouped = new Map();
  for (const p of PHASE_DEFS) grouped.set(p.order, []);

  for (const el of elements) {
    const phase = getPhaseForType(el.type);
    grouped.get(phase.order).push(el);
  }

  const tasks = [];
  let cursorClockMs = 150;
  let globalLane = 0;

  for (const phase of PHASE_DEFS) {
    const list = grouped.get(phase.order) || [];
    if (list.length === 0) continue;

    list.sort((a, b) => {
      const ea = elevMap.get(a.levelId) ?? 0;
      const eb = elevMap.get(b.levelId) ?? 0;
      if (ea !== eb) return ea - eb;
      const az = a.position?.[2] ?? 0;
      const bz = b.position?.[2] ?? 0;
      if (Math.abs(az - bz) > 0.3) return az - bz;
      return (a.position?.[0] ?? 0) - (b.position?.[0] ?? 0);
    });

    // Up to 4 parallel AI Swarm cursors per phase for dramatic synchronized building
    const maxLanes = Math.min(4, Math.max(1, list.length));
    const laneReady = new Array(maxLanes).fill(cursorClockMs);
    const staggerMs = list.length > 28 ? 200 : 300;
    const baseDurationMs = list.length > 28 ? 760 : 980;

    let phaseMaxEnd = cursorClockMs;
    list.forEach((el, idx) => {
      const laneIdx = idx % maxLanes;
      const startDelayMs = laneReady[laneIdx] + laneIdx * Math.round(staggerMs * 0.22);
      const durationMs = baseDurationMs;
      const endMs = startDelayMs + durationMs;
      laneReady[laneIdx] = startDelayMs + staggerMs;
      if (endMs > phaseMaxEnd) phaseMaxEnd = endMs;

      const targetPos = [
        Number(el.position?.[0]) || 0,
        Number(el.position?.[1]) || 0,
        Number(el.position?.[2]) || 0,
      ];
      const targetRot = [
        Number(el.rotation?.[0]) || 0,
        Number(el.rotation?.[1]) || 0,
        Number(el.rotation?.[2]) || 0,
      ];
      const dims = [
        Math.max(0.1, Number(el.dimensions?.[0]) || 1),
        Math.max(0.1, Number(el.dimensions?.[1]) || 1),
        Math.max(0.1, Number(el.dimensions?.[2]) || 1),
      ];

      const off = LANE_OFFSETS[(globalLane + laneIdx) % LANE_OFFSETS.length];
      const spawnHeight = el.type === 'foundation' || el.type === 'pool' ? 3.2 : 4.2;
      const spawnPos = [
        targetPos[0] + off[0] * 0.55,
        targetPos[1] + spawnHeight + Math.abs(off[1]) * 0.18,
        targetPos[2] + off[2] * 0.55,
      ];

      tasks.push({
        id: el.id,
        name: el.name || el.type,
        type: el.type,
        isHosted: Boolean(el.hostId),
        phaseOrder: phase.order,
        phaseName: phase.name,
        cursorLabel: maxLanes > 1 ? `${phase.cursorName}-${laneIdx + 1}` : phase.cursorName,
        cursorColor: phase.color,
        laneKey: `${phase.order}-${laneIdx}`,
        startDelayMs,
        durationMs,
        endMs,
        spawnPos,
        targetPos,
        targetRot,
        dimensions: dims,
        proxyColor: FALLBACK_COLORS[el.type] || phase.color,
      });
    });

    globalLane += maxLanes;
    cursorClockMs = phaseMaxEnd + 240;
  }

  return {
    tasks,
    totalDurationMs: Math.max(800, cursorClockMs),
    phaseList: PHASE_DEFS.filter((p) => (grouped.get(p.order) || []).length > 0),
  };
}

export const useAiBuildStore = create((set, get) => ({
  active: false,
  buildId: 0,
  projectName: '',
  phaseName: '',
  phaseIndex: 0,
  phaseTotal: 0,
  speedMultiplier: 1,
  elapsedMs: 0,
  totalDurationMs: 0,
  totalCount: 0,
  placedCount: 0,
  tasks: [],
  placedIds: {},
  activeCursors: [],
  lastBuildPayload: null,

  startBuild: ({ projectName = 'Proyek AI', levels = [], elements = [], speedMultiplier = 1 }) => {
    if (!Array.isArray(elements) || elements.length === 0) {
      set({ active: false, tasks: [], placedIds: {}, activeCursors: [] });
      return;
    }
    const { tasks, totalDurationMs, phaseList } = buildSchedule(elements, levels);
    set((s) => ({
      active: true,
      buildId: s.buildId + 1,
      projectName,
      phaseName: phaseList[0]?.name || 'Membangun Model BIM',
      phaseIndex: 1,
      phaseTotal: phaseList.length,
      speedMultiplier: speedMultiplier === 2 ? 2 : 1,
      elapsedMs: 0,
      totalDurationMs,
      totalCount: tasks.length,
      placedCount: 0,
      tasks,
      placedIds: {},
      activeCursors: [],
      lastBuildPayload: { projectName, levels, elements },
    }));
  },

  replayLastBuild: () => {
    const last = get().lastBuildPayload;
    if (!last) return;
    get().startBuild({ ...last, speedMultiplier: get().speedMultiplier });
  },

  setSpeedMultiplier: (speed) => set({ speedMultiplier: speed === 2 ? 2 : 1 }),

  syncHud: ({ elapsedMs, phaseName, phaseIndex, activeCursors }) =>
    set((s) => ({
      elapsedMs: elapsedMs ?? s.elapsedMs,
      phaseName: phaseName ?? s.phaseName,
      phaseIndex: phaseIndex ?? s.phaseIndex,
      activeCursors: activeCursors ?? s.activeCursors,
    })),

  markPlaced: (newlyPlacedIds, meta = {}) => {
    if (!newlyPlacedIds || newlyPlacedIds.length === 0) return;
    set((s) => {
      if (!s.active) return s;
      const nextPlaced = { ...s.placedIds };
      for (const id of newlyPlacedIds) nextPlaced[id] = true;
      const count = Object.keys(nextPlaced).length;
      if (count >= s.totalCount) {
        return {
          active: false,
          placedIds: {},
          tasks: [],
          placedCount: s.totalCount,
          elapsedMs: s.totalDurationMs,
          activeCursors: [],
          phaseName: 'Selesai',
        };
      }
      return {
        placedIds: nextPlaced,
        placedCount: count,
        elapsedMs: meta.elapsedMs ?? s.elapsedMs,
        phaseName: meta.phaseName ?? s.phaseName,
        phaseIndex: meta.phaseIndex ?? s.phaseIndex,
        activeCursors: meta.activeCursors ?? s.activeCursors,
      };
    });
  },

  finishImmediately: () =>
    set((s) => ({
      active: false,
      tasks: [],
      placedIds: {},
      activeCursors: [],
      elapsedMs: s.totalDurationMs,
      placedCount: s.totalCount,
      phaseName: 'Selesai',
    })),
}));
