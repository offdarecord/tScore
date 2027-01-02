import {
  Button,
  ColorPicker,
  Group,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  EXTRA_COLOURS,
  extraColourOf,
  MAX_COLOUR_NAME,
  ownColour,
  type ClassColour,
  type ExtraColour,
  type OwnColour,
} from '@tscore/core';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LineSwatch } from '../LineSwatch';
import { nearestColour } from './colours';

/** What a colour is called on screen: "Green", "Purple", or what the desk called it. */
export function colourName(colour: ClassColour, t: TFunction): string {
  const key = typeof colour === 'string' ? colour : extraColourOf(colour);
  return key ? t(`setup.lineName.${key}`) : ((colour as OwnColour).name ?? '');
}

interface Props {
  /** Which class it's for: "Colour for Trial 1". */
  readonly title: string;
  readonly value: ClassColour | undefined;
  readonly onChoose: (colour: OwnColour) => void;
  readonly onCancel: () => void;
}

/** A dozen more colours, one click each, and a way to mix any other. */
export function MoreColours(props: Props) {
  const { title, value, onChoose, onCancel } = props;
  const { t } = useTranslation();
  const own = typeof value === 'object' ? value : undefined;
  const [mixing, setMixing] = useState(own?.name !== undefined);
  if (mixing) return <MixColour {...props} />;
  return (
    <Stack gap="sm">
      <Text fw={700}>{title}</Text>
      <SimpleGrid cols={4} spacing="xs" verticalSpacing="xs">
        {(Object.entries(EXTRA_COLOURS) as [ExtraColour, string][]).map(([key, hex]) => (
          <UnstyledButton key={key} ta="center" onClick={() => onChoose({ hex })}>
            <LineSwatch line={{ hex }} size={34} width="100%" />
            <Text size="sm" mt={4}>
              {t(`setup.lineName.${key}`)}
            </Text>
          </UnstyledButton>
        ))}
      </SimpleGrid>
      <Group justify="space-between">
        <Button variant="subtle" onClick={() => setMixing(true)}>
          {t('setup.mixColour')}
        </Button>
        <Button variant="default" onClick={onCancel}>
          {t('setup.cancel')}
        </Button>
      </Group>
    </Stack>
  );
}

/** Any colour at all, with a name to print beside it. */
function MixColour({ title, value, onChoose, onCancel }: Props) {
  const { t } = useTranslation();
  const own = typeof value === 'object' ? value : undefined;
  const [code, setCode] = useState(own?.hex ?? EXTRA_COLOURS.purple);
  // Until the desk types a name, it's that of the nearest colour.
  const [typed, setTyped] = useState(own?.name);
  const [tried, setTried] = useState(false);
  const hex = ownColour(code)?.hex;
  const name = typed ?? (hex ? t(`setup.lineName.${nearestColour(hex)}`) : '');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // This panel sits inside the setup form as far as React is concerned.
        e.stopPropagation();
        setTried(true);
        const colour = ownColour(code, name.trim());
        if (colour?.name) onChoose(colour);
      }}
    >
      <Stack gap="sm">
        <Text fw={700}>{title}</Text>
        <ColorPicker
          fullWidth
          format="hex"
          value={hex ?? EXTRA_COLOURS.purple}
          onChange={setCode}
          saturationLabel={t('setup.colourShade')}
          hueLabel={t('setup.colourHue')}
        />
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <TextInput
            label={t('setup.colourCode')}
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            error={tried && !hex && t('setup.colourCodeWrong')}
            maxLength={7}
            w={150}
          />
          <TextInput
            label={t('setup.colourName')}
            data-autofocus
            value={name}
            onChange={(e) => setTyped(e.currentTarget.value)}
            error={tried && !name.trim() && t('setup.colourNameMissing')}
            maxLength={MAX_COLOUR_NAME}
            flex={1}
          />
        </Group>
        <Text size="sm" c="dimmed">
          {t('setup.colourNameHelp')}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            {t('setup.cancel')}
          </Button>
          <Button type="submit">{t('setup.useColour')}</Button>
        </Group>
      </Stack>
    </form>
  );
}
