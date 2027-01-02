import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { ColorTokens, darkColors, lightColors } from './tokens';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'myverse_theme_preference_v1';

interface ThemeContextValue {
  colors: ColorTokens;
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidPreference(val: unknown): val is ThemePreference {
  return val === 'light' || val === 'dark' || val === 'system';
}

async function readStoredPreference(): Promise<ThemePreference | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        return isValidPreference(stored) ? stored : null;
      }
      return null;
    }
    const stored = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    return isValidPreference(stored) ? stored : null;
  } catch {
    return null;
  }
}

async function writeStoredPreference(pref: ThemePreference): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
      return;
    }
    await SecureStore.setItemAsync(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage write errors so theme switching always works in-session.
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  // Default to auto ('system') so initial render follows device appearance with no flash.
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let mounted = true;
    void readStoredPreference().then((saved) => {
      if (mounted && saved) {
        setPreferenceState(saved);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    void writeStoredPreference(pref);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark =
      preference === 'dark' || (preference === 'system' && systemScheme === 'dark');
    return {
      colors: isDark ? darkColors : lightColors,
      isDark,
      preference,
      setPreference,
    };
  }, [preference, systemScheme, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
