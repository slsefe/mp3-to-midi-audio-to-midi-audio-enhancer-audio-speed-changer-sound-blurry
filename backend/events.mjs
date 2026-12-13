// Client events: stores the page's own analytics events in the site's D1
// (table shipsite_events, as owner-accounts.md names it), so the owner's
// Studio reads real traffic. Called from worker.mjs for POST /api/_site/events.
const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const RESERVED = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function handleEvents(request, env) {
  if (!env.DB) return json(503, { ok: false, error: "Event storage is not connected." });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: "Invalid request." }); }
  const list = Array.isArray(body) ? body : Array.isArray(body?.events) ? body.events : [body];
  if (list.length === 0 || list.length > 50) return json(400, { ok: false, error: "Send between 1 and 50 events." });
  const now = new Date();
  // P27: every stored event names the environment it came from, so the sync
  // to the platform's event endpoint carries "environment" on every send path.
  const environment = env.SHIPSITE_ENVIRONMENT === "preview" ? "preview" : "production";
  const rows = [];
  for (const item of list) {
    const name = String(item?.name ?? "").trim().slice(0, 100);
    if (!name) return json(400, { ok: false, error: "An event needs a name." });
    if (RESERVED.has(name)) return json(400, { ok: false, error: `${name} is recorded by the site's checkout, not by the page.` });
    const path = String(item?.path ?? "/").trim().slice(0, 500) || "/";
    const props = JSON.stringify({ ...(item?.props && typeof item.props === "object" ? item.props : {}), environment });
    const occurred = new Date(item?.occurred_at ?? now.toISOString());
    const occurredAt = Number.isNaN(occurred.getTime()) ? now.toISOString() : occurred.toISOString();
    rows.push(["evt_" + hex(8), name, path, props, occurredAt, now.toISOString()]);
  }
  try {
    await env.DB.batch(rows.map((r) => env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(...r)));
  } catch (error) {
    console.error("events insert failed", error);
    return json(500, { ok: false, error: "The events could not be stored." });
  }
  return json(200, { ok: true, stored: rows.length });
}
