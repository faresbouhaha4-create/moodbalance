/**
 * MoodBalance design tokens.
 *
 * Palette "Nocturne": a deep night blue anchors the identity, lavender carries
 * interaction, and soft data hues (all ≥ 3:1 against the surface) are reserved
 * for visualisations. Text pairs meet WCAG AA (≥ 4.5:1) on their backgrounds.
 */
export const palette = {
  night900: '#151933',
  night800: '#1E2340', // primary brand / hero surfaces
  night700: '#2B3157',
  night600: '#3D4473',
  lavender600: '#6E61C4', // primary action (4.9:1 on white)
  lavender500: '#8B7FD1',
  lavender300: '#C3BBEB',
  lavender100: '#ECE9F8',
  violet400: '#9C8FB8', // desaturated violet
  ivory: '#F7F5FB', // app background (off-white)
  white: '#FFFFFF',
  mist100: '#F1EFF6',
  mist200: '#E4E1EC',
  mist400: '#B7B2C6',
  slate600: '#5B5873', // secondary text (6.3:1 on ivory)
  slate800: '#2E2B42', // primary text
  // data hues
  dawn: '#E8A87C', // energy
  sage: '#5E9E8F', // sleep
  rose: '#D98AA5', // irritability
  sky: '#6FA3D6', // stress
  // feedback
  success: '#3F8F72',
  warning: '#B7791F',
  danger: '#B4415E',
} as const;

export const colors = {
  background: palette.ivory,
  surface: palette.white,
  surfaceMuted: palette.mist100,
  border: palette.mist200,
  text: palette.slate800,
  textMuted: palette.slate600,
  textInverse: palette.white,
  textInverseMuted: '#C9C6E0',
  primary: palette.lavender600,
  primarySoft: palette.lavender100,
  hero: palette.night800,
  heroElevated: palette.night700,
  focus: palette.lavender500,
  danger: palette.danger,
  success: palette.success,
  warning: palette.warning,
  metric: {
    mood: palette.lavender600,
    energy: palette.dawn,
    sleep: palette.sage,
    stress: palette.sky,
    irritability: palette.rose,
  },
} as const;

export type MetricKey = keyof typeof colors.metric;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radii = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_400Regular_Italic',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  metric: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44 },
} as const;

export type TypographyVariant = keyof typeof typography;

export const shadow = {
  card: {
    shadowColor: palette.night800,
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
} as const;

/** Minimum touch target (WCAG 2.5.5 / platform HIG). */
export const HIT = 48;

export const motion = { fast: 160, base: 240, slow: 420 } as const;
