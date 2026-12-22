import crypto from "node:crypto";

/**
 * Constant-time HMAC-SHA256 webhook signature verification (WhatsApp, Meta, Voice).
 */
export function verifyHmacSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  secret: string,
  prefix = "sha256="
): boolean {
  if (!secret || !signatureHeader) return false;
  const expected = `${prefix}${crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex")}`;
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Constant-time comparison for providers that send a shared secret instead of a signature. */
export function verifySharedSecret(received: string | undefined, secret: string): boolean {
  return Boolean(secret && received && safeEqual(received, secret));
}

/** Twilio: HMAC-SHA1 of the full URL followed by the sorted POST parameters. */
export function verifyTwilioSignature(
  url: string,
  params: Record<string, unknown>,
  signature: string | undefined,
  authToken: string
): boolean {
  if (!authToken || !signature) return false;
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + String(params[key]), url);
  return safeEqual(signature, crypto.createHmac("sha1", authToken).update(data, "utf8").digest("base64"));
}
