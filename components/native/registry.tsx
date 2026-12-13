// Route path → the page's own interior. Tools keep their native component;
// every other page is the site's own composition of its approved copy.
// This module stays a server module: its record is read as data by the server
// renderer, and only its entries (SitePage and the tools) are client components.

import type { ComponentType } from "react";
import type { NativePageProps } from "./SitePage";
import { ContactPage, SitePage } from "./SitePage";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import Mp3ToMidiTool from "./tools/Mp3ToMidiTool";
import { MuffledAudioTool } from "./tools/MuffledAudioTool";
import { SpeedTool } from "./tools/SpeedTool";
import { AudioEnhancerTool } from "./tools/AudioEnhancerTool";
import { MelodyTool, type MelodyPreset } from "./tools/MelodyTool";
import { FormatTool } from "./tools/FormatTool";
import { PromptTool } from "./tools/PromptTool";
import convert from "@/lib/matrix/convert.json";
import genres from "@/lib/matrix/genres.json";
import models from "@/lib/matrix/models.json";

type ToolProps = { t: UiStrings };
type Entry = ComponentType<NativePageProps>;

function strings(config: NativePageProps["config"]): UiStrings {
  return uiStringsFor(config.language ?? "en");
}

function tool(Tool: ComponentType<ToolProps>): Entry {
  return function ToolPage(props) {
    return <SitePage {...props} tool={<Tool t={strings(props.config)} />} />;
  };
}

function converter(variant: "mp3" | "audio"): Entry {
  return function ConverterPage(props) {
    const t = strings(props.config);
    return <SitePage {...props} tool={<Mp3ToMidiTool t={t} label={props.content.h1} variant={variant} />} />;
  };
}

// ---- The matrices: one engine per family, each page a set of parameters ----

const byPath = (slug: string) => `/${slug}/`;
const unPath = (path: string | undefined) => (path ?? "").replace(/^\/|\/$/g, "");

function genreEntry(genre: (typeof genres.genres)[number]): Entry {
  return function GenreMelodyPage(props) {
    return (
      <SitePage
        {...props}
        tool={<MelodyTool t={strings(props.config)} preset={{ ...genre, scale: genre.scale as MelodyPreset["scale"], rhythm: genre.rhythm as MelodyPreset["rhythm"] }} />}
      />
    );
  };
}

function formatEntry(fromId: string, toId: string): Entry {
  const from = convert.formats.find((f) => f.id === fromId)!;
  
  const to = convert.to.find((f) => f.id === toId)!;
  return function FormatConverterPage(props) {
    return (
      <SitePage
        {...props}
        tool={
          <FormatTool
            t={strings(props.config)}
            from={from.id as FormatToolProps["from"]}
            to={to.id as FormatToolProps["to"]}
            fromName={from.name}
            toName={to.name}
            accept={from.accept}
          />
        }
      />
    );
  };
}

type FormatToolProps = React.ComponentProps<typeof FormatTool>;
type PromptToolProps = React.ComponentProps<typeof PromptTool>;

function promptEntry(model: (typeof models.models)[number]): Entry {
  return function ModelPromptPage(props) {
    return (
      <SitePage
        {...props}
        tool={<PromptTool t={strings(props.config)} model={model} />}
      />
    );
  };
}

const melodyGenres = new Map(genres.genres.map((g) => [byPath(`${g.slug}-melody-generator`), genreEntry(g)]));
const converters = new Map(
  convert.pairs.map((p) => [
    byPath(`${p.from}-to-${p.to}-converter`),
    formatEntry(p.from, p.to),
  ]),
);
const promptModels = new Map(models.models.map((m) => [byPath(`${m.slug}-prompt-generator`), promptEntry(m)]));

export const nativeRoutes: Record<string, Entry> = {
  "/": converter("mp3"),
  "/audio-to-midi": converter("audio"),
  "/audio-enhancer": tool(AudioEnhancerTool),
  "/muffled-audio-maker": tool(MuffledAudioTool),
  "/audio-speed-changer": tool(SpeedTool),
  "/random-melody-generator": tool(MelodyTool),
  "/contact": ContactPage,
  ...Object.fromEntries(melodyGenres),
  ...Object.fromEntries(converters),
  ...Object.fromEntries(promptModels),
};

/** The route's entry, by its path with or without the trailing slash. */
export function nativeEntryFor(path: string): Entry | undefined {
  const key = unPath(path);
  return nativeRoutes[key] ?? nativeRoutes[byPath(key)] ?? nativeRoutes[`/${key}`];
}

export const nativeFallback: Entry = SitePage;
