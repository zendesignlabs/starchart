import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION = "v1";

function getSecretKey() {
  const material = process.env.GHOST_CONFIG_ENCRYPTION_KEY ?? process.env.NEON_AUTH_COOKIE_SECRET;
  if (!material) {
    throw new Error("Missing GHOST_CONFIG_ENCRYPTION_KEY or NEON_AUTH_COOKIE_SECRET for Ghost credential storage");
  }
  return createHash("sha256").update(material).digest();
}

export function encryptSecret(plaintext: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getSecretKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(":");
}

export function decryptSecret(payload: string) {
  const [version, ivB64, tagB64, ciphertextB64] = payload.split(":");
  if (version !== VERSION || !ivB64 || !tagB64 || !ciphertextB64) {
    throw new Error("Unsupported encrypted secret payload");
  }
  const decipher = createDecipheriv("aes-256-gcm", getSecretKey(), Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextB64, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
