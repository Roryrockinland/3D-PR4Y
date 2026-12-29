import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLandPolygonPoints,
  computePolygonAreaM2,
  computeEdgeLengths,
  buildRoadStrips,
  createDefaultSiteConfig,
} from '../src/engine/siteLandEngine.js';

test('siteLandEngine computes accurate land areas, shapes, edges, and hook road strips', () => {
  const rect = createDefaultSiteConfig({ shape: 'rect', widthM: 12, depthM: 15, roadSide: 'south', roadWidthM: 5 });
  assert.equal(rect.areaM2, 180);
  const edges = computeEdgeLengths(rect.points);
  assert.equal(edges.length, 4);
  assert.equal(edges[0].lengthM, 12);
  assert.equal(edges[1].lengthM, 15);

  const southRoads = buildRoadStrips(rect);
  assert.equal(southRoads.length, 1);
  assert.equal(southRoads[0].side, 'south');
  assert.equal(southRoads[0].d, 5);
  assert.equal(southRoads[0].z, 10);

  const hook = createDefaultSiteConfig({ shape: 'rect', widthM: 10, depthM: 12, roadSide: 'south_east', roadWidthM: 6 });
  const hookRoads = buildRoadStrips(hook);
  assert.equal(hookRoads.length, 2);

  const lPts = buildLandPolygonPoints({ shape: 'l_shape', widthM: 10, depthM: 10, notchRatioX: 0.4, notchRatioZ: 0.4 });
  assert.equal(lPts.length, 6);
  assert.equal(computePolygonAreaM2(lPts), 84);

  const trapPts = buildLandPolygonPoints({ shape: 'trapezoid', widthM: 10, depthM: 10, backWidthRatio: 0.6 });
  assert.equal(computePolygonAreaM2(trapPts), 80);

  const customPts = [
    { x: -5, z: -4 },
    { x: 5, z: -4 },
    { x: 6, z: 4 },
    { x: -4, z: 5 },
  ];
  const customCfg = createDefaultSiteConfig({ shape: 'custom', points: customPts, roadSide: 'none' });
  assert.ok(customCfg.areaM2 > 80);
  assert.equal(buildRoadStrips(customCfg).length, 0);
});
