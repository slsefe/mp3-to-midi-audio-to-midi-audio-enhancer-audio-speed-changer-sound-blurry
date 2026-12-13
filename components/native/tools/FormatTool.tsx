"use client";

// Format converter pair: one engine, parameterised by the source format and the
// target. The browser decodes the file, the site encodes it as WAV or MP3.

import { useState } from "react";
import { ToolFrame } from "@/components/Layout";
import { encodeWav } from "@/lib/audio/wav";
import { encodeMp3, baseName } from "@/lib/audio/encode";
import { useObjectUrl, RunAction, SourceField, ErrorLine, Progress, ResultShell, Transport } from "./ui";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { useSource } from "./useSource";
import { AudioDownloads } from "./parts";

export type FormatId = "wav" | "mp3" | "ogg" | "flac" | "m4a" | "webm" | "opus" | "aac" | "mp4" | "mov";
export type TargetId = "mp3" | "wav";

type Run = { state: "idle" | "working" | "done" | "error"; percent: number; error: string | null };

export function FormatTool({ t, from, to, fromName, toName, accept }: { t: UiStrings; from: FormatId; to: TargetId; fromName: string; toName: string; accept: string }) {
  const source = useSource(t);
  const [run, setRun] = useState<Run>({ state: "idle", percent: 0, error: null });
  const [blob, setBlob] = useState<Blob | null>(null);
  const [seconds, setSeconds] = useState(0);
  const outUrl = useObjectUrl(blob);

  const start = () => {
    if (run.state === "working") return;
    if (!source.file) {
      source.focusInput();
      return;
    }
    if (source.decoding) return;
    if (!source.audio) {
      setRun({ state: "error", percent: 0, error: formatMessage(t.convertDecode, { from: fromName }) });
      return;
    }
    setRun({ state: "working", percent: 40, error: null });
    setBlob(null);
    (async () => {
      try {
        const audio = source.audio!;
        const out =
          to === "mp3"
            ? new Blob([new Uint8Array(await encodeMp3({ channels: audio.channels, rate: audio.sampleRate })).buffer], { type: "audio/mpeg" })
            : encodeWav(audio.channels, audio.sampleRate);
        setBlob(out);
        setSeconds(audio.duration);
        setRun({ state: "done", percent: 100, error: null });
      } catch {
        setRun({ state: "error", percent: 0, error: t.readError });
      }
    })();
  };

  const state = run.state === "working" ? "working" : run.state === "error" ? "error" : run.state === "done" ? "success" : "idle";
  const outName = baseName(source.file?.name ?? "audio");
  const action = formatMessage(t.convertStart, { to: toName });

  return (
    <ToolFrame id="tool" label={action} state={state} input={<>
      <SourceField t={t} label={formatMessage(t.convertChoose, { from: fromName })} file={source.file} onFile={source.pick} accept={accept} disabled={run.state === "working"} />
      {source.error ? <ErrorLine message={source.error} /> : null}
      <div className="tool-settings">
        <RunAction className="tool-run" onClick={start} aria-busy={run.state === "working"} aria-disabled={run.state === "working"}>
          {run.state === "working" ? formatMessage(t.convertWorking, { to: toName }) : action}
        </RunAction>
      </div>
    </>} result={<>
      {run.state === "working" ? <Progress label={formatMessage(t.convertWorking, { to: toName })} percent={run.percent} /> : null}
      {run.error ? <ResultShell state="error"><ErrorLine message={run.error} /></ResultShell> : null}
      {blob ? <ResultShell state="success">
        <p className="tool-note">{formatMessage(t.convertResult, { from: fromName, to: toName, length: formatTime(seconds) })}</p>
        {outUrl ? <Transport src={outUrl} t={t} name={toName} /> : null}
        <AudioDownloads t={t} blob={to === "mp3" ? null : blob} mp3Blob={to === "mp3" ? blob : undefined} outName={outName} />
      </ResultShell> : null}
    </>} />
  );
}

function formatTime(seconds: number): string {
  const total = Math.round(Number.isFinite(seconds) && seconds > 0 ? seconds : 0);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
