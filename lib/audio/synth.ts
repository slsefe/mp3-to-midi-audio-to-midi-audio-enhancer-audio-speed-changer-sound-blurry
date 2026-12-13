// Turning a list of notes into something a visitor can hear, without a
// sampler: a small additive synth rendered straight into a WAV blob.

import { encodeWav } from "./wav";
import type { MidiNote } from "@/lib/midi";

const RENDER_RATE = 16000;

const PITCH_CLASS: Record<number, number> = {
  0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11,
};

export function midiToFrequency(pitch: number): number {
  return 440 * Math.pow(2, (pitch - 69) / 12);
}

export function midiToName(pitch: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[PITCH_CLASS[pitch % 12] ?? 0]}${Math.floor(pitch / 12) - 1}`;
}

/**
 * Render notes to a mono WAV buffer. Each note is a soft triangle-ish tone
 * with a short attack and a decay that follows its velocity, so a dense
 * transcription does not clip: the mix is scaled to peak at -1 dBFS.
 */
export function renderNotesToWav(notes: readonly MidiNote[], duration: number, label = "notes"): Blob {
  const seconds = Math.max(duration, 0.25);
  const length = Math.max(1, Math.ceil(seconds * RENDER_RATE));
  const out = new Float32Array(length);
  for (const note of notes) {
    const start = Math.max(0, Math.floor(note.start * RENDER_RATE));
    const end = Math.min(length, Math.ceil(note.end * RENDER_RATE));
    if (end <= start) continue;
    const freq = midiToFrequency(note.pitch);
    if (freq >= RENDER_RATE / 2) continue;
    const velocity = Math.max(0.05, Math.min(1, note.velocity ?? 0.8));
    const noteLength = end - start;
    const attack = Math.min(Math.floor(RENDER_RATE * 0.008), noteLength);
    const release = Math.min(Math.floor(RENDER_RATE * 0.06), noteLength);
    const phaseStep = (2 * Math.PI * freq) / RENDER_RATE;
    for (let i = 0; i < noteLength; i++) {
      const t = i / RENDER_RATE;
      let envelope = 1;
      if (i < attack && attack > 0) envelope = i / attack;
      else if (i > noteLength - release && release > 0) envelope = (noteLength - i) / release;
      envelope *= Math.exp(-t * 1.6);
      const phase = phaseStep * i;
      const sample =
        Math.sin(phase) * 0.62 +
        Math.sin(phase * 2) * 0.22 +
        Math.sin(phase * 3) * 0.1;
      out[start + i] += sample * envelope * velocity * 0.28;
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const gain = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < length; i++) out[i] = Math.max(-1, Math.min(1, out[i] * gain));
  return new Blob([encodeWav([out], RENDER_RATE)], { type: "audio/wav" });
}

export function blobUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
