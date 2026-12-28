import { Box, Button, Kbd, Progress } from '@mantine/core';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

/**
 * A form's main button that turns into a progress bar while its work runs, then back into a
 * button for what comes next, all in one spot (Save all → bar → Open folder). It fills the room
 * its row leaves. It's the form's submit button, with Enter on it, and has the focus whenever
 * it's a button that can be pressed; the bar has it meanwhile, so a second Enter does nothing.
 */
export function ProgressButton(props: {
  /** How far it has got, 0 to 100, while it runs; `null` when it's a button. */
  readonly progress: number | null;
  readonly progressLabel: string;
  readonly disabled?: boolean;
  /** At the start of its row (left), not the end: for a step's own button. */
  readonly start?: boolean;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  const running = props.progress !== null;
  const disabled = props.disabled ?? false;
  const button = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // The bar opens out of the button and closes into it, so it has to know how wide that is.
  useLayoutEffect(() => {
    const el = button.current;
    if (!el) return;
    const measure = () => setWidth(el.offsetWidth);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  // Ticking a choice can turn the button off and on again: that must not take the focus.
  const canPress = !running && !disabled;
  const owedFocus = useRef(true);
  useEffect(() => {
    if (running) {
      bar.current?.focus();
      owedFocus.current = true;
    } else if (canPress && owedFocus.current) {
      button.current?.focus();
      owedFocus.current = false;
    }
  }, [running, canPress]);

  return (
    <Box
      className="ts-progress-button"
      data-running={running || undefined}
      data-start={props.start || undefined}
      flex={1}
      miw={0}
      style={{ '--button-width': `${width}px` } as CSSProperties}
    >
      <Progress
        ref={bar}
        tabIndex={-1}
        className="ts-progress-button-bar"
        value={props.progress ?? 100}
        aria-label={props.progressLabel}
        transitionDuration={150}
      />
      <Button
        type="submit"
        ref={button}
        disabled={disabled}
        rightSection={<Kbd>{t('keys.enter')}</Kbd>}
        // A dialog gives the focus to what's marked with this, just after it opens.
        data-autofocus
      >
        {props.children}
      </Button>
    </Box>
  );
}
