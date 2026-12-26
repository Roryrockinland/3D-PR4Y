import React from 'react';
import { Globe } from 'lucide-react';
import { useBimStore } from '../store/useBimStore';
import { getInitialLanguage } from '../utils/i18n';

/**
 * Tombol Switch Bahasa Ringkas [EN | ID] di Header Atas (RibbonToolbar.jsx)
 * Default awal: English ('en'). Pilihan tersimpan di localStorage.
 */
export default function LanguageSwitcher() {
  const language = useBimStore((s) => s.language || getInitialLanguage());
  const setLanguage = useBimStore((s) => s.setLanguage);

  const handleSelect = (lang) => {
    if (lang === language) return;
    if (typeof setLanguage === 'function') {
      setLanguage(lang);
    } else {
      try {
        window.localStorage.setItem('pr4y_language', lang);
      } catch {
        // Abaikan bila storage diblokir
      }
      useBimStore.setState({
        language: lang,
        statusMessage:
          lang === 'en'
            ? 'Language switched to English (EN).'
            : 'Bahasa diubah ke Bahasa Indonesia (ID).',
      });
    }
  };

  return (
    <div
      data-no-translate="true"
      className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10.5px] shrink-0"
      title={language === 'en' ? 'Switch Language (EN / ID)' : 'Ganti Bahasa (EN / ID)'}
    >
      <Globe size={12} className="text-cyan-400 mr-0.5 shrink-0" />
      <button
        type="button"
        onClick={() => handleSelect('en')}
        className={
          'px-1.5 py-0.5 rounded font-bold transition ' +
          (language === 'en'
            ? 'bg-emerald-600 text-white shadow'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800')
        }
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => handleSelect('id')}
        className={
          'px-1.5 py-0.5 rounded font-bold transition ' +
          (language === 'id'
            ? 'bg-sky-600 text-white shadow'
            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800')
        }
      >
        ID
      </button>
    </div>
  );
}
