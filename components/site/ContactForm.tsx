"use client";

// The contact form: posts to the site's own Worker (POST /api/contact),
// which keeps the message in D1 for the owner's inbox.
import { useState } from "react";

type State = { tone: "idle" | "sending" | "ok" | "error"; text: string };

export function ContactForm({ source = "/contact/" }: { source?: string }) {
  const [state, setState] = useState<State>({ tone: "idle", text: "" });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!message) {
      setState({ tone: "error", text: "Write a message before sending." });
      (form.elements.namedItem("message") as HTMLTextAreaElement | null)?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setState({ tone: "error", text: "Enter a valid email address so the owner can reply." });
      (form.elements.namedItem("email") as HTMLInputElement | null)?.focus();
      return;
    }
    setState({ tone: "sending", text: "Sending…" });
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: source, email, message }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setState({ tone: "ok", text: "Your message was sent. The owner will reply to your email." });
      form.reset();
    } catch {
      setState({ tone: "error", text: "Your message could not be sent. Please try again." });
    }
  }

  const failed = state.tone === "error";

  return (
    <form className="ss-fields ss-contact-form" data-shipsite-contact onSubmit={submit} noValidate>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-email">Email</label>
        <div className="ss-field-control">
          <input id="contact-email" type="email" name="email" autoComplete="email" required aria-invalid={failed || undefined} />
        </div>
      </div>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-message">Message</label>
        <div className="ss-field-control">
          <textarea id="contact-message" name="message" rows={6} required aria-invalid={failed || undefined} />
        </div>
      </div>
      <div className="ss-field">
        <div className="ss-field-control">
          <button className="ss-primary" type="submit" disabled={state.tone === "sending"}>
            {state.tone === "sending" ? "Sending…" : "Send message"}
          </button>
        </div>
      </div>
      <p className={`ss-hint ss-contact-status${state.tone === "error" ? " ss-contact-status-error" : ""}`} data-shipsite-status role="status" aria-live="polite">
        {state.text}
      </p>
    </form>
  );
}
