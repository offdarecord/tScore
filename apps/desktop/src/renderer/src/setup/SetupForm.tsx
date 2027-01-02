import {
  Alert,
  Box,
  Button,
  Checkbox,
  Group,
  List,
  NativeSelect,
  Paper,
  Radio,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import {
  acceptedCardTypes,
  CARD_PROFILES,
  isRetiredCardType,
  lookAlikeSets,
  readByCamera,
  CLASS_CATALOGUE,
  classLine,
  commonClasses,
  entryPlaceDetails,
  suggestEventCode,
  type CardProfile,
  type EventSetup,
} from '@tscore/core';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type {
  AppError,
  CardProfileInfo,
  EntryPlaceEvent,
  LapChangeInfo,
  OpenEvent,
  Outcome,
  ShortenChoice,
} from '../../../shared/ipc';
import { LookAlikes } from '../cards/LookAlikes';
import { notReadByCamera, NotSelfFinding } from '../cards/NotSelfFinding';
import { RemoveButton } from '../RemoveButton';
import { RequiredMark } from '../RequiredMark';
import { LANGUAGE_NAMES } from '../../../shared/i18n';
import { EntryListButton } from '../EntryListButton';
import { EntryPlaceButton } from '../EntryPlaceButton';
import { EntryPlaceDialog } from '../riders/EntryPlaceDialog';
import { dateRegionChoices } from '../format';
import i18next, { laptopRegion } from '../i18n';
import { useUnsavedChanges } from '../unsaved';
import { errorWords } from '../words';
import { AllClassesRow } from './AllClassesRow';
import { classNumber, ridingOnDay, usualNumber, type ClassNumber } from './allClasses';
import { LineSelect } from './LineSelect';
import { SectionsCard } from './SectionsCard';
import { needsAsking, ShortenDialog } from './ShortenDialog';
import {
  MAX_DAYS,
  isJunior,
  labelsFor,
  lap2Asked,
  smallestCard,
  newClass,
  problems as findProblems,
  toDraft,
  toSetup,
  withCatalogueClasses,
  withDayCount,
  type Draft,
  type DraftClass,
  type DraftClassDay,
  type Problem,
} from './draft';

/** The boxes under More settings that can be wrong: it opens by itself to show them. */
const MORE_SETTINGS = ['event.first_rider_number', 'overdue_margin_minutes'];

/** A box whose number isn't what most classes have. */
const DIFFERENT = {
  input: {
    background: 'var(--mantine-color-blue-light)',
    borderColor: 'var(--mantine-color-blue-filled)',
    fontWeight: 700,
  },
};

interface Props {
  /** The setup to start from: a new event's defaults, or the open event's. */
  readonly setup: EventSetup;
  readonly mode: 'new' | 'edit';
  /** Riders already entered, per class (edit mode). */
  readonly ridersByClass?: Readonly<Record<string, number>>;
  /** `shorten`: why laps are lowered after cards are in, when the desk was asked (#164). */
  readonly onSave: (setup: EventSetup, shorten?: ShortenChoice) => Promise<Outcome<OpenEvent>>;
  readonly onCancel?: () => void;
  /**
   * A new event: choose its entry list (#379), with the event details entered so far (its
   * classes come from the list). Returns what choosing the file came to.
   */
  readonly onStartFromList?: (
    setup: EventSetup,
    entryPlace: EntryPlaceEvent | null,
    from: 'file' | 'entryPlace',
  ) => Promise<Outcome<unknown>>;
  /** The Entry Place event a new event was filled in from (#339), coming back to the form. */
  readonly entryPlace?: EntryPlaceEvent;
  /** Set a card type up again from one photo of a blank card (#186, #204). */
  readonly onSetUpCard?: () => void;
}

export function SetupForm({
  setup,
  mode,
  ridersByClass = {},
  onSave,
  onCancel,
  onStartFromList,
  entryPlace: filledFrom,
  onSetUpCard,
}: Props) {
  const { t, i18n } = useTranslation();
  const [base, setBase] = useState(setup);
  const [draft, setDraft] = useState<Draft>(() =>
    toDraft(setup, mode === 'new' ? laptopRegion : undefined),
  );
  const [codeEdited, setCodeEdited] = useState(mode === 'edit' || filledFrom !== undefined);
  // The Entry Place event this one was filled in from (#339): never needed, only a head start.
  const [entryPlace, setEntryPlace] = useState<EntryPlaceEvent | null>(filledFrom ?? null);
  const [choosing, setChoosing] = useState(false);
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState<'file' | 'entryPlace' | null>(null);
  const [saveError, setSaveError] = useState<AppError | null>(null);
  // Lowering laps after cards are in: asked before saving (#164).
  const [asking, setAsking] = useState<{
    readonly changes: readonly LapChangeInfo[];
    readonly done: (choice: ShortenChoice | null) => void;
  } | null>(null);
  const [savedAt, setSavedAt] = useState<Draft | null>(mode === 'edit' ? draft : null);
  // A new event's form as it first showed: typed into since then, it has unsaved changes (#152).
  const [pristine, setPristine] = useState<Draft>(draft);
  const summaryRef = useRef<HTMLDivElement>(null);
  // Once a card is in, the type of trial is settled: the same holes score differently (#502).
  const [cardsIn, setCardsIn] = useState(false);
  useEffect(() => {
    if (mode !== 'edit') return;
    let stop = false;
    void window.tscore.currentEvent().then((e) => {
      if (!stop) setCardsIn((e?.cards ?? 0) > 0);
    });
    return () => {
      stop = true;
    };
  }, [mode]);
  // The card types on this laptop: built in, taught and imported (#150).
  const [shelf, setShelf] = useState<readonly CardProfileInfo[] | null>(null);
  useEffect(() => {
    let stop = false;
    void window.tscore.cardProfiles().then((r) => {
      if (stop || !r.ok) return;
      setShelf(r.value);
    });
    return () => {
      stop = true;
    };
  }, []);
  // A new event starts with its club's card types ticked (#347), until the desk changes them.
  const [cardTypesChosen, setCardTypesChosen] = useState(
    mode === 'edit' || setup.event.card_profile !== undefined,
  );
  const [tickedFor, setTickedFor] = useState<{ club: string; from: 'laptop' | 'club' } | null>(
    null,
  );
  const club = draft.club.trim();
  // Entry Place's id speaks for the club only while the box still names it.
  const clubId =
    entryPlace && club === entryPlaceDetails(entryPlace, MAX_DAYS).club
      ? entryPlace.organisationId
      : undefined;
  useEffect(() => {
    if (cardTypesChosen) return;
    let stop = false;
    void window.tscore.startingCardTypes(club, clubId).then((r) => {
      if (stop || !r.ok) return;
      const { from } = r.value;
      const cardTypes = [...r.value.cardTypes];
      const ticked = { cardTypes, defaultCardType: r.value.defaultCardType };
      setDraft((d) => ({ ...d, ...ticked }));
      setPristine((d) => ({ ...d, ...ticked }));
      setTickedFor(from === 'usual' ? null : { club, from });
    });
    return () => {
      stop = true;
    };
  }, [club, clubId, cardTypesChosen]);
  const laptop = useMemo<readonly CardProfile[]>(
    () => shelf?.map((k) => k.profile) ?? CARD_PROFILES,
    [shelf],
  );

  const problems = useMemo(
    () => findProblems(draft, base, laptop),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- their words follow the language
    [draft, base, laptop, i18n.language],
  );
  const serverProblems: Problem[] =
    saveError?.issues?.map((i) => ({ field: i.path, message: i.message })) ?? [];
  const shown = (field: string) => tried || touched.has(field);
  const errorFor = (field: string): string | undefined =>
    shown(field) ? problems.find((p) => p.field === field)?.message : undefined;
  const touch = (field: string) => () =>
    setTouched((t) => (t.has(field) ? t : new Set(t).add(field)));
  const dirty = savedAt !== draft;
  // Leaving with these asks first (#152): edits since the last save, or a new event typed into.
  const unsaved = useMemo(() => {
    const from = mode === 'edit' ? savedAt : pristine;
    return from !== draft && JSON.stringify(from) !== JSON.stringify(draft);
  }, [mode, savedAt, pristine, draft]);
  const riders = Object.values(ridersByClass).reduce((a, b) => a + b, 0);
  const anyRiders = riders > 0;

  const update = (change: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...change }));
    setSaveError(null);
  };
  const updateClass = (i: number, change: Partial<DraftClass>) =>
    update({ classes: draft.classes.map((c, j) => (j === i ? { ...c, ...change } : c)) });
  const updateClassDay = (i: number, day: number, change: Partial<DraftClassDay>) =>
    updateClass(i, {
      days: (draft.classes[i]?.days ?? []).map((d, j) => (j === day ? { ...d, ...change } : d)),
    });

  async function save(): Promise<boolean> {
    setTried(true);
    if (problems.length) {
      summaryRef.current?.focus();
      return false;
    }
    setSaving(true);
    const next = toSetup(draft, base);
    let shorten: ShortenChoice | undefined;
    if (mode === 'edit') {
      const changes = await window.tscore.setupChanges(next);
      if (!changes.ok) {
        setSaving(false);
        setSaveError(changes.error);
        summaryRef.current?.focus();
        return false;
      }
      const affected = needsAsking(changes.value);
      if (affected.length > 0) {
        const choice = await new Promise<ShortenChoice | null>((done) =>
          setAsking({ changes: affected, done }),
        );
        setAsking(null);
        if (!choice) {
          setSaving(false);
          return false;
        }
        shorten = choice;
      }
    }
    const outcome = await onSave(next, shorten);
    setSaving(false);
    if (outcome.ok) {
      setBase(outcome.value.setup);
      setSavedAt(draft);
      setSaveError(null);
      return true;
    }
    setSaveError(outcome.error);
    summaryRef.current?.focus();
    return false;
  }
  useUnsavedChanges(unsaved, mode === 'new' ? t('setup.newEvent') : t('setup.title'), save);

  /** Fill in the event from Entry Place (#339), for the desk to check and change. */
  function fillIn(event: EntryPlaceEvent) {
    const { name, code, club: organiser, dates } = entryPlaceDetails(event, MAX_DAYS);
    setChoosing(false);
    setEntryPlace(event);
    setCodeEdited(true);
    setSaveError(null);
    setDraft((d) => {
      const days = withDayCount(d, dates.length);
      return {
        ...days,
        name,
        code,
        club: organiser,
        days: days.days.map((day, i) => ({ ...day, date: dates[i] ?? day.date })),
      };
    });
  }

  /** The entry-list path (#379): the event's details must be right; its classes don't matter. */
  async function startFromList(from: 'file' | 'entryPlace') {
    if (!onStartFromList) return;
    setTried(true);
    if (problems.some((p) => !p.field.startsWith('classes'))) {
      summaryRef.current?.focus();
      return;
    }
    setStarting(from);
    const outcome = await onStartFromList(toSetup(draft, base), entryPlace, from);
    setStarting(null);
    if (!outcome.ok) {
      setSaveError(outcome.error);
      summaryRef.current?.focus();
    }
  }

  const regions = dateRegionChoices(draft.dateRegion, laptopRegion);
  const listed = tried ? [...problems, ...serverProblems] : [];
  const days = draft.days.length;
  // The catalogue's classes not in the event yet (#380): the usual ones first, in results order.
  const present = new Set(draft.classes.map((c) => c.name.trim().toLowerCase()));
  const notYet = [...CLASS_CATALOGUE.classes]
    .sort((a, b) => a.order - b.order)
    .filter((c) => !present.has(c.name.toLowerCase()));
  const usualMissing = commonClasses()
    .map((c) => c.name)
    .filter((n) => !present.has(n.toLowerCase()));
  const addFromCatalogue = (names: readonly string[]) =>
    update({ classes: withCatalogueClasses(draft, names).classes });

  // A class with other sections or laps than most: its box stands out (its number is bold too).
  const usual = draft.days.map((_, j) => ({
    sections: usualNumber(draft, j, 'sections'),
    laps: usualNumber(draft, j, 'laps'),
    riding: new Set(ridingOnDay(draft, j).map((c) => c.key)),
  }));
  const differs = (c: DraftClass, day: number, field: ClassNumber) => {
    const n = classNumber(c, day, field);
    const u = usual[day];
    return !!u && u.riding.has(c.key) && !Number.isNaN(n) && n !== u[field];
  };

  return (
    <Stack gap="lg" maw={1200}>
      {asking && <ShortenDialog changes={asking.changes} onDone={asking.done} />}
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div>
          <Title order={1} size="h2">
            {mode === 'new' ? t('setup.newEvent') : t('setup.title')}
          </Title>
          <Text c="dimmed">
            <Trans i18nKey="setup.intro" components={{ mark: <RequiredMark /> }} />
          </Text>
        </div>
        {mode === 'new' && onStartFromList && (
          <EntryPlaceButton variant="default" onClick={() => setChoosing(true)}>
            {t('setup.fromEntryPlace')}
          </EntryPlaceButton>
        )}
      </Group>

      {choosing && <EntryPlaceDialog onClose={() => setChoosing(false)} onEvent={fillIn} />}
      {entryPlace && (
        <Alert color="blue" role="status" title={t('setup.filledInTitle')}>
          {t('setup.filledIn', { name: entryPlace.name })}
        </Alert>
      )}

      <Card title={t('setup.event')}>
        <Group align="flex-start" grow wrap="wrap">
          <TextInput
            label={t('setup.name')}
            required
            data-field="event.name"
            value={draft.name}
            onChange={(e) => {
              const name = e.currentTarget.value;
              update(codeEdited ? { name } : { name, code: suggestEventCode(name) });
            }}
            onBlur={touch('event.name')}
            error={errorFor('event.name')}
            miw={260}
          />
          <TextInput
            label={t('setup.code')}
            required
            description={t('setup.codeHelp')}
            data-field="event.code"
            value={draft.code}
            onChange={(e) => {
              setCodeEdited(true);
              update({ code: e.currentTarget.value.toUpperCase() });
            }}
            onBlur={touch('event.code')}
            error={errorFor('event.code')}
            miw={160}
          />
          <TextInput
            label={t('setup.club')}
            value={draft.club}
            onChange={(e) => update({ club: e.currentTarget.value })}
            miw={220}
          />
        </Group>
        {draft.days.map((d, i) => (
          <SimpleGrid key={i} cols={{ base: 1, sm: 3 }}>
            <TextInput
              type="date"
              label={days > 1 ? t('setup.dayDate', { day: i + 1 }) : t('setup.date')}
              required
              data-field={`days[${i}].date`}
              value={d.date}
              onChange={(e) => {
                const date = e.currentTarget.value;
                update({ days: draft.days.map((x, j) => (j === i ? { ...x, date } : x)) });
              }}
              onBlur={touch(`days[${i}].date`)}
              error={errorFor(`days[${i}].date`)}
            />
            <TextInput
              type="time"
              label={days > 1 ? t('setup.dayLap1', { day: i + 1 }) : t('setup.lap1')}
              required
              data-field={`days[${i}].start_time`}
              value={d.startTime}
              onChange={(e) => {
                const startTime = e.currentTarget.value;
                update({ days: draft.days.map((x, j) => (j === i ? { ...x, startTime } : x)) });
              }}
              onBlur={touch(`days[${i}].start_time`)}
              error={errorFor(`days[${i}].start_time`)}
            />
            {i === 0 && (
              <NativeSelect
                label={t('setup.days')}
                value={String(days)}
                data={Array.from({ length: MAX_DAYS }, (_, i) => ({
                  value: String(i + 1),
                  label: t('setup.day', { count: i + 1 }),
                }))}
                onChange={(e) => update(withDayCount(draft, Number(e.currentTarget.value)))}
              />
            )}
          </SimpleGrid>
        ))}
        <CardTypesField
          draft={draft}
          shelf={shelf}
          saved={acceptedCardTypes(base.event)}
          error={errorFor('event.card_profiles')}
          note={
            tickedFor &&
            t(tickedFor.from === 'laptop' ? 'setup.cardTypesLastTime' : 'setup.cardTypesOfClub', {
              club: tickedFor.club,
            })
          }
          onChange={(cardTypes, defaultCardType) => {
            setCardTypesChosen(true);
            setTickedFor(null);
            update({ cardTypes, defaultCardType });
          }}
          {...(onSetUpCard && { onSetUp: onSetUpCard })}
        />
        <MoreSettings
          summary={[
            draft.direction === 'low_wins' ? t('setup.typeLow') : t('setup.typeHigh'),
            t('setup.numbersFrom', { number: draft.firstNumber }),
            t('setup.overdueAfter', { minutes: draft.overdueMargin }),
            t('setup.printedIn', {
              language:
                Object.entries(LANGUAGE_NAMES).find(
                  ([code]) => code === (draft.resultsLanguage || i18n.language.split('-')[0]),
                )?.[1] ?? t('setup.sameAsScreens'),
            }),
            regions.find((r) => r.value === draft.dateRegion)?.label ?? draft.dateRegion,
          ].join(' · ')}
          wrong={MORE_SETTINGS.some(
            (field) =>
              errorFor(field) !== undefined || serverProblems.some((p) => p.field === field),
          )}
        >
          <NativeSelect
            label={t('setup.type')}
            description={
              cardsIn
                ? t('setup.typeLocked')
                : draft.direction === 'low_wins'
                  ? t('setup.lowHelp')
                  : t('setup.highHelp')
            }
            disabled={cardsIn}
            value={draft.direction}
            data={[
              { value: 'low_wins', label: t('setup.low') },
              { value: 'high_wins', label: t('setup.high') },
            ]}
            onChange={(e) => update({ direction: e.currentTarget.value as Draft['direction'] })}
            maw={520}
          />
          <TextInput
            label={t('setup.firstNumber')}
            required
            inputMode="numeric"
            data-field="event.first_rider_number"
            value={draft.firstNumber}
            onChange={(e) => update({ firstNumber: e.currentTarget.value })}
            onBlur={touch('event.first_rider_number')}
            error={errorFor('event.first_rider_number')}
            maw={520}
          />
          <TextInput
            label={t('setup.overdue')}
            required
            description={t('setup.overdueHelp')}
            inputMode="numeric"
            data-field="overdue_margin_minutes"
            value={draft.overdueMargin}
            onChange={(e) => update({ overdueMargin: e.currentTarget.value })}
            onBlur={touch('overdue_margin_minutes')}
            error={errorFor('overdue_margin_minutes')}
            maw={520}
          />
          <NativeSelect
            label={t('setup.resultsLanguage')}
            description={t('setup.resultsLanguageHelp')}
            value={draft.resultsLanguage}
            data={[
              { value: '', label: t('setup.sameAsScreens') },
              ...Object.entries(LANGUAGE_NAMES).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(e) => update({ resultsLanguage: e.currentTarget.value })}
            maw={520}
          />
          <NativeSelect
            label={t('setup.dateRegion')}
            description={t('setup.dateRegionHelp')}
            value={draft.dateRegion}
            data={regions}
            onChange={(e) => update({ dateRegion: e.currentTarget.value })}
            maw={520}
          />
        </MoreSettings>
      </Card>

      {mode === 'new' && onStartFromList && (
        <Card title={t('setup.fromListTitle')}>
          <Text>{t(entryPlace ? 'setup.ridersFromEntryPlaceHelp' : 'setup.fromListHelp')}</Text>
          <Group>
            {entryPlace && (
              <EntryPlaceButton
                size="md"
                loading={starting === 'entryPlace'}
                disabled={starting === 'file'}
                onClick={() => void startFromList('entryPlace')}
              >
                {t('setup.ridersFromEntryPlace')}
              </EntryPlaceButton>
            )}
            <EntryListButton
              size="md"
              variant={entryPlace ? 'default' : 'filled'}
              loading={starting === 'file'}
              disabled={starting === 'entryPlace'}
              onClick={() => void startFromList('file')}
            >
              {t('setup.fromList')}
            </EntryListButton>
          </Group>
          <Text c="dimmed">{t('setup.byHand')}</Text>
        </Card>
      )}

      <Card
        title={t('setup.classes')}
        action={
          <Button
            variant="default"
            onClick={() => update({ classes: [...draft.classes, newClass(draft)] })}
          >
            {t('setup.addClass')}
          </Button>
        }
      >
        {draft.classes.length === 0 && <Text c="dimmed">{t('setup.noClassesYet')}</Text>}
        {draft.classes.length > 0 && (
          <Table.ScrollContainer minWidth={days > 1 ? 1000 : 600}>
            <Table verticalSpacing={6}>
              <Table.Thead style={{ overflowWrap: 'anywhere' }}>
                <Table.Tr>
                  <Table.Th rowSpan={days > 1 ? 2 : 1}>
                    {t('setup.class')} <RequiredMark />
                  </Table.Th>
                  {days > 1
                    ? draft.days.map((_, j) => (
                        <Table.Th key={j} colSpan={2} ta="center">
                          {t('setup.dayN', { day: j + 1 })}
                        </Table.Th>
                      ))
                    : dayHeads()}
                  <Table.Th rowSpan={days > 1 ? 2 : 1}>{t('setup.junior')}</Table.Th>
                  {draft.lines && <Table.Th rowSpan={days > 1 ? 2 : 1}>{t('setup.line')}</Table.Th>}
                  {anyRiders && (
                    <Table.Th rowSpan={days > 1 ? 2 : 1} miw={84}>
                      {t('setup.riders')}
                    </Table.Th>
                  )}
                  {anyRiders && <Table.Th rowSpan={days > 1 ? 2 : 1}>{t('setup.labels')}</Table.Th>}
                  <Table.Th rowSpan={days > 1 ? 2 : 1}>
                    <VisuallyHidden>{t('setup.remove')}</VisuallyHidden>
                  </Table.Th>
                </Table.Tr>
                {days > 1 && <Table.Tr>{draft.days.flatMap((_, j) => dayHeads(j))}</Table.Tr>}
              </Table.Thead>
              <Table.Tbody>
                {draft.classes.length > 1 && (
                  <AllClassesRow
                    draft={draft}
                    onChange={(classes) => update({ classes })}
                    columnsAfter={2 + (draft.lines ? 1 : 0) + (anyRiders ? 2 : 0)}
                  />
                )}
                {draft.classes.map((c, i) => {
                  const label = c.name.trim() || t('setup.classN', { n: i + 1 });
                  const inUse = (ridersByClass[c.original?.name ?? ''] ?? 0) > 0;
                  const classRiders = ridersByClass[c.original?.name ?? ''] ?? 0;
                  return (
                    <Table.Tr key={c.key}>
                      <Table.Td>
                        <TextInput
                          aria-label={t('setup.nameOf', { label })}
                          required
                          data-field={`classes[${i}].name`}
                          value={c.name}
                          onChange={(e) => updateClass(i, { name: e.currentTarget.value })}
                          onBlur={touch(`classes[${i}].name`)}
                          error={!!errorFor(`classes[${i}].name`)}
                          miw={125}
                        />
                      </Table.Td>
                      {c.days.map((d, j) => {
                        const on = days > 1 ? t('setup.onDay', { day: j + 1 }) : '';
                        const f = `classes[${i}].days.${j + 1}`;
                        return [
                          <Table.Td key={`s${j}`}>
                            <TextInput
                              inputMode="numeric"
                              aria-label={t('setup.sectionsFor', { label, on })}
                              required
                              data-field={`${f}.sections`}
                              value={d.sections}
                              onChange={(e) =>
                                updateClassDay(i, j, { sections: e.currentTarget.value })
                              }
                              error={!!problems.find((p) => p.field === `${f}.sections`)}
                              styles={differs(c, j, 'sections') ? DIFFERENT : {}}
                              w={64}
                            />
                          </Table.Td>,
                          <Table.Td key={`l${j}`}>
                            <TextInput
                              inputMode="numeric"
                              aria-label={t('setup.lapsFor', { label, on })}
                              required
                              data-field={`${f}.laps`}
                              value={d.laps}
                              onChange={(e) =>
                                updateClassDay(i, j, { laps: e.currentTarget.value })
                              }
                              error={!!problems.find((p) => p.field === `${f}.laps`)}
                              styles={differs(c, j, 'laps') ? DIFFERENT : {}}
                              w={60}
                            />
                          </Table.Td>,
                        ];
                      })}
                      <Table.Td>
                        <Checkbox
                          aria-label={t('setup.juniorFor', { label })}
                          checked={isJunior(c)}
                          onChange={(e) => updateClass(i, { junior: e.currentTarget.checked })}
                          size="md"
                        />
                      </Table.Td>
                      {draft.lines && (
                        <Table.Td>
                          <LineSelect
                            label={t('setup.lineFor', { label })}
                            value={classLine({ name: c.name.trim(), line: c.line }) ?? 'none'}
                            onChange={(line) => updateClass(i, { line })}
                          />
                        </Table.Td>
                      )}
                      {anyRiders && <Table.Td>{classRiders}</Table.Td>}
                      {anyRiders && (
                        <Table.Td>
                          {labelsFor(c, classRiders, draft.twoLapsOnCard) || t('setup.notScored')}
                        </Table.Td>
                      )}
                      <Table.Td>
                        <RemoveButton
                          aria-label={t('setup.removeClass', { label })}
                          disabled={inUse}
                          title={inUse ? t('setup.hasRiders') : undefined}
                          onClick={() =>
                            update({ classes: draft.classes.filter((_, j) => j !== i) })
                          }
                        >
                          {t('setup.remove')}
                        </RemoveButton>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        {(usualMissing.length > 0 || notYet.length > 0) && (
          <Group align="flex-end">
            {usualMissing.length > 0 && (
              <Button
                variant={draft.classes.length === 0 ? 'filled' : 'default'}
                onClick={() => addFromCatalogue(usualMissing)}
              >
                {t('setup.addUsual')}
              </Button>
            )}
            {notYet.length > 0 && (
              <NativeSelect
                label={t('setup.pickClass')}
                value=""
                onChange={(e) => {
                  const name = e.currentTarget.value;
                  if (name) addFromCatalogue([name]);
                }}
                data={[
                  { value: '', label: t('setup.pickClassNone') },
                  ...[
                    { group: t('setup.usualGroup'), items: notYet.filter((c) => c.common) },
                    { group: t('setup.otherGroup'), items: notYet.filter((c) => !c.common) },
                  ]
                    .filter((g) => g.items.length > 0)
                    .map((g) => ({ group: g.group, items: g.items.map((c) => c.name) })),
                ]}
                miw={220}
              />
            )}
          </Group>
        )}
        {/* Card limits are shown as soon as they're typed, as in the mock-up. */}
        {!tried &&
          problems
            .filter((p) => /^classes\[\d+\]\.days\./.test(p.field))
            .map((p) => (
              <Alert key={p.field} color="red" variant="light">
                {p.message}
              </Alert>
            ))}
        <Text c="dimmed" size="sm">
          {anyRiders
            ? t('setup.total', {
                labels: draft.classes.reduce(
                  (n, c) =>
                    n +
                    labelsFor(c, ridersByClass[c.original?.name ?? ''] ?? 0, draft.twoLapsOnCard),
                  0,
                ),
                riders,
              })
            : t('setup.ridersLater')}
        </Text>
        <TwoLapsField
          draft={draft}
          rows={smallestCard(draft.cardTypes, laptop)?.rows ?? 16}
          error={errorFor('event.lap2_start')}
          onChange={update}
        />
        <Checkbox
          label={t('setup.linesOnResults')}
          description={t('setup.linesOnResultsHelp')}
          checked={draft.lines}
          onChange={(e) => update({ lines: e.currentTarget.checked })}
          size="md"
        />
      </Card>

      <Card title={t('setup.sectionsCard')}>
        <SectionsCard draft={draft} update={update} errorFor={errorFor} />
      </Card>

      <div ref={summaryRef} tabIndex={-1} aria-live="polite">
        {(listed.length > 0 || saveError) && (
          <Alert color="red" title={listed.length ? t('setup.fixThese') : t('setup.notSaved')}>
            {listed.length > 0 ? (
              <List size="sm" spacing={2}>
                {listed.map((p, k) => (
                  <List.Item key={k}>{p.message}</List.Item>
                ))}
              </List>
            ) : (
              <Text size="sm">
                {saveError && errorWords(saveError, t)}{' '}
                <Text span c="dimmed">
                  ({saveError?.code})
                </Text>
              </Text>
            )}
          </Alert>
        )}
      </div>

      <Group>
        <Button
          size="md"
          onClick={() => void save()}
          loading={saving}
          disabled={mode === 'edit' && !dirty}
        >
          {mode === 'new' ? t('setup.create') : t('setup.save')}
        </Button>
        {onCancel && (
          <Button size="md" variant="default" onClick={onCancel}>
            {t('setup.cancel')}
          </Button>
        )}
        {unsaved && (
          <Text c="dimmed" fw={700}>
            {t('unsaved.changes')}
          </Text>
        )}
        {mode === 'edit' && !dirty && savedAt && tried && (
          <Text c="var(--ts-ok-fg)" role="status">
            {t('setup.saved')}
          </Text>
        )}
      </Group>
    </Stack>
  );
}

/**
 * The card types the event accepts (#150): every type on this laptop, built in, taught or
 * imported. One taught or imported is marked: a person confirms every card read with it. A type
 * the event names that isn't on this laptop stays listed until it's unticked.
 */
function CardTypesField(props: {
  draft: Draft;
  shelf: readonly CardProfileInfo[] | null;
  /** The card types the event was saved with: one tScore no longer offers is listed only here. */
  saved: readonly string[];
  error: string | undefined;
  /** Why these are ticked, when the club decided it (#347). */
  note: string | null;
  onChange: (cardTypes: string[], defaultCardType: string) => void;
  onSetUp?: () => void;
}) {
  const { t } = useTranslation();
  const { draft, shelf } = props;
  if (!shelf) return null;
  // A card type tScore no longer offers (retired, or marked with a pen: ADR 0019) is listed only
  // for an event already saved with it.
  const here = shelf.filter(
    ({ profile }) =>
      (!isRetiredCardType(profile.id) && readByCamera(profile)) || props.saved.includes(profile.id),
  );
  const options = [
    ...here.map((k) => ({
      id: k.profile.id,
      // Each card type's own name, as Card types shows it (#153).
      name: k.profile.name,
      help: null,
      profile: notReadByCamera(k.profile) ? k.profile : null,
    })),
    ...draft.cardTypes
      .filter((id) => !here.some((k) => k.profile.id === id))
      .map((id) => ({
        id,
        name: id,
        help: t('setup.notOnLaptop') as string | null,
        profile: null,
      })),
  ];
  const chosen = options.filter((o) => draft.cardTypes.includes(o.id));
  const preferred = draft.cardTypes.includes(draft.defaultCardType)
    ? draft.defaultCardType
    : (chosen[0]?.id ?? draft.defaultCardType);
  const choose = (ids: readonly string[]) => {
    // Kept in the order shown.
    const ordered = options.map((o) => o.id).filter((id) => ids.includes(id));
    props.onChange(ordered, ordered.includes(preferred) ? preferred : (ordered[0] ?? preferred));
  };
  // Ticked types the camera could take for each other (#658). One it never reads can't be.
  const alike = lookAlikeSets(
    here.map((k) => k.profile).filter((p) => draft.cardTypes.includes(p.id) && !notReadByCamera(p)),
  );
  return (
    <Stack gap="xs">
      <div>
        <Checkbox.Group
          label={t('setup.cardTypes')}
          description={t('setup.cardTypesHelp')}
          required
          data-field="event.card_profiles"
          value={draft.cardTypes}
          error={props.error}
          onChange={choose}
        >
          <Group gap="xs" my="xs" style={{ columnGap: 'var(--mantine-spacing-xl)' }}>
            {options.map((o) => (
              <Checkbox key={o.id} value={o.id} label={o.name} description={o.help ?? undefined} />
            ))}
          </Group>
          {/* An accepted type the desk would never try: its cards are read as another (#204). */}
          {options.map(
            (o) =>
              o.profile &&
              draft.cardTypes.includes(o.id) && (
                <Box key={o.id} mb="xs">
                  <NotSelfFinding profile={o.profile} onSetUp={props.onSetUp} />
                </Box>
              ),
          )}
        </Checkbox.Group>
        {/* No gap above it while empty: the live region is always there. */}
        <Text size="sm" aria-live="polite" mt={props.note ? 'xs' : 0}>
          {props.note}
        </Text>
      </div>
      {/* Said when a tick brings it up; the gap closes while there's nothing to say. */}
      <Stack gap="xs" aria-live="polite" display={alike.length ? undefined : 'contents'}>
        {alike.map((set) => (
          <LookAlikes
            key={set.map((p) => p.id).join()}
            types={set}
            onKeepOnly={(id) =>
              choose(draft.cardTypes.filter((c) => c === id || !set.some((p) => p.id === c)))
            }
          />
        ))}
      </Stack>
      {chosen.length > 1 && (
        <NativeSelect
          label={t('setup.defaultCardType')}
          description={t('setup.defaultCardTypeHelp')}
          value={preferred}
          data={chosen.map((o) => ({ value: o.id, label: o.name }))}
          onChange={(e) => props.onChange(draft.cardTypes, e.currentTarget.value)}
          maw={520}
        />
      )}
    </Stack>
  );
}

/**
 * The settings a club rarely changes, folded into a line that says what they're set to. It opens
 * by itself when one of them needs fixing.
 */
function MoreSettings(props: { summary: string; wrong: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState(false);
  const open = chosen || props.wrong;
  return (
    <Stack gap="md" pt="md" style={{ borderTop: '1px solid var(--ts-line)' }}>
      <Group justify="space-between" wrap="nowrap" gap="md">
        <div>
          <Text fw={600}>{t('setup.more')}</Text>
          {!open && (
            <Text size="sm" c="dimmed">
              {props.summary}
            </Text>
          )}
        </div>
        <Button
          variant="default"
          flex="none"
          aria-expanded={open}
          aria-label={open ? t('setup.moreHideLabel') : t('setup.moreChangeLabel')}
          disabled={props.wrong}
          onClick={() => setChosen(!open)}
        >
          {open ? t('setup.moreHide') : t('setup.moreChange')}
        </Button>
      </Group>
      {open && props.children}
    </Stack>
  );
}

/**
 * Two laps on one card (#513): off by default, so card reading is as it always was. When on and a
 * lap is shorter than half the card, where lap 2's section 1 is punched is asked, never assumed.
 */
function TwoLapsField(props: {
  draft: Draft;
  rows: number;
  error: string | undefined;
  onChange: (change: Partial<Draft>) => void;
}) {
  const { t } = useTranslation();
  const { draft, rows } = props;
  const sections = draft.twoLapsOnCard ? lap2Asked(draft, rows) : null;
  return (
    <Stack gap="xs">
      <Checkbox
        label={t('setup.twoLapsOnCard')}
        description={t('setup.twoLapsOnCardHelp')}
        checked={draft.twoLapsOnCard}
        onChange={(e) => props.onChange({ twoLapsOnCard: e.currentTarget.checked })}
        size="md"
      />
      {sections !== null && (
        <Radio.Group
          label={t('setup.lap2Start')}
          description={t('setup.lap2StartHelp', { sections, rows })}
          required
          data-field="event.lap2_start"
          value={draft.lap2Start}
          error={props.error}
          onChange={(v) =>
            props.onChange({ lap2Start: v === 'half_card' ? 'half_card' : 'next_row' })
          }
          ml="xl"
        >
          <Stack gap={6} mt={6}>
            <Radio value="next_row" label={t('setup.lap2NextRow', { row: sections + 1 })} />
            <Radio
              value="half_card"
              label={t('setup.lap2HalfCard', { row: Math.floor(rows / 2) + 1 })}
            />
          </Stack>
        </Radio.Group>
      )}
    </Stack>
  );
}

function dayHeads(day?: number) {
  const k = day ?? 0;
  return [
    <Table.Th key={`s${k}`}>
      {i18next.t('setup.sections')} <RequiredMark />
    </Table.Th>,
    <Table.Th key={`l${k}`}>
      {i18next.t('setup.laps')} <RequiredMark />
    </Table.Th>,
  ];
}

function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-label={title}>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={2} size="h3">
            {title}
          </Title>
          {action}
        </Group>
        {children}
      </Stack>
    </Paper>
  );
}
