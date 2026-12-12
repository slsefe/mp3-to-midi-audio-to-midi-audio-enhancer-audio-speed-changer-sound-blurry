"use client";

// Audio speed changer: a speed as a number or a quick pick, the same pitch kept
// by a time stretch, heard before and after and downloaded as WAV or MP3.

import { useState } from "react";
import { ToolFrame, Field } from "@/components/Layout";
import { changeSpeed } from "@/lib/audio/stretch";
import { silentBed } from "@/lib/audio/effects";
import { encodeWav } from "@/lib/audio/wav";
import { baseName } from "@/lib/audio/encode";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { runInWorker } from "@/lib/audio/worker";
import { useSource } from "./useSource";
import { ErrorLine, Figures, Progress, ResultShell, SourceField, Transport, formatTime, useObjectUrl } from "./ui";
import { FileId, AudioDownloads } from "./parts";

const QUICK = ["0.5", "0.75", "1", "1.25", "1.5", "2"];

type Run = { state: "idle" | "working" | "done" | "error"; percent: number; error: string | null };

export function SpeedTool({ t }: { t: UiStrings }) {
  const source = useSource(t);
  const [speed, setSpeed] = useState("1");
  const [run, setRun] = useState<Run>({ state: "idle", percent: 0, error: null });
  const [result, setResult] = useState<{ blob: Blob; seconds: number; speed: number; original: number } | null>(null);
  const preview = useObjectUrl(result?.blob ?? null);
  const original = useObjectUrl(source.file);

  const set = (value: string) => setSpeed(value);

  const start = () => {
    if (run.state === "working") return;
    if (!source.file) {
      source.focusInput();
      return;
    }
    const rate = Number(speed);
    if (!Number.isFinite(rate) || rate < 0.25 || rate > 2) {
      setRun({ state: "error", percent: 0, error: t.speedRange });
      return;
    }
    const file = source.file;
    setRun({ state: "working", percent: 4, error: null });
    setResult(null);
    (async () => {
      try {
        const audio = source.audio;
        if (!audio) {
          setRun({ state: "error", percent: 0, error: source.error ?? t.readError });
          return;
        }
        const base = audio.empty ? silentBed(audio.sampleRate, 4) : audio.channels;
        const factor = 1 / rate;
        const onProgress = (p: number) => setRun((r) => ({ ...r, percent: 20 + Math.round(p * 70) }));
        const options = { factor, preservePitch: true };
        const out = (await runInWorker("speed", base, audio.sampleRate, { factor, preservePitch: true }, onProgress))
          ?? base.map((channel, c) => { onProgress(c / base.length); return changeSpeed(channel, audio!.sampleRate, options, (p) => onProgress((c + p) / base.length)); });
        const blob = encodeWav(out, audio.sampleRate);
        setResult({ blob, seconds: out[0].length / audio.sampleRate, speed: rate, original: audio.duration });
        setRun({ state: "done", percent: 100, error: null });
      } catch {
        setRun({ state: "error", percent: 0, error: t.readError });
      }
    })();
  };

  const state = run.state === "working" ? "working" : run.state === "error" ? "error" : run.state === "done" ? "success" : "idle";
  const shown = (Number(speed) || 0).toFixed(2);

  return (
    <ToolFrame id="tool" label={t.speedChoose} state={state} input={<>
      <SourceField t={t} label={t.speedChoose} file={source.file} onFile={source.pick} accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" disabled={run.state === "working"} />
      <FileId id="source" inputRef={source.inputRef} />
      {source.error ? <ErrorLine message={source.error} /> : null}
      <div className="tool-settings">
        <Field label={t.speedLabel} htmlFor="speed">
          <span className="tool-inline">
            <input id="speed" type="number" inputMode="decimal" min={0.25} max={2} step={0.05} value={speed} onChange={(e) => set(e.target.value)} />
            <output>{formatMessage(t.speedValue, { value: shown })}</output>
          </span>
        </Field>
        <div className="tool-chips" role="group" aria-label={t.speedQuick}>
          {QUICK.map((value) => (
            <button key={value} type="button" className="tool-chip" aria-pressed={speed === value} onClick={() => set(value)}>
              {formatMessage(t.speedValue, { value: Number(value).toFixed(2) })}
            </button>
          ))}
        </div>
        <button type="button" className="ss-primary tool-run" onClick={start} aria-busy={run.state === "working"} aria-disabled={run.state === "working"}>
          {run.state === "working" ? t.speedWorking : t.speedStart}
        </button>
      </div>
    </>} result={<>
      {run.state === "working" ? <Progress label={t.speedWorking} percent={run.percent} /> : null}
      {run.error ? <ResultShell state="error"><ErrorLine message={run.error} /></ResultShell> : null}
      {result ? <ResultShell state="success">
        <div className="tool-output-head">
          <p className="tool-output-title">{t.speedResult}</p>
          <Figures items={[
            { label: t.speedLabel, value: formatMessage(t.speedValue, { value: result.speed.toFixed(2) }) },
            { label: t.original, value: formatTime(result.original) },
            { label: t.newLength, value: formatTime(result.seconds) },
          ]} />
        </div>
        <div className="tool-compare">
          {original ? <Transport src={original} t={t} name={t.original} /> : null}
          {preview ? <Transport src={preview} t={t} name={t.speedResult} /> : null}
        </div>
        <p className="tool-note">{formatMessage(t.speedNoteResult, { length: formatTime(result.seconds), original: formatTime(result.original) })}</p>
        <AudioDownloads t={t} blob={result.blob} outName={baseName(source.file?.name ?? "")} />
      </ResultShell> : null}
    </>} />
  );
}
