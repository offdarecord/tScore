import { Button, Image, type ButtonProps } from '@mantine/core';
import type { MouseEventHandler, ReactNode } from 'react';
import mark from './assets/entry-place/entry-place-mark.png';

/**
 * A button that talks to Entry Place (#543): the Entry Place mark beside the button's words, so
 * the desk can see at a glance which buttons go to Entry Place. The mark is decoration (the words
 * say "Entry Place"), so it has no alt text. Entry Place's logo is used with their permission and
 * isn't covered by tScore's licence: see assets/entry-place/LICENSE.
 */
export function EntryPlaceButton({
  onClick,
  ...props
}: ButtonProps & { children: ReactNode; onClick?: MouseEventHandler<HTMLButtonElement> }) {
  return (
    <Button
      {...props}
      onClick={onClick}
      leftSection={<Image src={mark} alt="" w={20} h={20} data-entry-place-mark />}
    />
  );
}
