import { Moon, Sun } from 'lucide-react';
import { toggleTheme, useTheme } from '../lib/theme';
import { Tip } from './Tip';

/** The rail's mode button (S11): a moon in light mode, a sun in dark mode. */
export function ThemeToggle() {
  const dark = useTheme() === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  const Icon = dark ? Sun : Moon;
  return (
    <Tip label={label}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        className="grid h-9 w-9 place-items-center rounded-lg border-0 bg-transparent text-sea-mist hover:bg-on-band/8"
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden />
      </button>
    </Tip>
  );
}
