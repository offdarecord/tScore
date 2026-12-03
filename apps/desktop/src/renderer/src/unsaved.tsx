import { Button, Group, Modal, Text } from '@mantine/core';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

/**
 * One shared "unsaved changes" guard (#152). A screen with its own Save button says when it has
 * unsaved changes (`useUnsavedChanges`); anything that leaves the screen goes through `leave`,
 * which asks Save / Don't save / Keep editing first. Closing the window asks the same.
 */

interface Form {
  /** The screen's name in the question, e.g. "Event setup". */
  readonly screen: string;
  /** Save as the screen's Save button does: true when saved, false to stay and show why. */
  readonly save: () => Promise<boolean>;
}

interface Guard {
  register(form: Form | null): void;
  leave(go: () => void): void;
}

const GuardContext = createContext<Guard>({ register: () => {}, leave: (go) => go() });

export function UnsavedProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const form = useRef<Form | null>(null);
  const [asking, setAsking] = useState<{ screen: string; go: () => void } | null>(null);
  const [saving, setSaving] = useState(false);

  const register = useCallback((next: Form | null) => {
    form.current = next;
    void window.tscore.setUnsaved(next !== null);
  }, []);
  const leave = useCallback((go: () => void) => {
    const f = form.current;
    if (f) setAsking({ screen: f.screen, go });
    else go();
  }, []);

  useEffect(() => {
    // After a reload nothing is unsaved yet; the window closes when it asks.
    void window.tscore.setUnsaved(false);
    return window.tscore.onCloseRequested(() => leave(() => void window.tscore.closeWindow()));
  }, [leave]);

  const keepEditing = () => {
    if (!saving) setAsking(null);
  };
  const dontSave = () => {
    const go = asking?.go;
    register(null);
    setAsking(null);
    go?.();
  };
  const save = async () => {
    const f = form.current;
    const go = asking?.go;
    if (!f || !go) return;
    setSaving(true);
    let ok: boolean;
    try {
      ok = await f.save();
    } finally {
      setSaving(false);
    }
    setAsking(null);
    // Not saved (something on the form isn't right yet): stay, and the form shows why.
    if (!ok) return;
    register(null);
    go();
  };

  const guard = useMemo(() => ({ register, leave }), [register, leave]);
  return (
    <GuardContext.Provider value={guard}>
      {children}
      <Modal
        opened={asking !== null}
        onClose={keepEditing}
        title={t('unsaved.title', { screen: asking?.screen ?? '' })}
        // Esc, or Keep editing: no separate close button with the same meaning.
        withCloseButton={false}
      >
        <Text mb="lg">{t('unsaved.body')}</Text>
        <Group gap="sm">
          <Button onClick={() => void save()} loading={saving} data-autofocus>
            {t('unsaved.save')}
          </Button>
          <Button variant="default" onClick={dontSave} disabled={saving}>
            {t('unsaved.dontSave')}
          </Button>
          <Button variant="default" onClick={keepEditing} disabled={saving}>
            {t('unsaved.keepEditing')}
          </Button>
        </Group>
      </Modal>
    </GuardContext.Provider>
  );
}

/** Ask before leaving: `leave(go)` runs `go` now, or after the unsaved-changes question. */
export function useLeave(): (go: () => void) => void {
  return useContext(GuardContext).leave;
}

/**
 * A screen with its own Save button: while `unsaved`, leaving it (or closing the window) asks
 * first. `save` saves as the Save button does and says whether it worked.
 */
export function useUnsavedChanges(unsaved: boolean, screen: string, save: () => Promise<boolean>) {
  const { register } = useContext(GuardContext);
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (!unsaved) return;
    register({ screen, save: () => latest.current() });
    return () => register(null);
  }, [unsaved, screen, register]);
}
