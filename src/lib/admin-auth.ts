// Edge + Node safe — uses Web Crypto (crypto.subtle), no Node Buffer.
//
// Session tokens are HMAC-signed, carry an expiry + random nonce, and NEVER
// contain the password. A token cannot be forged without the server key, and
// decoding a stolen cookie reveals nothing useful. Fails closed: with no key
// configured, nothing verifies and nothing can be signed.

import type { NextRequest } from "next/server";

export const ADMIN_COOKIE   = "edudhruv_admin_v3";   // bumped v2→v3: old (forgeable) cookies are now invalid
export const COOKIE_MAX_AGE = 60 * 60 * 24;          // 24 h, in seconds

export type AdminStage = "pwd_pending" | "admin_ok";

// HMAC key material: a dedicated ADMIN_SESSION_SECRET if set, else the admin
// password. Returns null (→ fail closed) if neither is configured.
function keyMaterial(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
  return s.length >= 8 ? s : null;
}

function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecodeToString(s: string): string {
  return atob(s.replace(/-/g, "+").replace(/_/g, "/"));
}

async function hmacSha256(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return b64urlEncode(new Uint8Array(sig));
}

// Constant-time string compare — avoids leaking the signature via timing.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function randomNonce(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return b64urlEncode(a);
}

/**
 * Signed session token: `<payload>.<hmac>`
 *   payload = base64url(JSON { s: stage, e: expiryMs, n: nonce })
 *   hmac    = base64url(HMAC-SHA256(payload, key))
 * Returns null when no key is configured (caller must treat as "cannot sign").
 */
export async function signSession(stage: AdminStage = "admin_ok"): Promise<string | null> {
  const key = keyMaterial();
  if (!key) return null;
  const payload = { s: stage, e: Date.now() + COOKIE_MAX_AGE * 1000, n: randomNonce() };
  const p = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSha256(p, key);
  return `${p}.${sig}`;
}

/** True only for a cookie this server signed, not expired, matching `stage`. */
export async function verifySession(
  cookieValue: string | undefined,
  stage: AdminStage = "admin_ok",
): Promise<boolean> {
  const key = keyMaterial();
  if (!key || !cookieValue) return false;
  const dot = cookieValue.indexOf(".");
  if (dot < 1) return false;
  const p   = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expect = await hmacSha256(p, key);
  if (!timingSafeEqual(sig, expect)) return false;   // bad / forged signature
  try {
    const o = JSON.parse(b64urlDecodeToString(p)) as { s?: string; e?: number };
    if (o.s !== stage) return false;                  // wrong stage (e.g. 2FA pending)
    if (typeof o.e !== "number" || Date.now() > o.e) return false; // expired
    return true;
  } catch {
    return false;
  }
}

/** Server-side guard for admin API routes — the real enforcement point. */
export async function requireAdmin(req: NextRequest): Promise<boolean> {
  return verifySession(req.cookies.get(ADMIN_COOKIE)?.value, "admin_ok");
}
