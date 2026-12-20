import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CARD_PROFILES, CARD_SHARE_PROFILE, type CardProfile } from '@tscore/core';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { eventCardTypes } from './real-card-files.js';

const CLUB: CardProfile = {
  ...(CARD_PROFILES.find((p) => p.id === 'tas-15') as CardProfile),
  id: 'example-club-15',
  name: 'Example club card',
  trust: 'assisted',
  blank_image: 'blank.png',
};
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

describe('the card types an event file carries (#550)', () => {
  it('reads each one, with its blank card picture, and tidies up after', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tscore-carried-'));
    const share = zipSync({
      [CARD_SHARE_PROFILE]: strToU8(JSON.stringify(CLUB)),
      'blank.png': PNG,
    });
    const file = join(dir, 'Example.tscore');
    writeFileSync(
      file,
      zipSync({
        'manifest.json': strToU8('{}'),
        'event.sqlite': strToU8('not read here'),
        'card-types/example-club-15.tscore-card': share,
      }),
    );
    const { cardTypes, done } = eventCardTypes(file);
    const carried = cardTypes.get('example-club-15');
    expect(carried?.profile.name).toBe('Example club card');
    expect(new Uint8Array(readFileSync(join(carried!.folder, 'blank.png')))).toEqual(PNG);
    done();
    expect(existsSync(carried!.folder)).toBe(false);
  });

  it('finds none in an event folder', () => {
    expect(eventCardTypes('/somewhere/event.sqlite').cardTypes.size).toBe(0);
  });
});
