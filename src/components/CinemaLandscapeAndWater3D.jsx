import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform float uTime;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 4.2 + uTime * 1.45) * 0.011 + cos(pos.y * 5.0 - uTime * 1.2) * 0.009;
    float dWaveX = cos(pos.x * 4.2 + uTime * 1.45) * 0.046;
    float dWaveY = -sin(pos.y * 5.0 - uTime * 1.2) * 0.045;
    pos.z += wave;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(vec3(-dWaveX, 1.0, -dWaveY));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform float uTime;
  uniform float uIsNight;
  uniform vec3 uSkyReflect;

  float ripplePattern(vec2 p, float t) {
    float a = sin(p.x * 5.2 + t * 1.1) * cos(p.y * 4.8 - t * 0.9);
    float b = sin((p.x + p.y) * 7.5 - t * 1.4) * 0.5;
    float c = cos((p.x - p.y) * 9.0 + t * 1.6) * 0.3;
    return (a + b + c) * 0.5 + 0.5;
  }

  void main() {
    float r1 = ripplePattern(vWorldPos.xz * 1.25, uTime);
    float r2 = ripplePattern(vWorldPos.xz * 1.95 + vec2(1.4, -0.8), -uTime * 0.85);
    float caustic = pow(clamp(r1 * r2 * 1.45, 0.0, 1.0), 2.5);

    // #09 Fresnel Rim Light: pow(1.0 - max(dot(N, V), 0.0), 4.0)
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vWorldNormal);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);

    vec3 deepCol = mix(vec3(0.04, 0.44, 0.60), vec3(0.02, 0.14, 0.26), uIsNight);
    vec3 shallowCol = mix(vec3(0.16, 0.72, 0.84), vec3(0.05, 0.28, 0.44), uIsNight);
    vec3 glintCol = mix(vec3(1.0, 0.96, 0.88), vec3(0.62, 0.80, 1.0), uIsNight);

    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    vec3 col = mix(shallowCol, deepCol, smoothstep(0.0, 0.36, edgeDist));
    col = mix(col, uSkyReflect, clamp(fresnel * 0.82, 0.0, 0.82));
    col += glintCol * caustic * mix(0.36, 0.20, uIsNight);

    // Biarkan refleksi planar Reflector di bawah permukaan tetap terbaca jernih
    float alpha = mix(0.38, 0.62, clamp(edgeDist * 1.5 + fresnel * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

// #08 Projected moving Water Caustics webs on pool floor
const CAUSTICS_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uIsNight;

  float causticNet(vec2 p, float t) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float minD = 1.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 n = vec2(float(x), float(y));
        vec2 rnd = fract(sin(vec2(dot(i + n, vec2(127.1, 311.7)), dot(i + n, vec2(269.5, 183.3)))) * 43758.5453);
        vec2 pt = 0.5 + 0.42 * sin(t * 1.15 + 6.2831 * rnd);
        float d = length(n + pt - f);
        minD = min(minD, d);
      }
    }
    return pow(clamp(minD, 0.0, 1.0), 2.8);
  }

  void main() {
    float edgeFade = smoothstep(0.0, 0.14, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
    float c1 = causticNet(vWorldPos.xz * 2.1, uTime);
    float c2 = causticNet(vWorldPos.xz * 2.8 + vec2(3.1, 1.7), -uTime * 0.85);
    float web = clamp((c1 + c2) * 0.72, 0.0, 1.0) * edgeFade;
    vec3 col = mix(vec3(0.45, 0.90, 1.0), vec3(0.28, 0.58, 0.95), uIsNight);
    gl_FragColor = vec4(col * web * mix(0.55, 0.30, uIsNight), web * mix(0.6, 0.32, uIsNight));
  }
`;

/**
 * #07 Planar Reflection nyata untuk permukaan air kolam renang (mirrored camera -> texture).
 * Dibungkus try/catch agar tetap aman di perangkat WebGL terbatas.
 */
function PoolPlanarReflector({ width, depth, position, rotY, tintColor }) {
  const reflectorObj = useMemo(() => {
    try {
      const geo = new THREE.PlaneGeometry(width, depth);
      const ref = new Reflector(geo, {
        clipBias: 0.003,
        textureWidth: 512,
        textureHeight: 512,
        color: tintColor,
      });
      ref.rotation.x = -Math.PI / 2;
      ref.userData = { noGtao: true };
      return ref;
    } catch {
      return null;
    }
  }, [width, depth, tintColor]);

  useEffect(() => {
    return () => {
      if (reflectorObj) {
        if (reflectorObj.geometry) reflectorObj.geometry.dispose();
        if (typeof reflectorObj.dispose === 'function') reflectorObj.dispose();
      }
    };
  }, [reflectorObj]);

  if (!reflectorObj) return null;
  return (
    <group position={position} rotation={[0, rotY, 0]} userData={{ noGtao: true }}>
      <primitive object={reflectorObj} />
    </group>
  );
}

const PR4Y_STUDIO_GRID_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PR4Y_STUDIO_GRID_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  uniform vec3 uLineMinor;
  uniform vec3 uLineMajor;
  uniform vec2 uCenter;
  uniform float uFadeRadius;

  float gridLine(vec2 coord, float spacing, float width) {
    vec2 g = abs(fract(coord / spacing - 0.5) - 0.5) / max(fwidth(coord / spacing), vec2(0.0001));
    return 1.0 - min(min(g.x, g.y) / width, 1.0);
  }

  void main() {
    vec2 rel = vWorldPos.xz - uCenter;
    float dist = length(rel);
    float fade = 1.0 - smoothstep(uFadeRadius * 0.28, uFadeRadius, dist);
    if (fade <= 0.005) discard;

    float minor = gridLine(vWorldPos.xz, 1.0, 1.15);
    float major = gridLine(vWorldPos.xz, 5.0, 1.55);

    vec3 col = mix(uLineMinor, uLineMajor, major);
    float alpha = max(minor * 0.16, major * 0.32) * fade;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Clean PR4Y Studio architectural ground & cyclorama for Cinema V-Ray mode:
 * - No trees or clutter around the house.
 * - Soft neutral matte studio floor with crisp radial-fading 1m / 5m architectural grid (toggleable).
 * - Seamless soft horizon sky cyclorama dome.
 * - Planar Reflection + Fresnel Rim + animated GLSL ripple & floor caustics inside actual pool elements.
 */
export default function CinemaLandscapeAndWater3D({
  elements = [],
  isNight = false,
  cinemaMood = null,
  isStructMode = false,
  showStudioGrid = false,
  yardSize = 64,
}) {
  const waterMatRef = useRef(null);
  const causticsMatRef = useRef(null);
  const mood = cinemaMood || (isNight ? 'blue_hour' : 'golden');
  const isBlueHour = mood === 'blue_hour' && !isStructMode;
  const isDaylight = mood === 'daylight' && !isStructMode;

  const moodPalette = useMemo(() => {
    if (isStructMode) {
      return {
        skyTop: '#4e6986',
        skyMid: '#748da8',
        skyHorizon: '#9bb0c4',
        floor: '#6f8092',
        gridMinor: '#536578',
        gridMajor: '#3e4f61',
        reflectTint: '#7a8fa6',
        skyReflect: '#9cb5cc',
      };
    }
    if (isBlueHour) {
      return {
        skyTop: '#071022',
        skyMid: '#111d38',
        skyHorizon: '#1d2e50',
        floor: '#141c2b',
        gridMinor: '#2a374d',
        gridMajor: '#3f506b',
        reflectTint: '#4b6388',
        skyReflect: '#3e5c8a',
      };
    }
    if (isDaylight) {
      return {
        skyTop: '#4c739c',
        skyMid: '#86a4c2',
        skyHorizon: '#b8c7d6',
        floor: '#7e8894',
        gridMinor: '#606b78',
        gridMajor: '#47525e',
        reflectTint: '#7e99b5',
        skyReflect: '#a6c4e0',
      };
    }
    return {
      skyTop: '#425d7d',
      skyMid: '#8a8580',
      skyHorizon: '#baa894',
      floor: '#7c7872',
      gridMinor: '#5e5a54',
      gridMajor: '#47433e',
      reflectTint: '#8a7e70',
      skyReflect: '#d8bc9b',
    };
  }, [isStructMode, isBlueHour, isDaylight]);

  const skyUniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color(moodPalette.skyTop) },
      uMid: { value: new THREE.Color(moodPalette.skyMid) },
      uHorizon: { value: new THREE.Color(moodPalette.skyHorizon) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const gridUniforms = useMemo(
    () => ({
      uLineMinor: { value: new THREE.Color(moodPalette.gridMinor) },
      uLineMajor: { value: new THREE.Color(moodPalette.gridMajor) },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uFadeRadius: { value: Math.max(46, yardSize * 0.95) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    skyUniforms.uTop.value.set(moodPalette.skyTop);
    skyUniforms.uMid.value.set(moodPalette.skyMid);
    skyUniforms.uHorizon.value.set(moodPalette.skyHorizon);
    gridUniforms.uLineMinor.value.set(moodPalette.gridMinor);
    gridUniforms.uLineMajor.value.set(moodPalette.gridMajor);
    gridUniforms.uFadeRadius.value = Math.max(46, yardSize * 0.95);
  }, [moodPalette, yardSize, skyUniforms, gridUniforms]);

  const waterShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIsNight: { value: isBlueHour ? 1 : 0 },
          uSkyReflect: { value: new THREE.Color(moodPalette.skyReflect) },
        },
        vertexShader: WATER_VERTEX_SHADER,
        fragmentShader: WATER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const causticsShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uIsNight: { value: isBlueHour ? 1 : 0 },
        },
        vertexShader: PR4Y_STUDIO_GRID_VERTEX_SHADER.replace(
          'varying vec3 vWorldPos;',
          'varying vec2 vUv;\nvarying vec3 vWorldPos;'
        ).replace(
          'void main() {',
          'void main() {\n    vUv = uv;'
        ),
        fragmentShader: CAUSTICS_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    waterShaderMat.uniforms.uIsNight.value = isBlueHour ? 1 : 0;
    waterShaderMat.uniforms.uSkyReflect.value.set(moodPalette.skyReflect);
    causticsShaderMat.uniforms.uIsNight.value = isBlueHour ? 1 : 0;
  }, [isBlueHour, moodPalette.skyReflect, waterShaderMat, causticsShaderMat]);

  const gridShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: gridUniforms,
        vertexShader: PR4Y_STUDIO_GRID_VERTEX_SHADER,
        fragmentShader: PR4Y_STUDIO_GRID_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        extensions: { derivatives: true },
      }),
    [gridUniforms]
  );

  useEffect(() => {
    waterMatRef.current = waterShaderMat;
    causticsMatRef.current = causticsShaderMat;
    return () => {
      waterShaderMat.dispose();
      causticsShaderMat.dispose();
      gridShaderMat.dispose();
    };
  }, [waterShaderMat, causticsShaderMat, gridShaderMat]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    if (waterMatRef.current) waterMatRef.current.uniforms.uTime.value += dt;
    if (causticsMatRef.current) causticsMatRef.current.uniforms.uTime.value += dt;
  });

  const { bounds, pools } = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const poolList = [];
    for (const el of elements) {
      if (!el || !el.position || !el.dimensions) continue;
      const x = Number(el.position[0]) || 0;
      const z = Number(el.position[2]) || 0;
      const hw = (Number(el.dimensions[0]) || 1) / 2;
      const hd = (Number(el.dimensions[2]) || 1) / 2;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
      if (el.type === 'pool') poolList.push(el);
    }
    if (!Number.isFinite(minX)) {
      return { bounds: { cx: 0, cz: 0 }, pools: [] };
    }
    return {
      bounds: { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 },
      pools: poolList,
    };
  }, [elements]);

  useEffect(() => {
    gridUniforms.uCenter.value.set(bounds.cx, bounds.cz);
  }, [bounds.cx, bounds.cz, gridUniforms]);

  const groundSize = Math.max(160, yardSize * 3);

  return (
    <group name="cinema-vray-pr4y-studio-terrain">
      {/* Seamless PR4Y Studio architectural sky cyclorama */}
      <mesh userData={{ noGtao: true }}>
        <sphereGeometry args={[140, 32, 20]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 uTop;
            uniform vec3 uMid;
            uniform vec3 uHorizon;
            varying vec3 vDir;
            void main() {
              float y = clamp(vDir.y, 0.0, 1.0);
              vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, y));
              col = mix(col, uTop, smoothstep(0.24, 0.9, y));
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Clean matte architectural studio floor (PR4Y Studio look) */}
      <mesh position={[bounds.cx, -0.055, bounds.cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[groundSize, groundSize]} />
        <meshStandardMaterial
          color={moodPalette.floor}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Radial-fading fine architectural 1m / 5m floor grid (toggleable via Tune drawer) */}
      {showStudioGrid && (
        <mesh
          userData={{ noGtao: true }}
          position={[bounds.cx, -0.048, bounds.cz]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={gridShaderMat}
          raycast={() => null}
        >
          <planeGeometry args={[groundSize, groundSize]} />
        </mesh>
      )}

      {/* #07 Planar Reflection + #08 Projected Floor Caustics + #09 Fresnel Water Surface inside actual pools */}
      {pools.map((p) => {
        const pw = Math.max(0.8, (Number(p.dimensions?.[0]) || 3) - 0.24);
        const pd = Math.max(0.8, (Number(p.dimensions?.[2]) || 2) - 0.24);
        const poolH = Number(p.dimensions?.[1]) || 1.2;
        const topY = (Number(p.position?.[1]) || -0.5) + poolH / 2 - 0.06;
        const bottomY = (Number(p.position?.[1]) || -0.5) - poolH / 2 + 0.14;
        const rotY = p.rotation?.[1] || 0;
        return (
          <group key={`cwater-grp-${p.id}`}>
            <PoolPlanarReflector
              width={pw}
              depth={pd}
              position={[p.position[0], topY - 0.018, p.position[2]]}
              rotY={rotY}
              tintColor={moodPalette.reflectTint}
            />
            <mesh
              userData={{ noGtao: true }}
              position={[p.position[0], bottomY, p.position[2]]}
              rotation={[-Math.PI / 2, 0, rotY]}
              material={causticsShaderMat}
              raycast={() => null}
            >
              <planeGeometry args={[pw, pd]} />
            </mesh>
            <mesh
              userData={{ noGtao: true }}
              position={[p.position[0], topY, p.position[2]]}
              rotation={[-Math.PI / 2, 0, rotY]}
              material={waterShaderMat}
              raycast={() => null}
            >
              <planeGeometry args={[pw, pd, 24, 24]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
