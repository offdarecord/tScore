import { createTheme, type CSSVariablesResolver } from '@mantine/core';

/**
 * Status colours (#342): a pale box with dark text in Light, a dark box with pale text in Dark.
 * Each `-fg` is at least 4.5:1 (WCAG 2.2 AA) on its `-bg`, and on the page. Use them as
 * `var(--ts-ok-bg)` in `bg`, `c` or `style`, never the hex values. Keep each pair's two values
 * in step: change one, check the other, and run the e2e axe check in Light and Dark.
 */
export const STATUS = {
  light: {
    // Done, passed, card in.
    '--ts-ok-bg': '#e3f4e6',
    '--ts-ok-fg': '#1f5f26',
    // Needs a look, not counted yet, already saved.
    '--ts-warn-bg': '#fff0de',
    '--ts-warn-fg': '#6b2e00',
    '--ts-warn-border': '#b35c00',
    '--ts-warn-pane': '#fffaf2',
    // Missed sections the desk may score (#291): amber, "you decide", not red "can't tell".
    '--ts-missed-ring': '#e67700',
    '--ts-missed-fg': '#8a4b00',
    // Wrong, overdue, can't be read.
    '--ts-error-bg': '#fdeaea',
    '--ts-error-fg': '#a51111',
    '--ts-error-ring': '#c92a2a',
    '--ts-error-line': '#f3c4c4',
    // Being edited, information.
    '--ts-info-bg': '#e3eefa',
    '--ts-info-fg': '#0b4a8b',
    '--ts-info-border': '#1864ab',
    // The row picked in a list (rider picker).
    '--ts-selected-bg': '#d0ebff',
    '--ts-selected-fg': '#000000',
    '--ts-selected-outline': '#1864ab',
    // Nothing to say: DNF, DNS, info, not started yet.
    '--ts-quiet-bg': '#e9ecef',
    '--ts-quiet-fg': '#343a40',
    '--ts-off-bg': '#ced4da',
    '--ts-off-fg': '#212529',
    '--ts-not-ridden-bg': '#dee2e6',
    // Waiting, not counted: barely set apart from the page.
    '--ts-muted-bg': '#f8f9fa',
    '--ts-muted-fg': '#111418',
    // A thin line between rows of a list.
    '--ts-line': '#e9ecef',
  },
  dark: {
    '--ts-ok-bg': '#1c3b22',
    '--ts-ok-fg': '#8ce99a',
    '--ts-warn-bg': '#3f2a10',
    '--ts-warn-fg': '#ffc078',
    '--ts-warn-border': '#ffa94d',
    '--ts-warn-pane': '#2f2413',
    '--ts-missed-ring': '#e67700',
    '--ts-missed-fg': '#ffd43b',
    '--ts-error-bg': '#431c1c',
    '--ts-error-fg': '#ffa8a8',
    '--ts-error-ring': '#c92a2a',
    '--ts-error-line': '#6b2a2a',
    '--ts-info-bg': '#1a3049',
    '--ts-info-fg': '#a5d8ff',
    '--ts-info-border': '#4dabf7',
    '--ts-selected-bg': '#1864ab',
    '--ts-selected-fg': '#ffffff',
    '--ts-selected-outline': '#a5d8ff',
    '--ts-quiet-bg': '#2e3236',
    '--ts-quiet-fg': '#dee2e6',
    '--ts-off-bg': '#495057',
    '--ts-off-fg': '#f1f3f5',
    '--ts-not-ridden-bg': '#3a3f44',
    '--ts-muted-bg': '#25282c',
    '--ts-muted-fg': '#e9ecef',
    '--ts-line': '#2e3236',
  },
} as const;

/**
 * Colour overrides that keep text at WCAG 2.2 AA contrast (4.5:1) or better. Mantine's default
 * "dimmed" grey is about 3.3:1 on white, too faint for daylight in a tent.
 */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    // Traffic-light tiles with white text (On course, Progress): white on these is 4.5:1 or better.
    '--ts-ok-solid': '#237032',
    '--ts-error-solid': '#b02525',
  },
  light: {
    '--mantine-color-dimmed': '#495057',
    // A light blue button (Help, All events) darkens to blue 2 on hover by default, and its
    // blue 9 text is then 4.0:1. Lighten to blue 0 instead: 5.6:1, and still a visible change.
    '--mantine-color-blue-light-hover': 'var(--mantine-color-blue-0)',
    // Mantine's own red, for what's wrong under a box, is only 3.3:1 on white.
    '--mantine-color-error': 'var(--ts-error-fg)',
    ...STATUS.light,
  },
  // Mantine's dark "dimmed" (#828282) is about 4:1 on the dark background; this is about 7.8:1.
  dark: {
    '--mantine-color-dimmed': 'var(--mantine-color-dark-1)',
    '--mantine-color-error': 'var(--ts-error-fg)',
    ...STATUS.dark,
  },
});

/**
 * The one theme file (ADR 0009). High-contrast light by default, for daylight in tents.
 * Body text is at least 16 px. Add design tokens here, not in individual components.
 */
export const theme = createTheme({
  // Nothing moves when the laptop is set to reduce motion (Mantine's own movements; ours are in
  // motion.css).
  respectReducedMotion: true,
  primaryColor: 'blue',
  // Dark shade 8 keeps white text on filled buttons at 4.5:1 or better.
  primaryShade: { light: 8, dark: 8 },
  fontFamily: 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontSizes: {
    xs: '14px',
    sm: '16px',
    md: '18px',
    lg: '20px',
    xl: '24px',
  },
  defaultRadius: 'md',
  black: '#111418',
  components: {
    // Help text goes under the box, never between label and box, on every field: fields side
    // by side then line up whether or not they have help text (scorer review, 25 Nov 2026).
    InputWrapper: {
      defaultProps: { inputWrapperOrder: ['label', 'input', 'description', 'error'] },
    },
    Switch: { classNames: { thumb: 'ts-switch-thumb' } },
    // Grow out of the button that opened it: motion.css picks the corner.
    Menu: {
      classNames: { dropdown: 'ts-menu' },
      defaultProps: {
        transitionProps: {
          duration: 160,
          exitDuration: 100,
          timingFunction: 'ease-out',
          transition: {
            in: { opacity: 1, transform: 'scale(1)' },
            out: { opacity: 0, transform: 'scale(.6)' },
            transitionProperty: 'transform, opacity',
          },
        },
      },
    },
    // A light alert's title in its own colour (green 3.8:1 on pale green, yellow worse) is too
    // faint: titles use the text colour, and the alert's colour stays in its background and icon.
    Alert: {
      styles: {
        title: { color: 'var(--mantine-color-text)' },
        // Mantine's × is 20 px, under the 24 px that WCAG 2.5.8 asks for beside another button.
        closeButton: { width: 24, height: 24, minWidth: 24, minHeight: 24 },
      },
    },
    // A dialog's title bar stays put while its body scrolls. Mantine scrolls the whole dialog
    // under a sticky title bar, which can leave a box half hidden under it (WCAG 2.4.11 Focus
    // not obscured, 2.5.8 target size; #551). Scroll only the body, below the title bar.
    Modal: {
      styles: {
        content: { display: 'flex', flexDirection: 'column', overflowY: 'hidden' },
        body: { flex: 1, minHeight: 0, overflowY: 'auto' },
      },
    },
  },
  other: {
    /** Scan desk: rider number and result are at least 48 px (ADR 0009). */
    scanDeskFontSize: '56px',
  },
});
