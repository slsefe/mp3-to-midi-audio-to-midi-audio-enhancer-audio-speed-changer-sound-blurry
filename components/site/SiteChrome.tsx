// The site's own header and footer, worn by every page and the 404.
"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import { usePathname } from "next/navigation";

export function SiteHeader({ config, path, currentPath }: { config: SiteConfig; path?: string; currentPath?: string }) {
  const pathname = usePathname();
  const here = (currentPath ?? path ?? pathname ?? "/").replace(/\/?$/, "/") || "/";
  const link = (href: string, label: string) => {
    const target = href.replace(/\/?$/, "/") || "/";
    return <a key={href} href={href} aria-current={target === here ? "page" : undefined}>{label}</a>;
  };
  const links = config.nav.map((item) => link(item.href, item.label));
  const name = brandName;
  return (
    <Header
      brand={
        <Brand
          name={name}
          logo={
            config.brandLogo ? (
              <img className="brand-logo" src={config.brandLogo} alt={name} width={28} height={28} />
            ) : (
              <BrandMark />
            )
          }
        />
      }
      links={links}
      menuLabel="Menu"
    />
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={config.footerNote}>
      {(config.footerGroups ?? []).map((group) => (
        <div className="ss-footer-col" key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((item) => (
              <li key={item.href}><a href={item.href}>{item.label}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}

export const brandName = "MP3 To MIDI";

/** A short piano-roll mark: a bar with three notes of different lengths. */
export function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect width="26" height="26" rx="6" fill="#0c3b38" />
      <rect x="4" y="5" width="13" height="4" rx="1" fill="#ffd166" />
      <rect x="8" y="11" width="14" height="4" rx="1" fill="#ffd166" />
      <rect x="4" y="17" width="8" height="4" rx="1" fill="#ffd166" />
    </svg>
  );
}
