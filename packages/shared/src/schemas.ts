import { z } from "zod";
import {
  CHANNELS,
  FOLLOW_UP_STATUSES,
  HOLD_STATUSES,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STAGES,
  LOST_REASONS,
  PROJECT_STATUSES,
  PROPERTY_TYPES,
  ROLES,
  SITE_VISIT_STATUSES,
  STAFF_PORTALS,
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
  /** The staff login page in use. Only accounts that belong there may sign in. */
  portal: z.enum(STAFF_PORTALS).optional(),
});

export const publicEnquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z.string().trim().min(10, "Enter a valid mobile number").max(20),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")),
  projectId: z.string().optional(),
  /** The individual property the enquiry is about. */
  listingId: z.string().max(40).optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  configuration: z.string().trim().max(60).optional(),
  budgetMinPaise: z.number().int().nonnegative().optional(),
  budgetMaxPaise: z.number().int().nonnegative().optional(),
  budgetText: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  preferredVisitDate: z.string().trim().max(60).optional(),
  preferredContactTime: z.string().trim().max(60).optional(),
  message: z.string().trim().max(1000).optional(),
  source: z.enum(LEAD_SOURCES).default("WEBSITE"),
  campaign: z.string().trim().max(120).optional(),
  utmSource: z.string().trim().max(100).optional(),
  utmMedium: z.string().trim().max(100).optional(),
  utmCampaign: z.string().trim().max(100).optional(),
  landingPageId: z.string().trim().max(100).optional(),
  platformLeadId: z.string().trim().max(120).optional(),
  /** Asks for a call within five minutes, or when calling hours next begin. */
  callback: z.boolean().optional(),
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
  // 0 means not known yet: the website then shows "Price on request" and leaves out the size
  minPricePaise: z.number().int().nonnegative(),
  maxPricePaise: z.number().int().nonnegative(),
  minAreaSqft: z.number().int().nonnegative(),
  maxAreaSqft: z.number().int().nonnegative(),
  configurations: z.string().trim().max(120),
  brochureUrl: z.string().optional(),
  developer: z.string().trim().max(160).optional(),
  mapUrl: z.string().trim().max(500).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  totalAreaText: z.string().trim().max(120).optional(),
  images: z.array(z.string()).default([]),
  videos: z.array(z.string()).default([]),
  floorPlans: z.array(z.string()).default([]),
  connectivity: z.array(z.string()).default([]),
  approvedDocs: z.array(z.string()).default([]),
  approvalVerified: z.boolean().default(false),
  approvalVerifiedAt: z.string().datetime().optional(),
  heroTheme: z.enum(["lakeview", "greenfield", "courtyard", "orchard", "sunrise", "cedar"]).default("lakeview"),
});

export const updateProjectSchema = createProjectSchema.partial().omit({ slug: true });

export const createUnitSchema = z.object({
  projectId: z.string().min(1),
  number: z.string().trim().min(1).max(40),
  config: z.string().trim().min(1).max(60),
  floor: z.number().int().min(0).max(100).optional(),
  areaSqft: z.number().int().positive(),
  builtUpAreaSqft: z.number().int().positive().optional(),
  carpetAreaSqft: z.number().int().positive().optional(),
  pricePaise: z.number().int().positive(),
  facing: z.string().trim().max(40).optional(),
  floorPlanUrl: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
  status: z.enum(UNIT_STATUSES).default("AVAILABLE"),
});

export const updateUnitSchema = z.object({
  status: z.enum(UNIT_STATUSES).optional(),
  pricePaise: z.number().int().positive().optional(),
  config: z.string().trim().min(1).max(60).optional(),
  areaSqft: z.number().int().positive().optional(),
  floor: z.number().int().min(0).max(100).nullable().optional(),
  facing: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(500).optional(),
  expectedVersion: z.number().int().positive().optional(),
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
  campaignId: z.string().optional(),
  preferredContactTime: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(1000).optional(),
  consentGranted: z.boolean().default(false),
});

export const updateLeadSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  stage: z.enum(LEAD_STAGES).optional(),
  lostReason: z.enum(LOST_REASONS).nullable().optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  score: z.number().int().min(0).max(100).optional(),
  scoreReason: z.string().trim().max(300).optional(),
  ownerId: z.string().nullable().optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  configuration: z.string().trim().max(60).optional(),
  budgetText: z.string().trim().max(80).optional(),
  timeline: z.string().trim().max(80).optional(),
  financingNeed: z.string().trim().max(120).optional(),
  objections: z.string().trim().max(500).optional(),
  intentLevel: z.string().trim().max(60).optional(),
  nextAction: z.string().trim().max(240).optional(),
  followUpRequired: z.boolean().optional(),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
  dndRegistered: z.boolean().optional(),
  optedOut: z.boolean().optional(),
  archived: z.boolean().optional(),
  note: z.string().trim().max(1000).optional(),
  projectId: z.string().nullable().optional(),
  campaignId: z.string().nullable().optional(),
  preferredContactTime: z.string().trim().max(60).optional(),
  /** true hands scoring back to Tara after a staff correction. */
  resetScoreOverride: z.boolean().optional(),
});

export const leadImportRowSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(8),
  email: z.string().trim().optional(),
  preferredLocation: z.string().trim().optional(),
  configuration: z.string().trim().optional(),
  budgetText: z.string().trim().optional(),
  source: z.enum(LEAD_SOURCES).default("IMPORT"),
  timeline: z.string().trim().optional(),
  projectId: z.string().optional(),
  projectName: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const leadImportSchema = z.object({
  mode: z.enum(["preview", "commit"]),
  // Rows are checked one by one so a bad row is reported instead of failing the whole file
  rows: z.array(z.record(z.unknown())).min(1).max(2000),
  filename: z.string().trim().max(200).optional(),
  consentConfirmed: z.boolean().default(false),
});

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  projectId: z.string().optional(),
  /** The property page the visitor has open. */
  listingSlug: z.string().max(200).optional(),
  leadId: z.string().optional(),
  language: z.enum(["en", "te"]).optional(),
});

export const createFollowUpSchema = z.object({
  leadId: z.string().min(1),
  dueAt: z.string().datetime(),
  title: z.string().trim().min(2).max(200),
  channel: z.enum(CHANNELS).default("VOICE"),
  notes: z.string().trim().max(1000).optional(),
  priority: z.enum(LEAD_PRIORITIES).default("NORMAL"),
  ownerId: z.string().optional(),
});

export const updateFollowUpSchema = z.object({
  status: z.enum(FOLLOW_UP_STATUSES).optional(),
  outcome: z.string().trim().max(500).optional(),
  dueAt: z.string().datetime().optional(),
  ownerId: z.string().optional(),
  priority: z.enum(LEAD_PRIORITIES).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const createSiteVisitSchema = z.object({
  leadId: z.string().min(1),
  /** A project, an individual property, or both. */
  projectId: z.string().min(1).optional(),
  listingId: z.string().min(1).optional(),
  slotAt: z.string().datetime(),
  notes: z.string().trim().max(500).optional(),
  ownerId: z.string().optional(),
}).refine((v) => v.projectId || v.listingId, { message: "Choose a project or a property", path: ["projectId"] });

export const updateSiteVisitSchema = z.object({
  status: z.enum(SITE_VISIT_STATUSES).optional(),
  projectId: z.string().min(1).optional(),
  listingId: z.string().min(1).optional(),
  slotAt: z.string().datetime().optional(),
  outcome: z.string().trim().max(500).optional(),
  feedback: z.string().trim().max(500).optional(),
  ownerId: z.string().optional(),
  cancelReason: z.string().trim().max(300).optional(),
  customerRating: z.number().int().min(1).max(5).optional(),
  executiveRemarks: z.string().trim().max(500).optional(),
});

export const KNOWLEDGE_CATEGORIES = [
  "COMPANY", "PRICING", "APPROVALS", "AMENITIES", "LOCATION", "FAQ", "POLICY", "SITE_VISIT",
] as const;

export const createKnowledgeChunkSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(2).max(160),
  category: z.enum(KNOWLEDGE_CATEGORIES),
  text: z.string().trim().min(10).max(4000),
  sourceRef: z.string().trim().max(200).optional(),
  language: z.enum(["en", "te"]).default("en"),
});
export const updateKnowledgeChunkSchema = createKnowledgeChunkSchema.partial();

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
  OPENAI_API_KEY: z.string().optional().default(""),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  LLM_BASE_URL: z.string().optional().default("https://api.openai.com/v1"),
  LLM_MODEL: z.string().optional().default("gpt-4o-mini"),
  EMBEDDING_MODEL: z.string().optional().default("text-embedding-3-small"),
  WHATSAPP_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_ID: z.string().optional().default(""),
  WHATSAPP_APP_SECRET: z.string().optional().default(""),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(""),
  TWILIO_ACCOUNT_SID: z.string().optional().default(""),
  TWILIO_AUTH_TOKEN: z.string().optional().default(""),
  TWILIO_WHATSAPP_FROM: z.string().optional().default(""),
  TWILIO_CONTENT_SID: z.string().optional().default(""),
  TWILIO_SMS_FROM: z.string().optional().default(""),
  VOICE_API_KEY: z.string().optional().default(""),
  VOICE_API_BASE_URL: z.string().optional().default("https://api.vapi.ai"),
  VOICE_ASSISTANT_ID: z.string().optional().default(""),
  VOICE_PHONE_NUMBER_ID: z.string().optional().default(""),
  VOICE_WEBHOOK_SECRET: z.string().optional().default(""),
  META_APP_SECRET: z.string().optional().default(""),
  META_VERIFY_TOKEN: z.string().optional().default(""),
  META_PAGE_ACCESS_TOKEN: z.string().optional().default(""),
  GOOGLE_LEAD_WEBHOOK_KEY: z.string().optional().default(""),
  PORTAL_WEBHOOK_SECRET: z.string().optional().default(""),
  META_ADS_ACCESS_TOKEN: z.string().optional().default(""),
  META_AD_ACCOUNT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional().default(""),
  GOOGLE_ADS_CUSTOMER_ID: z.string().optional().default(""),
  GOOGLE_LEAD_FORM_KEY: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().optional().default(""),
  BREVO_API_KEY: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default(""),
  APOLLO_API_KEY: z.string().optional().default(""),
  S3_ENDPOINT: z.string().optional().default(""),
  S3_BUCKET: z.string().optional().default(""),
  S3_ACCESS_KEY: z.string().optional().default(""),
  S3_SECRET_KEY: z.string().optional().default(""),
  S3_REGION: z.string().optional().default("auto"),
  S3_PUBLIC_URL: z.string().optional().default(""),
  S3_PRIVATE_BUCKET: z.string().optional().default(""),
  /** Public origin of this API, used to check Twilio signatures. */
  PUBLIC_API_URL: z.string().optional().default(""),
  /** Public origin of the website, used in links sent to customers. */
  PUBLIC_WEB_URL: z.string().optional().default(""),
  BOOTSTRAP_ADMIN_EMAIL: z.string().optional().default(""),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().optional().default(""),
  SEED_DEMO_DATA: z.string().optional().default(""),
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

export const createLandingPageSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(3).max(180),
  subtitle: z.string().trim().max(400).optional(),
  projectId: z.string().min(1),
  campaignId: z.string().nullable().optional(),
  videoUrl: z.string().trim().max(500).optional(),
  images: z.array(z.string()).default([]),
  whatsappEnabled: z.boolean().default(true),
  active: z.boolean().default(true),
});

export const createHoldRequestSchema = z.object({
  unitId: z.string().min(1),
  projectId: z.string().min(1),
  leadId: z.string().optional(),
  requesterName: z.string().trim().min(2).max(120),
  requesterPhone: z.string().trim().min(10).max(20),
  notes: z.string().trim().max(500).optional(),
});

export const reviewHoldRequestSchema = z.object({
  status: z.enum(HOLD_STATUSES),
  reviewNote: z.string().trim().max(400).optional(),
  holdHours: z.number().int().min(1).max(168).default(24),
});

export const createShareLinkSchema = z.object({
  projectId: z.string().optional(),
  unitIds: z.array(z.string()).default([]),
  label: z.string().trim().max(120).optional(),
  expiresDays: z.number().int().min(1).max(30).default(7),
});

export const createSavedViewSchema = z.object({
  name: z.string().trim().min(2).max(80),
  entity: z.enum(["LEADS"]).default("LEADS"),
  filtersJson: z.string().min(2).max(4000),
});

export const updateLandingPageSchema = createLandingPageSchema.partial();

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2).max(160),
  channel: z.enum(LEAD_SOURCES),
  projectId: z.string().nullable().optional(),
  audience: z.string().trim().max(400).optional(),
  locationText: z.string().trim().max(200).optional(),
  budgetPaise: z.number().int().nonnegative().default(0),
  spendPaise: z.number().int().nonnegative().optional(),
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED"]).default("ACTIVE"),
  utmCampaign: z.string().trim().max(120).optional(),
  landingPageUrl: z.string().trim().max(500).optional(),
  externalCampaignId: z.string().trim().max(80).optional(),
  creatives: z.array(z.string().trim().max(500)).max(20).optional(),
  startsAt: dateOnly.nullable().optional(),
  endsAt: dateOnly.nullable().optional(),
});
export const updateCampaignSchema = createCampaignSchema.partial();

export const messageTemplateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  channel: z.enum(["WHATSAPP", "SMS", "EMAIL"]),
  language: z.enum(["en", "te"]).default("en"),
  purpose: z.enum(["GENERAL", "FOLLOW_UP", "VISIT_REMINDER"]).default("GENERAL"),
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().min(5).max(1600),
  providerTemplateId: z.string().trim().max(120).optional(),
});

/** Placeholders that templates may use. */
export const TEMPLATE_VARIABLES = ["name", "project", "location", "configuration", "visit_time", "executive"] as const;
export function renderTemplate(body: string, vars: Partial<Record<(typeof TEMPLATE_VARIABLES)[number], string>>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key: string) => vars[key as (typeof TEMPLATE_VARIABLES)[number]] ?? "");
}

export const marketingAssetSchema = z.object({
  title: z.string().trim().min(2).max(160),
  type: z.enum(["VIDEO", "IMAGE", "COPY"]),
  url: z.string().trim().url().max(500).optional(),
  content: z.string().trim().max(4000).optional(),
  language: z.enum(["en", "te"]).default("en"),
  projectId: z.string().nullable().optional(),
  campaignId: z.string().nullable().optional(),
});
