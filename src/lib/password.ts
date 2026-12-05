import { scrypt as _scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Student-portal password hashing.
 *
 * New hashes use scrypt (one-way, memory-hard) with a random per-user salt,
 * stored as `scrypt$<saltHex>$<hashHex>`.
 *
 * The OLD scheme was `btoa("edudhruv::" + password + "::salt")` — reversible
 * base64, not a hash at all: anyone with DB read access could decode every
 * stored value back to the plaintext password. verifyPassword() still accepts
 * that legacy format so existing users can log in, and the caller rehashes
 * them to scrypt on a successful login (migration-on-login). Once everyone has
 * logged in once, no reversible values remain.
 */

const scrypt = promisify(_scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;

const KEYLEN = 64;
const PREFIX = "scrypt";

/** Produce a fresh scrypt hash string for a new or migrated password. */
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(pw, salt, KEYLEN)).toString("hex");
  return `${PREFIX}$${salt}$${derived}`;
}

/**
 * Replica of the old reversible scheme, used ONLY to verify (never to store)
 * a legacy value. btoa() treats its argument as a Latin-1 byte string, so we
 * match it with Buffer "latin1" rather than utf8.
 */
function legacyEncode(pw: string): string {
  return Buffer.from(`edudhruv::${pw}::salt`, "latin1").toString("base64");
}

function safeEqualStr(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Verify a password against a stored value.
 * Returns { ok, legacy } — legacy=true means it matched the old base64 scheme
 * and the caller should rehash and persist a fresh scrypt hash.
 */
export async function verifyPassword(
  pw: string,
  stored: string | null | undefined
): Promise<{ ok: boolean; legacy: boolean }> {
  if (!stored) return { ok: false, legacy: false };

  if (stored.startsWith(`${PREFIX}$`)) {
    const parts = stored.split("$");
    const salt = parts[1];
    const hash = parts[2];
    if (!salt || !hash) return { ok: false, legacy: false };
    const derived = (await scrypt(pw, salt, KEYLEN)).toString("hex");
    return { ok: safeEqualStr(derived, hash), legacy: false };
  }

  // Anything else is treated as the legacy reversible value.
  const ok = safeEqualStr(stored, legacyEncode(pw));
  return { ok, legacy: ok };
}
