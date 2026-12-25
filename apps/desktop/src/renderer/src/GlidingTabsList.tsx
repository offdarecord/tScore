import { FloatingIndicator, Tabs } from '@mantine/core';
import { useState, type ReactNode } from 'react';

/**
 * A `Tabs.List` whose highlight slides to the tab picked, so the eye follows it. Use it inside
 * `Tabs`, with the same `value`. The tabs still wrap onto more lines when there are many.
 */
export function GlidingTabsList(props: {
  readonly value: string | null;
  readonly children: ReactNode;
}) {
  const [list, setList] = useState<HTMLDivElement | null>(null);
  // Mantine's own id for a tab: the tab's box is there already, whichever is picked.
  const picked = list?.querySelector<HTMLElement>(
    `[role="tab"][id$="-tab-${CSS.escape(props.value ?? '')}"]`,
  );
  return (
    <Tabs.List ref={setList} className="ts-gliding-tabs">
      <FloatingIndicator
        target={picked ?? null}
        parent={list}
        transitionDuration={200}
        className="ts-gliding-tabs-highlight"
        aria-hidden
      />
      {props.children}
    </Tabs.List>
  );
}
