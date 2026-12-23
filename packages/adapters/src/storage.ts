import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MB = 1024 * 1024;
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ALLOWED_MIME: Record<string, { ext: string; maxBytes: number; magic?: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: ".jpg", maxBytes: 5 * MB, magic: (b) => b[0] === 0xff && b[1] === 0xd8 },
  "image/png": { ext: ".png", maxBytes: 5 * MB, magic: (b) => b.subarray(1, 4).toString() === "PNG" },
  "image/webp": { ext: ".webp", maxBytes: 5 * MB, magic: (b) => b.subarray(8, 12).toString() === "WEBP" },
  "application/pdf": { ext: ".pdf", maxBytes: 10 * MB, magic: (b) => b.subarray(0, 1024).includes("%PDF") },
  [DOCX]: { ext: ".docx", maxBytes: 10 * MB, magic: (b) => b.subarray(0, 2).toString() === "PK" },
  "text/plain": { ext: ".txt", maxBytes: MB },
  "text/markdown": { ext: ".md", maxBytes: MB },
};

export type StorageFolder = "projects" | "listings" | "brochures" | "marketing" | "knowledge";

export interface UploadResult {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  storage: "s3" | "local-dev";
}

export interface StorageAdapter {
  isRemote(): boolean;
  validateFile(mimeType: string, sizeBytes: number, buffer?: Buffer): void;
  uploadBuffer(input: { buffer: Buffer; mimeType: string; folder: StorageFolder }): Promise<UploadResult>;
}

const sha256 = (d: Buffer | string) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k: Buffer | string, d: string) => crypto.createHmac("sha256", k).update(d).digest();

/** AWS Signature Version 4 headers for a single-chunk PUT (also accepted by R2, MinIO and B2). */
export function signS3Put(input: {
  url: URL;
  region: string;
  accessKey: string;
  secretKey: string;
  body: Buffer;
  contentType: string;
  now?: Date;
}): Record<string, string> {
  const amzDate = (input.now ?? new Date()).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(input.body);
  const headers: Record<string, string> = {
    "content-type": input.contentType,
    host: input.url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(";");
  const canonical = [
    "PUT",
    input.url.pathname,
    "",
    ...names.map((n) => `${n}:${headers[n]}`),
    "",
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${day}/${input.region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${input.secretKey}`, day), input.region), "s3"), "aws4_request");
  const signature = crypto.createHmac("sha256", key).update(toSign).digest("hex");
  const { host: _host, ...sent } = headers;
  return {
    ...sent,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export function createStorageAdapter(config: {
  endpoint?: string;
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  region?: string;
  /** Public base URL of the bucket or CDN, when it differs from the endpoint. */
  publicUrl?: string;
  localUploadDir?: string;
}): StorageAdapter {
  const localDir = config.localUploadDir || path.resolve(process.cwd(), "uploads");
  const remote = Boolean(config.endpoint && config.bucket && config.accessKey && config.secretKey);

  function validateFile(mimeType: string, sizeBytes: number, buffer?: Buffer) {
    const rule = ALLOWED_MIME[mimeType];
    if (!rule) {
      throw new Error(`Unsupported file type (${mimeType}). Allowed: JPEG, PNG, WebP, PDF, Word (.docx) or text.`);
    }
    if (sizeBytes <= 0 || sizeBytes > rule.maxBytes) {
      throw new Error(`File size must be between 1 byte and ${Math.round(rule.maxBytes / MB)} MB.`);
    }
    if (buffer && rule.magic && !rule.magic(buffer)) {
      throw new Error("The file's contents do not match its type.");
    }
  }

  return {
    isRemote: () => remote,
    validateFile,
    async uploadBuffer({ buffer, mimeType, folder }): Promise<UploadResult> {
      validateFile(mimeType, buffer.length, buffer);
      const key = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ALLOWED_MIME[mimeType]!.ext}`;
      const result = { key, mimeType, sizeBytes: buffer.length };

      if (remote) {
        const base = `${config.endpoint!.replace(/\/$/, "")}/${config.bucket}`;
        const url = new URL(`${base}/${key}`);
        const res = await fetch(url, {
          method: "PUT",
          headers: signS3Put({
            url,
            region: config.region?.trim() || "auto",
            accessKey: config.accessKey!,
            secretKey: config.secretKey!,
            body: buffer,
            contentType: mimeType,
          }),
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok) throw new Error(`Storage upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
        const publicBase = config.publicUrl?.trim().replace(/\/$/, "") || base;
        return { ...result, url: `${publicBase}/${key}`, storage: "s3" };
      }

      fs.mkdirSync(path.join(localDir, folder), { recursive: true });
      fs.writeFileSync(path.join(localDir, key), buffer);
      return { ...result, url: `/uploads/${key}`, storage: "local-dev" };
    },
  };
}
