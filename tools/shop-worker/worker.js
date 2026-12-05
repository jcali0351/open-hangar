/* Open Hangar: the aircraft shop's server (Cloudflare Worker + D1). Everything is under /store/* (store.js, store.sql);
   the pages on openhangar.tenshisystems.com (cms/shop.js) call it. Setup: docs/SHOP_SETUP.md. Deploy: npx.cmd wrangler deploy. */
import { store } from "./store.js";

const ORIGINS = ["https://openhangar.tenshisystems.com"];
function same(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Mod-Key", "Vary": "Origin" };
}
function json(req, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, cors(req), extra) });
}
// a visitor, for the rate limit only: a salted hash of the address, never the address itself
async function visitor(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "0";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((env.SALT || "open-hangar") + "|" + ip));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// order emails through Resend (optional: without RESEND_KEY the shop works and simply sends no email)
const DAILY_CAP = 90;
async function send(env, to, subject, html, text) {
  if (!env.RESEND_KEY) return { ok: false, error: "no RESEND_KEY" };
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_log WHERE created > ?").bind(Date.now() - 86400e3).first();
  if (n.n >= DAILY_CAP) return { ok: false, error: "daily cap" };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: "Bearer " + env.RESEND_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "Open Hangar <shop@openhangar.tenshisystems.com>", to: [to], subject, html, text, reply_to: env.REPLY_TO || undefined }),
  });
  await env.DB.prepare("INSERT INTO mail_log (created, ok) VALUES (?, ?)").bind(Date.now(), r.ok ? 1 : 0).run().catch(() => {});
  return { ok: r.ok, error: r.ok ? "" : (await r.text()).slice(0, 200) };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, "") || "/";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    try {
      if (path.startsWith("/store/")) {
        const r = await store(req, env, url, path, { json, visitor, send, isMod: (q) => !!env.MODKEY && same(q.headers.get("X-Mod-Key") || "", env.MODKEY) });
        if (r) return r;
      }
      if (path === "/") return json(req, { ok: true, service: "Open Hangar shop" });
      return json(req, { error: "not found" }, 404);
    } catch (e) {
      return json(req, { error: "Something went wrong. Try again in a minute." }, 500);
    }
  },
};
