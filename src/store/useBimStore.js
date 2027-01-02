import { create } from 'zustand';
import { detectMepClashes3D } from '../engine/clashDetectionEngine';
import { runClashDetection, findClashFreePatchForElement, resolveAllClashesVerified, getClashPairKey } from '../engine/clashDetector';
import {
  computeAlignedRoofFromWalls,
  computeRoofHeightFromPitch,
  computeRoomRoofAtPoint,
  getMinimumRoofBaseElevation,
  enforceRoofsAboveWalls,
  getRoofWorldCorners,
  normalizeRoofFromWorldCorners,
  findRoofVertexSnapPoint,
  getDominantAngleFromWalls,
  snapRoofCornersToWalls,
  scaleRoofCorners,
  computeRoofJoin,
  computeCrossGableConnection,
  findAdjacentMainRoof,
} from '../engine/roofGeometry';
import {
  applyOrthoAndAlignPoint,
  computeAlignSelectedElements,
  computeStraightenElements,
} from '../engine/alignEngine';
import { resolveGlbWallMagnet } from '../utils/glbSmartPlacement';
import {
  computeWallJoin,
  findWallSnapPoint,
  getMainBuildingWallSpec,
  createWallSegmentFromPoints,
  getWallEndpoints2D,
  solveMultiWallCornerJoins,
  miterConsecutiveChainWalls,
} from '../engine/wallGeometry';
import {
  getElementWorldCorners,
  computeElementHandleUpdate,
  detectRoomFloorAtPoint,
  detectNewEmptyRoomsAroundWall,
  hasFloorCoveringPoint,
  computeUniversalElementJoin,
  getElementTypeLabel,
} from '../engine/elementHandles';
import { DEFAULT_FAMILIES } from '../engine/familyEngine';
import { getSortedLevels, computeStairMetrics, STAIR_STYLES_META, normalizeStairStyle } from '../engine/stairGeometry';
import { DOOR_3D_STYLES, WINDOW_3D_STYLES } from '../engine/sample3dCatalog';
import { isCurvedWall, getWallCurveParams } from '../engine/curvedWallGeometry';
import { detectRoomCeilingAtPoint, computeBuildingCeilingEnvelope, getIdealCeilingTopElevation } from '../engine/ceilingGeometry';
import { SUN_TIME_PRESETS, getTerrainPreset } from '../engine/environmentEngine';
import { getMouldingMeta, computeMouldingPathLength } from '../engine/mouldingCatalog';
import {
  getElectricityMeta,
  getPvcPipeMeta,
  getPipeFittingMeta,
  computeWallSurfaceSnap,
  computeCeilingSurfaceSnap,
  buildAutoMcbAndSwitchForLamp,
} from '../engine/mepPropertyCatalog';
import { getSengRoofMeta } from '../engine/sengRoofCatalog';
import { importAnyProjectFile } from '../utils/universalProjectImporter';
import {
  buildWallShapeEnclosureElements,
  getWallShapeMetaInfo,
} from '../engine/wallShapeEngine';
import { computePoolMetrics } from '../engine/poolGeometry';
import { generateRABSummary } from '../utils/rabCalculator';
import {
  downloadFullProjectFile,
  parseProjectPayload,
  saveProjectAutoBackup,
} from '../utils/projectPersistence';
import {
  DEFAULT_MATERIALS,
  checkBudgetAllowance,
  pickAffordableMaterial,
  optimizeElementsToBudget,
} from '../engine/budgetEngine';

/**
 * Generator Template Awal Kanvas Parametrik (Panjang X × Lebar Z × Tinggi H)
 * Mendukung 3 mode template:
 * - 'house' : Rumah Lengkap (Pelat, 4 Pondasi, 4 Dinding, 4 Kolom, Balok Ring, Pintu, Jendela, Ruangan, Plafon, Atap, Kanopi)
 * - 'slab'  : Pelat Lantai & 4 Pondasi Sudut saja (siap digambar dinding sendiri sesuai ukuran P × L)
 * - 'blank' : Kanvas Kosong
 */
export function buildStarterBuildingElements({
  length = 8,
  width = 6,
  wallHeight = 3.5,
  template = 'house',
} = {}) {
  if (template === 'blank') return [];

  const L = Number(Math.max(3, Math.min(60, Number(length) || 8)).toFixed(2));
  const W = Number(Math.max(3, Math.min(60, Number(width) || 6)).toFixed(2));
  const H = Number(Math.max(2.4, Math.min(6.0, Number(wallHeight) || 3.5)).toFixed(2));
  const wallT = 0.2;
  const halfL = L / 2;
  const halfW = W / 2;
  const sideLen = Number(Math.max(0.6, W).toFixed(2));
  const cornerX = Number(halfL.toFixed(3));
  const cornerZ = Number(halfW.toFixed(3));
  const halfT = Number((wallT / 2).toFixed(4));

  const slabAndFoundations = [
    {
      id: 'el-floor-1',
      type: 'floor',
      name: `Pelat Lantai Dasar (${L}×${W}m)`,
      levelId: 'L1',
      position: [0, -0.1, 0],
      dimensions: [Number((L + 0.4).toFixed(2)), 0.2, Number((W + 0.4).toFixed(2))],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-fd-1',
      type: 'foundation',
      name: 'Pondasi Tapak F1',
      levelId: 'L1',
      position: [-cornerX, -0.5, cornerZ],
      dimensions: [1.2, 0.4, 1.2],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-fd-2',
      type: 'foundation',
      name: 'Pondasi Tapak F2',
      levelId: 'L1',
      position: [cornerX, -0.5, cornerZ],
      dimensions: [1.2, 0.4, 1.2],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-fd-3',
      type: 'foundation',
      name: 'Pondasi Tapak F3',
      levelId: 'L1',
      position: [-cornerX, -0.5, -cornerZ],
      dimensions: [1.2, 0.4, 1.2],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-fd-4',
      type: 'foundation',
      name: 'Pondasi Tapak F4',
      levelId: 'L1',
      position: [cornerX, -0.5, -cornerZ],
      dimensions: [1.2, 0.4, 1.2],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
  ];

  if (template === 'slab') {
    return slabAndFoundations;
  }

  // Ukuran bukaan pintu & jendela yang adaptif terhadap Panjang (L) dan Tinggi (H) agar selalu rapi
  const doorW = L < 4.5 ? 0.95 : 1.1;
  const doorH = Number(Math.min(2.15, H - 0.35).toFixed(2));
  const frontWinW = Number(Math.max(0.85, Math.min(2.0, L * 0.22)).toFixed(2));
  const frontWinH = Number(Math.min(1.4, Math.max(0.85, H - 1.55)).toFixed(2));
  const backWinW = Number(Math.max(0.95, Math.min(2.6, L * 0.28)).toFixed(2));
  const backWinH = Number(Math.min(1.3, Math.max(0.85, H - 1.55)).toFixed(2));

  const doorOffset = L >= 5.2 ? Number((-L * 0.16).toFixed(2)) : Number((-L * 0.2).toFixed(2));
  const frontWinOffset = Number((L * 0.22).toFixed(2));
  const canFitFrontWin = L >= 4.2 && frontWinOffset - frontWinW / 2 > doorOffset + doorW / 2 + 0.22;

  const overhang = 0.6;
  const roofW = Number((L + overhang * 2).toFixed(2));
  const roofD = Number((W + overhang * 2).toFixed(2));
  const ridgeAxis = roofW >= roofD ? 'x' : 'z';
  const roofH = Number(computeRoofHeightFromPitch(roofW, roofD, 28, 'hip', ridgeAxis).toFixed(2));
  const canopyW = Number(Math.max(1.8, Math.min(3.2, L * 0.36)).toFixed(2));
  const canopyH = Number(Math.min(2.8, H - 0.35).toFixed(2));

  const houseElements = [
    ...slabAndFoundations,
    {
      id: 'el-wall-north',
      type: 'wall',
      name: 'Dinding Utara (Utama)',
      levelId: 'L1',
      position: [0, Number((H / 2).toFixed(3)), -cornerZ],
      dimensions: [L, H, wallT],
      rotation: [0, 0, 0],
      material: 'brick',
      finishMode: 'paint',
      customColor: '#f5f2ea',
      paintSheen: 'matte',
      pbrTextureId: 'cat_tembok',
      miterEnds: { startFront: halfT, startBack: -halfT, endFront: -halfT, endBack: halfT },
      hostId: null,
    },
    {
      id: 'el-wall-south',
      type: 'wall',
      name: 'Dinding Selatan (Fasad)',
      levelId: 'L1',
      position: [0, Number((H / 2).toFixed(3)), cornerZ],
      dimensions: [L, H, wallT],
      rotation: [0, 0, 0],
      material: 'brick',
      finishMode: 'paint',
      customColor: '#f5f2ea',
      paintSheen: 'matte',
      pbrTextureId: 'cat_tembok',
      miterEnds: { startFront: -halfT, startBack: halfT, endFront: halfT, endBack: -halfT },
      hostId: null,
    },
    {
      id: 'el-wall-west',
      type: 'wall',
      name: 'Dinding Barat',
      levelId: 'L1',
      position: [-cornerX, Number((H / 2).toFixed(3)), 0],
      dimensions: [sideLen, H, wallT],
      rotation: [0, Math.PI / 2, 0],
      material: 'brick',
      finishMode: 'paint',
      customColor: '#f5f2ea',
      paintSheen: 'matte',
      pbrTextureId: 'cat_tembok',
      miterEnds: { startFront: halfT, startBack: -halfT, endFront: -halfT, endBack: halfT },
      hostId: null,
    },
    {
      id: 'el-wall-east',
      type: 'wall',
      name: 'Dinding Timur',
      levelId: 'L1',
      position: [cornerX, Number((H / 2).toFixed(3)), 0],
      dimensions: [sideLen, H, wallT],
      rotation: [0, Math.PI / 2, 0],
      material: 'brick',
      finishMode: 'paint',
      customColor: '#f5f2ea',
      paintSheen: 'matte',
      pbrTextureId: 'cat_tembok',
      miterEnds: { startFront: -halfT, startBack: halfT, endFront: halfT, endBack: -halfT },
      hostId: null,
    },
    {
      id: 'el-door-1',
      type: 'door',
      name: 'Pintu Utama P1',
      doorStyle: 'panel',
      levelId: 'L1',
      position: [doorOffset, Number((doorH / 2).toFixed(3)), cornerZ],
      dimensions: [doorW, doorH, 0.24],
      rotation: [0, 0, 0],
      material: 'wood',
      hostId: 'el-wall-south',
      offsetAlongWall: doorOffset,
      sillHeight: 0,
    },
    ...(canFitFrontWin
      ? [
          {
            id: 'el-win-1',
            type: 'window',
            name: 'Jendela Fasad J1',
            windowStyle: 'casement',
            levelId: 'L1',
            position: [frontWinOffset, Number((0.95 + frontWinH / 2).toFixed(3)), cornerZ],
            dimensions: [frontWinW, frontWinH, 0.24],
            rotation: [0, 0, 0],
            material: 'glass',
            hostId: 'el-wall-south',
            offsetAlongWall: frontWinOffset,
            sillHeight: 0.95,
          },
        ]
      : []),
    {
      id: 'el-win-2',
      type: 'window',
      name: 'Jendela Belakang J2',
      windowStyle: 'classicGrid',
      levelId: 'L1',
      position: [0, Number((1.0 + backWinH / 2).toFixed(3)), -cornerZ],
      dimensions: [backWinW, backWinH, 0.24],
      rotation: [0, 0, 0],
      material: 'glass',
      hostId: 'el-wall-north',
      offsetAlongWall: 0,
      sillHeight: 1.0,
    },
    {
      id: 'el-col-1',
      type: 'column',
      name: 'Kolom Struktur K1',
      levelId: 'L1',
      position: [-cornerX, Number((H / 2).toFixed(3)), cornerZ],
      dimensions: [0.35, H, 0.35],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-col-2',
      type: 'column',
      name: 'Kolom Struktur K2',
      levelId: 'L1',
      position: [cornerX, Number((H / 2).toFixed(3)), cornerZ],
      dimensions: [0.35, H, 0.35],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-col-3',
      type: 'column',
      name: 'Kolom Struktur K3',
      levelId: 'L1',
      position: [-cornerX, Number((H / 2).toFixed(3)), -cornerZ],
      dimensions: [0.35, H, 0.35],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-col-4',
      type: 'column',
      name: 'Kolom Struktur K4',
      levelId: 'L1',
      position: [cornerX, Number((H / 2).toFixed(3)), -cornerZ],
      dimensions: [0.35, H, 0.35],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-beam-1',
      type: 'beam',
      name: 'Balok Ring Utama B1',
      levelId: 'L1',
      position: [0, Number((H - 0.18).toFixed(3)), cornerZ],
      dimensions: [Number(Math.max(1, L - 0.2).toFixed(2)), 0.35, 0.25],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: 'el-room-1',
      type: 'room',
      name: `Ruang Utama (${L}×${W}m)`,
      levelId: 'L1',
      position: [0, 0.04, 0],
      dimensions: [Number(Math.max(1, L - 0.6).toFixed(2)), 0.05, Number(Math.max(1, W - 0.6).toFixed(2))],
      rotation: [0, 0, 0],
      material: 'room_granite',
      hostId: null,
    },
    {
      id: 'el-ceiling-1',
      type: 'ceiling',
      name: 'Plafon Penutup Utama',
      levelId: 'L1',
      position: [0, Number((H - 0.06).toFixed(3)), 0],
      dimensions: [L, 0.12, W],
      rotation: [0, 0, 0],
      material: 'ceiling_gypsum',
      ceilingStyle: 'drop_led',
      hasDownlights: true,
      hasCornice: true,
      hasCoveLed: true,
      hostId: null,
    },
    {
      id: 'el-roof-1',
      type: 'roof',
      name: `Atap Limas Utama (${roofW}×${roofD}m)`,
      levelId: 'L2',
      position: [0, Number((H + roofH / 2 + 0.005).toFixed(3)), 0],
      dimensions: [roofW, roofH, roofD],
      rotation: [0, 0, 0],
      material: 'roofTile',
      roofStyle: 'hip',
      roofCoveringType: 'tile',
      tileStyle: 'genteng_morando',
      roofFinishMode: 'auto',
      roofTrussType: 'baja_ringan',
      roofInspectMode: 'solid',
      pitchDeg: 26,
      overhang,
      ridgeAxis,
      hostId: null,
    },
    {
      id: 'el-fam-canopy-1',
      type: 'family',
      familyId: 'fam-canopy-glass',
      name: 'Kanopi Teras Depan',
      levelId: 'L1',
      position: [doorOffset, Number((canopyH / 2).toFixed(3)), Number((cornerZ + 1.15).toFixed(3))],
      dimensions: [canopyW, canopyH, 2.0],
      rotation: [0, 0, 0],
      material: 'glass',
      hostId: null,
    },
    // Automatic residential smooth-glow lighting package + 1 MCB LUAR + 1 Saklar DALAM
    {
      id: 'el-mcb-main-1',
      type: 'electricity',
      mepItemId: 'elec_mcb_box',
      mountPlane: 'wall',
      hostWallId: 'el-wall-south',
      name: 'Box MCB Utama (Luar)',
      levelId: 'L1',
      position: [
        Number(Math.max(-cornerX + 0.55, doorOffset - doorW / 2 - 0.85).toFixed(3)),
        1.65,
        Number((cornerZ + halfT + 0.068).toFixed(3)),
      ],
      dimensions: [0.34, 0.44, 0.13],
      rotation: [0, 0, 0],
      watts: 0,
      cableType: 'NYM 3×4mm²',
      material: 'pvcPipe',
      hostId: null,
      autoCreated: true,
    },
    {
      id: 'el-switch-main-1',
      type: 'electricity',
      mepItemId: 'elec_switch_socket',
      mountPlane: 'wall',
      hostWallId: 'el-wall-south',
      mcbId: 'el-mcb-main-1',
      switchGangs: 2,
      linkedLampIds: ['el-lamp-living-1', 'el-lamp-porch-1'],
      name: 'Saklar Seri Dalam (2 Tombol)',
      levelId: 'L1',
      position: [
        Number(Math.min(cornerX - 0.55, doorOffset + doorW / 2 + 0.28).toFixed(3)),
        1.2,
        Number((cornerZ - halfT - 0.022).toFixed(3)),
      ],
      dimensions: [0.16, 0.095, 0.038],
      rotation: [0, Math.PI, 0],
      watts: 0,
      cableType: 'NYM 3×1.5mm²',
      material: 'pvcPipe',
      hostId: null,
      autoCreated: true,
    },
    {
      id: 'el-lamp-living-1',
      type: 'electricity',
      mepItemId: 'elec_led_batten',
      mountPlane: 'ceiling',
      mcbId: 'el-mcb-main-1',
      switchId: 'el-switch-main-1',
      name: 'Lampu Utama Ruang Keluarga',
      levelId: 'L1',
      position: [0, Number((H - 0.16).toFixed(3)), 0],
      dimensions: [1.2, 0.045, 0.06],
      rotation: [0, 0, 0],
      material: 'metal',
      hostId: null,
    },
    {
      id: 'el-lamp-porch-1',
      type: 'electricity',
      mepItemId: 'elec_led_cove',
      mountPlane: 'ceiling',
      name: 'Lampu Teras Warm LED',
      levelId: 'L1',
      position: [doorOffset, Number((canopyH - 0.14).toFixed(3)), Number((cornerZ + 1.05).toFixed(3))],
      dimensions: [1.1, 0.035, 0.04],
      rotation: [0, 0, 0],
      material: 'metal',
      hostId: null,
    },
    {
      id: 'el-lamp-sconce-l',
      type: 'electricity',
      mepItemId: 'elec_led_sconce',
      mountPlane: 'wall',
      name: 'Lampu Dinding Fasad Kiri',
      levelId: 'L1',
      position: [Number((doorOffset - doorW / 2 - 0.42).toFixed(3)), 2.05, Number((cornerZ + 0.15).toFixed(3))],
      dimensions: [0.12, 0.28, 0.11],
      rotation: [0, 0, 0],
      material: 'metal',
      hostId: null,
    },
    ...(canFitFrontWin && doorOffset + doorW / 2 + 0.72 < frontWinOffset - frontWinW / 2
      ? [
          {
            id: 'el-lamp-sconce-r',
            type: 'electricity',
            mepItemId: 'elec_led_sconce',
            mountPlane: 'wall',
            name: 'Lampu Dinding Fasad Kanan',
            levelId: 'L1',
            position: [Number((doorOffset + doorW / 2 + 0.42).toFixed(3)), 2.05, Number((cornerZ + 0.15).toFixed(3))],
            dimensions: [0.12, 0.28, 0.11],
            rotation: [0, 0, 0],
            material: 'metal',
            hostId: null,
          },
        ]
      : []),
    {
      id: 'el-lamp-back-1',
      type: 'electricity',
      mepItemId: 'elec_led_sconce',
      mountPlane: 'wall',
      name: 'Lampu Dinding Belakang',
      levelId: 'L1',
      position: [Number((Math.min(cornerX - 0.85, backWinW / 2 + 0.75)).toFixed(3)), 2.05, Number((-cornerZ - 0.15).toFixed(3))],
      dimensions: [0.12, 0.28, 0.11],
      rotation: [0, Math.PI, 0],
      material: 'metal',
      hostId: null,
    },
  ];

  return houseElements;
}

export const STARTER_TEMPLATE_ELEMENTS = buildStarterBuildingElements({
  length: 8,
  width: 6,
  wallHeight: 3.5,
  template: 'house',
});

function nowTimeStr() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function makeHistoryEntry(label, elementsSnapshot, levels, materials, families) {
  const cloned = JSON.parse(JSON.stringify(elementsSnapshot));
  const { grandTotal } = generateRABSummary(cloned, levels, materials, families);
  return {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    time: nowTimeStr(),
    elementCount: cloned.length,
    totalCost: Math.round(grandTotal),
    elements: cloned,
  };
}

const INITIAL_LEVELS = [
  { id: 'L1', name: 'Level 1 - Ground Floor', elevation: 0 },
  { id: 'L2', name: 'Level 2 - Upper / Roof', elevation: 3.5 },
  { id: 'L3', name: 'Level 3 - Penthouse', elevation: 7.0 },
];

const INITIAL_MATERIALS = JSON.parse(JSON.stringify(DEFAULT_MATERIALS));
const INITIAL_ELEMENTS = JSON.parse(JSON.stringify(STARTER_TEMPLATE_ELEMENTS));
const INITIAL_HISTORY = [
  makeHistoryEntry('Inisialisasi Model Awal', INITIAL_ELEMENTS, INITIAL_LEVELS, INITIAL_MATERIALS, DEFAULT_FAMILIES),
];

function readInitialLanguage() {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem('pr4y_language') === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

export const useBimStore = create((set, get) => ({
  levels: INITIAL_LEVELS,
  activeLevel: 'L1',
  language: readInitialLanguage(),
  activeLevelId: 'L1',

  // v37.0 Commercial B2B License, Graphics Quality, Sun Path, Walkthrough & MEP Clash State
  companyName: '3D-PR4Y Commercial BIM Studio',
  licenseInfo: null,
  graphicsQuality: 'low',
  sunPath: { enabled: false, hour: 12.0, northDeg: 0 },
  walkthroughActive: false,
  cameraFocusTarget: null,
  showRccOverlay: false,
  showConduitXray: false,
  lineArtMode: false,
  undergroundView: false,
  cameraScenes: [],
  pendingCameraJump: null,
  projectDna: null,
  aiBuildingCodeId: 'ID_SNI',
  aiBatchUndoStack: [],
  aiCoPilotDocked: false,
  mepClashes: [],
  showMepClashMarkers: true,
  commercialModals: {
    templateGallery: false,
    drawingSheet: false,
    clashPanel: false,
    projectDb: false,
    sunPathHud: false, aiArchitect: false,
    licenseInfoModal: false,
  },
  activeTool: 'select', // select | measure | wall | door | window | floor | ceiling | roof | room | column | beam | foundation | pipe | duct | family
  activeFamilyId: DEFAULT_FAMILIES[0].id,
  viewMode: '3d',
  visualStyle: 'shaded',
  selectedId: null,
  selectedIds: [],
  materials: INITIAL_MATERIALS,

  // v4.0 Budget Limiter Config
  budgetConfig: {
    projectName: '3D-PR4Y Project 01',
    mode: 'open',
    maxBudget: 120000000,
    strictLock: true,
    autoDowngradeMaterial: true,
    buildingLength: 8,
    buildingWidth: 6,
    wallHeight: 3.5,
    budgetInjections: [],
    initialized: false,
  },
  budgetAlert: null,

  // v4.0 + v18.0 X-Ray + Structural Anatomy + RAB Sync
  xrayConfig: {
    enabled: false,
    opacity: 0.2,
    showCostLabels: true,
    highlightInternals: true,
    showAnatomy: true,
  },

  hiddenSegments: {},
  hiddenElementIds: {},

  // v32.0 Multi-Measure Distance Tool State (Bisa Banyak Garis Measure + Hapus Satuan & Tampil di DED A3)
  measurements: [],
  measureDraftStart: null,
  measurement: {
    start: null,
    end: null,
    distance: null,
  },

  // v7.0 Interactive Wall Move (Canvas Drag) & Wall Join States
  draggingWall: null,
  draggingRoofHandle: null, // Universal handle drag state (works for ALL element types!)
  joinWallSourceId: null,

  // v8.0 Collapsible Budget HUD + Connected Wall Chain Drawing State
  budgetHudCollapsed: false,
  toolInfoCollapsed: false,
  propertiesPanelCollapsed: false,
  rightPanelCollapsed: false,
  clashBannerDismissed: false,
  ignoredClashKeys: [],
  orthoLock: true,
  alignGuides: [],
  autoFloorEnabled: true,
  roofPreview: null,
  floorPreview: null,
  ceilingPreview: null,
  wallChain: {
    points: [],            // [{ x, z, snapped, snappedWallId }]
    previewPoint: null,    // { x, z, snapped, snapType, snappedWallId, snappedWallName }
    inheritedSpec: null,   // { material, height, depth, sourceWallId, sourceWallName }
    createdIds: [],        // IDs dinding yang dibuat dalam sesi tarikan saat ini
  },

  sectionCut: {
    enabled: false,
    x: 10,
    y: 7.5,
    z: 10,
    exploded: false,
    explodeFactor: 0.65,
    showStructureInExplode: true,
    semiTransparentShell: false,
  },

  families: DEFAULT_FAMILIES,
  elements: INITIAL_ELEMENTS,
  clashes: runClashDetection(INITIAL_ELEMENTS),

  // v5.0 Full Visual History Timeline (past + current + redoable future)
  historyStack: INITIAL_HISTORY,
  historyIndex: 0,

  // v6.0 Sample 3D Doors, Windows, GLB Assets & PBR Texture Toggle
  activeDoorStyle: 'panel',
  activeWindowStyle: 'casement',
  activeStairStyle: 'u_shape',
  activeGlassWallSystem: 'mullion_transom',
  activeAluminumFinish: 'black_anodized',
  activeGlassTint: 'clear',
  activeMouldingStyle: 'lis_crown',
  activeElectricityItem: 'elec_neon_t8',
  activePvcPipeItem: 'pvc_pipe_clean',
  activeSengStyle: 'spandek_gelombang_5',
  lightsEnabled: true,
  concealedCables: true,
  realisticRenderEnabled: false,
  renderQualityMode: 'standard', // 'standard' (3D Biasa) | 'cinema_vray' (V-Ray) | 'enterprise' (PR4Y Enterprise WebGL2)
  enterpriseConfig: {
    preset: 'atelier_day', // 'atelier_day' | 'gallery_warm' | 'studio_clay' | 'twilight'
    quality: 'balanced', // 'balanced' (2K shadow, MSAA 2x) | 'ultra' (4K shadow, MSAA 4x)
    exposure: 0.90,
    sunAzimuth: 0,
    aoStrength: 0.58,
    clarity: 0.16,
    showGrid: true,
    showTrimDetails: true,
    dualFinish: false,
    autoUpgradeGlb: true,
    showEdges: false,
  },
  enterpriseGlbCatalog: null,
  enterpriseEngine: 'webgl2', // 'webgl2' | 'webgpu'
  showEnterpriseWarning: false,
  cinemaConfig: {
    mood: 'golden', // 'daylight' | 'golden' | 'blue_hour'
    workspaceMode: 'architecture', // 'architecture' | 'structure'
    stylePreset: 'original', // 'original' | 'classic_ivory' | 'paris' | 'monochrome' | 'warm'
    structureShell: 'transparent', // 'transparent' | 'hidden'
    structureView: 'concrete', // 'concrete' | 'rebar' | 'load_path' | 'ratio'
    structureCut: 'full', // 'full' | 'longitudinal' | 'transverse'
    cameraPreset: null, // { id: 'aerial' | 'front' | 'side' | 'top', ts }
    enableAo: true,
    aoStrength: 0.65,
    enableBloom: true,
    bloomStrength: 0.12,
    enableContactShadows: true,
    enableColorGrade: true,
    exposure: 0.90,
    contrast: 1.08,
    vignette: 0.16,
    sunAzimuth: 0,
    fogDensity: 0.005,
    showStudioGrid: true,
    showEdges: false,
  },
  mouldingChain: { points: [], flipOutward: false },
  enablePbrTextures: true,
  customGlbAssets: [],

  // Project Browser Active Tab ('model' | 'clashes' | 'history')
  activeBrowserTab: 'budget',

  // Modals
  showNewProjectModal: true,
  showMaterialPriceModal: false,
  showScheduleModal: false,
  showFamilyEditorModal: false,
  showToolsGuideModal: false,
  showSampleAssetsModal: false,
  showA3ExportModal: false,
  showAboutModal: false,
  showRenderModal: false,
  showLevelManagerModal: false,
  editingPropertyId: null,
  showRoomLabels: true,
  showElectricityLabels: true,

  // v22.0 Multi-Story 3D & 2D Floor Isolation / Underlay
  levelViewMode3D: 'all', // 'all' | 'isolate' | 'cutAbove'
  show2DUnderlay: true,

  // v22.0 Realistic 3D Terrain & Sun Cycle (Pagi / Siang / Sore / Malam)
  environmentConfig: {
    showTerrain: true,
    terrainType: 'empty_dark',
    terrainTransparent: true,
    terrainOpacity: 0.42,
    timePreset: 'noon',
    sunHour: 12.5,
    autoCycle: false,
    showTrees: true,
    showMountains: true,
  },

  // v22.0 Drop Rectangle Swimming Pool Draft
  poolDraft: null,

  // v25.0 Drop Rectangle Wall Shape (Kotak / Lingkaran / Bentuk L / U / T / Pentagon / Hexagon / Octagon / Trapesium / Kapsul)
  activeWallShape: 'rectangle',
  wallShapeIncludeFloor: true,
  wallShapeIncludeDak: false,
  wallShapeDraft: null,

  // v15.0 Canvas Pan Controller (3D & 2D directional pan + reset)
  panCommand: null,

  statusMessage: 'Pilih Mode Anggaran pada dialog Project Baru untuk memulai.',

  _syncOut: () => {},

  /**
   * Menyimpan snapshot baru ke History Timeline (memotong cabang redo di depan index saat ini).
   */
  _commitElements: (rawNextElements, actionLabel, extraState = {}) => {
    const { historyStack, historyIndex, levels, materials, families, _syncOut } = get();
    const nextElements = enforceRoofsAboveWalls(rawNextElements, levels);
    const truncated = historyStack.slice(0, historyIndex + 1);
    const entry = makeHistoryEntry(actionLabel, nextElements, levels, materials, families);
    const nextStack = [...truncated, entry].slice(-50);

    const prevClashCount = get().clashes.length;
    const nextClashes = runClashDetection(nextElements, 0.025, { ignoredClashKeys: get().ignoredClashKeys });
    set({
      elements: nextElements,
      clashes: nextClashes,
      clashBannerDismissed: nextClashes.length > prevClashCount ? false : get().clashBannerDismissed,
      historyStack: nextStack,
      historyIndex: nextStack.length - 1,
      ...extraState,
    });
    _syncOut(nextElements);
    saveProjectAutoBackup(get());
  },

  // --- v5.0 UNDO / REDO / JUMP HISTORY TIMELINE ---
  undo: () => {
    const { historyStack, historyIndex, _syncOut } = get();
    if (historyIndex <= 0) return;
    const targetIdx = historyIndex - 1;
    const entry = historyStack[targetIdx];
    const restored = JSON.parse(JSON.stringify(entry.elements));
    const nextLevels = Array.isArray(entry.levels) && entry.levels.length > 0 ? JSON.parse(JSON.stringify(entry.levels)) : get().levels;
    const nextMaterials = entry.materials && typeof entry.materials === 'object' ? JSON.parse(JSON.stringify(entry.materials)) : get().materials;
    const nextFamilies = Array.isArray(entry.families) ? JSON.parse(JSON.stringify(entry.families)) : get().families;
    const curLvl = get().activeLevel;
    const nextActiveLvl = nextLevels.some((l) => l.id === curLvl) ? curLvl : nextLevels[0]?.id || 'L1';
    set({
      elements: restored,
      levels: nextLevels,
      activeLevel: nextActiveLvl,
      activeLevelId: nextActiveLvl,
      materials: nextMaterials,
      families: nextFamilies,
      historyIndex: targetIdx,
      selectedId: null,
      selectedIds: [],
      clashes: runClashDetection(restored, 0.025, { ignoredClashKeys: get().ignoredClashKeys }),
      statusMessage: `Undo → Kembali ke "${entry.label}" (${entry.time})`,
    });
    _syncOut(restored);
    saveProjectAutoBackup(get());
  },

  redo: () => {
    const { historyStack, historyIndex, _syncOut } = get();
    if (historyIndex >= historyStack.length - 1) return;
    const targetIdx = historyIndex + 1;
    const entry = historyStack[targetIdx];
    const restored = JSON.parse(JSON.stringify(entry.elements));
    const nextLevels = Array.isArray(entry.levels) && entry.levels.length > 0 ? JSON.parse(JSON.stringify(entry.levels)) : get().levels;
    const nextMaterials = entry.materials && typeof entry.materials === 'object' ? JSON.parse(JSON.stringify(entry.materials)) : get().materials;
    const nextFamilies = Array.isArray(entry.families) ? JSON.parse(JSON.stringify(entry.families)) : get().families;
    const curLvl = get().activeLevel;
    const nextActiveLvl = nextLevels.some((l) => l.id === curLvl) ? curLvl : nextLevels[0]?.id || 'L1';
    set({
      elements: restored,
      levels: nextLevels,
      activeLevel: nextActiveLvl,
      activeLevelId: nextActiveLvl,
      materials: nextMaterials,
      families: nextFamilies,
      historyIndex: targetIdx,
      selectedId: null,
      selectedIds: [],
      clashes: runClashDetection(restored, 0.025, { ignoredClashKeys: get().ignoredClashKeys }),
      statusMessage: `Redo → Maju ke "${entry.label}" (${entry.time})`,
    });
    _syncOut(restored);
    saveProjectAutoBackup(get());
  },

  jumpToHistoryIndex: (targetIdx) => {
    const { historyStack, historyIndex, _syncOut } = get();
    if (targetIdx < 0 || targetIdx >= historyStack.length || targetIdx === historyIndex) return;
    const entry = historyStack[targetIdx];
    const restored = JSON.parse(JSON.stringify(entry.elements));
    const nextLevels = Array.isArray(entry.levels) && entry.levels.length > 0 ? JSON.parse(JSON.stringify(entry.levels)) : get().levels;
    const nextMaterials = entry.materials && typeof entry.materials === 'object' ? JSON.parse(JSON.stringify(entry.materials)) : get().materials;
    const nextFamilies = Array.isArray(entry.families) ? JSON.parse(JSON.stringify(entry.families)) : get().families;
    const curLvl = get().activeLevel;
    const nextActiveLvl = nextLevels.some((l) => l.id === curLvl) ? curLvl : nextLevels[0]?.id || 'L1';
    set({
      elements: restored,
      levels: nextLevels,
      activeLevel: nextActiveLvl,
      activeLevelId: nextActiveLvl,
      materials: nextMaterials,
      families: nextFamilies,
      historyIndex: targetIdx,
      selectedId: null,
      selectedIds: [],
      clashes: runClashDetection(restored, 0.025, { ignoredClashKeys: get().ignoredClashKeys }),
      statusMessage: `History Time-Travel → "${entry.label}" (${entry.time})`,
    });
    _syncOut(restored);
    saveProjectAutoBackup(get());
  },

  clearHistoryTimeline: () => {
    const { elements, levels, materials, families } = get();
    const baseEntry = makeHistoryEntry('Checkpoint Saat Ini', elements, levels, materials, families);
    set({
      historyStack: [baseEntry],
      historyIndex: 0,
      statusMessage: 'Riwayat history dibersihkan — state saat ini disimpan sebagai checkpoint awal.',
    });
  },

  clearBudgetAlert: () => set({ budgetAlert: null }),

  // --- v29.0 SUNTIKAN ANGGARAN (TOP-UP PAGU DANA SAAT ANGGARAN KURANG) ---
  injectBudget: (addAmount, note = '') => {
    const cleanAmt = Math.round(Number(addAmount) || 0);
    if (cleanAmt <= 0) return;

    set((state) => {
      const prevMax = Number(state.budgetConfig.maxBudget) || 0;
      const newMax = prevMax + cleanAmt;
      const prevList = Array.isArray(state.budgetConfig.budgetInjections)
        ? state.budgetConfig.budgetInjections
        : [];
      const entry = {
        id: `inj-${Date.now().toString(36)}`,
        amount: cleanAmt,
        note: String(note || '').trim() || 'Suntikan Anggaran Tambahan',
        time: nowTimeStr(),
        prevMax,
        newMax,
      };
      return {
        budgetConfig: {
          ...state.budgetConfig,
          mode: 'capped',
          maxBudget: newMax,
          budgetInjections: [entry, ...prevList].slice(0, 20),
        },
        budgetAlert: {
          type: 'info',
          title: `Suntikan Anggaran +Rp ${cleanAmt.toLocaleString('id-ID')} Berhasil!`,
          message: `Pagu Anggaran Tersedia kini menjadi Rp ${newMax.toLocaleString('id-ID')}. Anda dapat langsung melanjutkan pemasangan elemen.`,
        },
        statusMessage: `Suntikan anggaran +Rp ${cleanAmt.toLocaleString('id-ID')} ditambahkan (Pagu baru: Rp ${newMax.toLocaleString('id-ID')}).`,
      };
    });
    saveProjectAutoBackup(get());
  },

  // --- v5.0 + v17.0 + v25.0 MULTI-STORY LEVEL MANAGER (OTOMATIS TAMBAH DAK BETON + SAMBUNG TANGGA) ---
  addLevel: (name, elevation, autoExtendStairs = true, autoAddDak = true) => {
    const { levels, elements, budgetConfig, _commitElements } = get();
    const sortedPrev = getSortedLevels(levels);
    const prevTopLvl = sortedPrev[sortedPrev.length - 1];
    const nextNum = levels.length + 1;
    const newId = `L${nextNum}`;
    const newElev = Number.isFinite(parseFloat(elevation))
      ? parseFloat(elevation)
      : Number(((prevTopLvl?.elevation ?? 0) + 3.5).toFixed(2));
    const newLvl = {
      id: newId,
      name: name?.trim() || `Level ${nextNum} - Lantai ${nextNum}`,
      elevation: newElev,
    };
    const nextLevels = [...levels, newLvl];

    let extendedCount = 0;
    let working = autoExtendStairs
      ? elements.map((el) => {
          if (el.type !== 'stair') return el;
          const curTop = el.topLevelId || prevTopLvl?.id;
          if (prevTopLvl && curTop === prevTopLvl.id && newElev > (prevTopLvl.elevation ?? 0)) {
            extendedCount++;
            const updatedStair = { ...el, topLevelId: newId };
            const m = computeStairMetrics(updatedStair, nextLevels);
            return {
              ...updatedStair,
              name: `Tangga (${m.span.baseLevel.id}→${m.span.topLevel.id})`,
              position: [el.position[0], m.centerY, el.position[2]],
              dimensions: m.dimensions,
            };
          }
          return el;
        })
      : [...elements];

    // v25.0: Otomatis tambahkan Pelat Dak Beton pada lantai baru mengikuti ukuran bangunan di bawahnya!
    let dakAdded = false;
    if (autoAddDak) {
      const populated = sortedPrev.filter((l) => elements.some((e) => e.levelId === l.id && (e.type === 'wall' || e.type === 'floor')));
      const refLvl = populated[populated.length - 1] || sortedPrev[0];
      const env = computeBuildingCeilingEnvelope(elements, refLvl?.id || 'L1', levels, 0.2);
      const bL = Number(budgetConfig?.buildingLength) || 8;
      const bW = Number(budgetConfig?.buildingWidth) || 6;
      const dakDims =
        env && env.dimensions[0] >= 1.5
          ? [Number((env.dimensions[0] + 0.3).toFixed(2)), 0.2, Number((env.dimensions[2] + 0.3).toFixed(2))]
          : [Number((bL + 0.4).toFixed(2)), 0.2, Number((bW + 0.4).toFixed(2))];
      const dakPos = [env?.position?.[0] ?? 0, Number((newElev - 0.1).toFixed(3)), env?.position?.[2] ?? 0];
      const dakRot = env?.rotation ? [...env.rotation] : [0, 0, 0];

      working = [
        ...working,
        {
          id: `el-dak-${newId}-${Date.now().toString().slice(-4)}`,
          type: 'floor',
          name: `Pelat Dak Beton ${newId} (${dakDims[0]}×${dakDims[2]}m)`,
          levelId: newId,
          position: dakPos,
          dimensions: dakDims,
          rotation: dakRot,
          material: 'concrete',
          isDakSlab: true,
          hostId: null,
        },
      ];
      dakAdded = true;
    }

    set({ levels: nextLevels, activeLevel: newId });
    _commitElements(working, `Tambah ${newLvl.name}${dakAdded ? ' + Pelat Dak' : ''}${extendedCount > 0 ? ' + Tangga' : ''}`, {
      levels: nextLevels,
      activeLevel: newId,
      statusMessage: `${newLvl.name} (+${newLvl.elevation}m) ditambahkan lengkap dengan Pelat Dak Beton${extendedCount > 0 ? ` & ${extendedCount} tangga tersambung` : ''}!`,
    });
  },

  // --- v32.0 MULTI-MEASURE DISTANCE TOOL (BANYAK GARIS UKUR + HAPUS SATUAN + TAMPIL DI DED A3) ---
  recordMeasurePoint: (point) => {
    const { measureDraftStart, measurements, activeLevel } = get();
    const pt = [
      Number((Math.round(point.x * 20) / 20).toFixed(3)),
      Number((Math.round((point.y ?? 0) * 20) / 20).toFixed(3)),
      Number((Math.round(point.z * 20) / 20).toFixed(3)),
    ];

    if (!measureDraftStart) {
      set({
        measureDraftStart: pt,
        measurement: { start: pt, end: null, distance: null },
        statusMessage: `Measure: Titik awal (${pt[0].toFixed(2)}, ${pt[2].toFixed(2)}) — klik titik kedua untuk membuat garis ukur (bisa ukur berkali-kali).`,
      });
      return;
    }

    const dx = pt[0] - measureDraftStart[0];
    const dy = pt[1] - measureDraftStart[1];
    const dz = pt[2] - measureDraftStart[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const horizDist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      set({ statusMessage: 'Titik kedua terlalu dekat dengan titik awal (<5cm). Klik titik yang lebih jauh.' });
      return;
    }

    const existingNums = measurements
      .map((m) => parseInt(String(m.code || '').replace(/^M/i, ''), 10))
      .filter((n) => Number.isFinite(n));
    const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
    const code = `M${nextNum}`;
    const newItem = {
      id: `msr-${Date.now().toString(36)}-${nextNum}`,
      code,
      start: measureDraftStart,
      end: pt,
      distance: Number(dist.toFixed(3)),
      horizontalDist: Number(horizDist.toFixed(3)),
      verticalDist: Number(Math.abs(dy).toFixed(3)),
      levelId: activeLevel || 'L1',
      note: '',
    };
    const nextList = [...measurements, newItem];

    set({
      measurements: nextList,
      measureDraftStart: null,
      measurement: { start: newItem.start, end: newItem.end, distance: newItem.distance },
      statusMessage: `Garis Ukur ${code}: ${dist.toFixed(2)} m (Datar ${horizDist.toFixed(2)}m, ΔY ${Math.abs(dy).toFixed(2)}m) ditambahkan — klik lagi untuk mengukur titik berikutnya!`,
    });
    saveProjectAutoBackup(get());
  },

  deleteMeasurement: (measureId) => {
    const { measurements } = get();
    const target = measurements.find((m) => m.id === measureId);
    const nextList = measurements.filter((m) => m.id !== measureId);
    const last = nextList[nextList.length - 1] || null;
    set({
      measurements: nextList,
      measurement: last
        ? { start: last.start, end: last.end, distance: last.distance }
        : { start: null, end: null, distance: null },
      statusMessage: target ? `Garis ukur ${target.code} (${target.distance.toFixed(2)}m) dihapus.` : 'Garis ukur dihapus.',
    });
    saveProjectAutoBackup(get());
  },

  updateMeasurementNote: (measureId, note) => {
    set((state) => ({
      measurements: state.measurements.map((m) =>
        m.id === measureId ? { ...m, note: String(note || '').slice(0, 36) } : m
      ),
    }));
    saveProjectAutoBackup(get());
  },

  cancelMeasureDraft: () => set({ measureDraftStart: null }),

  clearMeasurement: () => {
    set({
      measurements: [],
      measureDraftStart: null,
      measurements: [],
      measureDraftStart: null,
      measurement: { start: null, end: null, distance: null },
      statusMessage: 'Seluruh garis ukur (Measure Distance) dihapus.',
    });
    saveProjectAutoBackup(get());
  },

  // --- v5.0 + v11.0 MODIFY TOOLS (SUPPORT SINGLE & CTRL MULTI-SELECT!) ---
  duplicateSelectedElement: () => {
    const { selectedId, selectedIds, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const targets = elements.filter((e) => activeIds.includes(e.id));
    if (targets.length === 0) {
      set({ statusMessage: 'Pilih 1 atau lebih elemen terlebih dahulu untuk Duplicate (CO).' });
      return;
    }

    const ts = Date.now().toString().slice(-4);
    const clonedGroupMap = new Map();
    const clones = targets.map((target, idx) => {
      const cloned = JSON.parse(JSON.stringify(target));
      if (cloned.joinedGroupId) {
        if (!clonedGroupMap.has(cloned.joinedGroupId)) {
          clonedGroupMap.set(cloned.joinedGroupId, `grp-${Date.now().toString(36)}-${idx + 1}`);
        }
        cloned.joinedGroupId = clonedGroupMap.get(cloned.joinedGroupId);
      }
      const newId = `el-${target.type}-${ts}-${idx + 1}`;
      if (target.hostId) {
        return {
          ...cloned,
          id: newId,
          name: `${target.name} (Copy)`,
          offsetAlongWall: (target.offsetAlongWall || 0) + 1.4,
        };
      }
      return {
        ...cloned,
        id: newId,
        name: `${target.name} (Copy)`,
        position: [target.position[0] + 1.0, target.position[1], target.position[2] + 1.0],
      };
    });

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const check = checkBudgetAllowance([...elements, ...clones], levels, materials, families, budgetConfig);
      if (!check.allowed) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Duplicate Diblokir — Melebihi Anggaran',
            neededAmount: Math.max(1000000, Math.ceil((check.excess || 0) / 1000000) * 1000000),
            message: `Menduplikasi ${clones.length} elemen melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    const newIds = clones.map((c) => c.id);
    _commitElements(
      [...elements, ...clones],
      clones.length > 1 ? `Duplikasi ${clones.length} Elemen` : `Duplikasi ${targets[0].name}`,
      {
        selectedIds: newIds,
        selectedId: newIds[newIds.length - 1],
        statusMessage: `${clones.length} elemen berhasil diduplikasi.`,
      }
    );
  },

  rotateSelected90: () => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const targets = elements.filter((e) => activeIds.includes(e.id) && !e.hostId);
    if (targets.length === 0) return;

    // Jika multi-select (>1), putar bersama mengelilingi titik tengah grup!
    const pivotX = targets.reduce((s, e) => s + e.position[0], 0) / targets.length;
    const pivotZ = targets.reduce((s, e) => s + e.position[2], 0) / targets.length;
    const idSet = new Set(targets.map((t) => t.id));

    const nextElements = elements.map((el) => {
      if (!idSet.has(el.id)) return el;
      const nextRotY = ((el.rotation?.[1] || 0) + Math.PI / 2) % (Math.PI * 2);
      if (targets.length === 1) {
        return { ...el, rotation: [0, nextRotY, 0] };
      }
      const dx = el.position[0] - pivotX;
      const dz = el.position[2] - pivotZ;
      // Rotasi +90° di sekitar sumbu Y Three.js: (dx, dz) -> (dz, -dx)
      return {
        ...el,
        position: [Number((pivotX + dz).toFixed(3)), el.position[1], Number((pivotZ - dx).toFixed(3))],
        rotation: [0, nextRotY, 0],
      };
    });

    _commitElements(
      nextElements,
      targets.length > 1 ? `Putar 90° (${targets.length} Elemen)` : `Putar 90° ${targets[0].name}`,
      {
        statusMessage: `${targets.length} elemen diputar 90°.`,
      }
    );
  },

  mirrorSelectedX: () => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (activeIds.length === 0) return;
    const idSet = new Set(activeIds);

    const nextElements = elements.map((el) => {
      if (!idSet.has(el.id)) return el;
      if (el.hostId) {
        return { ...el, offsetAlongWall: -(el.offsetAlongWall || 0) };
      }
      return {
        ...el,
        position: [-el.position[0], el.position[1], el.position[2]],
        rotation: [0, -(el.rotation?.[1] || 0), 0],
      };
    });

    _commitElements(
      nextElements,
      activeIds.length > 1 ? `Mirror X (${activeIds.length} Elemen)` : 'Mirror X Elemen',
      {
        statusMessage: `${activeIds.length} elemen dicerminkan terhadap sumbu X.`,
      }
    );
  },

  updateSelectedMaterialBulk: (matKey) => {
    const { selectedIds, selectedId, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (activeIds.length === 0) return;
    const idSet = new Set(activeIds);

    const nextElements = elements.map((el) =>
      idSet.has(el.id) && el.type !== 'family' && el.type !== 'glbmodel' ? { ...el, material: matKey } : el
    );

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Ganti Material Massal Melebihi Pagu',
            message: `Total RAB menjadi Rp ${Math.round(afterCheck.projectedTotal).toLocaleString('id-ID')} (melebihi pagu Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}).`,
          },
        });
        return;
      }
    }

    _commitElements(nextElements, `Ganti Material (${activeIds.length} Elemen → ${materials[matKey]?.name || matKey})`, {
      statusMessage: `Material ${activeIds.length} elemen diubah ke ${materials[matKey]?.name || matKey}.`,
    });
  },

  deleteSelectedElements: () => {
    const { selectedIds, selectedId, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (activeIds.length === 0) return;
    const idSet = new Set(activeIds);
    const nextElements = elements.filter((el) => !idSet.has(el.id) && (!el.hostId || !idSet.has(el.hostId)));
    _commitElements(
      nextElements,
      activeIds.length > 1 ? `Hapus ${activeIds.length} Elemen` : 'Hapus Elemen',
      {
        selectedId: null,
        selectedIds: [],
        draggingWall: null,
        draggingRoofHandle: null,
        alignGuides: [],
        statusMessage: `${activeIds.length} elemen dihapus & RAB diperbarui.`,
      }
    );
  },

  // --- NEW PROJECT (WARNING + 2 BUDGET MODES) ---
  startNewProject: ({
    projectName,
    mode,
    maxBudget,
    strictLock = true,
    autoDowngradeMaterial = true,
    starterTemplate = 'house',
    buildingLength = 8,
    buildingWidth = 6,
    wallHeight = 3.5,
    siteConfig = null,
    terrainType = 'empty_dark',
    renderQualityMode = 'standard',
  }) => {
    const { materials, families, _syncOut } = get();
    const safeL = Number(Math.max(3, Math.min(60, Number(buildingLength) || 8)).toFixed(2));
    const safeW = Number(Math.max(3, Math.min(60, Number(buildingWidth) || 6)).toFixed(2));
    const safeH = Number(Math.max(2.4, Math.min(6.0, Number(wallHeight) || 3.5)).toFixed(2));

    const nextLevels = [
      { id: 'L1', name: 'Level 1 - Ground Floor', elevation: 0 },
      { id: 'L2', name: 'Level 2 - Upper / Roof', elevation: safeH },
      { id: 'L3', name: 'Level 3 - Penthouse', elevation: Number((safeH * 2).toFixed(2)) },
    ];

    let baseElements = buildStarterBuildingElements({
      length: safeL,
      width: safeW,
      wallHeight: safeH,
      template: starterTemplate,
    });

    const nextBudgetConfig = {
      projectName: projectName?.trim() || 'Proyek BIM Baru',
      mode: mode === 'capped' ? 'capped' : 'open',
      maxBudget: Math.max(1000000, Number(maxBudget) || 120000000),
      strictLock: Boolean(strictLock),
      autoDowngradeMaterial: Boolean(autoDowngradeMaterial),
      buildingLength: safeL,
      buildingWidth: safeW,
      wallHeight: safeH,
      siteConfig: siteConfig && typeof siteConfig === 'object' ? siteConfig : null,
      budgetInjections: [],
      initialized: true,
    };

    let alertObj = null;
    let statusMsg = '';

    if (nextBudgetConfig.mode === 'capped' && baseElements.length > 0 && nextBudgetConfig.autoDowngradeMaterial) {
      const opt = optimizeElementsToBudget(baseElements, nextLevels, materials, families, nextBudgetConfig.maxBudget);
      baseElements = opt.optimizedElements;
      if (opt.changedCount > 0) {
        alertObj = {
          type: opt.fitsBudget ? 'info' : 'warning',
          title: opt.fitsBudget
            ? 'Material Otomatis Disesuaikan dengan Anggaran'
            : 'Template Melebihi Anggaran Tersedia',
          message: opt.fitsBudget
            ? `${opt.changedCount} elemen otomatis diturunkan ke material ekonomis agar masuk pagu Rp ${nextBudgetConfig.maxBudget.toLocaleString('id-ID')}.`
            : `Setelah optimasi ekonomis, total template Rp ${Math.round(opt.finalTotal).toLocaleString('id-ID')} masih melebihi pagu Rp ${nextBudgetConfig.maxBudget.toLocaleString('id-ID')}.`,
        };
      }
      statusMsg = `Project "${nextBudgetConfig.projectName}" (${safeL}×${safeW}m, ${(safeL * safeW).toFixed(1)} m²) dimulai dengan Limit Anggaran Rp ${nextBudgetConfig.maxBudget.toLocaleString('id-ID')}.`;
    } else if (nextBudgetConfig.mode === 'capped') {
      statusMsg = `Project "${nextBudgetConfig.projectName}" (${safeL}×${safeW}m, ${(safeL * safeW).toFixed(1)} m²) dimulai dengan Limit Anggaran Rp ${nextBudgetConfig.maxBudget.toLocaleString('id-ID')}.`;
    } else {
      statusMsg = `Project "${nextBudgetConfig.projectName}" (${safeL}×${safeW}m, ${(safeL * safeW).toFixed(1)} m²) dimulai (Mode Anggaran Hasil Kerja Total).`;
    }

    const initHist = [
      makeHistoryEntry(`Project Baru: ${nextBudgetConfig.projectName} (${safeL}×${safeW}m)`, baseElements, nextLevels, materials, families),
    ];

    set({
      levels: nextLevels,
      activeLevel: 'L1',
      elements: baseElements,
      historyStack: initHist,
      historyIndex: 0,
      selectedId: null,
      selectedIds: [],
      activeTool: 'select',
      hiddenSegments: {},
      hiddenElementIds: {},
      measurements: [],
      measureDraftStart: null,
      measurement: { start: null, end: null, distance: null },
      budgetConfig: nextBudgetConfig,
      renderQualityMode: renderQualityMode === 'cinema_vray' ? 'cinema_vray' : 'standard',
      realisticRenderEnabled: renderQualityMode === 'cinema_vray',
      environmentConfig: {
        ...get().environmentConfig,
        showTerrain: true,
        terrainType: getTerrainPreset(terrainType).id,
      },
      budgetAlert: alertObj,
      alignGuides: [],
      wallChain: { points: [], previewPoint: null, inheritedSpec: null, createdIds: [] },
      ignoredClashKeys: [],
      clashes: runClashDetection(baseElements),
      showNewProjectModal: false,
      statusMessage: statusMsg,
    });
    _syncOut(baseElements);
  },

  updateBudgetConfig: (patch) => {
    set((state) => ({
      budgetConfig: { ...state.budgetConfig, ...patch },
    }));
  },

  autoOptimizeMaterialsForBudget: () => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    if (budgetConfig.mode !== 'capped') {
      set({
        budgetAlert: {
          type: 'info',
          title: 'Mode Anggaran Bebas Aktif',
          message: 'Ubah mode ke "Anggaran Tersedia" terlebih dahulu untuk auto-optimasi bahan.',
        },
      });
      return;
    }

    const opt = optimizeElementsToBudget(elements, levels, materials, families, budgetConfig.maxBudget);
    if (opt.changedCount === 0 && opt.fitsBudget) {
      set({
        budgetAlert: {
          type: 'info',
          title: 'Anggaran Sudah Aman',
          message: 'Total RAB proyek saat ini sudah berada di dalam batas anggaran tersedia.',
        },
      });
      return;
    }

    _commitElements(opt.optimizedElements, `Auto-Optimasi Bahan (${opt.changedCount} elemen)`, {
      budgetAlert: {
        type: opt.fitsBudget ? 'info' : 'warning',
        title: opt.fitsBudget ? 'Optimasi Bahan Berhasil' : 'Sudah pada Tier Termurah',
        message: opt.fitsBudget
          ? `${opt.changedCount} elemen diturunkan ke material ekonomis. Total RAB kini Rp ${Math.round(opt.finalTotal).toLocaleString('id-ID')}.`
          : `${opt.changedCount} elemen sudah di tier termurah (Rp ${Math.round(opt.finalTotal).toLocaleString('id-ID')}), namun masih melebihi pagu Rp ${budgetConfig.maxBudget.toLocaleString('id-ID')}.`,
      },
      statusMessage: `Auto-Optimasi Bahan selesai (${opt.changedCount} elemen disesuaikan).`,
    });
  },

  updateMaterialPrice: (matKey, patch) => {
    set((state) => {
      const existing = state.materials[matKey];
      if (!existing) return state;
      return {
        materials: {
          ...state.materials,
          [matKey]: { ...existing, ...patch },
        },
        statusMessage: `Harga material "${existing.name}" diperbarui & RAB disinkronkan.`,
      };
    });
  },

  addCustomMaterial: (matDef) => {
    const key = `mat_custom_${Date.now().toString().slice(-4)}`;
    set((state) => ({
      materials: {
        ...state.materials,
        [key]: matDef,
      },
      statusMessage: `Material baru "${matDef.name}" ditambahkan ke katalog harga.`,
    }));
  },

  toggleXrayMode: () => {
    set((state) => {
      const nextEnabled = !state.xrayConfig.enabled;
      return {
        xrayConfig: { ...state.xrayConfig, enabled: nextEnabled },
        visualStyle: nextEnabled ? 'xray' : state.visualStyle === 'xray' ? 'shaded' : state.visualStyle,
        statusMessage: nextEnabled
          ? 'Mode X-Ray + Sinkronisasi RAB Aktif (Struktur, Balok, Pondasi, MEP, & Label Rp ditampilkan).'
          : 'Mode X-Ray dinonaktifkan.',
      };
    });
  },

  updateXrayConfig: (patch) => {
    set((state) => {
      const next = { ...state.xrayConfig, ...patch };
      return {
        xrayConfig: next,
        visualStyle:
          patch.enabled !== undefined
            ? patch.enabled
              ? 'xray'
              : state.visualStyle === 'xray'
              ? 'shaded'
              : state.visualStyle
            : state.visualStyle,
      };
    });
  },

  toggleSegmentVisibility: (segType) => {
    const state = get();
    const hiddenSegments = { ...state.hiddenSegments, [segType]: !state.hiddenSegments[segType] };
    const selectedIds = state.selectedIds.filter((id) => {
      const el = state.elements.find((item) => item.id === id);
      const host = el?.hostId && state.elements.find((item) => item.id === el.hostId);
      return el && !hiddenSegments[el.type] && (!host || !hiddenSegments[host.type]);
    });
    const selectedId = selectedIds.includes(state.selectedId) ? state.selectedId : selectedIds[selectedIds.length - 1] || null;
    set({ hiddenSegments, selectedIds, selectedId });
  },

  toggleBudgetHud: () =>
    set((state) => ({
      budgetHudCollapsed: !state.budgetHudCollapsed,
    })),

  toggleToolInfo: () =>
    set((state) => ({
      toolInfoCollapsed: !state.toolInfoCollapsed,
    })),

  togglePropertiesPanel: () =>
    set((state) => ({
      propertiesPanelCollapsed: !state.propertiesPanelCollapsed,
    })),

  toggleRightPanel: () =>
    set((state) => ({
      rightPanelCollapsed: !state.rightPanelCollapsed,
    })),

  dismissClashBanner: () => set({ clashBannerDismissed: true }),

  toggleOrthoLock: () =>
    set((state) => ({
      orthoLock: !state.orthoLock,
      alignGuides: [],
      statusMessage: !state.orthoLock
        ? 'Mode Luruskan (Ortho Lock) AKTIF — tarikan objek, titik, & wall selalu lurus sejajar tanpa melenceng.'
        : 'Mode Luruskan (Ortho Lock) NONAKTIF — tarikan sudut bebas.',
    })),

  // --- v13.0 RATA SEJAJAR & LURUSKAN 1-KLIK ---
  alignSelectedElements: (mode) => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const res = computeAlignSelectedElements(activeIds, mode, elements);
    if (!res.ok) {
      set({ statusMessage: res.reason });
      return;
    }

    const nextElements = elements.map((el) =>
      res.patches.has(el.id) ? { ...el, ...res.patches.get(el.id) } : el
    );

    _commitElements(nextElements, `${res.label} (${res.movedCount} elemen)`, {
      alignGuides: [],
      statusMessage: `${res.label} berhasil diterapkan sejajar dengan "${res.referenceName}".`,
    });
  },

  straightenSelectedElements: () => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const res = computeStraightenElements(activeIds, elements);
    if (!res.ok) {
      set({ statusMessage: res.reason });
      return;
    }

    const nextElements = elements.map((el) =>
      res.patches.has(el.id) ? { ...el, ...res.patches.get(el.id) } : el
    );

    _commitElements(nextElements, `Luruskan ${res.count} Elemen (${res.angleDeg}°)`, {
      alignGuides: [],
      statusMessage: `${res.count} elemen berhasil diluruskan sejajar sumbu bangunan (${res.angleDeg}°).`,
    });
  },

  // --- v13.0 PRESET & SLIDER PUNCAK BUBUNGAN (KEMIRINGAN LOGIKA GABLES.JPG) ---
  updateRoofRidgeHeights: (roofId, { ridgeHeightStart, ridgeHeightEnd }) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const roof = elements.find((e) => e.id === roofId && e.type === 'roof');
    if (!roof) return;

    const oldH = roof.dimensions[1] || 1.8;
    const baseY = roof.position[1] - oldH / 2;
    const nextH0 = Math.max(0.05, Math.min(6.5, Number(ridgeHeightStart ?? roof.ridgeHeightStart ?? oldH)));
    const nextH1 = Math.max(0.05, Math.min(6.5, Number(ridgeHeightEnd ?? roof.ridgeHeightEnd ?? oldH)));
    const newMaxH = Math.max(0.35, nextH0, nextH1);

    const patch = {
      ridgeHeightStart: Number(nextH0.toFixed(2)),
      ridgeHeightEnd: Number(nextH1.toFixed(2)),
      dimensions: [roof.dimensions[0], Number(newMaxH.toFixed(2)), roof.dimensions[2]],
      position: [roof.position[0], Number((baseY + newMaxH / 2).toFixed(3)), roof.position[2]],
    };

    if (roof.connectedToRoofId) {
      const parentRoof = elements.find((e) => e.id === roof.connectedToRoofId);
      if (parentRoof) {
        const mainH = parentRoof.dimensions[1] || 1.9;
        const mainHalfSpan = Math.min(parentRoof.dimensions[0], parentRoof.dimensions[2]) / 2;
        if (roof.connectedEnd === 'start') {
          patch.valleyExtendStart = Number(Math.max(0.25, mainHalfSpan * Math.min(1, nextH0 / Math.max(0.25, mainH))).toFixed(2));
        } else if (roof.connectedEnd === 'end') {
          patch.valleyExtendEnd = Number(Math.max(0.25, mainHalfSpan * Math.min(1, nextH1 / Math.max(0.25, mainH))).toFixed(2));
        }
      }
    }

    const nextElements = elements.map((el) => (el.id === roofId ? { ...el, ...patch } : el));

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Tinggi Puncak Atap Melebihi Pagu',
            message: `Melebihi pagu Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements(nextElements, `Atur Puncak Atap (${nextH0.toFixed(1)}m → ${nextH1.toFixed(1)}m)`, {
      statusMessage: `Puncak atap "${roof.name}" diatur: Ujung 1 = ${nextH0.toFixed(2)}m, Ujung 2 = ${nextH1.toFixed(2)}m.`,
    });
  },

  applyRoofSlopePreset: (roofId, preset) => {
    const { elements, updateRoofRidgeHeights } = get();
    const roof = elements.find((e) => e.id === roofId && e.type === 'roof');
    if (!roof) return;

    const parent = roof.connectedToRoofId ? elements.find((e) => e.id === roof.connectedToRoofId) : null;
    const baseMainH = parent ? parent.dimensions[1] : Math.max(1.8, roof.dimensions[1]);
    const isStartConn = roof.connectedEnd === 'start';

    let hIn = baseMainH;
    let hOut = baseMainH;

    if (preset === 'gablesEqual') {
      hIn = baseMainH;
      hOut = baseMainH;
    } else if (preset === 'tipDrop') {
      hIn = baseMainH;
      hOut = Number((baseMainH * 0.45).toFixed(2));
    } else if (preset === 'tipEave') {
      hIn = baseMainH;
      hOut = 0.08;
    } else if (preset === 'lowJoin') {
      hIn = Number((baseMainH * 0.72).toFixed(2));
      hOut = Number((baseMainH * 0.35).toFixed(2));
    }

    updateRoofRidgeHeights(roofId, {
      ridgeHeightStart: isStartConn ? hIn : hOut,
      ridgeHeightEnd: isStartConn ? hOut : hIn,
    });
  },

  setActiveTool: (tool) =>
    set((state) => {
      if (tool === 'moveWall') {
        const curSelIds = state.selectedIds.length > 0 ? state.selectedIds : state.selectedId ? [state.selectedId] : [];
        const movableSel = curSelIds
          .map((id) => state.elements.find((e) => e.id === id))
          .filter((e) => e && !e.hostId);
        if (movableSel.length === 0) {
          return {
            activeTool: 'select',
            draggingWall: null,
            statusMessage: 'Pilih objek terlebih dahulu (klik objek di kanvas 3D/2D), baru tekan tombol Geser (MV)!',
          };
        }
        const lockLabel =
          movableSel.length > 1 ? `${movableSel.length} objek terpilih` : `"${movableSel[0].name}"`;
        return {
          activeTool: 'moveWall',
          draggingWall: null,
          draggingRoofHandle: null,
          roofPreview: null,
          floorPreview: null,
          ceilingPreview: null,
          poolDraft: null,
          wallShapeDraft: null,
          joinWallSourceId: null,
          wallChain: { points: [], previewPoint: null, inheritedSpec: null, createdIds: [] },
          statusMessage: `Mode Geser Terkunci pada ${lockLabel} — hanya objek terpilih ini yang dapat digeser (elemen lain aman tidak tergeser). Tekan ESC / Select untuk ganti objek.`,
        };
      }
      return {
      activeTool: tool,
      draggingWall: null,
      draggingRoofHandle: null,
      roofPreview: tool === 'roof' ? state.roofPreview : null,
      floorPreview: tool === 'floor' ? state.floorPreview : null,
      ceilingPreview: tool === 'ceiling' ? state.ceilingPreview : null,
      poolDraft: null,
      wallShapeDraft: null,
      joinWallSourceId: tool === 'joinWall' ? state.joinWallSourceId : null,
      wallChain:
        tool === 'wall'
          ? state.wallChain
          : { points: [], previewPoint: null, inheritedSpec: null, createdIds: [] },
      statusMessage:
        tool === 'wall'
          ? 'Mode Gambar Wall Tersambung: Klik di mana saja (atau pada dinding utama) untuk drop titik, lalu klik titik berikutnya. Tekan ESC jika selesai.'
          : tool === 'stair'
          ? 'Mode Tangga Multi-Lantai (ST): Klik area denah 3D/2D untuk memasang tangga. Atur Dari Lantai → Sampai Lantai N di Properties!'
          : tool === 'wallShape'
          ? 'Mode Ruang Dinding (WS): Pilih bentuk (Kotak/Lingkaran/L/Pentagon/dll.) lalu klik & tarik persegi di kanvas 3D/2D!'
          : tool === 'pool'
          ? 'Mode Kolam Renang (PL): Klik & tarik persegi (Drop Rectangle) di halaman 3D/2D — tanah dalam kolam otomatis hilang & air terlihat!'
          : tool === 'ceiling'
          ? 'Mode Plafon Penutup Sebelum Atap (CE): Arahkan ke ruangan lalu klik untuk memasang plafon tepat di bawah atap.'
          : tool === 'roof'
          ? 'Mode Atap Otomatis: Arahkan kursor ke dalam ruangan kosong untuk pratinjau atap, lalu klik untuk memasang di atas tembok.'
          : tool === 'panCanvas'
          ? 'Mode Geser Canvas Aktif: Klik-kiri & seret area kerja 3D atau 2D ke samping / atas / bawah (atau pakai tombol panah Pan).'
          : tool === 'moveWall'
          ? 'Mode Geser Aktif: Klik & seret Dinding atau Atap langsung di kanvas 3D maupun 2D.'
          : tool === 'joinWall'
          ? 'Mode Sambung Wall/Atap Aktif: Klik Wall 1 → Wall 2, atau Atap 1 → Atap 2 di kanvas.'
          : state.statusMessage,
      };
    }),

  updateRoofPlacementPreview: (point) => {
    const { activeTool, elements, activeLevel, levels, roofPreview } = get();
    if (activeTool !== 'roof' || !point) return;
    let preview = computeRoomRoofAtPoint(point, elements, activeLevel, levels, {
      overhang: 0.5,
      pitchDeg: 28,
      roofStyle: 'hip',
    });

    // v13.0: Jika ruangan baru bersebelahan dengan atap utama, pratinjau otomatis menjadi Cross-Gable menyambung!
    const pseudoCandidate = {
      id: '__preview_roof__',
      type: 'roof',
      levelId: activeLevel,
      position: preview.position,
      dimensions: preview.dimensions,
      rotation: preview.rotation,
      corners: preview.corners,
      roofStyle: preview.roofStyle,
      ridgeAxis: preview.ridgeAxis,
    };
    const adjacentRoof = findAdjacentMainRoof(pseudoCandidate, elements);
    if (adjacentRoof) {
      const cg = computeCrossGableConnection(pseudoCandidate, adjacentRoof, elements, levels);
      if (cg.ok) {
        preview = {
          ...preview,
          ...cg.patch,
          sourceLabel: `Cross-Gable Menyambung ke ${adjacentRoof.name}`,
          detectedRoom: true,
        };
      }
    }
    if (
      roofPreview &&
      roofPreview.position[0] === preview.position[0] &&
      roofPreview.position[2] === preview.position[2] &&
      roofPreview.dimensions[0] === preview.dimensions[0] &&
      roofPreview.dimensions[2] === preview.dimensions[2]
    ) {
      return;
    }
    set({ roofPreview: preview });
  },

  fitSelectedRoofToRoom: () => {
    const { selectedId, elements, activeLevel, levels, materials, families, budgetConfig, _commitElements } = get();
    const roof = elements.find((e) => e.id === selectedId && e.type === 'roof');
    if (!roof) return;

    const fitted = computeRoomRoofAtPoint(
      { x: roof.position[0], z: roof.position[2] },
      elements,
      roof.levelId || activeLevel,
      levels,
      {
        roofStyle: roof.roofStyle || 'hip',
        pitchDeg: roof.pitchDeg ?? 28,
        overhang: roof.overhang ?? 0.5,
        ridgeAxis: roof.ridgeAxis,
      }
    );

    const nextElements = elements.map((el) =>
      el.id === roof.id
        ? {
            ...el,
            position: fitted.position,
            dimensions: fitted.dimensions,
            rotation: fitted.rotation,
            ridgeAxis: fitted.ridgeAxis,
          }
        : el
    );

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Penyesuaian Atap Melebihi Pagu',
            message: `Ukuran atap (${fitted.dimensions[0]}m × ${fitted.dimensions[2]}m) melebihi pagu Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements(nextElements, `Pas-kan ${roof.name} ke ${fitted.sourceLabel}`, {
      statusMessage: `${roof.name} disesuaikan menutupi ${fitted.sourceLabel} (${fitted.dimensions[0]}m × ${fitted.dimensions[2]}m) di atas tembok (+${fitted.wallTopY}m).`,
    });
  },

  // --- v11.0 UNIVERSAL ON-CANVAS HANDLE DRAG (CORNER / EDGE / ENDPOINT / THICKNESS / ROTATE / HEIGHT / OPENING) ---
  startRoofHandleDrag: (elementId, kind, index, pointerPoint) => {
    const el = get().elements.find((e) => e.id === elementId);
    if (!el) return;

    const planeY =
      el.type === 'roof'
        ? el.position[1] - el.dimensions[1] / 2
        : el.type === 'floor' || el.type === 'room' || el.type === 'ceiling'
        ? el.position[1] + el.dimensions[1] / 2
        : el.position[1];

    const worldCorners = getElementWorldCorners(el);
    const labelMap = {
      corner: `Menggeser Titik Sudut #${index + 1} ${el.name}...`,
      edge: `Mengubah Ukuran Sisi ${el.name}...`,
      endpoint: `Menarik Titik Ujung ${el.name} (otomatis snap)...`,
      thickness: `Mengubah Ketebalan ${el.name}...`,
      rotate: `Memutar & Align Sudut ${el.name}...`,
      height: `Mengubah Tinggi 3D ${el.name}...`,
      openingWidth: `Mengubah Lebar Bukaan ${el.name}...`,
      openingHeight: `Mengubah Tinggi Bukaan ${el.name}...`,
      openingSlide: `Menggeser ${el.name} di sepanjang dinding...`,
      ridgePeak: `Mengatur Tinggi Puncak Ujung #${index + 1} ${el.name} (Kemiringan Logika)...`,
    };

    // Simpan salinan seluruh elemen awal agar pembatalan budget / hosted offset selalu bersih
    set({
      selectedId: elementId,
      selectedIds: [elementId],
      draggingWall: null,
      draggingRoofHandle: {
        roofId: elementId, // alias kompatibilitas
        elementId,
        elementType: el.type,
        roofName: el.name,
        kind,
        index,
        planeY,
        isVertical: kind === 'height' || kind === 'openingHeight' || kind === 'ridgePeak',
        startRoof: JSON.parse(JSON.stringify(el)),
        startElement: JSON.parse(JSON.stringify(el)),
        startSnapshot: JSON.parse(JSON.stringify(get().elements)),
        startWorldCorners: worldCorners,
        startCenter: [el.position[0], el.position[2]],
        anchorWorld: pointerPoint ? [pointerPoint.x, pointerPoint.y, pointerPoint.z] : [...el.position],
        snapLabel: null,
      },
      statusMessage: labelMap[kind] || `Mengedit ${el.name}...`,
    });
  },

  updateRoofHandleDrag: (pointerPoint, fineSnap = false) => {
    const { draggingRoofHandle, levels, orthoLock } = get();
    if (!draggingRoofHandle || !pointerPoint) return;

    const { elementId, startSnapshot } = draggingRoofHandle;
    const res = computeElementHandleUpdate(
      draggingRoofHandle,
      pointerPoint,
      startSnapshot,
      levels,
      fineSnap,
      Boolean(orthoLock || fineSnap)
    );
    if (!res || !res.patch) return;

    const hostedDelta = res.hostedOffsetDelta || 0;
    const nextElements = startSnapshot.map((el) => {
      if (el.id === elementId) {
        return { ...el, ...res.patch };
      }
      if (hostedDelta !== 0 && el.hostId === elementId) {
        return {
          ...el,
          offsetAlongWall: Number(((el.offsetAlongWall || 0) + hostedDelta).toFixed(3)),
        };
      }
      return el;
    });

    set({
      elements: enforceRoofsAboveWalls(nextElements, levels),
      alignGuides: res.guides || [],
      draggingRoofHandle: {
        ...draggingRoofHandle,
        snapLabel: res.snapLabel,
      },
    });
  },

  endRoofHandleDrag: () => {
    const { draggingRoofHandle, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    if (!draggingRoofHandle) return;

    const { elementId, roofName, kind, index, startElement, startSnapshot } = draggingRoofHandle;
    const current = elements.find((e) => e.id === elementId);
    if (!current) {
      set({ draggingRoofHandle: null });
      return;
    }

    const changed = JSON.stringify(current) !== JSON.stringify(startElement);
    if (!changed) {
      set({ draggingRoofHandle: null });
      return;
    }

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(startSnapshot, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          elements: startSnapshot,
          draggingRoofHandle: null,
          budgetAlert: {
            type: 'error',
            title: 'Resize Elemen Dibatasi Anggaran',
            message: `Memperbesar "${roofName}" melebihi pagu sebesar Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}. Perkecil dimensi atau ganti material ekonomis.`,
          },
        });
        return;
      }
    }

    const actionText =
      kind === 'corner'
        ? `Geser Sudut #${index + 1} ${roofName}`
        : kind === 'edge'
        ? `Resize Sisi ${roofName}`
        : kind === 'endpoint'
        ? `Tarik Ujung ${roofName}`
        : kind === 'thickness'
        ? `Ubah Tebal ${roofName}`
        : kind === 'height'
        ? `Ubah Tinggi ${roofName}`
        : kind === 'ridgePeak'
        ? `Atur Puncak Ujung #${index + 1} ${roofName}`
        : kind === 'rotate'
        ? `Align Sudut ${roofName}`
        : `Resize ${roofName}`;

    _commitElements(elements, actionText, {
      draggingRoofHandle: null,
      alignGuides: [],
      statusMessage: `${actionText} selesai (${current.dimensions[0]}m × ${current.dimensions[1]}m × ${current.dimensions[2]}m).`,
    });
  },

  snapSelectedRoofCornersToWalls: () => {
    const { selectedId, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const roof = elements.find((e) => e.id === selectedId && e.type === 'roof');
    if (!roof) return;

    const snapped = snapRoofCornersToWalls(roof, elements, levels);
    if (!snapped) {
      set({ statusMessage: 'Tidak ditemukan sudut tembok yang dekat (<2.4m) dari sudut atap.' });
      return;
    }

    const nextElements = elements.map((el) =>
      el.id === roof.id
        ? {
            ...el,
            position: snapped.position,
            dimensions: snapped.dimensions,
            corners: snapped.corners,
          }
        : el
    );

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Snap Sudut Atap Melebihi Pagu',
            message: `Menyesuaikan sudut atap melebihi pagu Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements(nextElements, `Snap Sudut ${roof.name} ke Tembok`, {
      statusMessage: `${snapped.snappedCount} titik sudut "${roof.name}" diselaraskan sempurna mengikuti tembok.`,
    });
  },

  resizeSelectedRoofByFactor: (factor) => {
    const { selectedId, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const roof = elements.find((e) => e.id === selectedId && e.type === 'roof');
    if (!roof) return;

    const scaled = scaleRoofCorners(roof, factor, elements, levels);
    if (!scaled) {
      set({ statusMessage: 'Ukuran atap sudah mencapai batas minimum (1.0m).' });
      return;
    }

    const nextElements = elements.map((el) =>
      el.id === roof.id
        ? {
            ...el,
            position: scaled.position,
            dimensions: scaled.dimensions,
            corners: scaled.corners,
          }
        : el
    );

    if (factor > 1 && budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Pembesaran Atap Melebihi Pagu',
            message: `Membesarkan atap melebihi batas anggaran sebesar Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    const label = factor < 1 ? `Kecilkan ${roof.name}` : `Besarkan ${roof.name}`;
    _commitElements(nextElements, label, {
      statusMessage: `${label} → ${scaled.dimensions[0]}m × ${scaled.dimensions[2]}m.`,
    });
  },

  resetSelectedRoofToRect: () => {
    const { selectedId, elements, _commitElements } = get();
    const target = elements.find((e) => e.id === selectedId && e.corners);
    if (!target) return;
    const nextElements = elements.map((el) => (el.id === target.id ? { ...el, corners: null } : el));
    _commitElements(nextElements, `Reset Bentuk Persegi ${target.name}`, {
      statusMessage: `${target.name} dikembalikan ke bentuk persegi simetris.`,
    });
  },


  // --- v8.0 CONNECTED WALL CHAIN DRAWING (DROP TITIK + SNAP BANGUNAN UTAMA + ESC) ---
  updateWallChainPreview: (rawPoint, directWall = null, fineSnap = false) => {
    const { activeTool, elements, activeLevel, wallChain, orthoLock } = get();
    if ((activeTool !== 'wall' && activeTool !== 'glassWall') || !rawPoint) return;

    const anchor = wallChain.points.length > 0 ? wallChain.points[wallChain.points.length - 1] : null;
    const orthoRes =
      orthoLock || fineSnap
        ? applyOrthoAndAlignPoint(rawPoint, anchor, elements, [], {
            orthoEnabled: Boolean(orthoLock && anchor),
            alignThreshold: 0.42,
            gridStep: fineSnap ? 0.1 : 0.25,
          })
        : null;

    const probePt = orthoRes ? { x: orthoRes.x, z: orthoRes.z } : rawPoint;
    const snap = findWallSnapPoint(
      probePt,
      elements,
      activeLevel,
      wallChain.points,
      fineSnap ? 0.1 : 0.25,
      directWall,
      anchor
    );

    const prev = wallChain.previewPoint;
    if (
      prev &&
      prev.x === snap.x &&
      prev.z === snap.z &&
      prev.snapType === snap.snapType &&
      prev.snappedWallId === (snap.snappedWall?.id || null)
    ) {
      return;
    }

    set({
      alignGuides: orthoRes?.guides || [],
      wallChain: {
        ...wallChain,
        previewPoint: {
          x: snap.x,
          z: snap.z,
          snapped: snap.snapped,
          snapType: snap.snapType,
          snappedWallId: snap.snappedWall?.id || null,
          snappedWallName: snap.snappedWall?.name || null,
        },
      },
    });
  },

  handleWallChainClick: (rawPoint, directWall = null, fineSnap = false) => {
    const {
      elements,
      levels,
      activeLevel,
      materials,
      families,
      budgetConfig,
      wallChain,
      _commitElements,
    } = get();

    if (!rawPoint) return;
    const { orthoLock } = get();
    const levelObj = levels.find((l) => l.id === activeLevel) || levels[0];
    const anchor = wallChain.points.length > 0 ? wallChain.points[wallChain.points.length - 1] : null;
    const orthoRes =
      orthoLock || fineSnap
        ? applyOrthoAndAlignPoint(rawPoint, anchor, elements, [], {
            orthoEnabled: Boolean(orthoLock && anchor),
            alignThreshold: 0.42,
            gridStep: fineSnap ? 0.1 : 0.25,
          })
        : null;
    const probePt = orthoRes ? { x: orthoRes.x, z: orthoRes.z } : rawPoint;
    const snap = findWallSnapPoint(
      probePt,
      elements,
      activeLevel,
      wallChain.points,
      fineSnap ? 0.1 : 0.25,
      directWall,
      anchor
    );

    const droppedPt = {
      x: snap.x,
      z: snap.z,
      snapped: snap.snapped,
      snapType: snap.snapType,
      snappedWallId: snap.snappedWall?.id || null,
    };

    // Tentukan spesifikasi material, warna, tinggi, & ketebalan dari dinding yang disambungkan / bangunan utama
    const isSnappedToExistingMainWall =
      snap.snappedWall && !wallChain.createdIds.includes(snap.snappedWall.id);
    const resolvedSpec = isSnappedToExistingMainWall
      ? getMainBuildingWallSpec(elements, activeLevel, snap.snappedWall)
      : wallChain.inheritedSpec || getMainBuildingWallSpec(elements, activeLevel, snap.snappedWall);

    // TITIK PERTAMA: Drop anchor awal
    if (wallChain.points.length === 0) {
      const matName = materials[resolvedSpec.material]?.name || resolvedSpec.material;
      set({
        wallChain: {
          points: [droppedPt],
          previewPoint: {
            x: snap.x,
            z: snap.z,
            snapped: snap.snapped,
            snapType: snap.snapType,
            snappedWallId: snap.snappedWall?.id || null,
            snappedWallName: snap.snappedWall?.name || null,
          },
          inheritedSpec: resolvedSpec,
          createdIds: [],
        },
        statusMessage: snap.snappedWall
          ? `Titik awal menempel di "${snap.snappedWall.name}" (${matName}). Klik titik berikutnya untuk menyambung wall — ESC untuk selesai.`
          : `Titik awal (${snap.x.toFixed(2)}, ${snap.z.toFixed(2)}) — material ikut bangunan utama (${matName}). Klik titik berikutnya atau ESC untuk selesai.`,
      });
      return;
    }

    // TITIK BERIKUTNYA: Buat segmen dinding tersambung dari titik terakhir -> titik baru
    const prevPt = wallChain.points[wallChain.points.length - 1];
    const dist = Math.hypot(droppedPt.x - prevPt.x, droppedPt.z - prevPt.z);
    if (dist < 0.1) {
      set({
        statusMessage: 'Titik terlalu dekat (<0.10m). Klik titik lain untuk membuat dinding, atau tekan ESC untuk selesai.',
      });
      return;
    }

    const newWallId = `el-wall-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 90 + 10)}`;
    const connectStart = wallChain.points.length > 1 || Boolean(prevPt.snapped);
    const connectEnd = Boolean(droppedPt.snapped);

    const isDrawingGlass = get().activeTool === 'glassWall';
    const effectiveWallSpec = isDrawingGlass
      ? { ...resolvedSpec, material: 'curtain_wall_glass', depth: 0.12 }
      : resolvedSpec;

    const rawNewWall = createWallSegmentFromPoints({
      p1: prevPt,
      p2: droppedPt,
      wallSpec: effectiveWallSpec,
      levelId: activeLevel,
      levelElevation: levelObj.elevation,
      connectStart,
      connectEnd,
      id: newWallId,
      name: isDrawingGlass
        ? `Dinding Kaca Aluminium (${elements.filter((e) => e.type === 'wall').length + 1})`
        : `Dinding Sambung (${elements.filter((e) => e.type === 'wall').length + 1})`,
    });

    const newWall =
      rawNewWall && isDrawingGlass
        ? {
            ...rawNewWall,
            wallStyle: 'curtain_glass',
            glassWallSystem: get().activeGlassWallSystem || 'mullion_transom',
            aluminumFinish: get().activeAluminumFinish || 'black_anodized',
            glassTint: get().activeGlassTint || 'clear',
            aluminumProfileWidth: 0.065,
            glassKickplateHeight: 0.08,
          }
        : rawNewWall;

    if (!newWall) return;

    // Jika titik ini baru menempel ke dinding bangunan utama, selaraskan juga seluruh wall dalam chain saat ini agar seragam warna, jenis, tinggi & tebalnya!
    let baseElements = elements;
    if (!isDrawingGlass && isSnappedToExistingMainWall && wallChain.createdIds.length > 0) {
      baseElements = elements.map((el) => {
        if (!wallChain.createdIds.includes(el.id)) return el;
        return {
          ...el,
          material: resolvedSpec.material,
          dimensions: [el.dimensions[0], Number(resolvedSpec.height.toFixed(3)), Number(resolvedSpec.depth.toFixed(3))],
          position: [el.position[0], Number((levelObj.elevation + resolvedSpec.height / 2).toFixed(3)), el.position[2]],
        };
      });
    }

    // Validasi & Auto-Limit Anggaran Tersedia
    let budgetAlert = null;
    if (budgetConfig.mode === 'capped') {
      const pick = pickAffordableMaterial(newWall, baseElements, levels, materials, families, budgetConfig);
      if (!pick.fitsBudget && budgetConfig.strictLock) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Wall Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((pick.excess || 0) / 1000000) * 1000000),
            message: `Menambahkan dinding sepanjang ${dist.toFixed(2)}m melebihi pagu sebesar Rp ${Math.round(pick.excess).toLocaleString('id-ID')}. Tekan ESC untuk mengakhiri.`,
          },
        });
        return;
      }
      if (pick.downgraded) {
        newWall.material = pick.materialKey;
        budgetAlert = {
          type: 'warning',
          title: 'Auto-Limit Bahan Diterapkan',
          message: `Material dinding baru disesuaikan ke "${materials[pick.materialKey]?.name}" agar masuk batas anggaran.`,
        };
      }
    }

    let nextElements = [...baseElements, newWall];
    const nextCreatedIds = [...wallChain.createdIds, newWallId];

    // v28.1: Hanya rapikan sudut miter antar segmen rantai yang bertemu di titik bersama (TIDAK pernah memotong/menghapus dinding yang tumpang tindih!)
    if (wallChain.createdIds.length > 0) {
      const prevChainWallId = wallChain.createdIds[wallChain.createdIds.length - 1];
      nextElements = miterConsecutiveChainWalls(prevChainWallId, newWallId, prevPt, nextElements);
      if (wallChain.createdIds.length >= 2 && droppedPt.snapType === 'chain-point') {
        nextElements = miterConsecutiveChainWalls(wallChain.createdIds[0], newWallId, droppedPt, nextElements);
      }
    }
    const matLabel = materials[newWall.material]?.name || newWall.material;

    // v11.0: Deteksi ruangan kosong baru yang tertutup dinding -> tambahkan Pelat Lantai Dasar otomatis!
    const detectedFloors = detectNewEmptyRoomsAroundWall(newWall, nextElements, activeLevel, levels);
    const { nextElements: withFloors, addedFloors } = get()._appendAutoFloorsIfNeeded(
      nextElements,
      detectedFloors,
      activeLevel
    );
    nextElements = withFloors;

    const autoFloorNote =
      addedFloors.length > 0
        ? ` + Pelat Lantai Dasar (${addedFloors[0].dimensions[0]}×${addedFloors[0].dimensions[2]}m) otomatis ditambahkan!`
        : '';

    _commitElements(
      nextElements,
      addedFloors.length > 0
        ? `Wall (${dist.toFixed(2)}m) + Pelat Lantai Otomatis`
        : `Gambar Wall Tersambung (${dist.toFixed(2)}m)`,
      {
        selectedId: newWallId,
        selectedIds: [newWallId],
        budgetAlert,
        wallChain: {
          points: [...wallChain.points, droppedPt],
          previewPoint: {
            x: droppedPt.x,
            z: droppedPt.z,
            snapped: droppedPt.snapped,
            snapType: droppedPt.snapType,
            snappedWallId: snap.snappedWall?.id || null,
            snappedWallName: snap.snappedWall?.name || null,
          },
          inheritedSpec: resolvedSpec,
          createdIds: nextCreatedIds,
        },
        statusMessage: isSnappedToExistingMainWall
          ? `Wall (${dist.toFixed(2)}m) tersambung ke "${snap.snappedWall.name}" (${matLabel})${autoFloorNote} — ESC selesai.`
          : `Wall (${dist.toFixed(2)}m, ${matLabel}) dibuat${autoFloorNote} Klik titik berikutnya atau ESC untuk selesai.`,
      }
    );
  },

  breakWallChainPoint: () => {
    const { wallChain } = get();
    set({
      wallChain: {
        ...wallChain,
        points: [],
        createdIds: [],
      },
      statusMessage: 'Titik sambung diputus — klik di mana saja untuk memulai rangkaian wall baru, atau tekan ESC untuk selesai.',
    });
  },

  finishWallChain: () => {
    const { wallChain } = get();
    const count = wallChain.createdIds.length;
    set({
      activeTool: 'select',
      alignGuides: [],
      wallChain: { points: [], previewPoint: null, inheritedSpec: null, createdIds: [] },
      statusMessage:
        count > 0
          ? `Selesai menggambar ${count} segmen wall tersambung. (Tekan Ctrl+Z untuk Undo)`
          : 'Mode Gambar Wall diakhiri (ESC).',
    });
  },

  // --- v11.0 INTERACTIVE MOVE IN CANVAS (SINGLE ELEMENT OR CTRL MULTI-SELECT GROUP!) ---
  startWallDrag: (elId, pointerPoint) => {
    const { elements, selectedId, selectedIds } = get();
    if (!pointerPoint) return;

    // v33.1: Tombol Geser HANYA berlaku pada objek yang SUDAH dipilih sebelumnya — elemen lain TIDAK BOLEH ikut tergeser!
    const lockedIds = (selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : []).filter((id) => {
      const item = elements.find((e) => e.id === id);
      return item && !item.hostId;
    });

    if (lockedIds.length === 0) {
      set({
        activeTool: 'select',
        statusMessage: 'Pilih objek terlebih dahulu sebelum menggunakan tombol Geser (MV).',
      });
      return;
    }

    if (!lockedIds.includes(elId)) {
      const firstLocked = elements.find((e) => e.id === lockedIds[0]);
      set({
        statusMessage: `Tombol Geser terkunci pada ${
          lockedIds.length > 1 ? `${lockedIds.length} objek terpilih` : `"${firstLocked?.name || 'objek terpilih'}"`
        } — elemen lain tidak dapat digeser. Tekan Select (ESC) untuk mengganti pilihan.`,
      });
      return;
    }

    const target = elements.find((e) => e.id === elId && !e.hostId);
    if (!target) return;

    const startPositions = {};
    for (const id of lockedIds) {
      const item = elements.find((e) => e.id === id);
      if (item) startPositions[id] = [...item.position];
    }

    const isFreeDrag = !['wall', 'glassWall', 'curvedWall', 'roof', 'sengRoof'].includes(target.type);
    set({
      draggingWall: {
        id: elId,
        ids: lockedIds,
        type: target.type,
        isFreeDrag,
        name: lockedIds.length > 1 ? `${lockedIds.length} Elemen Terpilih` : target.name,
        startPointerX: pointerPoint.x,
        startPointerZ: pointerPoint.z,
        startPos: [...target.position],
        startPositions,
      },
      statusMessage:
        lockedIds.length > 1
          ? `Menggeser ${lockedIds.length} objek terpilih... Lepas mouse untuk menempatkan.`
          : isFreeDrag
          ? `Menggeser bebas "${target.name}" (otomatis rata sejajar saat dekat kolom/dinding lain • tahan Shift untuk kunci lurus).`
          : `Menggeser "${target.name}"... Lepas mouse untuk menempatkan.`,
    });
  },

  updateWallDrag: (pointerPoint, snapStep = 0.25, forceOrtho = false) => {
    const { draggingWall, elements, levels, orthoLock } = get();
    if (!draggingWall || !pointerPoint) return;

    const rawTargetX = draggingWall.startPos[0] + (pointerPoint.x - draggingWall.startPointerX);
    const rawTargetZ = draggingWall.startPos[2] + (pointerPoint.z - draggingWall.startPointerZ);

    // Free-standing elements (columns, foundations, families, furniture, GLB, etc.) move freely in X/Z
    // and magnetically auto-align whenever approaching another element's X or Z axis.
    // Hold Shift (forceOrtho=true) to temporarily lock to straight 0°/90° lines.
    const isFreeDrag = Boolean(
      draggingWall.isFreeDrag || !['wall', 'glassWall', 'curvedWall', 'roof', 'sengRoof'].includes(draggingWall.type)
    );
    const orthoEnabled = isFreeDrag ? Boolean(forceOrtho) : Boolean(orthoLock);
    const effectiveGridStep = isFreeDrag ? (forceOrtho ? snapStep : 0.05) : snapStep;

    const aligned = applyOrthoAndAlignPoint(
      { x: rawTargetX, z: rawTargetZ },
      { x: draggingWall.startPos[0], z: draggingWall.startPos[2] },
      elements,
      draggingWall.ids || [draggingWall.id],
      {
        orthoEnabled,
        alignThreshold: isFreeDrag ? 0.32 : 0.4,
        gridStep: effectiveGridStep,
      }
    );

    const deltaX = aligned.x - draggingWall.startPos[0];
    const deltaZ = aligned.z - draggingWall.startPos[2];

    // Live distance readout to nearest neighboring column/wall while freely dragging
    const guidesWithDist = [...(aligned.guides || [])];
    if (isFreeDrag) {
      const dragIds = new Set(draggingWall.ids || [draggingWall.id]);
      let bestDist = Infinity;
      let nearest = null;
      for (const other of elements) {
        if (dragIds.has(other.id) || other.hostId) continue;
        if (!['column', 'wall', 'foundation'].includes(other.type)) continue;
        const d = Math.hypot(other.position[0] - aligned.x, other.position[2] - aligned.z);
        if (d > 0.05 && d < 12 && d < bestDist) {
          bestDist = d;
          nearest = other;
        }
      }
      if (nearest) {
        guidesWithDist.push({
          type: 'distance',
          x1: aligned.x,
          z1: aligned.z,
          x2: nearest.position[0],
          z2: nearest.position[2],
          label: `${bestDist.toFixed(2)} m`,
        });
      }
    }

    const movedElements = elements.map((el) => {
      const basePos = draggingWall.startPositions[el.id];
      if (!basePos) return el;
      const candidate = {
        ...el,
        position: [
          Number((basePos[0] + deltaX).toFixed(3)),
          basePos[1],
          Number((basePos[2] + deltaZ).toFixed(3)),
        ],
      };
      if (el.type === 'roof') {
        const minWallTop = getMinimumRoofBaseElevation(candidate, elements, el.levelId, levels);
        candidate.position[1] = Number((minWallTop + el.dimensions[1] / 2 + 0.005).toFixed(3));
      }
      if (el.type === 'glbmodel' && (draggingWall.ids || [draggingWall.id]).length === 1) {
        const magnet = resolveGlbWallMagnet(candidate, elements, {
          magnetSnapRange: 0.25,
          disableMagnet: Boolean(forceOrtho),
        });
        if (magnet) {
          candidate.position = magnet.position;
          if (magnet.guides?.length) guidesWithDist.push(...magnet.guides);
        }
      }
      return candidate;
    });

    set({ elements: enforceRoofsAboveWalls(movedElements, levels), alignGuides: guidesWithDist });
  },

  endWallDrag: () => {
    const { draggingWall, elements, _commitElements } = get();
    if (!draggingWall) return;
    const current = elements.find((e) => e.id === draggingWall.id);
    if (!current) {
      set({ draggingWall: null });
      return;
    }

    const moved =
      Math.abs(current.position[0] - draggingWall.startPos[0]) > 0.001 ||
      Math.abs(current.position[2] - draggingWall.startPos[2]) > 0.001;

    if (moved) {
      _commitElements(elements, `Geser ${draggingWall.name} di Canvas`, {
        draggingWall: null,
        alignGuides: [],
        statusMessage: `${draggingWall.name} digeser ke posisi baru.`,
      });
    } else {
      set({ draggingWall: null, alignGuides: [] });
    }
  },

  nudgeSelectedWall: (dx, dz) => {
    const { selectedId, selectedIds, elements, levels, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const selectedTargets = elements.filter((e) => activeIds.includes(e.id));
    if (selectedTargets.length === 0) return;

    const idSet = new Set(activeIds);
    const nextElements = elements.map((el) => {
      if (!idSet.has(el.id)) return el;

      // Untuk Pintu/Jendela (hosted): geser di sepanjang dinding induk (offsetAlongWall) atau ubah sillHeight
      if (el.hostId) {
        const host = elements.find((h) => h.id === el.hostId);
        if (!host) return el;
        const maxOff = Math.max(0, host.dimensions[0] / 2 - el.dimensions[0] / 2 - 0.1);
        const slideDelta = dx !== 0 ? dx * 0.5 : dz * 0.5;
        const nextOff = Math.max(-maxOff, Math.min(maxOff, Number(((el.offsetAlongWall || 0) + slideDelta).toFixed(3))));
        return { ...el, offsetAlongWall: nextOff };
      }

      const candidate = {
        ...el,
        position: [
          Number((el.position[0] + dx).toFixed(3)),
          el.position[1],
          Number((el.position[2] + dz).toFixed(3)),
        ],
      };
      if (el.type === 'roof') {
        const minWallTop = getMinimumRoofBaseElevation(candidate, elements, el.levelId, levels);
        candidate.position[1] = Number((minWallTop + el.dimensions[1] / 2 + 0.005).toFixed(3));
      }
      return candidate;
    });

    const singleLbl = selectedTargets.length === 1 ? getElementTypeLabel(selectedTargets[0]) : `${selectedTargets.length} Elemen`;
    _commitElements(
      nextElements,
      `Geser ${singleLbl} (${dx >= 0 ? '+' : ''}${dx}, ${dz >= 0 ? '+' : ''}${dz})`,
      {
        statusMessage: `${singleLbl} digeser (${dx >= 0 ? '+' : ''}${dx}m, ${dz >= 0 ? '+' : ''}${dz}m).`,
      }
    );
  },

  // --- v26.0 PERFECT CORNER-TO-CORNER MITER WALL JOIN + 1 BAGIAN UNIFY (0 GAP, 0 OVERLAP, EXACT DEGREE!) ---
  joinSelectedElements: () => {
    const { selectedIds, elements, ignoredClashKeys, _commitElements } = get();
    const chosen = selectedIds
      .map((id) => elements.find((e) => e.id === id))
      .filter(Boolean);

    if (chosen.length < 2) {
      set({
        statusMessage: 'Tahan Ctrl + Klik minimal 2 dinding atau objek di kanvas lalu klik Sambung.',
      });
      return;
    }

    // 1. Jika ada >= 2 dinding lurus terpilih -> jalankan Perfect Corner-to-Corner Miter Join!
    const straightWallIds = chosen.filter((e) => e.type === 'wall' && !isCurvedWall(e)).map((e) => e.id);
    let working = elements;
    let miterAngles = [];
    let miterCount = 0;

    let createdBridgeIds = [];
    if (straightWallIds.length >= 2) {
      const miterRes = solveMultiWallCornerJoins(straightWallIds, working);
      if (miterRes.ok) {
        working = miterRes.elements;
        miterAngles = miterRes.angles;
        miterCount = miterRes.joinCount;
        createdBridgeIds = miterRes.createdWallIds || [];
      }
    }

    // 2. Satukan pula seluruh elemen terpilih (+ dinding penghubung jika dibuat) ke dalam 1 Bagian (`joinedGroupId`) agar bebas peringatan clash
    const existingGroups = new Set(chosen.map((e) => e.joinedGroupId).filter(Boolean));
    const unifiedGroupId =
      existingGroups.size > 0
        ? Array.from(existingGroups)[0]
        : `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    const memberIdSet = new Set([...chosen.map((e) => e.id), ...createdBridgeIds]);
    for (const el of working) {
      if (el.joinedGroupId && existingGroups.has(el.joinedGroupId)) {
        memberIdSet.add(el.id);
      }
      if (el.hostId && memberIdSet.has(el.hostId)) {
        memberIdSet.add(el.id);
      }
    }

    const nextElements = working.map((el) =>
      memberIdSet.has(el.id) ? { ...el, joinedGroupId: unifiedGroupId } : el
    );

    const unifiedIds = Array.from(memberIdSet);
    const remainingClashes = runClashDetection(nextElements, 0.025, { ignoredClashKeys }).length;
    const angleSummary =
      miterAngles.length > 0
        ? ` (${miterAngles.map((a) => `${a}°`).join(', ')} — Perfect Corner-to-Corner, 0 gap, 0 overlap)`
        : '';

    _commitElements(
      nextElements,
      miterCount > 0
        ? `Sambung Sudut Sempurna ${straightWallIds.length} Dinding${angleSummary}`
        : `Sambungkan ${unifiedIds.length} Objek Menjadi 1 Bagian`,
      {
        activeTool: 'select',
        joinWallSourceId: null,
        selectedIds: unifiedIds,
        selectedId: unifiedIds[unifiedIds.length - 1],
        clashBannerDismissed: remainingClashes === 0,
        statusMessage:
          miterCount > 0
            ? `${miterCount} sudut dinding berhasil disambung sempurna${angleSummary} & disatukan menjadi 1 bagian!`
            : `${unifiedIds.length} elemen disatukan menjadi 1 bagian tanpa mengubah bentuk/posisi — bebas peringatan tumpang tindih!`,
      }
    );
  },

  miterSelectedWallsCorners: () => {
    const { selectedIds, elements, ignoredClashKeys, _commitElements } = get();
    const straightWallIds = selectedIds.filter((id) => {
      const el = elements.find((e) => e.id === id);
      return el && el.type === 'wall' && !isCurvedWall(el);
    });
    if (straightWallIds.length < 2) {
      set({ statusMessage: 'Pilih minimal 2 dinding lurus (Ctrl+Klik) untuk menyambung sudut sempurna.' });
      return;
    }

    const miterRes = solveMultiWallCornerJoins(straightWallIds, elements);
    if (!miterRes.ok) {
      set({ statusMessage: 'Dinding yang dipilih tidak memiliki titik temu sudut yang dapat disambungkan.' });
      return;
    }

    const remainingClashes = runClashDetection(miterRes.elements, 0.025, { ignoredClashKeys }).length;
    const angleTxt = miterRes.angles.map((a) => `${a}°`).join(', ');
    _commitElements(miterRes.elements, `Rapikan Sudut Sempurna (${angleTxt})`, {
      clashBannerDismissed: remainingClashes === 0,
      statusMessage: `${miterRes.joinCount} sudut dinding dirapikan sempurna (${angleTxt} — Corner-to-Corner, 0 gap, 0 overlap)!`,
    });
  },

  unjoinSelectedElements: () => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    const targetGroups = new Set(
      elements
        .filter((e) => activeIds.includes(e.id) && e.joinedGroupId)
        .map((e) => e.joinedGroupId)
    );
    if (targetGroups.size === 0) {
      set({ statusMessage: 'Elemen yang dipilih tidak sedang tergabung dalam 1 bagian.' });
      return;
    }

    const nextElements = elements.map((el) => {
      if (el.joinedGroupId && targetGroups.has(el.joinedGroupId)) {
        const clone = { ...el };
        delete clone.joinedGroupId;
        return clone;
      }
      return el;
    });

    _commitElements(nextElements, 'Pisahkan Gabungan Elemen', {
      statusMessage: 'Gabungan elemen dipisahkan kembali menjadi objek terpisah (bentuk sudut tetap terjaga).',
    });
  },

  startJoinFromSelectedWall: () => {
    const { selectedId, selectedIds, elements, joinSelectedElements } = get();
    const validSelected = selectedIds.filter((id) => elements.some((e) => e.id === id));

    if (validSelected.length >= 2) {
      joinSelectedElements();
      return;
    }

    const target = elements.find((e) => e.id === (validSelected[0] || selectedId));
    if (target) {
      const kindLbl = getElementTypeLabel(target);
      set({
        activeTool: 'joinWall',
        joinWallSourceId: target.id,
        draggingWall: null,
        draggingRoofHandle: null,
        statusMessage:
          target.type === 'wall'
            ? `Dinding 1 dipilih: "${target.name}". Klik Dinding 2 untuk menyambung sudut sempurna corner-to-corner (0 gap, 0 overlap)!`
            : `${kindLbl} 1 dipilih: "${target.name}". Klik objek ke-2 untuk menyatukan menjadi 1 bagian!`,
      });
    } else {
      set({
        activeTool: 'joinWall',
        joinWallSourceId: null,
        draggingWall: null,
        draggingRoofHandle: null,
        statusMessage: 'Mode Sambung: Klik Dinding 1 → Dinding 2 untuk sudut sempurna corner-to-corner, atau Ctrl+Klik beberapa objek lalu klik Sambung.',
      });
    }
  },

  cancelWallJoin: () => {
    set({
      joinWallSourceId: null,
      activeTool: 'select',
      statusMessage: 'Mode Sambung Objek dibatalkan.',
    });
  },

  handleWallJoinClick: (targetId) => {
    const { joinWallSourceId, elements, ignoredClashKeys, _commitElements } = get();
    const clicked = elements.find((e) => e.id === targetId);
    if (!clicked) {
      set({ statusMessage: 'Klik objek di kanvas untuk disambungkan.' });
      return;
    }

    const kindLbl = getElementTypeLabel(clicked);

    if (!joinWallSourceId) {
      set({
        joinWallSourceId: clicked.id,
        selectedId: clicked.id,
        selectedIds: [clicked.id],
        statusMessage:
          clicked.type === 'wall'
            ? `Dinding 1 dipilih: "${clicked.name}". Sekarang klik Dinding 2 untuk menyambung sudut sempurna corner-to-corner!`
            : `${kindLbl} 1 dipilih: "${clicked.name}". Sekarang klik objek ke-2 untuk disatukan menjadi 1 bagian!`,
      });
      return;
    }

    if (joinWallSourceId === clicked.id) {
      set({
        joinWallSourceId: null,
        statusMessage: `Pilihan ${kindLbl} 1 dibatalkan. Klik objek lain untuk memulai sambungan.`,
      });
      return;
    }

    const sourceEl = elements.find((e) => e.id === joinWallSourceId);
    if (!sourceEl) {
      set({ joinWallSourceId: clicked.id });
      return;
    }

    // Jika keduanya adalah dinding lurus -> jalankan Perfect Corner-to-Corner Miter Join!
    let working = elements;
    let miterNote = '';
    let createdBridgeIds = [];
    if (sourceEl.type === 'wall' && clicked.type === 'wall' && !isCurvedWall(sourceEl) && !isCurvedWall(clicked)) {
      const miterRes = solveMultiWallCornerJoins([sourceEl.id, clicked.id], working);
      if (miterRes.ok) {
        working = miterRes.elements;
        createdBridgeIds = miterRes.createdWallIds || [];
        const degStr = miterRes.angles.length > 0 ? `${miterRes.angles[0]}°` : '';
        miterNote = createdBridgeIds.length > 0
          ? ' tersambung dengan dinding penghubung 90° sempurna'
          : degStr
          ? ` membentuk sudut ${degStr} sempurna (0 gap, 0 overlap)`
          : ' menyambung sudut sempurna';
      }
    }

    const existingGroups = new Set([sourceEl.joinedGroupId, clicked.joinedGroupId].filter(Boolean));
    const unifiedGroupId =
      existingGroups.size > 0
        ? Array.from(existingGroups)[0]
        : `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    const memberIdSet = new Set([sourceEl.id, clicked.id, ...createdBridgeIds]);
    for (const el of working) {
      if (el.joinedGroupId && existingGroups.has(el.joinedGroupId)) {
        memberIdSet.add(el.id);
      }
      if (el.hostId && memberIdSet.has(el.hostId)) {
        memberIdSet.add(el.id);
      }
    }

    const nextElements = working.map((el) =>
      memberIdSet.has(el.id) ? { ...el, joinedGroupId: unifiedGroupId } : el
    );

    const unifiedIds = Array.from(memberIdSet);
    const remainingClashes = runClashDetection(nextElements, 0.025, { ignoredClashKeys }).length;

    _commitElements(
      nextElements,
      miterNote
        ? `Sambung Sudut Sempurna: ${sourceEl.name} + ${clicked.name}`
        : `Sambung 1 Bagian: ${sourceEl.name} + ${clicked.name}`,
      {
        activeTool: 'select',
        joinWallSourceId: null,
        selectedId: clicked.id,
        selectedIds: unifiedIds,
        clashBannerDismissed: remainingClashes === 0,
        statusMessage: miterNote
          ? `"${sourceEl.name}" & "${clicked.name}" berhasil tersambung${miterNote} dan menyatu 1 bagian!`
          : `"${sourceEl.name}" & "${clicked.name}" berhasil disatukan menjadi 1 bagian (${unifiedIds.length} objek) tanpa peringatan tumpang tindih!`,
      }
    );
  },

  setActiveFamilyId: (famId) => set({ activeFamilyId: famId, activeTool: 'family' }),
  setActiveLevel: (levelId) => set({ activeLevel: levelId, activeLevelId: levelId }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setVisualStyle: (style) =>
    set((state) => ({
      visualStyle: style,
      xrayConfig: { ...state.xrayConfig, enabled: style === 'xray' },
    })),
  selectElement: (id, additive = false, singleOnly = false) => {
    if (!id) {
      set({ selectedId: null, selectedIds: [] });
      return;
    }
    const { selectedIds, elements, hiddenElementIds, hiddenSegments } = get();
    const clicked = elements.find((e) => e.id === id);
    const isVisible = (e) => {
      if (!e || hiddenElementIds[e.id] || hiddenSegments[e.type]) return false;
      const host = e.hostId && elements.find((item) => item.id === e.hostId);
      return !host || (!hiddenElementIds[host.id] && !hiddenSegments[host.type]);
    };
    if (!isVisible(clicked)) return;
    const groupMemberIds =
      !singleOnly && clicked?.joinedGroupId
        ? elements.filter((e) => e.joinedGroupId === clicked.joinedGroupId && isVisible(e)).map((e) => e.id)
        : [id];

    if (additive) {
      const alreadyAll = groupMemberIds.every((mid) => selectedIds.includes(mid));
      const nextIds = alreadyAll
        ? selectedIds.filter((x) => !groupMemberIds.includes(x))
        : Array.from(new Set([...selectedIds, ...groupMemberIds]));
      const nextPrimary = nextIds.length > 0 ? nextIds[nextIds.length - 1] : null;
      set({
        selectedIds: nextIds,
        selectedId: nextPrimary,
        statusMessage:
          nextIds.length > 1
            ? `${nextIds.length} elemen dipilih (Ctrl+Klik). Klik Sambung di bawah untuk menyatukan jadi 1 bagian, atau geser bersama.`
            : nextPrimary
            ? '1 elemen dipilih.'
            : 'Seleksi dibatalkan.',
      });
    } else {
      set({
        selectedId: id,
        selectedIds: groupMemberIds,
        ...(groupMemberIds.length > 1
          ? {
              statusMessage: `1 Bagian Tersambung (${groupMemberIds.length} elemen) dipilih bersama. Tahan Alt+Klik untuk pilih 1 elemen saja.`,
            }
          : {}),
      });
    }
  },

  selectElementsByIds: (ids = [], label = '') => {
    const { elements, hiddenElementIds, hiddenSegments } = get();
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    const visibleIds = elements
      .filter((e) => {
        if (!idSet.has(e.id)) return false;
        if (hiddenElementIds[e.id] || hiddenSegments[e.type]) return false;
        const host = e.hostId && elements.find((item) => item.id === e.hostId);
        return !host || (!hiddenElementIds[host.id] && !hiddenSegments[host.type]);
      })
      .map((e) => e.id);
    if (visibleIds.length === 0) {
      set({
        statusMessage: `Tidak ada elemen terlihat pada segmen${label ? ' ' + label : ''} (mungkin sedang disembunyikan ikon mata).`,
      });
      return;
    }
    set({
      selectedIds: visibleIds,
      selectedId: visibleIds[visibleIds.length - 1],
      propertiesPanelCollapsed: false,
      statusMessage:
        visibleIds.length > 1
          ? `${visibleIds.length} ${label || 'elemen'} dipilih — panel Properties terbuka untuk Cat, Aci Semen, atau ganti material massal.`
          : `1 ${label || 'elemen'} dipilih — panel Properties terbuka.`,
    });
  },

  removeFromSelection: (id) => {
    const nextIds = get().selectedIds.filter((x) => x !== id);
    set({
      selectedIds: nextIds,
      selectedId: nextIds.length > 0 ? nextIds[nextIds.length - 1] : null,
    });
  },

  selectAllOnActiveLevel: () => {
    const { elements, activeLevel, hiddenSegments, hiddenElementIds } = get();
    const ids = elements
      .filter((e) => {
        const host = e.hostId && elements.find((item) => item.id === e.hostId);
        return e.levelId === activeLevel && !hiddenSegments[e.type] && !hiddenElementIds[e.id] && (!host || (!hiddenElementIds[host.id] && !hiddenSegments[host.type]));
      })
      .map((e) => e.id);
    set({
      selectedIds: ids,
      selectedId: ids.length > 0 ? ids[ids.length - 1] : null,
      statusMessage: `${ids.length} elemen pada Level aktif dipilih sekaligus (Ctrl+A).`,
    });
  },

  clearSelection: () => {
    set({ selectedId: null, selectedIds: [] });
  },

  toggleAutoFloor: () =>
    set((state) => ({
      autoFloorEnabled: !state.autoFloorEnabled,
      statusMessage: !state.autoFloorEnabled
        ? 'Pelat Lantai Otomatis Ruangan Kosong: AKTIF'
        : 'Pelat Lantai Otomatis Ruangan Kosong: NONAKTIF',
    })),

  // --- v20.0 PLAFON PENUTUP SEBELUM ATAP (LIVE PREVIEW, AUTO-FIT & 1-KLIK TUTUP PLAFON) ---
  updateCeilingPlacementPreview: (point) => {
    const { activeTool, elements, activeLevel, levels, ceilingPreview } = get();
    if (activeTool !== 'ceiling' || !point) return;
    const preview = detectRoomCeilingAtPoint(point, elements, activeLevel, levels, 0.12);
    if (
      ceilingPreview &&
      Math.abs(ceilingPreview.position[0] - preview.position[0]) < 0.02 &&
      Math.abs(ceilingPreview.position[2] - preview.position[2]) < 0.02 &&
      Math.abs(ceilingPreview.dimensions[0] - preview.dimensions[0]) < 0.02 &&
      Math.abs(ceilingPreview.dimensions[2] - preview.dimensions[2]) < 0.02
    ) {
      return;
    }
    set({ ceilingPreview: preview });
  },

  autoAddCeilingBeforeRoof: (targetLevelId = null) => {
    const { elements, levels, activeLevel, materials, families, budgetConfig, _commitElements } = get();
    const lvlId = targetLevelId || activeLevel || levels[0]?.id || 'L1';
    const env = computeBuildingCeilingEnvelope(elements, lvlId, levels, 0.12);
    const id = `el-ceiling-${Date.now().toString().slice(-4)}`;
    const newCeiling = {
      id,
      type: 'ceiling',
      name: `Plafon Penutup Sebelum Atap (${elements.filter((e) => e.type === 'ceiling').length + 1})`,
      levelId: lvlId,
      position: env.position,
      dimensions: env.dimensions,
      rotation: env.rotation,
      material: 'ceiling_gypsum',
      ceilingStyle: 'drop_led',
      hasDownlights: true,
      hasCornice: true,
      hasCoveLed: true,
      hostId: null,
    };

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const check = checkBudgetAllowance([...elements, newCeiling], levels, materials, families, budgetConfig);
      if (!check.allowed) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Plafon Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((check.excess || 0) / 1000000) * 1000000),
            message: `Pemasangan plafon penutup melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements([...elements, newCeiling], `Pasang ${newCeiling.name}`, {
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      ceilingPreview: null,
      statusMessage: `${newCeiling.name} (${env.dimensions[0]}×${env.dimensions[2]}m) dipasang tepat di bawah atap (+${env.topElevation.toFixed(2)}m)!`,
    });
  },

  fitSelectedCeilingToWalls: (ceilingId = null) => {
    const { selectedId, elements, levels, activeLevel, _commitElements } = get();
    const targetId = ceilingId || selectedId;
    const ceil = elements.find((e) => e.id === targetId && e.type === 'ceiling');
    if (!ceil) return;

    const env = computeBuildingCeilingEnvelope(elements, ceil.levelId || activeLevel, levels, ceil.dimensions[1] || 0.12);
    const nextElements = elements.map((el) =>
      el.id === ceil.id
        ? { ...el, position: env.position, dimensions: env.dimensions, rotation: env.rotation, corners: null }
        : el
    );
    _commitElements(nextElements, `Pas Plafon ke Dinding (${env.dimensions[0]}×${env.dimensions[2]}m)`, {
      statusMessage: `Plafon "${ceil.name}" disesuaikan pas menutup ${env.sourceLabel} tepat sebelum atap (+${env.topElevation.toFixed(2)}m).`,
    });
  },

  snapCeilingBelowRoof: (ceilingId) => {
    const { elements, levels, _commitElements } = get();
    const ceil = elements.find((e) => e.id === ceilingId && e.type === 'ceiling');
    if (!ceil) return;
    const topY = getIdealCeilingTopElevation(elements, ceil.levelId, levels);
    const thick = ceil.dimensions[1] || 0.12;
    const nextY = Number((topY - thick / 2).toFixed(3));
    const nextElements = elements.map((el) =>
      el.id === ceil.id ? { ...el, position: [el.position[0], nextY, el.position[2]] } : el
    );
    _commitElements(nextElements, `Elevasi Plafon Tepat Bawah Atap (+${topY.toFixed(2)}m)`, {
      statusMessage: `Elevasi "${ceil.name}" ditempatkan tepat sebelum atap (+${topY.toFixed(2)}m).`,
    });
  },

  updateFloorPlacementPreview: (point) => {
    const { activeTool, elements, activeLevel, levels, floorPreview } = get();
    if (activeTool !== 'floor' || !point) return;
    const preview = detectRoomFloorAtPoint(point, elements, activeLevel, levels, false);
    if (!preview) {
      if (floorPreview) set({ floorPreview: null });
      return;
    }
    if (
      floorPreview &&
      floorPreview.position[0] === preview.position[0] &&
      floorPreview.position[2] === preview.position[2] &&
      floorPreview.dimensions[0] === preview.dimensions[0] &&
      floorPreview.dimensions[2] === preview.dimensions[2]
    ) {
      return;
    }
    set({ floorPreview: preview });
  },

  // Helper internal: buatkan pelat lantai dasar otomatis untuk ruangan baru yang belum berlantai
  _appendAutoFloorsIfNeeded: (baseElements, candidateFloors, levelId) => {
    const { autoFloorEnabled, levels, materials, families, budgetConfig } = get();
    if (!autoFloorEnabled || !candidateFloors || candidateFloors.length === 0) {
      return { nextElements: baseElements, addedFloors: [] };
    }
    let working = [...baseElements];
    const addedFloors = [];

    for (const roomF of candidateFloors) {
      if (hasFloorCoveringPoint(roomF.position[0], roomF.position[2], working, levelId)) continue;
      const flId = `el-floor-auto-${Date.now().toString().slice(-4)}-${addedFloors.length + 1}`;
      const newFloor = {
        id: flId,
        type: 'floor',
        name: `Pelat Lantai Otomatis (${working.filter((e) => e.type === 'floor').length + 1})`,
        levelId,
        position: roomF.position,
        dimensions: roomF.dimensions,
        rotation: roomF.rotation,
        corners: roomF.corners || null,
        material: 'concrete',
        hostId: null,
      };

      if (budgetConfig.mode === 'capped') {
        const pick = pickAffordableMaterial(newFloor, working, levels, materials, families, budgetConfig);
        if (!pick.fitsBudget && budgetConfig.strictLock) {
          continue; // Lewati auto-floor jika benar-benar melebihi pagu ketat
        }
        newFloor.material = pick.materialKey;
      }

      working.push(newFloor);
      addedFloors.push(newFloor);
    }

    return { nextElements: working, addedFloors };
  },
  setShowNewProjectModal: (val) => set({ showNewProjectModal: val }),
  setShowMaterialPriceModal: (val) => set({ showMaterialPriceModal: val }),
  setShowScheduleModal: (val) => set({ showScheduleModal: val }),
  setShowFamilyEditorModal: (val) => set({ showFamilyEditorModal: val }),
  setActiveBrowserTab: (tab) => set({ activeBrowserTab: tab, rightPanelCollapsed: false }),
  setShowToolsGuideModal: (val) => set({ showToolsGuideModal: val }),
  setShowSampleAssetsModal: (val) => set({ showSampleAssetsModal: val }),
  setShowA3ExportModal: (val) => set({ showA3ExportModal: val }),
  setShowAboutModal: (val) => set({ showAboutModal: val }),
  setShowRenderModal: (val) => set({ showRenderModal: val }),
  setShowLevelManagerModal: (val) => set({ showLevelManagerModal: val }),
  setLevelViewMode3D: (mode) =>
    set({
      levelViewMode3D: mode,
      statusMessage:
        mode === 'isolate'
          ? '3D Fokus Lantai Aktif: Hanya menampilkan lantai yang dipilih agar mudah diedit.'
          : mode === 'cutAbove'
          ? '3D Potong Atas Lantai: Menyembunyikan lantai/atap di atas level aktif.'
          : '3D Semua Lantai: Menampilkan seluruh bangunan bertingkat.',
    }),
  toggle2DUnderlay: () => set((s) => ({ show2DUnderlay: !s.show2DUnderlay })),
  toggleRoomLabels: () =>
    set((s) => ({
      showRoomLabels: !s.showRoomLabels,
      statusMessage: !s.showRoomLabels ? 'Label Ruang Utama ditampilkan.' : 'Label Ruang Utama disembunyikan.',
    })),

  toggleElectricityLabels: () =>
    set((s) => ({
      showElectricityLabels: !s.showElectricityLabels,
      statusMessage: !s.showElectricityLabels
        ? 'Label Listrik / MCB ditampilkan.'
        : 'Label Listrik / MCB disembunyikan.',
    })),
  openPropertyStudio: (familyId = null) => {
    const fam = familyId ? get().families.find((f) => f.id === familyId) : null;
    const qs = new URLSearchParams();
    if (fam) {
      qs.set('familyId', fam.id);
      if (fam.name) qs.set('name', fam.name);
      if (fam.scope) qs.set('scope', fam.scope);
      if (fam.category) qs.set('subcategory', fam.category);
      if (Number(fam.pricePerUnit) > 0) qs.set('price', String(Math.round(Number(fam.pricePerUnit))));
    }
    const url = `/studio/index.html${qs.toString() ? `?${qs.toString()}` : ''}`;
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // ignore popup blocker
    }
    set({
      editingPropertyId: familyId,
      statusMessage: fam
        ? `Membuka "${fam.name}" di tab PR4Y Prop Studio mandiri (/studio/index.html)...`
        : 'Membuka PR4Y Prop Studio mandiri di tab baru (/studio/index.html)...',
    });
  },

  // --- v22.0 ENVIRONMENT TERRAIN & SUN CYCLE CONTROLS ---
  setTerrainType: (terrainType) => {
    const meta = getTerrainPreset(terrainType);
    set((state) => ({
      environmentConfig: {
        ...state.environmentConfig,
        showTerrain: true,
        terrainType: meta.id,
      },
      statusMessage: `Terrain lokasi diganti ke "${meta.name}".`,
    }));
  },

  updateEnvironmentConfig: (patch) =>
    set((state) => ({
      environmentConfig: { ...state.environmentConfig, ...patch },
    })),

  setSunTimePreset: (presetId) => {
    const found = SUN_TIME_PRESETS.find((p) => p.id === presetId) || SUN_TIME_PRESETS[1];
    set((state) => ({
      environmentConfig: {
        ...state.environmentConfig,
        timePreset: found.id,
        sunHour: found.hour,
        autoCycle: false,
      },
      statusMessage: `Waktu Matahari diatur ke ${found.label} (${found.timeStr}).`,
    }));
  },

  tickSunHour: (deltaHours) =>
    set((state) => {
      if (!state.environmentConfig.autoCycle) return state;
      const nextH = (state.environmentConfig.sunHour + deltaHours) % 24;
      const preset = nextH >= 5.5 && nextH < 9 ? 'morning' : nextH >= 9 && nextH < 15.5 ? 'noon' : nextH >= 15.5 && nextH < 18.8 ? 'evening' : 'night';
      return {
        environmentConfig: {
          ...state.environmentConfig,
          sunHour: nextH,
          timePreset: preset,
        },
      };
    }),

  // --- v25.0 DROP RECTANGLE WALL SHAPE (LANGSUNG 1 BAGIAN + BISA DIBENTUK LINGKARAN / L / PENTAGON / DLL.) ---
  setActiveWallShape: (shapeType) => {
    const info = getWallShapeMetaInfo(shapeType);
    set({
      activeWallShape: info.id,
      statusMessage: `Bentuk Ruang Dinding dipilih: ${info.name}. Tarik persegi (Drop Rectangle) di kanvas 3D/2D!`,
    });
  },
  toggleWallShapeIncludeFloor: () => set((s) => ({ wallShapeIncludeFloor: !s.wallShapeIncludeFloor })),
  toggleWallShapeIncludeDak: () => set((s) => ({ wallShapeIncludeDak: !s.wallShapeIncludeDak })),

  startWallShapeRectDraw: (point) => {
    if (!point) return;
    const sx = Math.round(point.x * 4) / 4;
    const sz = Math.round(point.z * 4) / 4;
    set({
      wallShapeDraft: { startX: sx, startZ: sz, currentX: sx, currentZ: sz },
      statusMessage: 'Tarik persegi di kanvas untuk membuat dinding menyatu menjadi 1 bagian, lalu lepas mouse...',
    });
  },

  updateWallShapeRectDraw: (point) => {
    const { wallShapeDraft } = get();
    if (!wallShapeDraft || !point) return;
    const cx = Math.round(point.x * 4) / 4;
    const cz = Math.round(point.z * 4) / 4;
    if (cx === wallShapeDraft.currentX && cz === wallShapeDraft.currentZ) return;
    set({ wallShapeDraft: { ...wallShapeDraft, currentX: cx, currentZ: cz } });
  },

  finishWallShapeRectDraw: () => {
    const {
      wallShapeDraft,
      activeWallShape,
      wallShapeIncludeFloor,
      wallShapeIncludeDak,
      elements,
      levels,
      activeLevel,
      materials,
      families,
      budgetConfig,
      _commitElements,
    } = get();
    if (!wallShapeDraft) return;

    const rawW = Math.abs(wallShapeDraft.currentX - wallShapeDraft.startX);
    const rawD = Math.abs(wallShapeDraft.currentZ - wallShapeDraft.startZ);
    const isClickOnly = rawW < 0.7 && rawD < 0.7;

    const L = isClickOnly ? 6.0 : Number(Math.max(1.8, Math.min(36, rawW)).toFixed(2));
    const W = isClickOnly ? 5.0 : Number(Math.max(1.8, Math.min(36, rawD)).toFixed(2));
    const cx = isClickOnly ? wallShapeDraft.startX : Number(((wallShapeDraft.startX + wallShapeDraft.currentX) / 2).toFixed(3));
    const cz = isClickOnly ? wallShapeDraft.startZ : Number(((wallShapeDraft.startZ + wallShapeDraft.currentZ) / 2).toFixed(3));

    const lvlObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };
    const defaultH = Number(budgetConfig?.wallHeight) || 3.5;

    const built = buildWallShapeEnclosureElements({
      shapeType: activeWallShape || 'rectangle',
      centerX: cx,
      centerZ: cz,
      length: L,
      width: W,
      height: defaultH,
      wallThickness: 0.2,
      rotationY: 0,
      levelId: lvlObj.id,
      baseElevation: lvlObj.elevation ?? 0,
      material: 'brick',
      includeFloor: wallShapeIncludeFloor,
      includeDak: wallShapeIncludeDak,
    });

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const check = checkBudgetAllowance([...elements, ...built.elements], levels, materials, families, budgetConfig);
      if (!check.allowed) {
        set({
          wallShapeDraft: null,
          budgetAlert: {
            type: 'error',
            title: 'Bentuk Dinding Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((check.excess || 0) / 1000000) * 1000000),
            message: `Pembuatan ruang dinding ${L}×${W}m melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    const newIds = built.elements.map((e) => e.id);
    const info = getWallShapeMetaInfo(activeWallShape);
    _commitElements([...elements, ...built.elements], `Buat Ruang Dinding ${info.shortName} (${L}×${W}m)`, {
      wallShapeDraft: null,
      activeTool: 'select',
      selectedIds: newIds,
      selectedId: newIds[0] || null,
      statusMessage: `Ruang Dinding ${info.name} (${L}×${W}m) dibuat menyatu 1 bagian (${built.elements.length} elemen, bebas clash)! Ubah bentuknya kapan saja di Properties.`,
    });
  },

  /**
   * Mengubah bentuk ruang dinding terpilih (baik dari grup hasil Drop Rectangle maupun dari 1 dinding tunggal)
   * menjadi Persegi, Lingkaran, Bentuk L, Bentuk U, Bentuk T, Pentagon, Hexagon, Octagon, Trapesium, atau Kapsul!
   */
  reshapeWallGroup: (patch = {}) => {
    const { selectedId, selectedIds, elements, levels, activeLevel, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (activeIds.length === 0) return;

    const selectedEls = elements.filter((e) => activeIds.includes(e.id));
    const anchor = selectedEls.find((e) => e.wallShapeMeta) || selectedEls.find((e) => e.type === 'wall') || selectedEls[0];
    if (!anchor) return;

    // Tentukan anggota grup yang akan di-reshape
    let groupMembers = [];
    if (anchor.wallShapeMeta && anchor.joinedGroupId) {
      groupMembers = elements.filter((e) => e.joinedGroupId === anchor.joinedGroupId);
    } else if (selectedEls.length >= 2 && selectedEls.every((e) => e.type === 'wall' || e.type === 'floor')) {
      groupMembers = selectedEls;
    } else {
      groupMembers = [anchor];
    }

    const memberIdSet = new Set(groupMembers.map((e) => e.id));
    // Hitung pusat & dimensi default jika berasal dari dinding biasa (belum punya wallShapeMeta)
    let curMeta = anchor.wallShapeMeta;
    if (!curMeta) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const m of groupMembers) {
        const hw = Math.max(m.dimensions[0], m.dimensions[2]) / 2;
        if (m.position[0] - hw < minX) minX = m.position[0] - hw;
        if (m.position[0] + hw > maxX) maxX = m.position[0] + hw;
        if (m.position[2] - hw < minZ) minZ = m.position[2] - hw;
        if (m.position[2] + hw > maxZ) maxZ = m.position[2] + hw;
      }
      const wallRef = groupMembers.find((m) => m.type === 'wall') || anchor;
      curMeta = {
        shapeType: 'rectangle',
        centerX: Number(((minX + maxX) / 2).toFixed(3)),
        centerZ: Number(((minZ + maxZ) / 2).toFixed(3)),
        length: Number(Math.max(4, Math.min(24, maxX - minX || wallRef.dimensions[0])).toFixed(2)),
        width: Number(Math.max(4, Math.min(24, groupMembers.length > 1 ? maxZ - minZ : wallRef.dimensions[0] * 0.8)).toFixed(2)),
        height: wallRef.dimensions[1] || 3.5,
        wallThickness: wallRef.type === 'wall' ? wallRef.dimensions[2] : 0.2,
        rotationY: wallRef.rotation?.[1] || 0,
        armRatioX: 0.45,
        armRatioZ: 0.48,
        includeFloor: groupMembers.some((m) => m.type === 'floor' && !m.isDakSlab),
        includeDak: groupMembers.some((m) => m.type === 'floor' && m.isDakSlab),
      };
    } else {
      // Sinkronkan pusat X/Z terbaru jika grup pernah digeser!
      const wallsOfGrp = groupMembers.filter((m) => m.type === 'wall');
      if (wallsOfGrp.length > 0) {
        const avgX = wallsOfGrp.reduce((s, w) => s + w.position[0], 0) / wallsOfGrp.length;
        const avgZ = wallsOfGrp.reduce((s, w) => s + w.position[2], 0) / wallsOfGrp.length;
        // Untuk bentuk simetris (rectangle, circle, pentagon, hexagon, octagon, capsule) pakai pusat aktual jika sudah digeser jauh
        if (Math.hypot(avgX - curMeta.centerX, avgZ - curMeta.centerZ) > 0.25) {
          curMeta = { ...curMeta, centerX: Number(avgX.toFixed(3)), centerZ: Number(avgZ.toFixed(3)) };
        }
      }
    }

    const mergedMeta = { ...curMeta, ...patch };
    const lvlId = anchor.levelId || activeLevel || 'L1';
    const lvlObj = levels.find((l) => l.id === lvlId) || levels[0] || { id: 'L1', elevation: 0 };
    const wallSample = groupMembers.find((m) => m.type === 'wall') || anchor;

    // Pertahankan warna cat / acian / tekstur PBR dinding jika ada!
    const finishStyle = {};
    for (const fk of ['finishMode', 'customColor', 'cementTone', 'paintSheen', 'pbrTextureId', 'textureScale', 'bumpIntensity']) {
      if (wallSample[fk] !== undefined) finishStyle[fk] = wallSample[fk];
    }

    const built = buildWallShapeEnclosureElements({
      ...mergedMeta,
      levelId: lvlObj.id,
      baseElevation: lvlObj.elevation ?? 0,
      material: wallSample.type === 'wall' ? wallSample.material : 'brick',
      finishStyle,
      joinedGroupId: anchor.joinedGroupId || null,
    });

    // Hapus anggota lama (serta bukaan hosted yang kehilangan dinding lama) & ganti dengan bentuk baru
    const remaining = elements.filter((e) => !memberIdSet.has(e.id) && !(e.hostId && memberIdSet.has(e.hostId)));
    const nextElements = [...remaining, ...built.elements];
    const nextIds = built.elements.map((e) => e.id);
    const info = getWallShapeMetaInfo(mergedMeta.shapeType);

    _commitElements(nextElements, `Ubah Bentuk Dinding → ${info.shortName} (${mergedMeta.length}×${mergedMeta.width}m)`, {
      selectedIds: nextIds,
      selectedId: nextIds[0] || null,
      statusMessage: `Bentuk dinding diubah menjadi ${info.name} (${mergedMeta.length}×${mergedMeta.width}m) — tetap menyatu 1 bagian & bebas clash!`,
    });
  },

  // --- v22.0 DROP RECTANGLE KOLAM RENANG (TANAH OTOMATIS TERGALI!) ---
  startPoolRectDraw: (point) => {
    if (!point) return;
    const sx = Math.round(point.x * 4) / 4;
    const sz = Math.round(point.z * 4) / 4;
    set({
      poolDraft: { startX: sx, startZ: sz, currentX: sx, currentZ: sz },
      statusMessage: 'Tarik persegi di halaman untuk menentukan ukuran Kolam Renang, lalu lepas mouse...',
    });
  },

  updatePoolRectDraw: (point) => {
    const { poolDraft } = get();
    if (!poolDraft || !point) return;
    const cx = Math.round(point.x * 4) / 4;
    const cz = Math.round(point.z * 4) / 4;
    if (cx === poolDraft.currentX && cz === poolDraft.currentZ) return;
    set({ poolDraft: { ...poolDraft, currentX: cx, currentZ: cz } });
  },

  finishPoolRectDraw: () => {
    const { poolDraft, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    if (!poolDraft) return;

    const rawW = Math.abs(poolDraft.currentX - poolDraft.startX);
    const rawD = Math.abs(poolDraft.currentZ - poolDraft.startZ);
    const isClickOnly = rawW < 0.7 && rawD < 0.7;

    const length = isClickOnly ? 6.0 : Number(Math.max(1.8, Math.min(24, rawW)).toFixed(2));
    const width = isClickOnly ? 3.5 : Number(Math.max(1.4, Math.min(18, rawD)).toFixed(2));
    const depth = 1.5;
    const cx = isClickOnly ? poolDraft.startX : Number(((poolDraft.startX + poolDraft.currentX) / 2).toFixed(3));
    const cz = isClickOnly ? poolDraft.startZ : Number(((poolDraft.startZ + poolDraft.currentZ) / 2).toFixed(3));

    const id = `el-pool-${Date.now().toString().slice(-4)}`;
    const baseLevelId = levels[0]?.id || 'L1';
    const baseElev = levels[0]?.elevation ?? 0;

    const newPool = {
      id,
      type: 'pool',
      name: `Kolam Renang (${elements.filter((e) => e.type === 'pool').length + 1})`,
      levelId: baseLevelId,
      position: [cx, Number((baseElev - depth / 2).toFixed(3)), cz],
      dimensions: [length, depth, width],
      rotation: [0, 0, 0],
      material: 'pool_mosaic',
      poolStyle: 'mozaik_biru',
      copingWidth: 0.45,
      hasLed: true,
      ledColor: 'aqua',
      hasLadder: true,
      hasSteps: true,
      animateWater: true,
      hostId: null,
    };

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const check = checkBudgetAllowance([...elements, newPool], levels, materials, families, budgetConfig);
      if (!check.allowed) {
        set({
          poolDraft: null,
      wallShapeDraft: null,
          budgetAlert: {
            type: 'error',
            title: 'Kolam Renang Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((check.excess || 0) / 1000000) * 1000000),
            message: `Pembuatan kolam ${length}×${width}m melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    const pm = computePoolMetrics(newPool);
    _commitElements([...elements, newPool], `Tambah ${newPool.name} (${length}×${width}m)`, {
      poolDraft: null,
      wallShapeDraft: null,
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      statusMessage: `${newPool.name} (${length}×${width}m, ${pm.waterLiters.toLocaleString('id-ID')} L) dipasang — tanah galian otomatis hilang & air terlihat!`,
    });
  },

  // --- v22.0 ARCHITECT MULTI-STORY FLOOR CREATOR & FLOOR SHIFTER ---
  addDakToLevel: (levelId, positionType = 'floor') => {
    const { levels, elements, budgetConfig, _commitElements } = get();
    const sorted = getSortedLevels(levels);
    const targetLvl = levels.find((l) => l.id === levelId) || sorted[0];
    if (!targetLvl) return;

    const targetIdx = sorted.findIndex((l) => l.id === targetLvl.id);
    const nextLvl = targetIdx >= 0 && targetIdx < sorted.length - 1 ? sorted[targetIdx + 1] : null;
    const floorH = nextLvl ? Math.max(2.4, nextLvl.elevation - targetLvl.elevation) : Number(budgetConfig?.wallHeight) || 3.5;

    // Cari referensi dinding pada lantai ini (atau lantai bawah jika belum ada dinding di lantai ini)
    const refLvlId = elements.some((e) => e.levelId === targetLvl.id && e.type === 'wall')
      ? targetLvl.id
      : targetIdx > 0
      ? sorted[targetIdx - 1].id
      : targetLvl.id;
    const env = computeBuildingCeilingEnvelope(elements, refLvlId, levels, 0.2);
    const bL = Number(budgetConfig?.buildingLength) || 8;
    const bW = Number(budgetConfig?.buildingWidth) || 6;
    const dakDims =
      env && env.dimensions[0] >= 1.5
        ? [Number((env.dimensions[0] + 0.3).toFixed(2)), 0.2, Number((env.dimensions[2] + 0.3).toFixed(2))]
        : [Number((bL + 0.4).toFixed(2)), 0.2, Number((bW + 0.4).toFixed(2))];

    const dakY =
      positionType === 'top'
        ? Number(((targetLvl.elevation ?? 0) + floorH - 0.1).toFixed(3))
        : Number(((targetLvl.elevation ?? 0) - 0.1).toFixed(3));
    const id = `el-dak-${targetLvl.id}-${Date.now().toString().slice(-4)}`;
    const newDak = {
      id,
      type: 'floor',
      name:
        positionType === 'top'
          ? `Dak Atap Beton ${targetLvl.id} (${dakDims[0]}×${dakDims[2]}m)`
          : `Pelat Dak Lantai ${targetLvl.id} (${dakDims[0]}×${dakDims[2]}m)`,
      levelId: targetLvl.id,
      position: [env?.position?.[0] ?? 0, dakY, env?.position?.[2] ?? 0],
      dimensions: dakDims,
      rotation: env?.rotation ? [...env.rotation] : [0, 0, 0],
      material: 'concrete',
      isDakSlab: true,
      hostId: null,
    };

    _commitElements([...elements, newDak], `Tambah ${newDak.name}`, {
      selectedId: id,
      selectedIds: [id],
      statusMessage: `${newDak.name} dipasang pada elevasi +${(dakY + 0.1).toFixed(2)}m!`,
    });
  },

  createFloorLevel: ({
    name,
    elevation,
    floorHeight = 3.5,
    mode = 'copyBelow',
    liftRoof = true,
    autoExtendStairs = true,
    addDakSlab = true,
    addTopRoofDak = false,
  } = {}) => {
    const { levels, elements, materials, families, budgetConfig, _commitElements } = get();
    const sorted = getSortedLevels(levels);
    const prevTop = sorted[sorted.length - 1] || { id: 'L1', elevation: 0 };

    // Cari lantai terakhir yang memiliki elemen dinding/pelat (untuk disalin)
    const populatedLevels = sorted.filter((l) =>
      elements.some((e) => e.levelId === l.id && (e.type === 'wall' || e.type === 'floor'))
    );
    const sourceLvl = populatedLevels[populatedLevels.length - 1] || sorted[0] || { id: 'L1', elevation: 0 };

    // Cek apakah level tujuan (misal L2 yang kosong) sudah ada di `levels` tetapi belum punya elemen bangunan!
    const existingEmptyNext = sorted.find(
      (l) =>
        (l.elevation ?? 0) > (sourceLvl.elevation ?? 0) &&
        !elements.some((e) => e.levelId === l.id && (e.type === 'wall' || e.type === 'floor'))
    );

    let nextLevels = [...levels];
    let targetLvl;
    if (existingEmptyNext && !name?.trim()) {
      targetLvl = existingEmptyNext;
    } else {
      const nextNum = levels.length + 1;
      const newId = `L${nextNum}`;
      const newElev = Number.isFinite(parseFloat(elevation))
        ? Number(parseFloat(elevation).toFixed(2))
        : Number(((prevTop.elevation ?? 0) + (Number(floorHeight) || 3.5)).toFixed(2));
      targetLvl = {
        id: newId,
        name: name?.trim() || `Level ${nextNum} - Lantai ${nextNum}`,
        elevation: newElev,
      };
      nextLevels = [...levels, targetLvl];
    }

    const deltaY = (targetLvl.elevation ?? 0) - (sourceLvl.elevation ?? 0);
    const ts = Date.now().toString().slice(-4);
    let working = JSON.parse(JSON.stringify(elements));

    // 1. Jika diminta angkat atap ke atas lantai baru
    if (liftRoof) {
      const newRoofBase = (targetLvl.elevation ?? 0) + (Number(floorHeight) || 3.5);
      // Pastikan ada level atap di atas targetLvl jika diperlukan
      const sortedNext = getSortedLevels(nextLevels);
      const aboveLvl = sortedNext.find((l) => (l.elevation ?? 0) >= newRoofBase - 0.05);
      const roofLvlId = aboveLvl ? aboveLvl.id : targetLvl.id;
      working = working.map((el) => {
        if (el.type !== 'roof') return el;
        const curBase = el.position[1] - el.dimensions[1] / 2;
        if (curBase < newRoofBase - 0.1) {
          return {
            ...el,
            levelId: roofLvlId,
            position: [el.position[0], Number((newRoofBase + el.dimensions[1] / 2 + 0.005).toFixed(3)), el.position[2]],
          };
        }
        return el;
      });
    }

    // 2. Bangun elemen untuk lantai baru sesuai mode ('copyBelow' | 'slabOnly' | 'empty') + Otomatis Pelat Dak Beton!
    const addedElements = [];
    const envSource = computeBuildingCeilingEnvelope(elements, sourceLvl.id, levels, 0.2);
    const bL = Number(budgetConfig?.buildingLength) || 8;
    const bW = Number(budgetConfig?.buildingWidth) || 6;
    const envelopeDims =
      envSource && envSource.dimensions[0] >= 1.5
        ? [Number((envSource.dimensions[0] + 0.3).toFixed(2)), 0.2, Number((envSource.dimensions[2] + 0.3).toFixed(2))]
        : [Number((bL + 0.4).toFixed(2)), 0.2, Number((bW + 0.4).toFixed(2))];

    if (addDakSlab || mode === 'slabOnly' || mode === 'copyBelow') {
      const srcFloors = elements.filter((e) => e.levelId === sourceLvl.id && e.type === 'floor' && !e.isDakSlab);
      if (srcFloors.length > 0 && elements.filter((e) => e.levelId === sourceLvl.id && e.type === 'wall').length === 0) {
        srcFloors.forEach((fl, idx) => {
          addedElements.push({
            ...JSON.parse(JSON.stringify(fl)),
            id: `el-dak-${targetLvl.id}-${ts}-${idx + 1}`,
            name: `Pelat Dak Beton ${targetLvl.id} (${idx + 1})`,
            levelId: targetLvl.id,
            position: [fl.position[0], Number(((targetLvl.elevation ?? 0) - 0.1).toFixed(3)), fl.position[2]],
            isDakSlab: true,
          });
        });
      } else {
        addedElements.push({
          id: `el-dak-${targetLvl.id}-${ts}`,
          type: 'floor',
          name: `Pelat Dak Beton ${targetLvl.id} (${envelopeDims[0]}×${envelopeDims[2]}m)`,
          levelId: targetLvl.id,
          position: [envSource?.position?.[0] ?? 0, Number(((targetLvl.elevation ?? 0) - 0.1).toFixed(3)), envSource?.position?.[2] ?? 0],
          dimensions: envelopeDims,
          rotation: envSource?.rotation ? [...envSource.rotation] : [0, 0, 0],
          material: 'concrete',
          isDakSlab: true,
          hostId: null,
        });
      }
    }

    if (addTopRoofDak) {
      const topDakY = Number(((targetLvl.elevation ?? 0) + (Number(floorHeight) || 3.5) - 0.1).toFixed(3));
      addedElements.push({
        id: `el-topdak-${targetLvl.id}-${ts}`,
        type: 'floor',
        name: `Dak Atap Beton ${targetLvl.id} (${envelopeDims[0]}×${envelopeDims[2]}m)`,
        levelId: targetLvl.id,
        position: [envSource?.position?.[0] ?? 0, topDakY, envSource?.position?.[2] ?? 0],
        dimensions: [Number((envelopeDims[0] + 0.2).toFixed(2)), 0.18, Number((envelopeDims[2] + 0.2).toFixed(2))],
        rotation: envSource?.rotation ? [...envSource.rotation] : [0, 0, 0],
        material: 'concrete',
        isDakSlab: true,
        hostId: null,
      });
    }

    if (mode === 'copyBelow') {
      const idRemap = new Map();
      const copyableTypes = ['wall', 'column', 'beam', 'room', 'ceiling'];
      const srcBaseItems = elements.filter((e) => e.levelId === sourceLvl.id && !e.hostId && copyableTypes.includes(e.type));

      srcBaseItems.forEach((srcEl, idx) => {
        const newId = `el-${srcEl.type}-${targetLvl.id}-${ts}-${idx + 1}`;
        idRemap.set(srcEl.id, newId);
        const clone = JSON.parse(JSON.stringify(srcEl));
        delete clone.joinedGroupId;
        addedElements.push({
          ...clone,
          id: newId,
          name: `${srcEl.name.replace(/\s*\(L\d+\)/g, '')} (${targetLvl.id})`,
          levelId: targetLvl.id,
          position: [srcEl.position[0], Number((srcEl.position[1] + deltaY).toFixed(3)), srcEl.position[2]],
        });
      });

      // Salin juga jendela & pintu pada dinding lantai bawah ke dinding lantai baru
      const srcOpenings = elements.filter((e) => e.hostId && idRemap.has(e.hostId));
      srcOpenings.forEach((op, idx) => {
        const cloneOp = JSON.parse(JSON.stringify(op));
        delete cloneOp.joinedGroupId;
        addedElements.push({
          ...cloneOp,
          id: `el-${op.type}-${targetLvl.id}-${ts}-${idx + 1}`,
          name: `${op.name.replace(/\s*\(L\d+\)/g, '')} (${targetLvl.id})`,
          levelId: targetLvl.id,
          hostId: idRemap.get(op.hostId),
          position: [op.position[0], Number((op.position[1] + deltaY).toFixed(3)), op.position[2]],
        });
      });
    }

    working = [...working, ...addedElements];

    // 3. Otomatis sambungkan tangga eksisting sampai lantai baru
    if (autoExtendStairs) {
      working = working.map((el) => {
        if (el.type !== 'stair') return el;
        const updatedSt = { ...el, topLevelId: targetLvl.id };
        const m = computeStairMetrics(updatedSt, nextLevels);
        return {
          ...updatedSt,
          name: `Tangga (${m.span.baseLevel.id}→${m.span.topLevel.id})`,
          position: [el.position[0], m.centerY, el.position[2]],
          dimensions: m.dimensions,
        };
      });
    }

    set({ levels: nextLevels, activeLevel: targetLvl.id });
    _commitElements(working, `Buat ${targetLvl.name} (+${addedElements.length} elemen)`, {
      levels: nextLevels,
      activeLevel: targetLvl.id,
      showLevelManagerModal: false,
      statusMessage: `${targetLvl.name} (+${targetLvl.elevation}m) siap diedit di 3D & 2D (${addedElements.length} elemen dibuat)!`,
    });
  },

  moveLevelElements: (levelId, dx = 0, dy = 0, dz = 0) => {
    const { levels, elements, _commitElements } = get();
    const targetLvl = levels.find((l) => l.id === levelId);
    if (!targetLvl) return;

    const nextLevels =
      dy !== 0 && levelId !== 'L1'
        ? levels.map((l) => (l.id === levelId ? { ...l, elevation: Number((l.elevation + dy).toFixed(2)) } : l))
        : levels;

    const nextElements = elements.map((el) => {
      if (el.levelId !== levelId) return el;
      if (el.hostId) {
        return {
          ...el,
          position: [
            Number((el.position[0] + dx).toFixed(3)),
            Number((el.position[1] + dy).toFixed(3)),
            Number((el.position[2] + dz).toFixed(3)),
          ],
        };
      }
      return {
        ...el,
        position: [
          Number((el.position[0] + dx).toFixed(3)),
          Number((el.position[1] + dy).toFixed(3)),
          Number((el.position[2] + dz).toFixed(3)),
        ],
      };
    });

    set({ levels: nextLevels });
    _commitElements(nextElements, `Geser Lantai ${targetLvl.id} (${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy}, ${dz >= 0 ? '+' : ''}${dz})`, {
      levels: nextLevels,
      statusMessage: `Seluruh elemen di ${targetLvl.name} digeser (${dx}m X, ${dy}m Y, ${dz}m Z).`,
    });
  },

  updateLevelElevation: (levelId, newElev) => {
    const { levels, moveLevelElements } = get();
    if (!Number.isFinite(newElev) || levelId === 'L1') return;
    const lvl = levels.find((l) => l.id === levelId);
    if (!lvl) return;
    const dy = Number((newElev - lvl.elevation).toFixed(3));
    if (Math.abs(dy) < 0.01) return;
    moveLevelElements(levelId, 0, dy, 0);
  },

  selectLevelElements: (levelId) => {
    const { elements, levels } = get();
    const lvl = levels.find((l) => l.id === levelId);
    const ids = elements.filter((e) => e.levelId === levelId && !e.hostId).map((e) => e.id);
    set({
      activeLevel: levelId,
      selectedIds: ids,
      selectedId: ids[ids.length - 1] || null,
      statusMessage: `${ids.length} elemen pada ${lvl?.name || levelId} dipilih — gunakan Geser Bersama untuk menggeser seluruh lantai!`,
    });
  },

  deleteLevel: (levelId) => {
    const { levels, elements, activeLevel, _commitElements } = get();
    if (levelId === 'L1' || levels.length <= 1) return;
    const target = levels.find((l) => l.id === levelId);
    const nextLevels = levels.filter((l) => l.id !== levelId);
    const nextElements = elements.filter((e) => e.levelId !== levelId);
    const nextActive = activeLevel === levelId ? nextLevels[0].id : activeLevel;
    set({ levels: nextLevels, activeLevel: nextActive });
    _commitElements(nextElements, `Hapus ${target?.name || levelId}`, {
      levels: nextLevels,
      activeLevel: nextActive,
      selectedId: null,
      selectedIds: [],
      statusMessage: `${target?.name || levelId} dihapus.`,
    });
  },

  // --- v16.0 LOSSLESS SAVE & LOAD PROJECT (100% UTUH SAAT DI-LOAD KEMBALI) ---
  // --- v24.0 UNIVERSAL MULTI-FORMAT PROJECT IMPORTER (BACA SEMUA FILE HASIL EXPORT 3D-PR4Y!) ---
  importAnyProjectFileAction: async (file) => {
    const { activeLevel, loadFullProjectState, importElementsBatch, registerCustomGlbAsset, placeGlbSampleIntoScene } = get();
    try {
      set({ statusMessage: `Membaca file "${file.name}"...` });
      const res = await importAnyProjectFile(file, activeLevel);

      if (res.kind === 'fullProject') {
        const out = loadFullProjectState(res.payload, `${file.name} (${res.formatLabel})`);
        return { ...out, formatLabel: res.formatLabel };
      }

      if (res.kind === 'elementsBatch') {
        importElementsBatch(res.elements, true);
        set({
          showNewProjectModal: false,
          budgetConfig: {
            ...get().budgetConfig,
            projectName: file.name.replace(/\.[^.]+$/, ''),
            initialized: true,
          },
          statusMessage: `Berhasil memuat ${res.elements.length} elemen dari ${file.name} (${res.formatLabel})!`,
        });
        return { ok: true, count: res.elements.length, formatLabel: res.formatLabel };
      }

      if (res.kind === 'glbAsset') {
        registerCustomGlbAsset(res.asset);
        placeGlbSampleIntoScene(res.asset);
        set({
          showNewProjectModal: false,
          budgetConfig: { ...get().budgetConfig, initialized: true },
          statusMessage: `Model 3D "${res.asset.name}" (${res.formatLabel}) berhasil dimuat ke kanvas 3D!`,
        });
        return { ok: true, count: 1, formatLabel: res.formatLabel };
      }

      return { ok: false, error: 'Format file tidak dikenali.' };
    } catch (err) {
      const msg = err?.message || 'Gagal membaca file proyek.';
      set({
        budgetAlert: {
          type: 'error',
          title: 'Gagal Memuat File Project',
          message: msg,
        },
        statusMessage: `Gagal memuat "${file?.name || 'file'}": ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  saveFullProjectToFile: () => {
    const filename = downloadFullProjectFile(get());
    set({
      statusMessage: `Project disimpan sempurna ke "${filename}" (+ Auto-Save browser diperbarui).`,
    });
    return filename;
  },

  loadFullProjectState: (rawProjectObject, sourceLabel = 'File Project') => {
    try {
      const restored = parseProjectPayload(rawProjectObject);
      const safeElements = enforceRoofsAboveWalls(restored.elements, restored.levels);
      const freshHistory = [
        makeHistoryEntry(
          `Load ${restored.budgetConfig.projectName}`,
          safeElements,
          restored.levels,
          restored.materials,
          restored.families
        ),
      ];

      set({
        companyName: restored.companyName || get().companyName,
        levels: restored.levels,
        activeLevel: restored.activeLevel,
        activeLevelId: restored.activeLevel,
        elements: safeElements,
        materials: restored.materials,
        families: restored.families,
        customGlbAssets: restored.customGlbAssets,
        budgetConfig: restored.budgetConfig,
        viewMode: restored.viewMode,
        visualStyle: restored.visualStyle,
        xrayConfig: restored.xrayConfig,
        sectionCut: restored.sectionCut,
        hiddenSegments: restored.hiddenSegments,
        hiddenElementIds: restored.hiddenElementIds,
        activeDoorStyle: restored.activeDoorStyle,
        activeWindowStyle: restored.activeWindowStyle,
        activeStairStyle: restored.activeStairStyle || 'u_shape',
        enablePbrTextures: restored.enablePbrTextures,
        orthoLock: restored.orthoLock,
        autoFloorEnabled: restored.autoFloorEnabled,
        showRoomLabels: restored.showRoomLabels !== false,
        lightsEnabled: restored.lightsEnabled !== false,
        renderQualityMode: restored.renderQualityMode === 'cinema_vray' ? 'cinema_vray' : 'standard',
        realisticRenderEnabled: restored.renderQualityMode === 'cinema_vray',
        cinemaConfig: restored.cinemaConfig || get().cinemaConfig,
        measurements: Array.isArray(restored.measurements) ? restored.measurements : [],
        measureDraftStart: null,
        environmentConfig: restored.environmentConfig || get().environmentConfig,
        ignoredClashKeys: restored.ignoredClashKeys || [],
        clashes: runClashDetection(safeElements, 0.025, { ignoredClashKeys: restored.ignoredClashKeys || [] }),
        historyStack: freshHistory,
        historyIndex: 0,
        selectedId: null,
        selectedIds: [],
        activeTool: 'select',
        draggingWall: null,
        draggingRoofHandle: null,
        joinWallSourceId: null,
        alignGuides: [],
        roofPreview: null,
        floorPreview: null,
        ceilingPreview: null,
        wallChain: { points: [], previewPoint: null, inheritedSpec: null, createdIds: [] },
        budgetAlert: null,
        showNewProjectModal: false,
        statusMessage: `Project "${restored.budgetConfig.projectName}" (${safeElements.length} elemen) berhasil dimuat utuh dari ${sourceLabel}!`,
      });

      let warning = '';
      try {
        get()._syncOut(safeElements, restored.families);
        saveProjectAutoBackup(get());
      } catch (err) {
        warning = `Model dimuat, tetapi sinkronisasi atau backup gagal: ${err?.message || 'error'}. Simpan proyek secara manual.`;
        set({ statusMessage: warning });
      }
      return { ok: true, count: safeElements.length, name: restored.budgetConfig.projectName, warning };
    } catch (err) {
      set({
        budgetAlert: {
          type: 'error',
          title: 'Gagal Memuat File Project',
          message: err?.message || 'File JSON proyek tidak valid atau rusak.',
        },
        statusMessage: `Gagal load project: ${err?.message || 'Format tidak dikenali'}.`,
      });
      return { ok: false, error: err?.message };
    }
  },
  triggerCanvasPan: (dx, dy) =>
    set({
      panCommand: { id: Date.now() + Math.random(), dx, dy, reset: false },
    }),
  triggerCanvasResetView: () =>
    set({
      panCommand: { id: Date.now() + Math.random(), dx: 0, dy: 0, reset: true },
      statusMessage: 'Posisi kamera / kanvas dikembalikan ke tengah.',
    }),
  setActiveDoorStyle: (styleId) => set({ activeDoorStyle: styleId }),
  setActiveWindowStyle: (styleId) => set({ activeWindowStyle: styleId }),
  setActiveStairStyle: (styleId) => set({ activeStairStyle: styleId }),
  setActiveGlassWallSystem: (sysId) => set({ activeGlassWallSystem: sysId }),
  setActiveAluminumFinish: (finId) => set({ activeAluminumFinish: finId }),
  setActiveGlassTint: (tintId) => set({ activeGlassTint: tintId }),
  setActiveMouldingStyle: (styleId) => {
    const meta = getMouldingMeta(styleId);
    set({
      activeMouldingStyle: meta.id,
      activeTool: 'moulding',
      mouldingChain: { points: [], flipOutward: false },
      statusMessage: `Mode Pasang ${meta.name}: Klik dinding untuk pasang 1 bentang otomatis, atau klik titik-ke-titik di kanvas (auto-miter sudut) — ESC selesai.`,
    });
  },
  setActiveElectricityItem: (itemId) => {
    const meta = getElectricityMeta(itemId);
    set({
      activeElectricityItem: meta.id,
      activeTool: 'electricity',
      statusMessage: `Mode ELECTRICITY (${meta.name}): Klik langsung pada permukaan Dinding untuk menempel rata + tarik kabel otomatis!`,
    });
  },
  setActiveSengStyle: (sengId) => {
    const meta = getSengRoofMeta(sengId);
    set({
      activeSengStyle: meta.id,
      activeTool: 'sengRoof',
      statusMessage: `Mode Pasang Atap Seng (${meta.name}): Klik di kanvas 3D atau 2D untuk memasang atap seng gelombang 3D!`,
    });
  },

  setActivePvcPipeItem: (itemId) => {
    const meta = getPvcPipeMeta(itemId);
    set({
      activePvcPipeItem: meta.id,
      activeTool: 'pvcPipe',
      statusMessage: `Mode PIPA PVC (${meta.name}): Klik langsung pada permukaan Dinding untuk menempel rata (flush)!`,
    });
  },
  toggleConcealedCables: () =>
    set((s) => ({
      concealedCables: !s.concealedCables,
      statusMessage: !s.concealedCables
        ? 'Kabel Listrik diatur ke INBOW (Tersembunyi rapi di dalam Plafon & Tembok — lihat lewat X-Ray).'
        : 'Kabel Listrik diatur ke OUTBOW (Terlihat di permukaan plafon & tembok).',
    })),

  applySengToRoof: (roofId, sengStyleId = null) => {
    const { elements, activeSengStyle, _commitElements } = get();
    const target = elements.find((e) => e.id === roofId && (e.type === 'roof' || e.type === 'sengRoof'));
    if (!target) return false;
    const sMeta = getSengRoofMeta(sengStyleId || activeSengStyle);
    const nextElements = elements.map((el) => {
      if (el.id !== roofId) return el;
      if (el.type === 'sengRoof') {
        return {
          ...el,
          sengStyle: sMeta.id,
          customColor: sMeta.defaultColor,
          name: `${sMeta.shortName} (${el.dimensions[0]}×${el.dimensions[2]}m)`,
        };
      }
      return {
        ...el,
        roofCoveringType: 'seng',
        sengStyle: sMeta.id,
        customColor: sMeta.defaultColor,
        sengSlopeMode: el.roofStyle === 'shed' ? 'mono' : 'gable',
        roofFinishMode: sMeta.finishDefault || 'glossy',
        roofTrussType: el.roofTrussType || 'baja_ringan',
        roofInspectMode: el.roofInspectMode || 'solid',
        waveScale: el.waveScale || 1.0,
        finishMode: 'material',
      };
    });
    _commitElements(nextElements, `Ganti Bahan Atap → ${sMeta.shortName}`, {
      activeSengStyle: sMeta.id,
      activeTool: 'select',
      selectedId: roofId,
      selectedIds: [roofId],
      statusMessage: `Atap "${target.name}" berhasil diubah menggunakan bahan ${sMeta.name} (Gelombang 3D)!`,
    });
    return true;
  },

  placePropertyOnCeiling: (ceiling, worldPoint) => {
    const { activeElectricityItem, levels, activeLevel, elements, _commitElements } = get();
    const meta = getElectricityMeta(activeElectricityItem);
    const snap = computeCeilingSurfaceSnap(worldPoint, ceiling, meta.defaultDimensions, levels, activeLevel);
    const id = `el-elec-${Date.now().toString(36)}`;
    const newEl = {
      id,
      type: 'electricity',
      mepItemId: meta.id,
      mountPlane: 'ceiling',
      hostCeilingId: snap.hostCeilingId,
      name: `${meta.shortName} (${elements.filter((e) => e.type === 'electricity').length + 1})`,
      levelId: ceiling?.levelId || activeLevel,
      position: snap.position,
      dimensions: [...meta.defaultDimensions],
      rotation: snap.rotation,
      watts: meta.watts,
      cableType: meta.watts > 0 ? 'NYM 3×1.5mm²' : 'NYM 3×2.5mm²',
      material: 'pvcPipe',
      hostId: null,
    };

    let nextElements = [...elements];
    let autoNote = '';
    if (meta.watts > 0) {
      const auto = buildAutoMcbAndSwitchForLamp({ lampEl: newEl, existingElements: elements, levels });
      newEl.mcbId = auto.mcbId;
      newEl.switchId = auto.switchId;
      nextElements = nextElements.map((el) => auto.updatedElementsMap.get(el.id) || el);
      nextElements.push(...auto.addedElements, newEl);
      autoNote = auto.addedMcb
        ? ' + otomatis 1 MCB Utama & 1 Saklar'
        : auto.addedSwitch
        ? ' + terhubung MCB Utama & 1 Saklar baru'
        : ` + terhubung MCB Utama & Saklar Seri (${auto.switchGangs} Tombol)`;
    } else {
      nextElements.push(newEl);
    }

    // Auto-exit electricity placement mode so clicking another object selects/edits it instead of stacking!
    _commitElements(nextElements, `Tempel ${meta.shortName} di Plafon`, {
      activeTool: 'select',
      selectedId: id,
      selectedIds: [id],
      statusMessage: `⚡ ${meta.name} terpasang${autoNote}! Klik objek lain untuk memilih/mengedit.`,
    });
  },

  addSeparateSwitchForLamp: (lampId) => {
    const { elements, levels, _commitElements } = get();
    const lamp = elements.find((e) => e.id === lampId && e.type === 'electricity');
    if (!lamp) return;
    const auto = buildAutoMcbAndSwitchForLamp({
      lampEl: lamp,
      existingElements: elements,
      levels,
      createNewSwitch: true,
    });
    const nextElements = elements
      .map((el) =>
        el.id === lamp.id
          ? { ...el, mcbId: auto.mcbId, switchId: auto.switchId }
          : auto.updatedElementsMap.get(el.id) || el
      )
      .concat(auto.addedElements);
    _commitElements(nextElements, 'Tambah Saklar Terpisah', {
      selectedId: auto.switchId,
      selectedIds: [auto.switchId],
      statusMessage: '⚡ Saklar baru (1 Tombol) ditambahkan & terhubung ke MCB Utama + kabel otomatis!',
    });
  },

  addConnectedPipeBranch: (pipeId, branchItemId = 'pvc_tee') => {
    const { elements, _commitElements } = get();
    const parent = elements.find((e) => e.id === pipeId && e.type === 'pvcPipe');
    if (!parent) return;
    const pMeta = getPvcPipeMeta(parent.mepItemId);
    const bMeta = getPvcPipeMeta(branchItemId);
    const rotY = Number(parent.rotation?.[1]) || 0;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const [pw, ph] = parent.dimensions || [1.6, 0.05, 0.055];

    // Calculate branch position cleanly at the end or midpoint of the parent pipe
    let bx = parent.position[0];
    let by = parent.position[1];
    let bz = parent.position[2];
    let bRotY = rotY;
    const isPipeExtension = branchItemId === 'pvc_pipe_clean' || branchItemId === 'pvc_pipe_waste';
    if (isPipeExtension) {
      const len = pMeta.isVertical ? ph : pw;
      if (pMeta.isVertical) {
        by = parent.position[1] + ph / 2 + (bMeta.defaultDimensions[1] || 1.6) / 2;
      } else {
        const shift = len / 2 + (bMeta.defaultDimensions[0] || 1.6) / 2;
        bx += cosR * shift;
        bz -= sinR * shift;
      }
    } else if (branchItemId === 'pvc_elbow_90') {
      const shift = (pMeta.isVertical ? 0 : pw / 2);
      bx += cosR * shift;
      bz -= sinR * shift;
      by += pMeta.isVertical ? ph / 2 : 0;
      bRotY = rotY + Math.PI / 2;
    }

    const newId = `el-pvc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
    const newBranch = {
      id: newId,
      type: 'pvcPipe',
      mepItemId: bMeta.id,
      pipeFitting: branchItemId === 'pvc_tee' || branchItemId === 'pvc_elbow_90' ? branchItemId.replace('pvc_', '') : 'straight',
      parentPipeId: parent.id,
      name: `${bMeta.shortName} (${elements.filter((e) => e.type === 'pvcPipe').length + 1})`,
      levelId: parent.levelId,
      hostWallId: parent.hostWallId || null,
      position: [Number(bx.toFixed(3)), Number(by.toFixed(3)), Number(bz.toFixed(3))],
      dimensions: [...bMeta.defaultDimensions],
      rotation: [0, Number(bRotY.toFixed(6)), 0],
      material: 'pvcPipe',
      hostId: null,
    };

    const nextElements = elements
      .map((el) => {
        if (el.id !== parent.id) return el;
        if (branchItemId === 'pvc_tee') return { ...el, pipeFitting: 'tee' };
        if (branchItemId === 'pvc_elbow_90') return { ...el, pipeFitting: 'elbow_90' };
        return el;
      })
      .concat(newBranch);

    const fm = getPipeFittingMeta(newBranch.pipeFitting);
    _commitElements(nextElements, `Tambah ${bMeta.shortName} pada ${parent.name}`, {
      selectedId: newId,
      selectedIds: [newId],
      statusMessage: `🔧 ${bMeta.name}${fm.id !== 'straight' ? ` (${fm.label})` : ''} tersambung ke "${parent.name}" — RAB otomatis diperbarui!`,
    });
  },

  triggerSmartPropertyAttach: (kind, itemId) => {
    const { selectedId, elements, levels, activeLevel, applySengToRoof, placePropertyOnWall, placePropertyOnCeiling } = get();
    const selEl = selectedId ? elements.find((e) => e.id === selectedId) : null;

    // 1. SENG -> Jika Atap sedang dipilih, LANGSUNG ganti bahan atap tersebut menjadi Seng 3D!
    if (kind === 'sengRoof') {
      const sMeta = getSengRoofMeta(itemId);
      if (selEl && (selEl.type === 'roof' || selEl.type === 'sengRoof')) {
        applySengToRoof(selEl.id, sMeta.id);
        return;
      }
      set({
        activeSengStyle: sMeta.id,
        activeTool: 'sengRoof',
        statusMessage: `Tempel ${sMeta.name}: Klik Atap yang ada untuk mengganti bahannya dengan seng 3D, atau klik ruang/kanvas untuk memasang atap seng baru di atas tembok.`,
      });
      return;
    }

    // 2. ELECTRICITY -> Lampu Plafon otomatis ke Plafon, MCB/Saklar/Sconce/Sorot otomatis ke Dinding!
    if (kind === 'electricity') {
      const eMeta = getElectricityMeta(itemId);
      if (eMeta.defaultHost === 'ceiling') {
        if (selEl && selEl.type === 'ceiling') {
          set({ activeElectricityItem: eMeta.id });
          placePropertyOnCeiling(selEl, { x: selEl.position[0], z: selEl.position[2] });
          return;
        }
        set({
          activeElectricityItem: eMeta.id,
          activeTool: 'electricity',
          statusMessage: `Tempel ${eMeta.name}: Klik pada Plafon / Ruangan untuk memasang lampu rata di bawah plafon (kabel otomatis tersembunyi di dalam plafon).`,
        });
        return;
      }
      if (selEl && selEl.type === 'wall') {
        set({ activeElectricityItem: eMeta.id, activeTool: 'electricity' });
        placePropertyOnWall(selEl, { x: selEl.position[0], y: (levels.find((l) => l.id === selEl.levelId)?.elevation ?? 0) + (eMeta.defaultMountHeight || 1.5), z: selEl.position[2] + 0.25 });
        return;
      }
      set({
        activeElectricityItem: eMeta.id,
        activeTool: 'electricity',
        statusMessage: `Tempel ${eMeta.name}: Klik permukaan Dinding untuk memasang di ketinggian standar PUIL (${eMeta.defaultMountHeight || 1.5}m).`,
      });
      return;
    }

    // 3. LIS BANGUNAN -> Jika Dinding sedang dipilih, langsung tempel di ketinggian semestinya (Atas Plafon / Plint Bawah / Tengah / Fasad Luar)!
    if (kind === 'moulding') {
      const mMeta = getMouldingMeta(itemId);
      if (selEl && selEl.type === 'wall') {
        set({ activeMouldingStyle: mMeta.id, activeTool: 'moulding' });
        const sideProbe = mMeta.scope === 'exterior' ? 0.3 : -0.3;
        placePropertyOnWall(selEl, { x: selEl.position[0], y: selEl.position[1], z: selEl.position[2] + sideProbe });
        return;
      }
      set({
        activeMouldingStyle: mMeta.id,
        activeTool: 'moulding',
        mouldingChain: { points: [], flipOutward: false },
        statusMessage: `Tempel ${mMeta.name}: Klik Dinding untuk pasang otomatis di posisi ${
          mMeta.defaultMount === 'floor' ? 'kaki dinding (plint)' : mMeta.defaultMount === 'mid' ? 'tengah dinding' : 'atas dinding (pertemuan plafon/fasad)'
        }, atau klik titik-ke-titik (auto-miter).`,
      });
      return;
    }

    // 4. PIPA PVC -> Menempel pada Dinding pada elevasi plumbing yang layak
    if (kind === 'pvcPipe') {
      const pMeta = getPvcPipeMeta(itemId);
      if (selEl && selEl.type === 'wall') {
        set({ activePvcPipeItem: pMeta.id, activeTool: 'pvcPipe' });
        const lvlY = levels.find((l) => l.id === selEl.levelId)?.elevation ?? 0;
        placePropertyOnWall(selEl, { x: selEl.position[0], y: lvlY + (pMeta.defaultMountHeight || 0.5), z: selEl.position[2] + 0.3 });
        return;
      }
      set({
        activePvcPipeItem: pMeta.id,
        activeTool: 'pvcPipe',
        statusMessage: `Tempel ${pMeta.name}: Klik permukaan Dinding (${pMeta.isVertical ? 'pipa talang vertikal sisi luar' : 'jalur plumbing dinding'}).`,
      });
    }
  },

  toggleLightsEnabled: () =>
    set((s) => ({
      lightsEnabled: !s.lightsEnabled,
      statusMessage: !s.lightsEnabled ? 'Lampu Listrik & Cove LED Dinyalakan (ON).' : 'Lampu Listrik & Cove LED Dimatikan (OFF).',
    })),
  setRenderQualityMode: (mode) => {
    const nextMode =
      mode === 'enterprise'
        ? 'enterprise'
        : mode === 'cinema_vray'
        ? 'cinema_vray'
        : 'standard';
    const isRich = nextMode === 'cinema_vray' || nextMode === 'enterprise';
    set((s) => ({
      renderQualityMode: nextMode,
      realisticRenderEnabled: isRich,
      graphicsQuality: isRich ? (s.graphicsQuality === 'high' ? 'high' : 'medium') : s.graphicsQuality,
      statusMessage:
        nextMode === 'enterprise'
          ? 'Mode PR4Y Enterprise (DEV — Tanpa Lisensi) AKTIF — Siap pengembangan layer grafis nyata di src/enterprise/.'
          : nextMode === 'cinema_vray'
          ? 'Mode Realistik Sinematik (Cinema / V-Ray Look) AKTIF — GTAO, Bloom, HDRI Studio, Contact Shadows & Filmic Grade.'
          : 'Mode Gambar Kerja 3D Biasa (Ringan & Cepat) AKTIF.',
    }));
    saveProjectAutoBackup(get());
  },
  updateCinemaConfig: (patch) => {
    set((s) => ({
      cinemaConfig: { ...s.cinemaConfig, ...patch },
    }));
    saveProjectAutoBackup(get());
  },
  updateEnterpriseConfig: (patch) => {
    set((s) => ({
      enterpriseConfig: { ...s.enterpriseConfig, ...patch },
    }));
    saveProjectAutoBackup(get());
  },
  setEnterpriseGlbCatalog: (catalog) => set({ enterpriseGlbCatalog: catalog }),
  setEnterpriseEngine: (engine) =>
    set({ enterpriseEngine: engine === 'webgpu' ? 'webgpu' : 'webgl2' }),
  setShowEnterpriseWarning: (show) => set({ showEnterpriseWarning: Boolean(show) }),
  setVrayCameraPreset: (presetId) => {
    set((s) => ({
      cinemaConfig: {
        ...s.cinemaConfig,
        cameraPreset: { id: presetId, ts: Date.now() },
      },
    }));
  },
  setCinemaMood: (mood) => {
    const validMood = mood === 'daylight' || mood === 'blue_hour' ? mood : 'golden';
    const presets = {
      daylight: {
        mood: 'daylight',
        aoStrength: 0.60,
        bloomStrength: 0.08,
        contrast: 1.07,
        exposure: 0.88,
        vignette: 0.14,
        fogDensity: 0.0045,
      },
      golden: {
        mood: 'golden',
        aoStrength: 0.66,
        bloomStrength: 0.12,
        contrast: 1.09,
        exposure: 0.90,
        vignette: 0.16,
        fogDensity: 0.0055,
      },
      blue_hour: {
        mood: 'blue_hour',
        aoStrength: 0.70,
        bloomStrength: 0.22,
        contrast: 1.12,
        exposure: 0.96,
        vignette: 0.22,
        fogDensity: 0.0075,
      },
    };
    const presetLabels = {
      daylight: 'Daylight (Studio Netral)',
      golden: 'Golden Hour (Sore Keemasan)',
      blue_hour: 'Blue Hour (Senja Biru & Interior Hangat)',
    };
    set((s) => ({
      cinemaConfig: { ...s.cinemaConfig, ...presets[validMood] },
      statusMessage: `Mood Cinema V-Ray: ${presetLabels[validMood]}`,
    }));
    saveProjectAutoBackup(get());
  },
  toggleRealisticRender: () => {
    const cur = get().renderQualityMode;
    get().setRenderQualityMode(cur === 'cinema_vray' ? 'standard' : 'cinema_vray');
  },
  finishMouldingChain: () => {
    const { mouldingChain, activeMouldingStyle, levels, activeLevel, elements, _commitElements } = get();
    const pts = mouldingChain?.points || [];
    if (pts.length < 2) {
      set({ mouldingChain: { points: [], flipOutward: false }, activeTool: 'select' });
      return;
    }
    const meta = getMouldingMeta(activeMouldingStyle);
    const lvlObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
    const localPts = pts.map((p) => [Number((p.x - cx).toFixed(4)), Number((p.z - cz).toFixed(4))]);
    const totalLen = computeMouldingPathLength(localPts);
    const isClosed = pts.length >= 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.28;
    const finalLocalPts = isClosed ? localPts.slice(0, -1) : localPts;
    const mountY =
      meta.defaultMount === 'floor'
        ? (lvlObj.elevation ?? 0) + (meta.mountOffsetFromFloor || 0)
        : meta.defaultMount === 'mid'
        ? (lvlObj.elevation ?? 0) + (meta.mountHeight || 1.05)
        : (lvlObj.elevation ?? 0) + 3.5 - (meta.mountOffsetFromTop || 0);

    const id = `el-lis-${Date.now().toString().slice(-4)}`;
    const newEl = {
      id,
      type: 'moulding',
      mouldingStyle: meta.id,
      name: `${meta.shortName} (${totalLen} m')`,
      levelId: lvlObj.id,
      position: [Number(cx.toFixed(4)), Number(mountY.toFixed(4)), Number(cz.toFixed(4))],
      dimensions: [Math.max(0.4, totalLen), Number((meta.heightMm / 1000).toFixed(3)), Number((meta.widthMm / 1000).toFixed(3))],
      rotation: [0, 0, 0],
      mouldingPoints: finalLocalPts,
      mouldingClosed: isClosed,
      flipOutward: Boolean(mouldingChain.flipOutward),
      mouldingScale: 1,
      material: 'gypsum',
      hostId: null,
    };

    _commitElements([...elements, newEl], `Pasang ${meta.shortName} (${totalLen} m')`, {
      mouldingChain: { points: [], flipOutward: false },
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      statusMessage: `${meta.name} (${totalLen} m') terpasang dengan sudut miter otomatis!`,
    });
  },
  handleMouldingChainClick: (rawPoint) => {
    if (!rawPoint) return;
    const { mouldingChain, elements, activeLevel, finishMouldingChain } = get();
    // Snap ke ujung lis eksisting atau ujung dinding agar otomatis tersambung!
    let sx = Math.round(rawPoint.x * 4) / 4;
    let sz = Math.round(rawPoint.z * 4) / 4;
    const SNAP_R = 0.4;
    let bestD = SNAP_R;

    const lvlWalls = elements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
    for (const w of lvlWalls) {
      const ep = getWallEndpoints2D(w);
      for (const p of [ep.start, ep.end]) {
        const d = Math.hypot(rawPoint.x - p.x, rawPoint.z - p.z);
        if (d < bestD) { bestD = d; sx = Number(p.x.toFixed(3)); sz = Number(p.z.toFixed(3)); }
      }
    }
    for (const m of elements.filter((e) => e.type === 'moulding' && e.levelId === activeLevel)) {
      const mpts = Array.isArray(m.mouldingPoints) ? m.mouldingPoints : [];
      const rot = m.rotation?.[1] || 0;
      const cs = Math.cos(rot), sn = Math.sin(rot);
      for (const lp of mpts) {
        const wx = m.position[0] + lp[0] * cs + lp[1] * sn;
        const wz = m.position[2] - lp[0] * sn + lp[1] * cs;
        const d = Math.hypot(rawPoint.x - wx, rawPoint.z - wz);
        if (d < bestD) { bestD = d; sx = Number(wx.toFixed(3)); sz = Number(wz.toFixed(3)); }
      }
    }

    const pts = mouldingChain?.points || [];
    if (pts.length >= 3 && Math.hypot(sx - pts[0].x, sz - pts[0].z) < 0.35) {
      set({ mouldingChain: { ...mouldingChain, points: [...pts, { x: pts[0].x, z: pts[0].z }] } });
      finishMouldingChain();
      return;
    }

    const nextPts = [...pts, { x: sx, z: sz }];
    set({
      mouldingChain: { ...mouldingChain, points: nextPts },
      statusMessage: `Titik Lis #${nextPts.length} (${sx.toFixed(2)}, ${sz.toFixed(2)}). Klik titik berikut untuk sambungan sudut miter otomatis, atau klik Selesai (ESC).`,
    });
  },
  placePropertyOnWall: (wall, worldPoint) => {
    const {
      activeTool,
      activeMouldingStyle,
      activeElectricityItem,
      activePvcPipeItem,
      levels,
      elements,
      _commitElements,
    } = get();
    if (!wall || wall.type !== 'wall' || !worldPoint) return;

    const wallLvl = levels.find((l) => l.id === wall.levelId) || levels[0] || { id: 'L1', elevation: 0 };
    const wallBaseY = wall.position[1] - wall.dimensions[1] / 2;
    const wallTopY = wall.position[1] + wall.dimensions[1] / 2;

    // 1. PASANG LIS OTOMATIS SEPANJANG BENTANG DINDING (MENEMPEL RATA PADA MUKA DINDING!)
    if (activeTool === 'moulding') {
      const meta = getMouldingMeta(activeMouldingStyle);
      const info = getWallEndpoints2D(wall);
      const vx = worldPoint.x - info.center.x;
      const vz = worldPoint.z - info.center.z;
      const sideSign = vx * info.normal.x + vz * info.normal.z >= -0.001 ? 1 : -1;
      const outOffset = info.thickness / 2 + 0.002;
      const cx = info.center.x + info.normal.x * sideSign * outOffset;
      const cz = info.center.z + info.normal.z * sideSign * outOffset;
      const lvlCeil = elements.find((e) => e.type === 'ceiling' && e.levelId === wall.levelId);
      const ceilBotY = lvlCeil ? lvlCeil.position[1] - (lvlCeil.dimensions?.[1] || 0.12) / 2 : wallTopY;
      const mountY =
        meta.defaultMount === 'floor'
          ? wallBaseY + (meta.mountOffsetFromFloor || 0)
          : meta.defaultMount === 'mid'
          ? wallBaseY + (meta.mountHeight || 1.05)
          : meta.scope === 'interior'
          ? ceilBotY - (meta.mountOffsetFromTop || 0)
          : wallTopY - (meta.mountOffsetFromTop || 0);
      const len = Number(info.length.toFixed(3));
      const rotY = sideSign >= 0 ? info.rotY : info.rotY + Math.PI;
      const id = `el-lis-${Date.now().toString().slice(-4)}`;
      const newEl = {
        id,
        type: 'moulding',
        mouldingStyle: meta.id,
        name: `${meta.shortName} (${len}m)`,
        levelId: wall.levelId,
        hostWallId: wall.id,
        position: [Number(cx.toFixed(4)), Number(mountY.toFixed(4)), Number(cz.toFixed(4))],
        dimensions: [len, Number((meta.heightMm / 1000).toFixed(3)), Number((meta.widthMm / 1000).toFixed(3))],
        rotation: [0, Number(rotY.toFixed(6)), 0],
        mouldingPoints: [[-len / 2, 0], [len / 2, 0]],
        mouldingClosed: false,
        flipOutward: false,
        mouldingScale: 1,
        material: 'gypsum',
        hostId: null,
      };
      _commitElements([...elements, newEl], `Tempel ${meta.shortName} ke ${wall.name}`, {
        selectedId: id,
        selectedIds: [id],
        statusMessage: `${meta.name} (${len}m) ditempel rata di "${wall.name}"! Klik dinding lain untuk melanjutkan atau ESC selesai.`,
      });
      return;
    }

    // 2. PASANG ELECTRICITY (NEON, LED, MCB, SAKLAR, STOP KONTAK, T-DUS) TEMPEL TEMBOK + AUTO-MCB/SAKLAR/KABEL!
    if (activeTool === 'electricity') {
      const meta = getElectricityMeta(activeElectricityItem);
      const snap = computeWallSurfaceSnap(worldPoint, wall, meta.defaultDimensions, levels, null);
      if (!snap) return;
      const id = `el-elec-${Date.now().toString(36)}`;
      const newEl = {
        id,
        type: 'electricity',
        mepItemId: meta.id,
        mountPlane: 'wall',
        name: `${meta.shortName} (${elements.filter((e) => e.type === 'electricity').length + 1})`,
        levelId: wall.levelId,
        hostWallId: wall.id,
        position: snap.position,
        dimensions: [...meta.defaultDimensions],
        rotation: snap.rotation,
        watts: meta.watts,
        switchGangs: meta.id === 'elec_switch_socket' ? 1 : undefined,
        material: 'pvcPipe',
        hostId: null,
      };
      let nextElements = [...elements];
      let autoNote = '';
      if (meta.watts > 0) {
        const auto = buildAutoMcbAndSwitchForLamp({ lampEl: newEl, existingElements: elements, levels });
        newEl.mcbId = auto.mcbId;
        newEl.switchId = auto.switchId;
        nextElements = nextElements.map((el) => auto.updatedElementsMap.get(el.id) || el);
        nextElements.push(...auto.addedElements, newEl);
        autoNote = auto.addedMcb
          ? ' + otomatis 1 MCB Utama & 1 Saklar'
          : auto.addedSwitch
          ? ' + MCB Utama & 1 Saklar baru'
          : ` + MCB Utama & Saklar Seri (${auto.switchGangs} Tombol)`;
      } else {
        nextElements.push(newEl);
      }
      _commitElements(nextElements, `Tempel ${meta.shortName} di ${wall.name}`, {
        activeTool: 'select',
        selectedId: id,
        selectedIds: [id],
        statusMessage: `⚡ ${meta.name} menempel di "${wall.name}"${autoNote}! Klik objek lain untuk memilih/mengedit.`,
      });
      return;
    }

    // 3. PASANG PIPA PERALON PVC TEMPEL TEMBOK!
    if (activeTool === 'pvcPipe') {
      const meta = getPvcPipeMeta(activePvcPipeItem);
      const snap = computeWallSurfaceSnap(worldPoint, wall, meta.defaultDimensions, levels, meta.isVertical ? wall.dimensions[1] / 2 : null);
      if (!snap) return;
      const id = `el-pvc-${Date.now().toString(36)}`;
      const dims = [...meta.defaultDimensions];
      if (meta.isVertical) dims[1] = Number(Math.max(0.6, wall.dimensions[1] - 0.15).toFixed(2));
      const newEl = {
        id,
        type: 'pvcPipe',
        mepItemId: meta.id,
        pipeFitting: 'straight',
        name: `${meta.shortName} (${elements.filter((e) => e.type === 'pvcPipe').length + 1})`,
        levelId: wall.levelId,
        hostWallId: wall.id,
        position: snap.position,
        dimensions: dims,
        rotation: snap.rotation,
        material: 'pvcPipe',
        hostId: null,
      };
      _commitElements([...elements, newEl], `Tempel ${meta.shortName} di ${wall.name}`, {
        activeTool: 'select',
        selectedId: id,
        selectedIds: [id],
        statusMessage: `🔧 ${meta.name} terpasang pada "${wall.name}"! Atur panjang / sambungan T di panel kanan.`,
      });
    }
  },

  // --- v17.0 MULTI-STORY PARAMETRIC STAIR ACTIONS ---
  updateStairParams: (stairId, patch) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const target = elements.find((e) => e.id === stairId && e.type === 'stair');
    if (!target) return;

    const merged = { ...target, ...patch };
    if (patch.stairStyle && patch.hasLed === undefined) {
      const styleMeta = STAIR_STYLES_META.find((s) => s.id === normalizeStairStyle(patch.stairStyle));
      if (styleMeta?.defaultHasLed) merged.hasLed = true;
    }
    const metrics = computeStairMetrics(merged, levels);
    const styleObj = STAIR_STYLES_META.find((s) => s.id === metrics.style);
    const syncedStair = {
      ...merged,
      stairStyle: metrics.style,
      levelId: metrics.span.baseLevel.id,
      baseLevelId: metrics.span.baseLevel.id,
      topLevelId: metrics.span.topLevel.id,
      name:
        patch.name !== undefined
          ? patch.name
          : `Tangga ${styleObj?.shortName || 'U'} (${metrics.span.baseLevel.id}→${metrics.span.topLevel.id})`,
      position: [target.position[0], metrics.centerY, target.position[2]],
      dimensions: metrics.dimensions,
    };

    const nextElements = elements.map((el) => (el.id === stairId ? syncedStair : el));

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Perubahan Tangga Melebihi Pagu Anggaran',
            message: `Tangga ${metrics.span.baseLevel.id}→${metrics.span.topLevel.id} melebihi batas anggaran sebesar Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements(nextElements, `Ubah Tangga (${metrics.span.baseLevel.id}→${metrics.span.topLevel.id})`, {
      statusMessage: `Tangga diperbarui: ${metrics.span.baseLevel.id}→${metrics.span.topLevel.id} (${metrics.storyPlans.length} lantai, ${metrics.totalSteps} anak tangga, optrede ${(metrics.avgRiserH * 100).toFixed(1)} cm).`,
    });
  },

  extendStairToTopLevel: (stairId) => {
    const { levels, updateStairParams } = get();
    const sorted = getSortedLevels(levels);
    if (sorted.length < 2) return;
    updateStairParams(stairId, {
      baseLevelId: sorted[0].id,
      topLevelId: sorted[sorted.length - 1].id,
    });
  },

  addFullTowerStair: (customPos = null) => {
    const { levels, elements, activeStairStyle, materials, families, budgetConfig, _commitElements } = get();
    let workingLevels = [...levels];
    if (workingLevels.length < 2) {
      const baseElev = workingLevels[0]?.elevation ?? 0;
      workingLevels.push({ id: 'L2', name: 'Level 2 - Lantai 2', elevation: baseElev + 3.5 });
    }
    const sorted = getSortedLevels(workingLevels);
    const baseLvl = sorted[0];
    const topLvl = sorted[sorted.length - 1];
    const id = `el-stair-${Date.now().toString().slice(-4)}`;

    const draft = {
      id,
      type: 'stair',
      stairStyle: activeStairStyle || 'u_shape',
      baseLevelId: baseLvl.id,
      topLevelId: topLvl.id,
      stairWidth: activeStairStyle === 'straight' ? 1.2 : 1.05,
      treadDepth: 0.28,
      maxRiserHeight: 0.18,
      hasRailing: true,
      hasLed: activeStairStyle === 'curved_modern',
      autoVoidCutout: true,
      voidMargin: 0.08,
      hasVoidRailing: true,
      voidRailingStyle: 'glass_steel',
      voidRailingHeight: 1.0,
      voidExitSide: 'auto',
      flipDirection: false,
      material: 'stair_concrete',
      rotation: [0, 0, 0],
      hostId: null,
    };

    const metrics = computeStairMetrics(draft, workingLevels);
    const posX = customPos ? Math.round(customPos.x * 2) / 2 : -1.5;
    const posZ = customPos ? Math.round(customPos.z * 2) / 2 : 0.0;

    const newStair = {
      ...draft,
      levelId: baseLvl.id,
      name: `Tangga Menara (${baseLvl.id}→${topLvl.id})`,
      position: [posX, metrics.centerY, posZ],
      dimensions: metrics.dimensions,
    };

    let budgetAlert = null;
    if (budgetConfig.mode === 'capped') {
      const pick = pickAffordableMaterial(newStair, elements, workingLevels, materials, families, budgetConfig);
      if (!pick.fitsBudget && budgetConfig.strictLock) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Tangga Diblokir — Melebihi Anggaran Tersedia',
            message: `Menambahkan tangga ${baseLvl.id}→${topLvl.id} melebihi pagu sebesar Rp ${Math.round(pick.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
      if (pick.downgraded) {
        newStair.material = pick.materialKey;
        budgetAlert = {
          type: 'warning',
          title: 'Auto-Limit Bahan Tangga',
          message: `Material tangga disesuaikan ke "${materials[pick.materialKey]?.name}" agar masuk batas anggaran.`,
        };
      }
    }

    _commitElements([...elements, newStair], `Tambah ${newStair.name}`, {
      levels: workingLevels,
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      budgetAlert,
      statusMessage: `${newStair.name} (${metrics.storyPlans.length} lantai, ${metrics.totalSteps} anak tangga) berhasil dipasang!`,
    });
  },
  togglePbrTextures: () =>
    set((state) => ({
      enablePbrTextures: !state.enablePbrTextures,
      statusMessage: !state.enablePbrTextures
        ? 'Tekstur Material PBR 3D Diaktifkan.'
        : 'Tekstur Material PBR 3D Dinonaktifkan (Mode Warna Polos).',
    })),

  applyPbrTextureToMaterial: (matKey, texturePatch) => {
    set((state) => {
      const existing = state.materials[matKey];
      if (!existing) return state;
      const nextMat = {
        ...existing,
        ...texturePatch,
        ...(texturePatch.swatchColor ? { color: texturePatch.swatchColor } : {}),
      };
      // Reset elemen yang memakai material ini agar langsung menampilkan tekstur PBR baru bila sebelumnya belum di-override khusus
      return {
        enablePbrTextures: true,
        materials: {
          ...state.materials,
          [matKey]: nextMat,
        },
        statusMessage: `Tekstur PBR 3D "${texturePatch.textureName || texturePatch.pbrTextureId || 'PBR'}" diterapkan pada material "${existing.name}"!`,
      };
    });
  },

  // --- v21.0 FINISHING PER-ELEMEN & MASSAL (ACI SEMEN, CAT WARNA, TEKSTUR PBR 3D) ---
  updateSelectedFinishBulk: (finishPatch, label = 'Ubah Finishing / Warna') => {
    const { selectedId, selectedIds, elements, _commitElements } = get();
    const activeIds = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (activeIds.length === 0) {
      set({ statusMessage: 'Pilih minimal 1 elemen terlebih dahulu untuk menerapkan Cat / Aci / Tekstur PBR.' });
      return;
    }

    const idSet = new Set(activeIds);
    const isCementOrPlaster = finishPatch?.finishMode === 'aci';
    let appliedCount = 0;
    let skippedCount = 0;
    const protectedForAci = new Set(['window', 'door', 'pool', 'glassWall', 'floor', 'roof', 'sengRoof', 'pvcPipe', 'pipe', 'duct', 'electricity', 'room', 'glbmodel']);
    const nextElements = elements.map((el) => {
      if (!idSet.has(el.id)) return el;
      const isGlassW = el.type === 'wall' && (el.wallStyle === 'glass' || el.material === 'glass' || el.isCurtainWall);
      if (isCementOrPlaster && (protectedForAci.has(el.type) || isGlassW)) {
        skippedCount += 1;
        return el;
      }
      appliedCount += 1;
      return { ...el, ...finishPatch };
    });
    if (appliedCount === 0) {
      set({ statusMessage: `${label} tidak berlaku untuk elemen yang dipilih (misal jendela/kaca/kolam).` });
      return;
    }
    _commitElements(nextElements, `${label} (${appliedCount} elemen)`, {
      enablePbrTextures: true,
      selectedId,
      selectedIds,
      statusMessage:
        skippedCount > 0
          ? `${label} diterapkan pada ${appliedCount} elemen (${skippedCount} elemen non-tembok dilewati otomatis).`
          : `${label} berhasil diterapkan pada ${appliedCount} elemen!`,
    });
  },

  registerCustomGlbAsset: (asset) => {
    set((state) => ({
      customGlbAssets: [asset, ...state.customGlbAssets.filter((a) => a.id !== asset.id)],
    }));
  },

  placeGlbSampleIntoScene: (asset) => {
    const { elements, levels, activeLevel, materials, families, budgetConfig, _commitElements } = get();
    const levelObj = levels.find((l) => l.id === activeLevel) || levels[0];
    const dims = [...(asset.defaultDimensions || [1.5, 1.2, 1.2])];
    const id = `el-glb-${Date.now().toString().slice(-4)}`;
    // Tempatkan di ruang tengah dengan sedikit offset agar tidak bertumpuk
    const offsetIdx = elements.filter((e) => e.type === 'glbmodel').length;
    const posX = (offsetIdx % 3 - 1) * 1.4;
    const posZ = Math.floor(offsetIdx / 3) * 1.4;

    const newEl = {
      id,
      type: 'glbmodel',
      name: asset.name,
      levelId: activeLevel,
      position: [posX, levelObj.elevation + dims[1] / 2, posZ],
      dimensions: dims,
      rotation: [0, 0, 0],
      material: 'concrete',
      glbUrl: asset.url,
      customGlbId: asset.customGlbId || '',
      modelFormat: asset.modelFormat || 'glb',
      glbSource: asset.source || 'Sample 3D GLB',
      previewColor: asset.previewColor || '#38bdf8',
      pricePerUnit: asset.pricePerUnit || 3500000,
      hostId: null,
    };

    if (budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const check = checkBudgetAllowance([...elements, newEl], levels, materials, families, budgetConfig);
      if (!check.allowed) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Sample 3D Diblokir — Melebihi Anggaran',
            message: `Menambahkan "${asset.name}" (Rp ${(asset.pricePerUnit || 0).toLocaleString('id-ID')}) melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements([...elements, newEl], `Pasang Sample 3D: ${asset.name}`, {
      selectedId: id,
      activeTool: 'select',
      statusMessage: `Model 3D "${asset.name}" (${asset.source}) ditambahkan ke ${levelObj.name}.`,
    });
  },
  setStatusMessage: (msg) => set({ statusMessage: msg }),

  updateSectionCut: (patch) =>
    set((state) => ({
      sectionCut: { ...state.sectionCut, ...patch },
    })),

  refreshClashes: () => {
    const { elements, ignoredClashKeys } = get();
    const clashes = runClashDetection(elements, 0.025, { ignoredClashKeys });
    set({
      clashes,
      activeBrowserTab: 'clashes',
      rightPanelCollapsed: false,
      clashBannerDismissed: false,
      statusMessage:
        clashes.length > 0
          ? `Clash Detection: ditemukan ${clashes.length} peringatan tabrakan — buka tab Clash untuk Auto-Fix atau Hapus Peringatan.`
          : 'Clash Detection: Tidak ada tabrakan (0 Clash).',
    });
  },

  // --- v20.0 VERIFIED CLASH-FREE AUTO-FIX + HAPUS PERINGATAN SAJA (ELEMEN & PROPERTI TETAP UTUH!) ---
  autoFixClash: (clashId) => {
    const { clashes, elements, levels, ignoredClashKeys, _commitElements } = get();
    const targetClash = clashes.find((c) => c.id === clashId);
    if (!targetClash) return;

    const solved = findClashFreePatchForElement(targetClash, elements, levels, { ignoredClashKeys });
    if (!solved) {
      set({ statusMessage: 'Objek tidak dapat direlokasi otomatis — gunakan tombol Hapus untuk menghapus peringatannya saja.' });
      return;
    }

    const nextElements = enforceRoofsAboveWalls(
      elements.map((el) => (el.id === solved.targetId ? { ...el, ...solved.patch } : el)),
      levels
    );
    const remaining = runClashDetection(nextElements, 0.025, { ignoredClashKeys }).length;

    _commitElements(nextElements, `Auto-Fix Clash: ${solved.actionLabel}`, {
      selectedId: solved.targetId,
      selectedIds: [solved.targetId],
      statusMessage:
        remaining === 0
          ? `Auto-Fix berhasil (${solved.actionLabel}) — Status kini 0 Clash!`
          : `Auto-Fix diterapkan pada ${solved.targetName} (${solved.actionLabel}). Sisa ${remaining} clash.`,
    });
  },

  autoFixAllClashes: () => {
    const { elements, levels, ignoredClashKeys, _commitElements } = get();
    const res = resolveAllClashesVerified(elements, levels, { ignoredClashKeys });

    if (res.fixedCount === 0) {
      set({ statusMessage: 'Tidak ada clash yang perlu diperbaiki (0 Clash).' });
      return;
    }

    const finalElements = enforceRoofsAboveWalls(res.elements, levels);
    const finalRemaining = runClashDetection(finalElements, 0.025, { ignoredClashKeys }).length;

    _commitElements(finalElements, `Auto-Fix Semua Clash (${res.fixedCount} perbaikan)`, {
      clashBannerDismissed: finalRemaining === 0,
      statusMessage:
        finalRemaining === 0
          ? `Semua clash berhasil diperbaiki otomatis (${res.fixedCount} aksi) — Status kini 0 Clash (Bebas Tabrakan)!`
          : `${res.fixedCount} clash diperbaiki, tersisa ${finalRemaining} peringatan — klik Hapus untuk menghilangkan peringatannya saja.`,
    });
  },

  dismissClashWarning: (clashId) => {
    const { clashes, elements, ignoredClashKeys } = get();
    const targetClash = clashes.find((c) => c.id === clashId);
    if (!targetClash) return;

    const pairKey = targetClash.pairKey || getClashPairKey(targetClash.elementAId, targetClash.elementBId);
    const nextIgnored = ignoredClashKeys.includes(pairKey) ? ignoredClashKeys : [...ignoredClashKeys, pairKey];
    const nextClashes = runClashDetection(elements, 0.025, { ignoredClashKeys: nextIgnored });

    set({
      ignoredClashKeys: nextIgnored,
      clashes: nextClashes,
      clashBannerDismissed: nextClashes.length === 0 ? true : get().clashBannerDismissed,
      statusMessage: `Peringatan clash "${targetClash.elementAName} × ${targetClash.elementBName}" dihapus (elemen & properti tetap utuh).`,
    });
    saveProjectAutoBackup(get());
  },

  restoreDismissedClashes: () => {
    const { elements } = get();
    const nextClashes = runClashDetection(elements, 0.025, { ignoredClashKeys: [] });
    set({
      ignoredClashKeys: [],
      clashes: nextClashes,
      clashBannerDismissed: false,
      statusMessage: `Semua peringatan clash dipulihkan (${nextClashes.length} peringatan aktif).`,
    });
    saveProjectAutoBackup(get());
  },

  // --- v14.0 TOGGLE 7 OBJEK TAMBAHAN ATAP (DORMER, SKYLIGHT, CHIMNEY, SOLAR, CUPOLA, GUTTER, CLERESTORY) ---
  toggleRoofAddon: (roofId, addonKey) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const roof = elements.find((e) => e.id === roofId && e.type === 'roof');
    if (!roof) return;

    const currentAddons = roof.roofAddons || {};
    const nextVal = !currentAddons[addonKey];
    const nextElements = elements.map((el) =>
      el.id === roofId
        ? {
            ...el,
            roofAddons: {
              ...currentAddons,
              [addonKey]: nextVal,
            },
          }
        : el
    );

    if (nextVal && budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Aksesori Atap Diblokir — Melebihi Pagu Anggaran',
            message: `Menambahkan objek atap "${addonKey}" melebihi pagu sebesar Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
    }

    _commitElements(
      nextElements,
      `${nextVal ? 'Tambah' : 'Hapus'} Aksesori Atap (${addonKey}) pada ${roof.name}`,
      {
        statusMessage: `Objek atap "${addonKey}" ${nextVal ? 'ditambahkan' : 'dihapus'} & RAB disinkronkan.`,
      }
    );
  },

  // --- CUSTOM ROOF ALIGNMENT ---
  autoAlignRoofToWalls: (targetRoofId = null, customOpts = {}) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const existingRoof = targetRoofId
      ? elements.find((e) => e.id === targetRoofId && e.type === 'roof')
      : elements.find((e) => e.type === 'roof');

    const opts = {
      roofStyle: customOpts.roofStyle || existingRoof?.roofStyle || 'hip',
      pitchDeg: customOpts.pitchDeg ?? existingRoof?.pitchDeg ?? 28,
      overhang: customOpts.overhang ?? existingRoof?.overhang ?? 0.6,
      ridgeAxis: customOpts.ridgeAxis || existingRoof?.ridgeAxis,
    };

    const aligned = computeAlignedRoofFromWalls(elements, opts);
    if (!aligned) {
      set({ statusMessage: 'Tidak ada Dinding untuk menyelaraskan atap.' });
      return;
    }

    let nextElements;
    let selectedId;

    if (existingRoof) {
      nextElements = elements.map((el) =>
        el.id === existingRoof.id
          ? {
              ...el,
              position: aligned.position,
              dimensions: aligned.dimensions,
              rotation: aligned.rotation,
              roofStyle: aligned.roofStyle,
              pitchDeg: aligned.pitchDeg,
              overhang: aligned.overhang,
              ridgeAxis: aligned.ridgeAxis,
            }
          : el
      );
      selectedId = existingRoof.id;
    } else {
      const roofLvl = levels[1]?.id || levels[0].id;
      const newId = `el-roof-${Date.now().toString().slice(-4)}`;
      const candidateRoof = {
        id: newId,
        type: 'roof',
        name: `Atap ${aligned.roofStyle.toUpperCase()} Aligned`,
        levelId: roofLvl,
        position: aligned.position,
        dimensions: aligned.dimensions,
        rotation: aligned.rotation,
        material: 'roofTile',
        roofStyle: aligned.roofStyle,
        pitchDeg: aligned.pitchDeg,
        overhang: aligned.overhang,
        ridgeAxis: aligned.ridgeAxis,
        hostId: null,
      };

      const pick = pickAffordableMaterial(candidateRoof, elements, levels, materials, families, budgetConfig);
      if (!pick.fitsBudget && budgetConfig.strictLock) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Batas Anggaran Tercapai',
            message: `Penambahan atap melebihi pagu anggaran sebesar Rp ${Math.round(pick.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
      candidateRoof.material = pick.materialKey;
      nextElements = [...elements, candidateRoof];
      selectedId = newId;
    }

    const check = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
    if (!check.allowed && budgetConfig.strictLock && existingRoof) {
      set({
        budgetAlert: {
          type: 'error',
          title: 'Dimensi Atap Melebihi Pagu',
          message: `Perubahan dimensi atap melebihi sisa anggaran sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
        },
      });
      return;
    }

    _commitElements(nextElements, `Auto-Align Atap (${aligned.alignedAngleDeg}°)`, {
      selectedId,
      statusMessage: `Atap diselaraskan mengikuti sudut dinding (${aligned.alignedAngleDeg}°, ${aligned.dimensions[0]}m × ${aligned.dimensions[2]}m).`,
    });
  },

  updateRoofParams: (roofId, patch) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const target = elements.find((e) => e.id === roofId);
    if (!target) return;

    const nextStyle = patch.roofStyle ?? target.roofStyle ?? 'hip';
    const nextPitch = patch.pitchDeg ?? target.pitchDeg ?? 28;
    const nextOverhang = patch.overhang ?? target.overhang ?? 0.6;
    const nextRidge = patch.ridgeAxis ?? target.ridgeAxis ?? (target.dimensions[0] >= target.dimensions[2] ? 'x' : 'z');

    const [w, oldH, d] = target.dimensions;
    const newH = Number(computeRoofHeightFromPitch(w, d, nextPitch, nextStyle, nextRidge).toFixed(2));
    const minWallTop = getMinimumRoofBaseElevation(target, elements, target.levelId, levels);
    const baseBottomY = Math.max(target.position[1] - oldH / 2, minWallTop);
    const nextPos = [target.position[0], Number((baseBottomY + newH / 2 + 0.005).toFixed(3)), target.position[2]];

    const nextElements = elements.map((el) =>
      el.id === roofId
        ? {
            ...el,
            roofStyle: nextStyle,
            pitchDeg: nextPitch,
            overhang: nextOverhang,
            ridgeAxis: nextRidge,
            dimensions: [w, newH, d],
            position: nextPos,
            ridgeHeightStart: nextStyle === 'gable' || nextStyle === 'hip' ? newH : undefined,
            ridgeHeightEnd: nextStyle === 'gable' || nextStyle === 'hip' ? newH : undefined,
            valleyExtendStart: nextStyle === 'gable' ? el.valleyExtendStart : 0,
            valleyExtendEnd: nextStyle === 'gable' ? el.valleyExtendEnd : 0,
          }
        : el
    );

    const check = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
    if (!check.allowed && budgetConfig.strictLock) {
      set({
        budgetAlert: {
          type: 'error',
          title: 'Perubahan Atap Melebihi Pagu Anggaran',
          message: `Kenaikan volume atap melebihi batas anggaran sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
        },
      });
      return;
    }

    _commitElements(nextElements, `Ubah Parameter Atap (${nextStyle.toUpperCase()}, ${nextPitch}°)`);
  },

  saveCustomFamily: (familyDef) => {
    const { families, elements, _syncOut } = get();
    const exists = families.some((f) => f.id === familyDef.id);
    const nextFamilies = exists
      ? families.map((f) => (f.id === familyDef.id ? familyDef : f))
      : [...families, familyDef];
    set({
      families: nextFamilies,
      activeFamilyId: familyDef.id,
      editingPropertyId: familyDef.id,
      statusMessage: `Property Custom "${familyDef.name}" tersimpan dan siap dipasang di 3D & 2D.`,
    });
    _syncOut(elements, nextFamilies);
    saveProjectAutoBackup(get());
  },

  deleteCustomFamily: (familyId) => {
    const { families, activeFamilyId, elements, _syncOut } = get();
    if (families.length <= 1) return;
    const target = families.find((f) => f.id === familyId);
    const nextFamilies = families.filter((f) => f.id !== familyId);
    set({
      families: nextFamilies,
      activeFamilyId: activeFamilyId === familyId ? nextFamilies[0].id : activeFamilyId,
      statusMessage: `Property "${target?.name || familyId}" dihapus dari daftar Property Custom.`,
    });
    _syncOut(elements, nextFamilies);
    saveProjectAutoBackup(get());
  },

  placeCustomPropertyNow: (familyId) => {
    const { families, levels, activeLevel, elements, _commitElements } = get();
    const fam = families.find((f) => f.id === familyId);
    if (!fam) return;
    const lvlObj = levels.find((l) => l.id === activeLevel) || levels[0] || { id: 'L1', elevation: 0 };
    const dims = [...(fam.defaultDimensions || [1.5, 1.5, 0.8])];
    const existingCount = elements.filter((e) => e.type === 'family').length;
    const id = `el-fam-${Date.now().toString().slice(-4)}-${existingCount + 1}`;
    const offsetStep = (existingCount % 4) * 0.6;
    const newEl = {
      id,
      type: 'family',
      familyId: fam.id,
      name: `${fam.name} (${existingCount + 1})`,
      levelId: lvlObj.id,
      position: [Number(offsetStep.toFixed(2)), Number(((lvlObj.elevation ?? 0) + dims[1] / 2).toFixed(3)), Number(offsetStep.toFixed(2))],
      dimensions: dims,
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    };
    _commitElements([...elements, newEl], `Pasang Property: ${fam.name}`, {
      activeFamilyId: fam.id,
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      statusMessage: `Property "${fam.name}" dipasang ke ${lvlObj.name}! Geser/putar di 3D atau 2D untuk penempatan detail.`,
    });
  },

  addElementAtPoint: (point) => {
    const {
      activeTool,
      activeLevel,
      activeFamilyId,
      families,
      levels,
      elements,
      materials,
      budgetConfig,
      recordMeasurePoint,
      _commitElements,
    } = get();

    if (activeTool === 'select') return;
    if (activeTool === 'measure') {
      recordMeasurePoint(point);
      return;
    }
    if (activeTool === 'moulding') {
      get().handleMouldingChainClick(point);
      return;
    }
    if (activeTool === 'electricity') {
      const eMeta = getElectricityMeta(get().activeElectricityItem);
      if (eMeta.defaultHost === 'ceiling') {
        // Lampu plafon (Neon TL / LED Batten / Cove / T-Dus) otomatis menempel rata di bawah Plafon lantai aktif!
        const lvlCeil = elements.find((e) => e.type === 'ceiling' && e.levelId === activeLevel) || null;
        get().placePropertyOnCeiling(lvlCeil, point);
        return;
      }
      const levelWalls = elements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
      let nearestWall = null;
      let bestDist = 1.8;
      for (const w of levelWalls) {
        const info = getWallEndpoints2D(w);
        const vx = point.x - info.center.x;
        const vz = point.z - info.center.z;
        const t = Math.max(-info.length / 2, Math.min(info.length / 2, vx * info.dir.x + vz * info.dir.z));
        const px = info.center.x + info.dir.x * t;
        const pz = info.center.z + info.dir.z * t;
        const dist = Math.hypot(point.x - px, point.z - pz);
        if (dist < bestDist) { bestDist = dist; nearestWall = w; }
      }
      if (nearestWall) {
        get().placePropertyOnWall(nearestWall, point);
      } else {
        set({ statusMessage: `Klik pada permukaan Dinding untuk memasang ${eMeta.shortName}.` });
      }
      return;
    }

    if (activeTool === 'pvcPipe') {
      const levelWalls = elements.filter((e) => e.type === 'wall' && e.levelId === activeLevel);
      let nearestWall = null;
      let bestDist = 1.6;
      for (const w of levelWalls) {
        const info = getWallEndpoints2D(w);
        const vx = point.x - info.center.x;
        const vz = point.z - info.center.z;
        const t = Math.max(-info.length / 2, Math.min(info.length / 2, vx * info.dir.x + vz * info.dir.z));
        const px = info.center.x + info.dir.x * t;
        const pz = info.center.z + info.dir.z * t;
        const dist = Math.hypot(point.x - px, point.z - pz);
        if (dist < bestDist) {
          bestDist = dist;
          nearestWall = w;
        }
      }
      if (nearestWall) {
        get().placePropertyOnWall(nearestWall, point);
      } else {
        set({
          statusMessage:
            activeTool === 'electricity'
              ? 'Klik langsung pada objek Dinding agar lampu/MCB/saklar ELECTRICITY menempel rata di tembok!'
              : 'Klik langsung pada objek Dinding agar pipa peralon PVC menempel rata di tembok!',
        });
      }
      return;
    }
    if (activeTool === 'door' || activeTool === 'window') {
      set({ statusMessage: 'Klik langsung pada objek Dinding untuk menempatkan Pintu/Jendela berlubang otomatis.' });
      return;
    }

    const levelObj = levels.find((l) => l.id === activeLevel) || levels[0];
    const baseY = levelObj.elevation;
    const id = `el-${activeTool}-${Date.now().toString().slice(-4)}`;
    const snapX = Math.round(point.x * 2) / 2;
    const snapZ = Math.round(point.z * 2) / 2;

    if (activeTool === 'sengRoof') {
      const sm = get().activeSengStyle || 'spandek_gelombang_5';
      const sMeta = getSengRoofMeta(sm);
      const roomRoof = computeRoomRoofAtPoint(point, elements, activeLevel, levels, {
        overhang: 0.5,
        pitchDeg: 20,
        roofStyle: 'gable',
      });
      const dims = roomRoof?.dimensions || [6.0, 1.25, 5.0];
      const pos = roomRoof?.position || [snapX, Number((baseY + 3.5 + dims[1] / 2).toFixed(3)), snapZ];
      const rot = roomRoof?.rotation || [0, 0, 0];
      const newSengRoof = {
        id: `el-roof-seng-${Date.now().toString().slice(-4)}`,
        type: 'roof',
        roofCoveringType: 'seng',
        sengStyle: sMeta.id,
        sengSlopeMode: 'gable',
        waveScale: 1.0,
        roofStyle: 'gable',
        pitchDeg: 20,
        overhang: 0.5,
        ridgeAxis: dims[0] >= dims[2] ? 'x' : 'z',
        name: `Atap ${sMeta.shortName} (${dims[0]}×${dims[2]}m)`,
        levelId: activeLevel,
        position: pos,
        dimensions: dims,
        rotation: rot,
        customColor: sMeta.defaultColor,
        material: 'roofTile',
        hostId: null,
      };
      _commitElements([...elements, newSengRoof], `Pasang Atap ${sMeta.shortName}`, {
        selectedId: newSengRoof.id,
        selectedIds: [newSengRoof.id],
        activeTool: 'select',
        statusMessage: `Atap ${sMeta.name} terpasang tepat di atas dinding dengan gelombang 3D asli!`,
      });
      return;
    }

    let newEl;
    let roofDetectedInfo = null;
    if (activeTool === 'roof') {
      roofDetectedInfo = computeRoomRoofAtPoint(point, elements, activeLevel, levels, {
        overhang: 0.5,
        pitchDeg: 28,
        roofStyle: 'hip',
      });
      newEl = {
        id,
        type: 'roof',
        name: roofDetectedInfo.detectedRoom
          ? `Atap ${roofDetectedInfo.sourceLabel} (${elements.filter((e) => e.type === 'roof').length + 1})`
          : `Atap Limas (${elements.filter((e) => e.type === 'roof').length + 1})`,
        levelId: activeLevel,
        position: roofDetectedInfo.position,
        dimensions: roofDetectedInfo.dimensions,
        rotation: roofDetectedInfo.rotation,
        corners: roofDetectedInfo.corners || null,
        material: 'roofTile',
        roofStyle: roofDetectedInfo.roofStyle,
        pitchDeg: roofDetectedInfo.pitchDeg,
        overhang: roofDetectedInfo.overhang,
        ridgeAxis: roofDetectedInfo.ridgeAxis,
        hostId: null,
      };

      // v13.0: Jika menaruh atap di ruangan baru yang menempel dengan atap utama, otomatis satukan Cross-Gable!
      const adjacentMainRoof = findAdjacentMainRoof(newEl, elements);
      if (adjacentMainRoof) {
        const cg = computeCrossGableConnection(newEl, adjacentMainRoof, elements, levels);
        if (cg.ok) {
          newEl = {
            ...newEl,
            ...cg.patch,
            name: `Atap Sambung Cross-Gable (${elements.filter((e) => e.type === 'roof').length + 1})`,
            material: adjacentMainRoof.material || newEl.material,
          };
          roofDetectedInfo = {
            ...roofDetectedInfo,
            ...cg.patch,
            sourceLabel: `Cross-Gable menyatu dengan ${adjacentMainRoof.name}`,
          };
        }
      }
    } else if (activeTool === 'ceiling') {
      const detectedCeil = detectRoomCeilingAtPoint(point, elements, activeLevel, levels, 0.12);
      newEl = {
        id,
        type: 'ceiling',
        name: detectedCeil.detectedRoom
          ? `Plafon Penutup ${detectedCeil.sourceLabel} (${elements.filter((e) => e.type === 'ceiling').length + 1})`
          : `Plafon Penutup (${elements.filter((e) => e.type === 'ceiling').length + 1})`,
        levelId: activeLevel,
        position: detectedCeil.position,
        dimensions: detectedCeil.dimensions,
        rotation: detectedCeil.rotation,
        corners: null,
        material: 'ceiling_gypsum',
        ceilingStyle: 'drop_led',
        hasDownlights: true,
        hasCornice: true,
        hasCoveLed: true,
        hostId: null,
      };
    } else if (activeTool === 'floor') {
      const detectedFl = detectRoomFloorAtPoint(point, elements, activeLevel, levels, false);
      newEl = {
        id,
        type: 'floor',
        name: detectedFl?.detectedRoom
          ? `Pelat Lantai ${detectedFl.sourceLabel} (${elements.filter((e) => e.type === 'floor').length + 1})`
          : `Pelat Lantai (${elements.filter((e) => e.type === 'floor').length + 1})`,
        levelId: activeLevel,
        position: detectedFl ? detectedFl.position : [snapX, baseY - 0.1, snapZ],
        dimensions: detectedFl ? detectedFl.dimensions : [5.0, 0.2, 5.0],
        rotation: detectedFl ? detectedFl.rotation : [0, 0, 0],
        corners: null,
        material: 'concrete',
        hostId: null,
      };
    } else if (activeTool === 'stair') {
      let workingLevels = [...levels];
      if (workingLevels.length < 2) {
        const baseE = workingLevels[0]?.elevation ?? 0;
        workingLevels.push({ id: 'L2', name: 'Level 2 - Lantai 2', elevation: baseE + 3.5 });
        set({ levels: workingLevels });
      }
      const sorted = getSortedLevels(workingLevels);
      let baseIdx = sorted.findIndex((l) => l.id === activeLevel);
      if (baseIdx < 0) baseIdx = 0;
      let topIdx = baseIdx + 1;
      if (topIdx >= sorted.length) {
        topIdx = sorted.length - 1;
        baseIdx = Math.max(0, topIdx - 1);
      }
      const bLvl = sorted[baseIdx];
      const tLvl = sorted[topIdx];
      const styleChoice = get().activeStairStyle || 'u_shape';
      const draftStair = {
        id,
        type: 'stair',
        stairStyle: styleChoice,
        baseLevelId: bLvl.id,
        topLevelId: tLvl.id,
        stairWidth: styleChoice === 'straight' ? 1.2 : 1.05,
        treadDepth: 0.28,
        maxRiserHeight: 0.18,
        hasRailing: true,
        hasLed: styleChoice === 'curved_modern',
        autoVoidCutout: true,
        voidMargin: 0.08,
        hasVoidRailing: true,
        voidRailingStyle: 'glass_steel',
        voidRailingHeight: 1.0,
        voidExitSide: 'auto',
        flipDirection: false,
        material: 'stair_concrete',
        rotation: [0, 0, 0],
        hostId: null,
      };
      const m = computeStairMetrics(draftStair, workingLevels);
      const stMeta = STAIR_STYLES_META.find((s) => s.id === m.style);
      newEl = {
        ...draftStair,
        stairStyle: m.style,
        levelId: bLvl.id,
        name: `Tangga ${stMeta?.shortName || 'Bentuk-U'} (${bLvl.id}→${tLvl.id})`,
        position: [snapX, m.centerY, snapZ],
        dimensions: m.dimensions,
      };
    } else if (activeTool === 'family') {
      const fam = families.find((f) => f.id === activeFamilyId) || families[0];
      const dims = [...fam.defaultDimensions];
      newEl = {
        id,
        type: 'family',
        familyId: fam.id,
        name: `${fam.name} (${elements.length + 1})`,
        levelId: activeLevel,
        position: [snapX, baseY + dims[1] / 2, snapZ],
        dimensions: dims,
        rotation: [0, 0, 0],
        material: 'concrete',
        hostId: null,
      };
    } else {
      const presets = {
        wall: {
          name: `Dinding (${elements.length + 1})`,
          dimensions: [4.0, 3.5, 0.2],
          yOffset: 1.75,
          material: 'brick',
          extra: {
            finishMode: 'paint',
            customColor: '#f5f2ea',
            paintSheen: 'matte',
            pbrTextureId: 'cat_tembok',
          },
        },
        column: { name: `Kolom Struktur (${elements.length + 1})`, dimensions: [0.35, 3.5, 0.35], yOffset: 1.75, material: 'concrete' },
        beam: { name: `Balok Struktur (${elements.length + 1})`, dimensions: [4.5, 0.35, 0.25], yOffset: 3.3, material: 'concrete' },
        foundation: { name: `Pondasi Tapak (${elements.length + 1})`, dimensions: [1.2, 0.4, 1.2], yOffset: -0.5, material: 'concrete' },
        floor: { name: `Pelat Lantai (${elements.length + 1})`, dimensions: [5.0, 0.2, 5.0], yOffset: -0.1, material: 'concrete' },
        ceiling: { name: `Plafon (${elements.length + 1})`, dimensions: [5.0, 0.08, 5.0], yOffset: 3.1, material: 'ceiling_gypsum' },
        room: { name: `Ruangan (${elements.length + 1})`, dimensions: [4.0, 0.05, 3.5], yOffset: 0.04, material: 'room_granite' },
        roof: {
          name: `Atap Limas (${elements.length + 1})`,
          dimensions: [6.0, 1.6, 5.0],
          yOffset: 0.8,
          material: 'roofTile',
          extra: { roofStyle: 'hip', pitchDeg: 28, overhang: 0.6, ridgeAxis: 'x' },
        },
        pipe: { name: `Pipa MEP (${elements.length + 1})`, dimensions: [4.0, 0.16, 0.16], yOffset: 2.8, material: 'pvcPipe' },
        duct: { name: `Duct HVAC (${elements.length + 1})`, dimensions: [4.0, 0.35, 0.45], yOffset: 3.0, material: 'steelDuct' },
      };

      const spec = presets[activeTool];
      if (!spec) return;

      newEl = {
        id,
        type: activeTool,
        name: spec.name,
        levelId: activeLevel,
        position: [snapX, baseY + spec.yOffset, snapZ],
        dimensions: spec.dimensions,
        rotation: [0, 0, 0],
        material: spec.material,
        hostId: null,
        ...(spec.extra || {}),
      };
    }

    let budgetAlert = null;
    if (budgetConfig.mode === 'capped') {
      if (newEl.type === 'family') {
        const check = checkBudgetAllowance([...elements, newEl], levels, materials, families, budgetConfig);
        if (!check.allowed && budgetConfig.strictLock) {
          set({
            budgetAlert: {
              type: 'error',
              title: 'Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((pick.excess || 0) / 1000000) * 1000000),
              message: `Menambahkan "${newEl.name}" melebihi pagu sebesar Rp ${Math.round(check.excess).toLocaleString('id-ID')}.`,
            },
          });
          return;
        }
      } else {
        const pick = pickAffordableMaterial(newEl, elements, levels, materials, families, budgetConfig);
        if (!pick.fitsBudget && budgetConfig.strictLock) {
          set({
            budgetAlert: {
              type: 'error',
              title: 'Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((pick.excess || 0) / 1000000) * 1000000),
              message: `Bahkan dengan material termurah (${materials[pick.materialKey]?.name}), penambahan "${newEl.name}" melebihi pagu Rp ${Math.round(pick.excess).toLocaleString('id-ID')}.`,
            },
          });
          return;
        }
        if (pick.downgraded) {
          newEl.material = pick.materialKey;
          budgetAlert = {
            type: 'warning',
            title: 'Auto-Limit Bahan Diterapkan',
            message: `Material "${newEl.name}" otomatis disesuaikan ke "${materials[pick.materialKey]?.name}" agar masuk batas anggaran.`,
          };
        }
      }
    }

    let finalAddElements = [...elements, newEl];
    let roomAutoFloorNote = '';

    // Jika pengguna menambahkan Zona Ruangan (Room) di ruang kosong tanpa pelat lantai -> tambahkan Pelat Lantai Dasar otomatis!
    if (newEl.type === 'room' && !hasFloorCoveringPoint(newEl.position[0], newEl.position[2], elements, activeLevel)) {
      const autoRoomFloorSpec = {
        position: [newEl.position[0], Number((baseY - 0.1).toFixed(3)), newEl.position[2]],
        dimensions: [newEl.dimensions[0], 0.2, newEl.dimensions[2]],
        rotation: [...newEl.rotation],
        corners: null,
      };
      const { nextElements: withRoomFl, addedFloors } = get()._appendAutoFloorsIfNeeded(
        finalAddElements,
        [autoRoomFloorSpec],
        activeLevel
      );
      finalAddElements = withRoomFl;
      if (addedFloors.length > 0) {
        roomAutoFloorNote = ' + Pelat Lantai Dasar otomatis ditambahkan!';
      }
    }

    _commitElements(finalAddElements, `Tambah ${newEl.name}`, {
      selectedId: id,
      selectedIds: [id],
      activeTool: 'select',
      roofPreview: null,
      floorPreview: null,
      ceilingPreview: null,
      budgetAlert,
      statusMessage: roofDetectedInfo
        ? `${newEl.name} (${roofDetectedInfo.dimensions[0]}m × ${roofDetectedInfo.dimensions[2]}m) dipasang di atas tembok (+${roofDetectedInfo.wallTopY}m).`
        : `${newEl.name} ditambahkan pada ${levelObj.name}.${roomAutoFloorNote}`,
    });
  },

  addHostedOpeningToWall: (wallElement, worldPoint) => {
    const { activeTool, activeDoorStyle, activeWindowStyle, elements, levels, materials, families, budgetConfig, _commitElements } = get();
    if (activeTool !== 'door' && activeTool !== 'window') return;

    const dx = worldPoint.x - wallElement.position[0];
    const dz = worldPoint.z - wallElement.position[2];
    const rotY = wallElement.rotation?.[1] || 0;
    const localX = dx * Math.cos(rotY) - dz * Math.sin(rotY);

    const wallW = wallElement.dimensions[0];
    const wallD = wallElement.dimensions[2];
    const isDoor = activeTool === 'door';
    const styleList = isDoor ? DOOR_3D_STYLES : WINDOW_3D_STYLES;
    const activeStyleId = isDoor ? activeDoorStyle : activeWindowStyle;
    const styleSpec = styleList.find((s) => s.id === activeStyleId);
    const ow = Math.min(wallW - 0.25, styleSpec ? styleSpec.defaultDimensions[0] : isDoor ? 1.0 : 1.5);
    const oh = styleSpec ? styleSpec.defaultDimensions[1] : isDoor ? 2.15 : 1.35;
    const hostCurvedRadius = isCurvedWall(wallElement) ? getWallCurveParams(wallElement).radius : null;
    const maxOffset = Math.max(0, wallW / 2 - ow / 2 - 0.1);
    const clampedOffset = Math.max(-maxOffset, Math.min(maxOffset, Math.round(localX * 4) / 4));

    const id = `el-${activeTool}-${Date.now().toString().slice(-4)}`;
    const newOpening = {
      id,
      type: activeTool,
      name: isDoor ? `Pintu (${elements.length + 1})` : `Jendela (${elements.length + 1})`,
      levelId: wallElement.levelId,
      position: [...wallElement.position],
      dimensions: [ow, oh, wallD + 0.04],
      rotation: [...wallElement.rotation],
      material: isDoor ? 'wood' : 'glass',
      hostId: wallElement.id,
      offsetAlongWall: clampedOffset,
      sillHeight: isDoor ? 0 : activeWindowStyle === 'louver' ? 1.9 : 0.95,
      ...(isDoor ? { doorStyle: activeDoorStyle } : { windowStyle: activeWindowStyle }),
      ...(hostCurvedRadius ? { openingRadius: hostCurvedRadius } : {}),
    };

    let budgetAlert = null;
    if (budgetConfig.mode === 'capped') {
      const pick = pickAffordableMaterial(newOpening, elements, levels, materials, families, budgetConfig);
      if (!pick.fitsBudget && budgetConfig.strictLock) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Diblokir — Melebihi Anggaran Tersedia',
            neededAmount: Math.max(1000000, Math.ceil((pick.excess || 0) / 1000000) * 1000000),
            message: `Pemasangan "${newOpening.name}" melebihi pagu sebesar Rp ${Math.round(pick.excess).toLocaleString('id-ID')}.`,
          },
        });
        return;
      }
      if (pick.downgraded) {
        newOpening.material = pick.materialKey;
        budgetAlert = {
          type: 'warning',
          title: 'Auto-Limit Bahan Bukaan',
          message: `Spesifikasi "${newOpening.name}" otomatis diturunkan ke "${materials[pick.materialKey]?.name}".`,
        };
      }
    }

    _commitElements([...elements, newOpening], `Pasang ${newOpening.name} di ${wallElement.name}`, {
      selectedId: id,
      activeTool: 'select',
      budgetAlert,
      statusMessage: `${newOpening.name} terpasang & melubangi ${wallElement.name}.`,
    });
  },

  updateElement: (id, patch) => {
    const { elements, levels, materials, families, budgetConfig, _commitElements } = get();
    const target = elements.find((e) => e.id === id);
    if (!target) return;

    const nextElements = elements.map((el) => {
      if (el.id !== id) return el;
      const updated = { ...el, ...patch };
      // Jika pengguna mengetik dimensi W/D manual di Properties pada atap berkustom sudut, reset ke persegi baru
      if ((el.type === 'roof' || el.type === 'floor' || el.type === 'ceiling' || el.type === 'room') && patch.dimensions && patch.corners === undefined && el.corners) {
        updated.corners = null;
      }
      // Saat GLB diputar atau diubah ukurannya dekat tembok/sudut, jaga tetap mepet tanpa menembus dinding
      if (el.type === 'glbmodel' && (patch.rotation !== undefined || patch.dimensions !== undefined)) {
        const antiOverlap = resolveGlbWallMagnet(updated, elements, {
          magnetSnapRange: 0,
          disableMagnet: true,
        });
        if (antiOverlap) {
          updated.position = antiOverlap.position;
        }
      }
      return updated;
    });

    const affectsCost = patch.dimensions !== undefined || patch.material !== undefined || patch.familyId !== undefined;
    if (affectsCost && budgetConfig.mode === 'capped' && budgetConfig.strictLock) {
      const beforeCheck = checkBudgetAllowance(elements, levels, materials, families, budgetConfig);
      const afterCheck = checkBudgetAllowance(nextElements, levels, materials, families, budgetConfig);
      if (!afterCheck.allowed && afterCheck.projectedTotal > beforeCheck.projectedTotal + 1) {
        set({
          budgetAlert: {
            type: 'error',
            title: 'Perubahan Dibatasi oleh Pagu Anggaran',
            message: `Perubahan ini membuat total RAB menjadi Rp ${Math.round(afterCheck.projectedTotal).toLocaleString('id-ID')} (melebihi pagu Rp ${Math.round(afterCheck.excess).toLocaleString('id-ID')}).`,
          },
        });
        return;
      }
    }

    const changeDesc =
      patch.material !== undefined
        ? `Ganti Material ${target.name}`
        : patch.dimensions !== undefined
        ? `Ubah Dimensi ${target.name}`
        : patch.position !== undefined
        ? `Geser Posisi ${target.name}`
        : patch.rotation !== undefined
        ? `Putar Sudut ${target.name}`
        : `Edit ${target.name}`;

    _commitElements(nextElements, changeDesc);
  },

  deleteElement: (id) => {
    const { elements, selectedId, _commitElements } = get();
    const target = elements.find((e) => e.id === id);
    if (!target) return;
    const nextElements = elements.filter((el) => el.id !== id && el.hostId !== id);
    const nextSelIds = get().selectedIds.filter((x) => x !== id);
    _commitElements(nextElements, `Hapus ${target.name}`, {
      selectedIds: nextSelIds,
      selectedId: selectedId === id ? (nextSelIds[nextSelIds.length - 1] || null) : selectedId,
      draggingWall: null,
      draggingRoofHandle: null,
      alignGuides: [],
      statusMessage: `${target.name} dihapus & RAB diperbarui.`,
    });
  },

  importElementsBatch: (newElements, replaceAll = false) => {
    const { elements, _commitElements } = get();
    const nextElements = replaceAll ? newElements : [...elements, ...newElements];
    _commitElements(nextElements, `Impor ${newElements.length} Elemen`, {
      selectedId: null,
      selectedIds: [],
      statusMessage: `${newElements.length} elemen berhasil diimpor.`,
    });
  },

  // === v37.0 COMMERCIAL B2B ACTIONS ===
  setLicenseInfo: (info) =>
    set({
      licenseInfo: info || null,
      companyName: info?.companyName || '3D-PR4Y Commercial BIM Studio',
    }),

  setCommercialModal: (modalKey, isOpen) =>
    set((s) => ({
      commercialModals: { ...(s.commercialModals || {}), [modalKey]: Boolean(isOpen) },
    })),

  setGraphicsQuality: (quality) =>
    set({
      graphicsQuality: ['low', 'medium', 'high'].includes(quality) ? quality : 'medium',
      statusMessage: 'Kualitas grafis diubah ke mode ' + String(quality).toUpperCase() + '.',
    }),

  updateSunPath: (patch) =>
    set((s) => ({
      sunPath: { ...(s.sunPath || { enabled: false, hour: 12, northDeg: 0 }), ...patch },
    })),

  setWalkthroughActive: (active) =>
    set({
      walkthroughActive: Boolean(active),
      statusMessage: active
        ? 'Mode Walkthrough AKTIF (Mata 1.65m): Gunakan W/A/S/D atau Panah & Drag 360°.'
        : 'Kembali ke mode OrbitControls normal.',
    }),

  focusCameraOnPoint: (point) =>
    set({
      cameraFocusTarget: { point: [...point], ts: Date.now() },
    }),

  // v38.0 Lifted Viewport Overlays, Camera Scenes & Agentic AI Controls
  setShowRccOverlay: (v) => set({ showRccOverlay: Boolean(v) }),
  toggleRccOverlay: () => set((s) => ({ showRccOverlay: !s.showRccOverlay })),
  setShowConduitXray: (v) => set({ showConduitXray: Boolean(v) }),
  toggleConduitXray: () => set((s) => ({ showConduitXray: !s.showConduitXray })),
  setLineArtMode: (v) =>
    set({
      lineArtMode: Boolean(v),
      visualStyle: v ? 'hiddenLine' : 'realistic',
    }),
  toggleLineArtMode: () =>
    set((s) => {
      const next = !s.lineArtMode;
      return { lineArtMode: next, visualStyle: next ? 'hiddenLine' : 'realistic' };
    }),
  setUndergroundView: (v) => set({ undergroundView: Boolean(v) }),
  toggleUndergroundView: () => set((s) => ({ undergroundView: !s.undergroundView })),
  addCameraScene: (entry) =>
    set((s) => ({
      cameraScenes: [...(s.cameraScenes || []).slice(-7), entry],
      statusMessage: `${entry.name} tersimpan.`,
    })),
  deleteCameraScene: (id) =>
    set((s) => ({
      cameraScenes: (s.cameraScenes || []).filter((sc) => sc.id !== id),
    })),
  requestCameraJump: (payload) =>
    set({
      pendingCameraJump: payload ? { ...payload, ts: Date.now() } : null,
    }),
  clearPendingCameraJump: () => set({ pendingCameraJump: null }),
  setSunPath: (next) =>
    set((s) => ({
      sunPath: { ...(s.sunPath || { enabled: false, hour: 12, northDeg: 0 }), ...(next || {}) },
    })),
  setProjectDna: (dna) => set({ projectDna: dna || null }),
  setAiBuildingCodeId: (codeId) => set({ aiBuildingCodeId: String(codeId || 'ID_SNI') }),
  setAiCoPilotDocked: (docked) => set({ aiCoPilotDocked: Boolean(docked) }),
  openAiPointToEdit: (elementId) =>
    set((s) => ({
      selectedId: elementId || s.selectedId,
      commercialModals: { ...(s.commercialModals || {}), aiArchitect: true },
    })),
  pushAiUndoSnapshot: (label = 'Perubahan AI') =>
    set((s) => ({
      aiBatchUndoStack: [
        ...(s.aiBatchUndoStack || []).slice(-9),
        {
          id: `ai-undo-${Date.now().toString(36)}`,
          label,
          elements: JSON.parse(JSON.stringify(s.elements || [])),
          levels: JSON.parse(JSON.stringify(s.levels || [])),
          ts: Date.now(),
        },
      ],
    })),
  undoLastAiBatch: () => {
    const stack = get().aiBatchUndoStack || [];
    if (stack.length === 0) return false;
    const last = stack[stack.length - 1];
    set({
      elements: last.elements,
      levels: last.levels,
      aiBatchUndoStack: stack.slice(0, -1),
      statusMessage: `Undo 1-Klik AI berhasil: ${last.label}`,
    });
    return true;
  },

  runMepClashCheck: () => {
    const { elements, ignoredClashKeys } = get();
    const ignoredSet = new Set(ignoredClashKeys || []);
    const found = detectMepClashes3D(elements, 0.02).filter(
      (c) => !ignoredSet.has(getClashPairKey(c.elementAId, c.elementBId))
    );
    set({
      mepClashes: found,
      showMepClashMarkers: true,
      statusMessage:
        found.length === 0
          ? 'MEP Clash Detection (2cm): 0 Tabrakan — Aman!'
          : 'MEP Clash Detection (2cm): Ditemukan ' + found.length + ' titik tabrakan!',
    });
    return found;
  },

  toggleMepClashMarkers: () =>
    set((s) => ({ showMepClashMarkers: !s.showMepClashMarkers })),

  loadTemplateProject: (built) => {
    if (!built || !Array.isArray(built.elements)) return;
    const firstLvl = built.levels?.[0]?.id || 'L1';
    const nextLevels = built.levels || get().levels;
    const nextClashes = runClashDetection(built.elements, 0.025, { ignoredClashKeys: [] });
    const freshHistory = [
      makeHistoryEntry(
        `Template: ${built.projectName || 'Bangunan'}`,
        built.elements,
        nextLevels,
        get().materials,
        get().families
      ),
    ];
    set((s) => ({
      levels: nextLevels,
      activeLevel: firstLvl,
      activeLevelId: firstLvl,
      elements: built.elements,
      hiddenElementIds: {},
      selectedId: null,
      selectedIds: [],
      ignoredClashKeys: [],
      clashes: nextClashes,
      clashBannerDismissed: nextClashes.length === 0,
      mepClashes: detectMepClashes3D(built.elements, 0.02),
      historyStack: freshHistory,
      historyIndex: 0,
      budgetConfig: {
        ...s.budgetConfig,
        projectName: built.projectName || s.budgetConfig?.projectName || 'Proyek Template',
        initialized: true,
      },
      statusMessage: 'Template "' + (built.projectName || 'Bangunan') + '" dimuat (' + built.elements.length + ' elemen) & RAB dihitung ulang!',
    }));
    saveProjectAutoBackup(get());
  },

  applyLoadedDbProject: (record) => {
    if (!record || !record.data) return;
    const d = record.data;
    const nextElements = Array.isArray(d.elements) ? d.elements : [];
    const nextLevels = d.levels && d.levels.length > 0 ? d.levels : get().levels;
    const nextMaterials = d.materials ? { ...get().materials, ...d.materials } : get().materials;
    const nextFamilies = d.families && d.families.length > 0 ? d.families : get().families;
    const nextIgnored = Array.isArray(d.ignoredClashKeys) ? [...d.ignoredClashKeys] : [];
    const nextIgnoredSet = new Set(nextIgnored);
    const nextClashes = runClashDetection(nextElements, 0.025, { ignoredClashKeys: nextIgnored });
    const nextMepClashes = detectMepClashes3D(nextElements, 0.02).filter(
      (c) => !nextIgnoredSet.has(getClashPairKey(c.elementAId, c.elementBId))
    );
    const lvl = d.activeLevel && nextLevels.some((l) => l.id === d.activeLevel) ? d.activeLevel : nextLevels[0]?.id || 'L1';
    const freshHistory = [
      makeHistoryEntry(
        `DB: ${record.name || d.budgetConfig?.projectName || 'Proyek'}`,
        nextElements,
        nextLevels,
        nextMaterials,
        nextFamilies
      ),
    ];
    set((s) => ({
      companyName: typeof d.companyName === 'string' && d.companyName.trim() ? d.companyName.trim() : s.companyName,
      elements: nextElements,
      hiddenElementIds: Object.fromEntries(nextElements.filter((el) => d.hiddenElementIds?.[el.id] === true).map((el) => [el.id, true])),
      levels: nextLevels,
      materials: nextMaterials,
      families: nextFamilies,
      budgetConfig: { ...s.budgetConfig, ...(d.budgetConfig || {}), projectName: record.name || d.budgetConfig?.projectName, initialized: true },
      activeLevel: lvl,
      activeLevelId: lvl,
      selectedId: null,
      selectedIds: [],
      ignoredClashKeys: nextIgnored,
      clashes: nextClashes,
      clashBannerDismissed: nextClashes.length === 0,
      mepClashes: nextMepClashes,
      historyStack: freshHistory,
      historyIndex: 0,
      statusMessage: 'Proyek "' + record.name + '" berhasil dimuat dari PR4Y_BIM_DB.',
    }));
    saveProjectAutoBackup(get());
  },

  // === PER-ELEMENT VISIBILITY (KLIK 2x SEGMEN AKTIF) ===
  dollhouseMode: false,

  toggleDollhouseMode: () => {
    const state = get();
    const nextMode = !state.dollhouseMode;
    const nextHidden = { ...(state.hiddenSegments || {}) };
    if (nextMode) {
      nextHidden.roof = true;
      nextHidden.sengRoof = true;
      nextHidden.ceiling = true;
    } else {
      delete nextHidden.roof;
      delete nextHidden.sengRoof;
      delete nextHidden.ceiling;
    }
    set({
      dollhouseMode: nextMode,
      hiddenSegments: nextHidden,
      statusMessage: nextMode
        ? 'Mode Dollhouse Cutaway aktif — atap & plafon disembunyikan agar tata ruang & furnitur terlihat jelas.'
        : 'Mode Dollhouse dimatikan — atap & plafon ditampilkan kembali.',
    });
  },

  toggleElementLock: (elementId) => {
    const state = get();
    let nextLocked = false;
    const nextElements = state.elements.map((el) => {
      if (el.id !== elementId) return el;
      nextLocked = !el.locked;
      return { ...el, locked: nextLocked };
    });
    set({
      elements: nextElements,
      statusMessage: nextLocked
        ? 'Elemen dikunci (Anchor) — AI tidak boleh mengubah atau menghapus elemen ini.'
        : 'Kunci elemen dibuka.',
    });
    saveProjectAutoBackup(get());
  },

  toggleElementVisibility: (elementId) => {
    const state = get();
    state.setElementVisibility(elementId, Boolean(state.hiddenElementIds[elementId]));
  },

  setElementVisibility: (elementId, visible) => {
    const state = get();
    const next = { ...(state.hiddenElementIds || {}) };
    if (visible) delete next[elementId];
    else next[elementId] = true;
    const candidates = state.selectedIds.length ? state.selectedIds : state.selectedId ? [state.selectedId] : [];
    const selectedIds = candidates.filter((id) => !next[id] && !state.elements.some((el) => el.id === id && el.hostId && next[el.hostId]));
    const selectedId = selectedIds.includes(state.selectedId) ? state.selectedId : selectedIds[selectedIds.length - 1] || null;
    set({ hiddenElementIds: next, selectedIds, selectedId });
    saveProjectAutoBackup(get());
  },

  showAllHiddenElements: (typeFilter = null) =>
    set((s) => {
      if (!typeFilter) return { hiddenElementIds: {} };
      const next = { ...(s.hiddenElementIds || {}) };
      (s.elements || []).forEach((el) => {
        if (el.type === typeFilter) delete next[el.id];
      });
      return { hiddenElementIds: next };
    }),

  clearAllClashes: () => {
    const { elements, clashes, mepClashes, ignoredClashKeys } = get();
    const ignoredSet = new Set(ignoredClashKeys || []);
    for (const c of clashes || []) {
      ignoredSet.add(c.pairKey || getClashPairKey(c.elementAId, c.elementBId));
    }
    for (const c of mepClashes || []) {
      ignoredSet.add(getClashPairKey(c.elementAId, c.elementBId));
    }
    // Pastikan semua clash yang terdeteksi saat ini juga tercatat di ignoredClashKeys
    for (const c of runClashDetection(elements, 0.025, { ignoredClashKeys: [] })) {
      ignoredSet.add(c.pairKey || getClashPairKey(c.elementAId, c.elementBId));
    }
    set({
      ignoredClashKeys: Array.from(ignoredSet),
      clashes: [],
      mepClashes: [],
      clashBannerDismissed: true,
      statusMessage: 'Semua peringatan & daftar clash telah dihapus (tidak muncul lagi saat edit material/acian).',
    });
    saveProjectAutoBackup(get());
  },

  // === v37.5 COMMERCIAL, GLB, POTATO-MODE & AI ACTIONS ===
  setRealisticRenderEnabled: (enabled) =>
    set((s) => {
      const on = Boolean(enabled);
      return {
        realisticRenderEnabled: on,
        renderQualityMode: on ? 'cinema_vray' : 'standard',
        graphicsQuality: on && s.graphicsQuality === 'low' ? 'medium' : s.graphicsQuality,
        statusMessage: on
          ? 'Mode Fotorealistis (Cinema / V-Ray Look) diaktifkan.'
          : 'Mode Ringan (3D Biasa) aktif — post-processing berat dimatikan.',
      };
    }),

  setLanguage: (lang) => {
    const next = lang === 'en' ? 'en' : 'id';
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('pr4y_language', next);
      } catch (_err) {
        // Abaikan bila localStorage diblokir mode privasi browser
      }
    }
    set({
      language: next,
      statusMessage:
        next === 'en'
          ? 'Language switched to English (EN).'
          : 'Bahasa diubah ke Bahasa Indonesia (ID).',
    });
  },
}));
