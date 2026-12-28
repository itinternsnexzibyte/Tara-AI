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
  "CUSTOMER",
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
  CUSTOMER: "Website customer",
};

/** Roles that may open the CRM. CUSTOMER accounts are created by public sign-up and see the website only. */
export const STAFF_ROLES = ROLES.filter((r) => r !== "CUSTOMER");
export function isStaffRole(role: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

export const ADMIN_ROLES: readonly Role[] = ["SUPER_ADMIN", "ADMIN", "BUSINESS_OWNER", "SUPPORT_ADMIN"];
export const MANAGER_ROLES: readonly Role[] = ["MANAGER", "MARKETING_MANAGER"];
export const EXECUTIVE_ROLES: readonly Role[] = [
  "EXECUTIVE",
  "INSIDE_SALES_EXECUTIVE",
  "FIELD_SALES_EXECUTIVE",
];

/** Each group of staff has its own login page, at /crm/login/<key>. */
export const STAFF_PORTALS = ["admin", "manager", "executive"] as const;
export type StaffPortal = (typeof STAFF_PORTALS)[number];
export const PORTAL_LABELS: Record<StaffPortal, string> = { admin: "Admin", manager: "Manager", executive: "Sales Executive" };

/** The login a role belongs to, or null for website customers. */
export function staffPortalFor(role: Role): StaffPortal | null {
  if (!isStaffRole(role)) return null;
  if (ADMIN_ROLES.includes(role)) return "admin";
  return MANAGER_ROLES.includes(role) ? "manager" : "executive";
}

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
  "FOLLOW_UP_PENDING",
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
  FOLLOW_UP_PENDING: "Follow-up pending",
  INTERESTED: "Interested",
  QUALIFIED: "Qualified",
  VISIT_SCHEDULED: "Site visit",
  VISIT_DONE: "Visit done",
  NEGOTIATION: "Negotiation",
  CONVERTED: "Converted",
  LOST: "Lost",
};

/** Automation may only move a lead forward, and never reopens a closed one. */
export function advanceStage(current: string, target: LeadStage): LeadStage {
  if (current === "CONVERTED" || current === "LOST") return current;
  const from = LEAD_STAGES.indexOf(current as LeadStage);
  return LEAD_STAGES.indexOf(target) > from ? target : (current as LeadStage);
}

export const PROPERTY_TYPES = [
  "APARTMENT",
  "PLOT",
  "VILLA",
  "GATED_COMMUNITY",
  "INDEPENDENT_HOUSE",
  "COMMERCIAL",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const LISTING_PURPOSES = ["SALE", "RENT"] as const;
export const LISTING_STATUSES = ["DRAFT", "PUBLISHED", "SOLD", "RENTED", "ARCHIVED"] as const;
export const PRICE_UNITS = ["TOTAL", "PER_SQYD", "PER_SQFT", "PER_MONTH"] as const;
export const AREA_UNITS = ["SQFT", "SQYD", "ACRE"] as const;
export const FURNISHINGS = ["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"] as const;
export const POSSESSIONS = ["READY", "UNDER_CONSTRUCTION"] as const;
export const FACINGS = [
  "NORTH", "SOUTH", "EAST", "WEST", "NORTH_EAST", "NORTH_WEST", "SOUTH_EAST", "SOUTH_WEST",
] as const;
export const LISTING_SORTS = ["relevance", "newest", "price_asc", "price_desc", "area_desc"] as const;

/** How many listings can be compared side by side, and how many can be saved. */
export const MAX_COMPARE = 4;
export const MAX_FAVOURITES = 60;

export const PROJECT_STATUSES = [
  "READY",
  "ONGOING",
  "UPCOMING",
  "RESALE",
  "SOLD_OUT",
  "ARCHIVED",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
/** How the website names each status. */
export const PROJECT_STATUS_LABELS: Record<string, string> = {
  READY: "Ready to move",
  ONGOING: "Under construction",
  UPCOMING: "New launch",
  RESALE: "Resale",
  SOLD_OUT: "Sold out",
  ARCHIVED: "Archived",
};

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
  "PHONE_CALL",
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

const thresholds = { hot: 70, warm: 40 };

/** Hot and Warm cut-offs are configurable in Tara's settings; API and web both load them at start. */
export function setTemperatureThresholds(hot: number, warm: number): void {
  thresholds.hot = hot;
  thresholds.warm = warm;
}
export function getTemperatureThresholds(): { hot: number; warm: number } {
  return { ...thresholds };
}

export function getLeadTemperature(score: number, optedOut?: boolean): LeadTemperature {
  if (optedOut || score < 0) return "Invalid";
  if (score >= thresholds.hot) return "Hot";
  if (score >= thresholds.warm) return "Warm";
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
