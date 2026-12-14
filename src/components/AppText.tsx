import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography, type ColorTokens, type TypographyVariant } from '@/theme/tokens';

type Props = TextProps & {
  variant?: TypographyVariant;
  color?: keyof ColorTokens;
};

/** Text that follows the active theme and the type scale. */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return <Text style={[typography[variant], { color: colors[color] }, style]} {...rest} />;
}
