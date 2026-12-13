"use client";

// The visitor's file, decoded once and shared by every tool: the audio data,
// its waveform peaks and the errors that sit next to the file field.

import { useEffect, useRef, useState } from "react";
import { decodeAudioFile, type DecodedAudio } from "@/lib/audio/decode";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

export const MAX_BYTES = 150 * 1024 * 1024;
export const formatBytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(0)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function peaksOf(mono: Float32Array, buckets = 240): Float32Array {
  const peaks = new Float32Array(buckets);
  const step = Math.max(1, Math.floor(mono.length / buckets));
  for (let i = 0; i < buckets; i += 1) {
    let peak = 0;
    const end = Math.min(mono.length, (i + 1) * step);
    for (let j = i * step; j < end; j += 128) {
      const v = Math.abs(mono[j]);
      if (v > peak) peak = v;
    }
    peaks[i] = peak;
  }
  return peaks;
}

export type Source = {
  file: File | null;
  audio: DecodedAudio | null;
  peaks: Float32Array;
  decoding: boolean;
  /** Waits for the decode of the file picked now, so an action never runs on a file half-read. */
  whenDecoded: () => Promise<DecodedAudio | null>;
  error: string | null;
  pick: (file: File | null) => void;
  clearError: () => void;
  focusInput: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
};

export function useSource(t: UiStrings): Source {
  const [file, setFile] = useState<File | null>(null);
  const [audio, setAudio] = useState<DecodedAudio | null>(null);
  const [peaks, setPeaks] = useState<Float32Array>(() => new Float32Array(240));
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const job = useRef(0);
  /** Resolves when the file picked now has been decoded (null when it could not be read). */
  const decoded = useRef<Promise<DecodedAudio | null>>(Promise.resolve(null));

  useEffect(() => {
    if (!file) return;
    const mine = ++job.current;
    setDecoding(true);
    setError(null);
    decoded.current
      .then((result) => {
        if (job.current !== mine) return;
        setAudio(result);
        if (result) setPeaks(peaksOf(result.mono));
      })
      .catch(() => {
        if (job.current !== mine) return;
        setAudio(null);
        setError(t.readError);
      })
      .finally(() => {
        if (job.current === mine) setDecoding(false);
      });
  }, [file, t.readError]);

  const pick = (next: File | null) => {
    setAudio(null);
    setError(null);
    decoded.current = Promise.resolve(null);
    if (!next) return;
    if (next.size > MAX_BYTES) {
      setFile(null);
      setError(formatMessage(t.sizeError, { size: formatBytes(next.size), limit: formatBytes(MAX_BYTES) }));
      return;
    }
    decoded.current = decodeAudioFile(next).catch(() => null);
    setFile(next);
  };

  return {
    file,
    audio,
    peaks,
    decoding,
    whenDecoded: () => decoded.current,
    error,
    pick,
    clearError: () => setError(null),
    focusInput: () => inputRef.current?.focus(),
    inputRef,
  };
}
