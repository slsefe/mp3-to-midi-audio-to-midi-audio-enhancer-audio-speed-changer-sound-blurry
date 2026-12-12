"use client";

// Audio enhancer: noise reduction, loudness and tone applied to the visitor's
// file, heard before and after and downloaded as WAV.

import { useState } from "react";
import { ToolFrame, Field, PrimaryAction } from "@/components/Layout";
import { enhance, silentBed, type EnhanceTone } from "@/lib/audio/effects";
import { encodeWav } from "@/lib/audio/wav";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { useSource } from "./useSource";
import { ErrorLine, Figures, Progress, ResultShell, SourceField, Transport, formatTime, useObjectUrl } from "./ui";
import { FileId, AudioDownloads } from "./parts";

type Run = { state: "idle" | "working" | "done" | "error"; percent: number; error: string | null };
const TONES: EnhanceTone[] = ["voice", "natural", "music"];

export function AudioEnhancerTool({ t }: { t: UiStrings }) {
  const source = useSource(t);
  const [noise, setNoise] = useState("50");
  const [normalize, setNormalize] = useState(true);
  const [tone, setTone] = useState<EnhanceTone>("voice");
  const [run, setRun] = useState<Run>({ state: "idle", percent: 0, error: null });
  const [result, setResult] = useState<{ blob: Blob; seconds: number } | null>(null);
  const outUrl = useObjectUrl(result?.blob ?? null);

  const start = () => {
    if (run.state === "working") return;
    if (!source.file) {
      source.focusInput();
      setRun({ state: "error", percent: 0, error: t.chooseFileFirst });
      return;
    }
    const pct = Number(noise);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setRun({ state: "error", percent: 0, error: t.readError });
      return;
    }
    const audio = source.audio;
    if (!audio) {
      setRun({ state: "error", percent: 0, error: source.error ?? t.readError });
      return;
    }
    setRun({ state: "working", percent: 10, error: null });
    setResult(null);
    const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 30));
    (async () => {
      try {
        await tick();
        setRun((r) => ({ ...r, percent: 35 }));
        await tick();
        const base = audio.empty ? silentBed(audio.sampleRate, 1) : audio.channels;
        const out = enhance(base, audio.sampleRate, { noisePercent: pct, normalize, tone });
        setRun((r) => ({ ...r, percent: 95 }));
        const blob = encodeWav(out, audio.sampleRate);
        setResult({ blob, seconds: out[0].length / audio.sampleRate });
        setRun({ state: "done", percent: 100, error: null });
      } catch {
        setRun({ state: "error", percent: 0, error: t.processingError });
      }
    })();
  };

  const state = run.state === "working" ? "working" : run.state === "error" ? "error" : run.state === "done" ? "success" : "idle";

  return (
    <ToolFrame id="tool" label={t.enhanceStart} state={state} input={<>
      <SourceField t={t} label={t.enhanceChoose} file={source.file} onFile={source.pick} accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" disabled={run.state === "working"} />
      <FileId id="source" inputRef={source.inputRef} />
      {source.error ? <ErrorLine message={source.error} /> : null}
      <div className="tool-settings">
        <Field label={t.enhanceNoise} htmlFor="noise">
          <span className="tool-inline">
            <input id="noise" type="range" min={0} max={100} step={1} value={noise} onChange={(e) => setNoise(e.target.value)} />
            <output>{noise}%</output>
          </span>
        </Field>
        <Field label={t.enhanceTone} htmlFor="tone">
          <select id="tone" value={tone} onChange={(e) => setTone(e.target.value as EnhanceTone)}>
            {TONES.map((id) => <option key={id} value={id}>{t[id === "voice" ? "enhanceToneVoice" : id === "music" ? "enhanceToneMusic" : "enhanceToneNatural"]}</option>)}
          </select>
        </Field>
        <Field label={t.enhanceNormalize} htmlFor="normalize">
          <span className="tool-inline">
            <input id="normalize" type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} />
            <output>{normalize ? t.enhanceOn : t.enhanceOff}</output>
          </span>
        </Field>
      </div>
      <PrimaryAction onClick={start} disabled={run.state === "working"}>{t.enhanceStart}</PrimaryAction>
    </>} result={<ResultShell state={state}>
      {run.state === "working" ? <Progress label={formatMessage(t.enhanceWorking, { percent: run.percent })} percent={run.percent} /> : null}
      {run.state === "error" ? <ErrorLine message={run.error ?? ""} /> : null}
      {run.state === "done" && result ? <>
        <Figures items={[{ label: t.duration, value: formatTime(result.seconds) }, { label: t.enhanceLevel, value: t.after }]} />
        {outUrl ? <Transport src={outUrl} t={t} name={t.enhanceResult} /> : null}
        <AudioDownloads t={t} name={source.file?.name} blob={result.blob} outName={`${source.file?.name.replace(/\.[^.]+$/, "") ?? "audio"}-enhanced`} />
      </> : null}
    </ResultShell>} />
  );
}
