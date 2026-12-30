import { Button, Group, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReviewedItem } from '../../../shared/ipc';
import { clock } from '../course/shared';

/** The card being looked over again, by its place in the list. */
export interface LookingAt {
  readonly item: ReviewedItem;
  readonly n: number;
}

/**
 * The cards that have been through the Review queue (#634), folded away under it: each with what
 * was in doubt, the score it was given and when. Anyone at the desk can look over one again, or go
 * through them all, and change a score. Nothing keeps count of who has.
 */
export function Reviewed(props: {
  items: readonly ReviewedItem[];
  open: boolean;
  onToggle: () => void;
  /** The card being looked over, drawn by the queue in place of the list. */
  looking: LookingAt | null;
  card: ReactNode;
  onLook: (item: ReviewedItem, all: boolean) => void;
  /** What a card is called: its rider, class, day and lap. */
  name: (item: ReviewedItem) => string;
  /** Why a section was in doubt. */
  why: (reason: string | null) => string;
}) {
  const { t } = useTranslation();
  const { items, open, looking } = props;
  const [first] = items;
  if (!first) return null;
  return (
    <Paper
      withBorder
      radius="md"
      px="lg"
      py="sm"
      component="section"
      aria-label={t('review.already')}
    >
      <Stack gap="sm">
        <Group justify="space-between" gap="sm">
          <div>
            <Title order={3} size="h4">
              {looking
                ? t('review.alreadyAt', { n: looking.n, count: items.length })
                : t('review.alreadyCount', { count: items.length })}
            </Title>
            <Text size="sm" c="dimmed">
              {t('review.alreadyHelp')}
            </Text>
          </div>
          <Group gap="sm">
            {open && !looking && (
              <Button variant="default" onClick={() => props.onLook(first, true)}>
                {t('review.goThrough')}
              </Button>
            )}
            <Button
              variant="default"
              onClick={props.onToggle}
              aria-expanded={open}
              rightSection={<span aria-hidden="true">{open ? '▴' : '▾'}</span>}
            >
              {t(open ? 'review.hideReviewed' : 'review.showReviewed')}
            </Button>
          </Group>
        </Group>
        {open && looking && props.card}
        {open && !looking && (
          <Table verticalSpacing="xs" aria-label={t('review.already')}>
            <Table.Tbody>
              {items.map((item) => (
                <Row
                  key={`${item.number}-${item.day}-${item.lap}`}
                  item={item}
                  name={props.name(item)}
                  why={props.why}
                  onLook={() => props.onLook(item, false)}
                />
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Paper>
  );
}

/** One card: a line for each section that was in doubt, or one for a card typed in by hand. */
function Row(props: {
  item: ReviewedItem;
  name: string;
  why: (reason: string | null) => string;
  onLook: () => void;
}) {
  const { t } = useTranslation();
  const { item } = props;
  const lines = item.unread
    ? [{ key: 0, doubt: t('review.typedIn'), score: item.scores.join(' ') }]
    : item.sections.map((s) => ({
        key: s.section,
        doubt: t('review.section', { section: s.section, reason: props.why(s.reason) }),
        score: String(item.scores[s.section - 1] ?? ''),
      }));
  return (
    <Fragment>
      {lines.map((line, i) => (
        <Table.Tr key={line.key}>
          {i === 0 && (
            <Table.Th scope="rowgroup" rowSpan={lines.length} fw={600}>
              {props.name}
            </Table.Th>
          )}
          <Table.Td>{line.doubt}</Table.Td>
          <Table.Td fw={700}>{t('review.scored', { score: line.score })}</Table.Td>
          {i === 0 && (
            <>
              <Table.Td rowSpan={lines.length} c="dimmed">
                {clock(item.decidedAt)}
              </Table.Td>
              <Table.Td rowSpan={lines.length} ta="right">
                <Button
                  size="compact-sm"
                  variant="default"
                  onClick={props.onLook}
                  aria-label={t('review.lookAgainAt', { card: props.name })}
                >
                  {t('review.lookAgain')}
                </Button>
              </Table.Td>
            </>
          )}
        </Table.Tr>
      ))}
    </Fragment>
  );
}
