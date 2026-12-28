import { Box, Button, Group, Stack, Table, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listOf } from '../format';
import {
  classNumber,
  differences,
  numberForAll,
  numbersOf,
  ridingOnDay,
  usualNumber,
  withNumbers,
  type ClassNumber,
  type ClassNumbers,
} from './allClasses';
import type { Draft, DraftClass } from './draft';

/** More names than this are counted instead: the boxes themselves are highlighted. */
const MAX_NAMES = 4;
const MAX_LINES = 2;

interface NumberBox {
  readonly day: number;
  readonly field: ClassNumber;
}

interface Props {
  readonly draft: Draft;
  readonly onChange: (classes: DraftClass[]) => void;
  /** How many columns come after the sections and laps: what happened is said there. */
  readonly columnsAfter: number;
}

/**
 * The first row of the classes: a number typed here goes into every class, and any class can then
 * be changed in its own row. Says what was set, with Undo, and then which classes differ.
 */
export function AllClassesRow({ draft, onChange, columnsAfter }: Props) {
  const { t } = useTranslation();
  // The box being typed in; otherwise a box shows what most classes have.
  const [typing, setTyping] = useState<(NumberBox & { readonly text: string }) | null>(null);
  // The last box changed, and what the classes had before it was.
  const [last, setLast] = useState<
    (NumberBox & { readonly before: ClassNumbers; readonly usual: number | null }) | null
  >(null);

  const isTyping = (b: NumberBox) => typing?.day === b.day && typing.field === b.field;

  function type(box: NumberBox, text: string) {
    // One go at a box is one change to undo, however many digits it took.
    if (!isTyping(box) || !last) {
      setLast({
        ...box,
        before: numbersOf(draft, box.day, box.field),
        usual: usualNumber(draft, box.day, box.field),
      });
    }
    setTyping({ ...box, text });
    const n = numberForAll(text);
    if (n === null) return;
    const all = ridingOnDay(draft, box.day).map((c) => [c.key, String(n)] as const);
    onChange(withNumbers(draft, box.day, box.field, new Map(all)));
  }

  const names = (classes: readonly DraftClass[]) =>
    listOf(
      classes.map((c) => c.name.trim() || t('setup.classN', { n: draft.classes.indexOf(c) + 1 })),
    );
  const what = (field: ClassNumber, count: number, day: number | null) =>
    t(field === 'laps' ? 'setup.lapsCount' : 'setup.sectionsCount', { count }) +
    (day !== null && draft.days.length > 1 ? t('setup.onDay', { day: day + 1 }) : '');

  /** "All 8 classes set to 5 laps, including Trial 1 and Juniors.", while it's still true. */
  function whatWasSet(): string | null {
    if (!last) return null;
    const { day, field, before, usual } = last;
    const riding = ridingOnDay(draft, day);
    const n = usualNumber(draft, day, field);
    if (n === null || riding.some((c) => classNumber(c, day, field) !== n)) return null;
    if (riding.every((c) => numberForAll(before.get(c.key) ?? '') === n)) return null;
    const replaced = riding.filter((c) => {
      const had = numberForAll(before.get(c.key) ?? '');
      return had !== null && had !== usual && had !== n;
    });
    const including =
      replaced.length === 0
        ? ''
        : replaced.length > MAX_NAMES
          ? t('setup.allIncludingCount', { count: replaced.length })
          : t('setup.allIncluding', { names: names(replaced) });
    return t(riding.length === draft.classes.length ? 'setup.allSet' : 'setup.allSetRiding', {
      count: riding.length,
      what: what(field, n, day),
      including,
    });
  }

  function whatDiffers(): string[] {
    const found = differences(draft);
    if (found.length <= MAX_LINES && found.every((d) => d.classes.length <= MAX_NAMES))
      return found.map((d) =>
        t('setup.differs', { names: names(d.classes), what: what(d.field, d.value, d.day) }),
      );
    const count = new Set(found.flatMap((d) => d.classes.map((c) => c.key))).size;
    return [t('setup.differCount', { count })];
  }

  const wrong = typing !== null && typing.text.trim() !== '' && numberForAll(typing.text) === null;
  const set = wrong ? null : whatWasSet();
  const differ = whatDiffers();

  return (
    <Table.Tr bg="var(--mantine-color-default-hover)">
      <Table.Th scope="row">{t('setup.allClasses')}</Table.Th>
      {draft.days.flatMap((_, day) =>
        (['sections', 'laps'] as const).map((field) => {
          const box = { day, field };
          const usual = usualNumber(draft, day, field);
          return (
            <Table.Td key={`${field}${day}`}>
              <TextInput
                inputMode="numeric"
                aria-label={t(field === 'laps' ? 'setup.lapsFor' : 'setup.sectionsFor', {
                  label: t('setup.allClasses'),
                  on: draft.days.length > 1 ? t('setup.onDay', { day: day + 1 }) : '',
                })}
                disabled={ridingOnDay(draft, day).length === 0}
                value={isTyping(box) && typing ? typing.text : String(usual ?? '')}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => type(box, e.currentTarget.value)}
                onKeyDown={(e) => {
                  // Enter sets the number showing, for when only some classes differ from it.
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  type(box, e.currentTarget.value);
                }}
                onBlur={() => setTyping(null)}
                error={wrong && isTyping(box)}
                fw={700}
                w={field === 'laps' ? 60 : 64}
              />
            </Table.Td>
          );
        }),
      )}
      <Table.Td colSpan={columnsAfter}>
        {/* The words fit the columns, never widen them: the boxes stay put while typing. */}
        <Box style={{ contain: 'inline-size' }}>
          <Group gap="sm" wrap="nowrap" aria-live="polite">
            {wrong && <Text size="sm">{t('setup.allNumber')}</Text>}
            {set && <Text size="sm">{set}</Text>}
            {set && last && (
              <Button
                variant="default"
                size="xs"
                flex="none"
                onClick={() => {
                  onChange(withNumbers(draft, last.day, last.field, last.before));
                  setLast(null);
                }}
              >
                {t('setup.allUndo')}
              </Button>
            )}
          </Group>
          {!wrong && !set && (
            <Stack gap={0}>
              {(differ.length > 0 ? differ : [t('setup.allHint')]).map((line) => (
                <Text key={line} size="sm">
                  {line}
                </Text>
              ))}
            </Stack>
          )}
        </Box>
      </Table.Td>
    </Table.Tr>
  );
}
