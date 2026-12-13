"use client";

// Every page's own interior: the site's header, the H1 with the tool (or the
// first section's lead) first, the copy's sections, its FAQ and the footer.

import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { Faq, HeroTool, Section, inline, pointColumns } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";

export type NativePageProps = { route: Route; content: PageContent; config: SiteConfig };

export function SitePage({ route, content, config, tool, after, toolVerb }: NativePageProps & { tool?: ReactNode; after?: ReactNode; toolVerb?: string }) {
  const sections = content.sections ?? [];
  // The tool's anchor; a closing action at the end of the page links back to it.
  const toolAnchor = route.path === "/" ? "converter" : undefined;
  const [first, ...rest] = sections;
  const faq = content.faq ?? [];
  // Without a tool the intro repeats heroText as its lead; the first section
  // is then rendered in full below (never swallowed into the lead).
  const hasLead = Boolean(content.heroText);
  const lead = content.heroText || first?.body;
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        {tool ? <HeroTool id={route.path === "/" ? "converter" : undefined} title={content.h1} intro={lead}>{tool}</HeroTool> : (
          <Section id="intro" title={content.h1} lead={lead} level={1} className="ss-page-intro">
            {route.routeArchetype === "article_guide" && content.ctas?.length ? (
              <p className="ss-guide-ctas">
                {content.ctas.map((cta) => (
                  <a key={cta.href} href={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"}>{cta.label}</a>
                ))}
              </p>
            ) : null}
          </Section>
        )}
        {after}
        {(tool || hasLead ? sections : rest).map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={undefined}>
            {inline(section.body ?? "")}
            {section.items?.length ? (
              <ul className="ss-points" data-columns={String(pointColumns(section.items.length))}>
                {section.items.map((item) => (
                  <li key={item.title}><div className="ss-point"><strong className="ss-point-title">{inline(item.title)}</strong><span>{inline(item.body)}</span></div></li>
                ))}
              </ul>
            ) : null}
            {section.steps?.length ? (
              <ol className="ss-points" data-columns={String(pointColumns(section.steps.length))}>
                {section.steps.map((step) => (
                  <li key={step.title}><div className="ss-point"><strong className="ss-point-title">{inline(step.title)}</strong><span>{inline(step.body)}</span></div></li>
                ))}
              </ol>
            ) : null}
            {section.table ? (
              <div className="ss-scroll"><table>
                <caption>{section.table.caption}</caption>
                <thead><tr>{section.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                <tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.cells.map((cell, j) => j === 0 ? <th key={j} scope="row">{inline(cell)}</th> : <td key={j}>{inline(cell)}</td>)}</tr>)}</tbody>
              </table></div>
            ) : null}
          </Section>
        ))}
        {faq.length ? <Section id="faq" title="Questions and answers"><Faq items={faq} /></Section> : null}
        {tool && toolAnchor ? (
          <section id="start" className="ss-section ss-lines ss-closing" aria-labelledby="start-title">
            <div className="ss-container">
              <h2 id="start-title">Ready to start?</h2>
              <p className="ss-closing-action"><a className="ss-primary" href={`#${toolAnchor}`}>{toolVerb}</a></p>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export function ContactPage({ config, content, ...props }: NativePageProps) {
  return <SitePage route={props.route} config={config} content={content} after={<ContactForm />} />;
}
