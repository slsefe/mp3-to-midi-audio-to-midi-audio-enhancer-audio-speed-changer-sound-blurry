// Audio file encoders: WAV (16-bit or 24-bit PCM) and MP3 (LameJS, loaded on demand).
import type { Progress } from "./dsp";

export type Channels = { channels: Float32Array[]; rate: number };

function interleave(channels: Float32Array[]): Float32Array {
  const count = channels.length;
  const length = channels[0].length;
  const out = new Float32Array(length * count);
  for (let i = 0; i < length; i++) for (let c = 0; c < count; c++) out[i * count + c] = channels[c][i];
  return out;
}

function clampSample(x: number) {
  return x < -1 ? -1 : x > 1 ? 1 : x;
}

/** WAV bytes: 16-bit PCM for compact downloads, 24-bit when `bits` is 24. */
export function encodeWav({ channels, rate }: Channels, bits: 16 | 24 = 16): Uint8Array {
  const interleaved = interleave(channels);
  const bytesPerSample = bits / 8;
  const dataSize = interleaved.length * bytesPerSample;
  const out = new Uint8Array(44 + dataSize);
  const view = new DataView(out.buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) out[offset + i] = text.charCodeAt(i);
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels.length * bytesPerSample, true);
  view.setUint16(32, channels.length * bytesPerSample, true);
  view.setUint16(34, bits, true);
  write(36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < interleaved.length; i++) {
    const full = Math.round(clampSample(interleaved[i]) * (bits === 16 ? 32767 : 8388607));
    if (bits === 16) {
      view.setInt16(offset, full, true);
      offset += 2;
    } else {
      view.setUint8(offset, full & 0xff);
      view.setUint8(offset + 1, (full >> 8) & 0xff);
      view.setUint8(offset + 2, (full >> 16) & 0xff);
      offset += 3;
    }
  }
  return out;
}

export function decodeWavToChannels(bytes: Uint8Array): Channels {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let rate = 44100;
  let channels = 2;
  let bits = 16;
  while (offset + 8 <= bytes.length) {
    const id = view.getUint32(offset, false);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 0x666d7420) {
      channels = view.getUint16(body + 2, true);
      rate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
    }
    if (id === 0x64617461) {
      const frames = Math.floor(size / (channels * (bits / 8)));
      const out: Float32Array[] = Array.from({ length: channels }, () => new Float32Array(frames));
      for (let f = 0; f < frames; f++) {
        for (let c = 0; c < channels; c++) {
          const at = body + (f * channels + c) * (bits / 8);
          out[c][f] = bits === 16 ? view.getInt16(at, true) / 32768 : (view.getUint32(at, true) << 8) / 2147483648;
        }
      }
      return { channels: out, rate };
    }
    offset = body + size + (size % 2);
  }
  throw new Error("no_audio");
}

/** MP3 at 192 kbps (or `kbps`), encoded in blocks so the page stays responsive. */
export async function encodeMp3({ channels, rate }: Channels, onProgress?: Progress, kbps = 192): Promise<Uint8Array> {
  const lame = (await import("@breezystack/lamejs")).default;
  const encoder = new lame.Mp3Encoder(channels.length, rate, kbps);
  const mono = channels.length === 1 ? channels[0] : interleave(channels);
  const block = 1152 * channels.length;
  const parts: Uint8Array[] = [];
  const int16 = new Int16Array(mono.length);
  for (let i = 0; i < mono.length; i++) int16[i] = clampSample(mono[i]) < 0 ? Math.round(clampSample(mono[i]) * 32768) : Math.round(clampSample(mono[i]) * 32767);
  for (let i = 0; i < int16.length; i += block) {
    const slice = int16.subarray(i, Math.min(int16.length, i + block));
    const chunk = channels.length === 2 ? encoder.encodeBuffer(slice.subarray(0, slice.length / 2), slice.subarray(slice.length / 2)) : encoder.encodeBuffer(slice);
    if (chunk.length) parts.push(new Uint8Array(chunk));
    if (onProgress && i % (block * 50) === 0) {
      onProgress(i / int16.length);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  const end = encoder.flush();
  if (end.length) parts.push(new Uint8Array(end));
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  onProgress?.(1);
  return out;
}

export function downloadBlob(bytes: Uint8Array | Blob, name: string, type: string) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || "audio";
