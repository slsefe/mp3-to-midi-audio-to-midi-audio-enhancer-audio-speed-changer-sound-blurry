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
import { MelodyTool } from "./tools/MelodyTool";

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
  const route = variant === "mp3" ? "/" : "/audio-to-midi";
  return function ConverterPage(props) {
    const t = strings(props.config);
    return <SitePage {...props} toolVerb={route === "/" ? t.mp3Start : undefined} tool={<Mp3ToMidiTool t={t} label={props.content.h1} variant={variant} />} />;
  };
}

export const nativeRoutes: Record<string, Entry> = {
  "/": converter("mp3"),
  "/audio-to-midi": converter("audio"),
  "/audio-enhancer": tool(AudioEnhancerTool),
  "/muffled-audio-maker": tool(MuffledAudioTool),
  "/audio-speed-changer": tool(SpeedTool),
  "/random-melody-generator": tool(MelodyTool),
  "/contact": ContactPage,
};

export const nativeFallback: Entry = SitePage;
