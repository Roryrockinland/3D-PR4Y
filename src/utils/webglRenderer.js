import * as THREE from 'three';

/**
 * Shared resilient WebGL2 renderer factory for 3D-PR4Y.
 * - Captures exact browser `webglcontextcreationerror` statusMessage for diagnostics.
 * - Starts with low-memory / safe defaults (`preserveDrawingBuffer: false`, `powerPreference: 'default'`)
 *   so dual-GPU Windows laptops, Edge/Chrome ANGLE, and WebView2 rarely reject context creation.
 * - Includes direct `canvas.getContext('webgl2', { alpha: false, ... })` fallback because
 *   Three.js r169 internally forces `alpha: true` when creating the context itself.
 */
export function createResilientWebGLRenderer(canvas) {
  let creationError = '';
  const onCreationError = (ev) => {
    if (ev?.statusMessage) creationError = String(ev.statusMessage);
  };

  try {
    canvas?.addEventListener?.('webglcontextcreationerror', onCreationError, false);
  } catch {
    // ignore listener error
  }

  const probeAttempts = [
    // Try discrete GPU first ('high-performance') so Chrome, Firefox & Edge don't drop dual-GPU laptops onto iGPU!
    { alpha: false, depth: true, stencil: false, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false },
    { alpha: false, depth: true, stencil: false, antialias: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    { alpha: true, depth: true, stencil: false, antialias: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    { alpha: false, depth: true, stencil: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false },
    { alpha: false, depth: true, stencil: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
  ];

  const attemptLog = [];
  let lastErr = null;

  try {
    // Phase 1: Try acquiring a WebGL2 context directly (allows `alpha: false` & `stencil: false`)
    for (const opts of probeAttempts) {
      try {
        const ctx = canvas?.getContext?.('webgl2', opts);
        if (ctx && !ctx.isContextLost?.()) {
          const renderer = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: opts.antialias, powerPreference: opts.powerPreference });
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.12;
          if (typeof window !== 'undefined') {
            window.__PR4Y_WEBGL_DIAGNOSTIC__ = { ok: true, mode: 'direct-webgl2', opts, creationError: '' };
          }
          return renderer;
        }
        attemptLog.push(`direct(${opts.powerPreference},aa=${opts.antialias},a=${opts.alpha}):null`);
      } catch (err) {
        lastErr = err;
        attemptLog.push(`direct(${opts.powerPreference}):err`);
      }
    }

    // Phase 2: Bare `getContext('webgl2')` with default attributes
    try {
      const bareCtx = canvas?.getContext?.('webgl2');
      if (bareCtx && !bareCtx.isContextLost?.()) {
        const renderer = new THREE.WebGLRenderer({ canvas, context: bareCtx });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        if (typeof window !== 'undefined') {
          window.__PR4Y_WEBGL_DIAGNOSTIC__ = { ok: true, mode: 'bare-webgl2', creationError: '' };
        }
        return renderer;
      }
      attemptLog.push('bare-webgl2:null');
    } catch (err) {
      lastErr = err;
      attemptLog.push('bare-webgl2:err');
    }

    // Phase 3: Standard Three.js constructor fallbacks
    const threeAttempts = [
      { canvas, antialias: false, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
      { canvas, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false },
    ];
    for (const opts of threeAttempts) {
      try {
        const renderer = new THREE.WebGLRenderer(opts);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        if (typeof window !== 'undefined') {
          window.__PR4Y_WEBGL_DIAGNOSTIC__ = { ok: true, mode: 'three-default', opts, creationError: '' };
        }
        return renderer;
      } catch (err) {
        lastErr = err;
        attemptLog.push(`three(${opts.powerPreference}):err`);
      }
    }

    // Diagnostic probe on a disposable tiny canvas so we report exact browser capability
    let webgl2Supported = false;
    let webgl1Supported = false;
    try {
      const probe = document.createElement('canvas');
      webgl2Supported = Boolean(probe.getContext('webgl2'));
      webgl1Supported = Boolean(probe.getContext('webgl') || probe.getContext('experimental-webgl'));
    } catch {
      // ignore probe errors
    }

    const diagnostic = {
      ok: false,
      webgl2Supported,
      webgl1Supported,
      creationError: creationError || (lastErr?.message ?? ''),
      attempts: attemptLog,
    };
    if (typeof window !== 'undefined') {
      window.__PR4Y_WEBGL_DIAGNOSTIC__ = diagnostic;
    }

    const err = lastErr || new Error('Error creating WebGL context.');
    err.diagnostic = diagnostic;
    throw err;
  } finally {
    try {
      canvas?.removeEventListener?.('webglcontextcreationerror', onCreationError, false);
    } catch {
      // ignore cleanup error
    }
  }
}

/**
 * Safely dispose a WebGLRenderer and release its Chromium GPU context slot immediately on unmount.
 */
export function releaseWebGLRenderer(gl) {
  if (!gl) return;
  try {
    gl.dispose?.();
    const ext = gl.getContext?.()?.getExtension?.('WEBGL_lose_context');
    ext?.loseContext?.();
  } catch {
    // ignore disposal error
  }
}
