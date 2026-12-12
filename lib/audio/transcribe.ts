// Note transcription. The mix is analysed at half its sample rate with a short-window FFT; each frame's
// spectrum is peeled iteratively (strongest harmonic sum first, its partials cancelled, repeat), the way
// Klapuri's iterative estimation does, so an octave-below or a fifth-away ghost never passes as a note.
// Per-pitch activation then becomes notes with hysteresis against the song's own loudness.
import { Fft, resample, type Progress } from "./dsp";
import type { Note } from "./midi";

const LOW = 36; // C2
const HIGH = 96; // C7
const SIZE = 2048;
const HOP = 256;
const HARMONICS = [1, 0.7, 0.5, 0.35, 0.25, 0.15];
const CANCEL = [0.85, 0.6, 0.5, 0.4, 0.3, 0.2];
const ROUNDS = 5;
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (midi: number) => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

export async function transcribe(samples: Float32Array, rate: number, onProgress?: Progress): Promise<{ notes: Note[]; seconds: number }> {
  const seconds = samples.length / rate;
  // Analysis rate: about 22 kHz, so 2048 samples cover 93 ms and bins are about 11 Hz apart.
  const step = rate > 32000 ? 2 : 1;
  const x = step === 2 ? resample(samples, rate, rate / 2) : samples;
  const ar = rate / step;
  const frames = Math.max(0, Math.floor((x.length - SIZE) / HOP));
  const width = frames + 1;
  const pitches = HIGH - LOW + 1;
  const salience = new Float32Array(pitches * width);
  const energy = new Float32Array(width);
  const fft = new Fft(SIZE);
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);
  const window = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE);
  const bins = Array.from({ length: pitches }, (_, p) => {
    const fundamental = 440 * 2 ** ((LOW + p - 69) / 12);
    return HARMONICS.map((_, h) => {
      const exact = ((h + 1) * fundamental * SIZE) / ar;
      const centre = Math.round(exact);
      const taps: number[] = [];
      for (let b = centre - 1; b <= centre + 1; b++) if (b >= 0 && b < SIZE / 2) taps.push(b);
      return taps;
    });
  });
  const mag = new Float32Array(SIZE / 2);
  for (let f = 0; f < width; f++) {
    const start = f * HOP;
    for (let i = 0; i < SIZE; i++) re[i] = x[start + i] * window[i];
    im.fill(0);
    fft.transform(re, im);
    let frameEnergy = 0;
    for (let i = 0; i < SIZE; i += 4) frameEnergy += re[i] * re[i] + im[i] * im[i];
    energy[f] = Math.sqrt(frameEnergy / (SIZE / 4));
    // Compressed magnitude: partials add roughly linearly in this domain.
    for (let b = 0; b < SIZE / 2; b++) mag[b] = Math.sqrt(Math.hypot(re[b], im[b]));
    let loudest = 0;
    for (let round = 0; round < ROUNDS; round++) {
      let best = -1;
      let bestValue = 0;
      for (let p = 0; p < pitches; p++) {
        let sum = 0;
        const partials = bins[p];
        for (let h = 0; h < partials.length; h++) {
          const taps = partials[h];
          let m = 0;
          for (let k = 0; k < taps.length; k++) if (mag[taps[k]] > m) m = mag[taps[k]];
          sum += HARMONICS[h] * m;
        }
        if (sum > bestValue) {
          bestValue = sum;
          best = p;
        }
      }
      if (best < 0 || bestValue <= 0) break;
      if (round === 0) loudest = bestValue;
      if (round > 0 && bestValue < loudest * 0.18) break;
      salience[best * width + f] = bestValue;
      const won = bins[best];
      for (let h = 0; h < won.length; h++) {
        const taps = won[h];
        for (let k = 0; k < taps.length; k++) mag[taps[k]] *= 1 - CANCEL[h];
      }
    }
    if (f % 128 === 0) {
      onProgress?.(0.9 * (f / width));
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  const frameSeconds = (HOP * step) / rate;
  const loudFrames = Array.from(energy).filter((e) => e > 0).sort((a, b) => a - b);
  const medianEnergy = loudFrames.length ? loudFrames[Math.floor(loudFrames.length / 2)] : 0;
  const minFrameEnergy = medianEnergy * 0.5;
  const notes: Note[] = [];
  for (let p = 0; p < pitches; p++) {
    const row = p * width;
    let columnMax = 0;
    for (let f = 0; f < width; f++) if (salience[row + f] > columnMax) columnMax = salience[row + f];
    if (columnMax <= 0) continue;
    let active = false;
    let startFrame = 0;
    let bestLevel = 0;
    const onLevel = columnMax * 0.5;
    const offLevel = columnMax * 0.3;
    for (let f = 0; f <= width; f++) {
      const level = f < width ? salience[row + f] : 0;
      const audible = f < width && energy[f] > minFrameEnergy;
      const on = audible && level > (active ? offLevel : onLevel);
      if (on && !active) {
        active = true;
        startFrame = f;
        bestLevel = level;
      } else if (on) {
        if (level > bestLevel) bestLevel = level;
      } else if (active) {
        active = false;
        const length = (f - startFrame) * frameSeconds;
        if (length >= 0.08) notes.push({ midi: LOW + p, start: startFrame * frameSeconds, end: f * frameSeconds, velocity: Math.min(127, Math.max(20, Math.round(30 + (bestLevel / columnMax) * 90))) });
      }
    }
  }
  // Keep the louder of two notes a semitone apart that overlap (a spectral smudge), and the few loudest when many sound at once.
  notes.sort((a, b) => a.start - b.start || b.velocity - a.velocity);
  const kept: Note[] = [];
  for (const note of notes) {
    if (kept.some((other) => Math.abs(other.midi - note.midi) <= 1 && note.start < other.end - 0.05 && other.start < note.end - 0.05)) continue;
    kept.push(note);
  }
  const result: Note[] = [];
  let chunkStart = 0;
  for (let i = 0; i < kept.length; i++) {
    const note = kept[i];
    while (chunkStart < i && kept[chunkStart].end < note.start - 0.2) chunkStart++;
    const simultaneous = kept.slice(chunkStart, i).filter((other) => other.end > note.start + 0.05 && other.start <= note.start).length;
    if (simultaneous < 5) result.push(note);
  }
  onProgress?.(1);
  return { notes: result, seconds };
}
