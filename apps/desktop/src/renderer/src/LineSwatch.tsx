import { Box } from '@mantine/core';
import { LINE_BORDER, lineBackground, type ClassColour } from '@tscore/core';

/**
 * A small square in a class's line colour, drawn as on the results PDF: the colours and border
 * come from core (`LINE_COLOURS`), so the screen and the printed results match. It's decoration
 * beside words that name the colour, so screen readers skip it.
 */
export function LineSwatch({
  line,
  size = 16,
  width = size,
}: {
  readonly line: ClassColour;
  readonly size?: number;
  /** Wider than it is high, for the squares in More colours. */
  readonly width?: number | string;
}) {
  return (
    <Box
      aria-hidden="true"
      w={width}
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
