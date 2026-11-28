import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { applyTheme, currentTheme, getPreferredTheme, getSavedTheme, type Theme } from './theme';

/**
 * Dark / light toggle — a moon/sun button in the top bar, findable
 * at a glance (like the research agent's top-bar toggle), never
 * buried in settings. The icon shows what switching will do:
 * a moon in light mode, a sun in dark mode.
 */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => getSavedTheme() ?? getPreferredTheme());

  // Sync with what the pre-paint script actually applied, in case
  // the OS preference changed between paint and hydration.
  useEffect(() => {
    setTheme(currentTheme());
  }, []);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:border-accent-text hover:text-ink"
    >
      {theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
    </button>
  );
}
