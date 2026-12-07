import i18next from '../i18n';
import type { ScanRider } from '../../../shared/ipc';

/**
 * How the scan desk found a card's rider (#313), in words: "Rider from the QR code", "Rider from
 * the printed number (confirmed)", "Rider typed". Null for a card scanned before 0.9.4.
 */
export function riderFoundWords(rider: ScanRider | undefined): string | null {
  if (!rider) return null;
  if (rider.by === 'qr') return i18next.t('scan.riderBy.qr');
  if (rider.by === 'typed') return i18next.t('scan.riderBy.typed');
  return rider.accepted === false && rider.suggested !== undefined
    ? i18next.t('scan.riderBy.printedChanged', { suggested: rider.suggested })
    : i18next.t('scan.riderBy.printed');
}
