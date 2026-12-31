/**
 * Child process for the kill test (kill.test.ts). Opens the event in argv[2] and records cards
 * as fast as it can, printing "saved <n>" after each commit, until it's killed. With "review" in
 * argv[3], each card comes in with two sections to decide, and both are then decided together, as
 * the Review queue does (#603): "saved" is printed once they are.
 */
import { EventStore } from './event-store.js';
import { testContext } from './test-support.js';

const store = EventStore.open(process.argv[2] ?? '', testContext());
const review = process.argv[3] === 'review';
let saved = 0;
for (const e of store.entries()) {
  for (const lap of [1, 2]) {
    const card = { number: e.number, day: 1, lap };
    store.recordCard({
      ...card,
      scores: review ? [0, null, null, 3] : [0, 1, 2, 3],
      source: 'scan',
    });
    if (review) {
      store.together(() => {
        store.correctScore({ ...card, section: 2, value: 1, source: 'review' });
        store.correctScore({ ...card, section: 3, value: 2, source: 'review' });
      });
    }
    saved += 1;
    process.stdout.write(`saved ${saved}\n`);
  }
}
store.close();
