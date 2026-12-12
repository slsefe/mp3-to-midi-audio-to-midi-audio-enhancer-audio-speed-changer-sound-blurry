// Contact form: stores a visitor's message in the site's own D1, in the table
// and row shape owner-accounts.md names (shipsite_contact_messages), so the
// owner's Studio inbox reads it. Called from worker.mjs for POST /api/contact
// on preview and production alike.
const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export async function handleContact(request, env) {
  if (!env.DB) return json(503, { ok: false, error: "Contact storage is not connected." });
  let body;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: "Invalid request." }); }
  const email = String(body?.email ?? "").trim().slice(0, 254);
  const message = String(body?.message ?? "").trim().slice(0, 5000);
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const path = String(body?.path ?? "/contact/").trim().slice(0, 200) || "/contact/";
  if (!message) return json(400, { ok: false, error: "Please write a message." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false, error: "Please enter a valid email address." });
  const id = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const payload = JSON.stringify({ name, email, message });
  const createdAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)"
    ).bind(id, path, payload, createdAt).run();
  } catch (error) {
    console.error("contact insert failed", error);
    return json(500, { ok: false, error: "The message could not be stored. Please try again." });
  }
  return json(200, { ok: true });
}
