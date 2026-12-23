import {
  COUNT_BACK_MARK,
  countBackRiders,
  creditWords,
  lineBackground,
  lineWords,
  qrMatrix,
  RESULTS_CREDIT_LOGO,
  RESULTS_CREDIT_NAME,
  RESULTS_CREDIT_URL,
  type ResultsTypes,
} from '@tscore/core';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import i18next, { coreT, switchLanguage } from '../i18n';
import type { LiveScores as LiveData } from '../../../shared/ipc';
import {
  firstPageOf,
  nextSpot,
  pageIndex,
  Rotation,
  columnScore,
  liveColumns,
  rowsThatFit,
  stepClass,
  type LiveColumn,
  type Spot,
} from './liveLogic';
import './live.css';
type ClassResults = ResultsTypes.ClassResults;
type Entry = ResultsTypes.Entry;

/** How often the page asks for fresh scores, and how long each class page stays up. */
const REFRESH_MS = 3_000;
const PAGE_MS = 12_000;

interface Page {
  readonly cls: ClassResults;
  readonly rows: readonly Entry[];
  readonly page: number;
  readonly pages: number;
}

function lapsDone(e: Entry): number {
  return (e.days ?? []).reduce((n, d) => n + d.laps.filter((l) => l.total !== null).length, 0);
}

/** No card in yet: no place or total to show. */
const notStarted = (e: Entry) =>
  e.status === 'finished' && e.competition_status !== 'non_competitive' && lapsDone(e) === 0;

/** A placing, or DNF. No Award and non-competitive riders say so beside their name instead. */
const place = (e: Entry) =>
  e.status === 'dnf' ? i18next.t('live.dnf') : e.position !== null ? String(e.position) : '';

/** "(Non Comp.)" or "(No Award)" beside the name (#415). */
const tag = (e: Entry) =>
  e.competition_status === 'non_competitive'
    ? i18next.t('live.ncTag')
    : e.competition_status === 'no_award'
      ? i18next.t('live.naTag')
      : '';

/** An earlier day this rider didn't finish (#416): its column says DNF, not a total. */
const dnfOn = (e: Entry, c: LiveColumn) =>
  c.lap === null && e.days?.some((d) => d.day === c.day && d.dnf === true) === true;

const columnName = (c: LiveColumn) =>
  c.lap === null
    ? i18next.t('live.dayCol', { day: c.day })
    : i18next.t('live.lapCol', { lap: c.lap });

const names = (e: Entry) => e.riders.map((r) => r.name).join(' / ');

/** NC riders: counts only, never a total (governing-body rule). */
const countWords = (e: Entry) =>
  e.counts
    ? Object.entries(e.counts)
        .filter(([, n]) => n > 0)
        .map(([v, n]) => `${n}×${v}`)
        .join('  ')
    : '';

function paginate(classes: readonly ClassResults[], perPage: number): Page[] {
  const pages: Page[] = [];
  for (const cls of classes) {
    const shown = cls.entries.filter((e) => e.status !== 'dns');
    if (shown.length === 0) continue;
    const count = Math.max(1, Math.ceil(shown.length / perPage));
    for (let i = 0; i < count; i++) {
      pages.push({
        cls,
        rows: shown.slice(i * perPage, (i + 1) * perPage),
        page: i + 1,
        pages: count,
      });
    }
  }
  return pages;
}

/**
 * The big screen: made to be read from across the room. Pages through the classes on a timer, and
 * refreshes as cards are saved. Provisional until results are final. The class tabs along the
 * bottom are its only controls (#159): a click (or tap) shows that class at once and restarts the
 * timer from there, and the rotation carries on. There's no pause, so nothing to forget to undo.
 */
export function LiveScores() {
  const [data, setData] = useState<LiveData | null>(null);
  const [noEvent, setNoEvent] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  // Rows per page, measured from the screen (#160). The first guess is corrected before it's seen.
  const [perPage, setPerPage] = useState(8);
  const [body, setBody] = useState<HTMLElement | null>(null);
  // The rotation and the keys read the latest pages and spot through refs, so the rotation timer
  // is never restarted by a refresh (every 3 s) or a resize: only by a pick, on purpose.
  const pagesRef = useRef<readonly Page[]>([]);
  const spotRef = useRef<Spot | null>(null);
  const rotation = useRef<Rotation | null>(null);
  /** Show a page now, and give it a full PAGE_MS before the rotation moves on. */
  const show = useCallback((to: Spot | null) => {
    if (!to) return;
    spotRef.current = to;
    setSpot(to);
    rotation.current?.restart();
  }, []);

  useEffect(() => {
    document.title = 'tScore live scores';
    let stop = false;
    const load = async () => {
      const r = await window.tscore.liveScores();
      if (stop || !r.ok) return;
      // Published words follow the event's results language (#310), whatever the desk shows.
      if (r.value) await switchLanguage(r.value.language);
      setNoEvent(r.value === null);
      setData(r.value);
    };
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    // F11 toggles full screen; ← / → show the previous / next class. Esc does nothing: it's too
    // easy to hit by accident, so the big screen closes only from the desk (Close live scores) or
    // its window's ✕.
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        void window.tscore.toggleLiveFullScreen();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        show(stepClass(pagesRef.current, spotRef.current, e.key === 'ArrowRight' ? 1 : -1));
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      stop = true;
      clearInterval(timer);
      window.removeEventListener('keydown', keys);
    };
  }, [show]);

  const pages = useMemo(
    () => (data ? paginate(data.results.classes, perPage) : []),
    [data, perPage],
  );

  useLayoutEffect(() => {
    pagesRef.current = pages;
    spotRef.current = spot;
  });

  // Fit the page to the screen (#160): measure the room the header, class title, table header and
  // bottom bar really leave, and the height of a row, and put as many rows on a page as fit.
  // Measured when the page area appears and whenever it changes size: the window resized or
  // moved to a screen with other display scaling, or the bottom bar's contents changed (tabs
  // wrapping, logos loading). Rows are one line each, so a row's height doesn't depend on who's
  // in it, and the page area's size doesn't depend on how many rows there are: it settles at once.
  useEffect(() => {
    if (!body) return;
    const fit = () => {
      const head = body.querySelector('thead');
      const rows = body.querySelectorAll('tbody tr');
      const first = rows[0];
      const last = rows[rows.length - 1];
      if (!head || !first || !last) return;
      const gap = parseFloat(getComputedStyle(body).paddingBottom) || 0;
      const room = body.getBoundingClientRect().bottom - gap - head.getBoundingClientRect().bottom;
      const row =
        (last.getBoundingClientRect().bottom - first.getBoundingClientRect().top) / rows.length;
      setPerPage(rowsThatFit({ room, row }));
    };
    const watch = new ResizeObserver(fit);
    watch.observe(body);
    return () => watch.disconnect();
  }, [body]);

  useEffect(() => {
    const r = new Rotation(PAGE_MS, () => {
      const next = nextSpot(pagesRef.current, spotRef.current);
      spotRef.current = next;
      setSpot(next);
    });
    rotation.current = r;
    r.restart();
    return () => r.stop();
  }, []);

  if (noEvent || !data) {
    return (
      <main className="live" onDoubleClick={fullScreen}>
        <FullScreenHint />
        <h1 className="live-event">{noEvent ? i18next.t('live.title') : ''}</h1>
        {noEvent && <p className="live-wait">{i18next.t('live.waiting')}</p>}
      </main>
    );
  }

  const { results, missingCards, message, logos } = data;
  const current = pages[pageIndex(pages, spot)];
  const columns = current ? liveColumns(current.cls) : [];
  const ruled = (c: LiveColumn, base: string) => (c.rule ? `${base} live-rule` : base);
  const final = results.status === 'final';
  // Count-backs (#417): marked once every rider in the tie is in, final or not.
  const countBack = current ? countBackRiders(current.cls) : new Set<number>();
  const markOnPage = current?.rows.some((e) => countBack.has(e.number)) === true;
  return (
    <main className="live" onDoubleClick={fullScreen}>
      <FullScreenHint />
      <header className="live-head">
        <div className="live-title">
          {logos.club && <img className="live-logo live-club-logo" src={logos.club} alt="" />}
          {logos.event && <img className="live-logo" src={logos.event} alt="" />}
          <h1 className="live-event">{results.event.name}</h1>
        </div>
        <p className={final ? 'live-status live-final' : 'live-status live-provisional'}>
          {final
            ? results.revision > 1
              ? i18next.t('live.finalRevision', { revision: results.revision })
              : i18next.t('live.final')
            : missingCards
              ? i18next.t('live.toCome', { count: missingCards })
              : i18next.t('live.provisional')}
        </p>
      </header>
      {current && (
        <section className="live-body" ref={setBody} aria-label={current.cls.name}>
          <h2 className="live-class">
            {current.cls.line && (
              <span
                className="live-line"
                aria-hidden="true"
                style={{ background: lineBackground(current.cls.line) }}
              />
            )}
            {current.cls.name}
            {current.cls.line && (
              <span className="live-page"> · {lineWords(current.cls.line, coreT)}</span>
            )}
            {current.pages > 1 && (
              <span className="live-page">
                {i18next.t('live.page', { page: current.page, pages: current.pages })}
              </span>
            )}
            {markOnPage && (
              <span className="live-page">
                {i18next.t('live.countBack', { mark: COUNT_BACK_MARK })}
              </span>
            )}
          </h2>
          <table className="live-table">
            <thead>
              <tr>
                <th scope="col">{i18next.t('live.pos')}</th>
                <th scope="col">{i18next.t('live.number')}</th>
                <th scope="col">{i18next.t('live.rider')}</th>
                {columns.map((c) => (
                  <th key={`${c.day}:${c.lap ?? 'day'}`} scope="col" className={ruled(c, 'num')}>
                    {columnName(c)}
                  </th>
                ))}
                <th scope="col" className="num">
                  {i18next.t('live.total')}
                </th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((e) => {
                const nc = e.competition_status === 'non_competitive';
                const blank = notStarted(e);
                return (
                  <tr key={e.number}>
                    <td className="num">
                      {blank ? '' : place(e)}
                      {countBack.has(e.number) && COUNT_BACK_MARK}
                    </td>
                    <td className="num">{e.number}</td>
                    <td className="live-name">
                      <div className="live-name-line">
                        <span className="live-name-text">{names(e)}</span>
                        {tag(e) && <span className="live-tag">{tag(e)}</span>}
                      </div>
                    </td>
                    {nc ? (
                      // NC: counts only, never lap scores or a total (governing-body rule).
                      <td colSpan={Math.max(1, columns.length)}>{countWords(e)}</td>
                    ) : (
                      columns.map((c) => (
                        <td key={`${c.day}:${c.lap ?? 'day'}`} className={ruled(c, 'num')}>
                          {dnfOn(e, c) ? i18next.t('live.dnf') : (columnScore(e, c) ?? '')}
                        </td>
                      ))
                    )}
                    <td className="num live-total">{nc || blank ? '' : (e.total ?? '')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {/* Nothing to show yet: keep the bottom bar at the bottom. */}
      {!current && <div className="live-body" />}
      {message !== null && (
        <p className="live-message" role="status">
          <Speaker />
          <span>{message}</span>
        </p>
      )}
      <footer className="live-foot">
        <div className="live-tabs" role="group" aria-label={i18next.t('live.classes')}>
          {results.classes
            .filter((c) => pages.some((p) => p.cls === c))
            .map((c) => {
              const on = c.name === current?.cls.name;
              return (
                // The public display has its own stylesheet (live.css), sized for a TV across a tent.
                // eslint-disable-next-line no-restricted-syntax
                <button
                  key={c.name}
                  type="button"
                  className={on ? 'live-tab live-tab-on' : 'live-tab'}
                  aria-current={on ? 'true' : undefined}
                  onClick={() => show(firstPageOf(pages, c.name))}
                >
                  {c.name}
                </button>
              );
            })}
        </div>
        {logos.sponsors.length > 0 && (
          <div className="live-sponsors" aria-label={i18next.t('live.sponsors')}>
            {logos.sponsors.map((uri, i) => (
              <img key={i} className="live-sponsor" src={uri} alt="" />
            ))}
          </div>
        )}
        <Credit />
      </footer>
    </main>
  );
}

/** How long the full-screen hint stays after the window opens or the mouse last moved (#239). */
export const HINT_MS = 5000;

/**
 * The full-screen hint (#239): shown when the big screen opens and whenever the mouse moves over
 * it, then fading after a few seconds, so it isn't on the TV during the event. It keeps its own
 * state, so a mouse move redraws only the hint, never the results.
 */
function FullScreenHint() {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    let timer = setTimeout(() => setShown(false), HINT_MS);
    const wake = () => {
      setShown(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShown(false), HINT_MS);
    };
    window.addEventListener('mousemove', wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', wake);
    };
  }, []);
  return (
    <p className={shown ? 'live-hint' : 'live-hint live-hint-hidden'} role="note">
      {i18next.t('live.hint')}
    </p>
  );
}

/**
 * Double-click toggles full screen, except on a class tab: two quick clicks on a tab are two
 * picks of a class, not a request for full screen.
 */
function fullScreen(e: MouseEvent) {
  if (e.target instanceof Element && e.target.closest('.live-tab')) return;
  void window.tscore.toggleLiveFullScreen();
}

/** A loudspeaker, for the desk's message (#567). */
function Speaker() {
  return (
    <svg className="live-message-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10v4h4l5 4V6l-5 4z" />
      <path d="M16 9a4.2 4.2 0 0 1 0 6" />
      <path d="M18.5 6.5a7.8 7.8 0 0 1 0 11" />
    </svg>
  );
}

/** The link to tScore as a QR code: nobody can click the big screen, but a phone can scan it. */
const CREDIT_QR = qrMatrix(RESULTS_CREDIT_URL);

/** "Results brought to you by tScore" (#110): small, in the corner, always shown. */
function Credit() {
  const size = CREDIT_QR.length;
  return (
    <div className="live-credit">
      <span>{creditWords(coreT).by}</span>
      <img className="live-credit-logo" src={RESULTS_CREDIT_LOGO} alt={RESULTS_CREDIT_NAME} />
      <svg
        className="live-credit-qr"
        viewBox={`-2 -2 ${size + 4} ${size + 4}`}
        role="img"
        aria-label={RESULTS_CREDIT_URL}
      >
        <rect x={-2} y={-2} width={size + 4} height={size + 4} fill="#ffffff" />
        <path
          fill="#000000"
          d={CREDIT_QR.flatMap((row, y) =>
            row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : [])),
          ).join('')}
        />
      </svg>
    </div>
  );
}
