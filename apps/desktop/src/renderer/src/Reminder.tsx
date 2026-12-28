import { Box, Group, Modal, Paper, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** One thing to do: an icon (24 × 24 line drawing), what to do in a few words, and why or how. */
export interface ReminderTip {
  readonly icon: ReactNode;
  readonly title: string;
  readonly text: string;
}

/** The panel a reminder's moving picture sits in, `width` pixels wide. Decoration only. */
export function ReminderPicture({
  width,
  children,
}: {
  readonly width: number;
  readonly children: ReactNode;
}) {
  return (
    <Paper
      bg="var(--ts-quiet-bg)"
      radius="md"
      w={width}
      aria-hidden="true"
      style={{ flex: 'none', overflow: 'hidden' }}
    >
      {children}
    </Paper>
  );
}

/** A reminder's tips, one under the other, each with its icon. */
export function ReminderTips({ tips }: { readonly tips: readonly ReminderTip[] }) {
  return (
    <Stack component="ul" gap="lg" m={0} p={0} miw={0} style={{ listStyle: 'none' }}>
      {tips.map((tip) => (
        <Group component="li" key={tip.title} gap="sm" wrap="nowrap" align="flex-start">
          <Box
            component="svg"
            viewBox="0 0 24 24"
            w={44}
            h={44}
            p={8}
            bg="var(--ts-info-bg)"
            c="var(--ts-info-fg)"
            bdrs="md"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flex: 'none' }}
          >
            {tip.icon}
          </Box>
          <Box miw={0}>
            <Text fw={700}>{tip.title}</Text>
            <Text size="sm">{tip.text}</Text>
          </Box>
        </Group>
      ))}
    </Stack>
  );
}

/**
 * A pop-up shown just before a mistake is easily made ("Before you print…"): a moving picture of
 * going wrong then right, beside a few short tips. The picture is decoration, so the tips must
 * say everything it shows. Use it rarely: only when the desk is about to leave tScore or start a
 * job, never between cards.
 */
export function Reminder({
  opened,
  onClose,
  title,
  lead,
  picture,
  tips,
  note,
  children,
}: {
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly lead: string;
  readonly picture: ReactNode;
  readonly tips: readonly ReminderTip[];
  readonly note?: ReactNode;
  /** The buttons; put `data-autofocus` on the main one so Enter presses it. */
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text span fw={700} size="xl">
          {title}
        </Text>
      }
      closeButtonProps={{ 'aria-label': t('app.close') }}
      size={840}
      // Keys pressed here never reach the screen behind.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {lead}
        </Text>
        <Group align="center" gap="xl" wrap="nowrap">
          <ReminderPicture width={310}>{picture}</ReminderPicture>
          <ReminderTips tips={tips} />
        </Group>
        {note && <Text size="sm">{note}</Text>}
        <Group justify="flex-end">{children}</Group>
      </Stack>
    </Modal>
  );
}
