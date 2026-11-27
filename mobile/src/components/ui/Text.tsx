import { Text as RNText, type TextProps } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme/tokens';

interface Props extends TextProps {
  variant?: TypographyVariant;
  color?: string;
  muted?: boolean;
  center?: boolean;
  tabular?: boolean;
}

export function Text({ variant = 'body', color, muted, center, tabular, style, ...rest }: Props) {
  const isHeading = variant === 'display' || variant === 'title';
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={variant === 'figure' || variant === 'display' ? 1.3 : 1.6}
      style={[
        typography[variant],
        { color: color ?? (muted ? colors.textMuted : colors.text) },
        center && { textAlign: 'center' },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
