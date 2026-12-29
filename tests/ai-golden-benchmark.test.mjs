import { registerHooks } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
      const candidate = path.resolve(path.dirname(fileURLToPath(context.parentURL)), `${specifier}.js`);
      if (fs.existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

import test from 'node:test';
import assert from 'node:assert/strict';

const {
  normalizeSemanticBlueprint,
  getModelCalibrationHints,
  runUnifiedAiQualityGate,
  buildTargetedRepairPrompt,
  buildFallbackTemplateProject,
  evaluateBudgetFit,
  runDesignCriticCheck,
} = await import('../src/engine/aiBlueprintEngine.js');

const {
  classifyPdfPageText,
  extractSpecsFromPageText,
  detectPdfCrossPageConflicts,
  buildMasterBlueprintFromPdfPacket,
  computeTwoPointScale,
  extractFacadeRecipeFromText,
} = await import('../src/engine/pdfPacketIngestor.js');

const { computeTropicalOrientationAdvice, createDefaultSiteConfig } = await import('../src/engine/siteLandEngine.js');
const { applyAiPatchToProject } = await import('../src/engine/aiLayoutValidator.js');
const { INDONESIA_HOUSE_TEMPLATES, buildIndonesiaTemplateProject } = await import('../src/engine/indonesiaHouseTemplates.js');

test('normalizeSemanticBlueprint anchors rooms and site bounds consistently across models', () => {
  const site = createDefaultSiteConfig({ widthM: 9, depthM: 14, roadSide: 'east', northAngle: 90 });
  const bp = normalizeSemanticBlueprint(
    {
      stories: 2,
      roofType: 'limasan',
      rooms: [
        { name: 'R. Tamu', type: 'tamu', targetAreaM2: 18 },
        { name: 'KM Utama', type: 'wc', targetAreaM2: 4 },
        { name: 'Dapur', type: 'dapur', targetAreaM2: 9 },
      ],
    },
    site
  );
  assert.equal(bp.widthM, 9);
  assert.equal(bp.depthM, 14);
  assert.equal(bp.roadSide, 'east');
  assert.equal(bp.northAngle, 90);
  assert.equal(bp.rooms[0].type, 'living');
  assert.equal(bp.rooms[1].type, 'bath');
  assert.equal(bp.rooms[2].type, 'kitchen');
});

test('getModelCalibrationHints delivers strict compact prompts for small/local models and full for flagship models', () => {
  const small = getModelCalibrationHints('gemini', 'gemini-2.5-flash');
  const local = getModelCalibrationHints('proxy', 'llama-8b-local');
  const big = getModelCalibrationHints('claude', 'claude-3-7-sonnet-latest');
  assert.equal(small.tier, 'compact');
  assert.equal(local.tier, 'compact');
  assert.equal(big.tier, 'full');
  assert.match(small.promptAddendum, /blueprint/);
});

test('Locked elements survive AI patch remove/update calls untouched', () => {
  const base = {
    projectName: 'Uji Anchor',
    levels: [{ id: 'L1' }],
    elements: [
      { id: 'w-locked', type: 'wall', position: [1, 1.6, 2], locked: true },
      { id: 'w-free', type: 'wall', position: [0, 1.6, 0], locked: false },
    ],
  };
  const patched = applyAiPatchToProject(base, {
    mode: 'patch',
    remove: ['w-locked', 'w-free'],
    update: [{ id: 'w-locked', position: [99, 99, 99] }],
    add: [{ id: 'w-new', type: 'wall', position: [3, 1.6, 3] }],
  });
  assert.ok(patched.elements.some((e) => e.id === 'w-locked' && e.position[0] === 1));
  assert.equal(patched.elements.some((e) => e.id === 'w-free'), false);
  assert.ok(patched.elements.some((e) => e.id === 'w-new'));
});

test('PDF 3-Stage Ingestion classifies pages, detects conflicts, and merges Master Blueprint', () => {
  assert.equal(classifyPdfPageText('RENCANA ANGGARAN BIAYA (RAB) Total Biaya', 0), 'BOQ_RAB');
  assert.equal(classifyPdfPageText('POTONGAN A-A Detail Pondasi h = 3.6 m', 1), 'POTONGAN');
  assert.equal(classifyPdfPageText('TAMPAK DEPAN Fasad Minimalis', 2), 'TAMPAK');
  assert.equal(classifyPdfPageText('DENAH LANTAI 1 Ruang Tamu Kamar Tidur', 3), 'DENAH');

  const specs = extractSpecsFromPageText('Luas tanah 8 x 12 m, 2 lantai, 3 KT, 2 KM, budget Rp 550 juta, atap limasan, granit 60x60');
  assert.equal(specs.landWidthM, 8);
  assert.equal(specs.landDepthM, 12);
  assert.equal(specs.stories, 2);
  assert.equal(specs.bedrooms, 3);
  assert.equal(specs.budgetIdr, 550_000_000);
  assert.equal(specs.roofStyle, 'hip');

  const packet = buildMasterBlueprintFromPdfPacket([
    { pageNumber: 1, text: 'KAK & RKS: Lebar 8 x 12 m, 3 kamar tidur, budget Rp 600 jt' },
    { pageNumber: 2, text: 'DENAH LANTAI 1: Lebar 7 x 12 m, 2 kamar tidur, ruang tamu' },
    { pageNumber: 3, text: 'POTONGAN A-A: tinggi plafon 3.6 m, atap limas' },
  ]);
  assert.ok(packet.conflicts.length >= 2);
  assert.equal(packet.merged.wallHeightM, 3.6);
  assert.equal(packet.merged.roofStyle, 'hip');

  const scale = computeTwoPointScale({ x: 0, y: 0 }, { x: 200, y: 0 }, 4.0);
  assert.equal(scale.valid, true);
  assert.equal(scale.pixelsPerMeter, 50);

  const facade = extractFacadeRecipeFromText('Fasad industrial abu gelap dengan batu alam, kisi kayu, kanopi kaca dan carport');
  assert.equal(facade.style, 'industrial');
  assert.equal(facade.hasStoneAccent, true);
  assert.equal(facade.hasWoodLouver, true);
  assert.equal(facade.hasGlassCanopy, true);
});

test('Tropical climate orientation, budget-aware fit, repair prompt, and fallback template work cleanly', () => {
  const trop = computeTropicalOrientationAdvice(0, 'west');
  assert.equal(trop.hotWestSide, 'west');
  assert.equal(trop.recommendedOverstekM, 1.2);

  const fb = buildFallbackTemplateProject('ruko 3 lantai', createDefaultSiteConfig({ widthM: 5, depthM: 12 }));
  assert.ok(fb.elements.length > 20);
  assert.equal(fb.usedFallbackTemplateId, 'ruko_3lt_komersial');

  const gateFail = runUnifiedAiQualityGate([], [{ id: 'L1' }], {
    siteConfig: createDefaultSiteConfig({ widthM: 8, depthM: 12 }),
    budgetTargetIdr: 100_000_000,
  });
  assert.ok(gateFail.errors.length >= 2);
  assert.ok(buildTargetedRepairPrompt(gateFail).includes('Perbaiki HANYA'));
  assert.equal(evaluateBudgetFit([{ type: 'floor', dimensions: [10, 0.2, 10] }], 200_000_000).status, 'over');
  assert.ok(runDesignCriticCheck([], [{ id: 'L1' }]).score < 100);
});

test('Golden Benchmark: all 12 built-in Indonesia house templates pass Unified Quality Gate without errors', () => {
  assert.equal(INDONESIA_HOUSE_TEMPLATES.length, 12);
  for (const tpl of INDONESIA_HOUSE_TEMPLATES) {
    const built = buildIndonesiaTemplateProject(tpl.id);
    const gate = runUnifiedAiQualityGate(built.elements, built.levels, {
      siteConfig: createDefaultSiteConfig({
        widthM: Math.max(10, Number(tpl.lotDims?.[0]) || 10),
        depthM: Math.max(14, Number(tpl.lotDims?.[1]) || 14),
      }),
    });
    assert.ok(built.elements.length > 10, `${tpl.id} must have elements`);
    assert.ok(gate.score >= 55, `${tpl.id} quality gate score too low: ${gate.score}`);
    assert.ok(gate.traceLog.length >= 3, `${tpl.id} must produce trace log`);
  }
});
