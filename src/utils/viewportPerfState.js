/**
 * Shared lightweight interaction & dirty-flag state for Hybrid Post-Processing.
 * Used by Viewport3D, RealisticRenderRig (Pro / cinema_vray), and EnterpriseStage (WebGL2)
 * so orbiting runs at a smooth 60 FPS (bypassing GTAO/Bloom) while resting frames render
 * once at full cinematic quality — zero GPU burn when idle!
 */

const perfState = {
  interacting: false,
  shadowDirty: true,
  frameDirty: true,
  gtaoCacheDirty: true,
  lastInteractEndAt: 0,
};

let interactTimer = null;

export function setViewportInteracting(active) {
  if (interactTimer) {
    clearTimeout(interactTimer);
    interactTimer = null;
  }
  if (active) {
    perfState.interacting = true;
    perfState.frameDirty = true;
    return;
  }
  // Keep fast path briefly, then snap into 1 full-quality resting frame
  interactTimer = setTimeout(() => {
    perfState.interacting = false;
    perfState.frameDirty = true;
    perfState.lastInteractEndAt = Date.now();
    interactTimer = null;
  }, 240);
}

export function isViewportInteracting() {
  return perfState.interacting;
}

export function markShadowDirty() {
  perfState.shadowDirty = true;
  perfState.frameDirty = true;
  perfState.gtaoCacheDirty = true;
}

export function markFrameDirty() {
  perfState.frameDirty = true;
}

export function consumeShadowDirty() {
  if (!perfState.shadowDirty) return false;
  perfState.shadowDirty = false;
  return true;
}

export function consumeFrameDirty() {
  if (!perfState.frameDirty) return false;
  perfState.frameDirty = false;
  return true;
}

export function consumeGtaoCacheDirty() {
  if (!perfState.gtaoCacheDirty) return false;
  perfState.gtaoCacheDirty = false;
  return true;
}

export function getViewportPerfState() {
  return perfState;
}
