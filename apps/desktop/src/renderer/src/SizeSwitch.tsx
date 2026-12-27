import { SegmentedControl } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SCREEN_SIZES, type ScreenSize } from '../../shared/ipc';

/**
 * How large the screens are drawn, under Display in the top bar: to fit this laptop's screen, or a
 * little smaller or larger. Kept on this laptop, not in the event.
 */
export function SizeSwitch() {
  const { t } = useTranslation();
  const [size, setSize] = useState<ScreenSize>('fit');
  useEffect(() => {
    const ask = () => void window.tscore.screenSize().then(setSize);
    ask();
    // The keys (Ctrl and +, − or 0) change it too, and the page is a new size when they do.
    window.addEventListener('resize', ask);
    return () => window.removeEventListener('resize', ask);
  }, []);
  return (
    <SegmentedControl
      size="sm"
      aria-label={t('size.label')}
      value={size}
      onChange={(v) => {
        const chosen = SCREEN_SIZES.find((s) => s === v);
        if (!chosen) return;
        setSize(chosen);
        void window.tscore.chooseScreenSize(chosen);
      }}
      data={SCREEN_SIZES.map((value) => ({ value, label: t(`size.${value}`) }))}
    />
  );
}
