// Note detection: a spectral peak tracker that turns a recording into notes.
//
// It is deliberately simple to run: the audio is mixed to mono, resampled to an
// analysis rate, and every hop the spectrum is summed at the harmonics of each
// MIDI pitch. Pitches that stand out in a frame become note candidates, and
// candidates that continue frame after frame become notes.

import { FFT, resampleMono } from "./dsp";

export type DetectedNote = {
  pitch: number;
  start: number;
  end: number;
  velocity: number;
};

export type DetectOptions = {
  minPitch?: number;
  maxPitch?: number;
  sensitivity?: number;
  maxPolyphony?: number;
  minDuration?: number;
};

const ANALYSIS_RATE = 11025;
const FRAME = 2048;
const HOP = 512;

export function detectNotes(mono: Float32Array, sampleRate: number, options: DetectOptions = {}): DetectedNote[] {
  const minPitch = options.minPitch ?? 36;
  const maxPitch = options.maxPitch ?? 96;
  const sensitivity = options.sensitivity ?? 0.3;
  const maxPolyphony = options.maxPolyphony ?? 6;
  const minDuration = options.minDuration ?? 0.06;
  if (mono.length === 0) return [];
  if (mono.length < FRAME) return detectShort(mono, sampleRate, options);

  const rate = Math.min(ANALYSIS_RATE, sampleRate);
  const data = rate === sampleRate ? mono : resampleMono(mono, sampleRate, rate);
  const frames = Math.floor((data.length - FRAME) / HOP) + 1;
  if (frames < 1) return [];
  const pitchCount = maxPitch - minPitch + 1;
  const binHz = rate / FRAME;

  const fft = new FFT(FRAME);
  const re = new Float32Array(FRAME);
  const im = new Float32Array(FRAME);
  const window = new Float32Array(FRAME);
  for (let i = 0; i < FRAME; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME - 1));
  const magnitude = new Float32Array(FRAME / 2 + 1);
  const energy = new Float32Array(frames);
  const active = new Uint8Array(frames * pitchCount);
  const strength = new Float32Array(frames * pitchCount);

  for (let f = 0; f < frames; f++) {
    const offset = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = data[offset + i] * window[i];
      im[i] = 0;
    }
    fft.transform(re, im);
    let frameEnergy = 0;
    for (let b = 0; b <= FRAME / 2; b++) {
      const value = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
      magnitude[b] = value;
      frameEnergy += value;
    }
    energy[f] = frameEnergy;

    const frameStart = f * pitchCount;
    let maxActivation = 0;
    for (let p = 0; p < pitchCount; p++) {
      const midi = minPitch + p;
      const f0 = 440 * Math.pow(2, (midi - 69) / 12);
      let sum = 0;
      for (let h = 1; h <= 5; h++) {
        const hz = f0 * h;
        if (hz > rate / 2 - binHz) break;
        const bin = Math.round(hz / binHz);
        let local = 0;
        for (let d = -1; d <= 1; d++) {
          const index = bin + d;
          if (index > 0 && index <= FRAME / 2) local = Math.max(local, magnitude[index]);
        }
        sum += local / h;
      }
      strength[frameStart + p] = sum;
      if (sum > maxActivation) maxActivation = sum;
    }

    if (maxActivation <= 1e-7) continue;
    const threshold = maxActivation * sensitivity;
    const picks: Array<{ p: number; v: number }> = [];
    for (let p = 0; p < pitchCount; p++) {
      const value = strength[frameStart + p];
      if (value < threshold) continue;
      const left = p > 0 ? strength[frameStart + p - 1] : 0;
      const right = p < pitchCount - 1 ? strength[frameStart + p + 1] : 0;
      if (left > value || right > value) continue;
      picks.push({ p, v: value });
    }
    picks.sort((a, b) => b.v - a.v);
    const limit = Math.min(maxPolyphony, picks.length);
    for (let i = 0; i < limit; i++) {
      const { p, v } = picks[i];
      active[frameStart + p] = 1;
      strength[frameStart + p] = v / maxActivation;
    }
  }

  // A stronger gate for quiet frames keeps room noise out of the result.
  const frameDur = HOP / rate;
  const notes: DetectedNote[] = [];
  const maxGap = 2;
  for (let p = 0; p < pitchCount; p++) {
    let startFrame = -1;
    let gap = 0;
    let velocitySum = 0;
    let velocityCount = 0;
    const flush = (endFrame: number) => {
      if (startFrame < 0) return;
      const length = (endFrame - startFrame) * frameDur;
      if (length >= minDuration) {
        notes.push({
          pitch: minPitch + p,
          start: startFrame * frameDur,
          end: endFrame * frameDur,
          velocity: Math.max(0.2, Math.min(1, velocityCount ? velocitySum / velocityCount : 0.6)),
        });
      }
      startFrame = -1;
      gap = 0;
      velocitySum = 0;
      velocityCount = 0;
    };
    for (let f = 0; f < frames; f++) {
      const index = f * pitchCount + p;
      if (active[index]) {
        if (startFrame < 0) startFrame = f;
        gap = 0;
        velocitySum += strength[index];
        velocityCount++;
      } else if (startFrame >= 0) {
        gap++;
        if (gap > maxGap) flush(f - gap + 1);
      }
    }
    flush(frames);
  }

  notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  return notes;
}

/** Very short input: a single window over the whole file. */
function detectShort(mono: Float32Array, sampleRate: number, options: DetectOptions): DetectedNote[] {
  const minPitch = options.minPitch ?? 36;
  const maxPitch = options.maxPitch ?? 96;
  const size = 1024;
  const fft = new FFT(size);
  const re = new Float32Array(size);
  const im = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const value = mono[i] ?? 0;
    re[i] = value * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
    im[i] = 0;
  }
  fft.transform(re, im);
  const binHz = Math.min(ANALYSIS_RATE, sampleRate) / size;
  let best = -1;
  let bestValue = 0;
  for (let p = minPitch; p <= maxPitch; p++) {
    const f0 = 440 * Math.pow(2, (p - 69) / 12);
    const bin = Math.round(f0 / binHz);
    if (bin <= 0 || bin >= size / 2) continue;
    const value = Math.sqrt(re[bin] * re[bin] + im[bin] * im[bin]);
    if (value > bestValue) {
      bestValue = value;
      best = p;
    }
  }
  if (best < 0) return [];
  const duration = mono.length / sampleRate;
  return [{ pitch: best, start: 0, end: Math.max(0.05, duration), velocity: 0.8 }];
}

/** MIDI note numbers to a compact summary like "C4 E4 G4". */
export function pitchHistogram(notes: DetectedNote[], limit = 6): Array<{ pitch: number; count: number }> {
  const counts = new Map<number, number>();
  for (const note of notes) counts.set(note.pitch, (counts.get(note.pitch) ?? 0) + 1);
  return [...counts.entries()]
    .map(([pitch, count]) => ({ pitch, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
