import React, { useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import {
  getSengRoofMeta,
  getRoofTrussMeta,
  getRoofProceduralTexture,
  isIndividualTileCovering,
  buildRigidRoofSlopeGeometry,
  buildSingleTileGeometry,
  buildSingleNokGeometry,
} from '../engine/sengRoofCatalog';

function computeStrutTransform(pA, pB) {
  const a = new THREE.Vector3(pA[0], pA[1], pA[2]);
  const b = new THREE.Vector3(pB[0], pB[1], pB[2]);
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 0.01) return null;
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const euler = new THREE.Euler().setFromQuaternion(quat);
  return { pos: [mid.x, mid.y, mid.z], rot: [euler.x, euler.y, euler.z], len };
}

function buildExtrudedGableWallGeom(pts2D, thickness) {
  const shp = new THREE.Shape();
  pts2D.forEach(([x, y], idx) => { if (idx === 0) shp.moveTo(x, y); else shp.lineTo(x, y); });
  shp.closePath();
  const geom = new THREE.ExtrudeGeometry(shp, { depth: thickness, bevelEnabled: false });
  geom.translate(0, 0, -thickness / 2);
  geom.computeVertexNormals();
  return geom;
}

function InstancedIndividualTilesGroup({ tileMeta, tileItems, nokItems, baseColorHex, tonalVariation, effectiveGlossy, coverTex, isRoofXray, isHiddenLine = false, isWireframe, clippingPlanes, crispShrink }) {
  const tileMeshRef = useRef(null);
  const nokMeshRef = useRef(null);
  const singleTileGeom = useMemo(() => buildSingleTileGeometry(tileMeta, crispShrink), [tileMeta, crispShrink]);
  const singleNokGeom = useMemo(() => buildSingleNokGeometry(0.30, 0.088, 0.018), []);

  useEffect(() => () => { if (singleTileGeom) singleTileGeom.dispose(); }, [singleTileGeom]);
  useEffect(() => () => { if (singleNokGeom) singleNokGeom.dispose(); }, [singleNokGeom]);

  useEffect(() => {
    const mesh = tileMeshRef.current;
    if (!mesh || tileItems.length === 0) return;
    const dummy = new THREE.Object3D();
    const baseCol = new THREE.Color(baseColorHex);
    const tmpCol = new THREE.Color();
    let seed = 777;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < tileItems.length; i++) {
      const it = tileItems[i];
      dummy.position.copy(it.pos); dummy.quaternion.copy(it.quat); dummy.scale.set(it.scaleX || 1, 1, it.scaleZ || 1); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpCol.copy(baseCol);
      if (tonalVariation && !isRoofXray && !isHiddenLine) {
        const jitter = tileMeta.id === 'genteng_sirap_ulin' ? 0.12 : 0.055;
        tmpCol.offsetHSL((rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.06, (rnd() - 0.5) * jitter);
      }
      mesh.setColorAt(i, tmpCol);
    }
    mesh.count = tileItems.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tileItems, baseColorHex, tonalVariation, isRoofXray, isHiddenLine, tileMeta.id]);

  useEffect(() => {
    const mesh = nokMeshRef.current;
    if (!mesh || nokItems.length === 0) return;
    const dummy = new THREE.Object3D();
    const baseCol = new THREE.Color(baseColorHex);
    const tmpCol = new THREE.Color();
    let seed = 919;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < nokItems.length; i++) {
      const it = nokItems[i];
      dummy.position.copy(it.pos); dummy.quaternion.copy(it.quat); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpCol.copy(baseCol);
      if (tonalVariation && !isRoofXray && !isHiddenLine) tmpCol.offsetHSL(0, 0, (rnd() - 0.5) * 0.04);
      mesh.setColorAt(i, tmpCol);
    }
    mesh.count = nokItems.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [nokItems, baseColorHex, tonalVariation, isRoofXray, isHiddenLine]);

  const rough = isHiddenLine ? 0.94 : isRoofXray ? 0.35 : effectiveGlossy ? 0.16 : 0.88;
  const metal = isHiddenLine ? 0 : isRoofXray ? 0.2 : effectiveGlossy ? 0.08 : 0.03;
  const clearcoat = effectiveGlossy && !isRoofXray && !isHiddenLine ? 0.92 : 0.0;

  return (
    <group>
      {tileItems.length > 0 && (
        <instancedMesh key={'tiles-' + tileItems.length + '-' + tileMeta.id} ref={tileMeshRef} args={[singleTileGeom, undefined, tileItems.length]} castShadow={!isRoofXray && !isHiddenLine} receiveShadow={!isRoofXray && !isHiddenLine} frustumCulled={false}>
          <meshPhysicalMaterial color="#ffffff" bumpMap={!isRoofXray && !isHiddenLine ? coverTex : null} bumpScale={effectiveGlossy ? 0.002 : 0.011} roughness={rough} metalness={metal} clearcoat={clearcoat} clearcoatRoughness={0.12} transparent={isRoofXray} opacity={isRoofXray ? 0.28 : 1.0} depthWrite={!isRoofXray} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
        </instancedMesh>
      )}
      {nokItems.length > 0 && (
        <instancedMesh key={'noks-' + nokItems.length} ref={nokMeshRef} args={[singleNokGeom, undefined, nokItems.length]} castShadow={!isRoofXray && !isHiddenLine} receiveShadow={!isRoofXray && !isHiddenLine} frustumCulled={false}>
          <meshPhysicalMaterial color="#ffffff" bumpMap={!isRoofXray && !isHiddenLine ? coverTex : null} bumpScale={effectiveGlossy ? 0.002 : 0.010} roughness={rough} metalness={metal} clearcoat={clearcoat} clearcoatRoughness={0.12} transparent={isRoofXray} opacity={isRoofXray ? 0.35 : 1.0} depthWrite={!isRoofXray} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
        </instancedMesh>
      )}
    </group>
  );
}

export default function SengRoof3DMesh({ element, isSelected, isXray, isHiddenLine = false, isWireframe, clippingPlanes, explodeCoverExtraY = 0, forceShowFrame = false }) {
  const [rawW, h, rawD] = element.dimensions || [8.0, 1.8, 6.0];
  const isSengMode = element.roofCoveringType === 'seng' || element.type === 'sengRoof';
  const coveringId = isSengMode ? element.sengStyle || 'spandek_gelombang_5' : element.tileStyle || 'genteng_morando';
  const coverMeta = getSengRoofMeta(coveringId);
  const trussMeta = getRoofTrussMeta(element.roofTrussType || 'baja_ringan');
  const useIndividualTiles = !isSengMode && isIndividualTileCovering(coverMeta);

  const ridgeAxis = element.ridgeAxis || (rawW >= rawD ? 'x' : 'z');
  const rotateAxisZ = ridgeAxis === 'z';
  const spanL = Math.max(1.2, rotateAxisZ ? rawD : rawW);
  const spanW = Math.max(1.2, rotateAxisZ ? rawW : rawD);
  const styleRaw = element.roofStyle || (element.type === 'sengRoof' ? 'gable' : 'hip');
  const isMono = element.sengSlopeMode === 'mono' || styleRaw === 'shed';
  const isHip = !isMono && styleRaw === 'hip';
  const isGable = !isMono && !isHip;

  const pitchDeg = Math.max(6, Math.min(42, Number(element.pitchDeg) || (isMono ? 16 : 26)));
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const sinP = Math.sin(pitchRad), cosP = Math.cos(pitchRad), tanP = Math.tan(pitchRad);
  const waveScale = Number(element.waveScale) || 1.0;
  const overhang = Math.max(0, Math.min(1.6, Number(element.overhang ?? 0.5)));
  const showBovenlight = element.hasBovenlight !== false;

  const tilePatternMode = element.tilePattern || 'auto';
  const effectivePattern = tilePatternMode === 'auto' ? (coverMeta.defaultPattern || 'grid') : tilePatternMode;
  const tileGapMm = Math.max(0, Math.min(30, Number(element.tileGapMm ?? 0)));
  const tileTonalVariation = element.tileTonalVariation !== false;

  const inspectMode =
    element.roofCoveringVisible === false
      ? 'frame_only'
      : forceShowFrame && explodeCoverExtraY > 0.05
      ? 'solid'
      : isXray
      ? 'xray'
      : element.roofInspectMode || 'solid';
  const isCutaway = inspectMode === 'cutaway';
  const isFrameOnly = inspectMode === 'frame_only';
  const isRoofXray = inspectMode === 'xray' || isXray;

  const hx = spanL / 2, hz = spanW / 2;
  const wallHalfL = Math.max(0.4, hx - overhang + 0.08), wallHalfW = Math.max(0.4, hz - overhang + 0.08);
  const wallTopLocalY = -h / 2;
  // v37.2-ROOF-FULL-COVER: Sisakan ruang bersih di atas sudut luar kolom & dinding agar tidak menembus atap
  const effectiveOverhangDrop = Math.max(0, overhang - 0.24);
  const yEave = wallTopLocalY + 0.055 - effectiveOverhangDrop * tanP;
  const peakRise = isMono ? spanW * tanP : Math.min(hx, hz) * tanP;
  const yPeak = yEave + peakRise;
  const ridgeHalfX = isHip ? Math.max(0.0, hx - hz) : hx;

  const built = useMemo(() => {
    const coverGeoms = [], ridgeCaps = [], gableWallGeoms = [], trussStruts = [], tileItems = [], nokItems = [];
    const inset = 0.045, yEaveFrame = yEave - inset;
    const gapM = tileGapMm / 1000;
    const approxArea = (spanL * spanW) / Math.max(0.35, cosP);
    const estPcs = approxArea * (coverMeta.pcsPerM2 || 20);
    // v37.1-FAST-ROOF-CAP: Jaga jumlah keping optimal untuk 60 FPS instan pada halaman pertama
    const perfScale = estPcs > 1200 ? Math.min(2.4, Math.sqrt(estPcs / 1100)) : 1.0;
    const rengStep = ((coverMeta.rengCm || 26) / 100) * perfScale / Math.max(0.6, Math.min(1.6, waveScale)) + gapM * 0.8;
    const colStep = ((coverMeta.effWidCm || 20) / 100) * perfScale / Math.max(0.6, Math.min(1.6, waveScale)) + gapM;
    const tileL = ((coverMeta.lenCm || 32) / 100) * perfScale / Math.max(0.6, Math.min(1.6, waveScale));
    const tileScale = perfScale / Math.max(0.6, Math.min(1.6, waveScale));
    const overlapTilt = Math.atan2((coverMeta.thickM || 0.016) * 0.72, Math.max(0.1, rengStep));

    const populateTileSlope = (rotY, eaveOrigin, spanU, maxRunV, hipClipFn) => {
      const slopeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchRad + overlapTilt, rotY, 0, 'YXZ'));
      const axisU = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      const axisUp = new THREE.Vector3(0, sinP, -cosP).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      const axisNorm = new THREE.Vector3(0, cosP, sinP).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      const rowCount = Math.max(1, Math.floor((maxRunV - 0.03) / Math.max(0.08, rengStep)) + 1);
      const cols = Math.floor(spanU / Math.max(0.08, colStep)) + 2;
      for (let r = 0; r < rowCount; r++) {
        const v = r * rengStep + tileL * 0.42;
        if (v > maxRunV - 0.01) continue;
        const stagger = effectivePattern === 'staggered' && r % 2 === 1 ? colStep * 0.5 : 0;
        const startU = -((cols - 1) * colStep) / 2 + stagger;
        for (let c = 0; c < cols; c++) {
          const u = startU + c * colStep;
          if (Math.abs(u) > spanU / 2 - colStep * 0.25) continue;
          if (hipClipFn && !hipClipFn(u, v)) continue;
          const worldPos = eaveOrigin.clone().addScaledVector(axisU, u).addScaledVector(axisUp, v).addScaledVector(axisNorm, 0.008 + gapM * 0.4);
          if (isCutaway && worldPos.x < 0) continue;
          tileItems.push({ pos: worldPos, quat: slopeQuat, scaleX: tileScale, scaleZ: tileScale });
        }
      }
    };

    const populateNokLine = (pA, pB) => {
      const vA = new THREE.Vector3(pA[0], pA[1], pA[2]), vB = new THREE.Vector3(pB[0], pB[1], pB[2]);
      const len = vA.distanceTo(vB);
      if (len < 0.08) return;
      const step = 0.275 + gapM * 0.5;
      const count = Math.max(1, Math.ceil(len / step));
      const dummy = new THREE.Object3D();
      dummy.position.copy(vA); dummy.lookAt(vB);
      const nokQuat = dummy.quaternion.clone();
      for (let i = 0; i < count; i++) {
        const pos = new THREE.Vector3().lerpVectors(vA, vB, (i + 0.5) / count);
        if (isCutaway && pos.x < 0) continue;
        pos.y += gapM * 0.5;
        nokItems.push({ pos, quat: nokQuat });
      }
    };

    if (isHip) {
      const hipRunV = Math.min(hx, hz) / cosP;
      if (useIndividualTiles) {
        const margin = 0.04;
        const fbClip = (u, v) => Math.abs(u) <= hx - v * cosP - margin;
        const lrClip = (u, v) => Math.abs(u) <= hz - v * cosP - margin;
        populateTileSlope(0, new THREE.Vector3(0, yEave, hz), spanL, hipRunV, fbClip);
        populateTileSlope(Math.PI, new THREE.Vector3(0, yEave, -hz), spanL, hipRunV, fbClip);
        populateTileSlope(Math.PI / 2, new THREE.Vector3(hx, yEave, 0), spanW, hipRunV, lrClip);
        populateTileSlope(-Math.PI / 2, new THREE.Vector3(-hx, yEave, 0), spanW, hipRunV, lrClip);
        const nokY = yPeak + 0.028, eaveNokY = yEave + 0.018;
        if (ridgeHalfX > 0.05) populateNokLine([-ridgeHalfX, nokY, 0], [ridgeHalfX, nokY, 0]);
        populateNokLine([-hx, eaveNokY, hz], [-ridgeHalfX, nokY, 0]);
        populateNokLine([-hx, eaveNokY, -hz], [-ridgeHalfX, nokY, 0]);
        populateNokLine([hx, eaveNokY, hz], [ridgeHalfX, nokY, 0]);
        populateNokLine([hx, eaveNokY, -hz], [ridgeHalfX, nokY, 0]);
      } else {
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hx, uMax: hx, vMaxAtU: (u) => Math.max(0, Math.min(hz, hx - Math.abs(u))) / cosP, toWorld: (u, v, wy) => [u, yEave + v * sinP + wy * cosP, hz - v * cosP + wy * sinP], waveScale, cutawayHalf: isCutaway }));
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hx, uMax: hx, vMaxAtU: (u) => Math.max(0, Math.min(hz, hx - Math.abs(u))) / cosP, toWorld: (u, v, wy) => [u, yEave + v * sinP + wy * cosP, -hz + v * cosP - wy * sinP], waveScale, cutawayHalf: false, flipWinding: true }));
        if (!isCutaway) coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hz, uMax: hz, vMaxAtU: (u) => Math.max(0, Math.min(hx, hz - Math.abs(u))) / cosP, toWorld: (u, v, wy) => [hx - v * cosP + wy * sinP, yEave + v * sinP + wy * cosP, u], waveScale, cutawayHalf: false, flipWinding: true }));
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hz, uMax: hz, vMaxAtU: (u) => Math.max(0, Math.min(hx, hz - Math.abs(u))) / cosP, toWorld: (u, v, wy) => [-hx + v * cosP - wy * sinP, yEave + v * sinP + wy * cosP, u], waveScale, cutawayHalf: false }));
        const capY = yPeak + (coverMeta.ribHeightMm || 30) / 1000 + 0.025;
        if (ridgeHalfX > 0.05) { const mr = computeStrutTransform([-ridgeHalfX, capY, 0], [ridgeHalfX, capY, 0]); if (mr) ridgeCaps.push({ ...mr, w: 0.22, d: 0.065 }); }
        [[[-ridgeHalfX, capY, 0], [-hx, yEave + 0.04, hz]], [[-ridgeHalfX, capY, 0], [-hx, yEave + 0.04, -hz]], [[ridgeHalfX, capY, 0], [hx, yEave + 0.04, hz]], [[ridgeHalfX, capY, 0], [hx, yEave + 0.04, -hz]]].forEach(([a, b]) => { const st = computeStrutTransform(a, b); if (st) ridgeCaps.push({ ...st, w: 0.17, d: 0.055 }); });
      }
      const fRx = Math.max(0, ridgeHalfX - 0.08), fHx = Math.max(0.4, hx - 0.14), fHz = Math.max(0.4, hz - 0.14), fPeak = yEaveFrame + Math.min(fHx, fHz) * tanP;
      [[[-fRx, fPeak, 0], [-fHx, yEaveFrame, fHz]], [[-fRx, fPeak, 0], [-fHx, yEaveFrame, -fHz]], [[fRx, fPeak, 0], [fHx, yEaveFrame, fHz]], [[fRx, fPeak, 0], [fHx, yEaveFrame, -fHz]]].forEach(([a, b]) => { const s = computeStrutTransform(a, b); if (s) trussStruts.push({ ...s, kind: 'rafter' }); });
      if (fRx > 0.05) { const s = computeStrutTransform([-fRx, fPeak, 0], [fRx, fPeak, 0]); if (s) trussStruts.push({ ...s, kind: 'rafter' }); }
      const nTruss = Math.max(2, Math.min(7, Math.round((fRx * 2) / 1.4) + 2));
      for (let i = 0; i < nTruss; i++) {
        const tx = fRx > 0.05 ? -fRx + (fRx * 2 * i) / Math.max(1, nTruss - 1) : 0;
        [computeStrutTransform([tx, yEaveFrame, -fHz], [tx, fPeak, 0]), computeStrutTransform([tx, yEaveFrame, fHz], [tx, fPeak, 0]), computeStrutTransform([tx, wallTopLocalY + 0.04, -wallHalfW], [tx, wallTopLocalY + 0.04, wallHalfW]), computeStrutTransform([tx, wallTopLocalY + 0.04, 0], [tx, fPeak - 0.03, 0])].forEach((st) => st && trussStruts.push({ ...st, kind: 'rafter' }));
      }
      for (let r = 1; r <= 3; r++) {
        const frac = r / 4, ry = yEaveFrame + (fPeak - yEaveFrame) * frac, rHx = fHx - (fHx - fRx) * frac, rHz = fHz * (1 - frac);
        [[[-rHx, ry, rHz], [rHx, ry, rHz]], [[-rHx, ry, -rHz], [rHx, ry, -rHz]], [[-rHx, ry, -rHz], [-rHx, ry, rHz]], [[rHx, ry, -rHz], [rHx, ry, rHz]]].forEach(([a, b]) => { const s = computeStrutTransform(a, b); if (s) trussStruts.push({ ...s, kind: 'purlin' }); });
      }
    }

    if (isGable) {
      const slopeRun = hz / cosP;
      if (useIndividualTiles) {
        populateTileSlope(0, new THREE.Vector3(0, yEave, hz), spanL, slopeRun, null);
        populateTileSlope(Math.PI, new THREE.Vector3(0, yEave, -hz), spanL, slopeRun, null);
        populateNokLine([-hx, yPeak + 0.025, 0], [hx, yPeak + 0.025, 0]);
      } else {
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hx, uMax: hx, vMaxAtU: () => slopeRun, toWorld: (u, v, wy) => [u, yEave + v * sinP + wy * cosP, hz - v * cosP + wy * sinP], waveScale, cutawayHalf: isCutaway }));
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hx, uMax: hx, vMaxAtU: () => slopeRun, toWorld: (u, v, wy) => [u, yEave + v * sinP + wy * cosP, -hz + v * cosP - wy * sinP], waveScale, cutawayHalf: false, flipWinding: true }));
        const mr = computeStrutTransform([-hx, yPeak + (coverMeta.ribHeightMm || 30) / 1000 + 0.025, 0], [hx, yPeak + (coverMeta.ribHeightMm || 30) / 1000 + 0.025, 0]);
        if (mr) ridgeCaps.push({ ...mr, w: 0.24, d: 0.07 });
      }
      const gableTri = buildExtrudedGableWallGeom([[-wallHalfW, wallTopLocalY], [wallHalfW, wallTopLocalY], [0, yPeak - 0.015]], 0.2);
      gableWallGeoms.push({ geom: gableTri, pos: [-wallHalfL + 0.1, 0, 0], rot: [0, Math.PI / 2, 0] });
      gableWallGeoms.push({ geom: gableTri, pos: [wallHalfL - 0.1, 0, 0], rot: [0, Math.PI / 2, 0], shared: true });
      const fHx = Math.max(0.4, hx - 0.14), fHz = Math.max(0.4, hz - 0.14), fPeak = yEaveFrame + fHz * tanP;
      const nTruss = Math.max(3, Math.min(8, Math.round(spanL / 1.35) + 1));
      for (let i = 0; i < nTruss; i++) {
        const tx = -fHx + (fHx * 2 * i) / Math.max(1, nTruss - 1);
        [computeStrutTransform([tx, yEaveFrame, -fHz], [tx, fPeak, 0]), computeStrutTransform([tx, yEaveFrame, fHz], [tx, fPeak, 0]), computeStrutTransform([tx, wallTopLocalY + 0.04, -wallHalfW], [tx, wallTopLocalY + 0.04, wallHalfW]), computeStrutTransform([tx, wallTopLocalY + 0.04, 0], [tx, fPeak - 0.03, 0])].forEach((st) => st && trussStruts.push({ ...st, kind: 'rafter' }));
      }
      for (let r = 0; r <= 4; r++) {
        const frac = r / 4, ry = yEaveFrame + (fPeak - yEaveFrame) * frac, rz = fHz * (1 - frac);
        const p1 = computeStrutTransform([-fHx, ry, rz], [fHx, ry, rz]), p2 = computeStrutTransform([-fHx, ry, -rz], [fHx, ry, -rz]);
        if (p1) trussStruts.push({ ...p1, kind: 'purlin' });
        if (p2 && rz > 0.05) trussStruts.push({ ...p2, kind: 'purlin' });
      }
    }

    if (isMono) {
      const slopeRun = spanW / cosP;
      if (useIndividualTiles) {
        populateTileSlope(Math.PI, new THREE.Vector3(0, yEave, -hz), spanL, slopeRun, null);
        populateNokLine([-hx, yPeak + 0.02, hz], [hx, yPeak + 0.02, hz]);
      } else {
        coverGeoms.push(buildRigidRoofSlopeGeometry({ meta: coverMeta, uMin: -hx, uMax: hx, vMaxAtU: () => slopeRun, toWorld: (u, v, wy) => [u, yEave + v * sinP + wy * cosP, -hz + v * cosP - wy * sinP], waveScale, cutawayHalf: isCutaway, flipWinding: true }));
        const fc = computeStrutTransform([-hx, yPeak + 0.02, hz], [hx, yPeak + 0.02, hz]);
        if (fc) ridgeCaps.push({ ...fc, w: 0.16, d: 0.08 });
      }
      const yBackWallTop = Math.max(wallTopLocalY + 0.02, yEave + Math.max(0, hz - wallHalfW) * tanP), yFrontWallTop = Math.max(wallTopLocalY + 0.08, yEave + (hz + wallHalfW) * tanP);
      const sideTrap = buildExtrudedGableWallGeom([[-wallHalfW, wallTopLocalY], [wallHalfW, wallTopLocalY], [wallHalfW, yFrontWallTop - 0.015], [-wallHalfW, yBackWallTop - 0.01]], 0.2);
      gableWallGeoms.push({ geom: sideTrap, pos: [-wallHalfL + 0.1, 0, 0], rot: [0, -Math.PI / 2, 0] });
      gableWallGeoms.push({ geom: sideTrap, pos: [wallHalfL - 0.1, 0, 0], rot: [0, -Math.PI / 2, 0], shared: true });
      const frontH = Math.max(0.08, yFrontWallTop - wallTopLocalY - 0.015);
      gableWallGeoms.push({ geom: new THREE.BoxGeometry(wallHalfL * 2, frontH, 0.2), pos: [0, wallTopLocalY + frontH / 2, wallHalfW - 0.1], rot: [0, 0, 0], isFrontMonoWall: true, frontH });
      const fHx = Math.max(0.4, hx - 0.14), fHz = Math.max(0.4, hz - 0.14), yLo = yEaveFrame + 0.14 * tanP, yHi = yEaveFrame + (spanW - 0.14) * tanP;
      const nTruss = Math.max(3, Math.min(8, Math.round(spanL / 1.35) + 1));
      for (let i = 0; i < nTruss; i++) {
        const tx = -fHx + (fHx * 2 * i) / Math.max(1, nTruss - 1);
        const r = computeStrutTransform([tx, yLo, -fHz], [tx, yHi, fHz]), tie = computeStrutTransform([tx, wallTopLocalY + 0.04, -wallHalfW], [tx, wallTopLocalY + 0.04, wallHalfW]);
        if (r) trussStruts.push({ ...r, kind: 'rafter' });
        if (tie) trussStruts.push({ ...tie, kind: 'rafter' });
      }
      for (let k = 0; k <= 5; k++) {
        const frac = k / 5, pz = -fHz + fHz * 2 * frac, py = yLo + (yHi - yLo) * frac;
        const p = computeStrutTransform([-fHx, py, pz], [fHx, py, pz]);
        if (p) trussStruts.push({ ...p, kind: 'purlin' });
      }
    }

    return { coverGeoms, ridgeCaps, gableWallGeoms, trussStruts, tileItems, nokItems };
  }, [coverMeta, useIndividualTiles, effectivePattern, tileGapMm, isHip, isGable, isMono, hx, hz, wallHalfL, wallHalfW, wallTopLocalY, yEave, yPeak, ridgeHalfX, spanL, spanW, sinP, cosP, tanP, overhang, waveScale, isCutaway, pitchRad]);

  useEffect(() => () => {
    built.coverGeoms.forEach((g) => g && g.dispose());
    built.gableWallGeoms.forEach((g) => g && !g.shared && g.geom && g.geom.dispose());
  }, [built]);

  
  // v37.2: Pelapis dasar kedap celah (Underlayment + Soffit Tritisan) menutup 100% kotak bangunan di bawah atap
  const underlayGeom = useMemo(() => {
    const pos = [];
    const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
    const ye = yEave - 0.014;
    const yp = yPeak - 0.014;
    const FL = [-hx, ye, hz], FR = [hx, ye, hz], BR = [hx, ye, -hz], BL = [-hx, ye, -hz];

    if (isHip) {
      const RL = [-ridgeHalfX, yp, 0];
      const RR = [ridgeHalfX, yp, 0];
      pushQuad(FL, FR, RR, RL);
      pushQuad(BR, BL, RL, RR);
      pushTri(BL, FL, RL);
      pushTri(FR, BR, RR);
      // Plafon tritisan bawah (soffit) menutup rapat keliling eave
      pushQuad(FL, BL, BR, FR);
    } else if (isGable) {
      const RL = [-hx, yp, 0];
      const RR = [hx, yp, 0];
      pushQuad(FL, FR, RR, RL);
      pushQuad(BR, BL, RL, RR);
      pushQuad(FL, BL, BR, FR);
    } else if (isMono) {
      const TFL = [-hx, yp, hz];
      const TFR = [hx, yp, hz];
      pushQuad(BL, BR, TFR, TFL);
      // Tutup sisi bawah atap miring
      pushQuad(FL, BL, BR, FR);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }, [hx, hz, yEave, yPeak, ridgeHalfX, isHip, isGable, isMono]);

  useEffect(() => () => { if (underlayGeom) underlayGeom.dispose(); }, [underlayGeom]);

  const finishMode = element.roofFinishMode || 'auto';
  const effectiveGlossy = finishMode === 'glossy' ? true : finishMode === 'doff' ? false : coverMeta.finishDefault === 'glossy';
  const isMetalRoof = coverMeta.coveringGroup === 'seng' && !coverMeta.isTranslucent;
  const coverTex = useMemo(() => getRoofProceduralTexture(effectiveGlossy && isMetalRoof ? 'zinc' : 'sand'), [effectiveGlossy, isMetalRoof]);
  const roofColor = isSelected ? '#38bdf8' : isRoofXray ? '#7dd3fc' : isHiddenLine ? '#f8fafc' : element.customColor || coverMeta.defaultColor;
  const isTrans = Boolean(coverMeta.isTranslucent) && !isRoofXray && !isHiddenLine;
  const coverOpacity = isRoofXray ? 0.24 : isTrans ? coverMeta.opacity || 0.48 : 1.0;
  const coverRoughness = isHiddenLine ? 0.94 : isRoofXray ? 0.35 : effectiveGlossy ? (isMetalRoof ? 0.20 : 0.16) : 0.88;
  const coverMetalness = isHiddenLine ? 0 : isRoofXray ? 0.2 : effectiveGlossy ? (isMetalRoof ? 0.84 : 0.12) : 0.06;
  const clearcoatVal = effectiveGlossy && !isRoofXray && !isHiddenLine ? (isMetalRoof ? 0.25 : 0.85) : 0;
  const inkEdgeCol = isSelected ? '#2563eb' : '#0f172a';
  const shouldRenderFrame = isCutaway || isRoofXray || isFrameOnly || forceShowFrame || explodeCoverExtraY > 0.05;
  const frontMonoInfo = built.gableWallGeoms.find((g) => g.isFrontMonoWall);
  const bovenCount = frontMonoInfo && frontMonoInfo.frontH > 0.38 ? Math.max(2, Math.min(5, Math.floor((wallHalfL * 2) / 1.8))) : 0;

  return (
    <group rotation={[0, rotateAxisZ ? Math.PI / 2 : 0, 0]}>
      {!isFrameOnly && built.gableWallGeoms.map((gw, idx) => (
        <mesh key={'gbw-' + idx} geometry={gw.geom} position={gw.pos} rotation={gw.rot} castShadow={!isRoofXray} receiveShadow={!isRoofXray}>
          <meshStandardMaterial color={isSelected ? '#60a5fa' : '#e2e8f0'} roughness={0.82} metalness={0.04} transparent={isRoofXray} opacity={isRoofXray ? 0.22 : 1} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {isMono && !isFrameOnly && showBovenlight && frontMonoInfo && bovenCount > 0 && (
        <group position={[0, wallTopLocalY + frontMonoInfo.frontH * 0.52, wallHalfW + 0.015]}>
          {Array.from({ length: bovenCount }).map((_, idx) => {
            const bw = Math.min(1.15, (wallHalfL * 1.65) / bovenCount), bh = Math.min(0.42, frontMonoInfo.frontH * 0.56);
            const bx = -wallHalfL * 0.82 + ((wallHalfL * 1.64) / bovenCount) * (idx + 0.5);
            return (
              <group key={'bov-' + idx} position={[bx, 0, 0]}>
                <mesh><boxGeometry args={[bw + 0.06, bh + 0.06, 0.045]} /><meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} clippingPlanes={clippingPlanes} /></mesh>
                <mesh position={[0, 0, 0.012]}><boxGeometry args={[bw, bh, 0.028]} /><meshPhysicalMaterial color="#bae6fd" roughness={0.08} metalness={0.12} transparent opacity={0.55} clippingPlanes={clippingPlanes} /></mesh>
              </group>
            );
          })}
        </group>
      )}
      {shouldRenderFrame && (
        <group>
          {built.trussStruts.map((st, idx) => (
            <mesh key={'trs-' + idx} position={st.pos} rotation={st.rot} castShadow={!isRoofXray}>
              <boxGeometry args={[st.kind === 'rafter' ? trussMeta.rafterThick : trussMeta.purlinSize, st.len, st.kind === 'rafter' ? trussMeta.rafterDepth : trussMeta.purlinSize]} />
              <meshStandardMaterial color={st.kind === 'rafter' ? trussMeta.color : trussMeta.accentColor} roughness={trussMeta.roughness} metalness={trussMeta.metalness} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      )}
      {!isFrameOnly && (
        <group position={[0, explodeCoverExtraY, 0]}>
          {!isCutaway && !isRoofXray && !isTrans && underlayGeom && (
            <mesh geometry={underlayGeom} receiveShadow={!isHiddenLine}>
              <meshStandardMaterial
                color={roofColor}
                roughness={isHiddenLine ? 0.94 : 0.85}
                metalness={isHiddenLine ? 0 : 0.08}
                clippingPlanes={clippingPlanes}
                side={THREE.DoubleSide}
              />
              {isHiddenLine && <Edges threshold={14} color={inkEdgeCol} />}
            </mesh>
          )}
          {useIndividualTiles ? (
            <InstancedIndividualTilesGroup tileMeta={coverMeta} tileItems={built.tileItems} nokItems={built.nokItems} baseColorHex={roofColor} tonalVariation={tileTonalVariation} effectiveGlossy={effectiveGlossy} coverTex={coverTex} isRoofXray={isRoofXray} isHiddenLine={isHiddenLine} isWireframe={isWireframe} clippingPlanes={clippingPlanes} crispShrink={0.005} />
          ) : (
            <>
              {built.coverGeoms.map((cg, idx) => (
                <mesh key={'cvr-' + idx} geometry={cg} castShadow={!isRoofXray && !isTrans && !isHiddenLine} receiveShadow={!isRoofXray && !isHiddenLine}>
                  <meshPhysicalMaterial color={roofColor} map={!isRoofXray && !isTrans && !isHiddenLine ? coverTex : null} bumpMap={!isRoofXray && !isTrans && !isHiddenLine ? coverTex : null} bumpScale={effectiveGlossy ? 0.004 : 0.018} roughness={coverRoughness} metalness={coverMetalness} clearcoat={clearcoatVal} clearcoatRoughness={0.14} transparent={isRoofXray || isTrans} opacity={coverOpacity} depthWrite={!isRoofXray && !isTrans} wireframe={isWireframe} clippingPlanes={clippingPlanes} side={THREE.DoubleSide} />
                  {(isSelected || isHiddenLine) && <Edges threshold={isHiddenLine ? 16 : 28} color={isHiddenLine ? inkEdgeCol : '#ffffff'} />}
                </mesh>
              ))}
              {built.ridgeCaps.map((rc, idx) => (
                <mesh key={'nok-' + idx} position={rc.pos} rotation={rc.rot} castShadow={!isRoofXray && !isHiddenLine}>
                  <boxGeometry args={[rc.w, rc.len + 0.04, rc.d]} />
                  <meshPhysicalMaterial color={roofColor} roughness={coverRoughness} metalness={coverMetalness} clearcoat={clearcoatVal} transparent={isRoofXray} opacity={isRoofXray ? 0.35 : 1} wireframe={isWireframe} clippingPlanes={clippingPlanes} />
                  {isHiddenLine && <Edges threshold={16} color={inkEdgeCol} />}
                </mesh>
              ))}
            </>
          )}
          {!isRoofXray && (
            <group>
              <mesh position={[0, isMono ? yPeak - 0.04 : yEave - 0.04, hz]}><boxGeometry args={[spanL + 0.06, 0.18, 0.036]} /><meshStandardMaterial color={isHiddenLine ? '#e2e8f0' : '#334155'} roughness={isHiddenLine ? 0.9 : 0.45} metalness={isHiddenLine ? 0 : 0.35} clippingPlanes={clippingPlanes} />{isHiddenLine && <Edges threshold={16} color={inkEdgeCol} />}</mesh>
              <mesh position={[0, yEave - 0.04, -hz]}><boxGeometry args={[spanL + 0.06, 0.18, 0.036]} /><meshStandardMaterial color={isHiddenLine ? '#e2e8f0' : '#334155'} roughness={isHiddenLine ? 0.9 : 0.45} metalness={isHiddenLine ? 0 : 0.35} clippingPlanes={clippingPlanes} />{isHiddenLine && <Edges threshold={16} color={inkEdgeCol} />}</mesh>
              {isHip && (
                <>
                  <mesh position={[-hx, yEave - 0.04, 0]}><boxGeometry args={[0.036, 0.18, spanW + 0.06]} /><meshStandardMaterial color={isHiddenLine ? '#e2e8f0' : '#334155'} roughness={isHiddenLine ? 0.9 : 0.45} metalness={isHiddenLine ? 0 : 0.35} clippingPlanes={clippingPlanes} />{isHiddenLine && <Edges threshold={16} color={inkEdgeCol} />}</mesh>
                  <mesh position={[hx, yEave - 0.04, 0]}><boxGeometry args={[0.036, 0.18, spanW + 0.06]} /><meshStandardMaterial color={isHiddenLine ? '#e2e8f0' : '#334155'} roughness={isHiddenLine ? 0.9 : 0.45} metalness={isHiddenLine ? 0 : 0.35} clippingPlanes={clippingPlanes} />{isHiddenLine && <Edges threshold={16} color={inkEdgeCol} />}</mesh>
                </>
              )}
            </group>
          )}
        </group>
      )}
    </group>
  );
}
