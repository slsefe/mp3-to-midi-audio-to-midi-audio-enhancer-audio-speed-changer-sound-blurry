// Writes content/<slug>.json for the matrix pages (18 format pairs, 24 genre
// melody pages, 43 model prompt pages) and splices their routes into
// lib/site-config.json. Idempotent: run `node scripts/generate-matrix.mjs`.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const write = (p, v) => fs.writeFileSync(path.join(root, p), JSON.stringify(v, null, 2) + "\n", "utf8");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const cap0 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const today = new Date().toISOString().slice(0, 10);

const convert = read("lib/matrix/convert.json");
const genres = read("lib/matrix/genres.json").genres;
const models = read("lib/matrix/models.json").models;

const kindBySlug = {};
const pages = [];

function page(slug, kind, title, description, h1, heroText, ctas, sections, faq, schema) {
  kindBySlug[slug] = kind;
  write(`content/${slug}.json`, { title, description, h1, heroText, ctas, sections, faq, schema });
}

// ---------- Format converter pairs ----------
for (const pair of convert.pairs) {
  const from = convert.formats.find((f) => f.id === pair.from);
  const to = convert.to.find((f) => f.id === pair.to);
  const slug = `${from.id}-to-${to.id}-converter`;
  const verb = `Convert ${from.name} to ${to.name}`;
  const slugPath = `/${slug}/`;
  const siblings = convert.pairs.filter((p) => p.to === to.id && p.from !== from.id).slice(0, 6)
    .map((p) => { const f = convert.formats.find((x) => x.id === p.from); const t = convert.to.find((x) => x.id === p.to); return { label: `${f.name} to ${t.name}`, href: `/${f.id}-to-${t.id}-converter/` }; });
  const sections = [
    { id: "how-it-works", title: "How it works", body: `Drop a ${from.name} file on the tool. Your browser decodes the audio, the site encodes it as ${to.name}, and you download the result. Nothing is uploaded to a server.`, steps: [
      { title: `Choose your ${from.name} file`, text: from.source ? `${from.name} files usually come from ${from.source}.` : `Pick the ${from.name} file from your device.` },
      { title: `Convert to ${to.name}`, text: to.why },
      { title: "Download and use it", text: `Play the result in the browser, then download the ${to.ext} file. It is written on your device, so it works offline.` },
    ] },
    { id: "about-the-format", title: `About the ${from.name} format`, body: `${from.name} is ${from.lossless ? "a lossless" : "a compressed"} format${from.note ? `: ${from.note}` : ""}.`, table: { caption: `${from.name} at a glance`, columns: ["Format", "Type", "Common source"], rows: [{ cells: [from.name, from.lossless ? "Lossless" : "Compressed", from.source] }] } },
    { id: "why-convert", title: `Why make it ${to.name}`, body: to.why, },
    { id: "more-converters", title: "More converters", body: "The same engine converts between these formats.", links: [...siblings, { label: "AI video prompt writer", href: `/${models.find((x) => x.slug.includes("veo")).slug}-prompt-generator/` }, { label: "Drill melody generator", href: `/${genres.find((x) => x.slug.includes("drill")).slug}-melody-generator/` }] },
  ];
  const faq = [
    { question: `Is this ${from.name} to ${to.name} converter free?`, answer: "Yes. No account, no payment and no upload: the file is converted in your browser with Web Audio." },
    { question: `Will the ${to.name} sound the same as the ${from.name}?`, answer: to.id === "wav" ? "WAV keeps every sample, so the result is a faithful, uncompressed copy of what the browser decoded." : "MP3 is a lossy format, so a little detail goes; at the bitrate used here the difference is not audible on most playback." },
    { question: `How large will the ${to.name} file be?`, answer: to.id === "wav" ? "WAV is uncompressed: about 10 MB per minute of stereo audio at 44.1 kHz." : "Roughly 1 MB per minute, far smaller than the source when that is uncompressed." },
  ];
  const schema = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: verb, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } };
  page(slug, "convert", `${verb} Online Free – No Upload`, `Convert ${from.name} to ${to.name} online free. The file is converted in your browser, never uploaded, and downloaded in seconds.`, verb, `This free ${from.name.toLowerCase()} to ${to.name.toLowerCase()} converter turns ${from.source ? `a ${from.source}` : `your ${from.name} file`} into ${to.name} in your browser. ${to.why}`, [{ label: `Convert to ${to.name}`, href: `#tool`, primary: true }], sections, faq, schema);
  pages.push({ slug, name: verb, title: `${verb} Online Free – No Upload`, description: `Convert ${from.name} to ${to.name} online free, in your browser, with no upload. Download the result in seconds.`, navLabel: verb, path: slugPath });
}

// ---------- Genre melody pages ----------
for (const g of genres) {
  const slug = `${g.slug}-melody-generator`;
  const h1 = `${cap(g.name)} Melody Generator`;
  const sections = [
    { id: "how-it-works", title: "How it works", body: `The generator is tuned to ${g.name}: ${g.scale} scale, about ${g.bpm} BPM, ${g.bars} bars. Change the key, tempo and length if you want to move away from the preset.`, steps: [
      { title: "Start from the preset", text: `${cap(g.name)} melodies are written here in ${g.scale}, around ${g.bpm} BPM.` },
      { title: "Generate a melody", text: "The engine picks notes from the scale with a rhythm that fits the genre, and plays the result." },
      { title: "Download the MIDI", text: "Drop the MIDI file into your DAW and assign any instrument you like." },
    ] },
    { id: "the-sound", title: `What makes a ${g.name} melody`, body: `${cap(g.use)}. The preset sets a ${g.scale} scale at about ${g.bpm} BPM over ${g.bars} bars; the engine keeps the tune inside a ${g.range}-semitone range so it sits where a ${g.name} lead sits.`, table: { caption: "Preset", columns: ["Setting", "Value"], rows: [{ cells: ["Scale", cap(g.scale)] }, { cells: ["Tempo", `${g.bpm} BPM`] }, { cells: ["Length", `${g.bars} bars`] }, { cells: ["Range", `${g.range} semitones`] }, { cells: ["Default key", g.key] }] } },
    { id: "midi", title: "Why you get a MIDI file", body: "A MIDI file holds notes, not sound. That means you choose the instrument, move the key and edit any note in your DAW. The melody is original, written by the tool's own rules, and free to use in your own music." },
    { id: "more-generators", title: "More melody generators", body: "The same engine with other genre presets.", links: [genres.filter((x) => x.slug !== g.slug).slice(0, 6).map((x) => ({ label: cap(x.name), href: `/${x.slug}-melody-generator/` })), { label: "MP3 to WAV converter", href: "/mp3-to-wav-converter/" }, { label: "AI video prompt writer", href: `/${models.find((x) => x.slug.includes("veo")).slug}-prompt-generator/` }] },
  ];
  const faq = [
    { question: `Is the ${g.name} melody generator free?`, answer: "Yes. No account and no upload: the melody is written and played in your browser and downloaded as a Standard MIDI File." },
    { question: `Is the melody really in the ${g.name} style?`, answer: `The preset uses the ${g.scale} scale, about ${g.bpm} BPM and the rhythm the genre is known for. Choose another scale or tempo to move further.` },
    { question: "Can I use the melody in a released track?", answer: "Yes. The tune is generated from plain notes with no samples, and it is yours to use, including commercially." },
  ];
  const schema = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: h1, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } };
  page(slug, "genre", `${h1} – Free Online MIDI Melodies`, `Generate ${g.name} melodies online free. Original tunes in ${g.scale} at about ${g.bpm} BPM, played instantly and downloaded as MIDI.`, h1, `This ${g.name} melody generator writes original ${g.name} melodies with a ${g.scale} scale at about ${g.bpm} BPM. Play them, adjust the key and length, download the MIDI.`, [{ label: "Generate my melody", href: "#tool", primary: true }], sections, faq, schema);
  pages.push({ slug, name: g.name, title: `${h1} – Free Online MIDI Melodies`, description: `Generate ${g.name} melodies online free: original tunes in ${g.scale} at about ${g.bpm} BPM, played in the browser, downloaded as MIDI.`, navLabel: `${cap(g.name)} Melody`, path: `/${slug}/` });
}

// ---------- Model prompt pages ----------
for (const m of models) {
  const slug = `${m.slug}-prompt-generator`;
  const name = `${m.maker} ${m.name}`;
  const h1 = `${name} Prompt Generator`;
  const sections = [
    { id: "how-it-works", title: "How it works", body: `Describe your shot in a line. The generator shapes it into the structure ${m.name} reads best: subject, scene, camera, lighting, style and motion.`, steps: [
      { title: "Describe the shot", text: "One line is enough: who or what, and what it does." },
      { title: `Build the ${m.name} prompt`, text: `The engine picks a ${m.style} look and a ${m.camera} camera move by default, matched to what ${m.maker}'s model does well: ${m.best}.` },
      { title: "Copy it into the model", text: "Paste the prompt into the model's own prompt box. Add the sound line only if the model records audio." },
    ] },
    { id: "prompt-structure", title: `What a ${m.name} prompt needs`, body: `${m.name} works from a structured prompt: one subject, one setting, a camera move, a light, a style and a motion. Too many ideas in one prompt and the model picks none of them.`, table: { caption: "Default settings", columns: ["Part", "Default"], rows: [{ cells: ["Camera", m.camera] }, { cells: ["Style", m.style] }, { cells: ["Length", "8 seconds"] }, { cells: ["Aspect", "16:9"] }, { cells: ["Sound", m.audio ? "Spoken lines and sound" : "Silent: sound is added later"] }] } },
    { id: "why-prompts", title: "Why prompts matter", body: "A model follows a prompt the way a crew reads a shot list. Naming the camera move, the light and the tempo tells it which look to make; leaving them out leaves the choice to the model." },
    { id: "more-generators", title: "More prompt generators", body: "The same engine with presets for other models.", links: [models.filter((x) => x.slug !== m.slug).slice(0, 6).map((x) => ({ label: `${x.maker} ${x.name}`, href: `/${x.slug}-prompt-generator/` })), { label: "Drill melody generator", href: `/${genres.find((x) => x.slug.includes("drill")).slug}-melody-generator/` }, { label: "WAV to MP3 converter", href: "/wav-to-mp3-converter/" }] },
  ];
  const faq = [
    { question: `Is the ${name} prompt generator free?`, answer: "Yes. The prompt is assembled in your browser from your line and the preset. No account, no upload." },
    { question: `Does it generate the video?`, answer: `No. It writes the prompt; you paste it into ${m.name} on ${m.maker}'s own site or app.` },
    { question: `Does ${m.name} make sound?`, answer: m.audio ? `${m.name} generates sound with the picture, so the prompt includes a sound line you can edit.` : `${m.name} makes silent video. Add sound in your editor, or in a model that records audio.` },
  ];
  const schema = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: h1, applicationCategory: "MultimediaApplication", operatingSystem: "Web browser", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } };
  page(slug, "model", `${h1} – Free Online Prompt Writer`, `Write ${m.name} prompts online free. One line in, a structured prompt out: camera, lighting, style and motion, matched to what ${m.name} does best.`, h1, `This ${name} prompt generator turns one line into a structured ${m.name} prompt: subject, scene, camera, lighting, style and motion, set up for ${m.best}.`, [{ label: "Write my prompt", href: "#tool", primary: true }], sections, faq, schema);
  pages.push({ slug, name: m.name, title: `${h1} – Free Online Prompt Writer`, description: `Write ${m.name} prompts online free. One line in, a structured prompt out, matched to what ${m.name} does best.`, navLabel: `${m.name} Prompt`, path: `/${slug}/` });
}

// ---------- Routes into site config ----------
const configPath = "lib/site-config.json";
const config = read(configPath);
const slugs = new Set(pages.map((p) => p.slug));
const kept = (config.routes ?? []).filter((r) => !slugs.has((r.contentKey ?? "").replace(/\/$/, "")));
config.routes = [...kept, ...pages.map((p) => ({ path: p.path, contentKey: p.slug, title: p.title, description: p.description, index: true, canonical: p.path, navLabel: p.navLabel, role: "tool", routeArchetype: "article_guide", indexPolicy: "index", routeCompositionRequired: true, compositionIdOrTemplateFamily: `route:${p.path}`, lastModified: today }))];
config.routes = config.routes.sort((a, b) => String(a.path).localeCompare(String(b.path)));
const slugOf = (path) => String(path).replace(/^\//, "").replace(/\/$/, "");
const fmt = (s) => s.split("-").map((w) => (/^(mp3|wav|mp4|aac|ogg|opus|webm|m4a|mov|flac|ai|2d|3d)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ");
const group = (title, pred, label) => ({ title, links: pages.filter(pred).map((p) => ({ label: label(p), href: p.path })) });
config.footerGroups = (config.footerGroups ?? []).filter((g) => !["Format converters", "Melody generators", "AI video prompts"].includes(g.title));
const all = (g) => { if (g.links.length) config.footerGroups.push(g); };
all(group("Format converters", (p) => p.path.endsWith("-converter/"), (p) => { const [f, t] = slugOf(p.path).split("-to-");
      return `${fmt(f)} to ${fmt(t.replace(/-converter$/, ""))}`; }));
all(group("Melody generators", (p) => p.path.endsWith("-melody-generator/"), (p) => `${cap0(p.name)} melody`));
all(group("AI video prompts", (p) => p.path.endsWith("-prompt-generator/"), (p) => `${p.name} prompt`));
write(configPath, config);
console.log(`wrote ${pages.length} content files and routes`);
