import { expect, it } from "vitest";

import { signature, signedHeaders } from "@/lib/signing";

// The same file as in the engine and the CMS.
import vector from "../fixtures/signature_vector.json";

it("signs as the engine does", () => {
  const { secret, method, path, key_id, timestamp, nonce, content_sha256 } = vector;
  expect(signature(secret, method, path, key_id, timestamp, nonce, content_sha256)).toBe(vector.signature);
});

it("uses every nonce once", () => {
  const make = () => signedHeaders("s", "portal", "POST", "/v1/search", "{}")["X-Nuruiq-Nonce"];
  expect(make()).toMatch(/^[0-9a-f]{32}$/);
  expect(make()).not.toBe(make());
});
