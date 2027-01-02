import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { useBimStore } from '../store/useBimStore';
import {
  getEnterprisePreset,
  buildEnterpriseEnvScene,
  tryLoadExternalHdri,
  detectWebGL2Capabilities,
} from './materialLibrary';
import { enterpriseRegistry } from './sceneRegistry';
import {
  consumeShadowDirty,
  markShadowDirty,
} from '../utils/viewportPerfState';
import { getOrBuildPmremTexture } from '../utils/pmremCache';

const EnterpriseFilmicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uContrast: { value: 1.07 },
    uSaturation: { value: 1.04 },
    uWarmth: { value: 0.01 },
    uClarity: { value: 0.16 },
    uVignette: { value: 0.14 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    uniform float uClarity;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Subtle architectural micro-clarity sharpening
      if (uClarity > 0.001) {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec3 blur = (
          texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
          texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
        ) * 0.25;
        col += (col - blur) * uClarity;
      }

      // Clean filmic S-curve micro-contrast
      col = max(vec3(0.0), (col - 0.5) * uContrast + 0.5);

      // Gentle highlight warmth / crisp shadow split-tone
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 warmTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.3, 1.0 - uWarmth * 0.55);
      vec3 coolTint = vec3(1.0 - uWarmth * 0.35, 1.0, 1.0 + uWarmth * 0.45);
      col *= mix(coolTint, warmTint, smoothstep(0.2, 0.82, luma));

      float luma2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma2), col, uSaturation);

      vec2 centered = vUv - 0.5;
      float vig = clamp(1.0 - dot(centered, centered) * uVignette * 2.0, 0.68, 1.0);
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), base.a);
    }
  `,
};

const STUDIO_GRID_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STUDIO_GRID_FRAG = /* glsl */ `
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
    float dist = length(vWorldPos.xz - uCenter);
    float fade = 1.0 - smoothstep(uFadeRadius * 0.25, uFadeRadius, dist);
    if (fade <= 0.005) discard;
    float minor = gridLine(vWorldPos.xz, 1.0, 1.1);
    float major = gridLine(vWorldPos.xz, 5.0, 1.45);
    vec3 col = mix(uLineMinor, uLineMajor, major);
    float alpha = max(minor * 0.14, major * 0.30) * fade;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function EnterprisePostPipeline({ config, preset, hasClipping }) {
  const { gl, scene, camera, size } = useThree();
  const isUltra = config?.quality === 'ultra';
  const latestRef = useRef({ config, preset, hasClipping, isUltra, size });
  latestRef.current = { config, preset, hasClipping, isUltra, size };

  // Pre-compile shaders once & register on-demand EffectComposer strictly for Shot HD capture.
  // Live viewport stays on R3F's single native gl.render(scene, camera) path -> ZERO sky flicker & ~5x faster FPS!
  useEffect(() => {
    if (!gl || !scene || !camera) return;

    try {
      gl.compile?.(scene, camera);
    } catch {
      // ignore shader compile hint errors
    }

    const runShotHdComposer = () => {
      const { config: cfg, preset: pr, hasClipping: clip, isUltra: ultra, size: sz } = latestRef.current;
      let composer = null;
      let rt = null;
      let gtaoPass = null;
      let bloomPass = null;
      let gradePass = null;
      try {
        const caps = detectWebGL2Capabilities(gl);
        const maxDpr = ultra ? 1.75 : 1.25;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
        const w = Math.max(1, sz.width || gl.domElement.clientWidth || 1);
        const h = Math.max(1, sz.height || gl.domElement.clientHeight || 1);

        rt = new THREE.WebGLRenderTarget(Math.floor(w * pixelRatio), Math.floor(h * pixelRatio), {
          type: caps.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
          samples: 0,
        });

        composer = new EffectComposer(gl, rt);
        composer.setPixelRatio(pixelRatio);
        composer.setSize(w, h);
        composer.addPass(new RenderPass(scene, camera));

        const aoVal = Number(cfg?.aoStrength ?? pr.aoStrength);
        if (!clip && aoVal > 0.01) {
          try {
            const aoScale = ultra ? 0.5 : 0.4;
            gtaoPass = new GTAOPass(scene, camera, Math.max(2, Math.floor(w * aoScale)), Math.max(2, Math.floor(h * aoScale)));
            gtaoPass.output = GTAOPass.OUTPUT.Default;
            gtaoPass.updateGtaoMaterial({
              radius: 0.56,
              distanceExponent: 1.8,
              thickness: 1.5,
              scale: 1.0,
              samples: ultra ? 8 : 6,
            });
            gtaoPass.blendIntensity = aoVal;
            const skipList = [];
            scene.traverse((obj) => {
              if (obj.userData?.noGtao) {
                skipList.push(obj);
                return;
              }
              if (obj.isMesh && obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                if (
                  mats.some(
                    (m) => !m || m.visible === false || m.isShaderMaterial || (m.transparent && (m.opacity ?? 1) < 0.85)
                  )
                ) {
                  skipList.push(obj);
                }
              }
            });
            const hidden = [];
            const origGtaoRender = gtaoPass.render.bind(gtaoPass);
            gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
              hidden.length = 0;
              for (let i = 0; i < skipList.length; i++) {
                const obj = skipList[i];
                if (obj && obj.visible) {
                  obj.visible = false;
                  hidden.push(obj);
                }
              }
              try {
                origGtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
              } finally {
                for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
              }
            };
            composer.addPass(gtaoPass);
          } catch {
            gtaoPass = null;
          }
        }

        if (pr.bloomStrength > 0.01) {
          bloomPass = new UnrealBloomPass(
            new THREE.Vector2(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5))),
            pr.bloomStrength,
            0.36,
            pr.bloomThreshold
          );
          composer.addPass(bloomPass);
        }

        gradePass = new ShaderPass(EnterpriseFilmicShader);
        gradePass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
        gradePass.uniforms.uContrast.value = pr.contrast;
        gradePass.uniforms.uSaturation.value = pr.saturation;
        gradePass.uniforms.uWarmth.value = pr.warmth;
        gradePass.uniforms.uClarity.value = Number(cfg?.clarity ?? 0.16);
        gradePass.uniforms.uVignette.value = pr.vignette;
        composer.addPass(gradePass);

        composer.addPass(new OutputPass());
        gl.shadowMap.needsUpdate = true;
        composer.render();
      } catch {
        gl.setRenderTarget(null);
        gl.render(scene, camera);
      } finally {
        if (gtaoPass && typeof gtaoPass.dispose === 'function') gtaoPass.dispose();
        if (bloomPass && typeof bloomPass.dispose === 'function') bloomPass.dispose();
        if (composer && typeof composer.dispose === 'function') composer.dispose();
        if (rt) rt.dispose();
        gl.setRenderTarget(null);
      }
    };

    window.__PR4Y_CINEMA_RENDER__ = runShotHdComposer;
    return () => {
      window.__PR4Y_CINEMA_RENDER__ = null;
      if (gl) gl.setRenderTarget(null);
    };
  }, [gl, scene, camera]);

  // Priority 0 (NEVER overrides R3F's single native render pass!): updates static shadow map only when dirty.
  useFrame(() => {
    if (consumeShadowDirty()) {
      gl.shadowMap.needsUpdate = true;
    }
  });

  return null;
}

/**
 * High-Grade WebGL2 Stage for PR4Y Enterprise Mode.
 * Replaces both RealisticRenderRig & EnvironmentTerrain3D when renderQualityMode === 'enterprise'.
 */
export default function EnterpriseStage({ elements = [], yardSize = 64, isXray = false, visualStyle = 'shaded', hasClipping = false }) {
  const { gl, scene, camera } = useThree();
  const config = useBimStore((s) => s.enterpriseConfig);
  const preset = getEnterprisePreset(config?.preset || 'atelier_day');
  const isUltra = config?.quality === 'ultra';
  const showRich = !isXray && (visualStyle === 'shaded' || visualStyle === 'rawBrick');
  const showGrid = config?.showGrid !== false;

  // Sync dirty-node registry cleanly & mark shadow/frame dirty
  useEffect(() => {
    enterpriseRegistry.syncElements(elements);
    markShadowDirty();
  }, [elements]);

  // Disable continuous shadow map re-renders when camera/scene is idle
  useEffect(() => {
    if (!gl) return;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    markShadowDirty();
  }, [gl]);

  // 35mm architectural lens in Enterprise mode
  useEffect(() => {
    if (!camera || !camera.isPerspectiveCamera) return;
    if (Math.abs(camera.fov - 34) > 0.1) {
      camera.fov = 34;
      camera.updateProjectionMatrix();
    }
    return () => {
      if (camera.isPerspectiveCamera && Math.abs(camera.fov - 45) > 0.1) {
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
    };
  }, [camera]);

  // Tone mapping & exposure
  useEffect(() => {
    if (!gl) return;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    const exp = Number(config?.exposure ?? preset.exposure);
    gl.toneMappingExposure = Math.min(1.18, Math.max(0.55, exp));
  }, [gl, config?.exposure, preset.exposure]);

  // Tight-fit building bounds
  const bounds = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const el of elements) {
      if (!el?.position || !el?.dimensions) continue;
      const x = Number(el.position[0]) || 0;
      const z = Number(el.position[2]) || 0;
      const hw = (Number(el.dimensions[0]) || 1) * 0.5;
      const hd = (Number(el.dimensions[2]) || 1) * 0.5;
      minX = Math.min(minX, x - hw);
      maxX = Math.max(maxX, x + hw);
      minZ = Math.min(minZ, z - hd);
      maxZ = Math.max(maxZ, z + hd);
    }
    if (!Number.isFinite(minX)) return { cx: 0, cz: 0, halfExtent: 14, centerY: 1.5 };
    const span = Math.max(maxX - minX, maxZ - minZ, 8);
    return {
      cx: (minX + maxX) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      halfExtent: Math.min(44, Math.max(11, span * 0.72 + 5)),
      centerY: 1.5,
    };
  }, [elements]);

  // PMREM HDRI (tries /enterprise/hdri/ from manifest first, then high-grade procedural fallback)
  useEffect(() => {
    if (!gl || !scene || !showRich) {
      if (scene) {
        scene.environment = null;
        if (visualStyle === 'hiddenLine' && !isXray) {
          scene.background = new THREE.Color('#f4f7fb');
        }
      }
      return;
    }
    let disposed = false;
    let envRT = null;
    let cleanupProc = null;

    const applyEnv = async () => {
      const manifest = await enterpriseRegistry.loadManifestOnce();
      const hdrPath = manifest?.hdri?.[preset.id] || null;
      if (hdrPath && !disposed) {
        const extRT = await tryLoadExternalHdri(hdrPath, gl);
        if (extRT && !disposed) {
          envRT = extRT;
          scene.environment = envRT.texture;
          scene.background = new THREE.Color(preset.floor);
          if ('environmentIntensity' in scene) scene.environmentIntensity = preset.envIntensity;
          return;
        }
      }
      if (disposed) return;
      try {
        const tex = getOrBuildPmremTexture(
          gl,
          `enterprise_${preset.id}`,
          () => buildEnterpriseEnvScene(preset.id),
          0.025
        );
        if (!disposed) {
          scene.environment = tex;
          scene.background = new THREE.Color(visualStyle === 'hiddenLine' ? '#f4f7fb' : preset.floor);
          if ('environmentIntensity' in scene) scene.environmentIntensity = preset.envIntensity;
        }
      } catch {
        scene.environment = null;
      }
    };

    applyEnv();

    return () => {
      disposed = true;
      if (scene && scene.environment === envRT?.texture) scene.environment = null;
      if (scene) scene.background = null;
      if (envRT) envRT.dispose();
      if (cleanupProc) cleanupProc();
    };
  }, [gl, scene, showRich, visualStyle, isXray, preset.id, preset.floor, preset.envIntensity]);

  // Linear far fog (zero haze on the house itself)
  useEffect(() => {
    if (!scene) return;
    if (showRich) {
      scene.fog = new THREE.Fog(preset.fogColor, preset.fogNear, preset.fogFar);
    } else {
      scene.fog = null;
    }
    return () => {
      if (scene) scene.fog = null;
    };
  }, [scene, showRich, preset.fogColor, preset.fogNear, preset.fogFar]);

  // Sky & Grid Shader Uniforms
  const skyUniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color(preset.skyTop) },
      uMid: { value: new THREE.Color(preset.skyMid) },
      uHorizon: { value: new THREE.Color(preset.skyHorizon) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const gridUniforms = useMemo(
    () => ({
      uLineMinor: { value: new THREE.Color(preset.gridMinor) },
      uLineMajor: { value: new THREE.Color(preset.gridMajor) },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uFadeRadius: { value: Math.max(46, yardSize * 0.95) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  useEffect(() => {
    skyUniforms.uTop.value.set(preset.skyTop);
    skyUniforms.uMid.value.set(preset.skyMid);
    skyUniforms.uHorizon.value.set(preset.skyHorizon);
    gridUniforms.uLineMinor.value.set(preset.gridMinor);
    gridUniforms.uLineMajor.value.set(preset.gridMajor);
    gridUniforms.uCenter.value.set(bounds.cx, bounds.cz);
    gridUniforms.uFadeRadius.value = Math.max(46, yardSize * 0.95);
  }, [preset, bounds.cx, bounds.cz, yardSize, skyUniforms, gridUniforms]);

  const gridShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: gridUniforms,
        vertexShader: STUDIO_GRID_VERT,
        fragmentShader: STUDIO_GRID_FRAG,
        transparent: true,
        depthWrite: false,
        extensions: { derivatives: true },
      }),
    [gridUniforms]
  );

  useEffect(() => () => gridShaderMat.dispose(), [gridShaderMat]);

  // Directional sun target locked to building center
  const dirLightRef = useRef(null);
  const dirTarget = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    dirTarget.position.set(bounds.cx, 0, bounds.cz);
    dirTarget.updateMatrixWorld();
    if (dirLightRef.current) {
      dirLightRef.current.target = dirTarget;
      if (dirLightRef.current.shadow?.camera) {
        dirLightRef.current.shadow.camera.updateProjectionMatrix();
      }
    }
    markShadowDirty();
  }, [bounds.cx, bounds.cz, bounds.halfExtent, config?.sunAzimuth, preset.id, showRich, shadowSize, dirTarget]);

  const azRad = ((Number(config?.sunAzimuth) || 0) * Math.PI) / 180;
  const cosA = Math.cos(azRad);
  const sinA = Math.sin(azRad);
  const keyPos = [
    preset.keyPos[0] * cosA - preset.keyPos[2] * sinA + bounds.cx,
    preset.keyPos[1],
    preset.keyPos[0] * sinA + preset.keyPos[2] * cosA + bounds.cz,
  ];
  const fillPos = [
    -preset.keyPos[0] * 0.65 * cosA + preset.keyPos[2] * 0.65 * sinA + bounds.cx,
    11,
    -preset.keyPos[0] * 0.65 * sinA - preset.keyPos[2] * 0.65 * cosA + bounds.cz,
  ];
  const shadowSize = isUltra ? 2048 : 1024;
  const groundSize = Math.max(180, yardSize * 3);

  const isHiddenLine = visualStyle === 'hiddenLine' && !isXray;
  const skyDomeRef = useRef(null);
  useFrame(({ camera }) => {
    if (skyDomeRef.current && showRich) {
      skyDomeRef.current.position.copy(camera.position);
    }
  });

  return (
    <group name="pr4y-enterprise-webgl2-stage">
      <primitive object={dirTarget} />
      <ambientLight intensity={isHiddenLine ? 1.1 : preset.ambientIntensity} color={isHiddenLine ? '#ffffff' : preset.ambientColor} />
      <hemisphereLight args={[isHiddenLine ? '#ffffff' : preset.hemiSky, isHiddenLine ? '#e2e8f0' : preset.hemiGround, isHiddenLine ? 0.45 : preset.hemiIntensity]} />
      <directionalLight
        ref={dirLightRef}
        position={keyPos}
        intensity={isHiddenLine ? 0.65 : preset.keyIntensity}
        color={isHiddenLine ? '#ffffff' : preset.keyColor}
        castShadow={showRich}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-camera-left={-bounds.halfExtent}
        shadow-camera-right={bounds.halfExtent}
        shadow-camera-top={bounds.halfExtent}
        shadow-camera-bottom={-bounds.halfExtent}
        shadow-bias={-0.0003}
        shadow-normalBias={0.024}
        shadow-radius={isUltra ? 2.4 : 2.8}
      />
      <directionalLight position={fillPos} intensity={preset.fillIntensity} color={preset.fillColor} />
      <directionalLight
        position={[bounds.cx, -12, bounds.cz]}
        intensity={preset.bounceIntensity}
        color={preset.bounceColor}
      />

      {/* Warm interior bounce in Twilight preset */}
      {showRich && preset.id === 'twilight' && (
        <pointLight
          position={[bounds.cx, bounds.centerY, bounds.cz]}
          color="#ffb566"
          intensity={14}
          distance={Math.max(14, bounds.halfExtent * 1.2)}
          decay={2}
        />
      )}

      {showRich && (
        <>
          <mesh ref={skyDomeRef} renderOrder={-1000} frustumCulled={false} userData={{ noGtao: true }}>
            <sphereGeometry args={[180, 32, 20]} />
            <shaderMaterial
              side={THREE.BackSide}
              depthWrite={false}
              depthTest={false}
              fog={false}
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

          <mesh position={[bounds.cx, -0.055, bounds.cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[Math.max(110, groundSize * 0.65), 72]} />
            <meshStandardMaterial color={preset.floor} roughness={0.92} metalness={0.02} />
          </mesh>

          {showGrid && (
            <mesh
              userData={{ noGtao: true }}
              position={[bounds.cx, -0.048, bounds.cz]}
              rotation={[-Math.PI / 2, 0, 0]}
              material={gridShaderMat}
              raycast={() => null}
            >
              <circleGeometry args={[Math.max(96, groundSize * 0.56), 72]} />
            </mesh>
          )}

          {!hasClipping && (
            <group userData={{ noGtao: true }}>
              <ContactShadows
                position={[bounds.cx, 0.002, bounds.cz]}
                opacity={preset.id === 'twilight' ? 0.34 : 0.42}
                scale={Math.max(24, bounds.halfExtent * 2.1)}
                blur={2.0}
                far={3.6}
                resolution={isUltra ? 512 : 256}
                frames={1}
                color="#0e1420"
              />
            </group>
          )}

          <EnterprisePostPipeline config={config} preset={preset} hasClipping={hasClipping} />
        </>
      )}
    </group>
  );
}
