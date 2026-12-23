import { Button } from '@mantine/core';
import i18next from '../i18n';
import type { LiveWindow } from './useLiveWindow';

/** Results' "Show live scores": opens the big-screen window. `LiveBox` takes over while it's open. */
export function LiveScreenButton({ live }: { readonly live: LiveWindow }) {
  if (!live.state || live.state.open) return null;
  return (
    <Button variant="default" autoFocus={live.byDesk} onClick={live.toggle}>
      {i18next.t('live.show')}
    </Button>
  );
}
