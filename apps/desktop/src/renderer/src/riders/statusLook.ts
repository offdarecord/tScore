/**
 * How a rider who did not finish (DNF) or did not start (DNS) looks wherever riders are listed
 * on the desk (Riders, Progress, Still on course): a tinted row, a coloured status badge and a
 * 4 px accent bar on the left edge (#162). Amber for DNF ("stopped part-way, worth a look"),
 * slate for DNS ("not taking part"). Never red: in tScore red means an error to fix.
 *
 * Every pair is checked for WCAG AA contrast in statusLook.test.ts, in Light and Dark:
 * row text and badge text at least 4.5:1, the accent bar at least 3:1 against the tint.
 */

export type OutStatus = 'dnf' | 'dns';

export interface StatusColours {
  /** The row's background; replaces the table stripe. */
  readonly tint: string;
  /** The left accent bar, and the badge's border. */
  readonly bar: string;
  readonly badgeBg: string;
  readonly badgeFg: string;
}

/** Normal row text, as Mantine draws it (theme `black` in Light, `dark.0` in Dark). */
export const TEXT = { light: '#111418', dark: '#c9c9c9' } as const;
/** Dimmed text (theme.ts). */
export const DIMMED = { light: '#495057', dark: '#b8b8b8' } as const;

export const STATUS_COLOURS = {
  dnf: {
    light: { tint: '#fff1db', bar: '#c25e00', badgeBg: '#ffd8a8', badgeFg: '#6b3000' },
    dark: { tint: '#3b2c14', bar: '#f0a030', badgeBg: '#6b4a12', badgeFg: '#ffe8cc' },
  },
  dns: {
    light: { tint: '#e3e7ec', bar: '#5c6773', badgeBg: '#ced4da', badgeFg: '#1f2933' },
    dark: { tint: '#313942', bar: '#9aa6b2', badgeBg: '#4a5561', badgeFg: '#f1f3f5' },
  },
} as const satisfies Record<OutStatus, { light: StatusColours; dark: StatusColours }>;

/** True for a rider who is out of the event: DNF or DNS. */
export const isOut = (status: string): status is OutStatus => status === 'dnf' || status === 'dns';

/** One colour as a CSS `light-dark()` pair, so it follows the colour scheme. */
export const lightDark = (status: OutStatus, key: keyof StatusColours) =>
  `light-dark(${STATUS_COLOURS[status].light[key]}, ${STATUS_COLOURS[status].dark[key]})`;

/** WCAG 2.x contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, bl] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
