import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
  VisuallyHidden,
} from '@mantine/core';
import { publicErrorCode } from '@tscore/core';
import { useEffect, useId, useState, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, LogoView, OpenEvent, Outcome } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { screenError } from '../screenError';
import './logoTiles.css';

const MAX_SPONSORS = 8;
const MAX_BYTES = 1_000_000;
/** What a sponsor tile carries when it's dragged to another place. */
const MOVE_TYPE = 'application/x-tscore-logo';

type Role = LogoView['role'];
/** Which tile an error belongs to: a role, a sponsor's id, or "add" (the Add sponsor tile). */
type TileKey = string;

/**
 * Event setup's "Logos" (#308): a row of tiles, one each for the club logo (remembered on this
 * laptop for the club, #111) and the event logo, one per sponsor in order, and "Add sponsor".
 * Click a tile or drag a picture onto it; filled tiles have a ⋯ menu (Replace, Remove, Move left
 * and right), so dragging is never the only way.
 */
export function LogosCard({ event }: { event: OpenEvent }) {
  const { t } = useTranslation();
  const [logos, setLogos] = useState<LogoView[] | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [tileError, setTileError] = useState<{ tile: TileKey; error: AppError } | null>(null);

  useEffect(() => {
    void window.tscore.logos().then((r) => {
      if (r.ok) setLogos(r.value);
      else setError(r.error);
    });
  }, [event]);

  function shortError(code: string): string | null {
    if (code === publicErrorCode('STORE_LOGO_SIZE')) return t('logos.tooBig');
    if (code === publicErrorCode('STORE_LOGO_TYPE')) return t('logos.notPicture');
    if (code === publicErrorCode('STORE_LOGO_COUNT')) {
      return t('logos.tooMany', { max: MAX_SPONSORS });
    }
    return null;
  }

  async function run(tile: TileKey, call: Promise<Outcome<LogoView[] | null>>) {
    setError(null);
    setTileError(null);
    const r = await call;
    if (!r.ok) {
      if (shortError(r.error.code)) setTileError({ tile, error: r.error });
      else setError(r.error);
    } else if (r.value) setLogos(r.value);
  }

  async function dropFile(tile: TileKey, role: Role, file: File, replace?: string) {
    if (file.size > MAX_BYTES) {
      // Don't send a big file across only to be told it's too big.
      setError(null);
      setTileError({
        tile,
        error: screenError('STORE_LOGO_SIZE', 'errors.STORE_LOGO_SIZE', {
          size: (file.size / 1_000_000).toFixed(1),
        }),
      });
      return;
    }
    const data = new Uint8Array(await file.arrayBuffer());
    await run(tile, window.tscore.dropLogo(role, data, replace));
  }

  function errorFor(tile: TileKey): ReactNode {
    if (tileError?.tile !== tile) return null;
    return (
      <Text size="xs" fw={600} ta="center" role="alert" className="tscore-logo-error">
        {shortError(tileError.error.code)} ({tileError.error.code})
      </Text>
    );
  }

  if (!logos) return error ? <ErrorAlert error={error} /> : null;
  const eventLogo = logos.find((l) => l.role === 'event');
  const clubLogo = logos.find((l) => l.role === 'club');
  const sponsors = logos.filter((l) => l.role === 'sponsor');
  const club = event.setup.event.club?.trim();

  const choose = (tile: TileKey, role: Role, replace?: string) =>
    void run(tile, window.tscore.chooseLogo(role, replace));
  const drop = (tile: TileKey, role: Role, replace?: string) => (file: File) =>
    void dropFile(tile, role, file, replace);
  const remove = (tile: TileKey, id: string) => () => void run(tile, window.tscore.removeLogo(id));
  const move = (id: string, to: number) => () => void run(id, window.tscore.moveLogo(id, to));

  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="logos-heading">
      <Stack gap="sm">
        <div>
          <Title order={2} size="h3" id="logos-heading">
            {t('logos.title')}
          </Title>
          <Text size="sm" c="dimmed">
            {t('logos.help')}
          </Text>
        </div>
        {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
        <Group gap="sm" align="stretch" component="ul" className="tscore-logo-row">
          <LogoTile
            name={t('logos.club')}
            logo={clubLogo}
            onChoose={() => choose('club', 'club')}
            onFile={drop('club', 'club')}
            onRemove={clubLogo && remove('club', clubLogo.id)}
            about={club ? t('logos.clubRemembered', { club }) : t('logos.clubNoName')}
            badge={club ? t('logos.clubBadge', { club }) : undefined}
            error={errorFor('club')}
          />
          <LogoTile
            name={t('logos.event')}
            logo={eventLogo}
            onChoose={() => choose('event', 'event')}
            onFile={drop('event', 'event')}
            onRemove={eventLogo && remove('event', eventLogo.id)}
            error={errorFor('event')}
          />
          {sponsors.map((s, i) => (
            <LogoTile
              key={s.id}
              name={t('logos.sponsor', { n: i + 1 })}
              logo={s}
              onChoose={() => choose(s.id, 'sponsor', s.id)}
              onFile={drop(s.id, 'sponsor', s.id)}
              onRemove={remove(s.id, s.id)}
              {...(i > 0 && { onMoveLeft: move(s.id, i - 1) })}
              {...(i < sponsors.length - 1 && { onMoveRight: move(s.id, i + 1) })}
              onMoveHere={(id) => move(id, i)()}
              error={errorFor(s.id)}
            />
          ))}
          {sponsors.length < MAX_SPONSORS && (
            <LogoTile
              name={t('logos.addSponsor')}
              label={t('logos.addSponsorLabel')}
              add
              onChoose={() => choose('add', 'sponsor')}
              onFile={drop('add', 'sponsor')}
              error={errorFor('add')}
            />
          )}
        </Group>
        {sponsors.length >= MAX_SPONSORS && (
          <Text size="sm" c="dimmed">
            {t('logos.max', { max: MAX_SPONSORS })}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

/** One tile: empty ("+" and its name), filled (the logo), or the dashed "Add sponsor". */
function LogoTile(props: {
  name: string;
  /** The empty tile's label, when it isn't "<name>: none, choose a file". */
  label?: string;
  logo?: LogoView | undefined;
  add?: boolean;
  onChoose: () => void;
  onFile: (file: File) => void;
  onRemove?: (() => void) | undefined;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  /** Another sponsor's tile was dropped on this one: that sponsor moves to this place. */
  onMoveHere?: (id: string) => void;
  /** Said on hover and to screen readers (the club logo: what's remembered). */
  about?: string;
  badge?: string | undefined;
  error: ReactNode;
}) {
  const { t } = useTranslation();
  const [over, setOver] = useState(false);
  const aboutId = useId();
  const { logo, onMoveHere } = props;

  const accepts = (e: DragEvent) =>
    e.dataTransfer.types.includes('Files') ||
    (onMoveHere !== undefined && e.dataTransfer.types.includes(MOVE_TYPE));
  const dropProps = {
    onDragOver: (e: DragEvent) => {
      if (!accepts(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = e.dataTransfer.types.includes('Files') ? 'copy' : 'move';
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      setOver(false);
      if (!accepts(e)) return;
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      const moved = e.dataTransfer.getData(MOVE_TYPE);
      if (file) props.onFile(file);
      else if (moved && onMoveHere) onMoveHere(moved);
    },
  };
  const describedBy = props.about ? { 'aria-describedby': aboutId } : {};
  const caption = (
    <Text size="sm" fw={600} ta="center" lh={1.2} className="tscore-logo-caption">
      {props.name}
    </Text>
  );

  const tile = !logo ? (
    <UnstyledButton
      className="tscore-logo-tile"
      data-add={props.add || undefined}
      data-over={over || undefined}
      aria-label={props.label ?? t('logos.choose', { name: props.name })}
      {...describedBy}
      onClick={props.onChoose}
      {...dropProps}
    >
      <Text size="xl" fw={700} aria-hidden lh={1}>
        +
      </Text>
      {caption}
      {props.error}
    </UnstyledButton>
  ) : (
    <Box
      className="tscore-logo-tile"
      data-filled
      data-over={over || undefined}
      draggable={onMoveHere !== undefined}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.setData(MOVE_TYPE, logo.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      {...dropProps}
    >
      <Menu position="bottom-end">
        <Menu.Target>
          <UnstyledButton
            className="tscore-logo-face"
            aria-label={t('logos.options', { name: props.name })}
            {...describedBy}
          >
            <span className="tscore-logo-paper">
              <img src={logo.uri} alt={props.name} draggable={false} />
            </span>
            {caption}
            <span aria-hidden className="tscore-logo-more">
              ⋯
            </span>
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={props.onChoose}>{t('logos.replace')}</Menu.Item>
          {props.onMoveLeft && (
            <Menu.Item onClick={props.onMoveLeft}>{t('logos.moveLeft')}</Menu.Item>
          )}
          {props.onMoveRight && (
            <Menu.Item onClick={props.onMoveRight}>{t('logos.moveRight')}</Menu.Item>
          )}
          <Menu.Item onClick={props.onRemove}>{t('logos.remove')}</Menu.Item>
        </Menu.Dropdown>
      </Menu>
      {/* For the mouse, on hover. The ⋯ menu has the same for the keyboard. */}
      <Group gap={4} wrap="nowrap" className="tscore-logo-hover">
        <Button
          size="compact-xs"
          variant="default"
          tabIndex={-1}
          aria-label={t('logos.replaceName', { name: props.name })}
          onClick={props.onChoose}
        >
          {t('logos.replaceShort')}
        </Button>
        <ActionIcon
          size="sm"
          variant="default"
          tabIndex={-1}
          aria-label={t('logos.removeName', { name: props.name })}
          onClick={props.onRemove}
        >
          ×
        </ActionIcon>
      </Group>
      {props.error}
    </Box>
  );

  return (
    <li className="tscore-logo-item">
      {props.about ? (
        <Tooltip label={props.about} multiline w={260} openDelay={300}>
          {tile}
        </Tooltip>
      ) : (
        tile
      )}
      {/* Outside the tile's button, so its label stays what it says (the badge is described). */}
      {props.badge && (
        <Badge size="sm" variant="light" tt="none" maw={140} aria-hidden>
          {props.badge}
        </Badge>
      )}
      {props.about && <VisuallyHidden id={aboutId}>{props.about}</VisuallyHidden>}
    </li>
  );
}
