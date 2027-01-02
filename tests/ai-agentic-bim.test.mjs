import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BUILDING_CODE_LIST,
  getBuildingCodeProfile,
  detectBuildingCodeFromText,
} from '../src/engine/buildingCodeProfiles.js';
import {
  createDefaultSiteConfig,
  computeBuildableEnvelope,
} from '../src/engine/siteLandEngine.js';
import {
  buildDeterministicFloorplanFromBlueprint,
  enforceSmartAiConstraints,
} from '../src/engine/aiConstraintEngine.js';
import {
  runContractorSafetyAudit,
  autoRepairContractorSafety,
  evaluateContractorPushback,
  buildValueEngineeringPackage,
} from '../src/engine/contractorSafetyAudit.js';
import {
  buildCapabilityRegistry,
  matchAssetForIntent,
  buildScopedCapabilityPrompt,
} from '../src/engine/aiCapabilityRegistry.js';
import {
  enrichUserPrompt,
  buildCompactSceneContext,
  extractProjectDna,
} from '../src/engine/aiPromptEnricher.js';
import {
  classifyVisionScenario,
  buildVisionExtractionPrompt,
  computeImagesFingerprint,
  cacheVisionDna,
  getCachedVisionDna,
  clearCachedVisionDna,
} from '../src/engine/aiVisionFusion.js';
import {
  tryExecuteLocalFastPath,
  applySemanticAutoFreeze,
  clearSemanticAutoFreeze,
  generateThreeContractorScenarios,
  applyRumahTumbuhPhasing,
  build4dConstructabilityTimeline,
  buildContractorPitchSummary,
} from '../src/engine/aiActionExecutor.js';
import { runSniDesignAudit } from '../src/engine/sniDesignValidator.js';
import { resolveAiOutputProject } from '../src/utils/aiArchitectRouter.js';
import { DEFAULT_FAMILIES } from '../src/engine/familyEngine.js';

const DEFAULT_MATERIALS = {
  concrete: { name: 'Beton K-250', unitPrice: 4200000 },
  aci_plaster: { name: 'Acian Plester', unitPrice: 380000 },
  wood_hpl: { name: 'Dinding HPL', unitPrice: 950000 },
  room_granite: { name: 'Granit 60x60', unitPrice: 450000 },
  tile: { name: 'Keramik 40x40', unitPrice: 280000 },
  marble: { name: 'Marmer', unitPrice: 1200000 },
};

test('Multi-country building code profiles expose 5 jurisdictions and auto-detect from text', () => {
  assert.equal(BUILDING_CODE_LIST.length, 5);
  assert.equal(getBuildingCodeProfile('ID_SNI').minVentilationRatioPct, 10);
  assert.equal(getBuildingCodeProfile('JP_BSL').minVentilationRatioPct, 14);
  assert.equal(detectBuildingCodeFromText('Desain rumah standar IRC USA'), 'US_IRC');
  assert.equal(detectBuildingCodeFromText('Standar Eurocode DIN Eropa'), 'EU_EUROCODE');
  assert.equal(detectBuildingCodeFromText('Rumah minimalis Bandung'), 'ID_SNI');
});

test('Hard Buildable Envelope deducts GSB/setbacks and clamps offside elements while protecting locked/userLocked', () => {
  const site = createDefaultSiteConfig({
    widthM: 10,
    depthM: 15,
    gsbFrontM: 3,
    setbackSideM: 1,
    setbackBackM: 1.5,
    maxKdbPct: 60,
  });
  const env = computeBuildableEnvelope(site);
  assert.equal(env.widthM, 8);
  assert.equal(env.depthM, 10.5);
  assert.ok(env.maxFootprintAreaM2 <= 90);

  const mockProject = {
    levels: [{ id: 'L1', name: 'L1', elevation: 0 }],
    elements: [
      { id: 'w-offside', type: 'wall', name: 'Dinding Offside', levelId: 'L1', position: [12, 1.6, 12], dimensions: [2, 3.2, 0.2], rotation: [0, 0, 0] },
      { id: 'c-locked', type: 'column', name: 'Kolom Locked', levelId: 'L1', position: [0, 1.6, 0], dimensions: [0.22, 3.2, 0.22], rotation: [0, 0, 0], locked: true },
      { id: 'c-userlocked', type: 'column', name: 'Kolom UserLocked', levelId: 'L1', position: [0.5, 1.6, 0.5], dimensions: [0.22, 3.2, 0.22], rotation: [0, 0, 0], userLocked: true },
    ],
  };
  const out = enforceSmartAiConstraints(mockProject, { siteConfig: site });
  const wFixed = out.elements.find((e) => e.id === 'w-offside');
  assert.ok(wFixed.position[0] <= env.maxX + 0.05 && wFixed.position[2] <= env.maxZ + 0.05);
  assert.ok(out.elements.some((e) => e.id === 'c-locked'));
  assert.ok(out.elements.some((e) => e.id === 'c-userlocked'));
});

test('Silent Prompt Enricher + Compact Scene Context + Quick Cards work at 0 tokens', () => {
  const vague = enrichUserPrompt('buat rumah bagus', { scaleWidthM: 8, landLengthM: 12 });
  assert.equal(vague.quickCards.length, 3);
  assert.match(vague.technicalBriefText, /SILENT CONTRACTOR BRIEF/);

  const detailed = enrichUserPrompt('rumah 2 lantai 8x12m 3 kamar minimalis', { scaleWidthM: 8, landLengthM: 12 });
  assert.equal(detailed.resolvedSpecs.floorCount, 2);
  assert.equal(detailed.quickCards.length, 0);

  const bp = buildDeterministicFloorplanFromBlueprint({ widthM: 8, lengthM: 10, floorCount: 2 });
  assert.ok(bp.elements.some((e) => e.type === 'stair'), 'Multi-floor blueprint auto-adds stair');
  assert.ok(bp.elements.some((e) => e.type === 'foundation'), 'Blueprint auto-adds L1 foundations');

  const compact = buildCompactSceneContext(bp, { selectedElement: bp.elements[0] });
  assert.ok(compact.length < 3500, 'Point-to-edit compact context stays ultra-compact');
  const dna = extractProjectDna(bp.elements, bp.levels, { buildingCodeId: 'ID_SNI' });
  assert.equal(dna.buildingCodeId, 'ID_SNI');
});

test('Capability Registry + Smart Asset Matcher + Scoped Capability Injection respect tier', () => {
  const reg = buildCapabilityRegistry({
    userTier: 'FREE',
    glbCatalog: [
      { id: 'glb-sofa-free', name: 'Sofa Minimalis Free', category: 'furniture', tier: 'FREE' },
      { id: 'glb-villa-pro', name: 'Chandelier Mewah Pro', category: 'lighting', tier: 'PRO' },
    ],
  });
  assert.equal(reg.glbModels.length, 1);
  assert.equal(matchAssetForIntent('sofa minimalis', reg).source, 'glb');
  assert.equal(matchAssetForIntent('septictank', reg).source, 'family');
  assert.equal(matchAssetForIntent('air mancur kristal unik', reg).offerPropStudio, true);

  const scopedAction = buildScopedCapabilityPrompt('direct_action', reg);
  assert.match(scopedAction, /toggle_rcc/);
});

test('Local-First Fast Path executes viewport commands at 0 tokens and Semantic Auto-Freeze protects untouched elements', () => {
  let rccState = false;
  let undoPushed = 0;
  const mockStore = {
    getState: () => ({
      setShowRccOverlay: (v) => { rccState = v; },
      pushAiUndoSnapshot: () => { undoPushed += 1; },
      elements: [],
    }),
  };
  const fast = tryExecuteLocalFastPath('nyalakan besi tulangan RCC', mockStore);
  assert.equal(fast.handled, true);
  assert.equal(fast.zeroToken, true);
  assert.equal(rccState, true);
  assert.equal(undoPushed, 0);

  const els = [
    { id: 'w1', type: 'wall', name: 'Dinding 1' },
    { id: 'r1', type: 'roof', name: 'Atap 1' },
  ];
  const frozen = applySemanticAutoFreeze(els, 'ganti atap jadi pelana');
  assert.equal(frozen.find((e) => e.id === 'w1').locked, true);
  assert.equal(Boolean(frozen.find((e) => e.id === 'r1').locked), false);
  const unfrozen = clearSemanticAutoFreeze(frozen);
  assert.equal(Boolean(unfrozen.find((e) => e.id === 'w1').locked), false);
});

test('Contractor Safety Audit, 0-Token Auto-Repair, Pushback Guard & Value-Engineering (Hard Safety Lock)', () => {
  const pushback = evaluateContractorPushback('hapus semua kolom tengah bentang 7 meter biar plong');
  assert.equal(pushback.blocked, true);
  assert.ok(pushback.alternatives.length >= 1);

  const broken = [
    { id: 'c2', type: 'column', name: 'Kolom L2 Melayang', levelId: 'L2', position: [2, 4.8, 2], dimensions: [0.22, 3.2, 0.22], rotation: [0, 0, 0], material: 'concrete' },
    { id: 'w-marble', type: 'wall', name: 'Dinding HPL', levelId: 'L1', position: [0, 1.6, 0], dimensions: [6, 3.2, 0.2], rotation: [0, 0, 0], material: 'wood_hpl' },
  ];
  const levels = [
    { id: 'L1', name: 'L1', elevation: 0 },
    { id: 'L2', name: 'L2', elevation: 3.2 },
  ];
  const auditBefore = runContractorSafetyAudit(broken, levels, { codeId: 'ID_SNI' });
  assert.ok(auditBefore.autoFixableCount >= 1);

  const repaired = autoRepairContractorSafety(broken, levels, { codeId: 'ID_SNI' });
  assert.ok(repaired.repairs.length >= 2);
  assert.ok(repaired.elements.some((e) => e.type === 'column' && e.levelId === 'L1'));
  assert.ok(repaired.elements.some((e) => e.type === 'foundation'));

  const ve = buildValueEngineeringPackage(repaired.elements, levels, DEFAULT_MATERIALS, DEFAULT_FAMILIES, 50_000_000);
  const colAfter = ve.optimizedElements.find((e) => e.id === 'c2');
  assert.equal(colAfter.material, 'concrete', 'Structural concrete column is strictly protected by Hard Safety Lock');

  const multiAudit = runSniDesignAudit(repaired.elements, levels, [], { codeId: 'US_IRC' });
  assert.equal(multiAudit.codeId, 'US_IRC');
});

test('Vision Pipeline classifies Skenario A vs B Dual-Authority Fusion and caches Vision DNA', () => {
  const onlyPhoto = [{ tag: 'Tampak / Atap', name: 'fasad.jpg', base64: 'AAAABBBBCCCC111122223333' }];
  const dual = [
    { tag: 'Denah L1', name: 'denah_l1.png', base64: 'DDDDEEEEFFFF444455556666' },
    { tag: 'Tampak / Atap', name: 'tampak_depan.jpg', base64: 'AAAABBBBCCCC111122223333' },
  ];
  assert.equal(classifyVisionScenario(onlyPhoto).scenario, 'A_PHOTO_ONLY');
  assert.equal(classifyVisionScenario(dual).scenario, 'B_DUAL_FUSION');
  assert.match(buildVisionExtractionPrompt(dual), /DUAL-AUTHORITY FUSION/);
  assert.match(buildVisionExtractionPrompt(onlyPhoto), /FACADE ARCHITECTURAL DNA/);

  const fp = computeImagesFingerprint(dual);
  cacheVisionDna('test_sess', fp, 'DNA_CACHED_TEST', 'B_DUAL_FUSION');
  assert.equal(getCachedVisionDna('test_sess', fp)?.dnaText, 'DNA_CACHED_TEST');
  clearCachedVisionDna('test_sess');
});

test('Tahap 4: 3 Scenarios, Rumah Tumbuh, 4D Timeline, Pitch Summary & Multi-Intent Router', () => {
  const scenarios = generateThreeContractorScenarios({
    widthM: 8,
    lengthM: 12,
    floorCount: 1,
    materials: DEFAULT_MATERIALS,
    families: DEFAULT_FAMILIES,
  });
  assert.equal(scenarios.length, 3);
  assert.ok(scenarios.every((s) => s.estimatedRabIdr > 0 && s.safetyScore >= 50));

  const grow = applyRumahTumbuhPhasing(scenarios[0].project, {
    materials: DEFAULT_MATERIALS,
    families: DEFAULT_FAMILIES,
  });
  assert.equal(grow.phasingSummary.enabled, true);
  assert.ok(grow.elements.some((e) => e.isFutureStairKnockout));
  assert.ok(grow.elements.some((e) => e.type === 'column' && e.phasingReadyL2));

  const timeline = build4dConstructabilityTimeline(grow.elements, grow.levels, DEFAULT_MATERIALS, DEFAULT_FAMILIES);
  assert.equal(timeline.phases.length, 6);
  assert.equal(timeline.totalWeeks, 16);

  const pitch = buildContractorPitchSummary({
    elements: grow.elements,
    levels: grow.levels,
    materials: DEFAULT_MATERIALS,
    families: DEFAULT_FAMILIES,
    budgetConfig: { projectName: 'Rumah Uji' },
  });
  assert.match(pitch.executiveNarrative, /Rumah Uji/);

  const actRes = resolveAiOutputProject({ mode: 'actions', actions: [{ type: 'toggle_rcc', value: true }], answer: 'OK' });
  assert.equal(actRes.aiMode, 'actions');
  assert.equal(actRes.aiActions.length, 1);
});
