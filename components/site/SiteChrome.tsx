// The site's own header and footer, worn by every page and the 404.
"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import { usePathname } from "next/navigation";

export function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <rect width="28" height="28" rx="7" fill="var(--accent, #0c3b38)" />
      <path d="M8 18.5V8.5l12-2v10" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="6" cy="19" r="2.6" fill="#fff" />
      <circle cx="18" cy="17" r="2.6" fill="#fff" />
    </svg>
  );
}

export function SiteHeader({ config, path, currentPath }: { config: SiteConfig; path?: string; currentPath?: string }) {
  const pathname = usePathname();
  const here = (currentPath ?? path ?? pathname ?? "/").replace(/\/?$/, "/") || "/";
  const link = (href: string, label: string) => {
    const target = href.replace(/\/?$/, "/") || "/";
    return <a key={href} href={href} aria-current={target === here ? "page" : undefined}>{label}</a>;
  };
  const links = config.nav.map((item) => link(item.href, item.label));
  const name = config.brandName;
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

