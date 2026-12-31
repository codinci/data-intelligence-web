import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";

export function signature(
  secret: string,
  method: string,
  path: string,
  keyId: string,
  timestamp: string,
  nonce: string,
  contentSha256: string,
): string {
  const message = [method, path, keyId, timestamp, nonce, contentSha256].join("\n");
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** The headers of a signed request, as the contract with the engine describes them. */
export function signedHeaders(
  secret: string,
  keyId: string,
  method: string,
  path: string,
  body: string,
): Record<string, string> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(body).digest("hex");
  return {
    "X-Nuruiq-Key-Id": keyId,
    "X-Nuruiq-Timestamp": timestamp,
    "X-Nuruiq-Nonce": nonce,
    "X-Nuruiq-Content-SHA256": hash,
    "X-Nuruiq-Signature": signature(secret, method, path, keyId, timestamp, nonce, hash),
  };
}
