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

export type StorageFolder = "projects" | "listings" | "articles" | "brochures" | "marketing" | "knowledge";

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
  /** With `small`, both sizes are kept side by side: "…-l.jpg" and "…-s.jpg" (see photos.ts in @tara/shared). */
  uploadBuffer(input: { buffer: Buffer; small?: Buffer; mimeType: string; folder: StorageFolder }): Promise<UploadResult>;
  /** Files that must never have a public address. Only the key comes back; read them with `readPrivate`. */
  uploadPrivate(input: { buffer: Buffer; small?: Buffer; mimeType: string }): Promise<string>;
  readPrivate(key: string): Promise<{ buffer: Buffer; mimeType: string }>;
  removePrivate(key: string): Promise<void>;
}

const sha256 = (d: Buffer | string) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k: Buffer | string, d: string) => crypto.createHmac("sha256", k).update(d).digest();

/** AWS Signature Version 4 headers for a single-chunk request (also accepted by R2, MinIO and B2). */
export function signS3(input: {
  method?: "PUT" | "GET" | "DELETE";
  url: URL;
  region: string;
  accessKey: string;
  secretKey: string;
  body: Buffer;
  contentType?: string;
  now?: Date;
}): Record<string, string> {
  const amzDate = (input.now ?? new Date()).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(input.body);
  const headers: Record<string, string> = {
    ...(input.contentType ? { "content-type": input.contentType } : {}),
    host: input.url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(";");
  const canonical = [
    input.method ?? "PUT",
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
  /** A second bucket with no public access. Without it, private files stay on this server's disk. */
  privateBucket?: string;
  localPrivateDir?: string;
}): StorageAdapter {
  const localDir = config.localUploadDir || path.resolve(process.cwd(), "uploads");
  const privateDir = config.localPrivateDir || path.resolve(process.cwd(), "private-uploads");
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

  const newName = (mimeType: string, twoSizes: boolean) => `${Date.now()}-${crypto.randomBytes(12).toString("hex")}${twoSizes ? "-l" : ""}${ALLOWED_MIME[mimeType]!.ext}`;
  const smallKey = (key: string) => key.replace(/-l(\.\w+)$/, "-s$1");
  /** The small copy goes first, so a photo that is on show always has one. */
  const sizes = (key: string, buffer: Buffer, small?: Buffer): Array<[string, Buffer]> => [...(small ? [[smallKey(key), small] as [string, Buffer]] : []), [key, buffer]];

  async function s3(method: "PUT" | "GET" | "DELETE", bucket: string, key: string, body: Buffer = Buffer.alloc(0), contentType?: string) {
    const url = new URL(`${config.endpoint!.replace(/\/$/, "")}/${bucket}/${key}`);
    const res = await fetch(url, {
      method,
      headers: signS3({ method, url, region: config.region?.trim() || "auto", accessKey: config.accessKey!, secretKey: config.secretKey!, body, contentType }),
      ...(method === "PUT" ? { body: new Uint8Array(body) } : {}),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Storage ${method === "PUT" ? "upload" : "request"} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    return res;
  }

  const privateRemote = remote && config.privateBucket ? config.privateBucket : null;
  function privatePath(key: string) {
    if (!/^[\w-]+\.\w+$/.test(key)) throw new Error("Unknown file.");
    return path.join(privateDir, key);
  }

  return {
    isRemote: () => remote,
    validateFile,
    async uploadBuffer({ buffer, small, mimeType, folder }): Promise<UploadResult> {
      validateFile(mimeType, buffer.length, buffer);
      if (small) validateFile(mimeType, small.length, small);
      const key = `${folder}/${newName(mimeType, Boolean(small))}`;
      const result = { key, mimeType, sizeBytes: buffer.length };

      if (remote) {
        const base = `${config.endpoint!.replace(/\/$/, "")}/${config.bucket}`;
        for (const [name, body] of sizes(key, buffer, small)) await s3("PUT", config.bucket!, name, body, mimeType);
        const publicBase = config.publicUrl?.trim().replace(/\/$/, "") || base;
        return { ...result, url: `${publicBase}/${key}`, storage: "s3" };
      }

      fs.mkdirSync(path.join(localDir, folder), { recursive: true });
      for (const [name, body] of sizes(key, buffer, small)) fs.writeFileSync(path.join(localDir, name), body);
      return { ...result, url: `/uploads/${key}`, storage: "local-dev" };
    },
    async uploadPrivate({ buffer, small, mimeType }) {
      validateFile(mimeType, buffer.length, buffer);
      if (small) validateFile(mimeType, small.length, small);
      const key = newName(mimeType, Boolean(small));
      if (!privateRemote) fs.mkdirSync(privateDir, { recursive: true });
      for (const [name, body] of sizes(key, buffer, small)) {
        if (privateRemote) await s3("PUT", privateRemote, name, body, mimeType);
        else fs.writeFileSync(privatePath(name), body);
      }
      return key;
    },
    async readPrivate(key) {
      const file = privatePath(key);
      const mimeType = Object.entries(ALLOWED_MIME).find(([, r]) => r.ext === path.extname(key))?.[0];
      if (!mimeType) throw new Error("Unknown file.");
      const buffer = privateRemote ? Buffer.from(await (await s3("GET", privateRemote, key)).arrayBuffer()) : await fs.promises.readFile(file);
      return { buffer, mimeType };
    },
    async removePrivate(key) {
      for (const name of new Set([smallKey(key), key])) {
        const file = privatePath(name);
        if (privateRemote) await s3("DELETE", privateRemote, name);
        else await fs.promises.rm(file, { force: true });
      }
    },
  };
}
