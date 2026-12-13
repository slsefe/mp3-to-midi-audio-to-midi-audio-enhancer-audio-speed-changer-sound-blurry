"use client";

// AI video prompt generator: one engine, parameterised by the model. Subject,
// scene, camera, lighting, style and motion are assembled into a prompt written
// for that model; nothing is sent to any model here.

import { useState } from "react";
import { ToolFrame, Field } from "@/components/Layout";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { ErrorLine, ResultShell, RunAction } from "./ui";

export type ModelProfile = { maker: string; name: string; audio: boolean; style: string; camera: string; best: string };

const SCENES = [
  { value: "product", label: "Product shot", text: "a product on a clean surface, the label facing the lens" },
  { value: "character", label: "Character", text: "one character in the middle of the frame, face in focus" },
  { value: "landscape", label: "Landscape", text: "a wide landscape seen from a person's eye level" },
  { value: "street", label: "Street", text: "a busy street with people passing in the background" },
  { value: "food", label: "Food", text: "a close view of food, steam and texture visible" },
  { value: "architecture", label: "Architecture", text: "a building's lines and materials filling the frame" },
  { value: "abstract", label: "Abstract", text: "abstract shapes and light in motion" },
];
const CAMERAS = [
  { value: "static", label: "Static", text: "locked-off camera" },
  { value: "push-in", label: "Push in", text: "slow push-in toward the subject" },
  { value: "orbit", label: "Orbit", text: "smooth orbit around the subject" },
  { value: "tracking", label: "Tracking", text: "tracking shot following the subject" },
  { value: "crane", label: "Crane", text: "crane move rising over the scene" },
  { value: "handheld", label: "Handheld", text: "handheld camera with a light, natural shake" },
];
const LIGHTS = [
  { value: "golden-hour", label: "Golden hour", text: "golden hour sunlight" },
  { value: "studio", label: "Soft studio", text: "soft studio lighting" },
  { value: "neon", label: "Neon night", text: "neon lights at night, wet reflections" },
  { value: "overcast", label: "Overcast", text: "even overcast daylight" },
  { value: "dramatic", label: "Dramatic", text: "dramatic side light with deep shadows" },
  { value: "candlelit", label: "Candlelit", text: "warm candlelight" },
];
const STYLES = [
  { value: "cinematic", label: "Cinematic", text: "cinematic look, shallow depth of field" },
  { value: "documentary", label: "Documentary", text: "documentary style, natural colour" },
  { value: "anime", label: "Anime", text: "anime style with clean line work" },
  { value: "3d", label: "3D render", text: "polished 3D render" },
  { value: "vintage-film", label: "Vintage film", text: "vintage film look with soft grain" },
  { value: "hyperreal", label: "Hyperreal", text: "hyperreal detail, 4K sharpness" },
];
const MOTIONS = [
  { value: "slow", label: "Slow", text: "slow, gentle motion" },
  { value: "moderate", label: "Moderate", text: "moderate, natural motion" },
  { value: "fast", label: "Fast", text: "quick, energetic motion" },
];
const SHAPES = ["16:9", "9:16", "1:1"].map((value) => ({ value, label: value }));
const LENGTHS = ["5 s", "8 s", "10 s"].map((value) => ({ value, label: value }));

const pick = <T extends { value: string }>(list: T[], value: string): T => list.find((x) => x.value === value) ?? list[0];

export function PromptTool({ t, model }: { t: UiStrings; model: ModelProfile }) {
  const [subject, setSubject] = useState("");
  const [scene, setScene] = useState("character");
  const [camera, setCamera] = useState(model.camera);
  const [light, setLight] = useState("golden-hour");
  const [style, setStyle] = useState(model.style);
  const [motion, setMotion] = useState("moderate");
  const [shape, setShape] = useState("16:9");
  const [length, setLength] = useState("8 s");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const start = () => {
    const line = subject.trim();
    if (line.length < 4) {
      setError(t.promptNeedSubject);
      setPrompt(null);
      return;
    }
    setError(null);
    setCopied(false);
    const s = line[0].toLowerCase() + line.slice(1);
    const parts = [
      `${s}, ${pick(SCENES, scene).text}.`,
      `${pick(CAMERAS, camera).text}, ${pick(LIGHTS, light).text}.`,
      `${pick(STYLES, style).text}.`,
      `Motion: ${pick(MOTIONS, motion).text}.`,
    ];
    if (model.audio) parts.push(t.promptSoundLine);
    parts.push(`Aspect ratio ${shape}, length ${length}.`);
    setPrompt(`${model.maker} ${model.name} prompt:\n\n${parts.join(" ")}`);
  };

  const copy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch {
      setError(t.promptCopyFailed);
    }
  };

  const state = prompt ? "success" : error ? "error" : "idle";
  const label = formatMessage(t.promptStart, { model: model.name });

  return (
    <ToolFrame id="tool" label={label} state={state} input={<>
      <Field label={t.promptSubject} htmlFor="subject">
        <input id="subject" type="text" maxLength={300} placeholder={t.promptSubjectPlaceholder} value={subject} onChange={(e) => { setSubject(e.target.value); setPrompt(null); }} />
      </Field>
      <div className="tool-settings">
        <Field label={t.promptScene} htmlFor="scene"><select id="scene" value={scene} onChange={(e) => setScene(e.target.value)}>{SCENES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptCamera} htmlFor="camera"><select id="camera" value={camera} onChange={(e) => setCamera(e.target.value)}>{CAMERAS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptLight} htmlFor="light"><select id="light" value={light} onChange={(e) => setLight(e.target.value)}>{LIGHTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptStyle} htmlFor="style"><select id="style" value={style} onChange={(e) => setStyle(e.target.value)}>{STYLES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptMotion} htmlFor="motion"><select id="motion" value={motion} onChange={(e) => setMotion(e.target.value)}>{MOTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptShape} htmlFor="shape"><select id="shape" value={shape} onChange={(e) => setShape(e.target.value)}>{SHAPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label={t.promptLength} htmlFor="length"><select id="length" value={length} onChange={(e) => setLength(e.target.value)}>{LENGTHS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
      </div>
      <RunAction onClick={start}>{label}</RunAction>
    </>} result={<ResultShell state={state}>
      {error ? <ErrorLine message={error} /> : null}
      {prompt ? <>
        <p className="tool-note">{formatMessage(t.promptResult, { model: model.name })}</p>
        <textarea className="tool-prompt" readOnly rows={7} value={prompt} aria-label={formatMessage(t.promptResult, { model: model.name })} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="ss-secondary" onClick={copy}>{copied ? t.promptCopied : t.promptCopy}</button>
      </> : null}
    </ResultShell>} />
  );
}
