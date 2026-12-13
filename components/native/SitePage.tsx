"use client";

// Every page's own interior: the site's header, the H1 with the tool (or the
// first section's lead) first, the copy's sections, its FAQ and the footer.

import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ContactForm } from "@/components/site/ContactForm";
import { Closing, Faq, HeroTool, Section, inline, pointColumns } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";

export type NativePageProps = { route: Route; content: PageContent; config: SiteConfig };

export function SitePage({ route, content, config, tool, after }: NativePageProps & { tool?: ReactNode; after?: ReactNode }) {
  const sections = content.sections ?? [];
  const [first, ...rest] = sections;
  const toolId = route.path === "/" ? "converter" : "tool";
  // On a tool page the copy's last section is the closing one: one line, one action back to the tool.
  const last = tool ? sections[sections.length - 1] : undefined;
  const middle = tool ? sections.slice(0, -1) : sections;
  const faq = content.faq ?? [];
  const lead = content.heroText || (tool ? first?.body : undefined);
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        {tool ? <HeroTool id={route.path === "/" ? "converter" : undefined} title={content.h1} intro={lead}>{tool}</HeroTool> : (
          <Section id="intro" title={content.h1} lead={lead} level={1} className="ss-page-intro" />
        )}
        {route.path === "/" ? <Section id="contact" title="Contact"><ContactForm source="/" /></Section> : null}
        {after}
        {middle.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={undefined}>
            {inline(section.body ?? "")}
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
        ))}
        {faq.length ? <Section id="faq" title="Questions and answers"><Faq items={faq} /></Section> : null}
        {last ? <Closing id={last.id} title={last.title} line={inline(last.body ?? "")} action={<a className="ss-primary" href={`#${toolId}`}>{route.path === "/random-melody-generator/" ? "Generate a melody" : "Choose file"}</a>} /> : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export function ContactPage({ config, content, ...props }: NativePageProps) {
  return <SitePage route={props.route} config={config} content={content} after={<ContactForm />} />;
}
