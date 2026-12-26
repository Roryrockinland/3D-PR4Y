/**
 * Real-time Client-Side WebM Video Preview Recorder for 3D-PR4Y
 * Records the active 3D viewport (3D Biasa / V-Ray / Enterprise) into a downloadable .webm video
 * — ZERO server cost!
 * - Mode Pro (Enterprise + NVIDIA NIM): unlimited video renders.
 * - Non-Pro / other APIs: capped at 1 video render per day via videoQuota.js.
 */
import { canRenderVideoNow, recordVideoRenderUsed } from './videoQuota.js';

export async function recordViewportVideoWebm({
  captureDataUrlFn,
  durationMs = 4500,
  fps = 24,
  projectName = '3D-PR4Y Studio',
  isProMode = false,
} = {}) {
  const quota = canRenderVideoNow({ isProMode });
  if (!quota.allowed) {
    throw new Error(quota.message);
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Browser ini belum mendukung MediaRecorder WebM.');
  }
  const sourceCanvas = document.querySelector('canvas');
  let stream;
  let offCanvas = null;
  let rafId = 0;

  if (typeof captureDataUrlFn === 'function') {
    const firstUrl = await captureDataUrlFn();
    if (!firstUrl) throw new Error('Gagal menangkap frame awal dari Viewport.');
    const img = new Image();
    img.src = firstUrl;
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
    });
    offCanvas = document.createElement('canvas');
    offCanvas.width = Math.min(1280, img.width || 1280);
    offCanvas.height = Math.round(offCanvas.width * (img.height / Math.max(1, img.width)));
    const ctx = offCanvas.getContext('2d');
    stream = offCanvas.captureStream(fps);

    const start = performance.now();
    const loop = () => {
      const t = Math.min(1, (performance.now() - start) / durationMs);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const zoom = 1.0 + ease * 0.12;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, offCanvas.width, offCanvas.height);
      const dw = offCanvas.width * zoom;
      const dh = offCanvas.height * zoom;
      ctx.drawImage(img, (offCanvas.width - dw) * 0.5 + (ease - 0.5) * 32, (offCanvas.height - dh) * 0.5, dw, dh);
      ctx.fillStyle = 'rgba(10,16,28,0.68)';
      ctx.fillRect(0, offCanvas.height - 38, offCanvas.width, 38);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(projectName, 18, offCanvas.height - 14);
      if (t < 1) rafId = requestAnimationFrame(loop);
    };
    loop();
  } else if (sourceCanvas && typeof sourceCanvas.captureStream === 'function') {
    stream = sourceCanvas.captureStream(fps);
  } else {
    throw new Error('Kanvas 3D tidak ditemukan untuk direkam.');
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data?.size > 0) chunks.push(ev.data);
  };
  const stopped = new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start();
  await new Promise((r) => setTimeout(r, durationMs));
  recorder.stop();
  if (rafId) cancelAnimationFrame(rafId);

  const blob = await stopped;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String(projectName).toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}-render.webm`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  recordVideoRenderUsed({ isProMode });
  return { ok: true, sizeBytes: blob.size, unlimited: isProMode };
}
