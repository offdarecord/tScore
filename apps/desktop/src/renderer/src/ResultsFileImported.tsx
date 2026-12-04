import { Button, Group, List, Modal, Stack, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { ImportedResultsInfo } from '../../shared/ipc';

/**
 * After a results file is imported (#146): what tScore left out of it, and where its places
 * differ from the ones the file printed. Shown before the new event opens, so the desk reads it.
 */
export function ResultsFileImported(props: { imported: ImportedResultsInfo; onOpen: () => void }) {
  const { imported, onOpen } = props;
  const { t } = useTranslation();
  return (
    <Modal
      opened
      onClose={onOpen}
      size="lg"
      closeButtonProps={{ 'aria-label': t('app.close') }}
      title={t('resultsFile.title', { name: imported.event.setup.event.name })}
    >
      <Stack gap="md">
        <Text>{imported.final ? t('resultsFile.final') : t('resultsFile.provisional')}</Text>
        {imported.differences.length > 0 && (
          <section aria-labelledby="results-file-differences">
            <Title order={3} size="h5" id="results-file-differences" mb={4}>
              {t('resultsFile.differences', { count: imported.differences.length })}
            </Title>
            <List size="sm" spacing={2}>
              {imported.differences.slice(0, 30).map((d) => (
                <List.Item key={d}>{d}</List.Item>
              ))}
            </List>
          </section>
        )}
        {imported.notes.length > 0 && (
          <section aria-labelledby="results-file-notes">
            <Title order={3} size="h5" id="results-file-notes" mb={4}>
              {t('resultsFile.notes')}
            </Title>
            <List size="sm" spacing={2}>
              {imported.notes.slice(0, 30).map((n) => (
                <List.Item key={n}>{n}</List.Item>
              ))}
            </List>
          </section>
        )}
        <Group justify="flex-end">
          <Button onClick={onOpen} data-autofocus>
            {t('resultsFile.open')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
