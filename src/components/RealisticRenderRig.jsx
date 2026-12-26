import { useBimStore } from '../store/useBimStore';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Custom GLSL V-Ray / Corona Architectural Filmic Color Grading Shader:
 * - Micro-contrast & architectural tonal S-curve
 * - Subtle warm highlight / cool shadow split-tone (signature Cinema / V-Ray look)
 * - Gentle 35mm architectural lens vignette + subtle detail sharpening
 */
const VrayFilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uContrast: { value: 1.07 },
    uSaturation: { value: 1.08 },
    uVignette: { value: 0.24 },
    uWarmth: { value: 0.045 },
    uSharpness: { value: 0.16 },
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
    uniform float uVignette;
    uniform float uWarmth;
    uniform float uSharpness;
    varying vec2 vUv;

    void main() {
      vec4 baseTex = texture2D(tDiffuse, vUv);
      vec3 col = baseTex.rgb;

      // Subtle architectural unsharp mask (mempertajam nat keramik, mullion aluminium & lis)
      if (uSharpness > 0.001) {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec3 blur = (
          texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
          texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
        ) * 0.25;
        col = col + (col - blur) * uSharpness;
      }

      // Filmic micro-contrast
      col = max(vec3(0.0), (col - 0.5) * uContrast + 0.5);

      // Architectural split-tone: warm sunlit highlights + slightly crisp cool shadows
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 warmTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.65);
      vec3 coolTint = vec3(1.0 - uWarmth * 0.45, 1.0, 1.0 + uWarmth * 0.55);
      col *= mix(coolTint, warmTint, smoothstep(0.18, 0.82, luma));

      // Controlled architectural saturation
      float luma2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma2), col, uSaturation);

      // Gentle 35mm architectural lens vignette
      vec2 centered = vUv - 0.5;
      float distSq = dot(centered, centered);
      float vig = clamp(1.0 - distSq * uVignette * 2.1, 0.62, 1.0);
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), baseTex.a);
    }
  `,
};

/**
 * Membangun scene HDRI Studio & Langit Arsitektur Prosedural (tanpa unduh file eksternal)
 * untuk dikompilasi lewat PMREMGenerator sehingga kaca, aluminium, stainless, marmer & resin
 * memantulkan langit, matahari, dan softbox studio seperti V-Ray!
 */
function buildCinemaArchitecturalEnvScene(mood = 'golden') {
  const envScene = new THREE.Scene();

  const palette =
    mood === 'blue_hour'
      ? {
          top: '#0a1430',
          horizon: '#28406e',
          ground: '#0d1422',
          softbox: '#5678aa',
          softboxMul: 1.9,
          sun: '#b5d2ff',
          sunMul: 3.4,
          sunPos: [14, 10, 12],
          rim: '#7ea8e8',
          rimMul: 1.7,
        }
      : mood === 'daylight'
      ? {
          top: '#4472a6',
          horizon: '#b8c7d6',
          ground: '#6a727c',
          softbox: '#e8eff7',
          softboxMul: 2.2,
          sun: '#fff4e0',
          sunMul: 4.4,
          sunPos: [14, 16, 12],
          rim: '#aac8e8',
          rimMul: 1.6,
        }
      : {
          top: '#38577c',
          horizon: '#c2aa90',
          ground: '#635c54',
          softbox: '#f2e8da',
          softboxMul: 2.0,
          sun: '#ffdca8',
          sunMul: 4.8,
          sunPos: [18, 9.5, 13],
          rim: '#9ebde0',
          rimMul: 1.5,
        };

  // Architectural Sky / Dome hemisphere sphere
  const domeGeo = new THREE.SphereGeometry(28, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(palette.top) },
      uHorizon: { value: new THREE.Color(palette.horizon) },
      uGround: { value: new THREE.Color(palette.ground) },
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
          ? mix(uHorizon, uTop, pow(y, 0.55))
          : mix(uHorizon * 0.72, uGround, pow(-y, 0.45));
        gl_FragColor = vec4(col * 1.45, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Overhead V-Ray Studio Softbox Panels (memberi pantulan bersih pada kaca, lantai marmer, resin & logam!)
  const softboxMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.softbox).multiplyScalar(palette.softboxMul),
  });
  const warmSunMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.sun).multiplyScalar(palette.sunMul),
  });
  const rimCoolMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(palette.rim).multiplyScalar(palette.rimMul),
  });

  const topBox1 = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), softboxMat);
  topBox1.position.set(0, 14, 2);
  topBox1.rotation.x = Math.PI / 2;
  envScene.add(topBox1);

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.8, 24), warmSunMat);
  sunDisc.position.set(palette.sunPos[0], palette.sunPos[1], palette.sunPos[2]);
  sunDisc.lookAt(0, 0, 0);
  envScene.add(sunDisc);

  const sideFill = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), rimCoolMat);
  sideFill.position.set(-16, 6, -10);
  sideFill.lookAt(0, 0, 0);
  envScene.add(sideFill);

  const frontFill = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), softboxMat);
  frontFill.position.set(10, 5, -15);
  frontFill.lookAt(0, 0, 0);
  envScene.add(frontFill);

  return {
    envScene,
    dispose: () => {
      domeGeo.dispose();
      domeMat.dispose();
      softboxMat.dispose();
      warmSunMat.dispose();
      rimCoolMat.dispose();
    },
  };
}

/**
 * Komponen Post-Processing Multi-Pass Cinema / V-Ray Look (hanya di-mount saat mode `cinema_vray` aktif!):
 * - MSAA HalfFloat RenderTarget
 * - RenderPass -> GTAOPass (AO Sudut Ruangan) -> UnrealBloomPass (Pendar Lampu/LED) -> VrayFilmicGradeShader -> OutputPass
 */
function CinemaVrayPostPipeline({ cinemaConfig, hasClipping, activeMood, graphicsQuality = 'medium' }) {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef(null);
  const passesRef = useRef({});
  const isBlueHour = activeMood === 'blue_hour';
  const isDaylight = activeMood === 'daylight';

  useEffect(() => {
    if (!gl || !scene || !camera) return;

    let composer = null;
    let rt = null;
    let gtaoPass = null;
    let bloomPass = null;
    let gradePass = null;
    let outputPass = null;

    try {
      // Adaptive V-Ray GPU resolution: potato laptop (1.0) / balanced (1.25) / high (1.5)
      const maxDpr = graphicsQuality === 'high' ? 1.5 : graphicsQuality === 'medium' ? 1.25 : 1.0;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, size.width);
      const h = Math.max(1, size.height);

      // WebGL2 MSAA only on High preset so Intel/Firefox/integrated GPUs stay smooth!
      const isWebGL2 = Boolean(gl.capabilities?.isWebGL2);
      const rtSamples = isWebGL2 && graphicsQuality === 'high' ? 2 : 0;
      rt = new THREE.WebGLRenderTarget(w * pixelRatio, h * pixelRatio, {
        type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: rtSamples,
      });

      composer = new EffectComposer(gl, rt);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);

      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      // 1. GTAO (adaptive resolution & samples for smooth FPS on low-end laptops & all browsers)
      try {
        const aoScale = graphicsQuality === 'high' ? 0.6 : graphicsQuality === 'medium' ? 0.5 : 0.42;
        const aoSamples = graphicsQuality === 'high' ? 8 : 6;
        gtaoPass = new GTAOPass(scene, camera, Math.max(2, Math.floor(w * aoScale)), Math.max(2, Math.floor(h * aoScale)));
        gtaoPass.output = GTAOPass.OUTPUT.Default;
        gtaoPass.updateGtaoMaterial({
          radius: 0.62,
          distanceExponent: 1.85,
          thickness: 1.65,
          scale: 1.0,
          samples: aoSamples,
        });
        gtaoPass.blendIntensity = cinemaConfig?.aoStrength ?? 0.62;
        gtaoPass.enabled = Boolean(cinemaConfig?.enableAo !== false && !hasClipping);

        // v35.0 FIX: Cegah GTAOPass menggambar bidang raycast tak terlihat (material.visible=false),
        // Grid, ContactShadows, & kaca transparan sebagai "objek kaca hitam" saat overrideMaterial aktif!
        const origGtaoRender = gtaoPass.render.bind(gtaoPass);
        gtaoPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
          const hiddenForGtao = [];
          scene.traverse((obj) => {
            if (!obj.visible) return;
            if (obj.userData?.noGtao) {
              obj.visible = false;
              hiddenForGtao.push(obj);
              return;
            }
            if (obj.isMesh && obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              const shouldSkip = mats.some(
                (m) =>
                  !m ||
                  m.visible === false ||
                  m.isShaderMaterial ||
                  (m.transparent && (m.opacity ?? 1) < 0.82)
              );
              if (shouldSkip) {
                obj.visible = false;
                hiddenForGtao.push(obj);
              }
            }
          });
          try {
            origGtaoRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
          } finally {
            for (let hi = 0; hi < hiddenForGtao.length; hi++) {
              hiddenForGtao[hi].visible = true;
            }
          }
        };

        composer.addPass(gtaoPass);
      } catch {
        gtaoPass = null;
      }

      // 2. #11 Calmer Selective UnrealBloom (seperti frame #15 & #17: glow lembut elegan, tidak membakar dinding!)
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5))),
        cinemaConfig?.bloomStrength ?? 0.12,
        0.38,
        isBlueHour ? 0.80 : 0.96
      );
      bloomPass.enabled = Boolean(cinemaConfig?.enableBloom !== false);
      composer.addPass(bloomPass);

      // 3. V-Ray Filmic Color Grading + Subtle Sharpen + Optical Vignette
      gradePass = new ShaderPass(VrayFilmicGradeShader);
      gradePass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
      gradePass.uniforms.uContrast.value = cinemaConfig?.contrast ?? 1.09;
      gradePass.uniforms.uSaturation.value = isBlueHour ? 1.06 : isDaylight ? 1.02 : 1.06;
      gradePass.uniforms.uVignette.value = cinemaConfig?.vignette ?? 0.14;
      gradePass.uniforms.uWarmth.value = isBlueHour ? -0.02 : isDaylight ? 0.008 : 0.032;
      gradePass.uniforms.uSharpness.value = isDaylight ? 0.22 : 0.19;
      gradePass.enabled = Boolean(cinemaConfig?.enableColorGrade !== false);
      composer.addPass(gradePass);

      // 4. OutputPass (ACESFilmicToneMapping + sRGB final output)
      outputPass = new OutputPass();
      composer.addPass(outputPass);

      composerRef.current = composer;
      passesRef.current = { gtaoPass, bloomPass, gradePass };

      // Expose ke capture viewport agar screenshot / AI Render membawa hasil V-Ray penuh!
      window.__PR4Y_CINEMA_RENDER__ = () => {
        if (composerRef.current) composerRef.current.render();
      };
    } catch {
      composerRef.current = null;
    }

    return () => {
      window.__PR4Y_CINEMA_RENDER__ = null;
      if (gtaoPass && typeof gtaoPass.dispose === 'function') gtaoPass.dispose();
      if (bloomPass && typeof bloomPass.dispose === 'function') bloomPass.dispose();
      if (composer && typeof composer.dispose === 'function') composer.dispose();
      if (rt) rt.dispose();
      composerRef.current = null;
      passesRef.current = {};
      if (gl) gl.setRenderTarget(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  // Resize composer cleanly
  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    const maxDpr = graphicsQuality === 'high' ? 1.5 : graphicsQuality === 'medium' ? 1.25 : 1.0;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(Math.max(1, size.width), Math.max(1, size.height));
    if (passesRef.current.gradePass) {
      passesRef.current.gradePass.uniforms.uResolution.value.set(
        Math.max(1, size.width) * pixelRatio,
        Math.max(1, size.height) * pixelRatio
      );
    }
  }, [size.width, size.height, graphicsQuality]);

  // Live-update Cinema / V-Ray parameters without recreating WebGL buffers!
  useEffect(() => {
    const { gtaoPass, bloomPass, gradePass } = passesRef.current;
    if (gtaoPass) {
      gtaoPass.enabled = Boolean(cinemaConfig?.enableAo !== false && !hasClipping);
      gtaoPass.blendIntensity = Number(cinemaConfig?.aoStrength ?? 0.62);
    }
    if (bloomPass) {
      bloomPass.enabled = Boolean(cinemaConfig?.enableBloom !== false);
      bloomPass.strength = Number(cinemaConfig?.bloomStrength ?? 0.12);
      bloomPass.radius = 0.38;
      bloomPass.threshold = isBlueHour ? 0.80 : 0.96;
    }
    if (gradePass) {
      gradePass.enabled = Boolean(cinemaConfig?.enableColorGrade !== false);
      gradePass.uniforms.uContrast.value = Number(cinemaConfig?.contrast ?? 1.09);
      gradePass.uniforms.uVignette.value = Number(cinemaConfig?.vignette ?? 0.14);
      gradePass.uniforms.uWarmth.value = isBlueHour ? -0.02 : isDaylight ? 0.008 : 0.032;
      gradePass.uniforms.uSaturation.value = isBlueHour ? 1.06 : isDaylight ? 1.02 : 1.06;
      gradePass.uniforms.uSharpness.value = isDaylight ? 0.22 : 0.19;
    }
  }, [cinemaConfig, hasClipping, isBlueHour, isDaylight]);

  // Take over final render pass ONLY while Cinema / V-Ray mode is mounted
  useFrame(() => {
    if (composerRef.current) {
      composerRef.current.render();
    } else {
      gl.setRenderTarget(null);
      gl.render(scene, camera);
    }
  }, 1);

  return null;
}

/**
 * Mesin Grafik 3D-PR4Y v33.0:
 * - renderQualityMode === 'standard'    : Gambar Kerja 3D Biasa (Ringan, cepat, tanpa beban Post-Processing GPU)
 * - renderQualityMode === 'cinema_vray' : Realistik Tingkat Sinematik (Cinema / V-Ray Look — Memerlukan GPU Kinerja Lebih!)
 */
// v37.5-POTATO-SAFE-OPTIN: Efek fotorealistis berat dinonaktifkan secara default (Opt-In saja)
function RealisticRenderRigInner({
  renderQualityMode = 'standard',
  cinemaConfig = {},
  isXray = false,
  isNight = false,
  visualStyle = 'shaded',
  hasClipping = false,
  contactShadowY = 0,
  contactShadowScale = 36,
  graphicsQuality: propsGraphicsQuality = 'medium',
}) {
  const { gl, scene, camera } = useThree();
  const isCinema = renderQualityMode === 'cinema_vray' && !isXray && (visualStyle === 'shaded' || visualStyle === 'rawBrick');
  const activeMood = cinemaConfig?.mood || (isNight ? 'blue_hour' : 'golden');
  const isBlueHour = activeMood === 'blue_hour';
  const isDaylight = activeMood === 'daylight';

  // 35mm architectural lens (FOV 34°) during Cinema V-Ray, restored to 45° in Standard 3D
  useEffect(() => {
    if (!camera || !camera.isPerspectiveCamera) return;
    const targetFov = isCinema ? 34 : 45;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
    return () => {
      if (isCinema && camera.isPerspectiveCamera && Math.abs(camera.fov - 45) > 0.1) {
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
    };
  }, [camera, isCinema]);

  useEffect(() => {
    if (!gl || !scene) return;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    const baseExp = Number(cinemaConfig?.exposure ?? 0.90);
    gl.toneMappingExposure = isXray
      ? 1.02
      : isCinema
      ? Math.min(1.05, isBlueHour ? baseExp * 1.02 : baseExp)
      : isNight
      ? 0.94
      : 1.04;
  }, [gl, scene, isXray, isNight, isBlueHour, isCinema, cinemaConfig?.exposure]);

  useEffect(() => {
    if (!gl || !scene || isXray || (visualStyle !== 'shaded' && visualStyle !== 'rawBrick')) {
      if (scene) scene.environment = null;
      return;
    }

    let pmrem = null;
    let envRT = null;
    let cleanupEnvScene = null;

    try {
      pmrem = new THREE.PMREMGenerator(gl);
      pmrem.compileEquirectangularShader();

      if (isCinema) {
        // V-Ray Architectural HDRI Studio + Sky Dome Environment (3 Moods)
        const built = buildCinemaArchitecturalEnvScene(activeMood);
        envRT = pmrem.fromScene(built.envScene, 0.03);
        cleanupEnvScene = built.dispose;
        scene.environment = envRT.texture;
        scene.background = new THREE.Color(
          isBlueHour ? '#091124' : isDaylight ? '#7e8894' : '#7c7872'
        );
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = isBlueHour ? 0.44 : isDaylight ? 0.48 : 0.52;
        }
      } else {
        // Mode 3D Biasa: RoomEnvironment ringan secukupnya agar logam tidak hitam pekat
        const roomEnv = new RoomEnvironment();
        envRT = pmrem.fromScene(roomEnv, 0.06);
        cleanupEnvScene = () => {
          if (typeof roomEnv.dispose === 'function') roomEnv.dispose();
        };
        scene.environment = envRT.texture;
        scene.background = null;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = isNight ? 0.32 : 0.55;
        }
      }
    } catch {
      scene.environment = null;
      scene.background = null;
    }

    return () => {
      if (scene && scene.environment === envRT?.texture) {
        scene.environment = null;
      }
      if (scene && isCinema) {
        scene.background = null;
      }
      if (envRT) envRT.dispose();
      if (cleanupEnvScene) cleanupEnvScene();
      if (pmrem) pmrem.dispose();
    };
  }, [gl, scene, isCinema, isXray, isNight, isBlueHour, isDaylight, activeMood, visualStyle]);

  return (
    <>
      {/* Contact Shadows V-Ray: dikunci rapi di elevasi tanah (0.002m) & diberi noGtao agar tidak pernah melayang di atas atap! */}
      {isCinema && cinemaConfig?.enableContactShadows !== false && !hasClipping && (
        <group userData={{ noGtao: true }}>
          <ContactShadows
            position={[0, 0.002, 0]}
            opacity={isBlueHour ? 0.32 : isDaylight ? 0.36 : 0.42}
            scale={Math.max(24, contactShadowScale)}
            blur={isDaylight ? 1.9 : 2.15}
            far={3.6}
            resolution={256}
            frames={1}
            color={isBlueHour ? '#050914' : '#101521'}
          />
        </group>
      )}

      {/* Multi-Pass Cinema / V-Ray Post-Processing Pipeline */}
      {isCinema && (
        <CinemaVrayPostPipeline
          cinemaConfig={cinemaConfig}
          hasClipping={hasClipping}
          activeMood={activeMood}
          graphicsQuality={propsGraphicsQuality}
        />
      )}
    </>
  );
}

export default function RealisticRenderRig(props) {
  const realisticRenderEnabled = useBimStore((s) => Boolean(s.realisticRenderEnabled));
  const storeQualityMode = useBimStore((s) => s.renderQualityMode || 'standard');
  const graphicsQuality = useBimStore((s) => s.graphicsQuality || 'medium');
  const activeMode =
    props.renderQualityMode === 'cinema_vray' || storeQualityMode === 'cinema_vray' || realisticRenderEnabled
      ? 'cinema_vray'
      : 'standard';
  return (
    <RealisticRenderRigInner
      {...props}
      renderQualityMode={activeMode}
      graphicsQuality={graphicsQuality}
    />
  );
}
