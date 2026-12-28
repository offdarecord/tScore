import { Kbd } from '@mantine/core';

/**
 * The label of a box or choice that has its own key, with the key drawn the way buttons draw
 * theirs. The key doesn't make the line taller, so the box still lines up with its neighbours.
 */
export function KeyLabel({ words, keyName }: { words: string; keyName: string }) {
  return (
    <>
      {words}{' '}
      <Kbd ml={4} style={{ verticalAlign: 'middle' }}>
        {keyName}
      </Kbd>
    </>
  );
}
