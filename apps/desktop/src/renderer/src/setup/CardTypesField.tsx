import { Box, Button, Group, Select, Stack, Text } from '@mantine/core';
import { isRetiredCardType, lookAlikeSets, readByCamera } from '@tscore/core';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardProfileInfo } from '../../../shared/ipc';
import { CardPicture } from '../cards/CardPicture';
import { LookAlikes } from '../cards/LookAlikes';
import { notReadByCamera, NotSelfFinding } from '../cards/NotSelfFinding';
import { RemoveButton } from '../RemoveButton';
import type { Draft } from './draft';

/** The card types a club's events start with, and who says so (#347). */
export interface ClubCards {
  readonly club: string;
  readonly cardTypes: readonly string[];
  readonly from: 'laptop' | 'club' | 'unknown';
}

/**
 * The card types the event accepts (#150, #347): one box, as nearly every event uses one card,
 * with its picture to check against the card in hand. The rare event with more adds a box for
 * each. The first is the default: it wins when a card matches two types equally. A type the
 * event names that isn't on this laptop stays until it's changed.
 */
export function CardTypesField(props: {
  draft: Pick<Draft, 'cardTypes' | 'defaultCardType'>;
  shelf: readonly CardProfileInfo[] | null;
  /** The card types the event was saved with: one tScore no longer offers is listed only here. */
  saved: readonly string[];
  error: string | undefined;
  /** What tScore knows of the club in the form, once it has looked. */
  ofClub: ClubCards | null;
  /** The boxes were filled in for the club, not by the desk. */
  filledIn: boolean;
  onChange: (cardTypes: string[], defaultCardType: string) => void;
  onSetUp?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { draft, shelf, ofClub } = props;
  // A box added for another card type, until one is chosen in it.
  const [adding, setAdding] = useState(false);
  const addedRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const moveTo = useRef<'added' | 'add' | null>(null);
  useLayoutEffect(() => {
    if (moveTo.current === 'added') addedRef.current?.focus();
    if (moveTo.current === 'add') addRef.current?.focus();
    moveTo.current = null;
  });
  if (!shelf) return null;

  // A card type tScore no longer offers (retired, or marked with a pen: ADR 0019) is listed only
  // for an event already saved with it.
  const here = shelf.filter(
    ({ profile }) =>
      (!isRetiredCardType(profile.id) && readByCamera(profile)) || props.saved.includes(profile.id),
  );
  const find = (id: string | null) => here.find((k) => k.profile.id === id);
  // The default first, then the others as the event has them.
  const chosen = [
    ...draft.cardTypes.filter((id) => id === draft.defaultCardType),
    ...draft.cardTypes.filter((id) => id !== draft.defaultCardType),
  ];
  const boxes: readonly (string | null)[] =
    adding || chosen.length === 0 ? [...chosen, null] : chosen;
  const many = boxes.length > 1;
  const choose = (ids: readonly string[]) =>
    props.onChange([...ids], ids[0] ?? draft.defaultCardType);

  const countries = new Intl.DisplayNames([i18n.language], { type: 'region' });
  const groupOf = ({ profile, builtIn }: CardProfileInfo): string => {
    if (ofClub?.cardTypes.includes(profile.id))
      return t('setup.cardsOfClub', { club: ofClub.club });
    if (!builtIn) return t('setup.cardsAdded');
    return profile.country
      ? (countries.of(profile.country) ?? profile.country)
      : t('setup.cardsOther');
  };
  /** What a box offers: the club's own first, then this laptop's, then each country's. */
  const offered = (own: string | null) => {
    const groups = new Map<string, { value: string; label: string }[]>();
    const rank = (k: CardProfileInfo) =>
      ofClub?.cardTypes.includes(k.profile.id) ? 0 : k.builtIn ? 2 : 1;
    for (const k of [...here].sort((a, b) => rank(a) - rank(b))) {
      const { id, name } = k.profile;
      if (id !== own && draft.cardTypes.includes(id)) continue;
      const group = groupOf(k);
      groups.set(group, [...(groups.get(group) ?? []), { value: id, label: name }]);
    }
    const data = [...groups].map(([group, items]) => ({ group, items }));
    return own !== null && !find(own) ? [{ value: own, label: own }, ...data] : data;
  };
  const sections = (k: CardProfileInfo) => t('setup.cardSections', { count: k.profile.rows });
  const help = (id: string | null): string => {
    const card = find(id);
    if (card) return t('setup.cardCheck', { sections: sections(card) });
    if (id !== null) return t('setup.notOnLaptop');
    if (chosen.length > 0) return t('setup.cardAnother');
    return t(ofClub?.club ? 'setup.cardClubUnknown' : 'setup.cardNoClub');
  };

  // Chosen types the camera could take for each other (#658). One it never reads can't be.
  const alike = lookAlikeSets(
    here.map((k) => k.profile).filter((p) => draft.cardTypes.includes(p.id) && !notReadByCamera(p)),
  );
  const note = [
    props.filledIn &&
      ofClub &&
      ofClub.from !== 'unknown' &&
      t(ofClub.from === 'laptop' ? 'setup.cardTypesLastTime' : 'setup.cardTypesOfClub', {
        club: ofClub.club,
      }),
    chosen.length > 1 && t('setup.cardTypesMany'),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Stack gap="sm">
      <Group gap="xl" align="flex-start">
        {boxes.map((id, i) => {
          const card = find(id);
          const label = many ? t('setup.cardTypeN', { n: i + 1 }) : t('setup.cardType');
          return (
            // The first box stays the same one whatever is chosen in it, so it keeps the cursor.
            <Group key={i} wrap="nowrap" align="flex-start" gap="md">
              <CardPicture card={card} h={150} />
              <Stack gap={4} align="flex-start">
                <Select
                  ref={id === null && chosen.length > 0 ? addedRef : undefined}
                  label={label}
                  required={i === 0}
                  searchable
                  allowDeselect={false}
                  w={330}
                  placeholder={t('setup.cardChoose')}
                  nothingFoundMessage={t('setup.cardNotFound')}
                  description={help(id)}
                  error={i === 0 ? props.error : undefined}
                  data-field={i === 0 ? 'event.card_profiles' : undefined}
                  data={offered(id)}
                  value={id}
                  // The list itself scrolls, moved by the arrow keys from the box.
                  withScrollArea={false}
                  styles={{ options: { maxHeight: 420, overflowY: 'auto' } }}
                  renderOption={({ option }) => {
                    const k = find(option.value);
                    return (
                      <Group gap="sm" wrap="nowrap">
                        <CardPicture card={k} h={64} />
                        <div>
                          <Text fw={600}>{option.label}</Text>
                          {k && (
                            <Text size="sm" c="dimmed">
                              {sections(k)}
                            </Text>
                          )}
                        </div>
                      </Group>
                    );
                  }}
                  onChange={(next) => {
                    if (next === null || next === id) return;
                    if (id === null) setAdding(false);
                    choose(
                      id === null ? [...chosen, next] : chosen.map((c) => (c === id ? next : c)),
                    );
                  }}
                />
                {many && (
                  <RemoveButton
                    aria-label={t('setup.removeCardType', { label })}
                    onClick={() => {
                      moveTo.current = 'add';
                      if (id === null) setAdding(false);
                      else choose(chosen.filter((c) => c !== id));
                    }}
                  >
                    {t('setup.remove')}
                  </RemoveButton>
                )}
                {/* An accepted type the desk would never try: its cards are typed in (#204). */}
                {card && notReadByCamera(card.profile) && (
                  <Box maw={330}>
                    <NotSelfFinding profile={card.profile} onSetUp={props.onSetUp} />
                  </Box>
                )}
              </Stack>
            </Group>
          );
        })}
      </Group>
      {/* No gap above it while empty: the live region is always there. */}
      <Text size="sm" aria-live="polite" display={note ? undefined : 'contents'}>
        {note}
      </Text>
      {/* Said when a choice brings it up; the gap closes while there's nothing to say. */}
      <Stack gap="xs" aria-live="polite" display={alike.length ? undefined : 'contents'}>
        {alike.map((set) => (
          <LookAlikes
            key={set.map((p) => p.id).join()}
            types={set}
            onKeepOnly={(id) =>
              choose(chosen.filter((c) => c === id || !set.some((p) => p.id === c)))
            }
          />
        ))}
      </Stack>
      {chosen.length > 0 && !adding && chosen.length < here.length && (
        <div>
          <Button
            ref={addRef}
            size="xs"
            variant="default"
            onClick={() => {
              moveTo.current = 'added';
              setAdding(true);
            }}
          >
            {t('setup.addCardType')}
          </Button>
        </div>
      )}
    </Stack>
  );
}
