import { create } from 'zustand';

export const useV36SuiteStore = create((set) => ({
  showTemplateModal: false,
  showAhspModal: false,
  showSniModal: false,
  showTracePanel: false,
  showLayerPanel: false,

  walkthrough: {
    enabled: false,
    eyeHeight: 1.65,
    speed: 3.4,
  },

  traceUnderlay: {
    enabled: false,
    imageUrl: null,
    fileName: '',
    opacity: 0.45,
    widthMeters: 12,
    heightMeters: 9,
    offsetX: 0,
    offsetZ: 0,
    rotationDeg: 0,
  },

  ahspConfig: {
    overheadPct: 10,
    ppnPct: 11,
    laborRatioPct: 32,
    toolRatioPct: 6,
    durationWeeks: 16,
  },

  lockedTypes: {},

  setShowTemplateModal: (v) => set({ showTemplateModal: Boolean(v) }),
  setShowAhspModal: (v) => set({ showAhspModal: Boolean(v) }),
  setShowSniModal: (v) => set({ showSniModal: Boolean(v) }),
  setShowTracePanel: (v) => set({ showTracePanel: Boolean(v) }),
  setShowLayerPanel: (v) => set({ showLayerPanel: Boolean(v) }),

  updateWalkthrough: (patch) => set((s) => ({ walkthrough: { ...s.walkthrough, ...patch } })),
  updateTraceUnderlay: (patch) => set((s) => ({ traceUnderlay: { ...s.traceUnderlay, ...patch } })),
  updateAhspConfig: (patch) => set((s) => ({ ahspConfig: { ...s.ahspConfig, ...patch } })),
  toggleLockedType: (typeKey) =>
    set((s) => ({
      lockedTypes: { ...s.lockedTypes, [typeKey]: !s.lockedTypes[typeKey] },
    })),
}));
