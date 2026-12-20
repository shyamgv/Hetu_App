import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { DarkColors, LightColors, type ThemeColors } from '../constants/colors';
import {
  useThemeStore,
  type ResolvedTheme,
  type ThemePreference,
} from '../store/theme.store';

export interface ThemeContextValue {
  colors: ThemeColors;
  mode: ResolvedTheme;
  isDark: boolean;
  preference: ThemePreference;
  systemMode: ResolvedTheme;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

/**
 * Resolves the active theme from the user's preference (`system`, `light`, or `dark`)
 * and the device's OS color scheme. Defaults to following the system setting.
 */
export function useTheme(): ThemeContextValue {
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const systemScheme = useColorScheme();

  const systemMode: ResolvedTheme = systemScheme === 'light' ? 'light' : 'dark';
  const mode: ResolvedTheme = preference === 'system' ? systemMode : preference;
  const isDark = mode === 'dark';
  const colors = isDark ? DarkColors : LightColors;

  return {
    colors,
    mode,
    isDark,
    preference,
    systemMode,
    setPreference,
  };
}

/**
 * Creates memoized themed styles that only recompute when the resolved theme changes.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors, isDark: boolean) => T): T {
  const { colors, isDark } = useTheme();
  return useMemo(() => factory(colors, isDark), [factory, colors, isDark]);
}
