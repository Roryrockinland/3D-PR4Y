import * as THREE from 'three';

export const CURVED_DOOR_IDS = ['arched_double', 'curved_sliding', 'curved_pivot'];
export const CURVED_WINDOW_IDS = ['arched_classic', 'curved_panorama', 'oculus_round'];

export function isCurvedOpeningStyle(opening) {
  if (!opening) return false;
  if (opening.type === 'door') return CURVED_DOOR_IDS.includes(opening.doorStyle);
  if (opening.type === 'window') return CURVED_WINDOW_IDS.includes(opening.windowStyle);
  return false;
}

export function isArchedTopOpening(opening) {
  if (!opening) return false;
  return (
    (opening.type === 'door' && (opening.doorStyle === 'arched_double' || opening.doorStyle === 'empty_arch')) ||
    (opening.type === 'window' && opening.windowStyle === 'arched_classic')
  );
}

export function isRoundOculusOpening(opening) {
  return Boolean(opening && opening.type === 'window' && opening.windowStyle === 'oculus_round');
}

function createArchShape(w, h, archHeight) {
  const hw = w / 2;
  const hh = h / 2;
  const ah = Math.min(h * 0.49, Math.max(0.12, archHeight));
  const springY = hh - ah;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, springY);
  shape.absellipse(0, springY, hw, ah, 0, Math.PI, false, 0);
  shape.lineTo(-hw, -hh);
  shape.closePath();
  return shape;
}

export function buildArchedFrameGeometry(w, h, depth, frameT = 0.065, archRatio = 0.35) {
  const ah = Math.min(w / 2, h * archRatio);
  const outer = createArchShape(w, h, ah);
  const iw = Math.max(0.18, w - frameT * 2);
  const ih = Math.max(0.2, h - frameT * 2);
  const iah = Math.max(0.08, ah - frameT);

  const hole = new THREE.Path();
  const ihw = iw / 2;
  const ihh = ih / 2;
  const springY = ihh - iah;
  hole.moveTo(-ihw, -ihh);
  hole.lineTo(ihw, -ihh);
  hole.lineTo(ihw, springY);
  hole.absellipse(0, springY, ihw, iah, 0, Math.PI, false, 0);
  hole.lineTo(-ihw, -ihh);
  hole.closePath();
  outer.holes.push(hole);

  const g = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export function buildHalfArchDoorLeafGeometry(halfW, h, thick, archHeight, side = 'left') {
  const hh = h / 2;
  const ah = Math.min(halfW, h * 0.45, Math.max(0.1, archHeight));
  const springY = hh - ah;
  const shape = new THREE.Shape();

  const segs = 16;
  if (side === 'left') {
    shape.moveTo(0, -hh);
    shape.lineTo(halfW, -hh);
    shape.lineTo(halfW, hh);
    for (let i = 1; i <= segs; i++) {
      const ang = (Math.PI / 2) + ((Math.PI / 2) * i) / segs;
      shape.lineTo(halfW + Math.cos(ang) * halfW, springY + Math.sin(ang) * ah);
    }
    shape.lineTo(0, -hh);
  } else {
    shape.moveTo(0, -hh);
    shape.lineTo(0, springY);
    for (let i = 1; i <= segs; i++) {
      const ang = ((Math.PI / 2) * i) / segs;
      shape.lineTo(-halfW + Math.cos(ang) * halfW, springY + Math.sin(ang) * ah);
    }
    shape.lineTo(-halfW, -hh);
    shape.lineTo(0, -hh);
  }
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -thick / 2);
  g.computeVertexNormals();
  return g;
}

export function buildArchPaneGeometry(w, h, thick, archRatio = 0.35) {
  const ah = Math.min(w / 2, h * archRatio);
  const shape = createArchShape(w, h, ah);
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -thick / 2);
  g.computeVertexNormals();
  return g;
}

export function buildOculusRingGeometry(outerR, innerR, depth) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.max(0.05, innerR), 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export function buildCylindricalPanelGeometry(radius, ang0, ang1, yBot, yTop, thickness = 0.04, radialOffset = 0, segments = 16) {
  const rMid = Math.max(0.6, radius + radialOffset);
  const rOut = rMid + thickness / 2;
  const rIn = Math.max(0.1, rMid - thickness / 2);
  const zOrigin = -radius;

  const positions = [];
  const uvs = [];
  const pushV = (v, ux, uy) => {
    positions.push(v[0], v[1], v[2]);
    uvs.push(ux, uy);
  };
  const pushQ = (a, b, c, d, u0, u1, v0, v1) => {
    pushV(a, u0, v0);
    pushV(b, u1, v0);
    pushV(c, u1, v1);
    pushV(a, u0, v0);
    pushV(c, u1, v1);
    pushV(d, u0, v1);
  };

  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = ang0 + (ang1 - ang0) * t;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    pts.push({
      t,
      oB: [rOut * sa, yBot, zOrigin + rOut * ca],
      iB: [rIn * sa, yBot, zOrigin + rIn * ca],
      oT: [rOut * sa, yTop, zOrigin + rOut * ca],
      iT: [rIn * sa, yTop, zOrigin + rIn * ca],
    });
  }

  for (let i = 0; i < segments; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    pushQ(p0.oB, p1.oB, p1.oT, p0.oT, p0.t, p1.t, 0, 1);
    pushQ(p1.iB, p0.iB, p0.iT, p1.iT, p1.t, p0.t, 0, 1);
    pushQ(p0.oT, p1.oT, p1.iT, p0.iT, p0.t, p1.t, 0, 1);
    pushQ(p1.oB, p0.oB, p0.iB, p1.iB, p1.t, p0.t, 0, 1);
  }
  const f = pts[0];
  const l = pts[pts.length - 1];
  pushQ(f.iB, f.oB, f.oT, f.iT, 0, 1, 0, 1);
  pushQ(l.oB, l.iB, l.iT, l.oT, 0, 1, 0, 1);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}
