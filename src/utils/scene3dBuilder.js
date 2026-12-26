import * as THREE from 'three';
import { buildWallGeometryWithOpenings, getElementWorldTransform } from '../engine/wallGeometry';
import { buildParametricRoofGeometry, getRoofLocalCorners } from '../engine/roofGeometry';
import { buildCustomQuadPrismGeometry } from '../engine/elementHandles';
import { buildStairPrimitives } from '../engine/stairGeometry';
import { isCurvedWall, buildCurvedWallParts, getWallCurveParams } from '../engine/curvedWallGeometry';
import { isGlassWall, buildGlassWallParts } from '../engine/glassWallGeometry';
import { hasWallTopRailing, buildWallTopRailingPrimitives } from '../engine/wallRailingGeometry';
import { getFloorTileMeta } from '../engine/floorTileStudio';
import { buildMouldingRunGeometries, getMouldingMeta } from '../engine/mouldingCatalog';
import { getSengRoofMeta, buildCorrugatedSengGeometry } from '../engine/sengRoofCatalog';
import { getCementHexByTone, PBR_3D_CATALOG } from '../engine/pbrTextureStudio';
import { computePoolMetrics } from '../engine/poolGeometry';
import {
  getStairwellCutoutsForSlab,
  buildSlabGeometryWithStairwellHoles,
  buildStairwellGuardrailPrimitives,
} from '../engine/stairwellEngine';
import {
  isCurvedOpeningStyle,
  buildArchedFrameGeometry,
  buildHalfArchDoorLeafGeometry,
  buildArchPaneGeometry,
  buildOculusRingGeometry,
  buildCylindricalPanelGeometry,
} from '../engine/curvedOpeningGeometry';

function createStdMat(hexColor, options = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor || '#94a3b8'),
    roughness: options.roughness ?? 0.6,
    metalness: options.metalness ?? 0.08,
    transparent: Boolean(options.opacity !== undefined && options.opacity < 1),
    opacity: options.opacity ?? 1,
    side: THREE.DoubleSide,
  });
}

function addPartMesh(parent, geometry, material, name, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], meta = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.userData = { ...meta };
  parent.add(mesh);
  return mesh;
}

function buildHostedOpeningGroup(opening, allElements, materials) {
  const tf = getElementWorldTransform(opening, allElements);
  const [ow, oh, od] = opening.dimensions;
  const matSpec = materials[opening.material] || (opening.type === 'door' ? materials.wood : materials.glass);
  const group = new THREE.Group();
  group.name = opening.name || opening.id;
  group.position.set(tf.position[0], tf.position[1], tf.position[2]);
  group.rotation.set(tf.rotation[0], tf.rotation[1], tf.rotation[2]);

  const frameT = 0.06;
  const innerW = Math.max(0.2, ow - frameT * 2);
  const innerH = Math.max(0.2, oh - frameT * (opening.type === 'window' ? 2 : 1));
  const frameMat = createStdMat('#334155', { roughness: 0.45, metalness: 0.2 });
  const leafMat = createStdMat(matSpec?.color || '#854d0e', {
    roughness: opening.type === 'window' ? 0.15 : 0.55,
    metalness: opening.type === 'window' ? 0.2 : 0.05,
    opacity: opening.type === 'window' ? 0.48 : 1,
  });
  const glassMat = createStdMat('#38bdf8', { roughness: 0.12, metalness: 0.25, opacity: 0.45 });
  const handleMat = createStdMat('#fbbf24', { roughness: 0.2, metalness: 0.85 });

  const meta = { bimType: opening.type, bimName: opening.name, levelId: opening.levelId };

  if (isCurvedOpeningStyle(opening)) {
    const style = opening.type === 'door' ? opening.doorStyle : opening.windowStyle;
    const fCol = opening.frameColor || '#334155';
    const cFrameMat = createStdMat(fCol, { roughness: 0.4, metalness: 0.4 });
    const hostW = allElements.find((e) => e.id === opening.hostId);
    const hostR = hostW && isCurvedWall(hostW) ? getWallCurveParams(hostW).radius : null;
    const rad = Math.max(ow * 0.65, Number(opening.openingRadius) || hostR || Math.max(ow * 0.85, 2.8));
    const halfArc = Math.min(Math.PI * 0.45, ow / (2 * rad));
    const archRatio = Number(opening.archRatio) || 0.36;

    if (style === 'arched_double') {
      addPartMesh(group, buildArchedFrameGeometry(ow, oh, od, frameT, archRatio), cFrameMat, `${opening.name}_ArchFrame`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      const ah = Math.min(innerW / 2, innerH * archRatio);
      addPartMesh(group, buildHalfArchDoorLeafGeometry(innerW / 2 - 0.01, innerH, 0.05, ah, 'left'), leafMat, `${opening.name}_LeafL`, [-innerW / 2, -frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildHalfArchDoorLeafGeometry(innerW / 2 - 0.01, innerH, 0.05, ah, 'right'), leafMat, `${opening.name}_LeafR`, [innerW / 2, -frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
    } else if (style === 'arched_classic') {
      addPartMesh(group, buildArchedFrameGeometry(ow, oh, od, frameT, archRatio), cFrameMat, `${opening.name}_ArchFrame`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildArchPaneGeometry(innerW, innerH, 0.026, archRatio), glassMat, `${opening.name}_ArchGlass`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
    } else if (style === 'oculus_round') {
      const oR = Math.min(ow, oh) / 2;
      const iR = Math.max(0.12, oR - frameT * 1.15);
      addPartMesh(group, buildOculusRingGeometry(oR, iR, od), cFrameMat, `${opening.name}_OculusFrame`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.CylinderGeometry(iR, iR, 0.028, 28), glassMat, `${opening.name}_OculusGlass`, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], meta);
    } else if (style === 'curved_sliding') {
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 18), cFrameMat, `${opening.name}_TrackTop`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, -oh / 2, -oh / 2 + 0.035, od, 0, 18), cFrameMat, `${opening.name}_TrackBot`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, -oh / 2 + 0.03, oh / 2 - frameT, 0.035, 0, 18), glassMat, `${opening.name}_CurvedGlass`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
    } else if (style === 'curved_pivot') {
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 16), cFrameMat, `${opening.name}_Head`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc * 0.92, halfArc * 0.92, -oh / 2 + 0.01, oh / 2 - frameT, 0.065, 0, 16), leafMat, `${opening.name}_CurvedLeaf`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
    } else {
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, oh / 2 - frameT, oh / 2, od, 0, 20), cFrameMat, `${opening.name}_Head`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc, halfArc, -oh / 2, -oh / 2 + frameT, od + 0.04, 0, 20), cFrameMat, `${opening.name}_Sill`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, buildCylindricalPanelGeometry(rad, -halfArc * 0.96, halfArc * 0.96, -oh / 2 + frameT, oh / 2 - frameT, 0.028, 0, 20), glassMat, `${opening.name}_PanoGlass`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
    }
    return group;
  }

  if (
    (opening.type === 'door' && (opening.doorStyle === 'empty_opening' || opening.doorStyle === 'empty_arch')) ||
    (opening.type === 'window' && opening.windowStyle === 'empty_opening')
  ) {
    return group;
  }

  // Kusen Atas, Kiri, Kanan
  addPartMesh(group, new THREE.BoxGeometry(ow, frameT, od), frameMat, `${opening.name}_FrameTop`, [0, oh / 2 - frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
  addPartMesh(group, new THREE.BoxGeometry(frameT, oh, od), frameMat, `${opening.name}_FrameL`, [-ow / 2 + frameT / 2, 0, 0], [0, 0, 0], [1, 1, 1], meta);
  addPartMesh(group, new THREE.BoxGeometry(frameT, oh, od), frameMat, `${opening.name}_FrameR`, [ow / 2 - frameT / 2, 0, 0], [0, 0, 0], [1, 1, 1], meta);

  if (opening.type === 'window') {
    addPartMesh(group, new THREE.BoxGeometry(ow + 0.04, frameT * 1.15, od + 0.05), frameMat, `${opening.name}_Sill`, [0, -oh / 2 + frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
    addPartMesh(group, new THREE.BoxGeometry(0.045, innerH, od * 0.48), frameMat, `${opening.name}_Mullion`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
    addPartMesh(group, new THREE.BoxGeometry(innerW, innerH, 0.03), glassMat, `${opening.name}_Glass`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
  } else {
    const style = opening.doorStyle || 'panel';
    if (style === 'sliding') {
      addPartMesh(group, new THREE.BoxGeometry(innerW / 2 + 0.04, innerH, 0.04), glassMat, `${opening.name}_SlideL`, [-innerW / 4 + 0.03, -frameT / 2, 0.03], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.BoxGeometry(innerW / 2 + 0.04, innerH, 0.04), glassMat, `${opening.name}_SlideR`, [innerW / 4 - 0.03, -frameT / 2, -0.03], [0, 0, 0], [1, 1, 1], meta);
    } else if (style === 'french') {
      addPartMesh(group, new THREE.BoxGeometry(innerW / 2 - 0.02, innerH, 0.05), leafMat, `${opening.name}_LeafL`, [-innerW / 4, -frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.BoxGeometry(innerW / 2 - 0.02, innerH, 0.05), leafMat, `${opening.name}_LeafR`, [innerW / 4, -frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.BoxGeometry(innerW * 0.35, innerH * 0.65, 0.06), glassMat, `${opening.name}_GlassL`, [-innerW / 4, -frameT / 2 + 0.1, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.BoxGeometry(innerW * 0.35, innerH * 0.65, 0.06), glassMat, `${opening.name}_GlassR`, [innerW / 4, -frameT / 2 + 0.1, 0], [0, 0, 0], [1, 1, 1], meta);
    } else {
      addPartMesh(group, new THREE.BoxGeometry(innerW, innerH, 0.055), leafMat, `${opening.name}_Leaf`, [0, -frameT / 2, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(group, new THREE.CylinderGeometry(0.016, 0.016, style === 'pivot' ? 1.0 : 0.16, 10), handleMat, `${opening.name}_Handle`, [innerW * 0.36, -0.05, 0.065], [0, 0, 0], [1, 1, 1], meta);
    }
  }

  return group;
}

function appendRoofAddonsToGroup(parent, roofEl) {
  const addons = roofEl.roofAddons || {};
  const [w, h, d] = roofEl.dimensions;
  const style = roofEl.roofStyle || 'hip';
  const ridgeAxis = roofEl.ridgeAxis || (w >= d ? 'x' : 'z');
  const hh = h / 2;
  const spanAlong = ridgeAxis === 'x' ? w : d;
  const spanCross = ridgeAxis === 'x' ? d : w;
  const pitchAngle = Math.atan2(h, Math.max(0.5, spanCross / 2));

  const holder = new THREE.Group();
  holder.name = `${roofEl.name}_Addons`;
  holder.rotation.set(0, ridgeAxis === 'x' ? 0 : Math.PI / 2, 0);
  const meta = { bimType: 'roof', bimName: `${roofEl.name} Addon`, levelId: roofEl.levelId };

  if (addons.dormer && style !== 'flat' && style !== 'butterfly' && style !== 'dome') {
    const bodyMat = createStdMat('#e2e8f0');
    const capMat = createStdMat('#475569');
    const glassMat = createStdMat('#38bdf8', { opacity: 0.65, roughness: 0.15 });
    const dormerW = Math.min(1.15, spanAlong * 0.18);
    const dormerH = Math.min(1.05, h * 0.52);
    const dormerD = Math.min(1.1, spanCross * 0.22);
    const zOut = style === 'mansard' ? spanCross * 0.42 : style === 'gambrel' ? spanCross * 0.36 : spanCross * 0.26;
    const yPos = -hh + h * 0.4;
    [-spanAlong * 0.22, spanAlong * 0.22].forEach((dx, i) => {
      addPartMesh(holder, new THREE.BoxGeometry(dormerW, dormerH, dormerD), bodyMat, `Dormer_${i + 1}`, [dx, yPos, zOut], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(holder, new THREE.ConeGeometry(dormerW * 0.78, 0.32, 4), capMat, `DormerCap_${i + 1}`, [dx, yPos + dormerH / 2 + 0.14, zOut + 0.05], [0, Math.PI / 4, 0], [1, 1, 1], meta);
      addPartMesh(holder, new THREE.BoxGeometry(dormerW * 0.66, dormerH * 0.68, 0.04), glassMat, `DormerGlass_${i + 1}`, [dx, yPos, zOut + dormerD / 2 + 0.02], [0, 0, 0], [1, 1, 1], meta);
    });
  }

  if (addons.skylight && style !== 'dome') {
    const frameMat = createStdMat('#1e293b');
    const glassMat = createStdMat('#38bdf8', { opacity: 0.62, roughness: 0.12 });
    const sw = Math.min(1.2, spanAlong * 0.18);
    const sd = Math.min(1.1, spanCross * 0.22);
    const yMid = style === 'flat' ? -hh + Math.min(0.24, h * 0.45) + 0.14 : style === 'mansard' ? hh + 0.05 : -hh + h * 0.56;
    const zMid = style === 'flat' || style === 'mansard' ? 0 : spanCross * 0.24;
    const rx = style === 'flat' || style === 'mansard' ? 0 : style === 'butterfly' ? -pitchAngle * 0.65 : pitchAngle;
    addPartMesh(holder, new THREE.BoxGeometry(sw, 0.08, sd), frameMat, 'SkylightFrame', [0, yMid, zMid], [rx, 0, 0], [1, 1, 1], meta);
    addPartMesh(holder, new THREE.BoxGeometry(sw * 0.88, 0.05, sd * 0.88), glassMat, 'SkylightGlass', [0, yMid + 0.03, zMid], [rx, 0, 0], [1, 1, 1], meta);
  }

  if (addons.chimney) {
    const brickMat = createStdMat('#9a3412', { roughness: 0.8 });
    const capMat = createStdMat('#475569');
    const chH = h * 0.95 + 0.55;
    addPartMesh(holder, new THREE.BoxGeometry(0.58, chH, 0.58), brickMat, 'ChimneyBody', [spanAlong * 0.26, hh * 0.35, -spanCross * 0.18], [0, 0, 0], [1, 1, 1], meta);
    addPartMesh(holder, new THREE.BoxGeometry(0.74, 0.1, 0.74), capMat, 'ChimneyCap', [spanAlong * 0.26, hh * 0.35 + chH / 2 + 0.06, -spanCross * 0.18], [0, 0, 0], [1, 1, 1], meta);
  }

  if (addons.solar && style !== 'dome') {
    const solMat = createStdMat('#1e3a8a', { metalness: 0.65, roughness: 0.22 });
    const isFlatOrMansard = style === 'flat' || style === 'mansard';
    const yPos = isFlatOrMansard ? (style === 'flat' ? -hh + Math.min(0.24, h * 0.45) + 0.22 : hh + 0.16) : -hh + h * 0.54;
    const zPos = isFlatOrMansard ? 0 : -spanCross * 0.25;
    const rx = isFlatOrMansard ? -0.22 : style === 'butterfly' ? pitchAngle * 0.65 : -pitchAngle;
    [-spanAlong * 0.22, 0, spanAlong * 0.22].forEach((px, i) => {
      addPartMesh(holder, new THREE.BoxGeometry(Math.min(1.35, spanAlong * 0.19), 0.06, Math.min(1.5, spanCross * 0.28)), solMat, `SolarPanel_${i + 1}`, [px, yPos, zPos], [rx, 0, 0], [1, 1, 1], meta);
    });
  }

  if (addons.cupola && style !== 'butterfly' && style !== 'shed') {
    const baseMat = createStdMat('#e2e8f0');
    const capMat = createStdMat('#334155', { metalness: 0.4 });
    addPartMesh(holder, new THREE.CylinderGeometry(0.48, 0.54, 0.72, 8), baseMat, 'CupolaBase', [0, hh + 0.42, 0], [0, 0, 0], [1, 1, 1], meta);
    addPartMesh(holder, new THREE.ConeGeometry(0.62, 0.46, 8), capMat, 'CupolaRoof', [0, hh + 1.0, 0], [0, 0, 0], [1, 1, 1], meta);
  }

  if (addons.gutter && style !== 'dome') {
    const gutMat = createStdMat('#475569', { metalness: 0.6, roughness: 0.35 });
    if (style === 'butterfly') {
      addPartMesh(holder, new THREE.BoxGeometry(spanAlong + 0.14, 0.14, 0.24), gutMat, 'ButterflyValleyGutter', [0, -hh + Math.min(0.28, h * 0.22) + 0.04, 0], [0, 0, 0], [1, 1, 1], meta);
    } else {
      addPartMesh(holder, new THREE.BoxGeometry(spanAlong + 0.1, 0.11, 0.12), gutMat, 'GutterFront', [0, -hh - 0.04, spanCross / 2 + 0.06], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(holder, new THREE.BoxGeometry(spanAlong + 0.1, 0.11, 0.12), gutMat, 'GutterBack', [0, -hh - 0.04, -spanCross / 2 - 0.06], [0, 0, 0], [1, 1, 1], meta);
    }
  }

  if (addons.clerestory) {
    const glassMat = createStdMat('#38bdf8', { opacity: 0.65, roughness: 0.15 });
    if (style === 'gable' || style === 'gambrel') {
      addPartMesh(holder, new THREE.BoxGeometry(0.08, Math.min(0.85, h * 0.42), Math.min(1.1, spanCross * 0.24)), glassMat, 'ClerestoryL', [-spanAlong / 2 - 0.02, -hh + h * 0.45, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(holder, new THREE.BoxGeometry(0.08, Math.min(0.85, h * 0.42), Math.min(1.1, spanCross * 0.24)), glassMat, 'ClerestoryR', [spanAlong / 2 + 0.02, -hh + h * 0.45, 0], [0, 0, 0], [1, 1, 1], meta);
    } else if (style === 'shed' || style === 'butterfly') {
      addPartMesh(holder, new THREE.BoxGeometry(spanAlong * 0.72, Math.min(0.55, h * 0.35), 0.08), glassMat, 'ClerestoryFront', [0, -hh + h * 0.58, spanCross / 2 + 0.02], [0, 0, 0], [1, 1, 1], meta);
    }
  }

  if (holder.children.length > 0) {
    parent.add(holder);
  }
}

/**
 * Membangun Three.js Group utuh dari seluruh elemen BIM 3D-PR4Y untuk kebutuhan Export GLB, Blender .py, & SketchUp (.dae / .rb).
 */
export function buildBimThreeScene(elements, materials, families = [], projectName = '3D-PR4Y-Model', levels = []) {
  const root = new THREE.Group();
  root.name = projectName.replace(/[^a-zA-Z0-9_-]/g, '_') || '3D_PR4Y_Model';

  for (const el of elements) {
    if (el.hostId) {
      root.add(buildHostedOpeningGroup(el, elements, materials));
      continue;
    }

    const [w, h, d] = el.dimensions;
    const rawMatSpec = materials[el.material] || materials.concrete || { color: '#94a3b8' };
    const pbrMatch = el.pbrTextureId ? PBR_3D_CATALOG.find((p) => p.id === el.pbrTextureId) : null;
    const resolvedHex =
      el.finishMode === 'aci'
        ? el.customColor || getCementHexByTone(el.cementTone)
        : el.finishMode === 'paint'
        ? el.customColor || rawMatSpec.color
        : el.finishMode === 'pbr'
        ? el.customColor || pbrMatch?.defaultColor || rawMatSpec.color
        : el.customColor || rawMatSpec.color;
    const matSpec = { ...rawMatSpec, color: resolvedHex };
    const meta = { bimType: el.type, bimName: el.name, levelId: el.levelId, materialKey: el.material };

    if (el.type === 'wall') {
      const hosted = elements.filter((o) => o.hostId === el.id && (o.type === 'door' || o.type === 'window'));
      if (isGlassWall(el)) {
        const gwGroup = new THREE.Group();
        gwGroup.name = el.name || el.id;
        gwGroup.position.set(el.position[0], el.position[1], el.position[2]);
        gwGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
        const gParts = buildGlassWallParts(el, hosted);
        const alumMat = createStdMat(gParts.params.alumSpec.hex, { roughness: gParts.params.alumSpec.roughness, metalness: gParts.params.alumSpec.metalness });
        const glassMat = createStdMat(gParts.params.tintSpec.hex, { roughness: gParts.params.tintSpec.roughness, metalness: gParts.params.tintSpec.metalness, opacity: gParts.params.tintSpec.opacity });
        const spiderMat = createStdMat('#e2e8f0', { roughness: 0.18, metalness: 0.9 });
        gParts.frameBoxes.forEach((b, idx) => addPartMesh(gwGroup, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), alumMat, `${el.name}_AlumFrame_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        gParts.kickplateBoxes.forEach((b, idx) => addPartMesh(gwGroup, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), alumMat, `${el.name}_Kickplate_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        gParts.glassBoxes.forEach((b, idx) => addPartMesh(gwGroup, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), glassMat, `${el.name}_Glass_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        gParts.spiderParts.forEach((sp, idx) => addPartMesh(gwGroup, new THREE.BoxGeometry(0.16, 0.16, 0.05), spiderMat, `${el.name}_Spider_${idx + 1}`, sp.pos, [0, sp.rotY, 0], [1, 1, 1], meta));
        gParts.curvedFrameGeoms.forEach((g, idx) => addPartMesh(gwGroup, g, alumMat, `${el.name}_CurvedAlum_${idx + 1}`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta));
        gParts.curvedGlassGeoms.forEach((g, idx) => addPartMesh(gwGroup, g, glassMat, `${el.name}_CurvedGlass_${idx + 1}`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta));
        root.add(gwGroup);
      } else if (isCurvedWall(el)) {
        const cwGroup = new THREE.Group();
        cwGroup.name = el.name || el.id;
        cwGroup.position.set(el.position[0], el.position[1], el.position[2]);
        cwGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
        const parts = buildCurvedWallParts(el, hosted);
        const wallMat = createStdMat(matSpec.color, { roughness: 0.68 });
        const trimMat = createStdMat('#cbd5e1', { roughness: 0.6 });
        const metalMat = createStdMat('#334155', { roughness: 0.3, metalness: 0.72 });
        const glassMat = createStdMat('#38bdf8', { roughness: 0.1, metalness: 0.25, opacity: 0.38 });
        const woodMat = createStdMat('#a16207', { roughness: 0.55 });
        if (parts.mainGeom) addPartMesh(cwGroup, parts.mainGeom, wallMat, `${el.name}_Main`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        if (parts.copingGeom) addPartMesh(cwGroup, parts.copingGeom, trimMat, `${el.name}_Coping`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        if (parts.baseGeom) addPartMesh(cwGroup, parts.baseGeom, createStdMat('#94a3b8'), `${el.name}_Base`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        if (parts.anchorPier) addPartMesh(cwGroup, parts.anchorPier, trimMat, `${el.name}_AnchorPier`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        if (parts.frameGeom) addPartMesh(cwGroup, parts.frameGeom, metalMat, `${el.name}_Frame`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        if (parts.glassGeom) addPartMesh(cwGroup, parts.glassGeom, glassMat, `${el.name}_Glass`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
        parts.slats.forEach((s, idx) => {
          addPartMesh(cwGroup, new THREE.BoxGeometry(s.size[0], s.size[1], s.size[2]), woodMat, `${el.name}_Slat_${idx + 1}`, s.pos, [0, s.rotY, 0], [1, 1, 1], meta);
        });
        root.add(cwGroup);
      } else {
        const geom = buildWallGeometryWithOpenings(w, h, d, hosted, el.miterEnds);
        const mat = createStdMat(matSpec.color, { roughness: 0.72 });
        addPartMesh(root, geom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
      }
      if (hasWallTopRailing(el)) {
        const railGrp = new THREE.Group();
        railGrp.name = `${el.name || el.id}_Railing`;
        railGrp.position.set(el.position[0], el.position[1], el.position[2]);
        railGrp.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
        const rBuilt = buildWallTopRailingPrimitives(el);
        const rMetalMat = createStdMat(rBuilt.params.finishSpec.hex, { roughness: rBuilt.params.finishSpec.roughness, metalness: rBuilt.params.finishSpec.metalness });
        const rWoodMat = createStdMat('#a16207', { roughness: 0.55 });
        const rGlassMat = createStdMat('#bae6fd', { roughness: 0.1, metalness: 0.25, opacity: 0.35 });
        rBuilt.metalBoxes.forEach((b, idx) => addPartMesh(railGrp, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), rMetalMat, `${el.name}_RailBar_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        rBuilt.spearCones.forEach((sp, idx) => addPartMesh(railGrp, new THREE.ConeGeometry(sp.radius, sp.height, 4), rMetalMat, `${el.name}_RailSpear_${idx + 1}`, sp.pos, [0, 0, 0], [1, 1, 1], meta));
        rBuilt.woodBoxes.forEach((b, idx) => addPartMesh(railGrp, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), rWoodMat, `${el.name}_RailWood_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        rBuilt.glassBoxes.forEach((b, idx) => addPartMesh(railGrp, new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]), b.isPerforatedMetal ? rMetalMat : rGlassMat, `${el.name}_RailPanel_${idx + 1}`, b.pos, [0, b.rotY, 0], [1, 1, 1], meta));
        root.add(railGrp);
      }
    } else if (el.type === 'roof' && (el.roofCoveringType !== 'seng' || el.roofStyle === 'flat' || el.roofStyle === 'dome')) {
      const roofGroup = new THREE.Group();
      roofGroup.name = el.name || el.id;
      roofGroup.position.set(el.position[0], el.position[1], el.position[2]);
      roofGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);

      const corners = getRoofLocalCorners(el);
      const geom = buildParametricRoofGeometry(w, h, d, {
        roofStyle: el.roofStyle || 'hip',
        ridgeAxis: el.ridgeAxis || (w >= d ? 'x' : 'z'),
        corners,
        ridgeHeightStart: el.ridgeHeightStart,
        ridgeHeightEnd: el.ridgeHeightEnd,
        valleyExtendStart: el.valleyExtendStart,
        valleyExtendEnd: el.valleyExtendEnd,
      });
      const mat = el.roofStyle === 'flat'
        ? createStdMat('#999999', { roughness: 0.9, metalness: 0 })
        : createStdMat(matSpec.color || '#991b1b', { roughness: 0.62 });
      addPartMesh(roofGroup, geom, mat, `${el.name || el.id}_Main`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      appendRoofAddonsToGroup(roofGroup, el);
      root.add(roofGroup);
    } else if (el.type === 'stair') {
      const stairGroup = new THREE.Group();
      stairGroup.name = el.name || el.id;
      stairGroup.position.set(el.position[0], el.position[1], el.position[2]);
      stairGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
      const { primitives, curves, glassRibbons } = buildStairPrimitives(el, levels);

      const matMap = {
        wood_tread: createStdMat('#b47842', { roughness: 0.52 }),
        oak_tread: createStdMat('#b47842', { roughness: 0.52 }),
        walnut_tread: createStdMat('#6b3e26', { roughness: 0.48 }),
        riser: createStdMat('#f1f5f9', { roughness: 0.7 }),
        concrete_body: createStdMat('#cbd5e1', { roughness: 0.7 }),
        concrete_wall: createStdMat('#cbd5e1', { roughness: 0.72 }),
        landing: createStdMat('#cbd5e1', { roughness: 0.68 }),
        polished_concrete: createStdMat('#d6d3d1', { roughness: 0.32, metalness: 0.12 }),
        stringer: createStdMat('#475569', { roughness: 0.32, metalness: 0.75 }),
        hidden_steel: createStdMat('#475569', { roughness: 0.32, metalness: 0.75 }),
        metal_core: createStdMat('#475569', { roughness: 0.3, metalness: 0.78 }),
        metal_tread: createStdMat('#64748b', { roughness: 0.35, metalness: 0.72 }),
        handrail: createStdMat('#cbd5e1', { roughness: 0.2, metalness: 0.88 }),
        steel_post: createStdMat('#94a3b8', { roughness: 0.25, metalness: 0.82 }),
        steel_bracket: createStdMat('#cbd5e1', { roughness: 0.2, metalness: 0.88 }),
        led: createStdMat('#fef08a', { roughness: 0.2, metalness: 0.1 }),
      };
      const glassMat = createStdMat('#bae6fd', { roughness: 0.1, metalness: 0.2, opacity: 0.36 });

      primitives.forEach((p, idx) => {
        const g =
          p.shape === 'cylinder'
            ? new THREE.CylinderGeometry(p.size[0] / 2, p.size[2] / 2, p.size[1], 16)
            : new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
        addPartMesh(stairGroup, g, matMap[p.role] || matMap.landing, `${el.name}_${p.role}_${idx + 1}`, p.pos, p.rot, [1, 1, 1], meta);
      });

      curves.forEach((c, idx) => {
        if (!c.points || c.points.length < 2) return;
        const curve = new THREE.CatmullRomCurve3(c.points.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2])));
        const tg = new THREE.TubeGeometry(curve, Math.max(12, Math.min(64, c.points.length * 3)), c.radius || 0.026, 8, false);
        addPartMesh(stairGroup, tg, matMap[c.role] || matMap.handrail, `${el.name}_Curve_${idx + 1}`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      });

      glassRibbons.forEach((r, idx) => {
        if (!r.bottomPts || r.bottomPts.length < 2) return;
        const pos = [];
        for (let i = 0; i < r.bottomPts.length - 1; i++) {
          const b0 = r.bottomPts[i], b1 = r.bottomPts[i + 1], t0 = r.topPts[i], t1 = r.topPts[i + 1];
          pos.push(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], t1[0], t1[1], t1[2]);
          pos.push(b0[0], b0[1], b0[2], t1[0], t1[1], t1[2], t0[0], t0[1], t0[2]);
        }
        const gg = new THREE.BufferGeometry();
        gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        gg.computeVertexNormals();
        addPartMesh(stairGroup, gg, glassMat, `${el.name}_Glass_${idx + 1}`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      });

      const guard = buildStairwellGuardrailPrimitives(el, levels);
      const vPostMat = createStdMat('#334155', { roughness: 0.28, metalness: 0.78 });
      const vRailMat = createStdMat(el.voidRailingStyle === 'wood_glass' ? '#854d0e' : '#e2e8f0', { roughness: 0.25, metalness: 0.8 });
      const vGlassMat = createStdMat('#bae6fd', { roughness: 0.1, metalness: 0.2, opacity: 0.34 });
      const vLinerMat = createStdMat('#e2e8f0', { roughness: 0.55 });
      guard.liners.forEach((ln, idx) => {
        addPartMesh(stairGroup, new THREE.BoxGeometry(ln.size[0], ln.size[1], ln.size[2]), vLinerMat, `${el.name}_VoidLiner_${idx + 1}`, ln.pos, [0, 0, 0], [1, 1, 1], meta);
      });
      guard.rails.forEach((seg, idx) => {
        seg.posts.forEach((pPos, pi) => {
          addPartMesh(stairGroup, new THREE.BoxGeometry(0.048, seg.railH, 0.048), vPostMat, `${el.name}_VPost_${idx}_${pi}`, pPos, [0, 0, 0], [1, 1, 1], meta);
        });
        addPartMesh(stairGroup, new THREE.BoxGeometry(seg.len + 0.05, 0.055, 0.062), vRailMat, `${el.name}_VHandrail_${idx}`, [seg.mx, seg.yFloor + seg.railH, seg.mz], [0, seg.yaw, 0], [1, 1, 1], meta);
        if (seg.style !== 'steel_bars') {
          addPartMesh(stairGroup, new THREE.BoxGeometry(Math.max(0.08, seg.len - 0.04), seg.railH - 0.14, 0.018), vGlassMat, `${el.name}_VGlass_${idx}`, [seg.mx, seg.yFloor + seg.railH * 0.52, seg.mz], [0, seg.yaw, 0], [1, 1, 1], meta);
        }
      });
      root.add(stairGroup);
    } else if (el.type === 'sengRoof' || (el.type === 'roof' && el.roofCoveringType === 'seng')) {
      const sMeta = getSengRoofMeta(el.sengStyle);
      const sengGroup = new THREE.Group();
      sengGroup.name = el.name || el.id;
      sengGroup.position.set(el.position[0], el.position[1], el.position[2]);
      const ridgeAxis = el.ridgeAxis || (w >= d ? 'x' : 'z');
      const rotZ = ridgeAxis === 'z';
      sengGroup.rotation.set(el.rotation[0], (el.rotation[1] || 0) + (rotZ ? Math.PI / 2 : 0), el.rotation[2]);

      const spanW = rotZ ? d : w;
      const spanD = rotZ ? w : d;
      const isMono = el.sengSlopeMode === 'mono' || el.roofStyle === 'shed' || el.roofStyle === 'flat';
      const pitchDeg = el.roofStyle === 'flat' ? 4 : Math.max(5, Math.min(42, Number(el.pitchDeg) || 22));
      const pitchRad = (pitchDeg * Math.PI) / 180;
      const horizRun = isMono ? spanD : spanD / 2;
      const slopeRun = Math.max(0.6, horizRun / Math.max(0.25, Math.cos(pitchRad)));
      const riseY = Math.sin(pitchRad) * slopeRun;
      const baseY = -h / 2;
      const mat = createStdMat(el.customColor || sMeta.defaultColor, { roughness: sMeta.roughness, metalness: sMeta.metalness, opacity: sMeta.opacity ?? 1 });

      const sides = isMono ? [1] : [-1, 1];
      sides.forEach((sideSign, idx) => {
        const sGeom = buildCorrugatedSengGeometry(sMeta.id, Math.max(0.6, spanW), slopeRun + 0.04, 0.02, el.waveScale || 1);
        const rotX = isMono ? pitchRad : (el.roofStyle === 'butterfly' ? -sideSign * pitchRad : sideSign * pitchRad);
        const midZ = isMono ? 0 : sideSign * (spanD / 4);
        addPartMesh(sengGroup, sGeom, mat, `${el.name || el.id}_Slope${idx + 1}`, [0, baseY + riseY / 2, midZ], [rotX, 0, 0], [1, 1, 1], meta);
      });
      root.add(sengGroup);
    } else if (el.type === 'moulding') {
      const mMeta = getMouldingMeta(el.mouldingStyle);
      const pts = Array.isArray(el.mouldingPoints) && el.mouldingPoints.length >= 2 ? el.mouldingPoints : [[-w / 2, 0], [w / 2, 0]];
      const built = buildMouldingRunGeometries(pts, mMeta, {
        flipOutward: Boolean(el.flipOutward),
        scale: Number(el.mouldingScale) || 1,
        closed: Boolean(el.mouldingClosed),
      });
      const mat = createStdMat(el.customColor || mMeta.color, { roughness: mMeta.roughness, metalness: mMeta.metalness });
      addPartMesh(root, built.mainGeom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    } else if (el.type === 'electricity' || el.type === 'pvcPipe') {
      const mat = createStdMat(el.type === 'electricity' ? '#f8fafc' : '#94a3b8', { roughness: 0.3, metalness: el.type === 'electricity' ? 0.5 : 0.1 });
      addPartMesh(root, new THREE.BoxGeometry(w, h, d), mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    } else if (el.type === 'family') {
      const fam = families.find((f) => f.id === el.familyId);
      const famGroup = new THREE.Group();
      famGroup.name = el.name || el.id;
      famGroup.position.set(el.position[0], el.position[1], el.position[2]);
      famGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);

      if (fam && Array.isArray(fam.parts) && fam.parts.length > 0) {
        fam.parts.forEach((p, idx) => {
          const pw = Math.max(0.02, p.relSize[0] * w);
          const ph = Math.max(0.02, p.relSize[1] * h);
          const pd = Math.max(0.02, p.relSize[2] * d);
          const geom =
            p.shape === 'cylinder'
              ? new THREE.CylinderGeometry(pw / 2, pw / 2, ph, 16)
              : p.shape === 'cone'
              ? new THREE.ConeGeometry(pw / 2, ph, 16)
              : new THREE.BoxGeometry(pw, ph, pd);
          const mat = createStdMat(p.color || '#64748b', { opacity: p.opacity ?? 1, roughness: p.roughness ?? 0.45, metalness: p.metalness ?? 0.12 });
          addPartMesh(famGroup, geom, mat, `${el.name}_Part${idx + 1}`, [p.relPos[0] * w, p.relPos[1] * h, p.relPos[2] * d], Array.isArray(p.rot) ? p.rot : [0, 0, 0], [1, 1, 1], meta);
        });
      } else {
        addPartMesh(famGroup, new THREE.BoxGeometry(w, h, d), createStdMat('#64748b'), el.name, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      }
      root.add(famGroup);
    } else if (el.type === 'pool') {
      const pm = computePoolMetrics(el);
      const poolGrp = new THREE.Group();
      poolGrp.name = el.name || el.id;
      poolGrp.position.set(el.position[0], el.position[1], el.position[2]);
      poolGrp.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
      const tileMat = createStdMat(pm.styleMeta.tileBase, { roughness: 0.35 });
      const deckMat = createStdMat(pm.styleMeta.copingColor, { roughness: 0.6 });
      const waterMat = createStdMat(pm.styleMeta.waterTint, { roughness: 0.1, metalness: 0.25, opacity: 0.58 });
      const hhP = pm.depth / 2;
      const cw = pm.copingWidth;
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length + 0.28, 0.14, pm.width + 0.28), tileMat, `${el.name}_Floor`, [0, -hhP + 0.07, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length + 0.28, pm.depth, 0.14), tileMat, `${el.name}_WallN`, [0, 0, -pm.width / 2 - 0.07], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length + 0.28, pm.depth, 0.14), tileMat, `${el.name}_WallS`, [0, 0, pm.width / 2 + 0.07], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(0.14, pm.depth, pm.width), tileMat, `${el.name}_WallW`, [-pm.length / 2 - 0.07, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(0.14, pm.depth, pm.width), tileMat, `${el.name}_WallE`, [pm.length / 2 + 0.07, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length + cw * 2, 0.08, cw), deckMat, `${el.name}_DeckN`, [0, hhP + 0.025, -pm.width / 2 - cw / 2], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length + cw * 2, 0.08, cw), deckMat, `${el.name}_DeckS`, [0, hhP + 0.025, pm.width / 2 + cw / 2], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(cw, 0.08, pm.width), deckMat, `${el.name}_DeckW`, [-pm.length / 2 - cw / 2, hhP + 0.025, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(cw, 0.08, pm.width), deckMat, `${el.name}_DeckE`, [pm.length / 2 + cw / 2, hhP + 0.025, 0], [0, 0, 0], [1, 1, 1], meta);
      addPartMesh(poolGrp, new THREE.BoxGeometry(pm.length - 0.02, 0.04, pm.width - 0.02), waterMat, `${el.name}_Water`, [0, hhP - 0.14, 0], [0, 0, 0], [1, 1, 1], meta);
      root.add(poolGrp);
    } else if (el.type === 'ceiling') {
      const ceilGroup = new THREE.Group();
      ceilGroup.name = el.name || el.id;
      ceilGroup.position.set(el.position[0], el.position[1], el.position[2]);
      ceilGroup.rotation.set(el.rotation[0], el.rotation[1], el.rotation[2]);
      const ceilCutouts = getStairwellCutoutsForSlab(el, elements, levels);
      const mainGeom =
        ceilCutouts.length > 0
          ? buildSlabGeometryWithStairwellHoles(el, ceilCutouts)
          : Array.isArray(el.corners) && el.corners.length === 4
          ? buildCustomQuadPrismGeometry(w, h, d, el.corners)
          : new THREE.BoxGeometry(w, h, d);
      const mainMat = createStdMat(el.ceilingStyle === 'wood_slat' ? '#1e293b' : matSpec.color || '#f8fafc', { roughness: 0.62 });
      addPartMesh(ceilGroup, mainGeom, mainMat, `${el.name}_Main`, [0, 0, 0], [0, 0, 0], [1, 1, 1], meta);
      if (el.ceilingStyle === 'wood_slat' && !el.corners) {
        const slatMat = createStdMat('#92400e', { roughness: 0.52 });
        const cnt = Math.max(6, Math.min(20, Math.round(w / 0.32)));
        for (let i = 0; i < cnt; i++) {
          const sx = -w / 2 + 0.14 + ((w - 0.28) * i) / Math.max(1, cnt - 1);
          addPartMesh(ceilGroup, new THREE.BoxGeometry(0.055, 0.07, d - 0.14), slatMat, `${el.name}_Slat_${i + 1}`, [sx, -h / 2 - 0.035, 0], [0, 0, 0], [1, 1, 1], meta);
        }
      }
      root.add(ceilGroup);
    } else if (el.type === 'pipe') {
      const geom = new THREE.CylinderGeometry(h / 2, h / 2, w, 16);
      geom.rotateZ(Math.PI / 2);
      const mat = createStdMat(matSpec.color || '#0ea5e9', { roughness: 0.3, metalness: 0.2 });
      addPartMesh(root, geom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    } else if (el.type === 'floor') {
      const floorCutouts = getStairwellCutoutsForSlab(el, elements, levels);
      const geom =
        floorCutouts.length > 0
          ? buildSlabGeometryWithStairwellHoles(el, floorCutouts)
          : Array.isArray(el.corners) && el.corners.length === 4
          ? buildCustomQuadPrismGeometry(w, h, d, el.corners)
          : new THREE.BoxGeometry(w, h, d);
      const fTileMeta = el.floorTileType ? getFloorTileMeta(el.floorTileType) : null;
      const mat = createStdMat(el.customColor || fTileMeta?.baseColor || matSpec.color, { roughness: fTileMeta?.roughness ?? 0.65, metalness: fTileMeta?.metalness ?? 0.05, opacity: matSpec.opacity ?? 1 });
      addPartMesh(root, geom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    } else if (el.type === 'room' && Array.isArray(el.corners) && el.corners.length === 4) {
      const geom = buildCustomQuadPrismGeometry(w, h, d, el.corners);
      const mat = createStdMat(matSpec.color, { roughness: 0.65, opacity: 0.28 });
      addPartMesh(root, geom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    } else {
      const geom = new THREE.BoxGeometry(w, h, d);
      const mat = createStdMat(el.previewColor || matSpec.color, {
        roughness: 0.58,
        opacity: el.type === 'room' ? 0.25 : matSpec.opacity ?? 1,
      });
      addPartMesh(root, geom, mat, el.name || el.id, el.position, el.rotation, [1, 1, 1], meta);
    }
  }

  root.updateMatrixWorld(true);
  return root;
}

/**
 * Mengekstrak seluruh mesh dalam Three.js scene menjadi array poligon dunia (verts, faces, normals, color)
 * untuk dikonversi secara akurat ke Blender Python (.py) maupun SketchUp (.dae / .rb).
 */
export function extractWorldMeshesFromScene(rootGroup) {
  rootGroup.updateMatrixWorld(true);
  const extracted = [];
  const tmpV = new THREE.Vector3();

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geom = obj.geometry;
    const posAttr = geom.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return;

    const verts = [];
    for (let i = 0; i < posAttr.count; i++) {
      tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      verts.push([
        Number(tmpV.x.toFixed(4)),
        Number(tmpV.y.toFixed(4)),
        Number(tmpV.z.toFixed(4)),
      ]);
    }

    const faces = [];
    const idxAttr = geom.getIndex();
    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i += 3) {
        faces.push([idxAttr.getX(i), idxAttr.getX(i + 1), idxAttr.getX(i + 2)]);
      }
    } else {
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        faces.push([i, i + 1, i + 2]);
      }
    }

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const color = mat?.color ? `#${mat.color.getHexString()}` : '#94a3b8';
    const r = mat?.color ? Number(mat.color.r.toFixed(4)) : 0.58;
    const g = mat?.color ? Number(mat.color.g.toFixed(4)) : 0.64;
    const b = mat?.color ? Number(mat.color.b.toFixed(4)) : 0.72;
    const opacity = mat?.opacity !== undefined ? Number(mat.opacity.toFixed(3)) : 1.0;
    const roughness = mat?.roughness !== undefined ? Number(mat.roughness.toFixed(3)) : 0.6;
    const metalness = mat?.metalness !== undefined ? Number(mat.metalness.toFixed(3)) : 0.08;

    extracted.push({
      name: obj.name || `Mesh_${extracted.length + 1}`,
      bimType: obj.userData?.bimType || 'general',
      verts,
      faces,
      colorHex: color,
      rgb: [r, g, b],
      opacity,
      roughness,
      metalness,
    });
  });

  return extracted;
}

export function disposeSceneGroup(rootGroup) {
  rootGroup.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    }
  });
}
