const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStorage.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockStorage.delete(k);
  }),
}));

import { Appearance } from 'react-native';
import { DarkColors, LightColors, getGunaBackground, getGunaColor } from '../src/constants/colors';
import { THEME_STORAGE_KEY, useThemeStore } from '../src/store/theme.store';

let setColorSchemeSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.clear();
  setColorSchemeSpy = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  useThemeStore.setState({ preference: 'system', loaded: false });
});

afterEach(() => {
  setColorSchemeSpy.mockRestore();
});

describe('useThemeStore', () => {
  it('defaults to system preference when nothing is stored', async () => {
    await useThemeStore.getState().load();

    expect(useThemeStore.getState()).toMatchObject({
      preference: 'system',
      loaded: true,
    });
    expect(setColorSchemeSpy).toHaveBeenCalledWith(null);
  });

  it('loads a saved light or dark preference from AsyncStorage', async () => {
    mockStorage.set(THEME_STORAGE_KEY, 'light');

    await useThemeStore.getState().load();

    expect(useThemeStore.getState()).toMatchObject({
      preference: 'light',
      loaded: true,
    });
    expect(setColorSchemeSpy).toHaveBeenCalledWith('light');
  });

  it('falls back to system if stored value is invalid', async () => {
    mockStorage.set(THEME_STORAGE_KEY, 'sepia');

    await useThemeStore.getState().load();

    expect(useThemeStore.getState().preference).toBe('system');
    expect(setColorSchemeSpy).toHaveBeenCalledWith(null);
  });

  it('persists preference changes and updates native Appearance scheme', async () => {
    await useThemeStore.getState().setPreference('dark');
    expect(useThemeStore.getState().preference).toBe('dark');
    expect(mockStorage.get(THEME_STORAGE_KEY)).toBe('dark');
    expect(setColorSchemeSpy).toHaveBeenLastCalledWith('dark');

    await useThemeStore.getState().setPreference('light');
    expect(useThemeStore.getState().preference).toBe('light');
    expect(mockStorage.get(THEME_STORAGE_KEY)).toBe('light');
    expect(setColorSchemeSpy).toHaveBeenLastCalledWith('light');

    await useThemeStore.getState().setPreference('system');
    expect(useThemeStore.getState().preference).toBe('system');
    expect(mockStorage.get(THEME_STORAGE_KEY)).toBe('system');
    expect(setColorSchemeSpy).toHaveBeenLastCalledWith(null);
  });
});

describe('color palettes', () => {
  it('returns distinct Guna colors for dark and light palettes', () => {
    expect(getGunaColor('sattva', DarkColors)).toBe(DarkColors.sattva.main);
    expect(getGunaColor('sattva', LightColors)).toBe(LightColors.sattva.main);
    expect(getGunaBackground('tamas', LightColors)).toBe(LightColors.tamas.bg);
    expect(LightColors.bg.primary).not.toBe(DarkColors.bg.primary);
  });
});
