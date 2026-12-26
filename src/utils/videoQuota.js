/**
 * Daily Video Render Quota Helper for 3D-PR4Y
 * - Mode Pro (verified Enterprise license + NVIDIA NIM): UNLIMITED video renders.
 * - Non-Pro / other API providers (Gemini, Claude, OpenAI, Custom): max 1 render video per calendar day.
 */

export const DAILY_FREE_VIDEO_LIMIT = 1;
const VIDEO_QUOTA_KEY = '3d-pr4y:video-quota:v1';

export function getTodayDateKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readVideoQuotaState(storage = null, now = new Date()) {
  const today = getTodayDateKey(now);
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return { date: today, count: 0 };
  try {
    const raw = store.getItem(VIDEO_QUOTA_KEY);
    if (!raw) return { date: today, count: 0 };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.date !== today) return { date: today, count: 0 };
    return { date: today, count: Math.max(0, Number(parsed.count) || 0) };
  } catch {
    return { date: today, count: 0 };
  }
}

export function canRenderVideoNow({ isProMode = false, storage = null, now = new Date() } = {}) {
  if (isProMode) {
    return { allowed: true, unlimited: true, usedToday: 0, limit: Infinity, remaining: Infinity, message: '' };
  }
  const st = readVideoQuotaState(storage, now);
  const remaining = Math.max(0, DAILY_FREE_VIDEO_LIMIT - st.count);
  if (remaining <= 0) {
    return {
      allowed: false,
      unlimited: false,
      usedToday: st.count,
      limit: DAILY_FREE_VIDEO_LIMIT,
      remaining: 0,
      message:
        'Batas render video harian (1/1 per hari) telah tercapai untuk non-Pro / API selain NVIDIA NIM. Aktifkan Mode Pro (Enterprise + NVIDIA NIM) untuk render video tanpa batas.',
    };
  }
  return {
    allowed: true,
    unlimited: false,
    usedToday: st.count,
    limit: DAILY_FREE_VIDEO_LIMIT,
    remaining,
    message: `Sisa kuota video hari ini: ${remaining}/${DAILY_FREE_VIDEO_LIMIT}.`,
  };
}

export function recordVideoRenderUsed({ isProMode = false, storage = null, now = new Date() } = {}) {
  if (isProMode) return;
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    const st = readVideoQuotaState(store, now);
    store.setItem(
      VIDEO_QUOTA_KEY,
      JSON.stringify({ date: st.date, count: st.count + 1 })
    );
  } catch {
    // ignore storage errors
  }
}
