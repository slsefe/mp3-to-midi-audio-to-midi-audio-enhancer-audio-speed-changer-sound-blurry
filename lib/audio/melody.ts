// Random melody generator: a seeded composer writing to the piano roll's Note shape.
import type { Note } from "./midi";

export type ScaleId = "major" | "minor" | "pentatonic-major" | "pentatonic-minor" | "dorian" | "blues" | "chromatic";
export type MelodyOptions = { scale: ScaleId; key: number; bars: number; bpm: number; seed: number; range: number; rhythm: "steady" | "mixed" | "syncopated" };

const SCALES: Record<ScaleId, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  "pentatonic-major": [0, 2, 4, 7, 9],
  "pentatonic-minor": [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KEY_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const keyName = (key: number) => KEY_NAMES[key];

/** Compose `bars` 4/4 bars of a single-line melody that starts and ends on the tonic, mostly stepwise, with a motif. */
export function generateMelody({ scale, key, bars, bpm, seed, range, rhythm }: MelodyOptions): Note[] {
  const random = mulberry32(seed);
  const degrees = SCALES[scale];
  const base = 60 + key - 12; // degree 0 is the tonic below middle C
  const pitchOf = (degree: number) => {
    const octave = Math.floor(degree / degrees.length);
    const step = ((degree % degrees.length) + degrees.length) % degrees.length;
    return base + octave * 12 + degrees[step];
  };
  const beat = 60 / bpm;
  const notes: Note[] = [];
  let degree = degrees.length; // the tonic one octave up: a comfortable singing range
  const maxDegree = degrees.length * 2 + Math.round(range / 6);
  // A motif: 4 degree steps reused with variation each bar.
  const motif = Array.from({ length: 4 }, () => (random() < 0.6 ? 1 : -1) * (random() < 0.75 ? 1 : 2));
  const patterns: Record<MelodyOptions["rhythm"], number[][]> = {
    steady: [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1]],
    mixed: [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1.5, 0.5, 2], [2, 2], [0.5, 0.5, 0.5, 0.5, 1, 1]],
    syncopated: [[0.5, 0.5, 1, 0.5, 1, 0.5], [1, 0.5, 0.5, 1, 1], [0.5, 1.5, 1, 1], [1.5, 0.5, 1.5, 0.5]],
  };
  let time = 0;
  const totalBeats = bars * 4;
  let beatInBar = 0;
  let bar = 0;
  let motifIndex = 0;
  while (bar < bars) {
    const options = patterns[rhythm];
    const pattern = options[Math.floor(random() * options.length)];
    let used = 0;
    for (const length of pattern) {
      if (beatInBar + length > 4.001) break;
      const lastNote = bar === bars - 1 && beatInBar + length >= 3.999;
      let step: number;
      if (lastNote) {
        // cadence: move toward the tonic
        step = degree > degrees.length ? -1 : degree < degrees.length ? 1 : 0;
      } else if (random() < 0.22) {
        step = (random() < 0.5 ? 1 : -1) * Math.floor(random() * 3 + 2); // a leap
      } else {
        step = random() < 0.3 && scale !== "chromatic" ? motif[motifIndex++ % motif.length] : random() < 0.55 ? (random() < 0.5 ? 1 : -1) : 0;
      }
      if (random() < 0.12 && !lastNote) {
        // rest
      } else {
        degree = Math.max(0, Math.min(maxDegree, degree + step));
        const onBeat = used === 0 || length >= 1;
        notes.push({ midi: pitchOf(degree), start: time, end: time + length * beat * (lastNote ? 1 : 0.92), velocity: onBeat ? 92 : 74 });
      }
      time += length * beat;
      beatInBar += length;
      used += length;
    }
    time += (4 - beatInBar) * beat;
    beatInBar = 0;
    bar++;
  }
  return notes.filter((n) => n.end > n.start);
}

export const melodyLengthSeconds = (bars: number, bpm: number) => (bars * 4 * 60) / bpm;
