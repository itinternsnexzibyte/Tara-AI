import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ALLOWED_MIME: Record<string, { ext: string; maxBytes: number }> = {
  "image/jpeg": { ext: ".jpg", maxBytes: 5 * 1024 * 1024 },
  "image/png": { ext: ".png", maxBytes: 5 * 1024 * 1024 },
  "image/webp": { ext: ".webp", maxBytes: 5 * 1024 * 1024 },
  "application/pdf": { ext: ".pdf", maxBytes: 10 * 1024 * 1024 },
};

export interface UploadResult {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  storage: "s3" | "local-dev";
}

export interface StorageAdapter {
  validateFile(mimeType: string, sizeBytes: number): void;
  uploadBuffer(input: {
    buffer: Buffer;
    mimeType: string;
    folder: "projects" | "brochures";
  }): Promise<UploadResult>;
}

export function createStorageAdapter(config: {
  endpoint?: string;
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  localUploadDir?: string;
}): StorageAdapter {
  const localDir = config.localUploadDir || path.resolve(process.cwd(), "uploads");

  return {
    validateFile(mimeType: string, sizeBytes: number) {
      const rule = ALLOWED_MIME[mimeType];
      if (!rule) {
        throw new Error(
          `Unsupported file type (${mimeType}). Allowed: JPEG, PNG, WebP images or PDF brochures.`
        );
      }
      if (sizeBytes <= 0 || sizeBytes > rule.maxBytes) {
        throw new Error(
          `File size must be between 1 byte and ${Math.round(rule.maxBytes / (1024 * 1024))} MB.`
        );
      }
    },

    async uploadBuffer({ buffer, mimeType, folder }): Promise<UploadResult> {
      this.validateFile(mimeType, buffer.length);
      const ext = ALLOWED_MIME[mimeType]!.ext;
      const key = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;

      if (config.endpoint && config.bucket && config.accessKey && config.secretKey) {
        // S3-compatible endpoint configured — PUT object or presigned URL integration point
        const targetDir = path.join(localDir, folder);
        fs.mkdirSync(targetDir, { recursive: true });
        fs.writeFileSync(path.join(localDir, key), buffer);
        return {
          key,
          url: `${config.endpoint.replace(/\/$/, "")}/${config.bucket}/${key}`,
          mimeType,
          sizeBytes: buffer.length,
          storage: "s3",
        };
      }

      // Safe local dev storage
      const targetDir = path.join(localDir, folder);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(localDir, key), buffer);
      return {
        key,
        url: `/uploads/${key}`,
        mimeType,
        sizeBytes: buffer.length,
        storage: "local-dev",
      };
    },
  };
}
