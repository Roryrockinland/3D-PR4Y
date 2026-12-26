/**
 * PR4Y Enterprise — Lightweight Dirty-Node Scene Registry
 * Tracks element signature hashes so geometry/trim rebuilds stay minimal (no full scene remount).
 */

class EnterpriseSceneRegistry {
  constructor() {
    this.entries = new Map();
    this.manifest = null;
    this.manifestChecked = false;
  }

  getSignature(el) {
    if (!el) return '';
    const p = el.position || [];
    const d = el.dimensions || [];
    const r = el.rotation || [];
    return [
      el.id,
      el.type,
      p[0], p[1], p[2],
      d[0], d[1], d[2],
      r[1],
      el.material,
      el.finishMode,
      el.customColor,
      el.sillHeight,
      el.hostId,
    ].join('|');
  }

  syncElements(elements = []) {
    const liveIds = new Set();
    let dirtyCount = 0;
    for (const el of elements) {
      if (!el?.id) continue;
      liveIds.add(el.id);
      const sig = this.getSignature(el);
      const prev = this.entries.get(el.id);
      if (!prev || prev.sig !== sig) {
        this.entries.set(el.id, { sig, type: el.type, updatedAt: Date.now() });
        dirtyCount += 1;
      }
    }
    for (const id of this.entries.keys()) {
      if (!liveIds.has(id)) this.entries.delete(id);
    }
    return { total: this.entries.size, dirtyCount };
  }

  async loadManifestOnce() {
    if (this.manifestChecked) return this.manifest;
    this.manifestChecked = true;
    try {
      const res = await fetch('/enterprise/manifest.json', { cache: 'no-store' });
      if (!res.ok) return null;
      this.manifest = await res.json();
      return this.manifest;
    } catch {
      this.manifest = null;
      return null;
    }
  }
}

export const enterpriseRegistry = new EnterpriseSceneRegistry();
