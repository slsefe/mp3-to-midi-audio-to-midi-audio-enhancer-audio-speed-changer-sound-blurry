// The two heavy jobs (time-stretch, cleanup) run off the main thread in a Worker
// built from the self-contained source below, so the page stays usable and the
// progress bar keeps moving. A browser without Worker gets the same maths from
// lib/audio/stretch.ts and lib/audio/effects.ts on the main thread.

export type Channels = Float32Array[];

const SOURCE = `
var W = 2048, SEARCH = 441;
function wsola(input, factor) {
  if (!input.length || Math.abs(factor - 1) < 1e-4) return input;
  var hop = W / 2, hopIn = Math.max(1, Math.round(hop / factor));
  var length = Math.round(input.length * factor);
  var out = new Float32Array(length + W), fade = new Float32Array(W), i;
  for (i = 0; i < W; i++) fade[i] = i < hop ? i / hop : 1 - (i - hop) / (W - hop);
  var half = W >> 1, outPos = 0, inPos = 0, lastOffset = 0;
  while (inPos + W + SEARCH < input.length && outPos + W < out.length) {
    var expected = inPos + lastOffset * factor, bestOffset = 0, bestError = Infinity;
    var prevStart = Math.max(0, expected - half), s;
    for (s = -SEARCH; s <= SEARCH; s += 3) {
      var candidate = Math.round(expected + s);
      if (candidate - half < 0 || candidate + half >= input.length) continue;
      var error = 0;
      for (i = 0; i < half; i += 2) { var d = input[candidate - half + i] - input[prevStart + i]; error += d * d; }
      error += Math.abs(s) * 1e-6;
      if (error < bestError) { bestError = error; bestOffset = candidate - expected; }
    }
    var source = Math.round(expected + bestOffset);
    for (i = 0; i < W; i++) out[outPos + i] += input[source + i] * fade[i];
    lastOffset = source - inPos - hopIn;
    outPos += hop; inPos += hopIn;
  }
  out.fill(0, Math.min(out.length, length));
  return out;
}
function resample(input, from, to) {
  var ratio = to / from, length = Math.max(1, Math.round(input.length / ratio)), out = new Float32Array(length);
  for (var i = 0; i < length; i++) {
    var p = i * ratio, a = Math.min(input.length - 1, Math.floor(p)), b = Math.min(input.length - 1, a + 1), f = p - a;
    out[i] = input[a] * (1 - f) + input[b] * f;
  }
  return out;
}
function fft(re, im, inv) {
  var n = re.length, i, j, bit, len, k;
  for (i = 1, j = 0; i < n; i++) {
    for (bit = n >> 1; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (len = 2; len <= n; len <<= 1) {
    var ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (i = 0; i < n; i += len) {
      var cr = 1, ci = 0;
      for (k = 0; k < len / 2; k++) {
        var a = i + k, b = i + k + len / 2;
        var tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        var ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
  if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function denoise(channel, amount, report) {
  if (amount <= 0) return channel;
  var size = 1024, hop = 256, win = new Float32Array(size), i, f, b;
  for (i = 0; i < size; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size);
  if (channel.length < size) return channel;
  var frames = Math.floor((channel.length - size) / hop) + 1, bins = size / 2 + 1;
  var mags = new Array(frames), phs = new Array(frames), re = new Float32Array(size), im = new Float32Array(size);
  for (f = 0; f < frames; f++) {
    var off = f * hop;
    for (i = 0; i < size; i++) { re[i] = channel[off + i] * win[i]; im[i] = 0; }
    fft(re, im, false);
    var mag = new Float32Array(bins), ph = new Float32Array(bins);
    for (b = 0; b < bins; b++) { mag[b] = Math.sqrt(re[b] * re[b] + im[b] * im[b]); ph[b] = Math.atan2(im[b], re[b]); }
    mags[f] = mag; phs[f] = ph;
    if (f % 256 === 0 && report) report(f / frames * 0.45);
  }
  var sampled = Math.min(frames, 360), stride = frames / sampled, profile = new Float32Array(bins), col = [];
  for (b = 0; b < bins; b++) {
    col.length = 0;
    for (f = 0; f < sampled; f++) col.push(mags[Math.floor(f * stride)][b]);
    col.sort(function (x, y) { return x - y; });
    profile[b] = col[Math.floor(col.length * 0.2)] || 0;
  }
  var out = new Float32Array(channel.length + size), weight = new Float32Array(channel.length + size);
  for (f = 0; f < frames; f++) {
    var mag2 = mags[f], ph2 = phs[f];
    for (b = 0; b < bins; b++) {
      var kept = Math.max(mag2[b] - profile[b] * amount * 2.2, mag2[b] * 0.06);
      var rr = kept * Math.cos(ph2[b]), ii = kept * Math.sin(ph2[b]);
      re[b] = rr; im[b] = ii;
      if (b > 0 && b < size / 2) { re[size - b] = rr; im[size - b] = -ii; }
    }
    fft(re, im, true);
    var off2 = f * hop;
    for (i = 0; i < size; i++) { out[off2 + i] += re[i] * win[i]; weight[off2 + i] += win[i] * win[i]; }
    if (f % 256 === 0 && report) report(0.45 + f / frames * 0.4);
  }
  var result = new Float32Array(channel.length);
  for (i = 0; i < result.length; i++) result[i] = weight[i] > 1e-4 ? out[i] / weight[i] : channel[i];
  return result;
}
function coefs(type, sr, fq, q, gainDb) {
  var A = gainDb ? Math.pow(10, gainDb / 40) : 1, w = 2 * Math.PI * Math.min(fq, sr * 0.45) / sr, c = Math.cos(w), s = Math.sin(w);
  var alpha = s / (2 * q), b0, b1, b2, a0, a1, a2, F;
  if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
  else if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + alpha; a1 = -2 * c; a2 = 1 - alpha; }
  else if (type === "pk") { b0 = 1 + alpha * A; b1 = -2 * c; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * c; a2 = 1 - alpha / A; }
  else { F = Math.sqrt(A); b0 = A * ((A + 1) - (A - 1) * c + 2 * F * alpha); b1 = 2 * A * ((A - 1) - (A + 1) * c); b2 = A * ((A + 1) - (A - 1) * c - 2 * F * alpha); a0 = (A + 1) + (A - 1) * c + 2 * F * alpha; a1 = -2 * ((A - 1) + (A + 1) * c); a2 = (A + 1) + (A - 1) * c - 2 * F * alpha; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function biquad(x, k) {
  var out = new Float32Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (var i = 0; i < x.length; i++) {
    var y = k[0] * x[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y; out[i] = y;
  }
  return out;
}
self.onmessage = function (event) {
  var m = event.data;
  try {
    var sr = m.sampleRate, s = m.settings, out = m.channels, c, progress = function (p) { self.postMessage({ id: m.id, type: "progress", percent: Math.round(p * 100) }); };
    if (!out.length || !out[0].length) {
      out = [new Float32Array(sr)];
    } else if (m.op === "speed") {
      var factor = 1 / s.speed;
      out = out.map(function (ch, index) {
        var stretched = factor === 1 ? ch : resample(wsola(ch, factor), sr, sr * factor);
        progress((index + 1) / out.length);
        return stretched;
      });
    } else if (m.op === "enhance") {
      var chain = [];
      if (s.tone === "voice") chain = [coefs("hp", sr, 90, 0.7, 0), coefs("pk", sr, 320, 1.2, -2), coefs("pk", sr, 3000, 1.1, 3)];
      else if (s.tone === "music") chain = [coefs("hp", sr, 35, 0.7, 0), coefs("pk", sr, 120, 1.0, 1.5), coefs("pk", sr, 9000, 1.0, 1.5)];
      else chain = [coefs("hp", sr, 45, 0.7, 0)];
      out = out.map(function (ch, index) {
        var data = denoise(ch, s.noise / 100, function (p) { progress((index + p) / out.length); });
        for (var k = 0; k < chain.length; k++) data = biquad(data, chain[k]);
        return data;
      });
      if (s.normalize) {
        var peak = 0;
        out.forEach(function (ch) { for (var i = 0; i < ch.length; i++) { var v = Math.abs(ch[i]); if (v > peak) peak = v; } });
        if (peak > 1e-6) { var gain = Math.pow(10, -1 / 20) / peak; out = out.map(function (ch) { var g = new Float32Array(ch.length); for (var i = 0; i < ch.length; i++) g[i] = ch[i] * gain; return g; }); }
      }
    }
    progress(1);
    var buffers = [];
    out.forEach(function (ch) { buffers.push(ch.buffer); });
    self.postMessage({ id: m.id, type: "done", channels: out }, buffers);
  } catch (error) {
    self.postMessage({ id: m.id, type: "failed", message: String(error && error.message || error) });
  }
};
`;

type Pending = {
  resolve: (channels: Channels) => void;
  reject: (error: Error) => void;
  onProgress: (percent: number) => void;
};

let shared: Worker | null = null;
const pending = new Map<number, Pending>();
let seq = 0;

function worker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (shared) return shared;
  try {
    const url = URL.createObjectURL(new Blob([SOURCE], { type: "text/javascript" }));
    const made = new Worker(url);
    made.onmessage = (event: MessageEvent<{ id: number; type: "progress" | "done" | "failed"; percent?: number; channels?: Channels; message?: string }>) => {
      const job = pending.get(event.data.id);
      if (!job) return;
      if (event.data.type === "progress") job.onProgress(event.data.percent ?? 0);
      else if (event.data.type === "done" && event.data.channels) {
        pending.delete(event.data.id);
        job.resolve(event.data.channels);
      } else {
        pending.delete(event.data.id);
        job.reject(new Error(event.data.message || "worker failed"));
      }
    };
    made.onerror = () => {
      for (const job of pending.values()) job.reject(new Error("worker failed"));
      pending.clear();
      shared = null;
    };
    shared = made;
    return made;
  } catch {
    return null;
  }
}

/**
 * Run a heavy job off the main thread. Returns null when this browser has no
 * Worker: the caller then runs the same job on the main thread.
 */
export function runInWorker(
  op: "speed" | "enhance",
  channels: Channels,
  sampleRate: number,
  settings: Record<string, number | string | boolean>,
  onProgress: (percent: number) => void,
): Promise<Channels> | null {
  const made = worker();
  if (!made) return null;
  const id = ++seq;
  return new Promise<Channels>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    try {
      made.postMessage({ id, op, sampleRate, settings, channels }, channels.map((channel) => channel.buffer));
    } catch {
      pending.delete(id);
      reject(new Error("worker failed"));
    }
  });
}
