import {
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  Radio,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AppError,
  CardDesk,
  CardKey,
  PenaltyRow,
  RemovedRow,
  RemoveReason,
} from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';

export const REMOVE_REASON_LABEL = {
  wrong_rider: 'removeCard.reason.wrong_rider',
  wrong_lap: 'removeCard.reason.wrong_lap',
  twice: 'removeCard.reason.twice',
  other: 'removeCard.reason.other',
} as const satisfies Record<RemoveReason, string>;

/** The short reason shown beside a removed card. */
const REMOVE_REASON_SHORT = {
  wrong_rider: 'removeCard.short.wrong_rider',
  wrong_lap: 'removeCard.short.wrong_lap',
  twice: 'removeCard.short.twice',
  other: 'removeCard.short.other',
} as const satisfies Record<RemoveReason, string>;

/**
 * Take a card out on Manual entry: an emergency remove, for a card entered against the wrong
 * rider, lap or day, or twice. The friction is the reason, which the desk must choose; there is no
 * "Are you sure?". Penalties on that lap go with the card, and the dialog says so plainly.
 */
export function RemoveCardDialog(props: {
  card: CardKey;
  name: string;
  /** The card's scores, as the desk reads them. */
  scores: string;
  total: number;
  /** How and when it came in, e.g. "Typed 10:47". */
  how: string;
  multiDay: boolean;
  /** Penalties on that lap, which go with the card. */
  penalties: readonly PenaltyRow[];
  onClose: () => void;
  onRemoved: (desk: CardDesk) => void;
}) {
  const { t } = useTranslation();
  const { card } = props;
  const [reason, setReason] = useState<RemoveReason | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const ready = reason !== null && (reason !== 'other' || note.trim() !== '');
  const where = props.multiDay
    ? t('removeCard.whereDay', { number: card.number, day: card.day, lap: card.lap })
    : t('removeCard.where', { number: card.number, lap: card.lap });
  const points = props.penalties.reduce((n, p) => n + p.points, 0);

  async function remove() {
    if (!ready || reason === null) return;
    setSaving(true);
    setError(null);
    const r = await window.tscore.removeCard({
      ...card,
      reason,
      ...(reason === 'other' && { note: note.trim() }),
    });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    props.onRemoved(r.value);
  }

  return (
    <Modal
      opened
      size="lg"
      // The button that opened it is gone once the card is out: the screen moves the cursor.
      returnFocus={false}
      onClose={props.onClose}
      closeButtonProps={{ 'aria-label': t('removeCard.keep') }}
      title={
        <Text fw={700} fz="xl">
          {t('removeCard.title', { where })}
        </Text>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void remove();
        }}
      >
        <Stack gap="md">
          <Paper withBorder p="sm" bg="var(--ts-quiet-bg)">
            <Text fw={700}>
              {card.number} {props.name} · {props.how}
            </Text>
            <Text ff="Consolas, monospace" fz={22} style={{ letterSpacing: '0.15em' }}>
              {props.scores}
            </Text>
            <Text fw={700}>{t('removeCard.total', { total: props.total })}</Text>
          </Paper>
          <Text>{t('removeCard.what', { where })}</Text>
          <Radio.Group
            label={t('removeCard.why')}
            required
            value={reason}
            onChange={(v) => setReason(v as RemoveReason)}
            description={t('removeCard.whyHelp')}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
          >
            <Stack gap="xs" mt="xs" mb="xs">
              {(Object.keys(REMOVE_REASON_LABEL) as RemoveReason[]).map((k) => (
                <Radio key={k} value={k} label={t(REMOVE_REASON_LABEL[k])} />
              ))}
            </Stack>
          </Radio.Group>
          {reason === 'other' && (
            <TextInput
              label={t('removeCard.whatHappened')}
              required
              data-autofocus
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          )}
          {props.penalties.length > 0 && (
            <Alert
              color="orange"
              role="alert"
              title={t('removeCard.penaltyTitle', { count: props.penalties.length, points })}
            >
              {t('removeCard.penaltyBody', { count: props.penalties.length })}
            </Alert>
          )}
          {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
          <Group justify="flex-end">
            <Button variant="default" onClick={props.onClose}>
              {t('removeCard.keep')}
            </Button>
            <Button type="submit" color="red" disabled={!ready} loading={saving}>
              {t('removeCard.remove')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/**
 * Cards taken out on Manual entry and still out: struck through, with why and when, and Put back
 * while the lap is empty. Shows nothing when there are none.
 */
export function RemovedCards(props: {
  removed: readonly RemovedRow[];
  multiDay: boolean;
  scoresText: (scores: readonly (number | null)[]) => string;
  timeOf: (iso: string) => string;
  onRestored: (desk: CardDesk, card: RemovedRow) => void;
  onError: (error: AppError) => void;
}) {
  const { t } = useTranslation();
  if (props.removed.length === 0) return null;

  async function putBack(c: RemovedRow) {
    const r = await window.tscore.restoreCard({ number: c.number, day: c.day, lap: c.lap });
    if (r.ok) props.onRestored(r.value, c);
    else props.onError(r.error);
  }

  return (
    <Paper withBorder radius="md" p="md" component="section" aria-label={t('removeCard.listTitle')}>
      <Title order={3} size="h4" mb="xs">
        {t('removeCard.listTitle')}
      </Title>
      <Table.ScrollContainer minWidth={560}>
        <Table verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('manual.number')}</Table.Th>
              {props.multiDay && <Table.Th>{t('manual.day')}</Table.Th>}
              <Table.Th>{t('manual.lap')}</Table.Th>
              <Table.Th>{t('manual.scoresCol')}</Table.Th>
              <Table.Th>{t('removeCard.removedCol')}</Table.Th>
              <Table.Th>
                <VisuallyHidden>{t('removeCard.putBack')}</VisuallyHidden>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {props.removed.map((c) => (
              <Table.Tr key={`${c.number}-${c.day}-${c.lap}`}>
                <Table.Td fw={700}>{c.number}</Table.Td>
                {props.multiDay && <Table.Td>{c.day}</Table.Td>}
                <Table.Td>{c.lap}</Table.Td>
                <Table.Td
                  ff="Consolas, monospace"
                  c="dimmed"
                  style={{ letterSpacing: '0.08em', textDecoration: 'line-through' }}
                >
                  {props.scoresText(c.scores)}
                </Table.Td>
                <Table.Td>
                  <Text span size="sm" fw={600}>
                    {t('removeCard.removedAt', { time: props.timeOf(c.removedAt) })}
                  </Text>{' '}
                  <Text span size="sm">
                    {c.note ?? t(REMOVE_REASON_SHORT[c.reason])}
                    {c.penalties > 0 && ` · ${t('removeCard.withPenalty', { count: c.penalties })}`}
                  </Text>
                </Table.Td>
                <Table.Td ta="right">
                  <Button
                    variant="default"
                    size="xs"
                    aria-label={t('removeCard.putBackLabel', { number: c.number, lap: c.lap })}
                    onClick={() => void putBack(c)}
                  >
                    {t('removeCard.putBack')}
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Text c="dimmed" size="sm" mt="xs">
        {t('removeCard.listHelp')}
      </Text>
    </Paper>
  );
}
