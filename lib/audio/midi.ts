// Standard MIDI File writer and the piano-roll's note shape. Pure TypeScript.

export type Note = { midi: number; start: number; end: number; velocity: number };

const VARIABLE_MAX = 0x0fffffff;

function variableLength(value: number): number[] {
  value = Math.max(0, Math.min(VARIABLE_MAX, Math.round(value)));
  const bytes = [value & 0x7f];
  while ((value >>= 7) > 0) bytes.unshift((value & 0x7f) | 0x80);
  return bytes;
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function noteName(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Write one tempo map, format 0, PPQ 480, notes on channel 0. An empty song is still a valid file. */
export function writeMidi(notes: readonly Note[], bpm = 120, ticksPerBeat = 480): Uint8Array {
  const events: number[][] = [];
  for (const note of notes) {
    const on = Math.round(note.start * bpm / 60 * ticksPerBeat);
    const off = Math.max(on + 1, Math.round(note.end * bpm / 60 * ticksPerBeat));
    const pitch = Math.max(0, Math.min(127, Math.round(note.midi)));
    const velocity = Math.max(1, Math.min(127, Math.round(note.velocity * 127)));
    events.push([on, 0x90, pitch, velocity]);
    events.push([off, 0x80, pitch, 64]);
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const track: number[] = [];
  track.push(0x00, 0xff, 0x51, 0x03, ...toThree(Math.round(60_000_000 / bpm)));
  track.push(0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);
  let last = 0;
  for (const [tick, status, a, b] of events) {
    track.push(...variableLength(tick - last), status, a, b);
    last = tick;
  }
  track.push(0x00, 0xff, 0x2f, 0x00);
  const header = [0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x01, (ticksPerBeat >> 8) & 0xff, ticksPerBeat & 0xff];
  const length = track.length;
  return new Uint8Array([...header, 0x4d, 0x54, 0x72, 0x6b, (length >>> 24) & 0xff, (length >>> 16) & 0xff, (length >>> 8) & 0xff, length & 0xff, ...track]);
}

function toThree(value: number): number[] {
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** Write several tracks (format 1): one tempo track, then one track per part. */
export function writeMidiTracks(tracks: readonly (readonly Note[])[]): Uint8Array {
  const tempo = writeMidi([], 120);
  const bytes: number[] = [0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x01, 0x00, tracks.length + 1, 0x01, 0xe0];
  bytes.push(...tempo.slice(14));
  for (const notes of tracks) {
    const one = writeMidi(notes);
    bytes.push(...one.slice(14));
  }
  return new Uint8Array(bytes);
}

/** The notes an .mid file holds (for checking a download): format 0 or 1, notes on only. */
export function readMidiNotes(bytes: Uint8Array): { notes: Note[]; bpm: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 14 || view.getUint32(0, false) !== 0x4d546864) throw new Error("Not a MIDI file");
  const format = view.getUint16(8, false);
  const count = view.getUint16(10, false);
  const ppq = view.getUint16(12, false);
  const notes: Note[] = [];
  let bpm = 120;
  let offset = 14;
  for (let t = 0; t < count && offset + 8 <= bytes.length; t++) {
    if (view.getUint32(offset, false) !== 0x4d54726b) break;
    const end = offset + 8 + view.getUint32(offset + 4, false);
    let position = offset + 8;
    let tick = 0;
    let status = 0;
    const open = new Map<number, Note>();
    while (position < end) {
      let value = 0;
      for (;;) {
        const byte = bytes[position++];
        value = (value << 7) | (byte & 0x7f);
        if (!(byte & 0x80) || position > end) break;
      }
      tick += value;
      if (bytes[position] & 0x80) status = bytes[position++];
      const kind = status & 0xf0;
      if (status === 0xff) {
        const type = bytes[position++];
        let length = 0;
        for (;;) {
          const byte = bytes[position++];
          length = (length << 7) | (byte & 0x7f);
          if (!(byte & 0x80)) break;
        }
        if (type === 0x51 && length === 3) bpm = 60_000_000 / ((bytes[position] << 16) | (bytes[position + 1] << 8) | bytes[position + 2]);
        position += length;
      } else if (status === 0xf0 || status === 0xf7) {
        let length = 0;
        for (;;) {
          const byte = bytes[position++];
          length = (length << 7) | (byte & 0x7f);
          if (!(byte & 0x80)) break;
        }
        position += length;
      } else if (kind === 0x90) {
        const pitch = bytes[position];
        const velocity = bytes[position + 1];
        position += 2;
        if (velocity > 0) {
          const note = { midi: pitch, start: tick, end: tick, velocity: velocity / 127 };
          open.set(pitch, note);
          notes.push(note);
        } else if (open.has(pitch)) {
          open.get(pitch)!.end = tick;
          open.delete(pitch);
        }
      } else if (kind === 0x80) {
        const pitch = bytes[position];
        position += 2;
        if (open.has(pitch)) {
          open.get(pitch)!.end = tick;
          open.delete(pitch);
        }
      } else if (kind === 0xc0 || kind === 0xd0) position += 1;
      else position += 2;
    }
    for (const note of open.values()) note.end = tick;
    offset = end;
  }
  void format;
  return { notes: notes.map((note) => ({ ...note, start: (note.start / ppq) * (60 / bpm), end: (Math.max(note.end, note.start + 1) / ppq) * (60 / bpm) })), bpm };
}

/** A short synthesised preview of the notes, as a mono Float32Array at 22,050 Hz. */
export function renderNotes(notes: readonly Note[], seconds: number, rate = 22050): Float32Array {
  const out = new Float32Array(Math.ceil(Math.max(seconds, 0.05) * rate));
  for (const note of notes) {
    const start = Math.floor(note.start * rate);
    const length = Math.min(out.length - start, Math.ceil((note.end - note.start) * rate));
    if (length <= 0 || start < 0) continue;
    const frequency = 440 * 2 ** ((note.midi - 69) / 12);
    const period = rate / frequency;
    for (let i = 0; i < length; i++) {
      const envelope = Math.min(1, i / 200) * Math.exp(-i / (rate * 0.5));
      const tone = Math.sin((2 * Math.PI * i) / period) + 0.35 * Math.sin((4 * Math.PI * i) / period) + 0.12 * Math.sin((6 * Math.PI * i) / period);
      out[start + i] += tone * envelope * 0.28 * note.velocity;
    }
  }
  return out;
}

/** Save transcribed notes as a .mid file; accepts either note shape. */
export function downloadMidi(notes: readonly (Note | { pitch: number; start: number; end: number; velocity?: number })[], filename: string): void {
  const midiNotes = notes.map((note) => ({
    midi: "midi" in note ? note.midi : note.pitch,
    start: note.start,
    end: note.end,
    velocity: note.velocity ?? 0.8,
  }));
  const url = URL.createObjectURL(new Blob([writeMidi(midiNotes) as BlobPart], { type: "audio/midi" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".mid") ? filename : `${filename}.mid`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
