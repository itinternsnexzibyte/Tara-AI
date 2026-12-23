import {
  createEmailAdapter,
  createLlmAdapter,
  createStorageAdapter,
  createVoiceAdapter,
  createWhatsAppAdapter,
} from "@tara/adapters";
import type { StorageFolder } from "@tara/adapters";
import { env } from "../config.js";
import { AppError } from "../middleware/error.js";

const publicApi = env.PUBLIC_API_URL.replace(/\/$/, "");
export const publicWebUrl = () =>
  (env.PUBLIC_WEB_URL || env.CORS_ORIGIN.split(",")[0] || "http://localhost:5173").trim().replace(/\/$/, "");

export const getLlm = () =>
  createLlmAdapter({
    apiKey: env.LLM_API_KEY,
    baseUrl: env.LLM_BASE_URL,
    model: env.LLM_MODEL,
    embeddingModel: env.EMBEDDING_MODEL,
  });
export const getVoice = () =>
  createVoiceAdapter({
    apiKey: env.VOICE_API_KEY,
    assistantId: env.VOICE_ASSISTANT_ID,
    phoneNumberId: env.VOICE_PHONE_NUMBER_ID,
    baseUrl: env.VOICE_API_BASE_URL,
  });
export const getWhatsApp = () =>
  createWhatsAppAdapter({
    token: env.WHATSAPP_TOKEN,
    phoneId: env.WHATSAPP_PHONE_ID,
    twilioAccountSid: env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: env.TWILIO_AUTH_TOKEN,
    twilioWhatsAppFrom: env.TWILIO_WHATSAPP_FROM,
    twilioSmsFrom: env.TWILIO_SMS_FROM,
    statusCallbackUrl: publicApi ? `${publicApi}/api/webhooks/whatsapp` : undefined,
  });
export const getEmail = () =>
  createEmailAdapter({
    smtpHost: env.SMTP_HOST,
    smtpPort: env.SMTP_PORT,
    smtpUser: env.SMTP_USER,
    smtpPass: env.SMTP_PASS,
    brevoApiKey: env.BREVO_API_KEY,
    from: env.SMTP_FROM || env.EMAIL_FROM,
  });
export const getStorage = () =>
  createStorageAdapter({
    endpoint: env.S3_ENDPOINT,
    bucket: env.S3_BUCKET,
    accessKey: env.S3_ACCESS_KEY,
    secretKey: env.S3_SECRET_KEY,
    region: env.S3_REGION,
    publicUrl: env.S3_PUBLIC_URL,
    privateBucket: env.S3_PRIVATE_BUCKET,
  });

/** Checks and stores an uploaded file, and turns a refusal into a message for the person uploading. */
export async function storeUpload(input: { mimeType: string; base64Data: string; smallBase64?: string }, folder: StorageFolder) {
  try {
    return await getStorage().uploadBuffer({
      buffer: Buffer.from(input.base64Data, "base64"),
      small: input.smallBase64 ? Buffer.from(input.smallBase64, "base64") : undefined,
      mimeType: input.mimeType,
      folder,
    });
  } catch (err) {
    throw new AppError(400, "INVALID_UPLOAD", err instanceof Error ? err.message : "The upload failed.");
  }
}
