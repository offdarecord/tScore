import { describe, expect, it } from 'vitest';
import { newEventSetup } from '../setup-defaults.js';
import { ImportError } from './extract.js';
import {
  ENTRY_PLACE_SOURCE,
  entryPlaceDetails,
  readEntryPlaceEntrants,
  readEntryPlaceEvents,
} from './entry-place.js';
import { planImport } from './plan.js';

// Answers shaped like Entry Place's scoring API. Every name and value is invented.

/** One entrant, with the basic export's ten columns. */
function entrant(over: Record<string, string | null> = {}): Record<string, string | null> {
  return {
    'Entry Group': 'Rider',
    Class: 'Trial 3 (B Grade)',
    Competitive: 'Y',
    'First Name': 'Alex',
    'Last Name': 'Example',
    Club: 'Example MCC',
    Machine: 'Example 250',
    'Licence Number': '100001',
    'Licence Expiry': '2027-06-30',
    'Licence Notes': 'free text that must never be kept',
    ...over,
  };
}

describe('readEntryPlaceEntrants', () => {
  it('reads the basic entry list through the Entryplace preset', () => {
    const { list } = readEntryPlaceEntrants({
      entrants: [
        entrant(),
        entrant({ 'First Name': 'Sam', 'Last Name': 'Sample', Competitive: 'No award' }),
      ],
    });
    expect(list.presetId).toBe('entryplace');
    expect(list.source).toBe(ENTRY_PLACE_SOURCE);
    expect(list.rows).toHaveLength(2);
    expect(list.rows[0]).toMatchObject({
      given_name: 'Alex',
      family_name: 'Example',
      class: 'Trial 3 (B Grade)',
      club: 'Example MCC',
      machine: 'Example 250',
      licence: '100001',
    });
    expect(list.rows[1]?.competition_status).toBe('No award');
  });

  it('keeps only the columns the preset declares, and counts the rest', () => {
    const { list, dropped } = readEntryPlaceEntrants({
      entrants: [
        {
          ...entrant(),
          Email: 'nobody@example.invalid',
          'Date of Birth': '2000-01-01',
          'Existing Medical Conditions': 'invented',
        },
      ],
    });
    const kept = JSON.stringify(list);
    for (const leaked of ['nobody@', '2000-01-01', 'invented', 'free text', '2027-06-30']) {
      expect(kept).not.toContain(leaked);
    }
    // Licence Expiry, Licence Notes, and the three padded fields.
    expect(dropped).toBe(5);
  });

  it('turns observers and minders into skipped rows, as the file import does', () => {
    const { list } = readEntryPlaceEntrants({
      entrants: [
        entrant(),
        entrant({ 'Entry Group': 'Observer', 'First Name': 'Obi' }),
        entrant({ Class: 'Minder', 'First Name': 'Min' }),
      ],
    });
    const plan = planImport(list, newEventSetup('2027-02-14'), [], {});
    expect(plan.entries).toHaveLength(1);
  });

  it('treats null and missing values as empty', () => {
    const { list } = readEntryPlaceEntrants({
      entrants: [{ Class: 'Trial 4', 'First Name': 'Jo', 'Last Name': 'Doe', Club: null }],
    });
    expect(list.rows[0]?.club).toBeUndefined();
    expect(list.rows[0]?.given_name).toBe('Jo');
  });

  it('accepts an event with no entrants yet', () => {
    expect(readEntryPlaceEntrants({ entrants: [] }).list.rows).toEqual([]);
  });

  it('refuses an answer it does not understand', () => {
    for (const body of [
      null,
      {},
      { entrants: 'x' },
      { entrants: [1] },
      { entrants: [{ Class: {} }] },
    ]) {
      expect(() => readEntryPlaceEntrants(body)).toThrow(ImportError);
    }
    try {
      readEntryPlaceEntrants({});
    } catch (err) {
      expect((err as ImportError).code).toBe('ENTRY_PLACE_BAD_ANSWER');
    }
  });
});

describe('readEntryPlaceEvents', () => {
  it('lists events with their club, leaving out rows it cannot use', () => {
    const page = readEntryPlaceEvents({
      events: [
        {
          id: '4821',
          name: ' 2027 Example Trial Round 1 ',
          code: '2027ExampleRd1',
          start_date: '2027-02-14',
          end_date: '2027-02-14',
          timezone: 'Australia/Melbourne',
          organisation: { id: 'o1', slug: 'example-mcc', name: 'Example MCC' },
        },
        { id: '', name: 'No id', start_date: '2027-03-01', end_date: '2027-03-01' },
        { id: '9', name: 'Bad date', start_date: '14/02/2027', end_date: '2027-02-14' },
        'not an event',
      ],
    });
    expect(page.events).toEqual([
      {
        id: '4821',
        name: '2027 Example Trial Round 1',
        startDate: '2027-02-14',
        endDate: '2027-02-14',
        organisation: 'Example MCC',
        organisationId: 'o1',
        code: '2027ExampleRd1',
      },
    ]);
  });

  it('lists an event with no club id or code', () => {
    const { events } = readEntryPlaceEvents({
      events: [
        {
          id: '1',
          name: 'Example',
          code: null,
          start_date: '2027-02-14',
          end_date: '2027-02-14',
          organisation: { name: 'Example MCC' },
        },
      ],
    });
    expect(events[0]).not.toHaveProperty('organisationId');
    expect(events[0]).not.toHaveProperty('code');
  });

  it('refuses an answer with no list', () => {
    expect(() => readEntryPlaceEvents({ data: [] })).toThrow(ImportError);
  });
});

describe('entryPlaceDetails', () => {
  const event = {
    id: '1',
    name: '2027 Example Two Day',
    startDate: '2027-02-28',
    endDate: '2027-03-01',
    organisation: ' Example MCC ',
  };

  it("fills in the name, club, every day's date and Entry Place's own code", () => {
    expect(entryPlaceDetails({ ...event, code: '2027ExampleRd1' }, 3)).toEqual({
      name: '2027 Example Two Day',
      code: '2027EXAMPLERD1',
      club: 'Example MCC',
      dates: ['2027-02-28', '2027-03-01'],
    });
  });

  it.each([undefined, '', '--', 'é', 'X'])('makes a code from the name when it has %j', (code) => {
    expect(entryPlaceDetails({ ...event, ...(code !== undefined && { code }) }, 3).code).toBe(
      '2027ETD',
    );
  });

  it('keeps to the most days an event can have, and copes with dates the wrong way round', () => {
    expect(entryPlaceDetails({ ...event, endDate: '2027-04-01' }, 3).dates).toHaveLength(3);
    expect(entryPlaceDetails({ ...event, endDate: '2027-01-01' }, 3).dates).toEqual(['2027-02-28']);
  });
});
