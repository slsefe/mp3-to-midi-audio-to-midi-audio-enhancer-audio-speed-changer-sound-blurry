"use client";

// The pieces every tool on this site is built from: the file field, the player
// (a real <audio> element, so play, pause and seek are the browser's own), the
// piano roll that draws the result, the figures row and the progress line.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import type { ButtonHTMLAttributes } from "react";
import { Dropzone, PrimaryAction } from "@/components/Layout";
import type { UiStrings } from "@/lib/ui-strings";
import type { Note } from "@/lib/audio/midi";

export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const total = Math.round(safe);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function UploadGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function PlayGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 2.6c0-.6.7-1 1.2-.7l8 5.4c.4.3.4.9 0 1.2l-8 5.4c-.5.3-1.2-.1-1.2-.7V2.6Z" fill="currentColor" />
    </svg>
  );
}

export function PauseGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3.5" y="2.5" width="3.5" height="11" rx="1" fill="currentColor" />
      <rect x="9" y="2.5" width="3.5" height="11" rx="1" fill="currentColor" />
    </svg>
  );
}

export function DownloadGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v10m0 0 4-4m-4 4-4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** The visitor's file: a bordered drop area with a real "Choose file" button. */
export function SourceField({
  t,
  label,
  file,
  onFile,
  accept,
  disabled = false,
  inputProps,
}: {
  t: UiStrings;
  label: string;
  file: File | null;
  onFile: (file: File | null) => void;
  accept: string;
  disabled?: boolean;
  /** Extra attributes and the ref for the native file input (its id, name, tool markers). */
  inputProps?: ComponentProps<"input"> & Record<`data-${string}`, string | undefined>;
}) {
  const [over, setOver] = useState(false);
  const hintId = useId();
  return (
    <div
      className="tool-source"
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (disabled) return;
        event.preventDefault();
        setOver(false);
        onFile(event.dataTransfer.files?.[0] ?? null);
      }}
    >
      <p className="tool-source-label" id={hintId}>
        {label}
      </p>
      <Dropzone
        over={over}
        choose={t.chooseFile}
        file={
          <input
            {...inputProps}
            type="file"
            accept={accept}
            aria-describedby={hintId}
            onChange={(event) => onFile(event.target.files?.[0] ?? null)}
          />
        }
      >
        <span className="tool-drop-body">
          <span className="tool-drop-icon" aria-hidden="true">
            <UploadGlyph />
          </span>
          <span className="tool-drop-text">{file ? file.name : t.dropHere}</span>
          <span className="tool-drop-hint">{t.fileTypes}</span>
        </span>
      </Dropzone>
    </div>
  );
}

/** Play / pause and a seek bar on a real audio element. */
export function Transport({ src, t, name }: { src: string | null; t: UiStrings; name?: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setPosition(0);
    setDuration(0);
  }, [src]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      const started = el.play();
      if (started && typeof started.catch === "function") started.catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  };

  const seek = (value: number) => {
    const el = ref.current;
    if (!el) return;
    el.currentTime = value;
    setPosition(value);
  };

  const max = duration > 0 ? duration : 1;

  return (
    <div className="tool-transport" data-transport data-playing={playing ? "" : undefined}>
      <button type="button" className="tool-play" onClick={toggle} aria-label={playing ? t.pause : t.play} aria-pressed={playing}>
        <span className="tool-play-glyph" aria-hidden="true">{playing ? <PauseGlyph /> : <PlayGlyph />}</span>
        <span>{playing ? t.pause : t.play}</span>
      </button>
      <input
        type="range"
        className="tool-seek"
        min={0}
        max={max}
        step={0.05}
        value={Math.min(position, max)}
        aria-label={t.seek}
        onChange={(event) => seek(Number(event.target.value))}
      />
      <span className="tool-time">
        {formatTime(position)} / {formatTime(duration)}
      </span>
      {src ? (
        <audio
          ref={ref}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setPosition(0);
          }}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        />
      ) : null}
      {name ? <span className="tool-transport-name">{name}</span> : null}
    </div>
  );
}

/** The result as a picture: the notes on a piano roll, time running left to right. */
export function PianoRoll({
  notes,
  duration,
  label,
  height = 150,
}: {
  notes: readonly Note[];
  duration: number;
  label: string;
  height?: number;
}) {
  const view = useMemo(() => {
    let low = 127;
    let high = 0;
    for (const note of notes) {
      low = Math.min(low, note.midi);
      high = Math.max(high, note.midi);
    }
    if (notes.length === 0) {
      low = 60;
      high = 72;
    }
    if (high - low < 12) {
      const middle = (high + low) / 2;
      low = Math.max(0, Math.round(middle - 6));
      high = low + 12;
    }
    return { low: Math.max(0, low - 1), high: Math.min(127, high + 1) };
  }, [notes]);

  const span = Math.max(duration, 0.001);
  const rows = view.high - view.low + 1;
  const width = 1000;
  const rowHeight = height / rows;
  const octaves: number[] = [];
  for (let pitch = view.low; pitch <= view.high; pitch += 1) {
    if (pitch % 12 === 0) octaves.push(pitch);
  }

  return (
    <svg
      className="piano-roll"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      data-notes={notes.length}
    >
      <rect x="0" y="0" width={width} height={height} className="piano-roll-ground" />
      {octaves.map((pitch) => (
        <line
          key={pitch}
          x1={0}
          x2={width}
          y1={(view.high - pitch) * rowHeight + rowHeight}
          y2={(view.high - pitch) * rowHeight + rowHeight}
          className="piano-roll-octave"
        />
      ))}
      {notes.map((note, index) => {
        const x = (note.start / span) * width;
        const w = Math.max(2.5, ((note.end - note.start) / span) * width);
        const y = (view.high - note.midi) * rowHeight;
        const velocity = Math.max(0.35, Math.min(1, note.velocity || 0.7));
        return (
          <rect
            key={`${note.midi}-${note.start}-${index}`}
            x={Math.max(0, Math.min(width - 1, x))}
            y={y + rowHeight * 0.12}
            width={Math.min(w, width - x)}
            height={Math.max(1.5, rowHeight * 0.76)}
            className="piano-roll-note"
            opacity={velocity}
          />
        );
      })}
    </svg>
  );
}

export function Figures({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="tool-figures">
      {items.map((item) => (
        <div key={item.label} className="tool-figure">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Progress({ label, percent }: { label: string; percent: number }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      className="tool-progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label}
    >
      <div className="tool-progress-track">
        <div className="tool-progress-bar" style={{ width: `${Math.max(6, value)}%` }} />
      </div>
      <p className="tool-progress-text">
        <span>{label}</span>
        <span className="tool-progress-value">{value}%</span>
      </p>
    </div>
  );
}

export function ErrorLine({ message }: { message: string }) {
  return (
    <p className="tool-error" role="alert">
      {message}
    </p>
  );
}

/** The tool's one run button: the kit's primary action, marked as the tool's own job so a journey can find it. */
export function RunAction({ children, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { hint?: ReactNode }) {
  return (
    <div className="capability-actions">
      <PrimaryAction {...button} className="primary" data-jtbd-action="run" data-tool-primary="">{children}</PrimaryAction>
    </div>
  );
}

export function ResultShell({ state, children }: { state: string; children: ReactNode }) {
  return (
    <div className="tool-result" data-tool-output data-state={state} hidden={state === "idle"}>
      {children}
    </div>
  );
}

/** A blob's object URL, revoked when it is replaced. */
export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

/** The waveform the visitor picks a part of: peaks drawn, the chosen span shaded. */
export function WaveformRange({
  peaks,
  duration,
  range,
  onChange,
  t,
  shade = false,
}: {
  peaks: Float32Array;
  duration: number;
  range: [number, number];
  onChange: (range: [number, number]) => void;
  t: UiStrings;
  shade?: boolean;
}) {
  const width = 1000;
  const height = 90;
  const bars = peaks.length;
  const step = width / Math.max(1, bars);
  const startX = duration > 0 ? (range[0] / duration) * width : 0;
  const endX = duration > 0 ? (range[1] / duration) * width : width;
  return (
    <div className="tool-waveform">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={t.waveformLabel}>
        {Array.from(peaks).map((peak, index) => {
          const h = Math.max(1.5, peak * height * 0.92);
          return (
            <rect
              key={index}
              x={index * step}
              y={(height - h) / 2}
              width={Math.max(1, step * 0.72)}
              height={h}
              className="tool-waveform-bar"
            />
          );
        })}
        {shade ? (
          <>
            <rect x={0} y={0} width={Math.max(0, startX)} height={height} className="tool-waveform-mask" />
            <rect x={endX} y={0} width={Math.max(0, width - endX)} height={height} className="tool-waveform-mask" />
            <rect x={startX} y={0} width={Math.max(1, endX - startX)} height={height} className="tool-waveform-sel" />
          </>
        ) : null}
      </svg>
      {shade ? (
        <div className="tool-waveform-controls">
          <label className="tool-mini-field">
            <span>{t.selectionStart}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={range[0]}
              aria-label={t.selectionStart}
              onChange={(event) => onChange([Math.min(Number(event.target.value), range[1] - 0.5), range[1]])}
            />
            <output>{formatTime(range[0])}</output>
          </label>
          <label className="tool-mini-field">
            <span>{t.selectionEnd}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={0.1}
              value={range[1]}
              aria-label={t.selectionEnd}
              onChange={(event) => onChange([range[0], Math.max(Number(event.target.value), range[0] + 0.5)])}
            />
            <output>{formatTime(range[1])}</output>
          </label>
        </div>
      ) : null}
    </div>
  );
}
