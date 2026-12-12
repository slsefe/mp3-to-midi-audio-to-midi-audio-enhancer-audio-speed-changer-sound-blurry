"use client";

// Random melody generator: key, scale, tempo and length compose a melody on the
// piano roll, played by the synth and downloaded as a Standard MIDI File.

import { useState } from "react";
import { ToolFrame, Field } from "@/components/Layout";
import { generateMelody, keyName, melodyLengthSeconds, type ScaleId } from "@/lib/audio/melody";
import type { Note } from "@/lib/audio/midi";
import { renderNotesToWav } from "@/lib/audio/synth";
import { downloadMidi } from "@/lib/audio/midi";
import type { MidiNote } from "@/lib/midi";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { ErrorLine, Figures, PianoRoll, Progress, ResultShell, Transport, formatTime, useObjectUrl } from "./ui";
import { DownloadGlyph } from "./ui";

const KEYS = ["C", "G", "D", "A", "F", "Bb", "Eb"];
const SCALES: { value: ScaleId; label: string }[] = [
  { value: "major", label: "Major" },
  { value: "minor", label: "Minor" },
  { value: "pentatonic-major", label: "Major pentatonic" },
  { value: "pentatonic-minor", label: "Minor pentatonic" },
  { value: "dorian", label: "Dorian" },
  { value: "blues", label: "Blues" },
];
const RH-y = 0;
