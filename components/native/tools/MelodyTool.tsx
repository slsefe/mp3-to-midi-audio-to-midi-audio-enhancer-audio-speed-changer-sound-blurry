"use client";

// Random melody generator: key, scale, tempo and length compose a melody on the
// piano roll, played by the synth and downloaded as a Standard MIDI File.

import { useState } from "react";
import { ToolFrame, Field } from "@/components/Layout";
import { generateMelody, keyName, melodyLengthSeconds, type ScaleId } from "@/lib/audio/melody";
import type { Note } from "@/lib/audio/midi";
import { renderNotesToWav } from "@/lib/audio/synth";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { downloadMidi, type MidiNote } from "@/lib/midi";
import { ErrorLine, PianoRoll, Progress, ResultShell, Transport, useObjectUrl, RunAction } from "./ui";

const KEYS = ["C", "G", "D", "A", "F", "Bb", "Eb"].map((name) => ({ name, pitch: ({ C: 0, G: 7, D: 2, A: 9, F: 5, Bb: 10, Eb: 3 } as Record<string, number>)[name] }));
const SCALES: { value: ScaleId; label: string }[] = [
  { value: "major", label: "Major" },
  { value: "minor", label: "Minor" },
  { value: "pentatonic-major", label: "Major pentatonic" },
  { value: "pentatonic-minor", label: "Minor pentatonic" },
  { value: "dorian", label: "Dorian" },
  { value: "blues", label: "Blues" },
];
type Run = { state: "idle" | "working" | "done" | "error"; percent: number; error: string | null };

/** A genre or scene page's settings: the same engine started from its own key, scale, tempo, length, range and rhythm. */
export type MelodyPreset = { slug: string; scale: ScaleId; bpm: number; bars: number; range: number; rhythm: "steady" | "mixed" | "syncopated"; key: string };
const KEY_PITCH: Record<string, number> = { C: 0, G: 7, D: 2, A: 9, F: 5, Bb: 10, Eb: 3 };

export function MelodyTool({ t, preset }: { t: UiStrings; preset?: MelodyPreset }) {
  const [key, setKey] = useState(preset ? KEY_PITCH[preset.key] ?? 0 : 0);
  const [scale, setScale] = useState<ScaleId>(preset?.scale ?? "major");
  const [bpm, setBpm] = useState(String(preset?.bpm ?? 100));
  const [bars, setBars] = useState(String(preset?.bars ?? 4));
  const [run, setRun] = useState<Run>({ state: "idle", percent: 0, error: null });
  const [result, setResult] = useState<{ notes: Note[]; blob: Blob; seconds: number } | null>(null);
  const outUrl = useObjectUrl(result?.blob ?? null);

  const start = () => {
    if (run.state === "working") return;
    const barsValue = Number(bars);
    const bpmValue = Number(bpm);
    if (!Number.isInteger(barsValue) || barsValue < 1 || barsValue > 16) {
      setRun({ state: "error", percent: 0, error: t.melodyRangeError });
      return;
    }
    if (!Number.isFinite(bpmValue) || bpmValue < 40 || bpmValue > 240) {
      setRun({ state: "error", percent: 0, error: t.melodyRange });
      return;
    }
    setRun({ state: "working", percent: 20, error: null });
    setResult(null);
    (async () => {
      try {
        const notes = generateMelody({ scale, key, bars: barsValue, bpm: bpmValue, seed: Date.now() % 2147483647, range: preset?.range ?? 12, rhythm: preset?.rhythm ?? "mixed" });
        setRun((r) => ({ ...r, percent: 55 }));
        await new Promise<void>((resolve) => setTimeout(resolve, 30));
        const blob = renderNotesToWav(notes.map((n) => ({ midi: n.midi, pitch: n.midi, start: n.start, end: n.end, velocity: n.velocity })), melodyLengthSeconds(barsValue, bpmValue), "melody");
        setResult({ notes, blob, seconds: melodyLengthSeconds(barsValue, bpmValue) });
        setRun({ state: "done", percent: 100, error: null });
      } catch {
        setRun({ state: "error", percent: 0, error: t.processingError });
      }
    })();
  };

  const state = run.state === "working" ? "working" : run.state === "error" ? "error" : run.state === "done" ? "success" : "idle";

  return (
    <ToolFrame id="tool" label={t.melodyStart} state={state} input={<>
      <div className="tool-settings">
        <Field label={t.key} htmlFor="key">
          <select id="key" value={key} onChange={(e) => setKey(Number(e.target.value))}>
            {KEYS.map((k) => <option key={k.name} value={k.pitch}>{k.name}</option>)}
          </select>
        </Field>
        <Field label={t.scale} htmlFor="scale">
          <select id="scale" value={scale} onChange={(e) => setScale(e.target.value as ScaleId)}>
            {SCALES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Field>
        <Field label={t.tempo} htmlFor="bpm" value={formatMessage(t.bpm, { value: bpm })}>
          <input id="bpm" type="number" inputMode="numeric" min={40} max={240} step={1} value={bpm} onChange={(e) => setBpm(e.target.value)} />
        </Field>
        <Field label={t.bars} htmlFor="bars" value={formatMessage(t.barsValue, { value: bars })}>
          <input id="bars" type="number" inputMode="numeric" min={1} max={16} step={1} value={bars} onChange={(e) => setBars(e.target.value)} />
        </Field>
      </div>
      <RunAction onClick={start} disabled={run.state === "working"}>{run.state === "done" ? t.anotherMelody : t.melodyStart}</RunAction>
    </>} result={<ResultShell state={state}>
      {run.state === "working" ? <Progress label={t.melodyWorking} percent={run.percent} /> : null}
      {run.state === "error" ? <ErrorLine message={run.error ?? ""} /> : null}
      {run.state === "done" && result ? <>
        <PianoRoll notes={result.notes} duration={result.seconds} label={t.melodyResult} />
        {outUrl ? <Transport src={outUrl} t={t} name={t.playMelody} /> : null}
        <button type="button" className="ss-secondary" onClick={() => downloadMidi(result.notes as unknown as MidiNote[], preset ? `${preset.slug}.mid` : "melody.mid")}>{t.melodyDownload}</button>
      </> : null}
    </ResultShell>} />
  );
}
