import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'hetu_theme_preference';

function isValidPreference(val: unknown): val is ThemePreference {
  return val === 'system' || val === 'light' || val === 'dark';
}

function applyNativeColorScheme(preference: ThemePreference): void {
  try {
    // Sync native UI elements (Alerts, keyboards, Switches) with the chosen mode.
    // Passing null restores following the device's system setting.
    Appearance.setColorScheme?.(preference === 'system' ? null : preference);
  } catch {
    // No-op on platforms/environments where setColorScheme is unavailable
  }
}

interface ThemeState {
  preference: ThemePreference;
  loaded: boolean;
  load: () => Promise<void>;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  loaded: false,

  load: async () => {
    try {
      const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      const preference: ThemePreference = isValidPreference(saved) ? saved : 'system';
      applyNativeColorScheme(preference);
      set({ preference, loaded: true });
    } catch {
      applyNativeColorScheme('system');
      set({ preference: 'system', loaded: true });
    }
  },

  setPreference: async (preference: ThemePreference) => {
    applyNativeColorScheme(preference);
    set({ preference, loaded: true });
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch (e) {
      console.warn('[Theme] Failed to persist theme preference:', e);
    }
  },
}));
