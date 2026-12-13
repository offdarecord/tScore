import { Box } from '@mantine/core';
import { LINE_BORDER, lineBackground, type Line } from '@tscore/core';

/**
 * A small square in a class's line colour, drawn as on the results PDF: the colours and border
 * come from core (`LINE_COLOURS`), so the screen and the printed results match. It's decoration
 * beside words that name the colour, so screen readers skip it.
 */
export function LineSwatch({ line, size = 16 }: { readonly line: Line; readonly size?: number }) {
  return (
    <Box
      aria-hidden="true"
      w={size}
      h={size}
      style={{
        flex: 'none',
        background: lineBackground(line),
        border: `1px solid ${LINE_BORDER}`,
        borderRadius: 'var(--mantine-radius-xs)',
      }}
    />
  );
}
