import React from 'react';
import { Gauge, Sparkles } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { useT } from '../utils/i18n';

export const GRAPHICS_QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'Lite',
    labelId: 'Ringan',
    dpr: [1, 1],
    shadows: false,
    antialias: false,
    description: 'Potato laptop mode: 0 post-processing, max FPS & low RAM usage.',
  },
  medium: {
    id: 'medium',
    label: 'Balanced',
    labelId: 'Seimbang',
    dpr: [1, 1.35],
    shadows: true,
    antialias: true,
    description: 'Balanced crispness and smooth viewport performance.',
  },
  high: {
    id: 'high',
    label: 'High',
    labelId: 'Tinggi',
    dpr: [1, 2],
    shadows: true,
    antialias: true,
    description: 'High resolution rendering for dedicated GPUs.',
  },
};

export default function GraphicsQualitySelector() {
  const graphicsQuality = useBimStore((s) => s.graphicsQuality || 'low');
  const setGraphicsQuality = useBimStore((s) => s.setGraphicsQuality);
  const realisticRenderEnabled = useBimStore((s) => Boolean(s.realisticRenderEnabled));
  const setRealisticRenderEnabled = useBimStore((s) => s.setRealisticRenderEnabled);
  const { language, t } = useT();

  const cycleQuality = () => {
    const order = ['low', 'medium', 'high'];
    const next = order[(order.indexOf(graphicsQuality) + 1) % order.length];
    if (typeof setGraphicsQuality === 'function') {
      setGraphicsQuality(next);
    } else {
      useBimStore.setState({ graphicsQuality: next });
    }
  };

  const preset = GRAPHICS_QUALITY_PRESETS[graphicsQuality] || GRAPHICS_QUALITY_PRESETS.low;

  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={cycleQuality}
        title={preset.description}
        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10.5px] font-bold text-sky-300 transition whitespace-nowrap"
      >
        <Gauge size={12} />
        <span>{language === 'id' ? preset.labelId : preset.label}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          const next = !realisticRenderEnabled;
          if (typeof setRealisticRenderEnabled === 'function') {
            setRealisticRenderEnabled(next);
          } else {
            useBimStore.setState({ realisticRenderEnabled: next });
          }
        }}
        title={t('realisticToggleTip')}
        className={
          'flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition whitespace-nowrap ' +
          (realisticRenderEnabled
            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200')
        }
      >
        <Sparkles size={11} />
        <span>{realisticRenderEnabled ? t('realisticOn') : t('potatoMode')}</span>
      </button>
    </div>
  );
}
