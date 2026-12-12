"use client";

// Muffled audio maker: a preset and two numbers turn the visitor's file into a
// muffled copy, heard before and after and downloaded as WAV or MP3.

import { useState } from "react";
import { ToolFrame, Field } from "@/components/Layout";
import { muffle, silentBed, type MufflePreset } from "@/lib/audio/effects";
import { encodeWav } from "@/lib/audio/wav";
import { baseName } from "@/lib/audio/encode";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { useSource } from "./useSource";
import { ErrorLine, Figures, Progress, ResultShell, SourceField, Transport, formatTime, useObjectUrl } from "./ui";
import { FileId, AudioDownloads } from "./parts";

const PRESETS: Record<MufflePreset, { cutoff: number; intensity: number; label: "muffledWall" | "muffledUnderwater" | "muffledRoom" | "muffledCustom" }> = {
  wall: { cutoff: 800, intensity: 80, label: "muffledWall" },
  underwater: { cutoff: 500, intensity: 90, label: "muffledUnderwater" },
  room: { cutoff: 1200, intensity: 60, label: "muffledRoom" },
  custom: { cutoff: 800, intensity: 80, label: "muffledCustom" },
};

type Run = { state: "idle" | "working" | "done" | "error"; percent: number; error: string | null };

export function MuffledAudioTool({ t }: { t: UiStrings }) {
  const source = useSource(t);
  const [preset, setPreset] = useState<MufflePreset>("wall");
  const [cutoff, setCutoff] = useState("800");
  const [intensity, setIntensity] = useState("80");
  const [run, setRun] = useState<Run>({ state: "idle", percent: 0, error: null });
  const [result, setResult] = useState<{ blob: Blob; seconds: number; cutoff: number; intensity: number } | null>(null);
  const preview = useObjectUrl(result?.blob ?? null);
  const original = useObjectUrl(source.file);

  const start = () => {
    if (run.state === "working") return;
    if (!source.file) {
      source.focusInput();
      return;
    }
    const hz = Number(cutoff);
    const pct = Number(intensity);
    if (!Number.isFinite(hz) || hz < 100 || hz > 20000) {
      setRun({ state: "error", percent: 0, error: t.muffledRangeCutoff });
      return;
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setRun({ state: "error", percent: 0, error: t.muffledRangeIntensity });
      return;
    }
    setRun({ state: "working", percent: 5, error: null });
    setResult(null);
    const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 30));
    (async () => {
      try {
        const audio = source.audio;
        if (!audio) {
          setRun({ state: "error", percent: 0, error: source.error ?? t.readError });
          return;
        }
        await tick();
        setRun((r) => ({ ...r, percent: 45 }));
        await tick();
        const base = audio.empty ? silentBed(audio.sampleRate, 1) : audio.channels;
        const out = muffle(base, audio.sampleRate, { preset, cutoff: hz, intensity: pct });
        setRun((r) => ({ ...r, percent: 90 }));
        const blob = encodeWav(out, audio.sampleRate);
        setResult({ blob, seconds: out[0].length / audio.sampleRate, cutoff: hz, intensity: pct });
        setRun({ state: "done", percent: 100, error: null });
      } catch {
        setRun({ state: "error", percent: 0, error: t.readError });
      }
    })();
  };

  const state = run.state === "working" ? "working" : run.state === "error" ? "error" : run.state === "done" ? "success" : "idle";

  return (
    <ToolFrame id="tool" label={t.muffledChoose} state={state} input={<>
      <SourceField t={t} label={t.muffledChoose} file={source.file} onFile={source.pick} accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" disabled={run.state === "working"} />
      <FileId id="source" inputRef={source.inputRef} />
      {source.error ? <ErrorLine message={source.error} /> : null}
      <div className="tool-settings">
        <Field label={t.muffledPreset} htmlFor="preset">
          <select id="preset" value={preset} onChange={(e) => {
            const next = e.target.value as MufflePreset;
            setPreset(next);
            setCutoff(String(PRESETS[next].cutoff));
            setIntensity(String(PRESETS[next].intensity));
          }}>
            {(Object.keys(PRESETS) as MufflePreset[]).map((id) => (
              <option key={id} value={id}>{t[PRESETS[id].label]}</option>
            ))}
          </select>
        </Field>
        <Field label={t.muffledCutoff} htmlFor="cutoff">
          <span className="tool-inline">
            <input id="cutoff" type="number" inputMode="numeric" min={100} max={20000} step={10} value={cutoff} onChange={(e) => { setPreset("custom"); setCutoff(e.target.value); }} />
            <output>{formatMessage(t.hertz, { value: cutoff })}</output>
          </span>
        </Field>
        <Field label={t.muffledIntensity} htmlFor="intensity">
          <span className="tool-inline">
            <input id="intensity" type="number" inputMode="numeric" min={0} max={100} step={1} value={intensity} onChange={(e) => { setPreset("custom"); setIntensity(e.target.value); }} />
            <output>{formatMessage(t.percent, { value: intensity })}</output>
          </span>
        </Field>
        <button type="button" className="ss-primary tool-run" onClick={start} aria-busy={run.state === "working"} aria-disabled={run.state === "working"}>
          {run.state === "working" ? t.muffledWorking : t.muffledStart}
        </button>
      </div>
    </>} result={<>
      {run.state === "working" ? <Progress label={t.muffledWorking} percent={run.percent} /> : null}
      {run.error ? <ResultShell state="error"><ErrorLine message={run.error} /></ResultShell> : null}
      {result ? <ResultShell state="success">
        <div className="tool-output-head">
          <p className="tool-output-title">{t.muffledResult}</p>
          <Figures items={[
            { label: t.muffledCutoff, value: formatMessage(t.hertz, { value: String(result.cutoff) }) },
            { label: t.muffledIntensity, value: formatMessage(t.percent, { value: String(result.intensity) }) },
            { label: t.length, value: formatTime(result.seconds) },
          ]} />
        </div>
        <div className="tool-compare">
          {original ? <Transport src={original} t={t} name={t.original} /> : null}
          {preview ? <Transport src={preview} t={t} name={t.muffledResult} /> : null}
        </div>
        <p className="tool-note">{formatMessage(t.muffledResultNote, { length: formatTime(result.seconds) })}</p>
        <AudioDownloads t={t} blob={result.blob} outName={baseName(source.file?.name ?? "")} />
      </ResultShell> : null}
    </>} />
  );
}
