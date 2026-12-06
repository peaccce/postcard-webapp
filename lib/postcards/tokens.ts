import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function createAccessToken() {
  return randomBytes(32).toString("base64url");
}

export function createPublicSlug() {
  return randomBytes(18).toString("base64url");
}

export function hashAccessToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function accessTokenMatches(token: string, expectedHash: string) {
  const actual = Buffer.from(hashAccessToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
