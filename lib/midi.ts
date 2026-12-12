// Standard MIDI File writer (format 0, one track). No dependencies.
//
// Used by the MP3-to-MIDI, stem and melody tools. A note carries its pitch as a
// MIDI note number, its start and end in seconds and an optional velocity 0..1.

export type MidiNote = {
  pitch: number;
  start: number;
  end: number;
  velocity?: number;
};

export type MidiOptions = {
  bpm?: number;
  name?: string;
  ppq?: number;
};

/** Encode a variable-length quantity (MIDI delta time). */
function vlq(value: number): number[] {
  const out = [value & 0x7f];
  let v = value >>> 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  return out;
}

function asciiBytes(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 63;
    out.push(code < 128 ? code : 63);
  }
  return out;
}

type RawEvent = { tick: number; sort: number; data: number[] };

 export function encodeMidi(notes: MidiNote[], options: MidiOptions = {}): Uint8Array {
  const bpm = options.bpm && options.bpm > 0 ? options.bpm : 120;
  const name = options.name ?? "MP3 To MIDI";
  const ppq = options.ppq ?? 480;
  const ticksPerSecond = (bpm / 60) * ppq;

  const events: RawEvent[] = [];
  for (const note of notes) {
    if (!Number.isFinite(note.start) || !Number.isFinite(note.end)) continue;
    const pitch = Math.max(0, Math.min(127, Math.round(note.pitch)));
    const on = Math.max(0, Math.round(note.start * ticksPerSecond));
    const off = Math.max(on + 1, Math.round(note.end * ticksPerSecond));
    const velocity = Math.max(1, Math.min(127, Math.round((note.velocity ?? 0.8) * 127)));
    events.push({ tick: on, sort: 1, data: [0x90, pitch, velocity] });
    events.push({ tick: off, sort: 0, data: [0x80, pitch, 0] });
  }
  events.sort((a, b) => a.tick - b.tick || a.sort - b.sort);

  const track: number[] = [];
  // Tempo meta event.
  const micros = Math.round(60000000 / bpm);
  track.push(0x00, 0xff, 0x51, 0x03, (micros >> 16) & 0xff, (micros >> 8) & 0xff, micros & 0xff);
  // Track name.
  const title = asciiBytes(name);
  track.push(0x00, 0xff, 0x03, ...vlq(title.length), ...title);
  // Time signature 4/4.
  track.push(0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);

  let last = 0;
  for (const event of events) {
    const delta = event.tick - last;
    last = event.tick;
    track.push(...vlq(delta), ...event.data);
  }
  track.push(0x00, 0xff, 0x2f, 0x00);

  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, // format 0
    0x00, 0x01, // one track
    (ppq >> 8) & 0xff, ppq & 0xff,
  ];
  const length = track.length;
  const trackHeader = [
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (length >> 24) & 0xff,
    (length >> 16) & 0xff,
    (length >> 8) & 0xff,
    length & 0xff,
  ];
  return new Uint8Array([...header, ...trackHeader, ...track]);
}

/** A MIDI track name for the common cases. */
export function trackNameFor(label: string): string {
  const clean = label.replace(/[^\x20-\x7e]/g, "").trim();
  return clean.slice(0, 40) || "Track 1";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadMidi(notes: MidiNote[], filename: string, options?: MidiOptions): void {
  const bytes = encodeMidi(notes, options);
  downloadBlob(new Blob([bytes as unknown as BlobPart], { type: "audio/midi" }), filename);
}

/** Note name for a MIDI number, e.g. 60 -> "C4". */
export function pitchName(pitch: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const p = Math.round(pitch);
  return `${names[((p % 12) + 12) % 12]}${Math.floor(p / 12) - 1}`;
}
