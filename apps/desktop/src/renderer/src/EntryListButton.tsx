import { Button, type ButtonProps } from '@mantine/core';
import type { MouseEventHandler, ReactNode } from 'react';

/** A small spreadsheet, our own drawing: Microsoft's Excel icon needs a licence. */
function SpreadsheetMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden data-entry-list-mark>
      <rect width="20" height="20" rx="4" fill="var(--ts-ok-solid)" />
      <g fill="none" stroke="var(--mantine-color-white)" strokeWidth="1.5">
        <rect x="4" y="4.5" width="12" height="11" rx="1" />
        <path d="M4 8.25h12M4 11.9h12M8.5 8.25v7.25" />
      </g>
    </svg>
  );
}

/**
 * A button that brings in an entry list file (CSV or Excel): a spreadsheet mark beside the
 * button's words, the partner of `EntryPlaceButton`. The mark is decoration, so it has no name.
 */
export function EntryListButton({
  onClick,
  ...props
}: ButtonProps & { children: ReactNode; onClick?: MouseEventHandler<HTMLButtonElement> }) {
  return <Button {...props} onClick={onClick} leftSection={<SpreadsheetMark />} />;
}
