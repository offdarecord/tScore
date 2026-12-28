/**
 * Series points (issue #14) in the main process. A series is a small file listing its rounds
 * (event folders) and rules; each round is read from its event file, read-only. Only rounds
 * whose results are final count.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import log from 'electron-log/main';
import {
  checkClassMerge,
  computeSeries,
  DEFAULT_SERIES_POINTS,
  pairKey,
  seriesClassNames,
  seriesCsv,
  seriesHtml,
  type SeriesRiderAnswer,
  type SeriesRules,
} from '@tscore/core';
import {
  deleteSeries,
  listSeries,
  readSeriesRound,
  saveSeries,
  SERIES_FORMAT,
  StoreError,
  type SeriesRoundInfo,
  type SeriesSetup,
} from '@tscore/store';
import { app, dialog, type BrowserWindow } from 'electron';
import type { SeriesChange, SeriesSummary, SeriesView } from '../shared/ipc';
import { pdfOf, rememberExport } from './results';
import { coreT, pageDateLocale, pageLanguage, t } from './i18n';

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(pageDateLocale(), {
    day: 'numeric',
    month: 'short',
  });

/** Rounds by date (undated last, in the order added). */
function orderedRounds(setup: SeriesSetup): SeriesRoundInfo[] {
  return setup.rounds
    .map(readSeriesRound)
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (a.r.date ?? '9999').localeCompare(b.r.date ?? '9999') || a.i - b.i)
    .map(({ r }) => r);
}

function stateWords(r: SeriesRoundInfo): string {
  if (r.state === 'provisional') return t('series.stateProvisional');
  if (r.state === 'reopened') return t('series.stateReopened');
  if (r.state === 'missing') return t('series.stateMissing');
  if (r.state === 'unreadable') return t('series.stateUnreadable');
  return '';
}

function build(setup: SeriesSetup, juniorInitials: boolean) {
  const rounds = orderedRounds(setup);
  // Licence numbers go in only to match riders across rounds (#125); they never come out.
  const final = rounds.flatMap((r, i) =>
    r.results
      ? [{ round: i + 1, results: r.results, ...(r.licences && { licences: r.licences }) }]
      : [],
  );
  const tally = computeSeries(
    final,
    setup.rules,
    {
      ...(juniorInitials && {
        juniorSurnameInitialClasses: [...new Set(rounds.flatMap((r) => r.juniorClasses))],
      }),
    },
    setup.classMap,
    setup.riders,
  );
  // The tally has a column per counted round; label them with their round number.
  const labels = rounds.flatMap((r, i) =>
    r.results
      ? [
          r.date
            ? t('series.roundLabelDate', { round: i + 1, date: shortDate(r.date) })
            : t('series.roundLabel', { round: i + 1 }),
        ]
      : [],
  );
  const notCounted = rounds
    .map((r, i) =>
      r.state === 'final'
        ? ''
        : t('series.notCountedRound', {
            round: i + 1,
            name: r.name || r.folder,
            state: stateWords(r),
          }),
    )
    .filter(Boolean);
  return { rounds, final, tally, labels, notCounted, clubLogo: seriesClubLogo(rounds) };
}

/**
 * The club logo for the series PDF (#111): only when every round that names a club names the
 * same one (a championship across clubs shows none), from the latest round that has it.
 */
function seriesClubLogo(rounds: readonly SeriesRoundInfo[]): string | undefined {
  const clubs = new Set(
    rounds.flatMap((r) => (r.club ? [r.club.trim().replace(/\s+/g, ' ').toLowerCase()] : [])),
  );
  if (clubs.size !== 1) return undefined;
  return rounds.toReversed().find((r) => r.clubLogo)?.clubLogo;
}

export function seriesSummaries(eventsDir: string): SeriesSummary[] {
  return listSeries(eventsDir).map(({ file, setup }) => ({
    file,
    name: setup.name,
    rounds: setup.rounds.length,
  }));
}

export function seriesView(eventsDir: string, file: string): SeriesView {
  const found = listSeries(eventsDir).find((s) => s.file === file);
  if (!found)
    throw new StoreError('APP_NO_SERIES', "That series isn't on this laptop any more.", {
      key: 'errors.APP_NO_SERIES',
    });
  const { rounds, final, tally, labels, notCounted } = build(found.setup, false);
  const map = found.setup.classMap ?? {};
  return {
    file,
    name: found.setup.name,
    rules: found.setup.rules,
    rounds: rounds.map((r, i) => ({
      round: i + 1,
      folder: r.folder,
      name: r.name,
      code: r.code,
      ...(r.date !== undefined && { date: r.date }),
      state: r.state,
      ...(r.revision !== undefined && { revision: r.revision }),
    })),
    roundLabels: labels,
    tally,
    notCounted,
    classes: seriesClassNames(final).map((c) => {
      const countsAs = map[c.name];
      const refused = tally.refusedMerges.find((m) => m.from === c.name);
      return {
        ...c,
        ...(countsAs !== undefined && { countsAs }),
        ...(refused && { refusedRound: refused.round }),
      };
    }),
  };
}

/**
 * The class map with `from` counted as `to` (#383), or as itself again when `to` is null.
 * Refused, with the round, when a counted round ran both classes: that round would have two
 * winners. Only the series file changes, never the rounds.
 */
function withCountAs(setup: SeriesSetup, from: string, to: string | null) {
  const rest = Object.fromEntries(Object.entries(setup.classMap ?? {}).filter(([k]) => k !== from));
  if (to === null || to === from) return rest;
  const { final } = build(setup, false);
  const clash = checkClassMerge(final, rest, from, to);
  if (clash)
    throw new StoreError(
      'APP_SERIES_CLASS_CLASH',
      `Round ${clash.round} ran both ${clash.classes[0]} and ${clash.classes[1]}: their places can't be combined.`,
      {
        key: 'errors.APP_SERIES_CLASS_CLASH',
        values: { round: clash.round, a: clash.classes[0], b: clash.classes[1] },
      },
    );
  return { ...rest, [from]: to };
}

/**
 * The answers with one pair's answer set (#126), or taken back when `same` is null. One answer
 * per pair: a new answer replaces the old. Only the series file changes, never the rounds.
 */
function withRiderAnswer(
  setup: SeriesSetup,
  change: NonNullable<SeriesChange['rider']>,
): readonly SeriesRiderAnswer[] {
  const riders = pairKey(change.riders[0], change.riders[1]);
  const rest = (setup.riders ?? []).filter(
    (a) => !(a.class === change.class && a.riders[0] === riders[0] && a.riders[1] === riders[1]),
  );
  // Numbers and counts only in the log: the keys are riders' names.
  log.info('series rider answer', {
    same: change.same,
    answers: rest.length + (change.same === null ? 0 : 1),
  });
  return change.same === null
    ? rest
    : [...rest, { class: change.class, riders, same: change.same }];
}

export function newSeries(eventsDir: string, name: string): string {
  const rules: SeriesRules = { points: DEFAULT_SERIES_POINTS, ties: 'share' };
  const file = saveSeries(eventsDir, { schema: SERIES_FORMAT, name, rounds: [], rules });
  log.info('series made');
  return file;
}

function setupOf(eventsDir: string, file: string): SeriesSetup {
  const found = listSeries(eventsDir).find((s) => s.file === file);
  if (!found)
    throw new StoreError('APP_NO_SERIES', "That series isn't on this laptop any more.", {
      key: 'errors.APP_NO_SERIES',
    });
  return found.setup;
}

export function updateSeries(eventsDir: string, file: string, change: SeriesChange): void {
  const setup = setupOf(eventsDir, file);
  const rounds = setup.rounds.filter((f) => f !== change.removeRound);
  if (change.addRound && !rounds.includes(change.addRound)) rounds.push(change.addRound);
  const { classMap, riders: answers, ...rest } = setup;
  const map = change.countAs
    ? withCountAs(setup, change.countAs.from, change.countAs.to)
    : (classMap ?? {});
  const riders = change.rider ? withRiderAnswer(setup, change.rider) : (answers ?? []);
  saveSeries(
    eventsDir,
    {
      ...rest,
      ...(change.name !== undefined && { name: change.name }),
      ...(change.rules && { rules: change.rules }),
      rounds,
      ...(Object.keys(map).length > 0 && { classMap: map }),
      ...(riders.length > 0 && { riders }),
    },
    file,
  );
  // What changed and how many rounds there are, never their names or answers (#604).
  log.info('series changed', { fields: Object.keys(change), rounds: rounds.length });
}

export function removeSeries(eventsDir: string, file: string): void {
  deleteSeries(eventsDir, file);
  log.info('series deleted');
}

export async function exportSeries(
  eventsDir: string,
  file: string,
  kind: 'pdf' | 'csv',
  juniorInitials: boolean,
  win: BrowserWindow | null,
): Promise<string | null> {
  const setup = setupOf(eventsDir, file);
  const options: Electron.SaveDialogOptions = {
    title: kind === 'pdf' ? t('dialog.seriesPdf') : t('dialog.seriesCsv'),
    defaultPath: join(
      app.getPath('documents'),
      `${setup.name.replace(/[<>:"/\\|?*]/g, '')} points.${kind}`,
    ),
    filters:
      kind === 'pdf'
        ? [{ name: t('dialog.pdf'), extensions: ['pdf'] }]
        : [{ name: t('dialog.csv'), extensions: ['csv'] }],
  };
  const picked = win
    ? await dialog.showSaveDialog(win, options)
    : await dialog.showSaveDialog(options);
  if (picked.canceled || !picked.filePath) return null;
  const { tally, labels, notCounted, clubLogo } = build(setup, juniorInitials);
  const opts = {
    name: setup.name,
    roundLabels: labels,
    rules: setup.rules,
    footer: t('dialog.produced', {
      version: app.getVersion(),
      when: new Date().toLocaleString(pageDateLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    }),
    ...(notCounted.length && {
      notCounted: t('series.notCountedYet', { rounds: notCounted.join('; ') }),
    }),
    t: coreT,
    lang: pageLanguage(),
    ...(clubLogo && { clubLogo }),
  };
  if (kind === 'csv') writeFileSync(picked.filePath, seriesCsv(tally, opts), 'utf8');
  else writeFileSync(picked.filePath, await pdfOf(seriesHtml(tally, opts)));
  rememberExport(picked.filePath);
  log.info('series points saved', { kind, rounds: labels.length, juniorInitials });
  return picked.filePath;
}
