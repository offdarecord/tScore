import { Group, Select } from '@mantine/core';
import { isLine, LINES, type Line } from '@tscore/core';
import { useTranslation } from 'react-i18next';
import { LineSwatch } from '../LineSwatch';
import type { ClassLineChoice } from './draft';

/** Choose the line colour a class rides at this event, or none, each shown with its square. */
export function LineSelect({
  label,
  value,
  onChange,
}: {
  /** The box's accessible name, e.g. "Line for Trial 1". */
  readonly label: string;
  readonly value: Line | 'none';
  readonly onChange: (line: ClassLineChoice) => void;
}) {
  const { t } = useTranslation();
  const words = (v: string) => (isLine(v) ? t(`setup.lineName.${v}`) : t('setup.lineNone'));
  return (
    <Select
      aria-label={label}
      value={value}
      allowDeselect={false}
      data={[...LINES, 'none'].map((v) => ({ value: v, label: words(v) }))}
      leftSection={isLine(value) ? <LineSwatch line={value} /> : undefined}
      renderOption={({ option }) => (
        <Group gap="xs" wrap="nowrap">
          {isLine(option.value) && <LineSwatch line={option.value} />}
          {option.label}
        </Group>
      )}
      onChange={(v) => {
        if (v === 'none' || isLine(v)) onChange(v);
      }}
      // As wide as the longest name chosen, so none is cut off ("Schwarz", "Red and white").
      miw={112}
      styles={{ input: { width: 'auto', minWidth: '100%', fieldSizing: 'content' } }}
      leftSectionWidth={30}
      rightSectionWidth={26}
      comboboxProps={{ withinPortal: true, width: 'max-content' }}
    />
  );
}
