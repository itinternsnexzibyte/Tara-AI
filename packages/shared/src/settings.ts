import { z } from "zod";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

export const followUpStepSchema = z.object({
  day: z.number().int().min(1).max(90),
  channel: z.enum(["WHATSAPP", "VOICE", "EMAIL"]),
});

export const SETTING_SCHEMAS = {
  followUps: z.object({
    enabled: z.boolean().default(true),
    /** Off by default: follow-ups become staff tasks until someone turns sending on. */
    autoSend: z.boolean().default(false),
    steps: z.array(followUpStepSchema).min(1).max(10).default([
      { day: 1, channel: "WHATSAPP" },
      { day: 2, channel: "VOICE" },
      { day: 4, channel: "WHATSAPP" },
      { day: 7, channel: "VOICE" },
    ]),
    sendTime: hhmm.default("10:30"),
    maxAttempts: z.number().int().min(1).max(5).default(3),
    retryMinutes: z.number().int().min(15).max(1440).default(120),
  }),
  visits: z.object({
    reminderHours: z.number().int().min(1).max(72).default(24),
    sendCustomerReminders: z.boolean().default(false),
  }),
  duplicates: z.object({
    /** An exact phone + project match is always merged; this controls phone matches on another project. */
    samePhone: z.enum(["REVIEW", "MERGE", "ALLOW"]).default("REVIEW"),
    sameEmail: z.enum(["REVIEW", "ALLOW"]).default("REVIEW"),
  }),
  scoring: z
    .object({
      budget: z.number().int().min(0).max(100).default(30),
      locationAndType: z.number().int().min(0).max(100).default(20),
      timeline: z.number().int().min(0).max(100).default(30),
      visit: z.number().int().min(0).max(100).default(20),
      engagement: z.number().int().min(0).max(100).default(0),
    })
    .refine((v) => v.budget + v.locationAndType + v.timeline + v.visit + v.engagement === 100, {
      message: "Weights must add up to 100",
      path: ["budget"],
    }),
  intake: z.object({
    /** Only turn on when the ad or portal form itself shows contact-consent wording. */
    platformFormsIncludeConsent: z.boolean().default(false),
    whatsappAutoReply: z.boolean().default(false),
  }),
  /** The form visitors fill in before they can use the website. */
  welcome: z.object({
    enabled: z.boolean().default(true),
    headline: z.string().trim().min(2).max(160).default("The Hyderabad Properties"),
    note: z.string().trim().max(200).default(""),
  }),
  retention: z.object({
    lostLeadMonths: z.number().int().min(1).max(120).default(24),
  }),
} as const;

export type SettingKey = keyof typeof SETTING_SCHEMAS;
export type Settings = { [K in SettingKey]: z.infer<(typeof SETTING_SCHEMAS)[K]> };
export const SETTING_KEYS = Object.keys(SETTING_SCHEMAS) as SettingKey[];

export function parseSetting<K extends SettingKey>(key: K, value: unknown): Settings[K] {
  return SETTING_SCHEMAS[key].parse(value ?? {}) as Settings[K];
}
