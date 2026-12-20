/**
 * Hetu Brand Color System — Dark & Light palettes
 * Primary: Deep Teal (from brand identity)
 * Guna: Sattva=Gold, Rajas=Coral, Tamas=Indigo
 */

const TEAL = {
  50:  '#e6f4f2',
  100: '#b3deda',
  200: '#80c8c1',
  300: '#4db3a9',
  400: '#269d91',
  500: '#0D8B7F', // Primary teal
  600: '#0a7a6e', // Brand exact
  700: '#08665c',
  800: '#065249',
  900: '#033d37',
};

export const DarkColors = {
  // Brand primaries
  teal: TEAL,

  // Dark backgrounds (near-black, dark teal tinted)
  bg: {
    primary:   '#0A0F0E', // Main screen background
    secondary: '#111816', // Card background
    tertiary:  '#192320', // Elevated surface
    border:    '#243330', // Subtle borders
  },

  // Text
  text: {
    primary:   '#F0FAF8', // Near white
    secondary: '#94B5B0', // Muted teal-grey
    tertiary:  '#5C8580', // Very muted
    inverse:   '#0A0F0E', // On light surfaces
  },

  // Semantic accents tuned for dark surfaces
  accent: {
    primary:    TEAL[500],
    solid:      TEAL[600],
    text:       TEAL[300],
    textStrong: TEAL[200],
    icon:       TEAL[400],
    softBg:     'rgba(10, 122, 110, 0.18)',
    softBorder: 'rgba(13, 139, 127, 0.45)',
  },

  // Guna colors
  sattva: {
    main:  '#E8B84B', // Gold/amber — clarity, purity
    light: '#FEF3C7',
    dark:  '#92610A',
    bg:    '#1C1505',
  },
  rajas: {
    main:  '#E85D8A', // Coral/rose — energy, passion
    light: '#FCE7F3',
    dark:  '#881337',
    bg:    '#1C0510',
  },
  tamas: {
    main:  '#7C6FF5', // Indigo/violet — grounding, depth
    light: '#EDE9FE',
    dark:  '#3730A3',
    bg:    '#0C0B1C',
  },

  // Sentiment colors
  sentiment: {
    positive: '#22D3A0',
    neutral:  '#94A3B8',
    negative: '#F87171',
    mixed:    '#FB923C',
  },

  // Urgency
  urgency: {
    low:      '#22D3A0',
    medium:   '#FBBF24',
    high:     '#FB923C',
    critical: '#F87171',
  },

  // Component surfaces & overlays
  surface: {
    assistantBubble: '#192320',
    codeBg:          'rgba(255, 255, 255, 0.07)',
    backdrop:        'rgba(0, 0, 0, 0.6)',
    sheetBackdrop:   'rgba(0, 0, 0, 0.55)',
    authOverlay:     'rgba(6, 10, 14, 0.75)',
    welcomeOverlay:  'rgba(6, 10, 14, 0.90)',
    welcomePillBg:   'rgba(15, 23, 42, 0.7)',
    welcomePillBorder: 'rgba(255, 255, 255, 0.15)',
    welcomeDescBg:   'rgba(255, 255, 255, 0.03)',
    dangerBg:        '#7F1D1D',
    toastBg:         '#192320',
    toastBorder:     'rgba(255, 255, 255, 0.08)',
  },

  // UI Primitives
  white:       '#FFFFFF',
  black:       '#000000',
  transparent: 'transparent',

  // Glassmorphism overlay
  glass:       'rgba(13, 35, 32, 0.7)',
  glassLight:  'rgba(255, 255, 255, 0.05)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
};

export type ThemeColors = typeof DarkColors;

export const LightColors: ThemeColors = {
  // Brand primaries
  teal: TEAL,

  // Light backgrounds (calm mist-teal alabaster + crisp white cards)
  bg: {
    primary:   '#F4F8F7', // Soft mist screen background
    secondary: '#FFFFFF', // Crisp elevated card background
    tertiary:  '#E8F1EF', // Subtle inset / input / chip surface
    border:    '#CFE0DC', // Clean teal-tinted borders
  },

  // Text
  text: {
    primary:   '#0F1F1D', // Deep ink teal-charcoal
    secondary: '#45615D', // Calm slate-teal
    tertiary:  '#6A8782', // Muted caption/placeholder
    inverse:   '#F0FAF8', // On dark surfaces
  },

  // Semantic accents tuned for high contrast on light surfaces
  accent: {
    primary:    TEAL[500],
    solid:      TEAL[600],
    text:       TEAL[700],
    textStrong: TEAL[800],
    icon:       TEAL[600],
    softBg:     'rgba(13, 139, 127, 0.10)',
    softBorder: 'rgba(13, 139, 127, 0.35)',
  },

  // Guna colors (richer saturation for contrast on light backgrounds)
  sattva: {
    main:  '#B8830F',
    light: '#FEF3C7',
    dark:  '#7A5006',
    bg:    '#FEF8E7',
  },
  rajas: {
    main:  '#C93B6B',
    light: '#FCE7F3',
    dark:  '#881337',
    bg:    '#FDF0F5',
  },
  tamas: {
    main:  '#594BD6',
    light: '#EDE9FE',
    dark:  '#3730A3',
    bg:    '#F2F0FE',
  },

  // Sentiment colors
  sentiment: {
    positive: '#0F9D76',
    neutral:  '#64748B',
    negative: '#DC2626',
    mixed:    '#D97706',
  },

  // Urgency
  urgency: {
    low:      '#0F9D76',
    medium:   '#D97706',
    high:     '#EA580C',
    critical: '#DC2626',
  },

  // Component surfaces & overlays
  surface: {
    assistantBubble: '#FFFFFF',
    codeBg:          'rgba(15, 31, 29, 0.06)',
    backdrop:        'rgba(15, 31, 29, 0.45)',
    sheetBackdrop:   'rgba(15, 31, 29, 0.40)',
    authOverlay:     'rgba(244, 248, 247, 0.90)',
    welcomeOverlay:  'rgba(244, 248, 247, 0.92)',
    welcomePillBg:   'rgba(255, 255, 255, 0.92)',
    welcomePillBorder: '#CFE0DC',
    welcomeDescBg:   'rgba(255, 255, 255, 0.72)',
    dangerBg:        '#DC2626',
    toastBg:         '#FFFFFF',
    toastBorder:     '#CFE0DC',
  },

  // UI Primitives
  white:       '#FFFFFF',
  black:       '#000000',
  transparent: 'transparent',

  // Glassmorphism overlay
  glass:       'rgba(255, 255, 255, 0.85)',
  glassLight:  'rgba(15, 31, 29, 0.04)',
  glassBorder: 'rgba(15, 31, 29, 0.10)',
};

/** Default export preserved for non-reactive consumers and tests. */
export const Colors = DarkColors;

export type GunaType = 'sattva' | 'rajas' | 'tamas';

export function getGunaColor(
  guna: GunaType | string | null | undefined,
  palette: ThemeColors = DarkColors
): string {
  switch (guna?.toLowerCase()) {
    case 'sattva': return palette.sattva.main;
    case 'rajas':  return palette.rajas.main;
    case 'tamas':  return palette.tamas.main;
    default:       return palette.teal[500];
  }
}

export function getGunaBackground(
  guna: GunaType | string | null | undefined,
  palette: ThemeColors = DarkColors
): string {
  switch (guna?.toLowerCase()) {
    case 'sattva': return palette.sattva.bg;
    case 'rajas':  return palette.rajas.bg;
    case 'tamas':  return palette.tamas.bg;
    default:       return palette.bg.tertiary;
  }
}
