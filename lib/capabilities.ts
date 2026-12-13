// This site's capability contracts and runners, kept apart from the tool components:
// a tool names its capability on its root (data-capability, data-operation) and hands its
// processing to the runner here, so one contract describes what the tool does.
import type { CapabilityContract, CapabilityResult, CapabilityRunner, CapabilityRunContext, CapabilityValue } from "./capability-runtime";
import { transcribe } from "./audio/transcribe";
import { writeMidi, type Note } from "./audio/midi";
import { decodeAudioFile, type DecodedAudio } from "./audio/decode";
import { baseName } from "./audio/encode";

export const MP3_TO_MIDI_MAX_BYTES = 150 * 1024 * 1024;
export const MP3_TO_MIDI_BPM = 120;

export const capabilityContracts: CapabilityContract[] = [
  {
    id: "mp3-to-midi",
    title: "MP3 to MIDI",
    summary: "Finds the notes in an audio file and writes them as a MIDI file.",
    operation: "transcribe",
    params: { part: "whole", start: 0, end: 0, bpm: MP3_TO_MIDI_BPM },
    execution: "client",
    privacy: "in-browser",
    privacyNote: "The file is decoded and transcribed in your browser and is never uploaded.",
    inputs: [
      { id: "source", kind: "file", label: "Audio file", required: true, accept: ["audio/*", ".mp3", ".wav", ".m4a", ".ogg", ".flac"] },
      { id: "part", kind: "select", label: "Part of the file", options: [{ value: "whole", label: "Whole file" }, { value: "selection", label: "Selection" }], defaultValue: "whole" },
      { id: "start", kind: "number", label: "Selection start (seconds)", min: 0, step: 0.1, defaultValue: "0" },
      { id: "end", kind: "number", label: "Selection end (seconds)", min: 0, step: 0.1, defaultValue: "0" },
    ],
    outputs: [
      { kind: "file", label: "MIDI file", downloadName: "song.mid", mimeType: "audio/midi" },
      { kind: "value", label: "Notes found" },
      { kind: "value", label: "Length" },
    ],
    states: {
      idle: "Choose an audio file.",
      working: "Finding the notes",
      success: "MIDI file ready",
      error: "The file could not be read.",
      empty: "No notes were found in this part of the file.",
    },
    validation: [
      { id: "source", rule: "required", message: "Choose an audio file first." },
      { id: "source", rule: "max_bytes", message: "The file is larger than 150 MB." },
      { id: "selection", rule: "min_length", message: "Select at least half a second." },
    ],
    limits: { maxInputBytes: MP3_TO_MIDI_MAX_BYTES, notes: "One audio file up to 150 MB. Notes are found between C2 and C7; the MIDI file is written at 120 BPM." },
    telemetry: ["task_start", "task_complete", "task_error"],
  },
];

export type Mp3ToMidiRun = CapabilityResult & {
  /** The notes in seconds from the start of the file, for the piano roll and the preview. */
  notes?: Note[];
  /** Length in seconds the MIDI and the preview cover. */
  seconds?: number;
  /** The MIDI file's bytes. */
  midi?: Uint8Array;
  /** The decoded audio, when the runner decoded the file itself. */
  audio?: DecodedAudio;
};

export type Mp3ToMidiValues = {
  /** The audio file to transcribe. */
  source?: CapabilityValue;
  /** The decoded file, when the caller already has it: then it is not decoded a second time. */
  audio?: DecodedAudio | null;
};

/**
 * Transcribes values.source (a File) and writes the notes as a MIDI file. `part` is "whole" or
 * "selection"; a selection runs from `start` to `end` seconds. onProgress gets a 0..1 fraction.
 */
/** The run context of this capability: the contract's params and a progress callback a tool may pass. */
export type Mp3ToMidiContext = CapabilityRunContext & { onProgress?: (fraction: number) => void };

export async function runMp3ToMidi(values: Mp3ToMidiValues, context: Mp3ToMidiContext): Promise<Mp3ToMidiRun> {
  const onProgress = context.onProgress;
  const file = values.source;
  if (!(file instanceof File)) return { status: "error", message: "Choose an audio file first." };
  if (file.size > MP3_TO_MIDI_MAX_BYTES) return { status: "error", message: "The file is larger than 150 MB." };

  const part = String(context.params.part ?? "whole");
  let audio: DecodedAudio | null = values.audio ?? null;
  if (!audio) {
    try {
      audio = await decodeAudioFile(file);
    } catch {
      return { status: "error", message: "The file could not be read." };
    }
  }

  let start = 0;
  let end = audio.duration;
  if (part === "selection") {
    start = Math.max(0, Number(context.params.start) || 0);
    end = Math.min(audio.duration, Number(context.params.end) || audio.duration);
    if (end - start < 0.5) return { status: "error", message: "Select at least half a second.", audio };
  }

  let found: Note[] = [];
  let span = 0;
  if (!audio.empty && audio.mono.length > 0) {
    const from = Math.floor(start * audio.sampleRate);
    const to = Math.min(audio.mono.length, Math.ceil(end * audio.sampleRate));
    const slice = from === 0 && to === audio.mono.length ? audio.mono : audio.mono.slice(from, to);
    try {
      const result = await transcribe(slice, audio.sampleRate, (fraction) => onProgress?.(fraction));
      found = result.notes.map((note) => ({ ...note, start: note.start + start, end: note.end + start }));
      span = result.seconds;
    } catch {
      return { status: "error", message: "The notes could not be found in this file.", audio };
    }
  }

  const midi = writeMidi(found, MP3_TO_MIDI_BPM);
  const seconds = part === "selection" ? end - start : span || audio.duration;
  const blob = new Blob([midi as BlobPart], { type: "audio/midi" });
  return {
    status: "success",
    file: { url: URL.createObjectURL(blob), name: `${baseName(file.name)}.mid`, bytes: midi.byteLength, mimeType: "audio/midi" },
    value: { label: "Notes", value: String(found.length) },
    notes: found,
    seconds,
    midi,
    audio,
  };
}

export const capabilityRunners: Record<string, CapabilityRunner> = {
  "mp3-to-midi": (values, context) => runMp3ToMidi(values as Mp3ToMidiValues, context as Mp3ToMidiContext),
};

export function capabilityById(id?: string): CapabilityContract | undefined {
  return id ? capabilityContracts.find((contract) => contract.id === id) : undefined;
}

// QA and the tools read them; the engine splices nothing here.
export const TOOL_ANCHOR = "converter";
export function toolAnchor(toolId: string): string {
  return TOOL_ANCHOR;
}
