import {
  ActionIcon,
  Group,
  Kbd,
  Mark,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { isMac } from '../i18n';
import { guideFor } from './guide';
import { useHelp } from './Help';
import {
  findIn,
  findTerms,
  indexGuide,
  MOST_HITS,
  queryWords,
  searchGuide,
  type SearchHit,
} from './search';

/** CSS highlight names (`::highlight(…)` in help.css). */
const FOUND = 'help-found';
const CURRENT = 'help-found-current';

export interface HelpSearchHandle {
  /** Put the cursor in the search box (Ctrl+F). */
  focus(): void;
  /** Clear the search; false if there was nothing to clear (so Esc closes help). */
  clear(): boolean;
}

/**
 * The help panel's search (#349): a box that lists the guide's pages and headings holding the
 * words typed, and highlights them on the open page, Enter and Shift+Enter stepping through.
 */
export const HelpSearch = forwardRef<
  HelpSearchHandle,
  { scroller: RefObject<HTMLDivElement | null>; page: string }
>(function HelpSearch({ scroller, page }, ref) {
  const { t, i18n } = useTranslation();
  const help = useHelp();
  const input = useRef<HTMLInputElement>(null);
  const guide = guideFor(i18n.language);
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const sections = useMemo(() => indexGuide(guide), [guide]);
  const hits = useMemo(() => searchGuide(sections, query), [sections, query]);
  const searching = queryWords(query).length > 0;

  // Hits on the open page, highlighted without changing the page itself.
  const ranges = useRef<Range[]>([]);
  const [found, setFound] = useState(0);
  // The hit stepped to: -1 until Enter or an arrow is pressed.
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    const box = scroller.current;
    const registry = typeof CSS !== 'undefined' ? CSS.highlights : undefined;
    ranges.current = box && searching ? rangesFor(box, query) : [];
    setFound(ranges.current.length);
    setCurrent(-1);
    if (!registry) return;
    if (ranges.current.length) registry.set(FOUND, new Highlight(...ranges.current));
    else registry.delete(FOUND);
    registry.delete(CURRENT);
  }, [scroller, page, query, searching]);
  useEffect(
    () => () => {
      CSS.highlights?.delete(FOUND);
      CSS.highlights?.delete(CURRENT);
    },
    [],
  );

  /** Move to the next (or previous) hit on the page and bring it into view. */
  const step = (by: 1 | -1) => {
    const all = ranges.current;
    if (!all.length) return;
    const next =
      current < 0 ? (by === 1 ? 0 : all.length - 1) : (current + by + all.length) % all.length;
    setCurrent(next);
    const range = all[next];
    if (!range) return;
    CSS.highlights?.set(CURRENT, new Highlight(range));
    range.startContainer.parentElement?.scrollIntoView({ block: 'center' });
    setListOpen(false);
  };

  const open = (hit: SearchHit) => {
    setListOpen(false);
    help.show({ page: hit.page, ...(hit.anchor && { anchor: hit.anchor }) });
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      input.current?.focus();
      input.current?.select();
      if (searching) setListOpen(true);
    },
    clear: () => {
      if (!query) return false;
      setQuery('');
      setListOpen(false);
      input.current?.focus();
      return true;
    },
  }));

  const keys = t(isMac ? 'help.searchKeyMac' : 'help.searchKey');
  return (
    <Stack gap={4} px="xs" py={6} className="help-search">
      <Group gap={4} wrap="nowrap">
        <TextInput
          ref={input}
          flex={1}
          size="sm"
          value={query}
          placeholder={t('help.searchPlaceholder')}
          aria-label={t('help.search')}
          aria-keyshortcuts={isMac ? 'Meta+F' : 'Control+F'}
          rightSection={!query && <Kbd size="xs">{keys}</Kbd>}
          rightSectionWidth={query ? undefined : 64}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setListOpen(true);
          }}
          onFocus={() => searching && setListOpen(true)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            // Nothing on this page: Enter opens the best result instead.
            const best = hits[0];
            if (!found && best) open(best);
            else step(e.shiftKey ? -1 : 1);
          }}
        />
        {searching && (
          <>
            <Text size="sm" c="dimmed" role="status" style={{ whiteSpace: 'nowrap' }}>
              {!found
                ? t('help.noneOnPage')
                : current < 0
                  ? t('help.foundOnPage', { count: found })
                  : t('help.onPage', { current: current + 1, count: found })}
            </Text>
            <ActionIcon
              variant="subtle"
              color="dark"
              disabled={!found}
              onClick={() => step(-1)}
              aria-label={t('help.previousHit')}
            >
              ↑
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="dark"
              disabled={!found}
              onClick={() => step(1)}
              aria-label={t('help.nextHit')}
            >
              ↓
            </ActionIcon>
          </>
        )}
      </Group>
      {searching && listOpen && (
        <nav aria-label={t('help.results')} className="help-results">
          <Text size="xs" c="dimmed" mb={4}>
            {!hits.length
              ? t('help.noResults')
              : hits.length > MOST_HITS
                ? t('help.resultCountMore', { count: hits.length, shown: MOST_HITS })
                : t('help.resultCount', { count: hits.length })}
          </Text>
          {hits.slice(0, MOST_HITS).map((hit) => (
            <UnstyledButton
              key={`${hit.page}#${hit.anchor ?? ''}`}
              className="help-result"
              onClick={() => open(hit)}
            >
              <Text size="sm" fw={600}>
                {hit.heading === hit.pageTitle
                  ? hit.pageTitle
                  : t('help.resultHeading', { page: hit.pageTitle, heading: hit.heading })}
              </Text>
              {hit.snippet.match || hit.snippet.after ? (
                <Text size="xs" c="dimmed">
                  {hit.snippet.before}
                  <Mark>{hit.snippet.match}</Mark>
                  {hit.snippet.after}
                </Text>
              ) : null}
            </UnstyledButton>
          ))}
        </nav>
      )}
    </Stack>
  );
});

/** Ranges over the text on the page where the query is found. */
function rangesFor(box: HTMLElement, query: string): Range[] {
  const terms = findTerms(box.textContent ?? '', query);
  if (!terms.length) return [];
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const { start, end } of findIn(node.textContent ?? '', terms)) {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      ranges.push(range);
    }
  }
  return ranges;
}
