import type { Page } from '@playwright/test';
import { messagesFor, type PartialMessages } from '../src/shared/i18n';

// Does each screen's wording fit, in a long language (#310)? Shared by the layout checks.

/** A maximised window on a 1366 × 768 laptop at 100%, under the taskbar and title bar. */
export const LAPTOP = { width: 1366, height: 689 } as const;
/** The smallest window tScore allows (1024 × 700), less its title bar. */
export const NARROW = { width: 1024, height: 660 } as const;
/** The window the tour's pictures and the screenshot tests are taken at. */
export const TOUR = { width: 1280, height: 800 } as const;

/** Every message in a language, by key ("home.newEvent"). */
export function flatMessages(lang: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (node: PartialMessages, at: string) => {
    for (const [k, v] of Object.entries(node)) {
      const key = at ? `${at}.${k}` : k;
      if (typeof v === 'string') out.set(key, v);
      else walk(v, key);
    }
  };
  walk(messagesFor(lang), '');
  return out;
}

/** A message in a language, its `{{placeholders}}` filled in. */
export function wording(lang: string, key: string, values: Record<string, string | number> = {}) {
  const text = flatMessages(lang).get(key);
  if (text === undefined) throw new Error(`${lang} has no message ${key}`);
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** A string as a literal in a regular expression. */
export const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A message's words without its markup tags (<0>…</0>, <strong>), which a screen doesn't show. */
function withoutTags(text: string): string {
  return text
    .split('<')
    .map((part, i) => (i === 0 ? part : part.slice(part.indexOf('>') + 1)))
    .join('');
}

const patternCache = new Map<string, [string, string][]>();
/** Each message as a pattern matching what a screen shows for it (data in place of placeholders). */
function patterns(lang: string): [string, string][] {
  const cached = patternCache.get(lang);
  if (cached) return cached;
  const made = [...flatMessages(lang)]
    .map(([key, text]): [string, string] => {
      const plain = withoutTags(text).trim();
      const source = plain
        .split(/\{\{\w+\}\}/)
        .map(escape)
        .join('[\\s\\S]*?');
      return [key, source];
    })
    .filter(([, source]) => source.replace(/\[\\s\\S\]\*\?/g, '').length >= 2);
  patternCache.set(lang, made);
  return made;
}

export interface Misfit {
  readonly problem: string;
  readonly text: string;
}

/**
 * What doesn't fit on the page as it stands: wording cut off or running out of its box, a
 * button, tab, badge or segmented-control label wrapping onto a second line, a table heading
 * too wide for its column, and the page scrolling sideways. Only text that is a message (or a
 * message with data filled in) counts: riders' names and folder paths are data.
 */
export async function misfits(page: Page): Promise<Misfit[]> {
  return page.evaluate(() => {
    const out: { problem: string; text: string }[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      // Name the innermost box that sticks out, to find it.
      let widest = '';
      for (const el of document.querySelectorAll<HTMLElement>('main *')) {
        const r = el.getBoundingClientRect();
        if (r.right > root.clientWidth + 1 && el.checkVisibility())
          widest = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(
            el.innerText ?? ''
          ).slice(0, 30)}" ${Math.round(r.width)}px wide`;
      }
      out.push({
        problem: `the page scrolls sideways (${root.scrollWidth}px)${widest ? `: ${widest}` : ''}`,
        text: '',
      });
    }

    const LABELS = [
      'button',
      '[role="tab"]',
      '[role="menuitem"]',
      '[role="radio"]',
      '.mantine-SegmentedControl-label',
      '.mantine-Badge-root',
      '.mantine-Chip-label',
    ].join(',');
    const clips = (el: Element) => {
      const s = getComputedStyle(el);
      return s.overflowX !== 'visible';
    };
    const lineTops = (rects: DOMRect[]) => new Set(rects.map((r) => Math.round(r.top / 4))).size;

    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent?.trim() ?? '';
      const el = n.parentElement;
      if (!text || !el || !el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.closest('[data-may-wrap], .mantine-VisuallyHidden-root, script, style')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
      if (rects.length === 0) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue; // visually hidden

      // A label that should stay on one line.
      const label = el.closest(LABELS);
      if (label && lineTops(rects) > 1) out.push({ problem: 'label wraps onto two lines', text });

      // Cut off by the nearest box that clips, or past the window's edge. A box that scrolls
      // sideways on purpose (a wide results table) keeps its text in reach: not cut off.
      const right = Math.max(...rects.map((r) => r.right));
      const left = Math.min(...rects.map((r) => r.left));
      let clipper: Element | null = null;
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        if (clips(a)) {
          clipper = a;
          break;
        }
      }
      const scrolls = clipper && /auto|scroll/.test(getComputedStyle(clipper).overflowX);
      if (!clipper && (right > window.innerWidth + 1 || left < -1)) {
        out.push({ problem: 'runs off the window', text });
        continue;
      }
      let cut = false;
      if (clipper && !scrolls) {
        const r = clipper.getBoundingClientRect();
        if (right > r.right + 1 || left < r.left - 1) cut = true;
      }
      const s = getComputedStyle(el);
      if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) cut = true;
      if (s.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) cut = true;
      if (cut) {
        out.push({ problem: 'cut off', text });
        continue;
      }

      // Runs past its own box into what's beside it (a word too long to break).
      const block = el.closest('p, li, td, th, div, span, label, h1, h2, h3, h4, a, button') ?? el;
      const b = block.getBoundingClientRect();
      // Not when the box is itself the one that scrolls or clips: that was checked above.
      const ownBox = block !== clipper && !(clipper && block.contains(clipper));
      if (
        ownBox &&
        getComputedStyle(block).display !== 'inline' &&
        b.width > 0 &&
        right > b.right + 2
      )
        out.push({
          problem: block.tagName === 'TH' ? 'table heading overflows' : 'runs past its box',
          text,
        });
    }
    // A table that scrolls sideways inside its card hides columns behind the card's edge: the
    // page doesn't scroll, so the check above can't see it. A table wide by nature (one column
    // per section) is marked data-may-scroll.
    for (const table of document.querySelectorAll<HTMLElement>('table')) {
      if (!table.checkVisibility() || table.closest('[data-may-scroll]')) continue;
      for (let a = table.parentElement; a && a !== document.body; a = a.parentElement) {
        if (getComputedStyle(a).overflowX === 'visible') continue;
        if (a.scrollWidth > a.clientWidth + 1) {
          const heading = table.querySelector('th')?.innerText.trim() ?? '';
          out.push({
            problem: `a table scrolls sideways in its box (${a.scrollWidth}px in ${a.clientWidth}px; first heading "${heading}")`,
            text: '',
          });
        }
        break;
      }
    }
    for (const th of document.querySelectorAll<HTMLElement>('th')) {
      if (th.checkVisibility() && th.scrollWidth > th.clientWidth + 1)
        out.push({ problem: 'table heading overflows', text: th.innerText.trim() });
    }
    return out;
  });
}

/** The message keys a shown text could be, for the report. */
export function keysFor(lang: string, text: string): string[] {
  // The likeliest first: the message with the most fixed wording, the least filled in.
  const fixed = (source: string) => source.replace(/\[\\s\\S\]\*\?/g, '').length;
  return patterns(lang)
    .filter(([, source]) => new RegExp(`^${source}$`).test(text))
    .sort((a, b) => fixed(b[1]) - fixed(a[1]))
    .slice(0, 3)
    .map(([key]) => key);
}

/** Whether a shown text is (part of) a message rather than data. */
export function isWording(lang: string, text: string): boolean {
  return keysFor(lang, text).length > 0;
}

/** Collects what doesn't fit, screen by screen, at the laptop size and the narrowest window. */
export class FitReport {
  readonly lines: string[] = [];
  constructor(
    private readonly lang: string,
    private readonly window: Page,
  ) {}

  async check(
    screen: string,
    page: Page = this.window,
    sizes: readonly { width: number; height: number }[] = [LAPTOP, NARROW],
  ) {
    for (const size of sizes) {
      await page.setViewportSize(size);
      await settled(page);
      const seen = new Set<string>();
      for (const m of await misfits(page)) {
        if (m.text && !isWording(this.lang, m.text)) continue;
        const keys = m.text ? keysFor(this.lang, m.text) : [];
        const line = `${this.lang} · ${screen} · ${size.width}×${size.height}: ${m.problem}${
          m.text ? `: "${m.text.slice(0, 70)}" [${keys.join(', ')}]` : ''
        }`;
        if (!seen.has(line)) this.lines.push(line);
        seen.add(line);
      }
    }
    await page.setViewportSize(LAPTOP);
  }
}

/**
 * Wait until the page has laid itself out at its new size and every slide or fade has ended
 * (a panel sliding in would otherwise be measured half off the window).
 */
async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await frame();
    await frame();
    for (let i = 0; i < 20; i++) {
      const running = document.getAnimations();
      if (running.length === 0) break;
      await Promise.race([
        Promise.all(running.map((a) => a.finished.catch(() => undefined))),
        new Promise((done) => setTimeout(done, 100)),
      ]);
    }
    await frame();
  });
}
