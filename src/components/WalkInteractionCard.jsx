import React, { useMemo } from 'react';
import { Armchair, BedDouble, Ban, Sparkles, Tag } from 'lucide-react';

const BED_KEYWORDS = /kasur|bed|mattress|ranjang|dipan|sofa\s*bed|bunk/i;
const SEAT_KEYWORDS = /chair|kursi|sofa|bench|bangku|stool|seat|duduk|lounge|armchair|barstool|couch/i;

/**
 * Resolves the effective walk interaction role ('bed' | 'seat' | 'none') for any element,
 * respecting explicit user tagging (`element.walkRole`) first and falling back to auto-detection.
 */
export function resolveWalkRole(el) {
  if (!el) return 'none';
  if (el.walkRole === 'bed' || el.walkRole === 'seat' || el.walkRole === 'none') {
    return el.walkRole;
  }
  const haystack = `${el.walkLabel || ''} ${el.name || ''} ${el.glbSource || ''} ${el.familyId || ''} ${el.category || ''} ${el.subType || ''}`;
  if (BED_KEYWORDS.test(haystack)) return 'bed';
  if (SEAT_KEYWORDS.test(haystack)) return 'seat';
  return 'none';
}

const ROLE_OPTIONS = [
  { id: 'auto', label: 'Auto', icon: Sparkles, cls: 'bg-sky-600 border-sky-400 text-white' },
  { id: 'bed', label: 'Kasur', icon: BedDouble, cls: 'bg-violet-600 border-violet-400 text-white' },
  { id: 'seat', label: 'Kursi', icon: Armchair, cls: 'bg-emerald-600 border-emerald-400 text-white' },
  { id: 'none', label: 'Off', icon: Ban, cls: 'bg-slate-600 border-slate-400 text-white' },
];

/**
 * Compact card in PropertiesPanel to label any imported GLB or built-in 3D object
 * and tag it as interactive in Walk mode (Tidur on beds / Duduk on chairs & sofas).
 */
export default function WalkInteractionCard({ element, updateElement }) {
  const effectiveRole = useMemo(() => resolveWalkRole(element), [element]);
  const selectedMode = element?.walkRole || 'auto';

  if (!element) return null;

  const displayLabel = element.walkLabel || '';
  const statusText =
    effectiveRole === 'bed'
      ? 'Bisa ditiduri di fitur Walk'
      : effectiveRole === 'seat'
      ? 'Bisa diduduki di fitur Walk'
      : 'Tidak interaktif saat Walk';

  return (
    <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/35 space-y-2 text-[10.5px]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 font-bold uppercase tracking-wide text-indigo-300 text-[10px]">
          <Tag size={11} />
          Label &amp; Aksi Walk
        </span>
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
            effectiveRole === 'bed'
              ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
              : effectiveRole === 'seat'
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
              : 'bg-slate-800 border-slate-600 text-slate-400'
          }`}
        >
          {effectiveRole === 'bed' ? 'Tidur' : effectiveRole === 'seat' ? 'Duduk' : 'Biasa'}
        </span>
      </div>

      <div className="space-y-1">
        <input
          type="text"
          value={displayLabel}
          onChange={(e) => updateElement(element.id, { walkLabel: e.target.value })}
          placeholder={`Label (cth: ${element.name || 'Kasur Utama'})`}
          className="w-full px-2 py-1 rounded bg-slate-900/90 border border-slate-700 focus:border-indigo-400 focus:outline-none text-[10.5px] text-slate-100 placeholder:text-slate-500"
        />
      </div>

      <div className="grid grid-cols-4 gap-1">
        {ROLE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = selectedMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                updateElement(element.id, {
                  walkRole: opt.id === 'auto' ? null : opt.id,
                })
              }
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded border text-[9px] font-semibold transition ${
                active
                  ? opt.cls
                  : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-indigo-400/70'
              }`}
              title={`Mode interaksi Walk: ${opt.label}`}
            >
              <Icon size={12} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <div className="text-[9.5px] text-slate-400 leading-snug">
        {statusText}. Di mode <strong>Walk</strong>, dekati &amp; tekan <strong>C</strong> atau <strong>klik objek</strong>.
      </div>
    </div>
  );
}
