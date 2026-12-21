import crypto from "node:crypto";
import { env } from "../config/env.js";

/**
 * Encrypts the Zoho refresh token that auto sync keeps in the database (AES-256-GCM).
 * The key is derived from SESSION_SECRET, so that secret must be set in .env and must not change.
 */
function key() {
  if (!env.sessionSecret || env.sessionSecret.length < 32) {
    throw Object.assign(
      new Error("SESSION_SECRET in .env must be set (32+ characters) before auto sync can store a login token."),
      { statusCode: 400, userFacing: true }
    );
  }
  return crypto.createHash("sha256").update(`auto-sync-token:${env.sessionSecret}`).digest();
}

export function sealToken(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

export function openToken(sealed) {
  try {
    const raw = Buffer.from(String(sealed || ""), "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
