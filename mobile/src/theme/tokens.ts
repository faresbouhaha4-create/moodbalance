/**
 * MoodBalance design tokens — « Lumière de fin d'après-midi ».
 *
 * A Mediterranean home in late-afternoon light: sunlit limewash ground, deep indigo
 * shade for everything you can act on, ochre light for "now" and higher levels, olive
 * wood for sleep, warm ink for text. Flat surfaces separated by hairlines, no shadows.
 *
 * Contrast (on the limewash ground #F1ECE6): ink 13.9:1, inkMuted 5.3:1, action 10.4:1,
 * ochreText 4.6:1, oliveText 5.6:1, danger 5.5:1. Text never sits on ochre or olive fills.
 */
export const palette = {
  limewash: '#F1ECE6', // app ground
  limewashLight: '#F8F5F1', // raised plane: inputs, sheets, selected rows
  limewashShade: '#E7E0D7', // sunk plane: tracks, empty states
  hairline: '#D8CEC3',
  hairlineStrong: '#BFB3A6',
  ink: '#2A2521',
  inkMuted: '#5E564F',
  inkFaint: '#8A7F75', // decorative / large text only (3.4:1)
  indigo: '#2D3566', // the action colour: only what can be done now
  indigoPressed: '#232A52',
  indigoSoft: '#DEDDE8',
  onIndigo: '#F8F5F1',
  ochre: '#D49A3A', // light: "now", higher levels (fill only)
  ochreSoft: '#F0DDB9',
  ochreText: '#8A5E12',
  olive: '#6F7A52', // sleep (fill)
  oliveSoft: '#DADDCB',
  oliveText: '#4E5638',
  shade: '#5B6AA6', // lower levels (fill), the shade side of the day
  shadeSoft: '#D6DAEA',
  brick: '#9E3F2C', // destructive actions only, never a state of the person
  brickSoft: '#F2DDD6',
} as const;

export const colors = {
  background: palette.limewash,
  raised: palette.limewashLight,
  sunk: palette.limewashShade,
  hairline: palette.hairline,
  hairlineStrong: palette.hairlineStrong,
  text: palette.ink,
  textMuted: palette.inkMuted,
  textFaint: palette.inkFaint,
  action: palette.indigo,
  actionPressed: palette.indigoPressed,
  actionSoft: palette.indigoSoft,
  onAction: palette.onIndigo,
  now: palette.ochre,
  ochreHalo: palette.ochreSoft,
  ochreText: palette.ochreText,
  oliveText: palette.oliveText,
  danger: palette.brick,
  dangerSoft: palette.brickSoft,
  /** Data series. Never used as text; every series is also labelled. */
  series: {
    mood: palette.shade,
    energy: '#C98A28',
    sleep: palette.olive,
    stress: '#B0654C',
    irritability: '#8C5C7E',
    anxiety: '#4F7C8A',
    agitation: '#A27A2E',
    motivation: '#5F8A5A',
    activity: '#7A6AA8',
    impulsivity: '#9C5A4A',
  },
} as const;

export type SeriesKey = keyof typeof colors.series;

/**
 * Level scale 0–10: from the shade side of the day to its light, through limewash.
 * Neither end is "bad": low is shade, high is light. Always paired with a number and words.
 */
export function levelColor(v: number | null | undefined): string {
  if (v === null || v === undefined) return 'transparent';
  const stops = ['#5B6AA6', '#7F8BB8', '#A9B1CF', '#CDCED9', '#E3DCD0', '#E9D3AC', '#E2B66E', '#D49A3A'];
  const idx = Math.round((Math.max(0, Math.min(10, v)) / 10) * (stops.length - 1));
  return stops[idx];
}

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radii = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const fonts = {
  display: 'BricolageGrotesque_600SemiBold',
  displayMedium: 'BricolageGrotesque_500Medium',
  body: 'AtkinsonHyperlegible_400Regular',
  bodyBold: 'AtkinsonHyperlegible_700Bold',
  bodyItalic: 'AtkinsonHyperlegible_400Regular_Italic',
} as const;

/** Type roles (mapped to iOS text styles / Material type scale). Sizes follow system font scaling. */
export const typography = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 25 },
  small: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  smallStrong: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17 },
  figure: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, letterSpacing: -1 },
  figureSmall: { fontFamily: fonts.displayMedium, fontSize: 22, lineHeight: 26, letterSpacing: -0.3 },
  figureXs: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Minimum touch target: 48dp (Android) ≥ 44pt (iOS). */
export const HIT = 48;

/** Motion: short, ease-out, one authored moment per screen. Always skipped with reduced motion. */
export const motion = { fast: 140, base: 220, slow: 480 } as const;
