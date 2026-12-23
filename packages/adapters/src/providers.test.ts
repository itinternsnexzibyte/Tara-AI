import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createStorageAdapter } from "./storage.js";
import { createVoiceAdapter } from "./voice.js";
import { verifySharedSecret, verifyTwilioSignature } from "./webhook.js";
import { createWhatsAppAdapter } from "./whatsapp.js";

afterEach(() => vi.unstubAllGlobals());

const stubFetch = (status: number, body: unknown) => {
  const fn = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
};

describe("provider adapters", () => {
  it("does not claim calls are placed until every voice credential is set", async () => {
    const voice = createVoiceAdapter({ apiKey: "k" });
    expect(voice.isConfigured()).toBe(false);
    expect(voice.missing()).toEqual(["VOICE_ASSISTANT_ID", "VOICE_PHONE_NUMBER_ID"]);
    const r = await voice.initiateCall({ toE164: "+919800000000", leadId: "l", language: "en", contextSummary: "" });
    expect(r.status).toBe("PROVIDER_NOT_CONFIGURED");
  });

  it("sends the documented Vapi call request and reports provider errors", async () => {
    const voice = createVoiceAdapter({ apiKey: "k", assistantId: "a", phoneNumberId: "p" });
    const input = { toE164: "+919800000000", leadId: "l", language: "te" as const, contextSummary: "3 BHK" };
    const fetchOk = stubFetch(201, { id: "call_1" });
    expect(await voice.initiateCall(input)).toMatchObject({ status: "QUEUED_WITH_PROVIDER", providerCallId: "call_1" });
    const [url, init] = fetchOk.mock.calls[0]!;
    expect(url).toBe("https://api.vapi.ai/call");
    expect(JSON.parse(String(init.body))).toMatchObject({
      assistantId: "a", phoneNumberId: "p", customer: { number: "+919800000000" },
    });
    stubFetch(402, { message: "no credit" });
    expect((await voice.initiateCall(input)).status).toBe("FAILED");
  });

  it("sends typed WhatsApp text as text and templates as templates", async () => {
    const wa = createWhatsAppAdapter({ token: "t", phoneId: "1" });
    const f = stubFetch(200, { messages: [{ id: "wamid.1" }] });
    await wa.sendText("+919800000000", "hello");
    await wa.sendTemplate("+919800000000", { id: "day1", language: "te", parameters: ["Ravi"] });
    expect(JSON.parse(String(f.mock.calls[0]![1].body))).toMatchObject({ type: "text", text: { body: "hello" } });
    expect(JSON.parse(String(f.mock.calls[1]![1].body))).toMatchObject({ type: "template", template: { name: "day1", language: { code: "te" } } });
    expect((await wa.sendSms("+919800000000", "x")).status).toBe("PROVIDER_NOT_CONFIGURED");
  });

  it("checks Twilio signatures and shared secrets", async () => {

    const params = { From: "+14158675310", Body: "STOP" };
    const url = "https://example.com/api/webhooks/whatsapp";
    const { createHmac } = await import("node:crypto");
    const good = createHmac("sha1", "12345").update(`${url}BodySTOPFrom+14158675310`).digest("base64");
    expect(verifyTwilioSignature(url, params, good, "12345")).toBe(true);
    expect(verifyTwilioSignature(url, { ...params, Body: "START" }, good, "12345")).toBe(false);
    expect(verifySharedSecret("a", "a")).toBe(true);
    expect(verifySharedSecret(undefined, "a")).toBe(false);
    expect(verifySharedSecret("", "")).toBe(false);
  });

  it("uploads the bytes to S3 and fails loudly when storage refuses", async () => {
    let status = 200;
    const seen: Array<{ url?: string; auth?: string; size: number }> = [];
    const server = http.createServer((req, res) => {
      let size = 0;
      req.on("data", (c: Buffer) => (size += c.length));
      req.on("end", () => {
        seen.push({ url: req.url, auth: req.headers.authorization, size });
        res.writeHead(status).end();
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    const s3 = createStorageAdapter({
      endpoint: `http://127.0.0.1:${port}`, bucket: "b", accessKey: "AK", secretKey: "SK", publicUrl: "https://cdn.example.com",
    });
    const buffer = Buffer.from("%PDF-1.4 test");
    const ok = await s3.uploadBuffer({ buffer, mimeType: "application/pdf", folder: "brochures" });
    expect(ok.url).toMatch(/^https:\/\/cdn\.example\.com\/brochures\//);
    expect(seen[0]).toMatchObject({ url: `/b/${ok.key}`, size: buffer.length });
    expect(seen[0]!.auth).toMatch(/^AWS4-HMAC-SHA256 Credential=AK\/\d{8}\/auto\/s3\/aws4_request/);
    // Private files go to their own bucket, or stay on this server; never into the public one
    const png = Buffer.concat([Buffer.from([0x89]), Buffer.from("PNG test")]);
    const locked = createStorageAdapter({ endpoint: `http://127.0.0.1:${port}`, bucket: "b", privateBucket: "secret", accessKey: "AK", secretKey: "SK" });
    const key = await locked.uploadPrivate({ buffer: png, mimeType: "image/png" });
    expect(seen.at(-1)!.url).toBe(`/secret/${key}`);
    expect((await locked.readPrivate(key)).mimeType).toBe("image/png");
    const localPrivateDir = fs.mkdtempSync(path.join(os.tmpdir(), "tara-private-"));
    const mixed = createStorageAdapter({ endpoint: `http://127.0.0.1:${port}`, bucket: "b", accessKey: "AK", secretKey: "SK", localPrivateDir });
    const requests = seen.length;
    const local = await mixed.uploadPrivate({ buffer: png, mimeType: "image/png" });
    expect((await mixed.readPrivate(local)).buffer.equals(png)).toBe(true);
    // Both sizes of a photo are kept, and removed, together
    const pair = await mixed.uploadPrivate({ buffer: png, small: png, mimeType: "image/png" });
    expect(pair).toMatch(/-l\.png$/);
    expect(fs.readdirSync(localPrivateDir)).toContain(pair.replace("-l.", "-s."));
    await mixed.removePrivate(pair);
    expect(fs.readdirSync(localPrivateDir)).toEqual([local]);
    await mixed.removePrivate(local);
    await expect(mixed.readPrivate(local)).rejects.toThrow();
    await expect(mixed.readPrivate("../package.json")).rejects.toThrow(/Unknown file/);
    expect(seen).toHaveLength(requests);
    fs.rmSync(localPrivateDir, { recursive: true });
    status = 403;
    await expect(s3.uploadBuffer({ buffer, mimeType: "application/pdf", folder: "brochures" })).rejects.toThrow(/403/);
    await expect(
      s3.uploadBuffer({ buffer: Buffer.from("not an image"), mimeType: "image/png", folder: "projects" })
    ).rejects.toThrow(/do not match/);
    server.close();
  });
});
