'use client';

import { useEffect, useState } from 'react';
import { THEME_EVENT, THEME_KEY } from '@/components/onyx/themeRules';

function readDomIsDark(): boolean {
  if (typeof document === 'undefined') return true;
  const attr = document.documentElement.dataset.theme;
  if (attr === 'light') return false;
  if (attr === 'dark') return true;
  return !window.matchMedia('(prefers-color-scheme: light)').matches;
}

/**
 * Tracks the active Onyx theme (`data-theme` on <html>, updated by ThemeToggle,
 * cross-tab storage changes, and OS prefers-color-scheme when set to System).
 * Defaults to dark during SSR to match Onyx's dark-first default.
 */
export function usePrefersDark(): boolean {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const sync = () => setDark(readDomIsDark());
    sync();

    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) sync();
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('storage', onStorage);
    mq.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('storage', onStorage);
      mq.removeEventListener('change', sync);
    };
  }, []);

  return dark;
}
