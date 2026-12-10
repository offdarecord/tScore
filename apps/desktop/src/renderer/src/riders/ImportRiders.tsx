import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  List,
  NativeSelect,
  Paper,
  Radio,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import {
  planImport,
  type ClassMatch,
  type CompetitionStatus,
  type EventSetup,
  type ImportChoices,
} from '@tscore/core';
import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { coreT } from '../i18n';
import type { AppError, EntryListFile, OpenEvent, Outcome, RiderInfo } from '../../../shared/ipc';
import { COMPETITION_STATUS_SHORT, riderName } from './Riders';
import { ErrorAlert } from '../ErrorAlert';

interface Props {
  /** The event's setup; for a new event (#379), its setup with no classes yet. */
  readonly setup: EventSetup;
  /** A new event: no riders yet, and Import makes the event. */
  readonly newEvent?: boolean;
  /** Save the import (or make the event from it). */
  readonly onImport: (choices: ImportChoices) => Promise<Outcome<OpenEvent>>;
  readonly file: EntryListFile;
  readonly onCancel: () => void;
  readonly onImported: (event: OpenEvent, count: number) => void;
}

/** The Merge into… value for leaving a class's riders out. */
const OUT = '__out';

/** Check what an entry list will add before anything is saved. */
export function ImportRiders({
  setup,
  newEvent = false,
  onImport,
  file,
  onCancel,
  onImported,
}: Props) {
  const { t } = useTranslation();
  /** NA or NC ('' when competitive). */
  const short = (c: CompetitionStatus) => {
    const key = COMPETITION_STATUS_SHORT[c];
    return key ? t(key) : '';
  };
  // A new event has no riders yet; an open one's are asked for.
  const [existing, setExisting] = useState<RiderInfo[] | null>(newEvent ? [] : null);
  const [classes, setClasses] = useState<Record<string, string | null>>({});
  const [own, setOwn] = useState<string[]>([]);
  const [renames, setRenames] = useState<Record<string, string>>({});
  const [dontKeep, setDontKeep] = useState<string[]>([]);
  const [duplicates, setDuplicates] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!newEvent) void window.tscore.riders().then(setExisting);
  }, [newEvent]);

  const choices: ImportChoices = { classes, own, renames, dontKeep, duplicates };
  const plan = useMemo(
    () => (existing ? planImport(file.list, setup, existing, choices, undefined, coreT) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existing, file, setup, classes, own, renames, dontKeep, duplicates],
  );
  if (!plan) return null;

  const eventClasses = setup.classes.map((c) => c.name);
  const addedClasses = plan.newClasses.map((c) => c.name);
  const ridersIn = (name: string) => plan.newClasses.find((c) => c.name === name)?.riders ?? 0;

  /** Merge a class into another, leave it out (null), or keep it as its own class (''). */
  function mergeInto(raw: string, target: string | null) {
    setClasses((m) => {
      const next = Object.fromEntries(Object.entries(m).filter(([k]) => k !== raw));
      return target === '' ? next : { ...next, [raw]: target };
    });
    setOwn((o) =>
      target === '' ? [...o.filter((x) => x !== raw), raw] : o.filter((x) => x !== raw),
    );
  }

  function rename(raw: string, name: string) {
    setRenames((m) => {
      const next = Object.fromEntries(Object.entries(m).filter(([k]) => k !== raw));
      return name.trim() ? { ...next, [raw]: name } : next;
    });
  }

  /** The Merge into… choices for one entry-list class: every class but the one it is. */
  const mergeOptions = (c: ClassMatch) => [
    { value: '', label: t('import.ownClass') },
    ...[...eventClasses, ...addedClasses]
      .filter(
        (n) => n !== c.ownName && !(c.by !== 'chosen' && c.by !== 'near' && n === c.className),
      )
      .map((n) => ({ value: n, label: n })),
    { value: OUT, label: t('import.leaveOut') },
  ];
  const first = plan.entries[0]?.number;
  const last = plan.entries.at(-1)?.number;

  async function doImport() {
    setBusy(true);
    const r = await onImport(choices);
    setBusy(false);
    if (r.ok) onImported(r.value, plan?.entries.length ?? 0);
    else setError(r.error);
  }

  return (
    <Stack gap="lg" maw={1200}>
      <Group justify="space-between" wrap="wrap">
        <div>
          <Title order={2}>{t('import.title')}</Title>
          <Text c="dimmed">{file.fileName}</Text>
          {newEvent && <Text>{t('import.forNewEvent', { name: setup.event.name })}</Text>}
        </div>
        <Text
          fw={700}
          px="md"
          py={6}
          style={{
            background: 'light-dark(#e3f4e6, #1c3b22)',
            color: 'light-dark(#1f5f26, #8ce99a)',
            borderRadius: 999,
          }}
        >
          {t('import.recognised', { source: plan.source })}
        </Text>
      </Group>

      <Group align="flex-start" gap="lg" wrap="wrap">
        <Stack gap="lg" style={{ flex: '999 1 560px', minWidth: 0 }}>
          <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="classes-h">
            <Title order={3} id="classes-h" size="h4" mb="sm">
              {t('import.classes')}
            </Title>
            <Text c="dimmed" mb="sm">
              {t('import.classesHelp')}
            </Text>
            <Table.ScrollContainer minWidth={480}>
              <Table verticalSpacing="xs" aria-label={t('import.classes')}>
                {/* A long one-word heading (German) breaks rather than push the table past its card. */}
                <Table.Thead style={{ overflowWrap: 'anywhere' }}>
                  <Table.Tr>
                    <Table.Th>{t('import.inList')}</Table.Th>
                    {/* A short word (Fahrer, Pilotes): keep it whole, the class columns give way instead. */}
                    <Table.Th style={{ overflowWrap: 'normal' }}>{t('import.riders')}</Table.Th>
                    <Table.Th>{t('import.eventClass')}</Table.Th>
                    <Table.Th>{t('import.mergeInto')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {plan.classes.map((c) => {
                    const merged = c.by === 'chosen' || c.by === 'near';
                    const alone = c.by === 'new' && ridersIn(c.ownName) === 1;
                    return (
                      <Table.Tr key={c.raw} style={{ verticalAlign: 'top' }}>
                        <Table.Td>{c.raw}</Table.Td>
                        <Table.Td>{c.riders}</Table.Td>
                        <Table.Td>
                          <Stack gap={4} align="flex-start">
                            {c.by === 'new' ? (
                              <TextInput
                                key={c.ownName}
                                aria-label={t('import.renameFor', { raw: c.raw })}
                                defaultValue={c.ownName}
                                maxLength={60}
                                onBlur={(e) => rename(c.raw, e.currentTarget.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') e.currentTarget.blur();
                                }}
                                w="100%"
                                miw={130}
                              />
                            ) : (
                              <Text>{c.className ?? '—'}</Text>
                            )}
                            {c.by === 'left_out' ? (
                              <Badge
                                color="gray"
                                variant="light"
                                style={{ minWidth: 'max-content' }}
                              >
                                {t('import.statusLeftOut')}
                              </Badge>
                            ) : c.isNew ? (
                              <Badge
                                color="blue"
                                variant="light"
                                style={{ minWidth: 'max-content' }}
                              >
                                {t('import.statusNew')}
                              </Badge>
                            ) : (
                              <Badge
                                color="gray"
                                variant="light"
                                style={{ minWidth: 'max-content' }}
                              >
                                {t('import.statusExisting')}
                              </Badge>
                            )}
                          </Stack>
                        </Table.Td>
                        <Table.Td>
                          <Stack gap={6} align="flex-start">
                            <NativeSelect
                              aria-label={t('import.mergeFor', { raw: c.raw })}
                              value={c.by === 'left_out' ? OUT : merged ? (c.className ?? '') : ''}
                              onChange={(e) => {
                                const v = e.currentTarget.value;
                                mergeInto(c.raw, v === OUT ? null : v);
                              }}
                              data={mergeOptions(c)}
                              w="100%"
                              miw={130}
                            />
                            {c.by === 'near' && (
                              <Text size="sm" c="dimmed">
                                {t('import.nearMerged', { class: c.className })}
                              </Text>
                            )}
                            {c.suggestion && (
                              <Button
                                variant="light"
                                size="compact-sm"
                                onClick={() => mergeInto(c.raw, c.suggestion ?? '')}
                              >
                                {t('import.suggest', { class: c.suggestion })}
                              </Button>
                            )}
                            {alone && !c.suggestion && (
                              <Text size="sm" fw={700}>
                                {t('import.onlyOne')}
                              </Text>
                            )}
                            {merged && (
                              <Checkbox
                                size="sm"
                                label={t('import.keepAlias')}
                                checked={!dontKeep.includes(c.raw)}
                                onChange={(e) => {
                                  const keep = e.currentTarget.checked;
                                  setDontKeep((d) =>
                                    keep ? d.filter((x) => x !== c.raw) : [...d, c.raw],
                                  );
                                }}
                              />
                            )}
                          </Stack>
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>

          {plan.duplicates.length > 0 && (
            <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="dup-h">
              <Title order={3} id="dup-h" size="h4" mb="xs">
                {t('import.duplicates')}
              </Title>
              <Text c="dimmed" mb="sm">
                {t('import.duplicatesHelp')}
              </Text>
              <Stack gap="md">
                {plan.duplicates.map((d) => {
                  const options = d.classes.map((c) => ({
                    value: c,
                    label: t('import.only', { class: c }),
                  }));
                  const [a, b] = d.classes;
                  if (d.classes.length === 2 && a && b) {
                    options.push({
                      value: `${a}\n${b}`,
                      label: t('import.withSecond', { a, b }),
                    });
                  }
                  return (
                    <Radio.Group
                      key={d.key}
                      label={t('import.enteredIn', {
                        name: d.name,
                        classes: d.classes.join(t('import.and')),
                      })}
                      value={d.chosen?.join('\n') ?? ''}
                      onChange={(v) => setDuplicates((m) => ({ ...m, [d.key]: v.split('\n') }))}
                    >
                      <Stack gap={6} mt={6}>
                        {options.map((o) => (
                          <Radio key={o.value} value={o.value} label={o.label} />
                        ))}
                      </Stack>
                    </Radio.Group>
                  );
                })}
              </Stack>
            </Paper>
          )}

          <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="num-h">
            <Title order={3} id="num-h" size="h4" mb="xs">
              {t('import.numbers')}
            </Title>
            {plan.entries.length === 0 ? (
              <Text c="dimmed">{t('import.noNew')}</Text>
            ) : (
              <>
                <Text mb="sm">
                  {plan.numbering === 'from_file'
                    ? t('import.fromFile', { first, last })
                    : t('import.generated', { first, last })}
                </Text>
                {plan.notes.map((n) => (
                  <Alert key={n} color="yellow" mb="sm">
                    {n}
                  </Alert>
                ))}
                <Table.ScrollContainer minWidth={480}>
                  <Table striped verticalSpacing={4} aria-label={t('import.newRiders')}>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>{t('import.number')}</Table.Th>
                        <Table.Th>{t('import.name')}</Table.Th>
                        <Table.Th>{t('import.class')}</Table.Th>
                        <Table.Th>{t('import.competitionStatus')}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {plan.entries.map((e) => (
                        <Table.Tr key={e.number}>
                          <Table.Td fw={700}>{e.number}</Table.Td>
                          <Table.Td>{riderName(e)}</Table.Td>
                          <Table.Td>{e.classes.join(' + ')}</Table.Td>
                          <Table.Td>{short(e.competitionStatus)}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </>
            )}
          </Paper>

          {error && (
            <ErrorAlert error={error} title={t('import.nothing')} onClose={() => setError(null)} />
          )}
          <Group>
            <Button disabled={!plan.ready || busy} loading={busy} onClick={() => void doImport()}>
              {plan.entries.length > 0
                ? t('import.importN', { count: plan.entries.length })
                : t('import.importNone')}
            </Button>
            <Button variant="default" onClick={onCancel}>
              {t('import.cancel')}
            </Button>
            {!plan.ready && plan.entries.length > 0 && (
              <Text c="dimmed" size="sm">
                {t('import.answerFirst')}
              </Text>
            )}
          </Group>
        </Stack>

        <Stack gap="lg" style={{ flex: '1 1 280px', maxWidth: 380 }}>
          <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="file-h">
            <Title order={3} id="file-h" size="h4" mb="xs">
              {t('import.fromThis')}
            </Title>
            <List spacing={4}>
              <List.Item>{t('import.rows', { count: plan.rowsRead })}</List.Item>
              {plan.skipped.map((s) => (
                <List.Item key={s.reason}>
                  {t('import.skipped', { count: s.count, reason: s.reason })}
                </List.Item>
              ))}
              {plan.merged > 0 && (
                <List.Item>{t('import.merged', { count: plan.merged })}</List.Item>
              )}
              {plan.alreadyEntered > 0 && (
                <List.Item>{t('import.already', { count: plan.alreadyEntered })}</List.Item>
              )}
              <List.Item>
                <Trans
                  i18nKey="import.toImport"
                  count={plan.entries.length}
                  components={{ strong: <strong /> }}
                />
              </List.Item>
            </List>
          </Paper>
          <Paper
            radius="md"
            p="lg"
            bg="light-dark(#e7f5ff, #1a3049)"
            component="section"
            aria-labelledby="priv-h"
          >
            <Title order={3} id="priv-h" size="h4" mb="xs">
              {t('import.notImported')}
            </Title>
            <Text>{t('import.privacy')}</Text>
          </Paper>
        </Stack>
      </Group>
    </Stack>
  );
}
