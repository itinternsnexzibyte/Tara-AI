import { z } from "zod";
import {
  CHANNELS,
  FOLLOW_UP_STATUSES,
  LEAD_SOURCES,
  LEAD_STAGES,
  PROJECT_STATUSES,
  PROPERTY_TYPES,
  ROLES,
  SITE_VISIT_STATUSES,
  UNIT_STATUSES,
} from "./constants.js";

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  fields: z.record(z.string()).optional(),
});
export type ApiErrorPayload = z.infer<typeof apiErrorSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const publicEnquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z.string().trim().min(10, "Enter a valid mobile number").max(20),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  projectId: z.string().optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  configuration: z.string().trim().max(60).optional(),
  budgetMinPaise: z.number().int().nonnegative().optional(),
  budgetMaxPaise: z.number().int().nonnegative().optional(),
  budgetText: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  preferredVisitDate: z.string().trim().max(60).optional(),
  message: z.string().trim().max(1000).optional(),
  source: z.enum(LEAD_SOURCES).default("WEBSITE"),
  campaign: z.string().trim().max(120).optional(),
  utmSource: z.string().trim().max(100).optional(),
  utmMedium: z.string().trim().max(100).optional(),
  utmCampaign: z.string().trim().max(100).optional(),
  consentGranted: z.literal(true, {
    errorMap: () => ({ message: "Please confirm communication consent to continue" }),
  }),
  language: z.enum(["en", "te"]).default("en"),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/),
  locationName: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80).default("Hyderabad"),
  address: z.string().trim().min(4).max(300),
  propertyType: z.enum(PROPERTY_TYPES),
  status: z.enum(PROJECT_STATUSES).default("ONGOING"),
  approvals: z.string().trim().max(200),
  description: z.string().trim().min(10).max(2000),
  highlights: z.array(z.string()).default([]),
  amenities: z.array(z.string()).default([]),
  minPricePaise: z.number().int().positive(),
  maxPricePaise: z.number().int().positive(),
  minAreaSqft: z.number().int().positive(),
  maxAreaSqft: z.number().int().positive(),
  configurations: z.string().trim().max(120),
  brochureUrl: z.string().optional(),
  heroTheme: z.enum(["lakeview", "greenfield", "courtyard", "orchard", "sunrise", "cedar"]).default("lakeview"),
});

export const createUnitSchema = z.object({
  projectId: z.string().min(1),
  number: z.string().trim().min(1).max(40),
  config: z.string().trim().min(1).max(60),
  floor: z.number().int().min(0).max(100).optional(),
  areaSqft: z.number().int().positive(),
  pricePaise: z.number().int().positive(),
  facing: z.string().trim().max(40).optional(),
  status: z.enum(UNIT_STATUSES).default("AVAILABLE"),
});

export const updateUnitSchema = z.object({
  status: z.enum(UNIT_STATUSES).optional(),
  pricePaise: z.number().int().positive().optional(),
  config: z.string().trim().min(1).max(60).optional(),
});

export const createLeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().optional().or(z.literal("")),
  source: z.enum(LEAD_SOURCES).default("MANUAL"),
  projectId: z.string().optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  configuration: z.string().trim().max(60).optional(),
  budgetText: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  ownerId: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
  consentGranted: z.boolean().default(true),
});

export const updateLeadSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  stage: z.enum(LEAD_STAGES).optional(),
  score: z.number().int().min(0).max(100).optional(),
  ownerId: z.string().nullable().optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  configuration: z.string().trim().max(60).optional(),
  budgetText: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  optedOut: z.boolean().optional(),
  note: z.string().trim().max(1000).optional(),
});

export const leadImportRowSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(8),
  email: z.string().trim().optional(),
  preferredLocation: z.string().trim().optional(),
  configuration: z.string().trim().optional(),
  budgetText: z.string().trim().optional(),
  source: z.enum(LEAD_SOURCES).default("IMPORT"),
  projectId: z.string().optional(),
});

export const leadImportSchema = z.object({
  mode: z.enum(["preview", "commit"]),
  rows: z.array(leadImportRowSchema).min(1).max(500),
});

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  projectId: z.string().optional(),
  leadId: z.string().optional(),
  language: z.enum(["en", "te"]).optional(),
});

export const createFollowUpSchema = z.object({
  leadId: z.string().min(1),
  dueAt: z.string().datetime(),
  title: z.string().trim().min(2).max(200),
  channel: z.enum(CHANNELS).default("VOICE"),
  notes: z.string().trim().max(1000).optional(),
});

export const updateFollowUpSchema = z.object({
  status: z.enum(FOLLOW_UP_STATUSES).optional(),
  outcome: z.string().trim().max(500).optional(),
  dueAt: z.string().datetime().optional(),
});

export const createSiteVisitSchema = z.object({
  leadId: z.string().min(1),
  projectId: z.string().min(1),
  slotAt: z.string().datetime(),
  notes: z.string().trim().max(500).optional(),
});

export const updateSiteVisitSchema = z.object({
  status: z.enum(SITE_VISIT_STATUSES).optional(),
  slotAt: z.string().datetime().optional(),
  outcome: z.string().trim().max(500).optional(),
  feedback: z.string().trim().max(500).optional(),
});

export const createKnowledgeChunkSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  category: z.enum(["PRICING", "APPROVALS", "AMENITIES", "LOCATION", "FAQ", "POLICY"]),
  text: z.string().trim().min(10).max(4000),
});

export const queueCallSchema = z.object({
  leadId: z.string().min(1),
  language: z.enum(["en", "te"]).default("en"),
});

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default("file:./dev.db"),
  REDIS_URL: z.string().optional().default(""),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  JWT_ACCESS_SECRET: z.string().min(16).default("tara-dev-access-secret-key-change-in-prod"),
  JWT_REFRESH_SECRET: z.string().min(16).default("tara-dev-refresh-secret-key-change-in-prod"),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_BASE_URL: z.string().optional().default("https://api.openai.com/v1"),
  LLM_MODEL: z.string().optional().default("gpt-4o-mini"),
  EMBEDDING_MODEL: z.string().optional().default("text-embedding-3-small"),
  WHATSAPP_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_ID: z.string().optional().default(""),
  WHATSAPP_APP_SECRET: z.string().optional().default(""),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default("tara-verify-token"),
  TWILIO_ACCOUNT_SID: z.string().optional().default(""),
  TWILIO_AUTH_TOKEN: z.string().optional().default(""),
  TWILIO_WHATSAPP_FROM: z.string().optional().default(""),
  TWILIO_CONTENT_SID: z.string().optional().default(""),
  VOICE_API_KEY: z.string().optional().default(""),
  VOICE_WEBHOOK_SECRET: z.string().optional().default(""),
  META_APP_SECRET: z.string().optional().default(""),
  META_VERIFY_TOKEN: z.string().optional().default("tara-meta-verify"),
  S3_ENDPOINT: z.string().optional().default(""),
  S3_BUCKET: z.string().optional().default(""),
  S3_ACCESS_KEY: z.string().optional().default(""),
  S3_SECRET_KEY: z.string().optional().default(""),
});

export type EnvConfig = z.infer<typeof envSchema>;
export const roleSchema = z.enum(ROLES);

export const dashboardFilterSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  projectId: z.string().optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  ownerId: z.string().optional(),
  granularity: z.enum(["weekly", "monthly"]).default("weekly"),
});

export type DashboardFilters = z.infer<typeof dashboardFilterSchema>;
