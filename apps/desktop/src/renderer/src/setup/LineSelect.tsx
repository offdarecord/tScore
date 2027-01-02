import { Group, Popover, Select } from '@mantine/core';
import { isLine, LINES, type ClassColour, type OwnColour } from '@tscore/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LineSwatch } from '../LineSwatch';
import { colourKey } from './colours';
import { colourName, MoreColours } from './MoreColours';
import type { ClassLineChoice } from './draft';

const NONE = 'none';
const MORE = 'more';

/**
 * Choose a class's colour at this event, or none, each shown with its square. The lines come
 * first, then colours the event's other classes use; "More colours…" opens the rest.
 */
export function LineSelect({
  label,
  value,
  used,
  onChange,
}: {
  /** The box's accessible name, e.g. "Colour for Trial 1". */
  readonly label: string;
  readonly value: ClassColour | 'none';
  /** Colours that aren't lines, already used in this event. */
  readonly used: readonly OwnColour[];
  readonly onChange: (line: ClassLineChoice) => void;
}) {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  // Counts the times it's opened, so it always starts at the dozen colours, not half-way through a mix.
  const [opened, setOpened] = useState(0);
  const colours = new Map<string, ClassColour>([...LINES, ...used].map((c) => [colourKey(c), c]));
  const chosen = value === NONE ? undefined : value;
  return (
    <Popover
      opened={more}
      onChange={setMore}
      position="left"
      width={530}
      withArrow
      trapFocus
      returnFocus
      // Still there if the page moves under it, half-way through a mix.
      hideDetached={false}
      shadow="md"
      // The box in the table is a Select with its own role; the panel is named below.
      withRoles={false}
    >
      <Popover.Target>
        <div>
          <Select
            aria-label={label}
            value={chosen ? colourKey(chosen) : NONE}
            allowDeselect={false}
            data={[
              { value: NONE, label: t('setup.lineNone') },
              ...[...colours].map(([key, c]) => ({ value: key, label: colourName(c, t) })),
              { value: MORE, label: t('setup.moreColours') },
            ]}
            leftSection={chosen ? <LineSwatch line={chosen} /> : undefined}
            renderOption={({ option }) => {
              const colour = colours.get(option.value);
              return (
                <Group gap="xs" wrap="nowrap">
                  {colour && <LineSwatch line={colour} />}
                  {option.label}
                </Group>
              );
            }}
            onChange={(v) => {
              if (v === MORE) {
                setOpened((n) => n + 1);
                setMore(true);
              } else if (v === NONE || isLine(v)) onChange(v);
              else {
                const own = colours.get(v ?? '');
                if (own) onChange(own);
              }
            }}
            // Every line, None and More colours… show without scrolling.
            maxDropdownHeight={460}
            // As wide as the longest name chosen, so none is cut off ("Schwarz", "Red and white").
            miw={112}
            styles={{ input: { width: 'auto', minWidth: '100%', fieldSizing: 'content' } }}
            leftSectionWidth={30}
            rightSectionWidth={26}
            comboboxProps={{ withinPortal: true, width: 'max-content' }}
          />
        </div>
      </Popover.Target>
      <Popover.Dropdown role="dialog" aria-label={label} maw="95vw">
        <MoreColours
          key={opened}
          title={label}
          value={chosen}
          onCancel={() => setMore(false)}
          onChoose={(colour) => {
            onChange(colour);
            setMore(false);
          }}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
