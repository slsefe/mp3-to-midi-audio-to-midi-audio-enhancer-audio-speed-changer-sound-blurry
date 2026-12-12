// Audio processing for the muffled, speed and enhancer tools.
// Each function takes channel data and returns new channel data, so the visitor's
// original is never modified and the tool can offer a before/after.

import {
  applyBiquad,
  applyBiquads,
  highpassCoefs,
  lowpassCoefs,
  lowshelfCoefs,
  peakOf,
  peakingCoefs,
  dbToGain,
  FFT,
  hann,
} from "./dsp";

export type Channels = Float32Array[];

export function cloneChannels(channels: Channels): Channels {
  return channels.map((channel) => new Float32Array(channel));
}

/** Apply the same filter to every channel. */
function filterAll(channels: Channels, run: (channel: Float32Array) => Float32Array): Channels {
  return channels.map(run);
}

export type MufflePreset = "wall" | "underwater" | "room" | "custom";

export type MuffleSettings = {
  preset: MufflePreset;
  cutoff: number;
  intensity: number;
};

export function muffle(channels: Channels, sampleRate: number, settings: MuffleSettings): Channels {
  const wet = Math.max(0, Math.min(1, settings.intensity / 100));
  const cutoff = Math.max(80, Math.min(8000, settings.cutoff));
  const filtered = filterAll(channels, (channel) => {
    let data = applyBiquads(channel, [
      lowpassCoefs(sampleRate, cutoff, 0.54),
      lowpassCoefs(sampleRate, cutoff, 1.31),
    ]);
    if (settings.preset === "room") {
      data = applyBiquad(data, lowshelfCoefs(sampleRate, 220, 3));
    }
    if (settings.preset === "underwater") {
      data = applyBiquad(data, peakingCoefs(sampleRate, 180, 1.1, 4));
      data = applyBiquad(data, highpassCoefs(sampleRate, 60, 0.7));
    }
    return data;
  });

  if (wet >= 0.999) return filtered;
  return channels.map((channel, c) => {
    const out = new Float32Array(channel.length);
    const target = filtered[c] ?? channel;
    for (let i = 0; i < channel.length; i++) out[i] = channel[i] * (1 - wet) + target[i] * wet;
    return out;
  });
}

/** Time-stretch by overlap-add: speed 0.5 is twice as long, pitch unchanged. */
export function timeStretch(channels: Channels, sampleRate: number, speed: number): Channels {
  const rate = Math.max(0.1, Math.min(4, speed));
  const frame = Math.max(256, Math.round(sampleRate * 0.06));
  const hopOut = Math.round(frame / 4);
  const window = hann(frame);
  return channels.map((channel) => {
    const outLength = Math.max(1, Math.round(channel.length / rate));
    const out = new Float32Array(outLength + frame);
    const weight = new Float32Array(outLength + frame);
    const hopIn = hopOut * rate;
    let readPos = 0;
    for (let writePos = 0; writePos < outLength + frame; writePos += hopOut) {
      const inStart = Math.round(readPos);
      for (let i = 0; i < frame; i++) {
        const target = writePos + i;
        if (target >= out.length) break;
        const source = channel[inStart + i] ?? 0;
        out[target] += source * window[i];
        weight[target] += window[i];
      }
      readPos += hopIn;
      if (inStart > channel.length) break;
    }
    for (let i = 0; i < out.length; i++) {
      if (weight[i] > 1e-4) out[i] /= weight[i];
    }
    return out.slice(0, outLength);
  });
}

/** Spectral denoise: subtract a quiet-frame noise profile from each frame. */
export function denoise(channels: Channels, sampleRate: number, amountPercent: number): Channels {
  const amount = Math.max(0, Math.min(1, amountPercent / 100));
  if (amount <= 0) return cloneChannels(channels);
  const size = 1024;
  const hop = 256;
  const window = hann(size);
  const fft = new FFT(size);
  return channels.map((channel) => {
    if (channel.length < size) return cloneChannels([channel])[0];
    const frames = Math.floor((channel.length - size) / hop) + 1;
    const bins = size / 2 + 1;
    const magnitudes: Float32Array[] = [];
    const phases: Float32Array[] = [];
    const re = new Float32Array(size);
    const im = new Float32Array(size);
    for (let f = 0; f < frames; f++) {
      const offset = f * hop;
      for (let i = 0; i < size; i++) {
        re[i] = (channel[offset + i] ?? 0) * window[i];
        im[i] = 0;
      }
      fft.transform(re, im);
      const mag = new Float32Array(bins);
      const phase = new Float32Array(bins);
      for (let b = 0; b < bins; b++) {
        mag[b] = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
        phase[b] = Math.atan2(im[b], re[b]);
      }
      magnitudes.push(mag);
      phases.push(phase);
    }
    // Noise profile: a low percentile per bin over the whole file.
    const profile = new Float32Array(bins);
    const column = new Float32Array(frames);
    for (let b = 0; b < bins; b++) {
      for (let f = 0; f < frames; f++) column[f] = magnitudes[f][b];
      const sorted = Array.from(column).sort((a, b2) => a - b2);
      profile[b] = sorted[Math.floor(sorted.length * 0.2)] ?? 0;
    }
    const out = new Float32Array(channel.length + size);
    const weight = new Float32Array(channel.length + size);
    for (let f = 0; f < frames; f++) {
      const mag = magnitudes[f];
      const phase = phases[f];
      for (let b = 0; b < bins; b++) {
        const reduced = Math.max(mag[b] - profile[b] * amount * 2.2, mag[b] * 0.06);
        const real = reduced * Math.cos(phase[b]);
        const imag = reduced * Math.sin(phase[b]);
        re[b] = real;
        im[b] = imag;
        if (b > 0 && b < size / 2) {
          re[size - b] = real;
          im[size - b] = -imag;
        }
      }
      fft.inverse(re, im);
      const offset = f * hop;
      for (let i = 0; i < size; i++) {
        out[offset + i] += re[i] * window[i];
        weight[offset + i] += window[i] * window[i];
      }
    }
    const result = new Float32Array(channel.length);
    for (let i = 0; i < result.length; i++) {
      result[i] = weight[i] > 1e-4 ? out[i] / weight[i] : channel[i];
    }
    return result;
  });
}

export type EnhanceTone = "voice" | "music" | "natural";

export function enhance(
  channels: Channels,
  sampleRate: number,
  options: { noisePercent: number; normalize: boolean; tone: EnhanceTone },
): Channels {
  let data = denoise(channels, sampleRate, options.noisePercent);
  if (options.tone === "voice") {
    data = filterAll(data, (channel) =>
      applyBiquads(channel, [
        highpassCoefs(sampleRate, 90, 0.7),
        peakingCoefs(sampleRate, 320, 1.2, -2),
        peakingCoefs(sampleRate, 3000, 1.1, 3),
      ]),
    );
  } else if (options.tone === "music") {
    data = filterAll(data, (channel) =>
      applyBiquads(channel, [
        highpassCoefs(sampleRate, 35, 0.7),
        peakingCoefs(sampleRate, 120, 1.0, 1.5),
        peakingCoefs(sampleRate, 9000, 1.0, 1.5),
      ]),
    );
  } else {
    data = filterAll(data, (channel) => applyBiquad(channel, highpassCoefs(sampleRate, 45, 0.7)));
  }
  if (options.normalize) data = normalize(data, -1);
  return data;
}

/** Peak-normalise to a target ceiling in dBFS. */
export function normalize(channels: Channels, targetDb = -1): Channels {
  const peak = peakOf(channels);
  if (peak <= 1e-6) return cloneChannels(channels);
  const gain = dbToGain(targetDb) / peak;
  return channels.map((channel) => {
    const out = new Float32Array(channel.length);
    for (let i = 0; i < channel.length; i++) out[i] = channel[i] * gain;
    return out;
  });
}

/** One second of silence, used when a file holds no audio at all. */
export function silentBed(sampleRate: number, seconds = 1): Channels {
  return [new Float32Array(Math.round(sampleRate * seconds))];
}

/** Peak level as text for the result panel. */
export function levelDb(channels: Channels): number {
  const peak = peakOf(channels);
  return peak <= 0 ? -120 : Math.round(20 * Math.log10(peak) * 10) / 10;
}
