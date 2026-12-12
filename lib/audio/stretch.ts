// Time stretching (WSOLA: overlap-add of the best-matching short segments), so speed changes keep the pitch,
// and a plain resample path for the "tape" style speed change that moves the pitch with the speed.
import { resample, type Progress } from "./dsp";

export type StretchOptions = { factor: number; preservePitch: boolean };

const WINDOW = 2048;
const SEARCH = 441;

/** WSOLA stretch of mono samples by `factor` (2 = twice as long). */
export function wsola(input: Float32Array, factor: number, onProgress?: Progress): Float32Array {
  if (!input.length || Math.abs(factor - 1) < 1e-4) return input;
  const hop = Math.round(WINDOW / 2);
  const hopIn = Math.max(1, Math.round(hop / factor));
  const length = Math.round(input.length * factor);
  const out = new Float32Array(length + WINDOW);
  const fade = new Float32Array(WINDOW);
  for (let i = 0; i < WINDOW; i++) fade[i] = i < hop ? i / hop : 1 - (i - hop) / (WINDOW - hop);
  const half = WINDOW >> 1;
  let outPos = 0;
  let inPos = 0;
  let lastOffset = 0;
  while (inPos + WINDOW + SEARCH < input.length && outPos + WINDOW < out.length) {
    // Search around the expected position for the segment whose second half best continues the last one.
    const expected = inPos + lastOffset * factor;
    let bestOffset = 0;
    let bestError = Infinity;
    const prevStart = Math.max(0, expected - half);
    for (let s = -SEARCH; s <= SEARCH; s += 3) {
      const candidate = Math.round(expected + s);
      if (candidate - half < 0 || candidate + half >= input.length) continue;
      let error = 0;
      for (let i = 0; i < half; i += 2) {
        const d = input[candidate - half + i] - input[prevStart + i];
        error += d * d;
      }
      error += Math.abs(s) * 1e-6;
      if (error < bestError) {
        bestError = error;
        bestOffset = candidate - expected;
      }
    }
    const source = Math.round(expected + bestOffset);
    for (let i = 0; i < WINDOW; i++) out[outPos + i] += input[source + i] * fade[i];
    lastOffset = source - inPos - hopIn;
    outPos += hop;
    inPos += hopIn;
    if ((outPos / hop) % 64 === 0) onProgress?.(inPos / input.length);
  }
  out.fill(0, Math.min(out.length, Math.round(input.length * factor)));
  return out;
}

/** Change the speed of one channel. */
export function changeSpeed(channel: Float32Array, rate: number, { factor, preservePitch }: StretchOptions, onProgress?: Progress): Float32Array {
  if (preservePitch) return resample(wsola(channel, factor, onProgress), rate, rate * factor);
  // Tape style: playing faster raises the pitch, slower lowers it.
  const length = Math.round(channel.length / factor);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const position = i * factor;
    const index = Math.min(channel.length - 1, Math.floor(position));
    const next = Math.min(channel.length - 1, index + 1);
    const fraction = position - index;
    out[i] = channel[index] * (1 - fraction) + channel[next] * fraction;
  }
  return out;
}
