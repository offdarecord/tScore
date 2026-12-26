import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  List,
  Menu,
  Modal,
  Paper,
  Popover,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from '@mantine/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { AppError, BackupFolder, BackupStatus, OpenEvent, Outcome } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { serviceName } from '../manage/MoveEvents';
import { dateLocaleNow } from '../i18n';
import { refWords, type Words } from '../words';
import { copiesView, type OffLaptopLine, type Tone } from './backupView';

/** The backups folder inside the event folder (same separator as the path). */
const join = (folder: string, name: string) =>
  `${folder}${folder.startsWith('/') ? '/' : '\\'}${name}`;

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocaleNow(), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** How long a "done" notice stays before it goes (#307). */
export const NOTICE_MS = 8000;

const TONE_COLOUR: Record<Tone, string> = { ok: 'green', warn: 'yellow', bad: 'red' };
const TONE_MARK: Record<Tone, string> = { ok: '✓', warn: '!', bad: '✕' };

/** A tone's mark: the colour is never the only signal (the words carry the meaning too). */
function Mark({ tone }: { tone: Tone }) {
  return (
    <ThemeIcon
      color={TONE_COLOUR[tone]}
      variant={tone === 'ok' ? 'light' : 'filled'}
      radius="xl"
      size="sm"
      aria-hidden
      {...(tone === 'warn' && { c: 'black' })}
    >
      <Text size="xs" fw={700} lh={1}>
        {TONE_MARK[tone]}
      </Text>
    </ThemeIcon>
  );
}

/** A short-lived notice: it goes by itself after a few seconds. */
function useNotice<T>(): [T | null, (n: T | null) => void] {
  const [notice, setNotice] = useState<{ readonly shown: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const show = (n: T | null) => {
    if (timer.current) clearTimeout(timer.current);
    setNotice(n === null ? null : { shown: n });
    if (n !== null) timer.current = setTimeout(() => setNotice(null), NOTICE_MS);
  };
  return [notice && notice.shown, show];
}

type MovedEvent = Extract<
  Awaited<ReturnType<typeof window.tscore.saveForMove>>,
  { ok: true }
>['value'] & {};

/** The event was saved as one file: its name and size, and a button to find it. */
function MovedNotice({ saved, onGone }: { saved: MovedEvent; onGone: () => void }) {
  const { t } = useTranslation();
  const name = saved.file.split(/[\\/]/).at(-1) ?? saved.file;
  const mb = (saved.bytes / 1_000_000).toFixed(1);
  return (
    <Group gap="sm" justify="space-between" wrap="nowrap">
      <Tooltip label={saved.file} openDelay={300}>
        <Text size="sm">
          {t('backup.moved', { name, mb })}
          {saved.cardTypes > 0 && ` ${t('backup.movedCardTypes', { count: saved.cardTypes })}`}
        </Text>
      </Tooltip>
      <Button
        size="compact-sm"
        variant="default"
        onClick={() =>
          void window.tscore.showSavedFile().then((ok) => {
            if (!ok) onGone();
          })
        }
      >
        {t('backup.showInFolder')}
      </Button>
    </Group>
  );
}

/** Width of one icon slot: Mantine's default ActionIcon (size md). */
const ICON_SLOT = 28;

/**
 * The right-hand end of a row: its buttons, then a fixed slot for the ⋯ menu and one for the ⚙
 * settings. The slots are kept even when empty, so every row's buttons (and the cards' header
 * buttons) end in the same column and the icons line up under each other.
 */
function RowEnd({
  children,
  menu,
  settings,
}: {
  children?: ReactNode;
  menu?: ReactNode;
  settings?: ReactNode;
}) {
  return (
    <Group gap={6} wrap="nowrap" justify="flex-end" style={{ flexShrink: 0 }}>
      {children}
      <Box w={ICON_SLOT} data-slot="menu">
        {menu}
      </Box>
      <Box w={ICON_SLOT} data-slot="settings">
        {settings}
      </Box>
    </Group>
  );
}

/**
 * One line of the card: mark, name (its folder shown on hover), short status, actions on the
 * right. Every line has the same layout, and its actions end in the same column (`RowEnd`).
 */
function Line({
  tone,
  name,
  about,
  path,
  status,
  detail,
  actions,
  menu,
  settings,
}: {
  tone: Tone | null;
  name: string;
  about?: string;
  path?: string;
  status: ReactNode;
  detail?: ReactNode;
  actions?: ReactNode;
  menu?: ReactNode;
  settings?: ReactNode;
}) {
  const { t } = useTranslation();
  const label = (
    <Text fw={600} size="sm">
      {name}
    </Text>
  );
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <Box w={22} pt={2}>
        {tone && <Mark tone={tone} />}
      </Box>
      <Group gap={4} w={150} wrap="nowrap" style={{ flexShrink: 0 }}>
        {path && name ? (
          <Tooltip label={path} openDelay={300} multiline maw={420}>
            {label}
          </Tooltip>
        ) : (
          label
        )}
        {about && (
          <Tooltip label={about} multiline maw={360} openDelay={200}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="xs"
              aria-label={t('backup.explainRow', { what: name })}
            >
              ⓘ
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        {path && !name ? (
          <Tooltip label={path} openDelay={300} multiline maw={420}>
            <Text size="sm">{status}</Text>
          </Tooltip>
        ) : (
          <Text size="sm">{status}</Text>
        )}
        {detail}
      </Stack>
      <RowEnd menu={menu} settings={settings}>
        {actions}
      </RowEnd>
    </Group>
  );
}

/** The card's verdict on the question it exists for: is this event safe? */
function Verdict({ tone }: { tone: Tone }) {
  const { t } = useTranslation();
  return (
    <Badge
      color={TONE_COLOUR[tone]}
      variant={tone === 'ok' ? 'light' : 'filled'}
      {...(tone === 'warn' && { c: 'black' })}
      leftSection={<span aria-hidden>{TONE_MARK[tone]}</span>}
      data-testid="backup-verdict"
    >
      {t(`backup.verdict.${tone}`)}
    </Badge>
  );
}

/**
 * Event setup's two cards about keeping the event safe (#307): "Copies of this event" (on this
 * laptop, off this laptop) and "Share or move this event". Paths aren't printed: they show on
 * hover, and each row's menu copies them.
 */
export function BackupCard({ event }: { event: OpenEvent }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [notice, setNotice] = useNotice<Words>();
  const [moved, setMoved] = useNotice<MovedEvent>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void window.tscore.backupStatus().then((r) => {
      if (r.ok) setStatus(r.value);
      else setError(r.error);
    });
  }, [event]);

  function clear() {
    setError(null);
    setGone(null);
    setNotice(null);
  }

  async function run(call: Promise<Outcome<BackupStatus | null>>, done: Words | null) {
    clear();
    const r = await call;
    if (!r.ok) setError(r.error);
    else if (r.value) {
      setStatus(r.value);
      if (done) setNotice(done);
    }
  }

  async function open(path: string, opener: () => Promise<boolean>) {
    clear();
    if (!(await opener())) setGone(path);
  }

  async function copyPath(path: string) {
    await navigator.clipboard.writeText(path);
    setNotice((t) => t('backup.pathCopied'));
  }

  async function saveAsFile() {
    setSaving(false);
    clear();
    setMoved(null);
    const r = await window.tscore.saveForMove();
    if (!r.ok) setError(r.error);
    else if (r.value) {
      setMoved(r.value);
      const s = await window.tscore.backupStatus();
      if (s.ok) setStatus(s.value);
    }
  }

  if (!status) return error ? <ErrorAlert error={error} /> : null;

  const view = copiesView(status, clock, serviceName);
  const backupsFolder = join(status.folder, 'backups');
  const openBackups = (which: BackupFolder) => window.tscore.openBackupFolder(which);
  const chooseDrive = () =>
    void run(window.tscore.chooseBackupPlace(), (t) => t('backup.driveSet'));
  const backUpNow = () => void run(window.tscore.backupNow(), (t) => t('backup.made'));

  const onStatus =
    status.backups === 0
      ? t('backup.on.statusNone')
      : status.lastAt
        ? t('backup.on.status', { count: status.backups, time: clock(status.lastAt) })
        : t('backup.on.statusNoTime', { count: status.backups });

  const offWhat = (line: OffLaptopLine) =>
    line.kind === 'cloud' ? t('backup.whatCloud') : t('backup.whatDrive');

  const offActions = (line: OffLaptopLine): ReactNode => {
    if (line.kind === 'none') {
      return (
        <Button size="compact-sm" onClick={chooseDrive}>
          {t('backup.addDrive')}
        </Button>
      );
    }
    const what = offWhat(line);
    const which: BackupFolder = line.kind === 'cloud' ? 'documents' : 'second';
    const path = line.path ?? '';
    return (
      <>
        {line.tone === 'bad' && (
          <Button size="compact-sm" color="red" onClick={backUpNow}>
            {t('backup.tryAgain')}
          </Button>
        )}
        {line.key !== 'driveMissing' && (
          <Button
            size="compact-sm"
            variant="default"
            aria-label={t('backup.openFolderOf', { what })}
            onClick={() => void open(path, () => openBackups(which))}
          >
            {t('backup.openFolder')}
          </Button>
        )}
      </>
    );
  };

  const offMenu = (line: OffLaptopLine): ReactNode => {
    if (line.kind === 'none') return null;
    const what = offWhat(line);
    const path = line.path ?? '';
    return (
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon variant="subtle" color="gray" aria-label={t('backup.more', { what })}>
            ⋯
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={() => void copyPath(path)}>{t('backup.copyPath')}</Menu.Item>
          {line.kind === 'drive' && (
            <>
              <Menu.Item onClick={chooseDrive}>{t('backup.changeDrive')}</Menu.Item>
              <Menu.Item
                onClick={() =>
                  void run(window.tscore.clearBackupPlace(), (t) => t('backup.stopDriveDone'))
                }
              >
                {t('backup.stopDrive')}
              </Menu.Item>
            </>
          )}
        </Menu.Dropdown>
      </Menu>
    );
  };

  const settings = (
    <Popover position="bottom-end" withinPortal width={300} shadow="md">
      <Popover.Target>
        <ActionIcon variant="subtle" color="gray" aria-label={t('backup.settings')}>
          ⚙
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Checkbox
          label={t('backup.photos')}
          description={t('backup.photosHelp')}
          checked={status.documentsCopyPhotos === true}
          onChange={(e) => void run(window.tscore.setBackupPhotos(e.currentTarget.checked), null)}
        />
      </Popover.Dropdown>
    </Popover>
  );
  const hasOff = view.off.some((l) => l.kind !== 'none');
  // The typed t() can't take a union of keys whose placeholders differ: each line's values
  // hold the placeholders its key needs (see copiesView and its tests).
  const offText = (line: OffLaptopLine) =>
    t(
      `backup.off.${line.key}` as 'backup.off.driveLast',
      line.values as { drive: string; time: string },
    );

  return (
    <Stack gap="md">
      <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="backup-heading">
        <Stack gap="sm">
          <Group justify="space-between">
            <Group gap="sm">
              <Title order={2} size="h3" id="backup-heading">
                {t('backup.title')}
              </Title>
              <Verdict tone={view.verdict} />
            </Group>
            <RowEnd>
              <Button variant="default" onClick={backUpNow}>
                {t('backup.backUpNow')}
              </Button>
            </RowEnd>
          </Group>
          <Line
            tone="ok"
            name={t('backup.on.name')}
            about={t('backup.on.about')}
            path={status.folder}
            status={onStatus}
            actions={
              <Button
                size="compact-sm"
                variant="default"
                aria-label={t('backup.openFolderOf', { what: t('backup.whatEvent') })}
                onClick={() =>
                  void open(status.folder, () => window.tscore.showEventFolder(status.folder))
                }
              >
                {t('backup.openFolder')}
              </Button>
            }
            menu={
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={t('backup.more', { what: t('backup.on.name') })}
                  >
                    ⋯
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  {status.backups > 0 && (
                    <Menu.Item
                      onClick={() => void open(backupsFolder, () => openBackups('backups'))}
                    >
                      {t('backup.openBackups')}
                    </Menu.Item>
                  )}
                  <Menu.Item onClick={() => void copyPath(status.folder)}>
                    {t('backup.copyPath')}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            }
          />
          {view.off.map((line, i) => (
            <Line
              key={line.kind}
              tone={line.tone}
              name={i === 0 ? t('backup.off.name') : ''}
              {...(i === 0 && { about: t('backup.off.about') })}
              {...(line.path && { path: line.path })}
              status={offText(line)}
              detail={
                line.problem && (
                  <Text size="xs" c="dimmed" style={{ wordBreak: 'break-word' }}>
                    {refWords(line.problem, t)}
                  </Text>
                )
              }
              actions={offActions(line)}
              menu={offMenu(line)}
              settings={i === 0 && hasOff && settings}
            />
          ))}
          {view.addDrive === 'quiet' && (
            <Line
              tone={null}
              name=""
              status={
                <Text span size="sm" c="dimmed">
                  {t('backup.off.noDrive')}
                </Text>
              }
              actions={
                <Button size="compact-sm" variant="default" onClick={chooseDrive}>
                  {t('backup.addDrive')}
                </Button>
              }
            />
          )}
          {gone && (
            <Text size="sm" c="red" role="alert">
              {t('backup.folderGone', { path: gone })}
            </Text>
          )}
          {error && <ErrorAlert error={error} />}
          {notice && (
            <Text size="sm" role="status">
              {notice(t)}
            </Text>
          )}
        </Stack>
      </Paper>

      <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="share-heading">
        <Stack gap="xs">
          <Group justify="space-between">
            <Title order={2} size="h3" id="share-heading">
              {t('backup.move')}
            </Title>
            <RowEnd>
              <Button variant="default" onClick={() => setSaving(true)}>
                {t('backup.saveAsFile')}
              </Button>
            </RowEnd>
          </Group>
          <Text size="sm">{t('backup.moveShort')}</Text>
          {status.savedAsFileAt && (
            <Text size="sm" c="dimmed">
              {t('backup.lastSaved', { time: clock(status.savedAsFileAt) })}
            </Text>
          )}
          {moved && (
            <Alert color="green" role="status" p="xs">
              <MovedNotice saved={moved} onGone={() => setGone(moved.file)} />
            </Alert>
          )}
        </Stack>
      </Paper>

      <Modal
        opened={saving}
        onClose={() => setSaving(false)}
        title={t('backup.saveDialogTitle')}
        closeButtonProps={{ 'aria-label': t('backup.cancel') }}
      >
        <Stack gap="sm">
          <Text size="sm">{t('backup.moveShort')}</Text>
          <List size="sm" spacing={4}>
            <List.Item>
              <Trans i18nKey="backup.moveHelpMove" components={{ strong: <strong /> }} />
            </List.Item>
            <List.Item>
              <Trans i18nKey="backup.moveHelpShare" components={{ strong: <strong /> }} />
            </List.Item>
          </List>
          <Text size="sm" c="dimmed">
            {t('backup.moveHelpPrivate')}
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={() => setSaving(false)}>
              {t('backup.cancel')}
            </Button>
            <Button onClick={() => void saveAsFile()}>{t('backup.chooseWhere')}</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
