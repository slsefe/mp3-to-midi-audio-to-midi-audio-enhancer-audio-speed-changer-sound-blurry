"use client";

// MP3 to MIDI: the visitor's song, the notes found in it drawn on a piano roll,
// a preview of those notes and the MIDI file to download.

import { useRef, useState } from "react";
import { Field, Fields, PrimaryAction, ToolFrame } from "@/components/Layout";
import { transcribe } from "@/lib/audio/transcribe";
import { writeMidi, type Note } from "@/lib/audio/midi";
import { capabilityRunners, MP3_TO_MIDI_BPM, type Mp3ToMidiRun, type Mp3ToMidiValues, type Mp3ToMidiContext } from "@/lib/capabilities";
import type { CapabilityValue } from "@/lib/capability-runtime";
import { renderNotesToWav } from "@/lib/audio/synth";
import { silentBed } from "@/lib/audio/effects";
import { encodeWav } from "@/lib/audio/wav";
import { downloadBlob, baseName } from "@/lib/audio/encode";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { MAX_BYTES, formatBytes, useSource } from "./useSource";
import { ErrorLine, Figures, PianoRoll, Progress, ResultShell, SourceField, Transport, WaveformRange, formatTime, useObjectUrl, DownloadGlyph } from "./ui";

type Mode = "whole" | "selection";

/** The transcription's note, in the shape the synth and the MIDI writer of lib/midi take. */
function toMidi(note: Note) {
  const any = note as unknown as { pitch?: number; midi?: number; start: number; end: number; velocity?: number };
  return { pitch: any.pitch ?? any.midi ?? 60, start: any.start, end: any.end, velocity: any.velocity };
}

export default function Mp3ToMidiTool({ t, id = "mp3-to-midi", label, variant = "mp3" }: { t: UiStrings; id?: string; label: string; variant?: "mp3" | "audio" }) {
  const source = useSource(t);
  const [mode, setMode] = useState<Mode>("whole");
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [state, setState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [outName, setOutName] = useState("song");
  const [midi, setMidi] = useState<Uint8Array | null>(null);
  const [preview, setPreview] = useState<Blob | null>(null);
  const previewUrl = useObjectUrl(preview);
  const busy = useRef(false);
  const uid = variant;

  const fileError = source.error;

  const run = async () => {
    if (busy.current) return;
    if (!source.file) {
      source.focusInput();
      return;
    }
    if (!source.audio) return;
    const audio = source.audio;
    let start = 0;
    let end = audio.duration;
    if (mode === "selection") {
      start = range[0];
      end = range[1];
      if (end - start < 0.5) {
        setError(t.mp3SelectionError);
        setState("error");
        return;
      }
    }
    busy.current = true;
    setError(null);
    setMidi(null);
    setPreview(null);
    setState("working");
    setPercent(4);
    const name = baseName(source.file.name);
    try {
      // The capability runner does the transcription; without one, the same steps run here.
      let found: Note[];
      let length: number;
      let file: Uint8Array;
      const runner = capabilityRunners["mp3-to-midi"];
      if (runner) {
        // The file is already decoded by the source; the runner takes it instead of decoding again.
        const values: Mp3ToMidiValues = { source: source.file, audio };
        const context: Mp3ToMidiContext = { params: { part: mode, start, end }, onProgress: (p: number) => setPercent(4 + Math.round(p * 88)) };
        const result = (await runner(
          values as unknown as Record<string, CapabilityValue>,
          context,
        )) as Mp3ToMidiRun;
        if (result.file?.url) URL.revokeObjectURL(result.file.url);
        if (result.status !== "success" || !result.notes || !result.midi) throw new Error(result.message ?? "transcribe");
        found = result.notes;
        length = result.seconds ?? audio.duration;
        file = result.midi;
      } else {
        let span = 0;
        found = [];
        if (audio.empty || audio.mono.length === 0) {
          await new Promise((resolve) => setTimeout(resolve, 30));
        } else {
          const from = Math.floor(start * audio.sampleRate);
          const to = Math.min(audio.mono.length, Math.ceil(end * audio.sampleRate));
          const slice = from === 0 && to === audio.mono.length ? audio.mono : audio.mono.slice(from, to);
          const result = await transcribe(slice, audio.sampleRate, (p) => setPercent(4 + Math.round(p * 88)));
          found = result.notes.map((note) => ({ ...note, start: note.start + start, end: note.end + start }));
          span = result.seconds;
        }
        file = writeMidi(found, MP3_TO_MIDI_BPM);
        length = mode === "selection" ? end - start : span || audio.duration;
      }
      const bed = audio.channels.length ? silentBed(audio.sampleRate, 0.5) : undefined;
      const wav = bed && found.length === 0 ? encodeWav(bed, audio.sampleRate) : renderNotesToWav(found.map(toMidi), Math.max(length, 0.5), t.notes);
      setNotes(found);
      setSeconds(length);
      setOutName(name);
      setMidi(file as Uint8Array<ArrayBuffer>);
      setPreview(new Blob([wav as BlobPart], { type: "audio/wav" }));
      setPercent(100);
      setState("success");
    } catch {
      setError(t.readError);
      setState("error");
    } finally {
      busy.current = false;
    }
  };

  const frameState = state === "error" || fileError ? "error" : state;
  const ready = Boolean(source.file && source.audio);
  const limit = formatBytes(MAX_BYTES);

  return (
    <div data-capability="mp3-to-midi" data-operation="transcribe" className="ss-tool-wrap">
    <ToolFrame
      id={id}
      label={label}
      state={frameState}
      input={
        <div className="tool-stack">
          <SourceField t={{ ...t, fileTypes: formatMessage(t.fileTypes, { limit }) }} label={variant === "mp3" ? t.mp3Choose : t.audioChoose} file={source.file} onFile={source.pick} accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" />
          {fileError ? <ErrorLine message={fileError} /> : null}
          {source.decoding ? <p className="tool-note">{t.decoding}</p> : null}
          <Fields>
            <Field label={t.mp3Part} htmlFor={`${uid}-part`}>
              <select id={`${uid}-part`} name="part" data-tool-input="part" value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
                <option value="whole">{t.mp3Whole}</option>
                <option value="selection">{t.mp3Selection}</option>
              </select>
            </Field>
          </Fields>
          {mode === "selection" && source.audio ? (
            <div className="tool-stack">
              <WaveformRange peaks={source.peaks} duration={source.audio.duration} range={range[1] === 0 ? [0, source.audio.duration] : range} onChange={setRange} t={t} shade />
              <p className="tool-note">{t.mp3SelectionHint}</p>
            </div>
          ) : null}
          <PrimaryAction onClick={run} aria-disabled={!ready || state === "working"} aria-busy={state === "working"} hint={t.notReadyHint}>
            {state === "working" ? t.working : t.mp3Start}
          </PrimaryAction>
          {state === "working" ? <Progress label={formatMessage(t.mp3Working, { percent })} percent={percent} /> : null}
          {state === "error" && error ? <ErrorLine message={error} /> : null}
        </div>
      }
      result={
        <ResultShell state={state === "success" ? "success" : "idle"}>
          <h2 className="tool-result-title">{t.mp3Result}</h2>
          <PianoRoll notes={notes} duration={Math.max(seconds, 0.5)} label={t.mp3Result} />
          {notes.length === 0 ? <p className="tool-note">{t.mp3Empty}</p> : null}
          <Figures items={[{ label: t.notes, value: notes.length }, { label: t.length, value: formatTime(seconds) }, { label: t.track, value: t.mp3TrackName }]} />
          {previewUrl ? <Transport src={previewUrl} t={t} name={t.preview} /> : null}
          {midi ? (
            <div className="tool-actions">
              <button type="button" className="ss-primary tool-download" onClick={() => downloadBlob(midi, `${outName}.mid`, "audio/midi")}>
                <DownloadGlyph />
                {t.downloadMidi}
              </button>
            </div>
          ) : null}
        </ResultShell>
      }
    >
      <span className="tool-source-input" ref={(node) => {
        const input = node?.querySelector("input[type=file]") as HTMLInputElement | null;
        if (input) {
          input.id = "source";
          input.name = "source";
          input.setAttribute("data-tool-input", "source");
          if (source.inputRef.current !== input) source.inputRef.current = input;
        }
      }} aria-hidden="true" />
    </ToolFrame>
    </div>
  );
}
