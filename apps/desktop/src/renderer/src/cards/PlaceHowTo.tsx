import { Box, Button, Group, Kbd, Modal, Stack, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { cardProfile, type CardProfile } from '@tscore/core';
import { useEffect, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { Placed } from './bubbles';
import { builtInBlankUrl } from './builtInBlanks';
import { CardBubbles, HANDLE_COLOURS, handlePlaces, type Showing } from './CardPictures';

/**
 * "How to place the circles" (#445): what to drag, in three steps beside the picture, and a
 * short animation of a hand doing it on a built-in card: each orange number sideways onto its
 * printed score, then the top row's handle onto section 1 and the bottom row's onto the last.
 * It opens by itself the first time a card type is set up from a photo on a laptop, and
 * "Show me how" plays it again. With reduced motion it shows the card placed, without moving.
 */

/** A coloured dot like the handle a step names. */
function Dot({ colour }: { colour: string }) {
  return (
    <Box component="svg" w={16} h={16} mt={3} aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx={8} cy={8} r={7} fill={colour} />
    </Box>
  );
}

function Step({ colour, children }: { colour: string; children: ReactNode }) {
  return (
    <Group component="li" gap="xs" wrap="nowrap" align="flex-start">
      <Dot colour={colour} />
      <Text size="sm">{children}</Text>
    </Group>
  );
}

/** The three steps, each beside a dot the colour of the handle it names. */
export function PlaceSteps({ rows }: { rows: number }) {
  const { t } = useTranslation();
  const strong = { strong: <strong /> };
  return (
    <Stack component="ol" gap={6} m={0} p={0} style={{ listStyle: 'none' }}>
      <Step colour={HANDLE_COLOURS.column}>
        <Trans i18nKey="photo.stepColumns" components={strong} />
      </Step>
      <Step colour={HANDLE_COLOURS.row}>
        <Trans
          i18nKey="photo.stepTop"
          values={{ handle: t('photo.rowTab', { n: 1 }) }}
          components={strong}
        />
      </Step>
      {rows > 1 && (
        <Step colour={HANDLE_COLOURS.row}>
          <Trans
            i18nKey="photo.stepBottom"
            values={{ handle: t('photo.rowTab', { n: rows }), n: rows }}
            components={strong}
          />
        </Step>
      )}
    </Stack>
  );
}

/** How long the animation takes, once round, in milliseconds. */
const LOOP_MS = 11_000;

const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
const between = (a: number, b: number, x: number) => a + (b - a) * x;

/** The built-in card the animation is drawn on, placed right. */
function demoCard(): { profile: CardProfile; placed: Placed } | null {
  const profile = cardProfile('nz-south-15');
  const on = profile?.grid.on_card;
  if (!profile || !on) return null;
  return {
    profile,
    placed: {
      rows: profile.rows,
      grid: {
        origin_x_mm: on.origin_x_mm,
        origin_y_mm: on.origin_y_mm,
        unit_mm: on.unit_mm,
        row_mm: profile.grid.row_pitch * on.unit_mm,
      },
      columns: profile.columns.map((c) => ({
        score: c.score,
        x_mm: on.origin_x_mm + c.across * on.unit_mm,
      })),
    },
  };
}

/**
 * The animation's picture at `at` (0 to 1 through the loop): where everything is, the handle
 * shown as held, and the hand. It starts as tScore might guess an unseen card: two columns a
 * little to the left, and the rows from the colour boxes to the date line.
 */
export function demoFrame(
  card: { width_mm: number; height_mm: number },
  right: Placed,
  at: number,
): { placed: Placed; showing: Showing; done: boolean } {
  const { rows, grid } = right;
  const middle = (k: number) => grid.origin_y_mm + (k + 0.5) * grid.row_mm;
  const [top1, bottom1] = [middle(rows - 1), middle(0)];
  const [top0, bottom0] = [card.height_mm * 0.84, card.height_mm * 0.055];
  // The last two columns start to the left: moved right first.
  const last = right.columns.length - 1;
  const moved = [last, last - 1].filter((i) => i > 0);
  const from = right.columns.map(
    (c, i) => c.x_mm - (moved.includes(i) ? (i === last ? 3.8 : 2.3) : 0),
  );
  const xs = [...from];
  let top = top0;
  let bottom = bottom0;
  let handle: Showing['handle'] = null;
  let hand = { x: card.width_mm / 2, y: card.height_mm / 2, holding: false };
  const place = () => {
    const row = (top - bottom) / Math.max(1, rows - 1);
    return { ...grid, row_mm: row, origin_y_mm: bottom - row / 2 };
  };
  // Where the hand holds each handle, for the rows as they are at that moment.
  const heads = () => handlePlaces(card, { rows, grid: place(), columns: right.columns }).heads;
  const tabX = handlePlaces(card, right).tabX;
  // The steps, each a span of the loop: [start, end, what happens].
  const spans: [number, number, (x: number) => void][] = [];
  let t0 = 0;
  for (const i of moved) {
    spans.push([
      t0,
      t0 + 0.05,
      (x) => {
        hand = {
          x: between(hand.x, from[i] ?? 0, x),
          y: between(hand.y, heads(), x),
          holding: false,
        };
      },
    ]);
    spans.push([
      t0 + 0.05,
      t0 + 0.17,
      (x) => {
        xs[i] = between(from[i] ?? 0, right.columns[i]?.x_mm ?? 0, x);
        handle = { kind: 'column', index: i };
        hand = { x: xs[i] ?? 0, y: heads(), holding: true };
      },
    ]);
    t0 += 0.17;
  }
  spans.push([
    t0,
    t0 + 0.06,
    (x) => {
      hand = { x: between(hand.x, tabX, x), y: between(hand.y, top, x), holding: false };
    },
  ]);
  spans.push([
    t0 + 0.06,
    t0 + 0.24,
    (x) => {
      top = between(top0, top1, x);
      handle = { kind: 'top' };
      hand = { x: tabX, y: top, holding: true };
    },
  ]);
  spans.push([
    t0 + 0.24,
    t0 + 0.3,
    (x) => {
      hand = { x: tabX, y: between(top1, bottom0, x), holding: false };
    },
  ]);
  spans.push([
    t0 + 0.3,
    t0 + 0.46,
    (x) => {
      bottom = between(bottom0, bottom1, x);
      handle = { kind: 'bottom' };
      hand = { x: tabX, y: bottom, holding: true };
    },
  ]);
  const end = t0 + 0.46;
  for (const [a, b, run] of spans) {
    if (at < a) break;
    handle = null;
    run(ease((at - a) / (b - a)));
  }
  const done = at >= end;
  if (done) handle = null;
  return {
    placed: {
      rows,
      grid: place(),
      columns: right.columns.map((c, i) => ({ ...c, x_mm: xs[i] ?? c.x_mm })),
    },
    showing: { handle, hand: done ? null : hand },
    done,
  };
}

/** The pop-up: the animation beside the steps, and Got it. */
export function PlaceHowTo({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const demo = demoCard();
  const url = builtInBlankUrl(demo?.profile.blank_image);

  useEffect(() => {
    if (!opened || still) return;
    const started = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setAt(((now - started) % LOOP_MS) / LOOP_MS);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [opened, still]);

  const shown = demo && demoFrame(demo.profile.card, demo.placed, still ? 1 : at);
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t('photo.howToTitle')}
      closeButtonProps={{ 'aria-label': t('app.close') }}
      size="lg"
    >
      <Group align="flex-start" gap="lg" wrap="nowrap">
        {demo && url && shown && (
          <Stack gap={4} align="center" aria-hidden="true">
            <CardBubbles
              url={url}
              card={demo.profile.card}
              placed={shown.placed}
              cellMm={1.5}
              label=""
              fixed
              onPlace={() => undefined}
              showing={shown.showing}
              maxHeight={440}
            />
            <Text
              size="sm"
              fw={700}
              c="var(--ts-ok-fg)"
              style={{ visibility: shown.done ? 'visible' : 'hidden' }}
            >
              {t('photo.howToDone', { rows: demo.placed.rows })}
            </Text>
          </Stack>
        )}
        <Stack gap="md">
          <PlaceSteps rows={demo?.placed.rows ?? 15} />
          <Group>
            <Button data-autofocus onClick={onClose} rightSection={<Kbd>{t('keys.enter')}</Kbd>}>
              {t('photo.howToClose')}
            </Button>
          </Group>
        </Stack>
      </Group>
    </Modal>
  );
}
