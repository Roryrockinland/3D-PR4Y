/**
 * PR4Y Unified Building Template Catalog Client
 * Merges:
 *  1) 12 Full-Furnitur Indonesian House / Ruko / Kos Templates (`INDONESIA_HOUSE_TEMPLATES`)
 *  2) 7 Commercial Starter Templates (`COMMERCIAL_PROJECT_TEMPLATES`)
 *  3) Live Admin CRUD additions & overrides from Portal (`GET /api/v1/templates`)
 *
 * Isolation guarantee: Every loaded template is deep-cloned before entering
 * the client's workspace so edits NEVER mutate system or admin templates.
 */

export const TEMPLATE_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'rumah', label: 'Rumah' },
  { id: 'ruko', label: 'Ruko / Toko' },
  { id: 'kos', label: 'Kos / Kontrakan' },
  { id: 'gedung', label: 'Gedung' },
  { id: 'komersial', label: 'Komersial' },
  { id: 'lainnya', label: 'Lainnya' },
];

export const CATEGORY_LABEL_MAP = {
  rumah: 'Rumah',
  ruko: 'Ruko / Toko',
  kos: 'Kos / Kontrakan',
  gedung: 'Gedung',
  komersial: 'Komersial',
  lainnya: 'Lainnya',
};

export const TEMPLATE_COUNTRIES = [
  { id: 'all', label: 'Semua Negara' },
  { id: 'Indonesia', label: 'Indonesia' },
  { id: 'Amerika', label: 'Amerika' },
  { id: 'Eropa', label: 'Eropa' },
  { id: 'Asia', label: 'Asia' },
  { id: 'Timur Tengah', label: 'Timur Tengah' },
  { id: 'Australia', label: 'Australia' },
  { id: 'Amerika Latin', label: 'Amerika Latin' },
  { id: 'Global', label: 'Global' },
];

export function inferTemplateCountry(tpl = {}) {
  const explicit = String(tpl.country || tpl.region || '').trim();
  if (explicit) return explicit;
  const haystack = `${tpl.id || ''} ${tpl.name || ''} ${tpl.tag || ''}`.toLowerCase();
  if (/american|craftsman|midcentury|us_/.test(haystack)) return 'Amerika';
  if (/scandi|skandinavia|nordic|eropa|mediterran|eu_/.test(haystack)) return 'Eropa';
  if (/japandi|japan|zen|korea|asia|jp_/.test(haystack)) return 'Asia';
  if (/arab|desert|timur tengah|middle/.test(haystack)) return 'Timur Tengah';
  if (/australia|coastal|au_/.test(haystack)) return 'Australia';
  if (/latin|mexic|brazil|hacienda|la_/.test(haystack)) return 'Amerika Latin';
  return 'Indonesia';
}

export function inferTemplateCategory(tpl = {}) {
  const explicit = String(tpl.category || '').toLowerCase();
  if (['rumah', 'ruko', 'kos', 'gedung', 'komersial', 'lainnya'].includes(explicit)) {
    return explicit;
  }
  const haystack = `${tpl.id || ''} ${tpl.name || ''} ${tpl.tag || ''} ${tpl.badge || ''}`.toLowerCase();
  if (/ruko|toko|kios|cafe|kafe|warung|outlet/.test(haystack)) return 'ruko';
  if (/kos|kontrakan|boarding|kost/.test(haystack)) return 'kos';
  if (/gedung|kantor|office|tower|apartemen|hotel|sekolah|klinik|masjid/.test(haystack)) return 'gedung';
  if (/komersial|gudang|workshop|showroom/.test(haystack)) return 'komersial';
  return 'rumah';
}

export function cloneBuiltProject(built, fallbackName = 'Proyek Template') {
  if (!built || typeof built !== 'object') return null;
  const cloned = JSON.parse(JSON.stringify(built));
  const rawName = cloned.projectName || cloned.template?.name || fallbackName;
  return {
    projectName: String(rawName),
    levels: Array.isArray(cloned.levels) ? cloned.levels : [{ id: 'L1', name: 'Lantai 1', elevation: 0, height: 3.4 }],
    elements: Array.isArray(cloned.elements) ? cloned.elements : [],
    ...(cloned.budgetConfig ? { budgetConfig: cloned.budgetConfig } : {}),
  };
}

export function mergeTemplateCatalog({
  houseTemplates = [],
  buildHouseTemplate = null,
  commercialTemplates = [],
  remoteData = null,
}) {
  const overrides = remoteData && remoteData.overrides && typeof remoteData.overrides === 'object'
    ? remoteData.overrides
    : {};
  const customTemplates = remoteData && Array.isArray(remoteData.customTemplates)
    ? remoteData.customTemplates
    : [];

  const result = [];

  // 1) Admin-added templates (highest default priority)
  for (const ct of customTemplates) {
    if (!ct || ct.enabled === false) continue;
    const payload = ct.projectPayload && Array.isArray(ct.projectPayload.elements) && Array.isArray(ct.projectPayload.levels)
      ? ct.projectPayload
      : null;
    result.push({
      id: ct.id,
      source: 'admin',
      name: ct.name || 'Template Admin',
      subtitle: ct.subtitle || `${ct.stories || 1} Lantai • ${ct.areaM2 || '-'} m²`,
      description: ct.description || '',
      category: inferTemplateCategory(ct),
      country: inferTemplateCountry(ct),
      displayMode: ct.displayMode || 'both',
      tag: ct.tag || 'Admin',
      stories: Number(ct.stories) || 1,
      areaM2: Number(ct.areaM2) || 0,
      landAreaM2: Number(ct.landAreaM2) || 0,
      priceIdr: Number(ct.priceIdr) || 0,
      tier: ct.tier || 'FREE',
      previewUrl: ct.previewUrl || '',
      accentColor: ct.accentColor || '#0ea5e9',
      sortOrder: Number.isFinite(Number(ct.sortOrder)) ? Number(ct.sortOrder) : 10,
      hasCustomJson: Boolean(payload),
      canBuild: Boolean(payload),
      build: () => cloneBuiltProject(payload ? { ...payload, projectName: payload.projectName || ct.name } : null, ct.name),
    });
  }

  // 2) 12 Full-Furnitur Indonesian Templates
  for (let i = 0; i < houseTemplates.length; i++) {
    const tpl = houseTemplates[i];
    const ov = overrides[tpl.id];
    if (ov?.hidden) continue;
    const customPayload = ov?.projectPayload && Array.isArray(ov.projectPayload.elements) && Array.isArray(ov.projectPayload.levels)
      ? ov.projectPayload
      : null;
    result.push({
      id: tpl.id,
      source: 'house12',
      name: ov?.name || tpl.name,
      subtitle: ov?.subtitle || tpl.badge || `${tpl.stories || 1} Lantai • LB ${tpl.buildingAreaM2 || '-'} m²`,
      description: ov?.description || tpl.description || '',
      category: ov?.category || inferTemplateCategory(tpl),
      country: ov?.country || inferTemplateCountry(tpl),
      displayMode: ov?.displayMode || 'both',
      tag: ov?.tag || tpl.styleTag || 'Full Furnitur',
      stories: Number(ov?.stories ?? tpl.stories) || 1,
      areaM2: Number(ov?.areaM2 ?? tpl.buildingAreaM2) || 0,
      landAreaM2: Number(ov?.landAreaM2 ?? tpl.landAreaM2) || 0,
      priceIdr: Number(ov?.priceIdr ?? (tpl.totalPackagePrice || tpl.buildingPrice || 0)),
      tier: ov?.tier || 'FREE',
      previewUrl: ov?.previewUrl || '',
      accentColor: ov?.accentColor || tpl.preview?.roof || '#10b981',
      sortOrder: Number.isFinite(Number(ov?.sortOrder)) ? Number(ov.sortOrder) : 20 + i,
      hasCustomJson: Boolean(customPayload),
      canBuild: Boolean(customPayload || typeof buildHouseTemplate === 'function'),
      build: () => {
        if (customPayload) {
          return cloneBuiltProject({ ...customPayload, projectName: customPayload.projectName || ov?.name || tpl.name }, tpl.name);
        }
        const built = buildHouseTemplate(tpl.id);
        return cloneBuiltProject({ ...built, projectName: ov?.name || tpl.name }, tpl.name);
      },
    });
  }

  // 3) Commercial / Starter Shell Templates
  for (let i = 0; i < commercialTemplates.length; i++) {
    const tpl = commercialTemplates[i];
    const ov = overrides[tpl.id];
    if (ov?.hidden) continue;
    const customPayload = ov?.projectPayload && Array.isArray(ov.projectPayload.elements) && Array.isArray(ov.projectPayload.levels)
      ? ov.projectPayload
      : null;
    result.push({
      id: tpl.id,
      source: 'commercial',
      name: ov?.name || tpl.name,
      subtitle: ov?.subtitle || tpl.subtitle || `${tpl.stories || 1} Lantai • ${tpl.areaM2 || '-'} m²`,
      description: ov?.description || tpl.description || '',
      category: ov?.category || inferTemplateCategory(tpl),
      country: ov?.country || inferTemplateCountry(tpl),
      displayMode: ov?.displayMode || 'both',
      tag: ov?.tag || tpl.tag || 'Siap Pakai',
      stories: Number(ov?.stories ?? tpl.stories) || 1,
      areaM2: Number(ov?.areaM2 ?? tpl.areaM2) || 0,
      landAreaM2: Number(ov?.landAreaM2 ?? 0),
      priceIdr: Number(ov?.priceIdr ?? 0),
      tier: ov?.tier || 'FREE',
      previewUrl: ov?.previewUrl || '',
      accentColor: ov?.accentColor || '#0284c7',
      sortOrder: Number.isFinite(Number(ov?.sortOrder)) ? Number(ov.sortOrder) : 60 + i,
      hasCustomJson: Boolean(customPayload),
      canBuild: Boolean(customPayload || typeof tpl.build === 'function'),
      build: () => {
        if (customPayload) {
          return cloneBuiltProject({ ...customPayload, projectName: customPayload.projectName || ov?.name || tpl.name }, tpl.name);
        }
        const built = tpl.build();
        return cloneBuiltProject({ ...built, projectName: ov?.name || tpl.name }, tpl.name);
      },
    });
  }

  return result.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export async function fetchPortalTemplates() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch('/api/v1/templates', {
      cache: 'no-store',
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const data = await res.json();
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
