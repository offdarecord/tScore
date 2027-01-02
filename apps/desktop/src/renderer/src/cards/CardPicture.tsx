import { Box } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { CardProfileInfo } from '../../../shared/ipc';
import { builtInBlankUrl } from './builtInBlanks';

/**
 * A card type's blank card, small, for the desk to match with the card in their hand. A dashed
 * outline stands in while none is chosen, or when the type was kept without a picture.
 */
export function CardPicture({ card, h }: { card: CardProfileInfo | undefined; h: number }) {
  const url = builtInBlankUrl(card?.builtIn ? card.profile.blank_image : undefined);
  // One added on this laptop: its picture is kept with it.
  const added = card && !card.builtIn && card.profile.blank_image ? card.profile.id : undefined;
  const [kept, setKept] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!added) return;
    let live = true;
    void window.tscore.cardProfileImage(added).then((r) => {
      if (live && r.ok && r.value) setKept({ id: added, url: r.value.url });
    });
    return () => {
      live = false;
    };
  }, [added]);
  const src = url ?? (kept && kept.id === added ? kept.url : undefined);
  const size = card?.profile.card;
  const w = Math.min(h, Math.round(h * (size ? size.width_mm / size.height_mm : 0.3)));
  return src ? (
    <Box component="img" src={src} alt="" h={h} w={w} flex="none" bd="1px solid var(--ts-line)" />
  ) : (
    <Box h={h} w={w} flex="none" bd="2px dashed var(--ts-line)" />
  );
}
