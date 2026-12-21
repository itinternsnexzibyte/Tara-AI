import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyHmacSignature } from "./webhook.js";

describe("webhook HMAC verification", () => {
  it("verifies valid sha256 signatures and rejects invalid ones", () => {
    const secret = "test-webhook-secret";
    const payload = JSON.stringify({ event: "lead.created", id: "evt_1" });
    const sig = `sha256=${crypto.createHmac("sha256", secret).update(payload).digest("hex")}`;

    expect(verifyHmacSignature(payload, sig, secret)).toBe(true);
    expect(verifyHmacSignature(payload, "sha256=deadbeef", secret)).toBe(false);
    expect(verifyHmacSignature(payload, undefined, secret)).toBe(false);
  });
});
