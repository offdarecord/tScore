/** The longest message for the live big screen (#567): one line, read from across a tent. */
export const LIVE_MESSAGE_MAX = 90;

/**
 * The desk's message as it is kept and shown: one line, with no space at either end. Null when
 * there is nothing to say, which takes the message off the big screen.
 */
export function liveMessageText(typed: string | null): string | null {
  return typed?.replace(/\s+/g, ' ').trim() || null;
}
