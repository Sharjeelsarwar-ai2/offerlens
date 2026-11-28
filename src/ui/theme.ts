/**
 * Dark / light mode. The choice lives in localStorage; on first
 * visit the OS preference decides (see the pre-paint script in
 * index.html, which applies the same logic before first paint so a
 * saved dark mode never flashes white). The theme is a `dark` class
 * on <html>; the colour tokens flip under `.dark` in index.css.
 */

export type Theme = 'light' | 'dark';

const KEY = 'offerlens-theme';

export function getSavedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

export function getPreferredTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* Private mode — the choice just does not persist. */
  }
}
