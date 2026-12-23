import { describe, expect, it } from 'vitest';
import { liveMessageText } from './live-message.js';

describe('the message on the big screen (#567)', () => {
  it('is one line, however it was typed or pasted', () => {
    expect(liveMessageText('  Presentation at 3:30 pm\r\nat the  club rooms. ')).toBe(
      'Presentation at 3:30 pm at the club rooms.',
    );
  });

  it('is null when there is nothing to say', () => {
    expect(liveMessageText('')).toBeNull();
    expect(liveMessageText(' \n ')).toBeNull();
    expect(liveMessageText(null)).toBeNull();
  });
});
