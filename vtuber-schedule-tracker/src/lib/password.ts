import crypto from "crypto";

/**
 * Password hashing with Node's built-in scrypt — a memory-hard KDF, so
 * GPU/ASIC crackers get no advantage. No third-party dependency.
 *
 * Formats:
 *   v2: scrypt$2$<N>$<r>$<p>$<salt-hex>$<hash-hex>   (current — N=32768)
 *   v1: scrypt$<salt-hex>$<hash-hex>                  (legacy seeds)
 * verify() accepts both; new hashes always use v2.
 */
const V2_N = 32768; // 2^15 — ~32 MB per hash, ~100-200 ms on modern hardware
const V2_R = 8;
const V2_P = 1;
const KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, KEY_LEN, {
    N: V2_N,
    r: V2_R,
    p: V2_P,
    maxmem: 128 * V2_N * V2_R * 2,
  }).toString("hex");
  return `scrypt$2$${V2_N}$${V2_R}$${V2_P}$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  try {
    if (parts[0] !== "scrypt") return false;

    if (parts.length === 7 && parts[1] === "2") {
      // v2: scrypt$2$N$r$p$salt$hash
      const [, , n, r, p, salt, hash] = parts;
      const calc = crypto.scryptSync(password, salt, KEY_LEN, {
        N: Number(n),
        r: Number(r),
        p: Number(p),
        maxmem: 128 * Number(n) * Number(r) * 2,
      });
      const expected = Buffer.from(hash, "hex");
      return calc.length === expected.length && crypto.timingSafeEqual(calc, expected);
    }

    if (parts.length === 3) {
      // v1: scrypt$salt$hash (default scrypt params)
      const [, salt, hash] = parts;
      const calc = crypto.scryptSync(password, salt, KEY_LEN);
      const expected = Buffer.from(hash, "hex");
      return calc.length === expected.length && crypto.timingSafeEqual(calc, expected);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Passwords that show up in breach lists / are trivially guessable.
 * Login reports this so the UI can nudge the user to change it.
 */
const BREACHED = new Set([
  "admin123",
  "admin",
  "password",
  "password1",
  "123456",
  "12345678",
  "qwerty",
  "letmein",
  "welcome",
  "monkey",
  "dragon",
  "sunshine",
  "princess",
  "football",
  "iloveyou",
  "abc123",
  "test",
  "guest",
  "root",
  "changeme",
]);

export function isWeakPassword(password: string, username?: string): boolean {
  const pw = password.toLowerCase();
  if (BREACHED.has(pw)) return true;
  if (username && pw === username.toLowerCase()) return true;
  return false;
}
