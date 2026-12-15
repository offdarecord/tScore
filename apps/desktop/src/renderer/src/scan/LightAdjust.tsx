import { Alert, Switch, Text } from '@mantine/core';
import {
  LightAdjuster,
  lightControl,
  lightRange,
  passMarks,
  type FrameMeasures,
  type LightDecision,
} from '@tscore/vision';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CameraState } from '../camera/camera';
import { loadSetup, windowStore } from '../camera/setupStore';

/** Where "Adjust the camera for the light" is remembered on this laptop. */
const ON_KEY = 'tscore.scan.adjustLight';

function savedOn(): boolean {
  try {
    return localStorage.getItem(ON_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** A change in a control's value, signed as people write it: "+8", "−8". */
function signed(n: number): string {
  const r = Math.round(n * 100) / 100;
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0';
}

export interface LightAdjust {
  readonly on: boolean;
  setOn(on: boolean): void;
  /** A card the desk read: its measures (once per card). */
  add(measures: FrameMeasures | undefined): void;
  /** Between cards, with the mat clear: step the camera if the light needs it. */
  between(): void;
  /** A frame of a card lying still that can't be read: step down if its paper is burnt out. */
  unread(measures: FrameMeasures): void;
  /** No such card there any more. */
  unreadOver(): void;
  /** The control stepped, and how far from where the desk found it. */
  readonly note: { readonly control: string; readonly change: number } | null;
  /** tScore's control is at its end: the camera's own button is needed. */
  readonly advice: 'bright' | 'dark' | null;
}

/**
 * The scan desk keeping the camera's brightness right as the light changes (#326): it watches
 * each card's measures, and between cards steps the camera's exposure compensation or
 * brightness, a little at a time. A card it can't read because its paper is burnt out to white
 * has the camera stepped down while it lies there. Off keeps the camera exactly as Camera setup left it.
 */
export function useLightAdjust(cam: CameraState | null, cameraName: string): LightAdjust {
  const [on, setOnState] = useState(savedOn);
  // What the desk says, for the camera it was said about.
  const [noteFor, setNoteState] = useState<{ key: string | null; note: LightAdjust['note'] }>();
  const [adviceFor, setAdviceState] = useState<{
    key: string | null;
    advice: LightAdjust['advice'];
  }>();
  const adjuster = useRef<LightAdjuster | null>(null);
  // Where the desk found the control, to put it back when switched off.
  const start = useRef<{ control: string; value: number } | null>(null);
  const last = useRef<FrameMeasures | null>(null);
  const busy = useRef(false);
  const key = cam?.key ?? null;
  const setNote = (note: LightAdjust['note']) => setNoteState({ key, note });
  const setAdvice = (advice: LightAdjust['advice']) => setAdviceState({ key, advice });
  const camRef = useRef(cam);
  useEffect(() => {
    camRef.current = cam;
  });

  // Another camera: start again.
  useEffect(() => {
    adjuster.current = null;
    start.current = null;
    last.current = null;
  }, [key]);

  const adjusterNow = () => {
    if (!adjuster.current) {
      const store = windowStore();
      const record = key && store ? loadSetup(store, key) : null;
      // The paper level the blank card step passed with (#323); the check's own marks otherwise.
      const paper = record?.steps.card === true ? (record.measures?.paper ?? null) : null;
      adjuster.current = new LightAdjuster(lightRange(passMarks(), paper));
    }
    return adjuster.current;
  };

  const log = (d: Exclude<LightDecision, { kind: 'none' }>) => {
    const m = last.current;
    void window.tscore
      ?.cameraLightAdjusted?.({
        camera: cameraName,
        what: d.kind === 'step' ? 'adjusted' : 'button',
        why: d.why,
        ...(d.kind === 'step' && { control: d.control, from: d.from, to: d.to }),
        ...(m && {
          measures: { paper: m.paper, matShare: m.matShare, columnShare: m.columnShare },
        }),
      })
      .catch(() => undefined);
  };

  /** The camera's track, when its light is being kept right and no step is on its way. */
  const trackNow = () => (on && !busy.current ? camRef.current?.track() : null) ?? null;
  const controlOf = (track: MediaStreamTrack) =>
    lightControl(
      (track.getCapabilities?.() ?? {}) as Record<string, unknown>,
      (track.getSettings?.() ?? {}) as Record<string, unknown>,
    );
  /** Does what was decided: a step of the camera's control, or asking for its button. */
  const act = (track: MediaStreamTrack, d: LightDecision) => {
    if (d.kind === 'none') return;
    if (d.kind === 'button') {
      setAdvice(d.why);
      log(d);
      return;
    }
    busy.current = true;
    void track
      .applyConstraints({ advanced: [{ [d.control]: d.to }] } as MediaTrackConstraints)
      .then(() => {
        if (start.current?.control !== d.control)
          start.current = { control: d.control, value: d.from };
        setNote({ control: d.control, change: d.to - start.current.value });
        setAdvice(null);
        log(d);
      })
      .catch(() => undefined)
      .finally(() => {
        busy.current = false;
      });
  };

  return {
    on,
    setOn: (next) => {
      setOnState(next);
      try {
        localStorage.setItem(ON_KEY, next ? 'on' : 'off');
      } catch {
        // Not remembered: fine.
      }
      if (next) return;
      // Off: the camera goes back to where the desk found it.
      const was = start.current;
      const track = camRef.current?.track();
      if (was && track) {
        void track
          .applyConstraints({ advanced: [{ [was.control]: was.value }] } as MediaTrackConstraints)
          .catch(() => undefined);
      }
      start.current = null;
      adjuster.current = null;
      setNote(null);
      setAdvice(null);
    },
    add: (measures) => {
      if (!on || !camRef.current || !measures) return;
      last.current = measures;
      adjusterNow().add(measures);
    },
    between: () => {
      const track = trackNow();
      if (!track) return;
      const a = adjusterNow();
      a.unreadOver();
      if (a.judged() === 'ok') setAdvice(null);
      act(track, a.decide(controlOf(track), true));
    },
    unread: (measures) => {
      const track = trackNow();
      if (!track) return;
      last.current = measures;
      act(track, adjusterNow().unread(measures, controlOf(track)));
    },
    unreadOver: () => adjuster.current?.unreadOver(),
    note: noteFor?.key === key ? noteFor.note : null,
    advice: adviceFor?.key === key ? adviceFor.advice : null,
  };
}

/** The switch, the note of what was adjusted, and the advice to press the camera's button. */
export function LightAdjustControls({ light }: { light: LightAdjust }) {
  const { t } = useTranslation();
  return (
    <>
      <Switch
        label={t('scan.light.switch')}
        description={t('scan.light.help')}
        checked={light.on}
        onChange={(e) => light.setOn(e.currentTarget.checked)}
      />
      {light.on && light.note && light.note.change !== 0 && (
        <Text size="sm" c="dimmed" data-testid="light-note">
          {t(
            light.note.control === 'exposureCompensation'
              ? 'scan.light.exposureNote'
              : 'scan.light.brightnessNote',
            { change: signed(light.note.change) },
          )}
        </Text>
      )}
      {light.on && light.advice && (
        <Alert color="yellow" data-testid="light-advice">
          {t(light.advice === 'bright' ? 'scan.light.tooBright' : 'scan.light.tooDark')}
        </Alert>
      )}
    </>
  );
}
