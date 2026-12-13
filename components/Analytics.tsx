"use client";
// The owner's analytics tags (lib/site-config.json, analyticsTags), loaded on the production build only.
// Renders nothing; in an effect it writes each vendor's bootstrap as ordinary code and then appends the
// vendor's script to document.head. Preview builds load none, so QA traffic never reaches the owner's
// reports. The build's CSP (scripts/generate-csp-manifest.mjs, from scripts/csp-script-hosts.mjs)
// allows these hosts in production.
import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

const PRODUCTION = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

function append(src: string, attributes: Record<string, string> = {}): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export function Analytics(): null {
  useEffect(() => {
    if (!PRODUCTION) return;
    const w = window as unknown as Record<string, any>;
    const tags = siteConfig.analyticsTags as Record<string, unknown> | undefined;
    if (!tags) return;
    const str = (v: unknown): string => (typeof v === "string" ? v : "");
    const ga4 = str(tags.ga4);
    const gtm = str(tags.gtm);
    const clarity = str(tags.clarity);
    const cloudflare = str(tags.cloudflare);
    const plausible = tags.plausible && typeof tags.plausible === "object" ? (tags.plausible as Record<string, unknown>) : null;
    const domain = str(plausible?.domain);
    const plausibleSrc = str(plausible?.src);
    if (ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      append("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga4));
    }
    if (gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      append("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(gtm));
    }
    if (clarity) {
      w.clarity =
        w.clarity ||
        function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
      append("https://www.clarity.ms/tag/" + encodeURIComponent(clarity));
    }
    if (cloudflare) {
      append("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }
    if (plausibleSrc && domain) {
      append(plausibleSrc, { "data-domain": domain });
    }
  }, []);
  return null;
}
