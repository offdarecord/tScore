import { Button, Tooltip } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { useTranslation } from 'react-i18next';
import { isMac } from './i18n';

/**
 * The "← All events" button (issue #157), the same on every screen that has one: top left,
 * above the page title (or at the top of the event sidebar), with a tinted background so it
 * reads as a button. A sub-screen names where it goes back to instead, e.g. "← Card types".
 * Alt+← (Option+← on a Mac) does the same from anywhere on the screen, as in a browser.
 */
export function BackButton(props: {
  readonly onBack: () => void;
  /** Where the button goes, if not All events: an already-translated screen name. */
  readonly to?: string;
}) {
  const { t } = useTranslation();
  const { onBack } = props;
  // Mantine's default ignores the key in text boxes, where Alt+← moves the cursor.
  useHotkeys([['alt+ArrowLeft', onBack]]);
  const keys = t(isMac ? 'common.backKeyMac' : 'common.backKey');
  return (
    <Tooltip
      label={t('common.backTip', { keys })}
      withArrow
      openDelay={300}
      events={{ hover: true, focus: true, touch: false }}
    >
      <Button
        variant="light"
        mb="sm"
        style={{ alignSelf: 'flex-start' }}
        onClick={onBack}
        leftSection={<span aria-hidden="true">←</span>}
        aria-keyshortcuts="Alt+ArrowLeft"
        data-back-button
      >
        {props.to ?? t('common.allEvents')}
      </Button>
    </Tooltip>
  );
}
