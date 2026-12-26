/**
 * Keep a new card type on this laptop (#107, #186): the one safe path a new one is saved
 * by. Nothing fails quietly: anything missing, or a blank card picture that
 * can't be made into a file, comes back as an error to show, and nothing is saved.
 */
import type { CardProfile } from '@tscore/core';
import type { GreyImage } from '@tscore/vision';
import { screenError } from '../screenError';
import type { AppError, Outcome } from '../../../shared/ipc';
import { greyPng } from './teachPictures';

/** What a card type still needs, as a `teach.missing` key. */
export type Missing = 'blank' | 'columns' | 'name';

type Kept = { readonly profile: CardProfile; readonly replaced: boolean };

/** An error for a card type that wasn't saved because something it needs is missing. */
export function incomplete(missing: Missing): AppError {
  return screenError('APP_CARD_TYPE_INCOMPLETE', 'teach.incomplete', {
    what: { key: `teach.missing.${missing}` },
  });
}

/**
 * Save a card type with its straightened blank card, by the shelf's own path (checked, kept
 * `assisted`). `missing` names the first thing it still needs, if any.
 */
export async function keepCardType(
  profile: CardProfile | null,
  straight: GreyImage | null,
  missing: Missing | null,
  make: (img: GreyImage) => Promise<Uint8Array> = greyPng,
): Promise<Outcome<Kept>> {
  if (missing || !profile || !straight) {
    return { ok: false, error: incomplete(missing ?? (straight ? 'columns' : 'blank')) };
  }
  let png: Uint8Array;
  try {
    png = await make(straight);
  } catch {
    return { ok: false, error: screenError('APP_BLANK_PICTURE', 'teach.pictureFailed') };
  }
  try {
    return await window.tscore.saveTaughtCard(profile, png);
  } catch {
    return {
      ok: false,
      error: screenError('APP_UNEXPECTED', 'errors.APP_UNEXPECTED', {
        what: 'keep a new card type',
      }),
    };
  }
}
