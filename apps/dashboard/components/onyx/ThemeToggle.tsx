'use client';

import { Moon, Sun } from 'lucide-react';
import { THEME_EVENT, THEME_KEY, type Theme } from './themeRules';

declare global {
  interface Window { __onyxTheme?: () => void }
}

function flip() {
  const d = document.documentElement;
  const next: Theme = d.dataset.theme === 'light' ? 'dark' : 'light';
  let saved = true;
  try { localStorage.setItem(THEME_KEY, next); } catch { saved = false; }
  // THEME_INIT_SCRIPT reads the stored choice, so it can only apply a saved
  // one; in a private mode that refuses storage, set this page directly.
  if (saved && window.__onyxTheme) window.__onyxTheme();
  else { d.dataset.theme = next; d.style.colorScheme = next; }
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * The theme button in the top bar (rulebook: ui, "Navigation" rule 4): one
 * click switches between dark and light, with no menu (owner, 2026-12-17).
 * It flips the theme on screen, so from "system" it stores the opposite of
 * what the system shows; System itself is chosen in Settings, Appearance.
 * Unlike other icon buttons it has a border (owner, 2026-12-17).
 *
 * The icon is chosen by CSS from `data-theme`, not by React, so it is right
 * on first paint: moon in dark, sun in light. Nothing here depends on the
 * stored choice, so server and client render the same button.
 */
export function ThemeToggle() {
  return (
    <button type="button" className="icon-btn icon-btn--bordered" aria-label="Switch theme" title="Switch between dark and light" onClick={flip}>
      <Sun size={18} className="theme-icon theme-icon--sun" aria-hidden />
      <Moon size={18} className="theme-icon theme-icon--moon" aria-hidden />
    </button>
  );
}
