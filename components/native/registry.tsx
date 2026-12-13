import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { uiStringsFor, type UiStrings } from "../../lib/ui-strings";
import { ContactPage, SitePage } from "./SitePage";
import AboutPage from "./AboutPage";
import GuidePage from "./GuidePage";
import LegalPage from "./LegalPage";
import PricingPage from "./PricingPage";
import Mp3ToMidiTool from "./tools/Mp3ToMidiTool";
import { MuffledAudioTool } from "./tools/MuffledAudioTool";
import { SpeedTool } from "./tools/SpeedTool";
import { AudioEnhancerTool } from "./tools/AudioEnhancerTool";
import { MelodyTool } from "./tools/MelodyTool";

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};
type Entry = ComponentType<NativeRouteProps>;
type ToolProps = { t: UiStrings };

function strings(config: SiteConfig): UiStrings {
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
    return (
      <SitePage
        {...props}
        toolVerb={variant === "mp3" ? t.mp3Start : undefined}
        tool={<Mp3ToMidiTool t={t} label={props.content.h1} variant={variant} />}
      />
    );
  };
}

// Route path → the page's own interior. Tools keep their native component;
// every other page is the site's own composition of its approved copy.
// This module stays a server module: its record is read as data by the server
// renderer, and only its entries (SitePage and the tools) are client components.
export const nativeRoutes: Record<string, Entry> = {
  "/": converter("mp3"),
  "/audio-to-midi/": converter("audio"),
  "/audio-enhancer/": tool(AudioEnhancerTool),
  "/muffled-audio-maker/": tool(MuffledAudioTool),
  "/audio-speed-changer/": tool(SpeedTool),
  "/random-melody-generator/": tool(MelodyTool),
  "/mp3-to-midi-in-audacity/": GuidePage,
  "/pricing/": PricingPage,
  "/about/": AboutPage,
  "/contact/": ContactPage,
  "/privacy/": LegalPage,
  "/terms/": LegalPage,
  "/cookies/": LegalPage,
  "/refund/": LegalPage,
};

export const nativeFallback: Entry = SitePage;
