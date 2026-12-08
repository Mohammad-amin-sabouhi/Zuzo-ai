import type { AccentKey, Settings, ThemeMode } from './types';
import { safeJsonParse } from './utils';

const SETTINGS_KEY = 'zuzo.settings.v1';

export const ACCENTS: Record<AccentKey, { label: string; hex: string; rgb: string; ink: string }> = {
  clay: { label: 'خاکی', hex: '#c96442', rgb: '201 100 66', ink: '#ffffff' },
  blue: { label: 'آبی', hex: '#3b7ea1', rgb: '59 126 161', ink: '#ffffff' },
  green: { label: 'سبز', hex: '#3f7d5c', rgb: '63 125 92', ink: '#ffffff' },
  violet: { label: 'بنفش', hex: '#7c5cbf', rgb: '124 92 191', ink: '#ffffff' },
  rose: { label: 'سرخ', hex: '#c0506f', rgb: '192 80 111', ink: '#ffffff' },
  amber: { label: 'کهربایی', hex: '#b3762a', rgb: '179 118 42', ink: '#ffffff' },
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  accent: 'clay',
  fontScale: 1,
  density: 'comfortable',
  reduceMotion: false,
  sendOnEnter: true,
  autoTitle: true,
  showAvatars: true,
  notifications: { enabled: true, onComplete: true, onError: true, sound: false },
  tokenBudget: 250_000,
  defaultModel: null,
};

export function loadSettings(): Settings {
  const stored = safeJsonParse<Partial<Settings>>(localStorage.getItem(SETTINGS_KEY), {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(stored.notifications || {}) },
  };
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage full or unavailable — settings stay in memory */
  }
}

export function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

export function applySettings(settings: Settings) {
  const root = document.documentElement;
  const theme = resolveTheme(settings.theme);
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const accent = ACCENTS[settings.accent] ?? ACCENTS.clay;
  root.style.setProperty('--accent', accent.hex);
  root.style.setProperty('--accent-rgb', accent.rgb);
  root.style.setProperty('--accent-soft', `rgb(${accent.rgb} / 0.14)`);
  root.style.setProperty('--accent-ink', accent.ink);
  root.style.fontSize = `${Math.round(16 * settings.fontScale)}px`;
  root.dataset.density = settings.density;
  root.dataset.motion = settings.reduceMotion ? 'reduced' : 'normal';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1a1917' : '#faf9f5');

  void syncStatusBar(theme);
}

async function syncStatusBar(theme: 'light' | 'dark') {
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#1a1917' : '#faf9f5' });
  } catch {
    /* web / unsupported: the meta theme-color handles it */
  }
}
