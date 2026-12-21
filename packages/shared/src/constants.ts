export const ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "BUSINESS_OWNER",
  "MANAGER",
  "MARKETING_MANAGER",
  "INSIDE_SALES_EXECUTIVE",
  "FIELD_SALES_EXECUTIVE",
  "EXECUTIVE",
  "SUPPORT_ADMIN",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  BUSINESS_OWNER: "Business Owner",
  MANAGER: "Sales Manager",
  MARKETING_MANAGER: "Marketing Manager",
  INSIDE_SALES_EXECUTIVE: "Inside Sales Executive",
  FIELD_SALES_EXECUTIVE: "Field Sales Executive",
  EXECUTIVE: "Sales Executive",
  SUPPORT_ADMIN: "Support Administrator",
};

export const ADMIN_ROLES: readonly Role[] = ["SUPER_ADMIN", "ADMIN", "BUSINESS_OWNER", "SUPPORT_ADMIN"];
export const MANAGER_ROLES: readonly Role[] = ["MANAGER", "MARKETING_MANAGER"];
export const EXECUTIVE_ROLES: readonly Role[] = [
  "EXECUTIVE",
  "INSIDE_SALES_EXECUTIVE",
  "FIELD_SALES_EXECUTIVE",
];

export const LEAD_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const LOST_REASONS = [
  "BUDGET_MISMATCH",
  "LOCATION_NOT_PREFERRED",
  "BOUGHT_COMPETITOR",
  "POSTPONED_PLANS",
  "UNREACHABLE",
  "INVALID_NUMBER",
  "APPROVAL_CONCERNS",
  "OTHER",
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  BUDGET_MISMATCH: "Budget mismatch",
  LOCATION_NOT_PREFERRED: "Location not preferred",
  BOUGHT_COMPETITOR: "Bought with competitor",
  POSTPONED_PLANS: "Postponed plans",
  UNREACHABLE: "Unreachable",
  INVALID_NUMBER: "Invalid number",
  APPROVAL_CONCERNS: "Approval concerns",
  OTHER: "Other",
};

export const HOLD_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
  "RELEASED",
] as const;
export type HoldStatus = (typeof HOLD_STATUSES)[number];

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
  "GATED_COMMUNITY",
  "INDEPENDENT_HOUSE",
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
  "LANDING_PAGE",
  "META_ADS",
  "GOOGLE_ADS",
  "PROPERTY_PORTAL",
  "ORGANIC_SOCIAL",
  "QR_CODE",
  "WHATSAPP",
  "IMPORT",
  "MANUAL",
  "REFERRAL",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const CHANNELS = ["WEB_CHAT", "WHATSAPP", "SMS", "VOICE", "EMAIL"] as const;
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

export type LeadTemperature = "Hot" | "Warm" | "Cold" | "Invalid";

export function getLeadTemperature(score: number, optedOut?: boolean): LeadTemperature {
  if (optedOut || score < 0) return "Invalid";
  if (score >= 70) return "Hot";
  if (score >= 40) return "Warm";
  return "Cold";
}

export function calculateEmiInr(principalInr: number, annualRatePct: number, years: number): number {
  if (principalInr <= 0 || years <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  const n = years * 12;
  if (r <= 0) return Math.round(principalInr / n);
  const factor = Math.pow(1 + r, n);
  return Math.round((principalInr * r * factor) / (factor - 1));
}
