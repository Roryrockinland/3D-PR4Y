import { useEffect, useLayoutEffect, useRef } from 'react';
import { useBimStore } from '../store/useBimStore';
import { getInitialLanguage, translateUiText } from '../utils/i18n';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const TERRAIN_LEAF_RE =
  /^(?:terrain|lanskap|medan|pegunungan|perbukitan|bukit|gunung|pantai|pedesaan|hutan|lembah|gurun|salju|pulau|savana|datar\s*\(terrain\)|flat\s*terrain|hill|hills|mountain|mountains|forest|coastal|beach|valley|desert|snow|island|terrain\s*[:\-].*|lingkungan\s*&?\s*terrain|pilih\s*terrain|mode\s*terrain|preset\s*terrain|ganti\s*terrain|area\s*terrain|pohon\s*&\s*terrain|environment\s*terrain|select\s*terrain|site\s*terrain)$/i;

const TERRAIN_WORD_RE = /\b(?:terrain|pegunungan|perbukitan)\b/i;

const TERRAIN_TITLE_RE =
  /(?:pilih\s*terrain|mode\s*terrain|preset\s*terrain|lingkungan\s*terrain|pegunungan|perbukitan|terrain\s*3d|ganti\s*terrain|opsi\s*terrain|select\s*terrain|site\s*terrain|terrain\s*environment)/i;

const TERRAIN_HEADING_RE =
  /^(?:terrain|pilih\s*terrain|mode\s*terrain|opsi\s*terrain|preset\s*terrain|lingkungan\s*&?\s*terrain|terrain\s*\/?\s*lingkungan|environment\s*&?\s*terrain|select\s*terrain|site\s*terrain|terrain\s*alam)$/i;

const PROTECTED_UI_RE =
  /(?:editor\s*prop|prop\s*editor|property\s*studio|studio\s*prop|split\s*view|\bsplit\b|maket\s*putih|white\s*model|menu\s*pro|pro\s*menu|export\s*3d)/i;

const TRANSLATED_ATTRS = ['title', 'placeholder', 'aria-label'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT', 'NOSCRIPT']);

function cleanLabelText(str) {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hideTerrainControls(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;

  const controls = root.querySelectorAll('button, option, label, [role="menuitem"]');
  for (const el of controls) {
    const text = cleanLabelText(el.textContent);
    const title = cleanLabelText(el.getAttribute('title') || '');
    const aria = cleanLabelText(el.getAttribute('aria-label') || '');

    if (
      el.getAttribute('data-pr4y-keep') === 'true' ||
      PROTECTED_UI_RE.test(text) ||
      PROTECTED_UI_RE.test(title) ||
      PROTECTED_UI_RE.test(aria)
    ) {
      if (el.getAttribute('data-pr4y-terrain-hidden') === 'true') {
        el.style.display = '';
        el.removeAttribute('data-pr4y-terrain-hidden');
      }
      continue;
    }

    if (
      (text && text.length <= 48 && (TERRAIN_LEAF_RE.test(text) || TERRAIN_WORD_RE.test(text))) ||
      (title && TERRAIN_TITLE_RE.test(title)) ||
      (aria && TERRAIN_TITLE_RE.test(aria))
    ) {
      if (el.style.display !== 'none') {
        el.style.display = 'none';
        el.setAttribute('data-pr4y-terrain-hidden', 'true');
      }
      if (el.tagName === 'OPTION' && el.parentElement && el.parentElement.tagName === 'SELECT') {
        const sel = el.parentElement;
        const visibleOpts = Array.from(sel.options).filter((o) => o.style.display !== 'none');
        if (visibleOpts.length <= 1) {
          sel.style.display = 'none';
          sel.setAttribute('data-pr4y-terrain-hidden', 'true');
        }
      }
    }
  }

  const selects = root.querySelectorAll('select');
  for (const sel of selects) {
    const title = cleanLabelText(sel.getAttribute('title') || '');
    const aria = cleanLabelText(sel.getAttribute('aria-label') || '');
    const name = cleanLabelText(sel.getAttribute('name') || '');
    const optsText = Array.from(sel.options || [])
      .map((o) => cleanLabelText(o.textContent).toLowerCase())
      .join(' ');
    if (
      TERRAIN_TITLE_RE.test(title) ||
      TERRAIN_TITLE_RE.test(aria) ||
      /terrain|environment/i.test(name) ||
      (/pegunungan|perbukitan|bukit|pantai|hutan|pedesaan|mountain|hill|forest/.test(optsText) &&
        /terrain|alam|lanskap|lingkungan|flat|datar/.test(optsText))
    ) {
      if (sel.style.display !== 'none') {
        sel.style.display = 'none';
        sel.setAttribute('data-pr4y-terrain-hidden', 'true');
      }
      if (sel.parentElement && sel.parentElement.children.length <= 2 && sel.parentElement.tagName !== 'HEADER') {
        sel.parentElement.style.display = 'none';
      }
    }
  }

  const headings = root.querySelectorAll('span, div, p, h2, h3, h4, label');
  for (const h of headings) {
    if (h.children.length > 2) continue;
    const text = cleanLabelText(h.textContent);
    if (!text || text.length > 48) continue;
    if (TERRAIN_HEADING_RE.test(text)) {
      const parent = h.parentElement;
      if (
        parent &&
        !parent.querySelector('canvas') &&
        parent.tagName !== 'HEADER' &&
        parent.tagName !== 'BODY' &&
        parent.querySelectorAll('button, select, input').length <= 24
      ) {
        if (parent.style.display !== 'none') {
          parent.style.display = 'none';
          parent.setAttribute('data-pr4y-terrain-hidden', 'true');
        }
      }
    }
  }
}

/**
 * Bridge UI Terpadu 3D-PR4Y:
 *  1. Menerjemahkan seluruh teks UI (text node, title, placeholder, aria-label, option, HUD 3D <Html>)
 *     antara EN <-> ID secara real-time, termasuk pembaruan teks in-place dari React (characterData).
 *  2. Menyembunyikan kontrol Terrain lama secara aman tanpa mengganggu fitur lain.
 */
export default function UiPolishAndBilingualBridge() {
  const language = useBimStore((s) => s.language || getInitialLanguage());
  const origTextMapRef = useRef(new WeakMap());
  const lastWrittenTextMapRef = useRef(new WeakMap());
  const origAttrMapRef = useRef(new WeakMap());
  const lastWrittenAttrMapRef = useRef(new WeakMap());

  useIsoLayoutEffect(() => {
    if (typeof document === 'undefined' || !document.body) return undefined;
    const isEn = language !== 'id';
    document.documentElement.lang = isEn ? 'en' : 'id';
    document.title = isEn
      ? '3D-PR4Y — 3D Architectural BIM Studio by Rory Prayana'
      : '3D-PR4Y — Studio BIM Arsitektur 3D oleh Rory Prayana';

    let rafId = 0;
    let isApplying = false;

    const applyPass = () => {
      rafId = 0;
      if (isApplying) return;
      isApplying = true;
      try {
        hideTerrainControls(document.body);

        const origTextMap = origTextMapRef.current;
        const lastWrittenTextMap = lastWrittenTextMapRef.current;
        const origAttrMap = origAttrMapRef.current;
        const lastWrittenAttrMap = lastWrittenAttrMapRef.current;

        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const parent = node.parentElement;
          if (
            parent &&
            !SKIP_TAGS.has(parent.tagName) &&
            !parent.closest('[data-no-translate="true"]')
          ) {
            const cur = node.nodeValue || '';
            if (cur.trim().length > 0) {
              const lastWritten = lastWrittenTextMap.get(node);
              // Jika React mengubah isi text node secara langsung, perbarui teks sumber aslinya
              if (!origTextMap.has(node) || (lastWritten !== undefined && cur !== lastWritten)) {
                origTextMap.set(node, cur);
              }
              const baseText = origTextMap.get(node);
              const nextVal = isEn ? translateUiText(baseText, 'en') : baseText;
              if (cur !== nextVal) {
                node.nodeValue = nextVal;
              }
              lastWrittenTextMap.set(node, nextVal);
            }
          }
          node = walker.nextNode();
        }

        const attrNodes = document.body.querySelectorAll('[title], [placeholder], [aria-label]');
        for (const el of attrNodes) {
          if (el.closest('[data-no-translate="true"]')) continue;
          let savedOrig = origAttrMap.get(el);
          let savedLast = lastWrittenAttrMap.get(el);
          if (!savedOrig) {
            savedOrig = {};
            origAttrMap.set(el, savedOrig);
          }
          if (!savedLast) {
            savedLast = {};
            lastWrittenAttrMap.set(el, savedLast);
          }

          for (const attr of TRANSLATED_ATTRS) {
            if (!el.hasAttribute(attr)) continue;
            const curVal = el.getAttribute(attr);
            if (!curVal) continue;
            if (savedOrig[attr] === undefined || (savedLast[attr] !== undefined && curVal !== savedLast[attr])) {
              savedOrig[attr] = curVal;
            }
            const nextVal = isEn ? translateUiText(savedOrig[attr], 'en') : savedOrig[attr];
            if (curVal !== nextVal) {
              el.setAttribute(attr, nextVal);
            }
            savedLast[attr] = nextVal;
          }
        }
      } finally {
        isApplying = false;
      }
    };

    const schedulePass = () => {
      if (isApplying || rafId) return;
      rafId = window.requestAnimationFrame(applyPass);
    };

    applyPass();
    const observer = new MutationObserver(schedulePass);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATED_ATTRS,
    });

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [language]);

  return null;
}
