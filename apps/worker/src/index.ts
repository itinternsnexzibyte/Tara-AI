import { Worker } from "bullmq";
import IORedis from "ioredis";
import pino from "pino";
import { createVoiceAdapter, createWhatsAppAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import { envSchema, maskPhone } from "@tara/shared";

const logger = pino({ name: "tara-worker" });
const env = envSchema.parse(process.env);

async function start() {
  if (!env.REDIS_URL) {
    logger.info(
      "REDIS_URL not configured — worker running in standby mode. Start Redis via docker compose up to activate BullMQ queues."
    );
    // Keep process alive gently in dev without burning CPU
    setInterval(() => {
      logger.debug("Worker standby heartbeat");
    }, 60_000);
    return;
  }

  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const voice = createVoiceAdapter({
    apiKey: env.VOICE_API_KEY,
    assistantId: env.VOICE_ASSISTANT_ID,
    phoneNumberId: env.VOICE_PHONE_NUMBER_ID,
  });
  const whatsapp = createWhatsAppAdapter({
    token: env.WHATSAPP_TOKEN,
    phoneId: env.WHATSAPP_PHONE_ID,
    twilioAccountSid: env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: env.TWILIO_AUTH_TOKEN,
    twilioWhatsAppFrom: env.TWILIO_WHATSAPP_FROM,
  });

  /** A lead may be contacted only with current consent for the channel, and never when opted out or on DND. */
  async function contactable(leadId: string, channel: "VOICE" | "WHATSAPP") {
    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead || lead.optedOut || lead.dndRegistered || lead.archivedAt) return null;
    const consent = await prisma.consent.findFirst({
      where: { leadId, channel: { in: [channel, "ALL"] } },
      orderBy: { createdAt: "desc" },
    });
    return consent?.granted ? lead : null;
  }

  const callWorker = new Worker(
    "tara-calls",
    async (job) => {
      const { leadId, language = "en" } = job.data as { leadId: string; language?: "en" | "te" };
      const lead = await contactable(leadId, "VOICE");
      if (!lead) {
        logger.info({ leadId }, "Skipping call: opted out, on DND or no consent");
        return { skipped: true };
      }
      const res = await voice.initiateCall({
        toE164: lead.phone,
        leadId: lead.id,
        language,
        contextSummary: lead.aiSummary || "Property enquiry",
      });
      logger.info({ leadId, phone: maskPhone(lead.phone), status: res.status }, "Processed call job");
      return res;
    },
    { connection }
  );

  const followUpWorker = new Worker(
    "tara-followups",
    async (job) => {
      const { leadId, message } = job.data as { leadId: string; message: string };
      const lead = await contactable(leadId, "WHATSAPP");
      if (!lead) return { skipped: true };
      const res = await whatsapp.sendText(lead.phone, message);
      logger.info({ leadId, status: res.status }, "Processed follow-up job");
      return res;
    },
    { connection }
  );

  callWorker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "Call job failed"));
  followUpWorker.on("failed", (job, err) =>
    logger.error({ jobId: job?.id, err }, "Follow-up job failed")
  );
  logger.info("Tara BullMQ workers connected to Redis");
}

start().catch((err) => {
  logger.error({ err }, "Worker failed to start");
  process.exit(1);
});
