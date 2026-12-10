/**
 * Adding the classes an entry list brings to the event (#378): each new class goes in results
 * order among the event's classes, rides what the event's other classes ride, and takes the
 * catalogue's settings (junior, not scored).
 */
import type { Class, ClassDay, EventSetup } from '../generated/event-setup.js';
import { STARTER_LAPS, STARTER_SECTIONS } from '../setup-defaults.js';
import { classDefaults, commonClasses, compareClassNames } from './catalogue.js';

/** A class to add, as the import plan gives it. */
export interface NewClass {
  readonly name: string;
  /** Entry-list names that mean this class but don't tidy to it (the desk renamed it). */
  readonly aliases?: readonly string[];
}

/** What a scored class rides each day: what most of the event's scored classes ride. */
function usualDays(setup: EventSetup): Record<string, ClassDay> {
  const days: Record<string, ClassDay> = {};
  for (const d of setup.days) {
    const day = String(d.day);
    const seen = new Map<string, { n: number; v: ClassDay }>();
    for (const c of setup.classes) {
      const v = c.days[day];
      if (c.scored === false || !v || v.laps === 0) continue;
      const k = `${v.sections}/${v.laps}/${v.session ?? 'full'}`;
      seen.set(k, { n: (seen.get(k)?.n ?? 0) + 1, v });
    }
    const best = [...seen.values()].sort((a, b) => b.n - a.n)[0];
    days[day] = best ? { ...best.v } : { sections: STARTER_SECTIONS, laps: STARTER_LAPS };
  }
  return days;
}

/**
 * The setup with these classes added. Each goes before the first class the catalogue puts
 * after it, so the club's own order is kept; classes are renumbered only when there's no room
 * between two orders. A name the event already has is skipped.
 */
export function withNewClasses(setup: EventSetup, added: readonly NewClass[]): EventSetup {
  const have = new Set(setup.classes.map((c) => c.name.toLowerCase()));
  const fresh = added.filter((a) => !have.has(a.name.toLowerCase()));
  if (fresh.length === 0) return setup;
  const usual = usualDays(setup);
  const list: { c: Class; isNew: boolean }[] = [...setup.classes]
    .sort((a, b) => (a.order ?? 9000) - (b.order ?? 9000))
    .map((c) => ({ c, isNew: false }));
  for (const a of [...fresh].sort((x, y) => compareClassNames(x.name, y.name))) {
    const defaults = classDefaults(a.name);
    const unscored = defaults.scored === false;
    const c: Class = {
      name: a.name,
      ...(a.aliases && a.aliases.length > 0 && { aliases: [...a.aliases] }),
      ...(unscored && { scored: false }),
      ...(defaults.junior && { junior: true }),
      days: Object.fromEntries(
        Object.entries(usual).map(([d, v]) => [d, unscored ? { sections: 0, laps: 0 } : v]),
      ),
    };
    const at = list.findIndex((x) => compareClassNames(x.c.name, a.name) > 0);
    list.splice(at === -1 ? list.length : at, 0, { c, isNew: true });
  }
  // Orders: keep the existing ones, fitting new classes between; renumber if they don't fit.
  const orders: number[] = [];
  let ok = true;
  for (let i = 0; i < list.length && ok; i++) {
    const x = list[i];
    if (!x) continue;
    const prev = orders[i - 1] ?? 0;
    if (!x.isNew) {
      const o = x.c.order ?? 9000;
      if (o <= prev && i > 0) ok = false;
      orders.push(o);
      continue;
    }
    const nextOld = list.slice(i + 1).find((y) => !y.isNew);
    if (!nextOld) {
      orders.push(prev + 10);
      continue;
    }
    const next = nextOld.c.order ?? 9000;
    const newBefore = list.slice(i + 1, list.indexOf(nextOld)).length;
    const step = Math.floor((next - prev) / (newBefore + 2));
    if (step < 1) ok = false;
    orders.push(prev + Math.max(step, 1));
  }
  return {
    ...setup,
    classes: list.map((x, i) => ({
      ...x.c,
      order: ok ? (orders[i] ?? (i + 1) * 10) : (i + 1) * 10,
    })),
  };
}

/**
 * The setup with the catalogue's usual classes added (#380): the ones most events run, so a club
 * entering classes by hand starts from them rather than a blank list.
 */
export function withUsualClasses(setup: EventSetup): EventSetup {
  return withNewClasses(
    setup,
    commonClasses().map((c) => ({ name: c.name })),
  );
}
