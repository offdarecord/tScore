import { Button, Group } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * The footer of every step-by-step screen (Camera setup, Try it on marked cards): "Previous step" and
 * "Next step", the same wording and look everywhere (#340). Leaving the screen altogether is
 * `BackButton`'s job, not this one's.
 *
 * The last step usually replaces "Next step" with its own finishing button: pass `nextLabel`
 * (e.g. "Done"), or leave out `onNext` to show no forward button. Extra buttons (e.g. "Skip for
 * now") go in `children`, after the two.
 */
export function StepButtons(props: {
  readonly onPrevious: () => void;
  /** The first step has nowhere to go back to. */
  readonly previousDisabled?: boolean;
  readonly onNext?: () => void;
  readonly nextDisabled?: boolean;
  /** An already-translated label for the forward button, if not "Next step". */
  readonly nextLabel?: string;
  readonly children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Group data-step-buttons>
      <Button
        variant="default"
        onClick={props.onPrevious}
        disabled={props.previousDisabled ?? false}
      >
        {t('common.previousStep')}
      </Button>
      {props.onNext && (
        <Button onClick={props.onNext} disabled={props.nextDisabled ?? false}>
          {props.nextLabel ?? t('common.nextStep')}
        </Button>
      )}
      {props.children}
    </Group>
  );
}
