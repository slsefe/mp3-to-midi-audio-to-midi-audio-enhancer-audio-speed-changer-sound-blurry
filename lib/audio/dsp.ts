// Small, dependency-free audio helpers: FFT, resampling, biquads, metering.
// Everything here works on Float32Array channel data and runs in the browser.

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** Mix any number of channels down to one. */
/** Alias kept for the decoder: one monaural signal from the channels. */
export const monoFrom = toMono;

export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const length = channels[0].length;
  const out = new Float32Array(length);
  for (let c = 0; c < channels.length; c++) {
    const data = channels[c];
    for (let i = 0; i < length; i++) out[i] += data[i] / channels.length;
  }
  return out;
}

export function peakOf(channels: Float32Array[]): number {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      const v = Math.abs(channel[i]);
      if (v > peak) peak = v;
    }
  }
  return peak;
}

export function rmsOf(channels: Float32Array[]): number {
  let sum = 0;
  let count = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      sum += channel[i] * channel[i];
      count++;
    }
  }
  return count === 0 ? 0 : Math.sqrt(sum / count);
}

export function resampleMono(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input;
  const ratio = toRate / fromRate;
  const length = Math.max(1, Math.round(input.length * ratio));
  const out = new Float32Array(length);
  const step = fromRate / toRate;
  for (let i = 0; i < length; i++) {
    const position = i * step;
    const index = Math.floor(position);
    const frac = position - index;
    const a = input[index] ?? 0;
    const b = input[index + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

export function resampleChannels(channels: Float32Array[], fromRate: number, toRate: number): Float32Array[] {
  if (fromRate === toRate) return channels;
  return channels.map((channel) => resampleMono(channel, fromRate, toRate));
}

/** In-place iterative radix-2 FFT. */
export class FFT {
  readonly size: number;
  private readonly cosTable: Float64Array;
  private readonly sinTable: Float64Array;
  private readonly reverse: Uint32Array;

  constructor(size: number) {
    if (size < 2 || (size & (size - 1)) !== 0) throw new Error("FFT size must be a power of two");
    this.size = size;
    const half = size >> 1;
    this.cosTable = new Float64Array(half);
    this.sinTable = new Float64Array(half);
    for (let i = 0; i < half; i++) {
      this.cosTable[i] = Math.cos((-2 * Math.PI * i) / size);
      this.sinTable[i] = Math.sin((-2 * Math.PI * i) / size);
    }
    this.reverse = new Uint32Array(size);
    let bits = 0;
    while (1 << bits < size) bits++;
    for (let i = 0; i < size; i++) {
      let value = i;
      let reversed = 0;
      for (let b = 0; b < bits; b++) {
        reversed = (reversed << 1) | (value & 1);
        value >>= 1;
      }
      this.reverse[i] = reversed;
    }
  }

  transform(re: Float32Array, im: Float32Array): void {
    const n = this.size;
    for (let i = 0; i < n; i++) {
      const j = this.reverse[i];
      if (j > i) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const step = n / len;
      for (let start = 0; start < n; start += len) {
        for (let j = 0; j < half; j++) {
          const k = j * step;
          const c = this.cosTable[k];
          const s = this.sinTable[k];
          const a = start + j;
          const b = a + half;
          const xr = re[b] * c - im[b] * s;
          const xi = re[b] * s + im[b] * c;
          re[b] = re[a] - xr;
          im[b] = im[a] - xi;
          re[a] += xr;
          im[a] += xi;
        }
      }
    }
  }

  inverse(re: Float32Array, im: Float32Array): void {
    for (let i = 0; i < re.length; i++) {
      const tr = re[i];
      re[i] = im[i];
      im[i] = tr;
    }
    this.transform(re, im);
    const scale = 1 / this.size;
    for (let i = 0; i < re.length; i++) {
      const tr = re[i];
      re[i] = im[i] * scale;
      im[i] = tr * scale;
    }
  }
}

export type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

export function lowpassCoefs(sampleRate: number, frequency: number, q = Math.SQRT1_2): Biquad {
  const w0 = (2 * Math.PI * clamp(frequency, 10, sampleRate / 2 - 20)) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 - cos) / 2) / a0,
    b1: (1 - cos) / a0,
    b2: ((1 - cos) / 2) / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

export function highpassCoefs(sampleRate: number, frequency: number, q = Math.SQRT1_2): Biquad {
  const w0 = (2 * Math.PI * clamp(frequency, 10, sampleRate / 2 - 20)) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 + cos) / 2) / a0,
    b1: (-(1 + cos)) / a0,
    b2: ((1 + cos) / 2) / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

export function peakingCoefs(sampleRate: number, frequency: number, q: number, gainDb: number): Biquad {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * clamp(frequency, 10, sampleRate / 2 - 20)) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha / A;
  return {
    b0: (1 + alpha * A) / a0,
    b1: (-2 * cos) / a0,
    b2: (1 - alpha * A) / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha / A) / a0,
  };
}

export function lowshelfCoefs(sampleRate: number, frequency: number, gainDb: number): Biquad {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * clamp(frequency, 10, sampleRate / 2 - 20)) / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const alpha = (sin / 2) * Math.SQRT2;
  const beta = 2 * Math.sqrt(A) * alpha;
  const a0 = A + 1 + (A - 1) * cos + beta;
  return {
    b0: (A * (A + 1 - (A - 1) * cos + beta)) / a0,
    b1: (2 * A * (A - 1 - (A + 1) * cos)) / a0,
    b2: (A * (A + 1 - (A - 1) * cos - beta)) / a0,
    a1: (-2 * (A - 1 + (A + 1) * cos)) / a0,
    a2: (A + 1 + (A - 1) * cos - beta) / a0,
  };
}

/** Run one biquad over a channel, returning new data. */
export function applyBiquad(input: Float32Array, coefs: Biquad): Float32Array {
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = coefs.b0 * x0 + coefs.b1 * x1 + coefs.b2 * x2 - coefs.a1 * y1 - coefs.a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    out[i] = y0;
  }
  return out;
}

export function applyBiquads(input: Float32Array, list: Biquad[]): Float32Array {
  let data = input;
  for (const coefs of list) data = applyBiquad(data, coefs);
  return data;
}

/** Hann window of a given size. */
export function hann(size: number): Float32Array {
  const win = new Float32Array(size);
  for (let i = 0; i < size; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  return win;
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  return gain <= 0 ? -120 : 20 * Math.log10(gain);
}

// Names the tools and the older helpers import.
export type Progress = (fraction: number, label?: string) => void;
export const resample = resampleMono;
export const Fft = FFT;
export const highpassCoef = highpassCoefs;
export const lowpassCoef = lowpassCoefs;
