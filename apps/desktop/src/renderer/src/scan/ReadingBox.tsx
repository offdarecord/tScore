import { Button, Group, Paper, Text, useMantineTheme } from '@mantine/core';
import type { CardReading } from '@tscore/vision';
import { useTranslation } from 'react-i18next';
import type { CardDesk, CardPhotoView } from '../../../shared/ipc';
import { AlreadySaved } from './AlreadySaved';
import { savedCard } from './savedAgain';
import type { DeskReader } from './deskCardTypes';
import type { Identity, Verdict } from './scanLogic';

/** A card read at the Scan desk, shown for a person to look at. */
export interface Shown {
  readonly id: Identity;
  readonly card: CardReading;
  /** The card type it was read as (#150). */
  readonly type: DeskReader;
  readonly verdict: Verdict;
  readonly image: Blob | null;
  /** Where the card lies in its photo, for the Review queue (#227). */
  readonly view?: CardPhotoView | null;
}

/** The rider (or pair) riding a number, as names. */
export function riderName(desk: CardDesk | null, number: number): string {
  const r = desk?.riders.find((x) => x.number === number);
  return r ? r.riders.map((p) => `${p.givenName} ${p.familyName}`).join(' & ') : '';
}

/**
 * The reading box: the card just read, who it's for, its score per section, and (when a person
 * needs to look) the buttons to save it or read it again.
 */
export function ReadingBox({
  shown,
  desk,
  manyTypes,
  onSave,
  onReadAgain,
  onReplace,
  onManualEntry,
}: {
  shown: Shown;
  desk: CardDesk | null;
  /** The event accepts more than one card type: say which this card was read as. */
  manyTypes: boolean;
  onSave: () => void;
  onReadAgain: () => void;
  /** Replace the saved card's scores with this reading's (#235). */
  onReplace: (scores: number[]) => void;
  /** Open the card on Manual entry. */
  onManualEntry?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useMantineTheme();
  const big = theme.other['scanDeskFontSize'] as string;
  // A card that's already saved, scanned again: its own amber box (#235).
  const saved =
    shown.verdict.kind === 'problem' && desk ? savedCard(desk.cards, shown.id) : undefined;
  if (saved && desk) {
    return (
      <AlreadySaved
        shown={shown}
        saved={saved}
        name={riderName(desk, shown.id.number)}
        desk={desk}
        onReplace={onReplace}
        onReadAgain={onReadAgain}
        {...(onManualEntry && { onManualEntry })}
      />
    );
  }
  return (
    <Paper withBorder radius="md" p="md" component="section" aria-label={t('scan.cardRead')}>
      <Text fz={big} fw={800} lh={1.1}>
        {shown.id.number}
      </Text>
      <Text fz="lg">
        {t('scan.lapLine', { name: riderName(desk, shown.id.number), lap: shown.id.lap })}
        {shown.id.from === 'typed' ? t('scan.typed') : ''}
      </Text>
      {manyTypes && <Text>{t('scan.readAs', { name: shown.type.profile.name })}</Text>}
      <Group gap={6} mt="sm">
        {shown.card.rows
          .slice(
            0,
            desk?.riders.find((r) => r.number === shown.id.number)?.rides[shown.id.day]?.sections ??
              0,
          )
          .map((r) => (
            <Text
              key={r.section}
              span
              fz={28}
              fw={800}
              px={8}
              style={{
                borderRadius: 6,
                border: '2px solid',
                borderColor: r.flag ? '#c92a2a' : 'var(--mantine-color-default-border)',
                color: r.flag ? '#a51111' : undefined,
              }}
              title={r.flag ?? ''}
            >
              {r.value ?? '?'}
            </Text>
          ))}
      </Group>
      {shown.verdict.kind === 'review' && (
        <Group mt="md">
          <Button onClick={onSave}>
            {shown.verdict.confirm ? t('scan.saveReading') : t('scan.sendToReview')}
          </Button>
          <Button variant="default" onClick={onReadAgain}>
            {t('scan.readAgain')}
          </Button>
        </Group>
      )}
      {shown.verdict.kind === 'review' && shown.verdict.extraRows.length > 0 && (
        <Text mt="sm" c="light-dark(#a51111, #ffa8a8)">
          {t('scan.extraRows', { rows: shown.verdict.extraRows.join(', ') })}
        </Text>
      )}
    </Paper>
  );
}
