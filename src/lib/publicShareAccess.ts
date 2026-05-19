import { createHmac, timingSafeEqual } from "node:crypto";

function getShareCookieSecret(): string {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!secret) {
    throw new Error("Missing NEON_AUTH_COOKIE_SECRET for public share unlock cookies");
  }
  return secret;
}

function signatureFor(kind: "r" | "w", shareToken: string): string {
  return createHmac("sha256", getShareCookieSecret())
    .update(`${kind}:${shareToken}`)
    .digest("base64url");
}

export function createShareUnlockValue(kind: "r" | "w", shareToken: string): string {
  return `v1.${signatureFor(kind, shareToken)}`;
}

export function verifyShareUnlockValue(kind: "r" | "w", shareToken: string, value: string | undefined): boolean {
  if (!value?.startsWith("v1.")) return false;

  try {
    const actual = Buffer.from(value.slice(3), "base64url");
    const expected = Buffer.from(signatureFor(kind, shareToken), "base64url");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
