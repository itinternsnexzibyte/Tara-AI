export const ROLES = ["ADMIN", "MANAGER", "EXECUTIVE"] as const;
export type Role = (typeof ROLES)[number];

export const LEAD_STAGES = [
  "NEW",
  "AI_ENGAGED",
  "CONTACTED",
  "INTERESTED",
  "QUALIFIED",
  "VISIT_SCHEDULED",
  "VISIT_DONE",
  "NEGOTIATION",
  "CONVERTED",
  "LOST",
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  NEW: "New",
  AI_ENGAGED: "AI Engaged",
  CONTACTED: "Contacted",
  INTERESTED: "Interested",
  QUALIFIED: "Qualified",
  VISIT_SCHEDULED: "Site visit",
  VISIT_DONE: "Visit done",
  NEGOTIATION: "Negotiation",
  CONVERTED: "Converted",
  LOST: "Lost",
};

export const PROPERTY_TYPES = [
  "APARTMENT",
  "PLOT",
  "VILLA",
  "COMMERCIAL",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROJECT_STATUSES = [
  "READY",
  "ONGOING",
  "UPCOMING",
  "SOLD_OUT",
  "ARCHIVED",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const UNIT_STATUSES = [
  "AVAILABLE",
  "RESERVED",
  "BOOKED",
  "SOLD",
  "UNAVAILABLE",
] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const LEAD_SOURCES = [
  "WEBSITE",
  "META_ADS",
  "GOOGLE_ADS",
  "WHATSAPP",
  "IMPORT",
  "MANUAL",
  "REFERRAL",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const CHANNELS = ["WEB_CHAT", "WHATSAPP", "VOICE", "EMAIL"] as const;
export type Channel = (typeof CHANNELS)[number];

export const FOLLOW_UP_STATUSES = [
  "PENDING",
  "COMPLETED",
  "OVERDUE",
  "CANCELLED",
] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const SITE_VISIT_STATUSES = [
  "REQUESTED",
  "SCHEDULED",
  "CONFIRMED",
  "COMPLETED",
  "RESCHEDULED",
  "CANCELLED",
  "NO_SHOW",
] as const;
export type SiteVisitStatus = (typeof SITE_VISIT_STATUSES)[number];

export type LeadTemperature = "Hot" | "Warm" | "Cold";

export function getLeadTemperature(score: number): LeadTemperature {
  if (score >= 70) return "Hot";
  if (score >= 40) return "Warm";
  return "Cold";
}
