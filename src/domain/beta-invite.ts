import { createHmac, timingSafeEqual } from "node:crypto";

export function issueInvite(email: string, key: string, expiresAt: number) {
  if (key.length < 32) throw new Error("Beta signing key must be at least 32 characters.");
  const signature = createHmac("sha256", key)
    .update(JSON.stringify(["tidegrove-beta-v1", email.trim().toLowerCase(), expiresAt]))
    .digest("base64url");
  return expiresAt + "." + signature;
}

export function acceptsInvite(email: string, code: unknown, key: string, now = Date.now()) {
  if (key.length < 32 || typeof code !== "string" || !/^\d{13}\.[\w-]{43}$/.test(code)) return false;
  const expiresAt = Number(code.slice(0, 13));
  return expiresAt > now && timingSafeEqual(Buffer.from(code), Buffer.from(issueInvite(email, key, expiresAt)));
}
