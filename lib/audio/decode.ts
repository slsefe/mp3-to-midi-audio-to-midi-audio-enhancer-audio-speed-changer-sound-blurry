// Reading the visitor's audio file: the browser's own decoder first, then a
// WAV reader of our own for the rare case the browser refuses a plain PCM file.

import { parseWav } from "./wav";
import { monoFrom } from "./dsp";

export type DecodedAudio = {
  channels: Float32Array[];
  sampleRate: number;
  duration: number;
  mono: Float32Array;
  /** The file decoded but holds no audio at all (a header-only or silent export). */
  empty: boolean;
};

let sharedContext: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedContext || sharedContext.state === "closed") sharedContext = new Ctor();
  return sharedContext;
}

export function getAudioContext(): AudioContext | null {
  return audioContext();
}

export async function decodeAudioFile(file: File | ArrayBuffer): Promise<DecodedAudio> {
  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error("unreadable");

  const context = audioContext();
  if (context) {
    try {
      const audio = await context.decodeAudioData(buffer.slice(0));
      const channels: Float32Array[] = [];
      for (let c = 0; c < audio.numberOfChannels; c++) channels.push(audio.getChannelData(c));
      return finish(channels, audio.sampleRate);
    } catch {
      // Fall through to our own reader: browsers reject some plain PCM files.
    }
  }
  const parsed = parseWav(buffer);
  if (!parsed) throw new Error("unreadable");
  return finish(parsed.channels, parsed.sampleRate);
}

function finish(channels: Float32Array[], sampleRate: number): DecodedAudio {
  const length = channels.length ? channels[0].length : 0;
  return {
    channels,
    sampleRate,
    duration: sampleRate > 0 ? length / sampleRate : 0,
    mono: length ? monoFrom(channels) : new Float32Array(0),
    empty: length === 0,
  };
}

/** A file we can recognise as audio from its first bytes, even if it holds nothing. */
export async function looksLikeAudio(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = String.fromCharCode(...head);
  if (text.startsWith("RIFF") || text.startsWith("RF64")) return true;
  if (text.startsWith("ID3")) return true;
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return true; // MPEG frame sync
  if (text.startsWith("fLaC") || text.startsWith("OggS")) return true;
  if (text.slice(4, 8) === "ftyp") return true; // M4A / MP4
  return false;
}
