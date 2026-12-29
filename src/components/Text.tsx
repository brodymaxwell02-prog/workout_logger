import { Text as RNText, type TextProps } from 'react-native';
import { useColors, type Colors } from '@/theme/colors';
import type { FontName } from '@/theme/fonts';

const KINDS = {
  title: { font: 'ArchivoTitle', size: 32, line: 36, level: 1 },
  heading: { font: 'ArchivoBold', size: 20, line: 26, level: 2 },
  label: { font: 'ArchivoSemi', size: 17, line: 23, level: 3 },
  body: { font: 'ArchivoRegular', size: 16, line: 23 },
  strong: { font: 'ArchivoSemi', size: 16, line: 22 },
  small: { font: 'ArchivoRegular', size: 14, line: 20 },
} satisfies Record<string, { font: FontName; size: number; line: number; level?: number }>;

type Props = TextProps & {
  kind?: keyof typeof KINDS;
  color?: keyof Colors;
  /** Set on titles and headings that name a part of the screen. */
  heading?: boolean;
};

export const Text = ({ kind = 'body', color = 'ink', heading, style, ...rest }: Props) => {
  const c = useColors();
  const k: { font: FontName; size: number; line: number; level?: number } = KINDS[kind];
  return (
    <RNText
      {...(heading ? { role: 'heading', 'aria-level': k.level } : null)}
      {...rest}
      style={[{ fontFamily: k.font, fontSize: k.size, lineHeight: k.line, color: c[color] }, style]}
    />
  );
};
