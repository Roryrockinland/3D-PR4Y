import { generateRABSummary } from './rabCalculator';
import { buildStairPrimitives } from '../engine/stairGeometry';
import { encodePr4yProjectBase64, PR4Y_EMBED_START, PR4Y_EMBED_END } from './projectEmbedCodec';

export function exportToStandaloneHTML(elements, levels, materials, families = [], budgetConfig = null, fullState = null) {
  const { grandTotal, totalNetVolume } = generateRABSummary(elements, levels, materials, families);
  const escHtml = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const companyName = String(
    fullState?.companyName || budgetConfig?.companyName || '3D-PR4Y Commercial BIM Studio'
  );
  const enrichedElements = elements.map((el) => {
    if (el.type !== 'stair') return el;
    const built = buildStairPrimitives(el, levels);
    return {
      ...el,
      _stairPrimitives: built.primitives,
      _stairCurves: built.curves,
      _stairGlass: built.glassRibbons,
      _stairAnatomy: built.anatomyPrimitives,
    };
  });
  const serializedElements = JSON.stringify(enrichedElements);
  const serializedMaterials = JSON.stringify(materials);
  const serializedFamilies = JSON.stringify(families);
  const projectTitle = budgetConfig?.projectName || '3D-PR4Y BIM Model';
  const budgetLine =
    budgetConfig?.mode === 'capped'
      ? `<div class="stat"><span>Pagu Anggaran:</span><span class="val">Rp ${Math.round(budgetConfig.maxBudget).toLocaleString('id-ID')}</span></div>`
      : `<div class="stat"><span>Mode Anggaran:</span><span class="val">Hasil Kerja Total</span></div>`;

  const htmlContent = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(companyName)} — ${escHtml(projectTitle)} — Standalone HTML5 3D Viewer</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; overflow: hidden; background: #0b1120; font-family: system-ui, -apple-system, sans-serif; color: #f8fafc; }
    #hud {
      position: absolute; top: 16px; left: 16px; width: 325px;
      background: rgba(15, 23, 42, 0.92); padding: 16px; border-radius: 12px;
      border: 1px solid #334155; backdrop-filter: blur(8px);
    }
    h1 { margin: 0 0 4px; font-size: 15px; color: #38bdf8; }
    .sub { margin: 0 0 12px; font-size: 11px; color: #94a3b8; }
    .stat { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 6px; }
    .val { font-weight: 700; color: #34d399; font-family: monospace; }
    .ctrl { margin-top: 12px; padding-top: 12px; border-top: 1px solid #1e293b; }
    label { display: flex; justify-content: space-between; font-size: 11px; color: #cbd5e1; margin-bottom: 4px; }
    input[type=range] { width: 100%; accent-color: #38bdf8; }
    #xrayBtn {
      width: 100%; margin-top: 10px; padding: 8px 12px; border-radius: 8px;
      border: 1px solid #0284c7; background: rgba(14, 165, 233, 0.18);
      color: #7dd3fc; font-weight: 700; font-size: 12px; cursor: pointer;
    }
    #xrayBtn.active { background: #0284c7; color: #ffffff; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.169.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.169.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="hud">
    <h1>${projectTitle}</h1>
    <p class="sub">Klik Kiri: Orbit | Klik Kanan: Pan | Scroll: Zoom</p>
    <div class="stat"><span>Total Elemen BIM:</span><span class="val">${elements.length} objek</span></div>
    <div class="stat"><span>Volume Netto:</span><span class="val">${totalNetVolume.toFixed(2)} m³</span></div>
    <div class="stat"><span>Estimasi RAB:</span><span class="val">Rp ${Math.round(grandTotal).toLocaleString('id-ID')}</span></div>
    ${budgetLine}
    <button id="xrayBtn">Mode X-Ray: OFF</button>
    <div class="ctrl">
      <label><span>Potongan Horizontal (Section Y)</span><span id="cutYVal">12.0 m</span></label>
      <input id="cutY" type="range" min="0.2" max="12" step="0.1" value="12" />
    </div>
  </div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

    const elements = ${serializedElements};
    const materials = ${serializedMaterials};
    const families = ${serializedFamilies};

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1120');

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(13, 10, 15);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.localClippingEnabled = true;
    document.body.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const clipPlaneY = new THREE.Plane(new THREE.Vector3(0, -1, 0), 12);
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
    const trackedMeshes = [];

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(16, 28, 16);
    dirLight.castShadow = true;
    scene.add(dirLight);
    scene.add(new THREE.GridHelper(40, 40, 0x334155, 0x1e293b));

    function buildWallWithHoles(w, h, d, hosted) {
      const shape = new THREE.Shape();
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w/2, h/2); shape.lineTo(-w/2, h/2); shape.closePath();
      hosted.forEach(op => {
        const [ow, oh] = op.dimensions;
        const off = op.offsetAlongWall || 0;
        const sill = op.sillHeight ?? (op.type === 'window' ? 1.0 : 0);
        const x0 = Math.max(-w/2 + 0.03, off - ow/2);
        const x1 = Math.min(w/2 - 0.03, off + ow/2);
        const y0 = -h/2 + Math.max(0.005, sill);
        const y1 = -h/2 + Math.min(h - 0.03, sill + oh);
        if (x1 - x0 > 0.05 && y1 - y0 > 0.05) {
          const hole = new THREE.Path();
          hole.moveTo(x0, y0); hole.lineTo(x0, y1); hole.lineTo(x1, y1); hole.lineTo(x1, y0); hole.closePath();
          shape.holes.push(hole);
        }
      });
      const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
      g.translate(0, 0, -d/2);
      g.computeVertexNormals();
      return g;
    }

    function buildRoofGeometry(w, h, d, style = 'hip', ridgeAxis = 'x', corners = null, extra = {}) {
      const hw = w / 2, hh = (style === 'flat' ? Math.max(0.25, h) : h) / 2, hd = d / 2;
      const cs = Array.isArray(corners) && corners.length === 4 ? corners : [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]];
      const [c0, c1, c2, c3] = cs;
      const FL = [c0[0], -hh, c0[1]], FR = [c1[0], -hh, c1[1]], BR = [c2[0], -hh, c2[1]], BL = [c3[0], -hh, c3[1]];
      const pos = [], uvs = [];
      const pv = (v) => { pos.push(v[0], v[1], v[2]); uvs.push(v[0] * 0.25 + 0.5, v[2] * 0.25 + 0.5); };
      const tri = (a, b, c) => { pv(a); pv(b); pv(c); };
      const quad = (a, b, c, dd) => { tri(a, b, c); tri(a, c, dd); };
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
      const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      quad(FL, BL, BR, FR);
      const ctr = [(c0[0]+c1[0]+c2[0]+c3[0])/4, (c0[1]+c1[1]+c2[1]+c3[1])/4];
      const sc = (p, f) => [ctr[0] + (p[0]-ctr[0])*f, ctr[1] + (p[1]-ctr[1])*f];
      if (style === 'flat') {
        const sY = -hh + Math.min(0.24, Math.max(0.14, h * 0.45));
        const ic = [c0,c1,c2,c3].map(p => sc(p, 0.88));
        const P = [c0,c1,c2,c3].map(p => [p[0], hh, p[1]]);
        const IP = ic.map(p => [p[0], hh, p[1]]);
        const IS = ic.map(p => [p[0], sY, p[1]]);
        quad(FL, FR, P[1], P[0]); quad(FR, BR, P[2], P[1]); quad(BR, BL, P[3], P[2]); quad(BL, FL, P[0], P[3]);
        quad(P[0], P[1], IP[1], IP[0]); quad(P[1], P[2], IP[2], IP[1]); quad(P[2], P[3], IP[3], IP[2]); quad(P[3], P[0], IP[0], IP[3]);
        quad(IP[0], IP[1], IS[1], IS[0]); quad(IP[1], IP[2], IS[2], IS[1]); quad(IP[2], IP[3], IS[3], IS[2]); quad(IP[3], IP[0], IS[0], IS[3]);
        quad(IS[0], IS[1], IS[2], IS[3]);
      } else if (style === 'mansard') {
        const sY = -hh + h * 0.78;
        const M = [c0,c1,c2,c3].map(p => { const q = sc(p, 0.7); return [q[0], sY, q[1]]; });
        const T = [c0,c1,c2,c3].map(p => { const q = sc(p, 0.48); return [q[0], hh, q[1]]; });
        quad(FL, FR, M[1], M[0]); quad(FR, BR, M[2], M[1]); quad(BR, BL, M[3], M[2]); quad(BL, FL, M[0], M[3]);
        quad(M[0], M[1], T[1], T[0]); quad(M[1], M[2], T[2], T[1]); quad(M[2], M[3], T[3], T[2]); quad(M[3], M[0], T[0], T[3]);
        quad(T[0], T[1], T[2], T[3]);
      } else if (style === 'gambrel') {
        const bY = -hh + h * 0.64;
        const bilerp = (u, v) => {
          const tu = (u+1)/2, tv = (v+1)/2;
          const fx = c0[0]+(c1[0]-c0[0])*tu, fz = c0[1]+(c1[1]-c0[1])*tu;
          const bx = c3[0]+(c2[0]-c3[0])*tu, bz = c3[1]+(c2[1]-c3[1])*tu;
          return [bx+(fx-bx)*tv, bz+(fz-bz)*tv];
        };
        if (ridgeAxis === 'x') {
          const l1 = bilerp(-1, 0.62), l2 = bilerp(-1, 0), l3 = bilerp(-1, -0.62);
          const r1 = bilerp(1, 0.62), r2 = bilerp(1, 0), r3 = bilerp(1, -0.62);
          const PL1 = [l1[0], bY, l1[1]], PL2 = [l2[0], hh, l2[1]], PL3 = [l3[0], bY, l3[1]];
          const PR1 = [r1[0], bY, r1[1]], PR2 = [r2[0], hh, r2[1]], PR3 = [r3[0], bY, r3[1]];
          quad(FL, FR, PR1, PL1); quad(PL1, PR1, PR2, PL2); quad(PL2, PR2, PR3, PL3); quad(PL3, PR3, BR, BL);
          tri(BL, FL, PL1); tri(BL, PL1, PL3); tri(PL3, PL1, PL2);
          tri(FR, BR, PR3); tri(FR, PR3, PR1); tri(PR1, PR3, PR2);
        } else {
          const f1 = bilerp(-0.62, 1), f2 = bilerp(0, 1), f3 = bilerp(0.62, 1);
          const b1 = bilerp(-0.62, -1), b2 = bilerp(0, -1), b3 = bilerp(0.62, -1);
          const PF1 = [f1[0], bY, f1[1]], PF2 = [f2[0], hh, f2[1]], PF3 = [f3[0], bY, f3[1]];
          const PB1 = [b1[0], bY, b1[1]], PB2 = [b2[0], hh, b2[1]], PB3 = [b3[0], bY, b3[1]];
          quad(BL, FL, PF1, PB1); quad(PB1, PF1, PF2, PB2); quad(PB2, PF2, PF3, PB3); quad(PB3, PF3, FR, BR);
          tri(FL, FR, PF3); tri(FL, PF3, PF1); tri(PF1, PF3, PF2);
          tri(BR, BL, PB1); tri(BR, PB1, PB3); tri(PB3, PB1, PB2);
        }
      } else if (style === 'butterfly') {
        const vY = -hh + Math.min(0.28, Math.max(0.14, h * 0.22));
        const TFL = [c0[0], hh, c0[1]], TFR = [c1[0], hh, c1[1]], TBR = [c2[0], hh, c2[1]], TBL = [c3[0], hh, c3[1]];
        const ml = mid(c0, c3), mr = mid(c1, c2);
        const VL = [ml[0], vY, ml[1]], VR = [mr[0], vY, mr[1]];
        quad(TFL, TFR, VR, VL); quad(VL, VR, TBR, TBL);
        quad(FL, FR, TFR, TFL); quad(BR, BL, TBL, TBR);
        quad(BL, [ml[0], -hh, ml[1]], VL, TBL); quad([ml[0], -hh, ml[1]], FL, TFL, VL);
        quad(FR, [mr[0], -hh, mr[1]], VR, TFR); quad([mr[0], -hh, mr[1]], BR, TBR, VR);
      } else if (style === 'dome') {
        pos.length = 0; uvs.length = 0;
        const rx = Math.max(0.5, w/2), rz = Math.max(0.5, d/2), dH = Math.min(0.32, h*0.2), dmH = Math.max(0.4, h-dH);
        for (let i = 0; i < 24; i++) {
          const a0 = (i/24)*Math.PI*2, a1 = ((i+1)/24)*Math.PI*2;
          quad([Math.cos(a0)*rx, -hh, Math.sin(a0)*rz], [Math.cos(a1)*rx, -hh, Math.sin(a1)*rz], [Math.cos(a1)*rx, -hh+dH, Math.sin(a1)*rz], [Math.cos(a0)*rx, -hh+dH, Math.sin(a0)*rz]);
        }
        for (let v = 0; v < 10; v++) {
          const p0 = (v/10)*(Math.PI/2), p1 = ((v+1)/10)*(Math.PI/2);
          const r0 = Math.cos(p0), r1 = Math.cos(p1), y0 = -hh+dH+Math.sin(p0)*dmH, y1 = -hh+dH+Math.sin(p1)*dmH;
          for (let i = 0; i < 24; i++) {
            const a0 = (i/24)*Math.PI*2, a1 = ((i+1)/24)*Math.PI*2;
            const v00 = [Math.cos(a0)*rx*r0, y0, Math.sin(a0)*rz*r0], v10 = [Math.cos(a1)*rx*r0, y0, Math.sin(a1)*rz*r0];
            const v11 = [Math.cos(a1)*rx*r1, y1, Math.sin(a1)*rz*r1], v01 = [Math.cos(a0)*rx*r1, y1, Math.sin(a0)*rz*r1];
            if (v < 9) quad(v00, v10, v11, v01); else tri(v00, v10, [0, -hh+dH+dmH, 0]);
          }
        }
      } else if (style === 'gable') {
        const y0 = -hh + (extra.ridgeHeightStart ?? h);
        const y1 = -hh + (extra.ridgeHeightEnd ?? h);
        const extS = Math.max(0, extra.valleyExtendStart || 0);
        const extE = Math.max(0, extra.valleyExtendEnd || 0);
        if (ridgeAxis === 'x') {
          const ml = mid(c0, c3), mr = mid(c1, c2);
          const len = Math.max(0.1, dist(ml, mr));
          const ux = (mr[0] - ml[0]) / len, uz = (mr[1] - ml[1]) / len;
          const RL = [ml[0] - ux * extS, y0, ml[1] - uz * extS];
          const RR = [mr[0] + ux * extE, y1, mr[1] + uz * extE];
          quad(FL, FR, RR, RL); quad(BR, BL, RL, RR);
          if (extS <= 0.02) tri(BL, FL, RL);
          if (extE <= 0.02) tri(FR, BR, RR);
        } else {
          const mf = mid(c0, c1), mb = mid(c3, c2);
          const len = Math.max(0.1, dist(mf, mb));
          const ux = (mb[0] - mf[0]) / len, uz = (mb[1] - mf[1]) / len;
          const RF = [mf[0] - ux * extS, y0, mf[1] - uz * extS];
          const RB = [mb[0] + ux * extE, y1, mb[1] + uz * extE];
          quad(BL, FL, RF, RB); quad(FR, BR, RB, RF);
          if (extS <= 0.02) tri(FL, FR, RF);
          if (extE <= 0.02) tri(BR, BL, RB);
        }
      } else if (style === 'shed') {
        const lowH = -hh + Math.min(0.25, Math.max(0.15, h * 0.2));
        const TFL = [c0[0], hh, c0[1]], TFR = [c1[0], hh, c1[1]], TBL = [c3[0], lowH, c3[1]], TBR = [c2[0], lowH, c2[1]];
        quad(TFL, TFR, TBR, TBL); quad(FL, FR, TFR, TFL); quad(BR, BL, TBL, TBR); quad(BL, FL, TFL, TBL); quad(FR, BR, TBR, TFR);
      } else {
        if (ridgeAxis === 'x') {
          const ml = mid(c0, c3), mr = mid(c1, c2);
          const len = Math.max(0.1, dist(ml, mr));
          const cross = (dist(c0, c3) + dist(c1, c2)) / 2;
          const inset = Math.max(0.08, Math.min(0.48, (cross * 0.42) / len));
          const r1 = lerp(ml, mr, inset), r2 = lerp(mr, ml, inset);
          const RL = [r1[0], hh, r1[1]], RR = [r2[0], hh, r2[1]];
          quad(FL, FR, RR, RL); quad(BR, BL, RL, RR); tri(BL, FL, RL); tri(FR, BR, RR);
        } else {
          const mf = mid(c0, c1), mb = mid(c3, c2);
          const len = Math.max(0.1, dist(mf, mb));
          const cross = (dist(c0, c1) + dist(c3, c2)) / 2;
          const inset = Math.max(0.08, Math.min(0.48, (cross * 0.42) / len));
          const r1 = lerp(mf, mb, inset), r2 = lerp(mb, mf, inset);
          const RF = [r1[0], hh, r1[1]], RB = [r2[0], hh, r2[1]];
          quad(BL, FL, RF, RB); quad(FR, BR, RB, RF); tri(FL, FR, RF); tri(BR, BL, RB);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
      return g;
    }

    elements.forEach((el) => {
      if (el.hostId) return;
      const [w, h, d] = el.dimensions;
      const rawMatSpec = materials[el.material] || { color: '#94a3b8' }; const matSpec = { ...rawMatSpec, color: el.customColor || (el.finishMode === 'aci' ? (el.cementTone === 'muda' ? '#b0b6ba' : el.cementTone === 'ekspos' ? '#6c7379' : '#8f969c') : rawMatSpec.color) };
      const group = new THREE.Group();
      group.position.set(...el.position);
      group.rotation.set(...el.rotation);

      if (el.type === 'glbmodel' && el.glbUrl) {
        gltfLoader.load(el.glbUrl, (gltf) => {
          const obj = gltf.scene;
          const box = new THREE.Box3().setFromObject(obj);
          const sz = new THREE.Vector3(), ct = new THREE.Vector3();
          box.getSize(sz); box.getCenter(ct);
          const s = Math.min(w / (sz.x || 1), h / (sz.y || 1), d / (sz.z || 1));
          obj.position.set(-ct.x, -ct.y, -ct.z);
          const wrap = new THREE.Group();
          wrap.add(obj); wrap.scale.setScalar(s);
          group.add(wrap);
        });
        scene.add(group);
        return;
      }

      if (el.type === 'stair' && Array.isArray(el._stairPrimitives)) {
        const colorByRole = {
          wood_tread: '#b47842', oak_tread: '#b47842', walnut_tread: '#6b3e26',
          riser: '#f1f5f9', concrete_body: '#cbd5e1', concrete_wall: '#cbd5e1', landing: '#cbd5e1',
          polished_concrete: '#d6d3d1', stringer: '#475569', hidden_steel: '#475569',
          metal_core: '#475569', metal_tread: '#64748b', handrail: '#cbd5e1',
          steel_post: '#94a3b8', steel_bracket: '#cbd5e1', led: '#fef08a',
        };
        el._stairPrimitives.forEach((p) => {
          const g = p.shape === 'cylinder'
            ? new THREE.CylinderGeometry(p.size[0] / 2, p.size[2] / 2, p.size[1], 16)
            : new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
          const isLed = p.role === 'led';
          const mat = new THREE.MeshStandardMaterial({
            color: colorByRole[p.role] || '#cbd5e1',
            emissive: isLed ? '#f59e0b' : '#000000',
            emissiveIntensity: isLed ? 1.2 : 0,
            roughness: 0.45,
            metalness: (p.role === 'handrail' || p.role === 'metal_core' || p.role === 'stringer') ? 0.75 : 0.1,
            clippingPlanes: [clipPlaneY],
          });
          const m = new THREE.Mesh(g, mat);
          m.position.set(p.pos[0], p.pos[1], p.pos[2]);
          m.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
          m.castShadow = !isLed; m.receiveShadow = true;
          group.add(m);
        });
        (el._stairCurves || []).forEach((c) => {
          if (!c.points || c.points.length < 2) return;
          const curve = new THREE.CatmullRomCurve3(c.points.map((pt) => new THREE.Vector3(pt[0], pt[1], pt[2])));
          const tg = new THREE.TubeGeometry(curve, Math.max(12, Math.min(60, c.points.length * 3)), c.radius || 0.026, 8, false);
          const m = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: colorByRole[c.role] || '#cbd5e1', metalness: 0.8, roughness: 0.22, clippingPlanes: [clipPlaneY] }));
          group.add(m);
        });
        (el._stairGlass || []).forEach((r) => {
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
          const m = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.34, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [clipPlaneY] }));
          group.add(m);
        });
        scene.add(group);
        return;
      }

      if (el.type === 'family') {
        const fam = families.find(f => f.id === el.familyId);
        if (fam && Array.isArray(fam.parts)) {
          fam.parts.forEach(part => {
            const pw = part.relSize[0] * w;
            const ph = part.relSize[1] * h;
            const pd = part.relSize[2] * d;
            let pg;
            if (part.shape === 'cylinder') pg = new THREE.CylinderGeometry(pw / 2, pw / 2, ph, 16);
            else if (part.shape === 'cone') pg = new THREE.ConeGeometry(pw / 2, ph, 16);
            else pg = new THREE.BoxGeometry(pw, ph, pd);
            const mat = new THREE.MeshStandardMaterial({
              color: part.color || '#64748b',
              transparent: (part.opacity ?? 1) < 1,
              opacity: part.opacity ?? 1,
              clippingPlanes: [clipPlaneY],
              side: THREE.DoubleSide
            });
            const pm = new THREE.Mesh(pg, mat);
            pm.position.set(part.relPos[0] * w, part.relPos[1] * h, part.relPos[2] * d);
            group.add(pm);
            trackedMeshes.push({ mesh: pm, type: 'family', origColor: part.color || '#64748b', origOpacity: part.opacity ?? 1 });
          });
          scene.add(group);
          return;
        }
      }

      let geometry;
      if (el.type === 'wall') {
        const hosted = elements.filter(o => o.hostId === el.id);
        geometry = buildWallWithHoles(w, h, d, hosted);
        hosted.forEach(op => {
          const [ow, oh, od] = op.dimensions;
          const off = op.offsetAlongWall || 0;
          const sill = op.sillHeight ?? (op.type === 'window' ? 1.0 : 0);
          const opMatSpec = materials[op.material] || { color: '#38bdf8', opacity: 0.45 };
          const opMat = new THREE.MeshStandardMaterial({
            color: opMatSpec.color,
            transparent: Boolean(opMatSpec.opacity),
            opacity: opMatSpec.opacity ?? 1,
            clippingPlanes: [clipPlaneY],
            side: THREE.DoubleSide
          });
          const opMesh = new THREE.Mesh(new THREE.BoxGeometry(ow, oh, od), opMat);
          opMesh.position.set(off, -h/2 + sill + oh/2, 0);
          group.add(opMesh);
          trackedMeshes.push({ mesh: opMesh, type: op.type, origColor: opMatSpec.color, origOpacity: opMatSpec.opacity ?? 1 });
        });
      } else if (el.type === 'roof') {
        geometry = buildRoofGeometry(w, h, d, el.roofStyle || 'hip', el.ridgeAxis || (w >= d ? 'x' : 'z'), el.corners || null, { ridgeHeightStart: el.ridgeHeightStart, ridgeHeightEnd: el.ridgeHeightEnd, valleyExtendStart: el.valleyExtendStart, valleyExtendEnd: el.valleyExtendEnd });
        const ra = el.roofAddons || {};
        if (ra.cupola) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.7, 8), new THREE.MeshStandardMaterial({ color: '#e2e8f0', clippingPlanes: [clipPlaneY] }));
          cup.position.set(0, h / 2 + 0.35, 0); group.add(cup);
        }
        if (ra.chimney) {
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.55, h + 0.5, 0.55), new THREE.MeshStandardMaterial({ color: '#9a3412', clippingPlanes: [clipPlaneY] }));
          ch.position.set(w * 0.25, h * 0.35, -d * 0.18); group.add(ch);
        }
        if (ra.solar) {
          const sol = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.6, w * 0.5), 0.08, Math.min(1.4, d * 0.3)), new THREE.MeshStandardMaterial({ color: '#1e3a8a', metalness: 0.6, clippingPlanes: [clipPlaneY] }));
          sol.position.set(0, h * 0.15, -d * 0.22); group.add(sol);
        }
        if (ra.dormer) {
          const drm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 1.0), new THREE.MeshStandardMaterial({ color: '#e2e8f0', clippingPlanes: [clipPlaneY] }));
          drm.position.set(0, 0, d * 0.3); group.add(drm);
        }
      } else if (el.type === 'pipe') {
        geometry = new THREE.CylinderGeometry(h / 2, h / 2, w, 16);
        geometry.rotateZ(Math.PI / 2);
      } else if ((el.type === 'floor' || el.type === 'ceiling' || el.type === 'room') && Array.isArray(el.corners) && el.corners.length === 4) {
        const hh = Math.max(0.02, h) / 2;
        const [c0, c1, c2, c3] = el.corners;
        const B0 = [c0[0], -hh, c0[1]], B1 = [c1[0], -hh, c1[1]], B2 = [c2[0], -hh, c2[1]], B3 = [c3[0], -hh, c3[1]];
        const T0 = [c0[0], hh, c0[1]], T1 = [c1[0], hh, c1[1]], T2 = [c2[0], hh, c2[1]], T3 = [c3[0], hh, c3[1]];
        const p = [], u = [];
        const pv = (v) => { p.push(v[0], v[1], v[2]); u.push(v[0] * 0.25 + 0.5, v[2] * 0.25 + 0.5); };
        const q = (a, b, c, dd) => { pv(a); pv(b); pv(c); pv(a); pv(c); pv(dd); };
        q(T0, T1, T2, T3); q(B0, B3, B2, B1); q(B0, B1, T1, T0); q(B1, B2, T2, T1); q(B2, B3, T3, T2); q(B3, B0, T0, T3);
        geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
        geometry.computeVertexNormals();
      } else {
        geometry = new THREE.BoxGeometry(w, h, d);
      }

      const loadedMap = matSpec.textureUrl ? texLoader.load(matSpec.textureUrl) : null;
      if (loadedMap) {
        loadedMap.wrapS = THREE.RepeatWrapping;
        loadedMap.wrapT = THREE.RepeatWrapping;
        loadedMap.repeat.set(matSpec.textureRepeat?.[0] || 2, matSpec.textureRepeat?.[1] || 2);
        loadedMap.colorSpace = THREE.SRGBColorSpace;
      }
      const material = new THREE.MeshStandardMaterial({
        color: loadedMap ? '#ffffff' : matSpec.color,
        map: loadedMap,
        transparent: Boolean(matSpec.opacity),
        opacity: matSpec.opacity ?? 1,
        roughness: 0.55,
        clippingPlanes: [clipPlaneY],
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0x0f172a })));
      group.add(mesh);
      scene.add(group);
      trackedMeshes.push({ mesh, type: el.type, origColor: matSpec.color, origOpacity: matSpec.opacity ?? 1 });
    });

    let xrayOn = false;
    const xrayBtn = document.getElementById('xrayBtn');
    xrayBtn.addEventListener('click', () => {
      xrayOn = !xrayOn;
      xrayBtn.textContent = xrayOn ? 'Mode X-Ray: ON' : 'Mode X-Ray: OFF';
      xrayBtn.classList.toggle('active', xrayOn);
      scene.background = new THREE.Color(xrayOn ? '#040b16' : '#0b1120');
      trackedMeshes.forEach(({ mesh, type, origColor, origOpacity }) => {
        const isCore = type === 'column' || type === 'beam' || type === 'foundation' || type === 'pipe' || type === 'duct';
        if (xrayOn) {
          mesh.material.color.set(isCore ? (type === 'pipe' ? '#00e5ff' : type === 'duct' ? '#d946ef' : '#fbbf24') : '#0ea5e9');
          mesh.material.transparent = !isCore;
          mesh.material.opacity = isCore ? 0.92 : 0.22;
          mesh.material.depthWrite = isCore;
        } else {
          mesh.material.color.set(origColor);
          mesh.material.transparent = origOpacity < 1;
          mesh.material.opacity = origOpacity;
          mesh.material.depthWrite = true;
        }
        mesh.material.needsUpdate = true;
      });
    });

    const cutInput = document.getElementById('cutY');
    const cutVal = document.getElementById('cutYVal');
    cutInput.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      clipPlaneY.constant = v;
      cutVal.textContent = v.toFixed(1) + ' m';
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
  </script>
  ${fullState ? `<!-- ${PR4Y_EMBED_START}${encodePr4yProjectBase64(fullState)}${PR4Y_EMBED_END} -->` : ''}
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '3d-pr4y-standalone-3d.html';
  a.click();
  URL.revokeObjectURL(url);
}
