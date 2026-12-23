import type { Role } from "./constants.js";

/** Every permission the API checks. Labels are shown in the Settings permission editor. */
export const PERMISSIONS = {
  "dashboard.business": "View business-wide dashboard",
  "dashboard.team": "View team dashboard",
  "leads.view": "View leads in own scope",
  "leads.create": "Add leads",
  "leads.edit": "Edit leads and pipeline stage",
  "leads.assign": "Assign and reassign leads",
  "leads.import": "Import leads from CSV or Excel",
  "leads.export": "Export leads and reports",
  "leads.merge": "Review and merge duplicate leads",
  "conversations.view": "Read conversations",
  "conversations.reply": "Take over and reply to customers",
  "calls.view": "View calls",
  "calls.place": "Place AI calls",
  "followups.manage": "Manage follow-ups",
  "visits.manage": "Manage site visits",
  "projects.view": "View project administration",
  "projects.manage": "Create, edit and archive projects and units",
  "listings.view": "View listings, drafts included",
  "listings.manage": "Create, edit and publish listings",
  "submissions.review": "Review properties sent in by owners",
  "articles.manage": "Write and publish news and insights",
  "holds.view": "View unit holds",
  "holds.manage": "Approve and release unit holds",
  "sales.view": "View sales",
  "sales.record": "Record sales",
  "sales.cancel": "Cancel sales",
  "campaigns.view": "View campaigns and marketing analytics",
  "campaigns.manage": "Manage campaigns, landing pages and assets",
  "templates.manage": "Create and approve message templates",
  "knowledge.view": "View Tara's knowledge",
  "knowledge.manage": "Write and edit Tara's knowledge",
  "knowledge.approve": "Approve knowledge before Tara uses it",
  "ai.configure": "Configure Tara and run evaluations",
  "reports.view": "View reports",
  "users.view": "View staff accounts",
  "users.manage": "Create and edit staff accounts",
  "roles.manage": "Change role permissions",
  "settings.manage": "Change automation and CRM settings",
  "integrations.view": "View integration status",
  "integrations.manage": "Test integrations and replay webhooks",
  "audit.view": "View the audit log",
  "privacy.manage": "Export or erase customer data",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

const EXEC_BASE: Permission[] = [
  "leads.view", "leads.create", "leads.edit", "conversations.view", "conversations.reply", "calls.view",
  "followups.manage", "visits.manage", "sales.view", "sales.record", "knowledge.view", "holds.view",
];

/** Roles whose permissions can never be reduced, so nobody can lock everyone out. */
export const LOCKED_ROLES: readonly Role[] = ["SUPER_ADMIN", "ADMIN"];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSION_KEYS,
  ADMIN: PERMISSION_KEYS,
  BUSINESS_OWNER: PERMISSION_KEYS.filter(
    (p) => !["roles.manage", "users.manage", "settings.manage", "privacy.manage", "integrations.manage"].includes(p)
  ),
  MANAGER: [
    ...EXEC_BASE, "dashboard.team", "calls.place", "leads.assign", "leads.import", "leads.export", "leads.merge",
    "projects.view", "projects.manage", "listings.view", "listings.manage", "submissions.review", "articles.manage",
    "holds.manage", "sales.cancel", "campaigns.view", "campaigns.manage",
    "templates.manage", "knowledge.manage", "knowledge.approve", "ai.configure", "reports.view", "users.view",
    "integrations.view",
  ],
  MARKETING_MANAGER: [
    "dashboard.team", "leads.view", "campaigns.view", "campaigns.manage", "templates.manage", "projects.view",
    "listings.view", "articles.manage",
    "knowledge.view", "knowledge.manage", "reports.view", "integrations.view",
  ],
  INSIDE_SALES_EXECUTIVE: [...EXEC_BASE, "calls.place"],
  FIELD_SALES_EXECUTIVE: EXEC_BASE,
  EXECUTIVE: [...EXEC_BASE, "calls.place"],
  SUPPORT_ADMIN: [
    "leads.view", "leads.edit", "conversations.view", "conversations.reply", "calls.view", "followups.manage",
    "visits.manage", "projects.view", "listings.view", "holds.view", "knowledge.view", "users.view", "integrations.view",
    "integrations.manage", "audit.view", "privacy.manage", "dashboard.business",
  ],
  CUSTOMER: [],
};

export function resolvePermissions(
  role: Role,
  overrides: Array<{ permission: string; allowed: boolean }> = []
): Permission[] {
  const granted = new Set<Permission>(DEFAULT_ROLE_PERMISSIONS[role] ?? []);
  if (role === "CUSTOMER" || LOCKED_ROLES.includes(role)) return [...granted];
  for (const o of overrides) {
    if (!(o.permission in PERMISSIONS)) continue;
    if (o.allowed) granted.add(o.permission as Permission);
    else granted.delete(o.permission as Permission);
  }
  return [...granted];
}
