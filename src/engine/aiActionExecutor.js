/**
 * AI Direct Action Dispatcher, Local-First Fast Path, Semantic Auto-Freeze,
 * 3-Scenario Contractor Comparison, Rumah Tumbuh, 4D Timeline & Pitch Package
 * ---------------------------------------------------------------------------
 */

import { smartConnectTwoPipes } from './mepAutoConnect.js';
import { buildDeterministicFloorplanFromBlueprint } from './aiConstraintEngine.js';
import { runContractorSafetyAudit, estimateQuickRabTotal } from './contractorSafetyAudit.js';
import { computeBuildableEnvelope, computeTropicalOrientationAdvice } from './siteLandEngine.js';
import { matchAssetForIntent, buildCapabilityRegistry } from './aiCapabilityRegistry.js';

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

/**
 * Local-First Fast Path (0 LLM Tokens, < 5 ms):
 * Detects and executes direct viewport/tool commands locally without calling any API.
 */
export function tryExecuteLocalFastPath(prompt = '', storeApi = null) {
  const txt = String(prompt || '').trim().toLowerCase();
  if (!txt) return { handled: false };

  const turnOff = /(matikan|sembunyikan|tutup|nonaktifkan|off\b)/.test(txt);
  const actions = [];

  if (/\b(rcc|besi|tulangan|rebar)\b/.test(txt)) {
    actions.push({ type: 'toggle_rcc', value: !turnOff });
  }
  if (/\b(conduit|jalur\s+kabel|l\/n\/pe)\b/.test(txt)) {
    actions.push({ type: 'toggle_conduit', value: !turnOff });
  }
  if (/\b(underground|bawah\s+tanah|lihat\s+pondasi)\b/.test(txt)) {
    actions.push({ type: 'toggle_underground', value: !turnOff });
  }
  if (/\b(line[\s-]?art|hidden\s+line|sketsa\s+garis)\b/.test(txt)) {
    actions.push({ type: 'toggle_line_art', value: !turnOff });
  }
  if (/\b(x-?ray|tembus\s+pandang)\b/.test(txt)) {
    actions.push({ type: 'toggle_xray', value: !turnOff });
  }
  if (/\b(simulasi\s+matahari|sun\s*path|arah\s+matahari)\b/.test(txt)) {
    actions.push({ type: 'toggle_sun_path', value: !turnOff });
  }
  if (/\b(walkthrough|jalan\s+dalam\s+ruang)\b/.test(txt)) {
    actions.push({ type: 'toggle_walkthrough', value: !turnOff });
  }
  if (/\b(sambung\s+pipa|connect\s+pipe)\b/.test(txt)) {
    const mode = /tee/.test(txt)
      ? 'tee'
      : /elbow/.test(txt)
      ? 'elbow90'
      : /offset|45/.test(txt)
      ? 'offset45'
      : /align|lurus/.test(txt)
      ? 'align'
      : 'auto';
    actions.push({ type: 'connect_pipes', mode });
  }
  if (/\b(undo\s+ai|batalkan\s+ai|kembalikan\s+sebelum\s+ai)\b/.test(txt)) {
    actions.push({ type: 'undo_ai_batch' });
  }
  if (/\b(putar\s+swarm|animasi\s+bangun|2d\s*→?\s*3d\s*maket)\b/.test(txt)) {
    actions.push({ type: 'start_swarm' });
  }
  if (/(kamera\s+depan|tampak\s+depan)/.test(txt) && !/(buat|ubah|tambah|gambar)/.test(txt)) {
    actions.push({ type: 'jump_camera', preset: 'front' });
  } else if (/(kamera\s+atas|tampak\s+atas|top\s+view)/.test(txt) && !/(buat|ubah|tambah)/.test(txt)) {
    actions.push({ type: 'jump_camera', preset: 'top' });
  }

  if (actions.length === 0) return { handled: false };

  const result = storeApi ? executeAiActions(actions, storeApi) : { ok: true, logs: actions.map((a) => a.type) };
  return {
    handled: true,
    zeroToken: true,
    actions,
    logs: result.logs,
    message: `Perintah dieksekusi langsung secara lokal (0 token API): ${result.logs.join(' • ')}.`,
  };
}

/**
 * Direct Action Dispatcher: executes structured AI actions against `useBimStore`
 * wrapped in a 1-Click Batch Undo snapshot for mutating actions.
 */
export function executeAiActions(actions = [], storeApi = null) {
  if (!Array.isArray(actions) || actions.length === 0 || !storeApi) {
    return { ok: false, logs: [] };
  }
  const st = typeof storeApi.getState === 'function' ? storeApi.getState() : storeApi;
  const logs = [];
  const hasMutation = actions.some((a) => ['connect_pipes', 'place_family'].includes(a?.type));
  if (hasMutation && typeof st.pushAiUndoSnapshot === 'function') {
    st.pushAiUndoSnapshot('Aksi Langsung AI');
  }

  for (const act of actions) {
    if (!act || !act.type) continue;
    switch (act.type) {
      case 'toggle_rcc':
        st.setShowRccOverlay?.(Boolean(act.value));
        logs.push(`Overlay RCC / Besi ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_conduit':
        st.setShowConduitXray?.(Boolean(act.value));
        logs.push(`Overlay Conduit L/N/PE ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_underground':
        st.setUndergroundView?.(Boolean(act.value));
        logs.push(`Mode Underground ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_line_art':
        st.setLineArtMode?.(Boolean(act.value));
        st.setVisualStyle?.(act.value ? 'hiddenLine' : 'realistic');
        logs.push(`Mode Line-Art ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_xray':
        st.toggleXrayMode?.(Boolean(act.value));
        logs.push(`Mode X-Ray ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_sun_path':
        st.setSunPath?.({ ...(st.sunPath || { hour: 10.5, northDeg: 0 }), enabled: Boolean(act.value) });
        logs.push(`Simulasi Matahari (Sun Path) ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'toggle_walkthrough':
        st.setWalkthroughActive?.(Boolean(act.value));
        logs.push(`Walkthrough 3D ${act.value ? 'ON' : 'OFF'}`);
        break;
      case 'focus_element': {
        const target = (st.elements || []).find(
          (e) => e.id === act.targetId || (act.name && String(e.name || '').toLowerCase().includes(String(act.name).toLowerCase()))
        );
        if (target) {
          st.selectElement?.(target.id);
          st.requestCameraJump?.({
            pos: [
              r2((target.position?.[0] || 0) + 5.5),
              r2((target.position?.[1] || 1.5) + 4.0),
              r2((target.position?.[2] || 0) + 5.5),
            ],
            target: [...(target.position || [0, 1, 0])],
            label: `Fokus: ${target.name || target.id}`,
          });
          if (act.overlay === 'rcc') st.setShowRccOverlay?.(true);
          if (act.overlay === 'conduit') st.setShowConduitXray?.(true);
          if (act.overlay === 'underground') st.setUndergroundView?.(true);
          logs.push(`Kamera difokuskan ke "${target.name || target.id}"`);
        }
        break;
      }
      case 'jump_camera':
        st.requestCameraJump?.({
          preset: act.preset || 'iso',
          pos: act.pos || null,
          target: act.target || null,
          label: act.label || `Kamera ${act.preset || 'Kustom'}`,
        });
        logs.push(`Kamera berpindah ke ${act.preset || act.label || 'posisi baru'}`);
        break;
      case 'connect_pipes': {
        const pipes = (st.elements || []).filter((e) => e.type === 'pvcPipe');
        if (pipes.length >= 2) {
          const res = smartConnectTwoPipes(pipes[pipes.length - 2], pipes[pipes.length - 1], act.mode || 'auto');
          if (res?.ok && typeof st.applySmartPipeConnection === 'function') {
            st.applySmartPipeConnection(res);
          }
          logs.push(`Sambung Pipa (${act.mode || 'auto'}): ${res?.summary || 'diproses'}`);
        } else {
          logs.push('Sambung Pipa dilewati (butuh minimal 2 segmen pipa PVC di proyek)');
        }
        break;
      }
      case 'place_family': {
        const reg = buildCapabilityRegistry({ customFamilies: st.families });
        const matched = matchAssetForIntent(act.query || act.familyId || '', reg);
        if (matched.source === 'family' && matched.item && typeof st.addElementDirect === 'function') {
          st.addElementDirect({
            id: `ai-fam-${Date.now().toString(36)}`,
            type: 'family',
            familyId: matched.item.id,
            name: matched.item.name,
            levelId: act.levelId || st.activeLevel || 'L1',
            position: act.position || [0, (matched.item.dimensions?.[1] || 0.8) / 2, 0],
            dimensions: matched.item.dimensions || [1, 0.8, 1],
            rotation: [0, 0, 0],
          });
          logs.push(`Dipasang family "${matched.item.name}"`);
        } else if (matched.offerPropStudio) {
          logs.push(matched.propStudioHint);
        }
        break;
      }
      case 'undo_ai_batch':
        if (typeof st.undoLastAiBatch === 'function') {
          const undone = st.undoLastAiBatch();
          logs.push(undone ? 'Revisi AI terakhir dibatalkan (1-Click Undo)' : 'Tidak ada riwayat batch AI untuk di-undo');
        }
        break;
      case 'start_swarm':
        if (typeof st.triggerSwarmBuild === 'function') {
          st.triggerSwarmBuild();
          logs.push('Animasi 2D→3D Maket / AI Swarm dimulai');
        }
        break;
      default:
        break;
    }
  }

  return { ok: true, logs };
}

/**
 * Semantic Auto-Freeze (Tahap 1 #3):
 * Freezes untouched elements during partial revisions so AI cannot accidentally alter them.
 */
export function applySemanticAutoFreeze(elements = [], prompt = '', selectedElement = null) {
  const txt = String(prompt || '').toLowerCase();
  const isFullRedesign = /(ubah\s+semua|desain\s+ulang|mulai\s+baru|rombak\s+total)/.test(txt);
  if (isFullRedesign) return (elements || []).map((e) => ({ ...e }));

  const wantsRoofOnly = /\batap|genteng|roof\b/.test(txt) && !/\bdinding|kamar|pintu|jendela\b/.test(txt);
  const wantsPaintOnly = /\b(cat|warna|material|plester|acian|keramik|granit)\b/.test(txt) && !/\b(tambah|hapus|geser|pindah)\b/.test(txt);

  return (elements || []).map((el) => {
    if (el.locked || el.userLocked) return { ...el, locked: true };
    if (selectedElement) {
      const isTarget = el.id === selectedElement.id || el.hostId === selectedElement.id || el.id === selectedElement.hostId;
      return isTarget ? { ...el } : { ...el, _aiAutoFrozen: true, locked: true };
    }
    if (wantsRoofOnly && el.type !== 'roof' && el.type !== 'sengRoof') {
      return { ...el, _aiAutoFrozen: true, locked: true };
    }
    if (wantsPaintOnly && !['wall', 'floor', 'ceiling', 'room'].includes(el.type)) {
      return { ...el, _aiAutoFrozen: true, locked: true };
    }
    return { ...el };
  });
}

export function clearSemanticAutoFreeze(elements = []) {
  return (elements || []).map((el) => {
    if (!el?._aiAutoFrozen) return el;
    const copy = { ...el };
    delete copy._aiAutoFrozen;
    copy.locked = false;
    return copy;
  });
}

/**
 * Multi-Option Contractor Comparison (Tahap 4 #15):
 * Generates 3 measurable scenarios (Efisien Biaya, Optimal Tropis, Maksimal Luas)
 * with real RAB from `rabCalculator.js`, safety score, and ventilation score.
 */
export function generateThreeContractorScenarios(
  {
    widthM = 8,
    lengthM = 12,
    floorCount = 1,
    siteConfig = null,
    codeId = 'ID_SNI',
    materials = {},
    families = [],
    computeRabFn = null,
  } = {}
) {
  const env = computeBuildableEnvelope(siteConfig, { widthM, depthM: lengthM });
  const climate = computeTropicalOrientationAdvice(siteConfig?.northAngle ?? 0, siteConfig?.roadSide || 'south');

  const specs = [
    {
      id: 'scenario-budget',
      badge: 'Opsi A • Efisien Biaya',
      tagline: 'Bentang ekonomis, minim sekat, atap simpel untuk tekan RAB.',
      bp: {
        projectName: `Opsi A — Efisien Biaya (${r2(env.widthM * 0.88)}×${r2(env.depthM * 0.85)}m)`,
        widthM: r2(Math.max(5.5, env.widthM * 0.88)),
        lengthM: r2(Math.max(6.5, env.depthM * 0.85)),
        wallHeightM: 3.0,
        floorCount,
        roofStyle: 'gable',
        hasTerrace: true,
        rows: [
          [
            { name: 'Kamar Tidur Utama', kind: 'bedroom', ratio: 0.44 },
            { name: 'KM/WC', kind: 'bathroom', ratio: 0.2 },
            { name: 'Dapur & Makan', kind: 'kitchen', ratio: 0.36 },
          ],
          [
            { name: 'Kamar Tidur 2', kind: 'bedroom', ratio: 0.42 },
            { name: 'Ruang Tamu & Keluarga', kind: 'living', ratio: 0.58 },
          ],
        ],
      },
      daylightScore: 78,
    },
    {
      id: 'scenario-tropical',
      badge: 'Opsi B • Optimal Tropis & Cahaya',
      tagline: `Ventilasi silang, plafon lega 3.4m, mitigasi panas sisi ${climate.hotWestSide.toUpperCase()}.`,
      bp: {
        projectName: `Opsi B — Optimal Tropis (${r2(env.widthM * 0.94)}×${r2(env.depthM * 0.92)}m)`,
        widthM: r2(Math.max(6, env.widthM * 0.94)),
        lengthM: r2(Math.max(7.5, env.depthM * 0.92)),
        wallHeightM: 3.4,
        floorCount,
        roofStyle: 'hip',
        hasTerrace: true,
        rows: [
          [
            { name: 'Taman Belakang & Laundry', kind: 'terrace', ratio: 0.28 },
            { name: 'Dapur Terbuka', kind: 'kitchen', ratio: 0.42 },
            { name: 'KM/WC', kind: 'bathroom', ratio: 0.3 },
          ],
          [
            { name: 'Kamar Tidur Utama', kind: 'bedroom', ratio: 0.48 },
            { name: 'Kamar Tidur 2', kind: 'bedroom', ratio: 0.52 },
          ],
          [
            { name: 'Ruang Keluarga & Tamu', kind: 'living', ratio: 0.65 },
            { name: 'Teras & Ruang Kerja', kind: 'workspace', ratio: 0.35 },
          ],
        ],
      },
      daylightScore: 94,
    },
    {
      id: 'scenario-max',
      badge: 'Opsi C • Maksimal Luas & Fungsi',
      tagline: `Memaksimalkan KDB ${env.maxKdbPct}% dengan ruang kerja/kamar ekstra.`,
      bp: {
        projectName: `Opsi C — Maksimal Fungsi (${env.widthM}×${env.depthM}m)`,
        widthM: env.widthM,
        lengthM: env.depthM,
        wallHeightM: 3.2,
        floorCount,
        roofStyle: 'hip',
        hasTerrace: true,
        rows: [
          [
            { name: 'Kamar Tidur Utama', kind: 'bedroom', ratio: 0.4 },
            { name: 'KM/WC', kind: 'bathroom', ratio: 0.2 },
            { name: 'Dapur & Ruang Makan', kind: 'kitchen', ratio: 0.4 },
          ],
          [
            { name: 'Kamar Tidur 2', kind: 'bedroom', ratio: 0.35 },
            { name: 'Ruang Kerja / Mushola', kind: 'workspace', ratio: 0.3 },
            { name: 'Kamar Tidur 3', kind: 'bedroom', ratio: 0.35 },
          ],
          [
            { name: 'Ruang Tamu & Keluarga Luas', kind: 'living', ratio: 1.0 },
          ],
        ],
      },
      daylightScore: 84,
    },
  ];

  return specs.map((sp) => {
    const project = buildDeterministicFloorplanFromBlueprint(sp.bp, {
      scaleWidthM: sp.bp.widthM,
      landLengthM: sp.bp.lengthM,
      floorCount,
      siteConfig,
      codeId,
    });
    const estRab = typeof computeRabFn === 'function'
      ? Math.round(Number(computeRabFn(project.elements, project.levels, materials, families)?.grandTotal) || 0)
      : estimateQuickRabTotal(project.elements, materials);
    const safety = runContractorSafetyAudit(project.elements, project.levels, { siteConfig, codeId });
    return {
      id: sp.id,
      badge: sp.badge,
      tagline: sp.tagline,
      estimatedRabIdr: estRab,
      safetyScore: safety.score,
      safetyGrade: safety.grade,
      daylightScore: sp.daylightScore,
      roomCount: project.elements.filter((e) => e.type === 'room').length,
      project,
    };
  });
}

/**
 * Mode "Rumah Tumbuh" (Phased Construction — Tahap 4 #16):
 * Upgrades L1 columns & foundations to L2-ready specs (protruding stek visible in RCC/Besi),
 * reserves a future stairwell knock-out zone, and splits RAB Stage 1 vs Stage 2.
 */
export function applyRumahTumbuhPhasing(project = {}, { materials = {}, families = [], computeRabFn = null } = {}) {
  const elements = (project.elements || []).map((el) => {
    if (el.type === 'column' && el.levelId === 'L1') {
      return {
        ...el,
        dimensions: [Math.max(0.25, el.dimensions?.[0] || 0.25), el.dimensions?.[1] || 3.2, Math.max(0.25, el.dimensions?.[2] || 0.25)],
        phasingReadyL2: true,
        stekProtrusionM: 0.65,
        name: el.name?.includes('Siap L2') ? el.name : `${el.name || 'Kolom'} (Siap L2 + Stek)`,
      };
    }
    if (el.type === 'foundation') {
      return {
        ...el,
        dimensions: [Math.max(1.2, el.dimensions?.[0] || 1.2), Math.max(0.45, el.dimensions?.[1] || 0.45), Math.max(1.2, el.dimensions?.[2] || 1.2)],
        phasingReadyL2: true,
      };
    }
    return { ...el };
  });

  // Reserve a future stairwell knock-out zone near living/center if not present
  const hasFutureStairZone = elements.some((e) => e.isFutureStairKnockout);
  if (!hasFutureStairZone) {
    elements.push({
      id: `rt-stair-zone-${Date.now().toString(36)}`,
      type: 'room',
      name: 'Zona Cadangan Tangga Tahap 2 (Knock-Out)',
      levelId: 'L1',
      position: [0, 0.05, 0],
      dimensions: [2.2, 0.05, 2.8],
      rotation: [0, 0, 0],
      material: 'tile',
      roomKind: 'utility',
      isFutureStairKnockout: true,
    });
  }

  const stage1TotalIdr = typeof computeRabFn === 'function'
    ? Math.round(Number(computeRabFn(elements, project.levels || [], materials, families)?.grandTotal) || 0)
    : estimateQuickRabTotal(elements, materials);
  const stage2EstimatedIdr = Math.round(stage1TotalIdr * 0.72); // L2 structure + roof reuse

  return {
    ...project,
    elements,
    phasingSummary: {
      enabled: true,
      stage1TotalIdr,
      stage2EstimatedIdr,
      combinedTotalIdr: stage1TotalIdr + stage2EstimatedIdr,
      notes: [
        'Kolom L1 ditingkatkan ke min. 25×25 cm dengan stek besi 65 cm (terlihat di overlay RCC / Besi).',
        'Pondasi tapak diperkuat ke min. 1.2×1.2 m siap beban 2 lantai.',
        'Zona knock-out tangga masa depan 2.2×2.8 m dicadangkan agar Tahap 2 tidak membobok struktur utama.',
      ],
    },
    civilNotes: [
      `[Mode Rumah Tumbuh Aktif] Estimasi Tahap 1 (L1 Siap L2): Rp ${Math.round(stage1TotalIdr / 1_000_000)} jt • Estimasi Tahap 2 (Naik L2): Rp ${Math.round(stage2EstimatedIdr / 1_000_000)} jt.`,
      ...(Array.isArray(project.civilNotes) ? project.civilNotes : []),
    ],
  };
}

/**
 * 4D BIM Constructability Timeline & Termin Cashflow (Tahap 4 #17):
 * Links construction phases (Minggu 1–16) to real RAB cost & payment milestones.
 */
export function build4dConstructabilityTimeline(elements = [], levels = [], materials = {}, families = [], computeRabFn = null) {
  const grandTotal = typeof computeRabFn === 'function'
    ? Math.round(Number(computeRabFn(elements, levels, materials, families)?.grandTotal) || 0)
    : estimateQuickRabTotal(elements, materials);

  const phases = [
    { id: 'p1', weeks: 'Minggu 1–3', title: 'Pekerjaan Tanah, Pondasi & Sloof', weightPct: 18, termin: 'DP & Termin 1 (20%)', count: elements.filter((e) => e.type === 'foundation' || e.type === 'floor').length },
    { id: 'p2', weeks: 'Minggu 4–7', title: 'Struktur Beton (Kolom, Balok, Tangga)', weightPct: 24, termin: 'Termin 2 (25%)', count: elements.filter((e) => ['column', 'beam', 'stair'].includes(e.type)).length },
    { id: 'p3', weeks: 'Minggu 8–10', title: 'Pasangan Dinding, Kusen Pintu & Jendela', weightPct: 20, termin: 'Termin 3 (20%)', count: elements.filter((e) => ['wall', 'glassWall', 'door', 'window'].includes(e.type)).length },
    { id: 'p4', weeks: 'Minggu 11–12', title: 'Rangka Atap & Penutup Genteng/Seng', weightPct: 14, termin: 'Termin 4 (15%)', count: elements.filter((e) => e.type === 'roof' || e.type === 'sengRoof').length },
    { id: 'p5', weeks: 'Minggu 13–14', title: 'Instalasi MEP (Listrik MCB, Conduit, Pipa PVC)', weightPct: 10, termin: 'Termin 4B (10%)', count: elements.filter((e) => e.type === 'electricity' || e.type === 'pvcPipe').length },
    { id: 'p6', weeks: 'Minggu 15–16', title: 'Plafon, Finishing Cat, Keramik & Serah Terima', weightPct: 14, termin: 'Retensi & Pelunasan (10%)', count: elements.filter((e) => ['ceiling', 'room', 'family'].includes(e.type)).length },
  ];

  return {
    totalWeeks: 16,
    grandTotalIdr: grandTotal,
    phases: phases.map((p) => ({
      ...p,
      estimatedCostIdr: Math.round((grandTotal * p.weightPct) / 100),
    })),
  };
}

/**
 * 1-Click Contractor Pitch & DED Package Summary (Tahap 4 #21):
 * Prepares synchronized narrative + camera angles + RAB + SNI compliance report.
 */
export function buildContractorPitchSummary(state = {}, safetyAudit = null, computeRabFn = null) {
  const elements = state.elements || [];
  const levels = state.levels || [];
  const grandTotalIdr = typeof computeRabFn === 'function'
    ? Math.round(Number(computeRabFn(elements, levels, state.materials || {}, state.families || [])?.grandTotal) || 0)
    : estimateQuickRabTotal(elements, state.materials || {});
  const audit = safetyAudit || runContractorSafetyAudit(elements, levels, {
    siteConfig: state.budgetConfig?.siteConfig || null,
    codeId: state.aiBuildingCodeId || 'ID_SNI',
    clashes: state.clashes || [],
  });
  const timeline = build4dConstructabilityTimeline(elements, levels, state.materials || {}, state.families || [], computeRabFn);

  return {
    projectName: state.budgetConfig?.projectName || '3D-PR4Y Project',
    generatedAt: new Date().toISOString(),
    grandTotalIdr,
    safetyScore: audit.score,
    safetyGrade: audit.grade,
    codeLabel: audit.codeLabel,
    totalWeeks: timeline.totalWeeks,
    elementCount: elements.length,
    roomCount: elements.filter((e) => e.type === 'room').length,
    cameraAngles: ['iso', 'front', 'top'],
    executiveNarrative: [
      `Proyek "${state.budgetConfig?.projectName || '3D-PR4Y Project'}" dirancang dengan standar ${audit.codeLabel} (Skor Safety ${audit.score}% — ${audit.grade}).`,
      `Estimasi RAB terhitung otomatis: Rp ${Math.round(grandTotalIdr / 1_000_000)} juta dengan estimasi durasi pelaksanaan ${timeline.totalWeeks} minggu.`,
      `Seluruh dokumen Proposal PDF, RAB Excel, dan Lembar DED A3 disinkronkan 100% dari model BIM 3D aktif.`,
    ].join(' '),
  };
}
