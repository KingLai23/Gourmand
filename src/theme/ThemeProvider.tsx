import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { ensureContrast, normalizeHex, readableTextOn } from '@/utils/color';

import { DEFAULT_ACCENT, darkColors, lightColors, type ColorTokens } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

// Storage keys keep the app's original name so saved settings survive the rename to Gourmand.
const PREFERENCE_KEY = 'foodie.themePreference';
const ACCENT_KEY = 'foodie.accentColor';
// The default before the redesign. Saved by the old Reset button, so read it as "the default".
const OLD_DEFAULT_ACCENT = '#C9A45C';

type ThemeContextValue = {
  /** What the user picked in Settings → Appearance. */
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  /** The scheme actually in effect after resolving "system". */
  scheme: ColorScheme;
  /** The user's accent as "#RRGGBB". */
  accent: string;
  /** Ignores invalid hex values. */
  setAccent: (hex: string) => void;
  colors: ColorTokens;
  /** False until saved settings have been read from storage. */
  ready: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [accent, setAccentState] = useState<string>(DEFAULT_ACCENT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.multiGet([PREFERENCE_KEY, ACCENT_KEY])
      .then(([[, savedPref], [, savedAccent]]) => {
        if (savedPref === 'light' || savedPref === 'dark' || savedPref === 'system') {
          setPreferenceState(savedPref);
        }
        const hex = savedAccent ? normalizeHex(savedAccent) : null;
        if (hex && hex !== OLD_DEFAULT_ACCENT) setAccentState(hex);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const scheme: ColorScheme =
      preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;
    const base = scheme === 'dark' ? darkColors : lightColors;
    return {
      preference,
      setPreference: (pref) => {
        setPreferenceState(pref);
        AsyncStorage.setItem(PREFERENCE_KEY, pref).catch(() => {});
      },
      scheme,
      accent,
      setAccent: (input) => {
        const hex = normalizeHex(input);
        if (!hex) return;
        setAccentState(hex);
        AsyncStorage.setItem(ACCENT_KEY, hex).catch(() => {});
      },
      colors: {
        ...base,
        accent,
        onAccent: readableTextOn(accent),
        accentText: ensureContrast(accent, base.background),
      },
      ready,
    };
  }, [preference, systemScheme, accent, ready]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside AppThemeProvider');
  return ctx;
}
