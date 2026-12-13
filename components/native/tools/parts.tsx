"use client";

// Pieces the file-based tools share beyond ui.tsx: naming the hidden file input
// (QA and the page address it as `source`) and the download row.

import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { DownloadGlyph } from "./ui";
import type { UiStrings } from "@/lib/ui-strings";
import { encodeMp3, downloadBlob } from "@/lib/audio/encode";
import type { Channels } from "@/lib/audio/effects";

/** Gives the Dropzone's file input its id and name once it is in the DOM. */
export function InputId({ id, inputRef }: { id: string; inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <span
      className="tool-source-input"
      aria-hidden="true"
      ref={(node) => {
        const input = node?.parentElement?.querySelector("input[type=file]") as HTMLInputElement | null;
        if (input) {
          input.id = id;
          input.name = id;
          if (inputRef.current !== input) inputRef.current = input;
        }
      }}
    />
  );
}

export { InputId as FileId };

/** The WAV download, and an MP3 that is encoded in the background once the result exists. */
export function AudioDownloads({
  t,
  name,
  channels,
  rate,
  mp3 = false,
  blob,
  outName,
}: {
  t: UiStrings;
  name?: string;
  channels?: Channels | null;
  rate?: number;
  mp3?: boolean;
  /** A finished file, for a tool whose result is already encoded. */
  blob?: Blob | null;
  /** An already-encoded MP3: the only download offered. */
  mp3Blob?: Blob | null;
  outName?: string;
}) {
  const fileName = outName ?? name ?? "audio";
  const wave = blob ?? (channels && channels[0]?.length ? new Blob([wavBytes(channels, rate ?? 44100) as BlobPart], { type: "audio/wav" }) : null);
  const [mp3Bytes, setMp3Bytes] = useState<Uint8Array | null>(null);
  const [mp3State, setMp3State] = useState<"idle" | "making" | "ready">("idle");

  useEffect(() => {
    setMp3Bytes(null);
    setMp3State("idle");
    if (!mp3 || !channels || !channels[0]?.length) return;
    let alive = true;
    setMp3State("making");
    const timer = setTimeout(() => {
      encodeMp3({ channels, rate: rate ?? 44100 })
        .then((bytes) => {
          if (!alive) return;
          setMp3Bytes(bytes);
          setMp3State("ready");
        })
        .catch(() => {
          if (alive) setMp3State("idle");
        });
    }, 60);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [channels, rate, mp3]);

  return (
    <div className="tool-actions">
      {mp3Bytes ? (
        <button type="button" className="tool-download" onClick={() => downloadBlob(mp3Bytes, `${fileName}.mp3`, "audio/mpeg")}>
          <DownloadGlyph />
          {t.downloadMp3}
        </button>
      ) : wave ? (
        <button type="button" className="ss-primary tool-download" onClick={() => downloadBlob(wave as Blob, `${fileName}.wav`, "audio/wav")}>
          <DownloadGlyph />
          {t.downloadWav}
        </button>
      ) : null}
      {mp3 ? (
        <button
          type="button"
          className="ss-primary tool-download"
          aria-disabled={!mp3Bytes}
          onClick={() => {
            if (mp3Bytes) downloadBlob(mp3Bytes, `${fileName}.mp3`, "audio/mpeg");
          }}
        >
          <DownloadGlyph />
          {mp3State === "making" ? t.mp3Preparing : t.downloadMp3}
        </button>
      ) : null}
    </div>
  );
}

import { wavBytes } from "@/lib/audio/wav";
