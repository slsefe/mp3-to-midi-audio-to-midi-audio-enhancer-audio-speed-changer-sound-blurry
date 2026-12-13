"use client";

// The owner's analytics tags (lib/site-config.json, analyticsTags), rendered on
// the production build only and only when configured. Each vendor's bootstrap
// runs as ordinary code; its loader is a script element appended to <head>.
// Nothing here runs on a preview, where measurement would pollute the owner's
// live statistics.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type TagMap = Record<string, unknown>;

function tags(): TagMap {
  const value = (siteConfig as unknown as { analyticsTags?: TagMap }).analyticsTags;
  return value && typeof value === "object" ? value : {};
}

function text(map: TagMap, key: string): string {
  const value = map[key];
  return typeof value === "string" ? value.trim() : "";
}

function addScript(src: string, init?: (script: HTMLScriptElement) => void): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  init?.(script);
  document.head.appendChild(script);
}

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[] & IArguments[];
    gtag: (...args: unknown[]) => void;
    clarity: ((...args: unknown[]) => void) & { q?: unknown[][] };
  }
}

export function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const map = tags();

    const ga4 = text(map, "ga4");
    if (/^G-[A-Z0-9]+$/i.test(ga4)) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${ga4}`);
    }

    const clarity = text(map, "clarity");
    if (/^[a-z0-9]+$/i.test(clarity)) {
      window.clarity = window.clarity || function () {
        (window.clarity.q = window.clarity.q || []).push(...arguments);
      };
      addScript(`https://www.clarity.ms/tag/${clarity}`);
    }

    const gtm = text(map, "gtm");
    if (/^GTM-[A-Z0-9]+$/i.test(gtm)) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    }

    const cloudflare = text(map, "cloudflare");
    if (cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", (script) => {
        script.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
      });
    }

    const plausible = (map.plausible && typeof map.plausible === "object" ? map.plausible : {}) as TagMap;
    const plausibleSrc = text(plausible, "src");
    const plausibleDomain = text(plausible, "domain");
    if (plausibleSrc && plausibleDomain) {
      addScript(plausibleSrc, (script) => {
        script.setAttribute("data-domain", plausibleDomain);
      });
    }
  }, []);

  return null;
}
