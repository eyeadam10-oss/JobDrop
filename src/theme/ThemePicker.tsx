import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Moon, Palette as PaletteIcon, Sun } from 'lucide-react';
import { cx } from '@/lib/utils';
import { getPalette, PALETTES, type Mode, type Palette } from './palettes';
import { useTheme } from './themeContext';

const MODES: { id: Mode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

/** Light / dark switch and the list of colour themes. Used inside the picker and on the Settings page. */
export function ThemeOptions({ columns = 1 }: { columns?: 1 | 2 | 3 }) {
  const { mode, palette, setMode, setPalette } = useTheme();

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow text-ink-500 dark:text-ink-400">Mode</p>
        <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-800" role="group" aria-label="Light or dark mode">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
              className={cx(
                'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition',
                mode === option.id
                  ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-950 dark:text-white'
                  : 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white',
              )}
            >
              <option.icon className={cx('h-4 w-4', mode === option.id && 'text-accent-600 dark:text-accent-400')} />
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow text-ink-500 dark:text-ink-400">Colour theme</p>
        <div
          className={cx('mt-2 grid gap-1.5', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}
          role="group"
          aria-label="Colour theme"
        >
          {PALETTES.map((option) => (
            <PaletteOption key={option.id} palette={option} mode={mode} selected={palette === option.id} onSelect={() => setPalette(option.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PaletteOption({ palette, mode, selected, onSelect }: { palette: Palette; mode: Mode; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cx(
        'flex w-full items-center gap-3 rounded-xl border p-2 text-left transition',
        selected
          ? 'border-accent-500 bg-accent-50 dark:border-accent-400/70 dark:bg-accent-500/10'
          : 'border-transparent hover:border-ink-200 hover:bg-ink-50 dark:hover:border-ink-700 dark:hover:bg-ink-800/60',
      )}
    >
      <Swatch palette={palette} mode={mode} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink-900 dark:text-white">{palette.name}</span>
        <span className="block truncate text-xs text-ink-500 dark:text-ink-400">{palette.description}</span>
      </span>
      {selected && <Check className="h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" strokeWidth={3} />}
    </button>
  );
}

/** A tiny preview of the theme in the current mode: its page colour, a card and its accent. */
function Swatch({ palette, mode }: { palette: Palette; mode: Mode }) {
  const dark = mode === 'dark';
  return (
    <span
      aria-hidden="true"
      className="relative flex h-10 w-14 shrink-0 items-end gap-1 overflow-hidden rounded-lg p-1.5 ring-1 ring-black/10 dark:ring-white/10"
      style={{ background: dark ? palette.ink[10] : palette.ink[0] }}
    >
      <span className="h-2 w-5 rounded-sm" style={{ background: dark ? palette.accent[4] : palette.accent[7] }} />
      <span className="h-4 w-3 rounded-sm" style={{ background: dark ? palette.ink[8] : palette.ink[2] }} />
      <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: dark ? palette.accent[5] : palette.accent[6] }} />
    </span>
  );
}

interface PickerProps {
  /** Where the panel opens relative to the button. */
  placement?: 'bottom-end' | 'top-start';
  /** "icon" is a small round button; "row" is a full-width row showing the theme's name. */
  variant?: 'icon' | 'row';
}

/** A button that opens the appearance panel. Closes on Escape or a click outside. */
export function ThemePicker({ placement = 'bottom-end', variant = 'icon' }: PickerProps) {
  const { mode, palette } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const current = getPalette(palette);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className={cx('relative', variant === 'row' && 'w-full')}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={variant === 'icon' ? `Appearance: ${current.name}, ${mode} mode` : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cx(
          'transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60',
          variant === 'icon'
            ? 'inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-200 bg-white/70 pl-2.5 pr-2 text-ink-700 hover:border-accent-400 hover:text-ink-900 dark:border-ink-700 dark:bg-ink-900/70 dark:text-ink-200 dark:hover:border-accent-500 dark:hover:text-white'
            : 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
        )}
      >
        {variant === 'icon' ? (
          <>
            <PaletteIcon className="h-4 w-4" />
            {mode === 'dark' ? <Moon className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" /> : <Sun className="h-3.5 w-3.5 text-accent-600" />}
            <ChevronDown className={cx('h-3.5 w-3.5 transition', open && 'rotate-180')} />
          </>
        ) : (
          <>
            <PaletteIcon className="h-4 w-4 text-accent-600 dark:text-accent-400" />
            <span className="min-w-0 flex-1">
              <span className="block">Appearance</span>
              <span className="block truncate text-xs font-medium text-ink-400 dark:text-ink-500">
                {current.name} · {mode === 'dark' ? 'Dark' : 'Light'}
              </span>
            </span>
            <ChevronDown className={cx('h-4 w-4 transition', placement === 'top-start' ? (open ? '' : 'rotate-180') : open && 'rotate-180')} />
          </>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Appearance"
          className={cx(
            'absolute z-50 w-[min(20rem,calc(100vw-2rem))] animate-fade-up rounded-2xl border border-ink-200 bg-white p-4 shadow-2xl dark:border-ink-700 dark:bg-ink-900',
            placement === 'bottom-end' ? 'right-0 top-full mt-2' : 'bottom-full left-0 mb-2',
          )}
        >
          <ThemeOptions />
        </div>
      )}
    </div>
  );
}
