import { NativeSelect } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_NAMES } from '../../shared/i18n';
import { isMac, switchLanguage } from './i18n';

/** The select's value for "match the laptop's language". */
const MATCH = 'match';

/**
 * The screens' language, in the top bar beside Light / Dark (#310): Match Windows (the laptop's
 * language) or one tScore ships, each listed by its own name. Kept on this laptop, not in the
 * event; published output follows the event's results language instead (Event setup). The
 * screens change at once, without a reload, so nothing typed is lost.
 */
export function LanguageSwitch() {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string>(MATCH);
  useEffect(() => {
    void window.tscore.languageChoice().then((c) => setChosen(c.chosen ?? MATCH));
  }, []);
  const choose = async (value: string) => {
    setChosen(value);
    const c = await window.tscore.chooseLanguage(value === MATCH ? null : value);
    await switchLanguage(c.showing);
  };
  return (
    <NativeSelect
      size="xs"
      aria-label={t('language.label')}
      value={chosen}
      onChange={(e) => void choose(e.currentTarget.value)}
      data={[
        { value: MATCH, label: isMac ? t('language.matchSystem') : t('language.matchWindows') },
        ...Object.entries(LANGUAGE_NAMES).map(([value, label]) => ({ value, label })),
      ]}
    />
  );
}
