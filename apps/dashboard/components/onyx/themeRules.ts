/**
 * Light and dark (rulebook: ui, "Foundations" rules 1 and 2). No framework
 * imports.
 *
 * The theme is `data-theme` on <html>, "dark" or "light"; every colour is a
 * token with a value per theme, so that one attribute repaints the page. The
 * CHOICE is dark, light or system, kept per browser: it is a viewing
 * preference, not data, and two browsers may want different ones. Dark is the
 * default.
 */

export type ThemeChoice = 'dark' | 'light' | 'system';
export type Theme = 'dark' | 'light';

export const THEME_KEY = 'onyx.theme.v1';
/** Fired on `window` after the choice changes in this tab. */
export const THEME_EVENT = 'onyx-theme';

export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

/** What is stored, or dark when nothing valid is. */
export function readChoice(stored: string | null | undefined): ThemeChoice {
  return stored === 'light' || stored === 'system' || stored === 'dark' ? stored : 'dark';
}

export function resolveTheme(choice: ThemeChoice, systemIsLight: boolean): Theme {
  if (choice === 'system') return systemIsLight ? 'light' : 'dark';
  return choice;
}

/**
 * Inline this FIRST in <head>, before any stylesheet:
 *   <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
 * and put suppressHydrationWarning on <html>.
 *
 * It sets `data-theme` and `color-scheme` before first paint (an effect or a
 * stylesheet would paint one frame of the wrong theme on every full load),
 * keeps following the system while the choice is "system", follows a change
 * made in another tab, and copies the page's canvas colour into the
 * theme-color meta so an installed window's title bar matches. The colour is
 * read from the `--canvas` token, so no hex lives here.
 *
 * The toggle calls the same code through `window.__onyxTheme()`, so there is
 * one implementation. Plain ES5 in a try/catch: it runs before everything
 * else, and localStorage throws in some private modes.
 */
export const THEME_INIT_SCRIPT = `(function(){
var mq=window.matchMedia('(prefers-color-scheme: light)');
function choice(){try{var v=localStorage.getItem('${THEME_KEY}');return v==='light'||v==='system'?v:'dark'}catch(e){return 'dark'}}
function apply(){
var c=choice(),t=c==='system'?(mq.matches?'light':'dark'):c,d=document.documentElement;
d.setAttribute('data-theme',t);d.style.colorScheme=t;
var m=document.querySelector('meta[name="theme-color"]'),bg=getComputedStyle(d).getPropertyValue('--canvas').trim();
if(m&&bg)m.setAttribute('content',bg);
}
apply();
if(mq.addEventListener)mq.addEventListener('change',apply);
window.addEventListener('storage',function(e){if(e.key==='${THEME_KEY}')apply()});
document.addEventListener('DOMContentLoaded',apply);
window.__onyxTheme=apply;
})();`;
