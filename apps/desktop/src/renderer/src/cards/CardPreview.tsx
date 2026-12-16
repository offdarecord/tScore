import { Text } from '@mantine/core';
import type { CSSProperties } from 'react';
import i18next from '../i18n';
import { WarningIcon } from '../scan/AlreadySaved';
import { STATUS } from '../theme';

interface Props {
  /** Rows on the scorecard (16 on the regional card). */
  readonly rows: number;
  /** Sections this rider rides on this lap; later rows are greyed out. */
  readonly sections: number;
  /** What was typed for each section, from section 1. */
  readonly tokens: readonly string[];
  /** The score each token stands for, or null if it isn't one. */
  readonly scores: readonly (number | null)[];
  /** The event's scores, in card order. */
  readonly scoreValues: readonly number[];
  /** Highlight the next section to type. */
  readonly active: boolean;
  readonly label: { readonly number: string; readonly name: string; readonly detail: string };
  readonly total: number | null;
  /**
   * Rows the saved card sent to a person (still undecided), shown as such: an amber "?" rather
   * than a typing mistake (#238).
   */
  readonly undecided?: readonly boolean[];
  /**
   * Rows read as probable (#315): the likely score drawn in, in amber with a warning triangle, to
   * be checked against the card before it's saved.
   */
  readonly probable?: readonly boolean[];
  /**
   * The whole drawing's height (a CSS length), to stand beside the camera's picture at the Scan
   * desk: the rows share what's left under the label, so every section is in view.
   * Without it, each row is its usual height.
   */
  readonly fitHeight?: string;
  /**
   * A gate trial's card (ADR 0018): a row scores the sum of its gates, so its holes are drawn
   * from the cells the reader found punched, not from its score; a row without them (typed by
   * hand) is drawn with no holes, its score in the box beside it.
   */
  readonly gateHoles?: readonly (readonly boolean[] | undefined)[];
}

/** An undecided row on a saved card (#238): amber, the same family as "already in". */
const WAITING = { ring: '#e67700', bg: '#fff4e6' } as const;

/**
 * A probable row (#315): amber, "check this against the card", like every other warning, so it
 * stands out from clear (grey) and unclear (red) rows. The card is paper, white in Dark too, so
 * the drawing keeps Light's warning ring, on a stronger tint than a panel's so the row is seen
 * at a glance. Never colour alone: the score box is dashed and carries a warning triangle.
 */
const PROBABLE_COLOUR = { ring: STATUS.light['--ts-warn-border'], bg: '#ffe8cc' } as const;
/** Probable rows and text about them on the desk's own panels, in Light and Dark (#399). */
export const PROBABLE = {
  ring: 'var(--ts-warn-border)',
  bg: 'var(--ts-warn-bg)',
  text: 'var(--ts-warn-fg)',
} as const;

const INK = '#111418';
const ROW_H = 30;
const CHANNEL_W = 56;
/** The label's height: usual, and shorter when fitted to a height. */
const LABEL_H = 96;
const LABEL_FIT_H = 76;
/** What isn't rows when fitted: the card's border, the label, the score heads and the total. */
const FIT_FIXED = 4 + LABEL_FIT_H + 29 + 45;
/** The tallest a row gets when fitted. */
const FIT_ROW_MAX = 34;
/** The width of the card when fitted beside the camera's picture. */
const FIT_W = 220;

/**
 * A drawing of the card in the desk's hand, filled in as they type, to hold against it: the
 * punches should sit in the same places. Laid out like the regional card: 0 and 1 on the left,
 * the black SECTN channel with white section numbers, then 2, 3 and 5.
 */
export function CardPreview(props: Props) {
  const { rows, sections, tokens, scores, scoreValues, active } = props;
  const left = scoreValues.slice(0, 2);
  const right = scoreValues.slice(2);
  const nextRow = active && tokens.length < sections ? tokens.length : -1;
  const fit = props.fitHeight;
  // Shared out, but no taller than a row of a card in the hand when few sections are ridden.
  const rowH = fit ? `min(${FIT_ROW_MAX}px, calc((${fit} - ${FIT_FIXED}px) / ${rows}))` : ROW_H;
  const labelH = fit ? LABEL_FIT_H : LABEL_H;
  // As big as a row leaves room for: no smaller than a short row, never bigger than usual.
  const holeSize = fit ? `min(18px, calc(${rowH} - 6px))` : 18;

  const hole = (filled: boolean, ring: string): CSSProperties => ({
    width: holeSize,
    height: holeSize,
    boxSizing: 'border-box',
    borderRadius: '50%',
    border: `2px solid ${ring}`,
    background: filled ? INK : 'transparent',
  });
  const cell: CSSProperties = {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <div
      style={
        {
          display: 'flex',
          gap: 12,
          alignItems: 'flex-start',
          // Never wider than its column: in the narrowest window the drawing gives way (#310).
          minWidth: 0,
          maxWidth: '100%',
          // A drawing of a paper card: it stays light in Dark, on its own light panel. The
          // outline widens the panel without moving anything in Light.
          color: INK,
          '--mantine-color-text': INK,
          '--mantine-color-dimmed': '#495057',
          background: 'light-dark(transparent, #fff)',
          outline: '8px solid light-dark(transparent, #fff)',
          borderRadius: 2,
        } as CSSProperties
      }
    >
      <div
        aria-hidden="true"
        data-testid="card-preview"
        style={{
          // 300 wide where there's room; narrower, down to its holes, in a narrow window (#310).
          width: fit ? FIT_W : 300,
          flexShrink: 1,
          minWidth: 0,
          border: '2px solid #343a40',
          borderRadius: 8,
          background: '#fbfbf8',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: labelH,
            boxSizing: 'border-box',
            borderBottom: '2px solid #343a40',
            padding: fit ? '4px 10px' : '8px 10px',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            background: '#fff',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: fit ? 26 : 30, fontWeight: 800, lineHeight: 1 }}>
              {props.label.number}
            </div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {props.label.name}
            </div>
            <div style={{ fontSize: 13, color: '#495057' }}>{props.label.detail}</div>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            height: 28,
            fontSize: 13,
            fontWeight: 700,
            color: '#495057',
            borderBottom: '1px solid #adb5bd',
          }}
        >
          {left.map((v) => (
            <span key={v} style={cell}>
              {v}
            </span>
          ))}
          <span
            style={{
              width: CHANNEL_W,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: INK,
              color: '#fff',
              fontSize: 11,
              letterSpacing: '0.06em',
              // The channel is the card's own width: a longer heading takes a second line
              // inside it rather than running over the next column (#310; wider Mac fonts).
              flex: 'none',
              textAlign: 'center',
              lineHeight: 1.1,
              overflowWrap: 'anywhere',
            }}
          >
            {i18next.t('preview.sectn')}
          </span>
          {right.map((v) => (
            <span key={v} style={cell}>
              {v}
            </span>
          ))}
        </div>
        {Array.from({ length: rows }, (_, i) => {
          const ridden = i < sections;
          const token = ridden ? tokens[i] : undefined;
          const value = ridden ? scores[i] : undefined;
          const waiting = ridden && props.undecided?.[i] === true;
          const likely = ridden && props.probable?.[i] === true;
          const bad = token !== undefined && value === null && !waiting;
          const ring = !ridden
            ? '#ced4da'
            : bad
              ? '#c92a2a'
              : waiting
                ? WAITING.ring
                : likely
                  ? PROBABLE_COLOUR.ring
                  : '#868e96';
          const bg = !ridden
            ? '#e9ecef'
            : bad
              ? '#fdeaea'
              : waiting
                ? WAITING.bg
                : likely
                  ? PROBABLE_COLOUR.bg
                  : i === nextRow
                    ? '#fff3bf'
                    : 'transparent';
          const gates = props.gateHoles;
          const filled = (v: number) =>
            gates ? gates[i]?.[scoreValues.indexOf(v)] === true : value === v;
          const holes = (vs: readonly number[]) =>
            vs.map((v) => (
              <span key={v} style={cell}>
                <span style={hole(!bad && filled(v), ring)} />
              </span>
            ));
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                height: rowH,
                boxSizing: 'border-box',
                borderBottom: '1px solid #dee2e6',
                background: bg,
              }}
            >
              {holes(left)}
              <span
                style={{
                  width: CHANNEL_W,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: INK,
                  color: ridden ? '#fff' : '#868e96',
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                {i + 1}
              </span>
              {holes(right)}
            </div>
          );
        })}
        <div
          style={{
            display: 'flex',
            height: 44,
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 12px',
            borderTop: '1px solid #343a40',
            background: '#fff',
            fontWeight: 700,
          }}
        >
          <span>{i18next.t('preview.lapTotal')}</span>
          <span style={{ fontSize: 22 }}>{props.total ?? ''}</span>
        </div>
      </div>

      <div
        style={{ width: 84, flex: 'none', display: 'flex', flexDirection: 'column' }}
        aria-hidden="true"
        data-testid="card-preview-scores"
      >
        <div style={{ height: labelH + 2 }} />
        <div
          style={{
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 13,
            fontWeight: 700,
            color: '#495057',
          }}
        >
          {i18next.t('preview.score')}
        </div>
        {Array.from({ length: rows }, (_, i) => {
          const ridden = i < sections;
          const token = ridden ? tokens[i] : undefined;
          const waiting = ridden && props.undecided?.[i] === true;
          const likely = ridden && props.probable?.[i] === true;
          const bad = token !== undefined && scores[i] === null && !waiting;
          const border = !ridden
            ? '#e9ecef'
            : bad
              ? '#c92a2a'
              : waiting
                ? WAITING.ring
                : likely
                  ? PROBABLE_COLOUR.ring
                  : token === undefined
                    ? i === nextRow
                      ? '#f08c00'
                      : '#ced4da'
                    : '#2f9e44';
          return (
            <div key={i} style={{ height: rowH, boxSizing: 'border-box', padding: '2px 0' }}>
              <div
                style={{
                  height: '100%',
                  boxSizing: 'border-box',
                  border: `2px ${likely ? 'dashed' : 'solid'} ${border}`,
                  borderRadius: 6,
                  background: !ridden
                    ? '#f1f3f5'
                    : bad
                      ? '#fdeaea'
                      : waiting
                        ? WAITING.bg
                        : likely
                          ? PROBABLE_COLOUR.bg
                          : '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 8px',
                  fontWeight: 800,
                }}
              >
                <Text span size="xs" c="dimmed" fw={600}>
                  {i18next.t('preview.section', { n: i + 1 })}
                </Text>
                {likely && <WarningIcon size={14} />}
                <span style={{ fontSize: fit ? `min(18px, calc(${rowH} - 6px))` : 18 }}>
                  {ridden ? (token ?? '') : '–'}
                </span>
              </div>
            </div>
          );
        })}
        <div
          style={{
            height: 44,
            marginTop: 2,
            boxSizing: 'border-box',
            border: `2px solid ${INK}`,
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#fff',
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 600, color: '#495057', lineHeight: 1 }}>
            {i18next.t('preview.total')}
          </span>
          <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>
            {props.total ?? ''}
          </span>
        </div>
      </div>
    </div>
  );
}
