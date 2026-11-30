import { Paper, Text, TextInput, type TextInputProps } from '@mantine/core';
import { forwardRef, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { RiderInfo } from '../../../shared/ipc';
import { riderName } from './Riders';

type Props<R extends RiderInfo> = Omit<TextInputProps, 'value' | 'onChange' | 'onKeyDown'> & {
  readonly riders: readonly R[] | undefined;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  /** A rider is chosen: the box shows them, and no list is offered. */
  readonly picked: boolean;
  readonly onPick: (rider: R) => void;
};

/** What the box shows once a rider is chosen. */
export const pickedText = (r: RiderInfo) => `${r.number} ${riderName(r)}`;

/**
 * The highlight and whether Esc closed the list, both for the text they were set against: once the
 * text changes they lapse, so a stale highlight never picks the wrong rider.
 */
type ListState = {
  readonly query: string;
  readonly active: number | null;
  readonly closed: boolean;
};

/**
 * Find a rider by typing their number or part of their name, as on the Riders screen. Up to six
 * matches are listed. Down and Up move a highlight through them (wrapping), Home and End jump to
 * the first and last, and Enter picks the highlighted rider; with nothing highlighted, Enter takes
 * an exact number, or the only match. Esc closes the list (a second Esc goes on to the screen).
 * Every screen that picks a rider uses this, so the keys work the same everywhere.
 */
function RiderPickerInner<R extends RiderInfo>(
  { riders, query, onQueryChange, picked, onPick, ...input }: Props<R>,
  ref: React.ForwardedRef<HTMLInputElement>,
) {
  const { t } = useTranslation();
  const listId = useId();
  const [state, setState] = useState<ListState>({ query, active: null, closed: false });
  const current = state.query === query ? state : { query, active: null, closed: false };

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!riders || picked || !q) return [];
    return riders
      .filter((r) => String(r.number).startsWith(q) || riderName(r).toLowerCase().includes(q))
      .slice(0, 6);
  }, [riders, query, picked]);

  const open = matches.length > 0 && !current.closed;
  const active =
    open && current.active !== null && current.active < matches.length ? current.active : null;
  const optionId = (i: number) => `${listId}-option-${i}`;

  const highlight = (i: number | null) => setState({ query, active: i, closed: false });

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (!riders || picked) return;
    const last = matches.length - 1;
    const stop = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    switch (e.key) {
      case 'ArrowDown':
        if (matches.length === 0) return;
        stop();
        highlight(active === null || active === last ? 0 : active + 1);
        return;
      case 'ArrowUp':
        if (matches.length === 0) return;
        stop();
        highlight(active === null || active === 0 ? last : active - 1);
        return;
      case 'Home':
      case 'End':
        // Only while a rider is highlighted: otherwise these move the cursor in the text as usual.
        if (active === null) return;
        stop();
        highlight(e.key === 'Home' ? 0 : last);
        return;
      case 'Escape':
        if (!open) return;
        stop();
        setState({ query, active: null, closed: true });
        return;
      case 'Enter': {
        const q = query.trim();
        const choice =
          (active !== null ? matches[active] : undefined) ??
          riders.find((r) => String(r.number) === q) ??
          (matches.length === 1 ? matches[0] : undefined);
        if (choice) {
          stop();
          onPick(choice);
        }
        return;
      }
    }
  }

  return (
    <div style={{ position: 'relative' }}>
      <TextInput
        ref={ref}
        {...input}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        {...(open && { 'aria-controls': listId })}
        {...(active !== null && { 'aria-activedescendant': optionId(active) })}
        value={query}
        onChange={(e) => onQueryChange(e.currentTarget.value)}
        onKeyDown={onKey}
        {...(!picked &&
          riders &&
          query.trim() &&
          matches.length === 0 && {
            error: t('picker.noMatch', { query: query.trim() }),
          })}
        styles={{ error: { color: 'light-dark(#a51111, #ffa8a8)', fontSize: 15 } }}
      />
      {open && (
        <Paper withBorder mt={4} id={listId} role="listbox" aria-label={t('picker.matches')}>
          {matches.map((s, i) => {
            const on = i === active;
            return (
              <div
                key={s.number}
                id={optionId(i)}
                role="option"
                aria-selected={on}
                // Keep the focus in the text box, so typing more still narrows the list.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => highlight(i)}
                onClick={() => onPick(s)}
                style={{
                  display: 'flex',
                  gap: 12,
                  width: '100%',
                  padding: '8px 12px',
                  minHeight: 44,
                  alignItems: 'center',
                  cursor: 'pointer',
                  borderTop: '1px solid light-dark(#e9ecef, #2e3236)',
                  ...(on && {
                    background: 'light-dark(#d0ebff, #1864ab)',
                    color: 'light-dark(#000000, #ffffff)',
                    outline: '2px solid light-dark(#1864ab, #a5d8ff)',
                    outlineOffset: -2,
                  }),
                }}
              >
                <Text fw={800} w={40} size="lg" c="inherit">
                  {s.number}
                </Text>
                <Text c="inherit">
                  {riderName(s)} · {s.classes[0]}
                </Text>
              </div>
            );
          })}
        </Paper>
      )}
    </div>
  );
}

export const RiderPicker = forwardRef(RiderPickerInner) as <R extends RiderInfo>(
  props: Props<R> & { ref?: React.Ref<HTMLInputElement> },
) => ReturnType<typeof RiderPickerInner>;
