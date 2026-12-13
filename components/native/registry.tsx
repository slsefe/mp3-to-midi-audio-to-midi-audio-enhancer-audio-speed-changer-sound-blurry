// Route path → the page's own interior. Tools keep their native component;
// every other page is the site's own composition of its approved copy.
// This module stays a server module: its record is read as data by the server
// renderer, and only its entries (SitePage and the tools) are client components.

import type { ComponentType } from "react";
import type { NativePageProps } from "./SitePage";
import { Section } from "@/components/Layout";
import { ContactPage, PricingPage, SitePage } from "./SitePage";
import { ContactForm } from "@/components/site/ContactForm";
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
  return function ConverterPage(props) {
    const t = strings(props.config);
    const home = variant === "mp3";
    return (
      <SitePage
        {...props}
        tool={<Mp3ToMidiTool t={t} label={props.content.h1} variant={variant} />}
        beforeFaq={home ? <Section id="message" title="Send a message"><ContactForm source="/" /></Section> : undefined}
      />
    );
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
  "/pricing": PricingPage,
};

export const nativeFallback: Entry = SitePage;
