import { Button, Popover, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorSchemeSwitch } from './ColorSchemeSwitch';
import { LanguageSwitch } from './LanguageSwitch';
import { SizeSwitch } from './SizeSwitch';

/**
 * Display, in the top bar of every screen: the screens' language, size, and Light or Dark. They're set
 * once on a laptop, so they sit behind a button. The globe is for someone who can't read the
 * language the screens are in.
 */
export function DisplayMenu() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      opened={open}
      onChange={setOpen}
      position="bottom-end"
      shadow="md"
      trapFocus
      returnFocus
      classNames={{ dropdown: 'ts-menu' }}
    >
      <Popover.Target>
        <Button
          variant="default"
          leftSection={<GlobeIcon />}
          rightSection={<span aria-hidden>▾</span>}
          onClick={() => setOpen((o) => !o)}
        >
          {t('app.display')}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        {/* A key pressed in here isn't for the screen behind: on the Scan desk, Esc reads again. */}
        <Stack gap="md" onKeyDown={(e) => e.key !== 'F1' && e.stopPropagation()}>
          <LanguageSwitch />
          <Stack gap={4}>
            <Text size="sm" fw={600} aria-hidden>
              {t('size.label')}
            </Text>
            <SizeSwitch />
          </Stack>
          <Stack gap={4}>
            <Text size="sm" fw={600} aria-hidden>
              {t('scheme.label')}
            </Text>
            <ColorSchemeSwitch />
          </Stack>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function GlobeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <g stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" />
      </g>
    </svg>
  );
}
