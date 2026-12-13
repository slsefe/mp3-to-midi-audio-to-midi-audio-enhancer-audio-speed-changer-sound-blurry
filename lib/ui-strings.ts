// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Header and footer
  menu: "Menu",
  close: "Close",
  skipToContent: "Skip to content",
  footerSmallprint: "An independent site run by its owner. Audio is processed in your browser and never uploaded.",
  footerShipsite: "Built with Shipsite",

  // Shared tool chrome
  stepOne: "1. Add your audio",
  chooseFile: "Choose file",
  audioChoose: "Choose an audio file to start.",
  decoding: "Reading your file…",
  speedQuick: "Quick pick",
  waveformLabel: "Audio waveform",
  selectionStart: "Selection start",
  selectionEnd: "Selection end",
  dragHint: "or drop it here",
  dropHere: "Drop it to load",
  fileTypes: "MP3, WAV, M4A, OGG or FLAC · up to {limit}",
  fileLoaded: "Loaded: {name}",
  fileLoad: "Choose a different file",
  notReadyHint: "Add an audio file to start.",
  working: "Working…",
  readError: "Sorry, we couldn't read that file as audio. Try an MP3, WAV, M4A, OGG or FLAC file.",
  moreOptions: "More options",
  emptyAudio: "This file holds no audio at all — there was nothing to convert.",
  sizeError: "That file is {size}. This tool takes files up to {limit}.",
  play: "Play",
  pause: "Pause",
  seek: "Playback position",
  preview: "Preview",
  notes: "Notes",
  length: "Length",
  track: "Track",
  original: "Original",
  newLength: "New",
  downloadMidi: "Download MIDI",
  downloadWav: "Download WAV",
  downloadMp3: "Download MP3",
  resultReady: "Ready",

  // MP3 to MIDI
  mp3Choose: "Choose the song to transcribe",
  mp3Part: "Take notes from",
  mp3Whole: "The whole song",
  mp3Selection: "A part I drag on the waveform",
  mp3SelectionHint: "Drag across the waveform to choose the part to transcribe.",
  mp3Start: "Convert to MIDI",
  mp3Working: "Listening for notes… {percent}%",
  mp3Result: "Your notes, as a piano roll",
  mp3TrackName: "Piano",
  mp3Empty: "No notes were found in this part.",
  mp3SelectionError: "Choose at least half a second on the waveform.",

  // Stem separation
  stemChoose: "Choose the song to split",
  stemStart: "Split into 4 tracks",
  stemWorking: "Splitting the song into tracks… {percent}%",
  stemResult: "Each part as its own track",
  stemVocals: "Vocals",
  stemDrums: "Drums",
  stemBass: "Bass",
  stemOther: "Other",
  stemHint: "Every track plays on its own and downloads as its own MIDI file.",
  stemEmpty: "No notes were found in this part.",

  // Muffled audio maker
  muffledChoose: "Choose the audio to muffle",
  muffledPreset: "Sound",
  muffledWall: "Behind a wall",
  muffledUnderwater: "Underwater",
  muffledRoom: "Next room",
  muffledCustom: "Custom",
  muffledCutoff: "Cutoff",
  muffledIntensity: "Muffle",
  muffledStart: "Make it muffled",
  muffledWorking: "Muffling the audio… {percent}%",
  muffledResult: "Your muffled audio",
  hertz: "Hz",
  percent: "%",
  muffledRangeCutoff: "Cutoff must be between 100 and 20000 Hz.",
  muffledRangeIntensity: "Muffle must be between 0 and 100%.",

  // Speed changer
  speedChoose: "Choose the audio to speed up or slow down",
  speedLabel: "Speed",
  speedStart: "Change the speed",
  speedWorking: "Stretching the audio without changing its pitch… {percent}%",
  speedResult: "Your audio at the new tempo",
  speedNote: "Pitch stays the same — only the tempo changes.",
  speedValue: "{value}x",
  speedRange: "Speed must be between 0.25x and 2x.",

  // Random melody
  melodyKey: "Key",
  melodyScale: "Scale",
  melodyBars: "Bars",
  melodyMajor: "Major",
  melodyMinor: "Natural minor",
  melodyPentatonic: "Major pentatonic",
  melodyDorian: "Dorian",
  melodyStart: "Generate a melody",
  melodyWorking: "Writing the melody…",
  melodyResult: "Your melody",
  melodyRange: "Bars must be a whole number from 1 to 16.",
  melodyDownload: "Download MIDI",
  melodyRangeError: "Bars must be between 1 and 16 bars.",
  processingError: "Sorry, something went wrong while processing. Try again.",
  chooseFileFirst: "Choose an audio file first.",
  duration: "Duration",
  key: "Key",
  scale: "Scale",
  bars: "Bars",
  playMelody: "Play melody",
  melodyEmpty: "No melody yet.",

  // Audio enhancer
  enhanceChoose: "Choose the recording to clean up",
  enhanceNoise: "Noise reduction",
  enhanceNormalize: "Even out the loudness",
  enhanceTone: "Tone",
  enhanceToneVoice: "Voice",
  enhanceToneNatural: "Natural",
  enhanceToneMusic: "Music",
  enhanceOn: "On",
  enhanceOff: "Off",
  enhanceRangeNoise: "Noise reduction must be between 0 and 100%.",
  enhanceStart: "Enhance the audio",
  enhanceWorking: "Cleaning up the recording… {percent}%",
  enhanceResult: "Your cleaned-up audio",
  enhanceBefore: "Before",
  enhanceAfter: "After",

  mp3Preparing: "Preparing the MP3…",
  anotherMelody: "Another melody",
  tempo: "Tempo",
  bpm: "{value} BPM",
  barsValue: "{value} bars",
  secondsValue: "{value} s",
  muffledResultNote: "The muffled copy keeps the length of your file: {length}.",
  speedNoteResult: "Your file now lasts {length} instead of {original}.",
  enhanceLevel: "Peak level",
  before: "Before",
  convertChoose: "Choose the {from} file to convert",
  convertStart: "Convert to {to}",
  convertWorking: "Converting to {to}…",
  convertResult: "Your {to} file is ready. It keeps the full length of your {from} file: {length}.",
  convertDecode: "This browser could not read that {from} file. Try Chrome or Edge, or save the file as MP3, WAV or M4A first.",
  promptSubject: "What should happen in the shot?",
  promptSubjectPlaceholder: "A woman in a red coat walks through a train station with a paper cup",
  promptScene: "Scene",
  promptCamera: "Camera",
  promptLight: "Lighting",
  promptStyle: "Style",
  promptMotion: "Motion",
  promptShape: "Aspect ratio",
  promptLength: "Length",
  promptStart: "Write the {model} prompt",
  promptNeedSubject: "Describe the shot first: one line about who or what is in it and what they do.",
  promptResult: "Prompt for {model}. Paste it into the model's prompt box; edit any phrase that does not fit.",
  promptSoundLine: "Sound: ambient noise that fits the place, no music.",
  promptCopy: "Copy the prompt",
  promptCopied: "Copied",
  promptCopyFailed: "The prompt could not be copied. Select the text and copy it by hand.",
  after: "After",

  // Contact form
  contactName: "Your name",
  contactEmail: "Your email",
  contactMessage: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Thank you — your message was stored. We reply to the email you gave.",
  contactFailed: "The message could not be sent. Please try again in a moment.",
  contactRequired: "Add your email and a message first.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.sizeError, { size: "60 MB", limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
