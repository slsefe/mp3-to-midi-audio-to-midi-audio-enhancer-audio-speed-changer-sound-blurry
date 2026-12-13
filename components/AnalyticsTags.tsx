"use client";

import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

type Tags = { ga4?: string; gtm?: string; clarity?: string; cloudflare?: string; plausible?: { domain?: string; src?: string } };

function addScript(src: string, attrs?: Record<string, string>) {
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  if (attrs) for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = ((siteConfig as { analyticsTags?: Tags }).analyticsTags ?? {}) as Tags;
    const w = window as unknown as Record<string, any>;
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }
    if (tags.clarity) {
      w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
      addScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }
    if (tags.cloudflare) addScript("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) });
    if (tags.plausible?.src) addScript(tags.plausible.src, tags.plausible.domain ? { "data-domain": tags.plausible.domain } : undefined);
  }, []);
  return null;
}
