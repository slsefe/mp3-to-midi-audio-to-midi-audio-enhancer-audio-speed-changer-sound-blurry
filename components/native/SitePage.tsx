"use client";

// Every page's own interior: the site's header, the H1 with the tool (or the
// first section's lead) first, the copy's sections, its FAQ and the footer.

import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { Closing, Faq, HeroTool, PlanCard, Plans, Section, inline, pointColumns, Points } from "@/components/Layout";
import type { PageContent, PageSection, Route, SiteConfig } from "@/lib/content";

export type NativePageProps = { route: Route; content: PageContent; config: SiteConfig; renderSection?: (section: PageSection) => ReactNode; beforeFaq?: ReactNode };

// The id of the tool on a tool page: the way back from the page's closing line.
export const TOOL_ANCHOR: Record<string, string> = { "/": "converter" };

const TOOL_VERB: Record<string, string> = {
  "/": "Convert to MIDI",
  "/audio-to-midi": "Convert to MIDI",
  "/audio-enhancer": "Enhance your audio",
  "/muffled-audio-maker": "Muffle your audio",
  "/audio-speed-changer": "Change the speed",
  "/random-melody-generator": "Generate a melody",
};

export function SitePage({ route, content, config, tool, after, beforeFaq, renderSection }: NativePageProps & {
  tool?: ReactNode;
  after?: ReactNode;
  beforeFaq?: ReactNode;
  renderSection?: (section: PageSection) => ReactNode;
}) {
  const sections = content.sections ?? [];
  const [first, ...rest] = sections;
  const faq = content.faq ?? [];
  // Without a tool the page opens on its intro and shows every frozen section,
  // the first one included; its body is the lead only when no hero text exists.
  const firstIsLead = !tool && !content.heroText && Boolean(first);
  const lead = content.heroText || first?.body;
  const shown = tool ? sections : firstIsLead ? rest : sections;
  const verb = TOOL_VERB[route.path.replace(/\/$/, "") || "/"];
  const toolId = TOOL_ANCHOR[route.path.replace(/\/$/, "") || "/"] ?? "tool";
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        {tool ? <HeroTool id={toolId} title={content.h1} intro={lead}>{tool}</HeroTool> : (
          <Section id="intro" title={content.h1} lead={lead} level={1} className="ss-page-intro">
            {content.ctas?.length ? (
              <p className="ss-guide-ctas">
                {content.ctas.map((cta) => (
                  <a key={cta.href} href={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"}>{cta.label}</a>
                ))}
              </p>
            ) : null}
          </Section>
        )}
        {after}
        {shown.map((section) => {
          const custom = renderSection?.(section);
          if (custom) return <div key={section.id}>{custom}</div>;
          return (
            <Section key={section.id} id={section.id} title={section.title} lead={undefined}>
              {inline(section.body ?? "")}
              {section.steps?.length ? <Points items={section.steps} ordered /> : null}
              {section.items?.length ? (
                <ul className="ss-points" data-columns={String(pointColumns(section.items.length))}>
                  {section.items.map((item) => (
                    <li key={item.title}><div className="ss-point"><strong className="ss-point-title">{inline(item.title)}</strong><span>{inline(item.body)}</span></div></li>
                  ))}
                </ul>
              ) : null}
              {section.table ? (
                <div className="ss-scroll"><table>
                  <caption>{section.table.caption}</caption>
                  <thead><tr>{section.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                  <tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.cells.map((cell, j) => j === 0 ? <th key={j} scope="row">{inline(cell)}</th> : <td key={j}>{inline(cell)}</td>)}</tr>)}</tbody>
                </table></div>
              ) : null}
            </Section>
          );
        })}
        {beforeFaq}
        {faq.length ? <Section id="faq" title="Questions and answers"><Faq items={faq} /></Section> : null}
        {tool && verb ? (
          <Closing title="Ready when you are" line="Everything runs in your browser, and nothing is uploaded." action={<a className="ss-primary" href={`#${toolId}`}>{verb}</a>} />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

// The pricing contract, named by its exact prices. This site launches free first:
// every paid plan is listed and marked Coming soon, with no checkout control.
export function PricingPage({ renderSection, ...props }: NativePageProps) {
  const soon = "Coming soon";
  return (
    <SitePage
      {...props}
      renderSection={(section) => {
        if (section.id !== "plans") return undefined;
        return (
          <Section id="plans" title={section.title} lead={undefined}>
            {inline(section.body ?? "")}
            <Plans>
              <PlanCard name="Free" price="$0" terms="No account. Every tool on this site, free to try." action={<a className="ss-primary" href="/">Try the free converter</a>} />
              <PlanCard name="Pro" price="$9" period="/month" terms="First month $4.99 for new customers. Coming soon." featured />
              <PlanCard name="Pro" price="$90" period="/year" terms="Billed yearly, $7.50 a month. Coming soon." />
              <PlanCard name="Studio" price="$19" period="/month" terms="Coming soon." />
              <PlanCard name="Studio" price="$180" period="/year" terms="Billed yearly, $15 a month. Coming soon." />
            </Plans>
          </Section>
        );
      }}
    />
  );
}

export function ContactPage({ config, content, ...props }: NativePageProps) {
  return <SitePage route={props.route} config={config} content={content} beforeFaq={<Section id="message" title="Send a message"><ContactForm /></Section>} />;
}
