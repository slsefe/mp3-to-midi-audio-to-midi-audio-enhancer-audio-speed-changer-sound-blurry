// Band and harmonic/percussive stem separation: bass, drums, vocals-ish lead and "other" from one mix.
// A model-free method (median-filtering HPSS + band split + a centre-channel lead estimate); honest, fast and fully in the browser.
import { applyBiquad, highpassCoef, lowpassCoef, type Progress } from "./dsp";

export type StemName = "vocals" | "drums" | "bass" | "other";

/** One-pole smoother in place. */
function smooth(x: Float32Array, rate: number, seconds: number) {
  const a = Math.exp(-1 / (rate * seconds));
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y = a * y + (1 - a) * x[i];
    x[i] = y;
  }
}

/**
 * Separates a stereo mix into four stems, as stereo pairs. The mix is not modified.
 * Harmonic/percussive split on the amplitude envelope: a hit's envelope jumps above its 200 ms average,
 * a held note's sits on it (the idea of Fitzgerald's HPSS, on the envelope so it runs in linear time).
 */
export function separateStems(left: Float32Array, right: Float32Array, rate: number, onProgress?: Progress): Record<StemName, Float32Array[]> {
  const length = left.length;
  const mid = new Float32Array(length);
  const side = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    mid[i] = (left[i] + right[i]) * 0.5;
    side[i] = (left[i] - right[i]) * 0.5;
  }
  onProgress?.(0.1);
  const fast = new Float32Array(length);
  for (let i = 0; i < length; i++) fast[i] = Math.abs(mid[i]);
  const slow = new Float32Array(fast);
  smooth(fast, rate, 0.005);
  smooth(slow, rate, 0.2);
  const drumsMid = new Float32Array(length);
  const harmonicMid = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const h = slow[i];
    const p = Math.max(0, fast[i] - h);
    const ph = (p * p) / (p * p + h * h + 1e-9);
    drumsMid[i] = mid[i] * ph;
    harmonicMid[i] = mid[i] * (1 - ph);
  }
  onProgress?.(0.4);
  const lpf = (c: Float32Array, f: number, q = 0.707) => applyBiquad(c, lowpassCoef(rate, f, q));
  const hpf = (c: Float32Array, f: number, q = 0.707) => applyBiquad(c, highpassCoef(rate, f, q));
  const copy = (x: Float32Array) => new Float32Array(x);

  // Drums: percussive part, band 60 Hz..12 kHz.
  const drumsL = copy(drumsMid);
  const drumsR = copy(drumsMid);
  hpf(drumsL, 50);
  lpf(drumsL, 12000, 0.5);
  hpf(drumsR, 50);
  lpf(drumsR, 12000, 0.5);
  // Bass: harmonic, below 180 Hz.
  const bassL = copy(harmonicMid);
  const bassR = copy(harmonicMid);
  lpf(bassL, 180, 0.707);
  lpf(bassL, 180, 0.707);
  lpf(bassR, 180, 0.707);
  lpf(bassR, 180, 0.707);
  hpf(bassL, 35);
  hpf(bassR, 35);
  // Vocals: harmonic mid content 180 Hz..10 kHz that sits in the centre (mid >> side).
  const vocalsL = copy(harmonicMid);
  const vocalsR = copy(harmonicMid);
  hpf(vocalsL, 180);
  lpf(vocalsL, 10000);
  hpf(vocalsR, 180);
  lpf(vocalsR, 10000);
  for (let i = 0; i < length; i++) {
    const centre = Math.abs(mid[i]) / (Math.abs(side[i]) + Math.abs(mid[i]) * 0.3 + 1e-6);
    const w = Math.min(1, Math.max(0, (centre - 0.6) / 0.8));
    vocalsL[i] *= w;
    vocalsR[i] *= w;
  }
  onProgress?.(0.7);
  // Other: everything the three above did not take, keeping the stereo image.
  const otherL = new Float32Array(length);
  const otherR = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    otherL[i] = left[i] - (drumsL[i] + bassL[i] + vocalsL[i]);
    otherR[i] = right[i] - (drumsR[i] + bassR[i] + vocalsR[i]);
  }
  onProgress?.(1);
  return { vocals: [vocalsL, vocalsR], drums: [drumsL, drumsR], bass: [bassL, bassR], other: [otherL, otherR] };
}
