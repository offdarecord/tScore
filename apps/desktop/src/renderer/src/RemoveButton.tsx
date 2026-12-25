import { Button, type ButtonProps } from '@mantine/core';
import type { ReactNode } from 'react';
import './RemoveButton.css';

/**
 * Take a row out of a list (a class, an official). Grey, so a column of them doesn't shout, and
 * red once it's pointed at.
 */
export function RemoveButton({
  children,
  ...props
}: Pick<ButtonProps, 'disabled'> & {
  /** Which row, for a screen reader: "Remove class Trial 1". */
  readonly 'aria-label': string;
  /** Why it can't be used. */
  readonly title?: string | undefined;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button variant="subtle" className="ts-remove" {...props}>
      {children}
    </Button>
  );
}
