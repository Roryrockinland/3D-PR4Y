/**
 * PR4Y Enterprise — WebGL2 Material, Lighting Preset & HDRI Loader Library
 * Designed natively for Three.js r169 WebGL2 + React Three Fiber 8 (zero WebGPU breakage).
 * Clean studio look & PBR grading with automatic procedural fallback when /enterprise/hdri/ is empty.
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export const ENTERPRISE_VERSION = '1.0.0-dev';

export const ENTERPRISE_PRESETS = {
  atelier_day: {
    id: 'atelier_day',
    label: 'Atelier',
    title: 'PR4Y Atelier Daylight — seimbang, jernih & nyaman untuk mengedit',
    skyTop: '#4c75a0',
    skyMid: '#86a4c2',
    skyHorizon: '#b9c8d6',
    floor: '#7f8995',
    gridMinor: '#606b78',
    gridMajor: '#47525e',
    fogColor: '#b9c8d6',
    fogNear: 40,
    fogFar: 175,
    keyPos: [20, 22, 16],
    keyColor: '#fff6e8',
    keyIntensity: 1.72,
    fillColor: '#b4d0f0',
    fillIntensity: 0.38,
    hemiSky: '#c4dbf5',
    hemiGround: '#656a70',
    hemiIntensity: 0.56,
    ambientColor: '#eef3f8',
    ambientIntensity: 0.14,
    bounceColor: '#c4ccd6',
    bounceIntensity: 0.15,
    envIntensity: 0.52,
    exposure: 0.90,
    aoStrength: 0.58,
    bloomStrength: 0.08,
    bloomThreshold: 0.96,
    contrast: 1.07,
    saturation: 1.04,
    warmth: 0.01,
    vignette: 0.14,
    hdriTop: '#4776aa',
    hdriHorizon: '#c1cfdd',
    hdriGround: '#6b727c',
    softboxMul: 2.4,
    sunMul: 4.8,
  },
  gallery_warm: {
    id: 'gallery_warm',
    label: 'Warm',
    title: 'Gallery Warm Sun — bayangan sore diagonal lembut & hangat',
    skyTop: '#445e7e',
    skyMid: '#8c857e',
    skyHorizon: '#bda994',
    floor: '#7d7870',
    gridMinor: '#5f5a52',
    gridMajor: '#48433d',
    fogColor: '#bda994',
    fogNear: 38,
    fogFar: 165,
    keyPos: [24, 13, 19],
    keyColor: '#ffd6a3',
    keyIntensity: 1.92,
    fillColor: '#98bbe6',
    fillIntensity: 0.36,
    hemiSky: '#b8cde8',
    hemiGround: '#6b6054',
    hemiIntensity: 0.50,
    ambientColor: '#ffe8cc',
    ambientIntensity: 0.12,
    bounceColor: '#c9b8a3',
    bounceIntensity: 0.14,
    envIntensity: 0.54,
    exposure: 0.92,
    aoStrength: 0.64,
    bloomStrength: 0.11,
    bloomThreshold: 0.95,
    contrast: 1.09,
    saturation: 1.06,
    warmth: 0.032,
    vignette: 0.16,
    hdriTop: '#3a5980',
    hdriHorizon: '#c8b094',
    hdriGround: '#665d53',
    softboxMul: 2.2,
    sunMul: 5.2,
  },
  studio_clay: {
    id: 'studio_clay',
    label: 'Clay',
    title: 'Architectural Clay Maquette — evaluasi bentuk, proporsi & bayangan bersih',
    skyTop: '#64768a',
    skyMid: '#8f9fad',
    skyHorizon: '#bcc6d0',
    floor: '#8c949e',
    gridMinor: '#6f7782',
    gridMajor: '#545c66',
    fogColor: '#bcc6d0',
    fogNear: 42,
    fogFar: 185,
    keyPos: [18, 22, 16],
    keyColor: '#fffaf2',
    keyIntensity: 1.65,
    fillColor: '#c4d4e6',
    fillIntensity: 0.42,
    hemiSky: '#d4e0ec',
    hemiGround: '#6e737a',
    hemiIntensity: 0.58,
    ambientColor: '#f2f4f7',
    ambientIntensity: 0.16,
    bounceColor: '#c8cdd4',
    bounceIntensity: 0.16,
    envIntensity: 0.44,
    exposure: 0.88,
    aoStrength: 0.72,
    bloomStrength: 0.05,
    bloomThreshold: 0.98,
    contrast: 1.08,
    saturation: 0.96,
    warmth: 0.005,
    vignette: 0.12,
    hdriTop: '#687b90',
    hdriHorizon: '#c5cdd6',
    hdriGround: '#757b82',
    softboxMul: 2.0,
    sunMul: 4.0,
  },
  twilight: {
    id: 'twilight',
    label: 'Twilight',
    title: 'Twilight Blue — suasana senja biru dengan kaca & interior hangat',
    skyTop: '#081226',
    skyMid: '#132240',
    skyHorizon: '#21365c',
    floor: '#151e2e',
    gridMinor: '#2a384f',
    gridMajor: '#415370',
    fogColor: '#1b2c4c',
    fogNear: 34,
    fogFar: 145,
    keyPos: [16, 17, 14],
    keyColor: '#91b8ff',
    keyIntensity: 1.02,
    fillColor: '#6d99e0',
    fillIntensity: 0.40,
    hemiSky: '#3b61a2',
    hemiGround: '#162136',
    hemiIntensity: 0.44,
    ambientColor: '#96b8ed',
    ambientIntensity: 0.16,
    bounceColor: '#25344f',
    bounceIntensity: 0.12,
    envIntensity: 0.46,
    exposure: 0.96,
    aoStrength: 0.68,
    bloomStrength: 0.20,
    bloomThreshold: 0.80,
    contrast: 1.12,
    saturation: 1.06,
    warmth: -0.018,
    vignette: 0.22,
    hdriTop: '#0a1632',
    hdriHorizon: '#2c4678',
    hdriGround: '#0e1626',
    softboxMul: 1.8,
    sunMul: 3.4,
  },
};

export function getEnterprisePreset(presetId = 'atelier_day') {
  return ENTERPRISE_PRESETS[presetId] || ENTERPRISE_PRESETS.atelier_day;
}

/**
 * Builds a clean multi-softbox procedural HDRI environment scene for PMREM compilation
 * (used when no custom .hdr file is supplied in /enterprise/hdri/).
 */
export function buildEnterpriseEnvScene(presetId = 'atelier_day') {
  const p = getEnterprisePreset(presetId);
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(28, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(p.hdriTop) },
      uHorizon: { value: new THREE.Color(p.hdriHorizon) },
      uGround: { value: new THREE.Color(p.hdriGround) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vPos;
      void main() {
        float y = vPos.y;
        vec3 col = y >= 0.0
          ? mix(uHorizon, uTop, pow(y, 0.58))
          : mix(uHorizon * 0.78, uGround, pow(-y, 0.45));
        gl_FragColor = vec4(col * 1.15, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const softboxGeo = new THREE.PlaneGeometry(16, 7);
  const sunGeo = new THREE.CircleGeometry(3.4, 24);
  const softboxMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f4f7fb').multiplyScalar(p.softboxMul),
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c8e0fa').multiplyScalar(p.softboxMul * 0.72),
  });
  const sunMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(p.keyColor).multiplyScalar(p.sunMul),
  });

  const topBox = new THREE.Mesh(softboxGeo, softboxMat);
  topBox.position.set(0, 14, 1);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  const keyDisc = new THREE.Mesh(sunGeo, sunMat);
  keyDisc.position.set(p.keyPos[0] * 0.65, Math.max(8, p.keyPos[1] * 0.65), p.keyPos[2] * 0.65);
  keyDisc.lookAt(0, 0, 0);
  envScene.add(keyDisc);

  const fillBox = new THREE.Mesh(softboxGeo, rimMat);
  fillBox.position.set(-16, 7, -10);
  fillBox.lookAt(0, 0, 0);
  envScene.add(fillBox);

  const backBox = new THREE.Mesh(softboxGeo, softboxMat);
  backBox.position.set(10, 5, -16);
  backBox.lookAt(0, 0, 0);
  envScene.add(backBox);

  return {
    envScene,
    dispose: () => {
      domeGeo.dispose();
      domeMat.dispose();
      softboxGeo.dispose();
      sunGeo.dispose();
      softboxMat.dispose();
      rimMat.dispose();
      sunMat.dispose();
    },
  };
}

/**
 * Optional external HDRI loader for public/enterprise/hdri/*.hdr.
 * Returns null gracefully if the file is missing (triggering procedural fallback).
 */
export function tryLoadExternalHdri(url, gl) {
  return new Promise((resolve) => {
    if (!url || !gl) {
      resolve(null);
      return;
    }
    const loader = new RGBELoader();
    loader.load(
      url,
      (hdrTex) => {
        try {
          hdrTex.mapping = THREE.EquirectangularReflectionMapping;
          const pmrem = new THREE.PMREMGenerator(gl);
          pmrem.compileEquirectangularShader();
          const rt = pmrem.fromEquirectangular(hdrTex);
          hdrTex.dispose();
          pmrem.dispose();
          resolve(rt);
        } catch {
          hdrTex.dispose();
          resolve(null);
        }
      },
      undefined,
      () => resolve(null)
    );
  });
}

export function detectWebGL2Capabilities(gl) {
  if (!gl) return { isWebGL2: false, maxAnisotropy: 1, maxTextureSize: 2048, renderer: 'Unknown' };
  const isWebGL2 = Boolean(gl.capabilities?.isWebGL2);
  const maxAnisotropy =
    typeof gl.capabilities?.getMaxAnisotropy === 'function'
      ? gl.capabilities.getMaxAnisotropy()
      : 4;
  const maxTextureSize = gl.capabilities?.maxTextureSize || 4096;
  let rendererName = isWebGL2 ? 'WebGL2' : 'WebGL1';
  try {
    const rawGl = gl.getContext();
    const dbg = rawGl?.getExtension?.('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = rawGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (r) rendererName = String(r).slice(0, 42);
    }
  } catch {
    // Ignore restricted WebGL debug extension
  }
  return { isWebGL2, maxAnisotropy, maxTextureSize, renderer: rendererName };
}
