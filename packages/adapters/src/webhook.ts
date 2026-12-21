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
