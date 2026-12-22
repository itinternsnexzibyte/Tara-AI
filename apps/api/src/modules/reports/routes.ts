import { Router } from "express";
import { prisma } from "@tara/db";
import { EXECUTIVE_ROLES, LOST_REASON_LABELS, type LostReason } from "@tara/shared";
import { writeCsv, writeXlsx, type Cell } from "../../lib/office.js";
import type { AuthUser } from "../../middleware/auth.js";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { buildLeadAccessWhere, getManagerTeamIds, isAdminRole } from "../access/scope.js";
import { istDay } from "../leads/service.js";

const QUALIFIED = ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"];
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : null);

async function performance(user: AuthUser, from?: string, to?: string) {
  const range = { gte: istDay(from), lte: istDay(to, true) };
  const team = isAdminRole(user.role) ? null : await getManagerTeamIds(user.id);
  const [leads, visits, sales, calls, executives, projects] = await Promise.all([
    prisma.lead.findMany({ where: { AND: [await buildLeadAccessWhere(user), { createdAt: range }] } }),
    prisma.siteVisit.findMany({ where: { slotAt: range, ...(team ? { ownerId: { in: team } } : {}) } }),
    prisma.sale.findMany({ where: { closedAt: range, status: { not: "CANCELLED" }, ...(team ? { executiveId: { in: team } } : {}) } }),
    prisma.call.findMany({ where: { createdAt: range, ...(team ? { lead: { ownerId: { in: team } } } : {}) }, select: { status: true, durationSec: true } }),
    prisma.user.findMany({ where: { role: { in: [...EXECUTIVE_ROLES] }, active: true, ...(team ? { id: { in: team } } : {}) }, orderBy: { name: "asc" } }),
    prisma.project.findMany({ select: { id: true, name: true } }),
  ]);
  const group = (key: (l: (typeof leads)[number]) => string) => {
    const rows = new Map<string, typeof leads>();
    for (const l of leads) rows.set(key(l), [...(rows.get(key(l)) ?? []), l]);
    return rows;
  };
  const summarise = (own: typeof leads) => {
    const ids = new Set(own.map((l) => l.id));
    const won = sales.filter((s) => ids.has(s.leadId));
    const qualified = own.filter((l) => QUALIFIED.includes(l.stage)).length;
    return { leads: own.length, qualified, qualifiedRate: pct(qualified, own.length), sales: won.length, conversionRate: pct(won.length, own.length), revenuePaise: won.reduce((n, s) => n + s.amountPaise, 0) };
  };
  return {
    totals: {
      ...summarise(leads),
      sales: sales.length,
      revenuePaise: sales.reduce((n, s) => n + s.amountPaise, 0),
      visitsCompleted: visits.filter((v) => v.status === "COMPLETED").length,
      visitsNoShow: visits.filter((v) => v.status === "NO_SHOW").length,
      callsAnswered: calls.filter((c) => c.status === "COMPLETED").length,
      callsTotal: calls.length,
    },
    executives: executives.map((u) => {
      const own = leads.filter((l) => l.ownerId === u.id);
      const done = visits.filter((v) => v.ownerId === u.id && v.status === "COMPLETED");
      const won = sales.filter((s) => s.executiveId === u.id);
      const ratings = done.map((v) => v.customerRating).filter((r): r is number => r !== null);
      return {
        id: u.id,
        name: u.name,
        leads: own.length,
        qualified: own.filter((l) => QUALIFIED.includes(l.stage)).length,
        visitsCompleted: done.length,
        sales: won.length,
        revenuePaise: won.reduce((n, s) => n + s.amountPaise, 0),
        averageRating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
        monthlyVisitTarget: u.monthlyVisitTarget,
        monthlySalesTarget: u.monthlySalesTarget,
      };
    }),
    projects: [...group((l) => l.projectId ?? "")].map(([id, own]) => ({ id, name: projects.find((p) => p.id === id)?.name ?? "No project chosen", ...summarise(own) })).sort((a, b) => b.leads - a.leads),
    sources: [...group((l) => l.source)].map(([source, own]) => ({ source, ...summarise(own) })).sort((a, b) => b.leads - a.leads),
    lostReasons: [...group((l) => (l.stage === "LOST" ? l.lostReason ?? "OTHER" : ""))]
      .filter(([k]) => k)
      .map(([reason, own]) => ({ reason, label: LOST_REASON_LABELS[reason as LostReason] ?? reason, count: own.length }))
      .sort((a, b) => b.count - a.count),
  };
}

export const reportsRouter = Router();

reportsRouter.get("/reports/performance", requireAuth, requirePermission("reports.view"), asyncHandler(async (req, res) => {
  const { from, to, format } = req.query as { from?: string; to?: string; format?: string };
  const data = await performance(req.user!, from, to);
  if (format !== "csv" && format !== "xlsx") {
    res.json(data);
    return;
  }
  const rows: Cell[][] = [
    ["Executive", "Leads", "Qualified", "Visits completed", "Sales", "Revenue (INR)", "Average rating"],
    ...data.executives.map((e) => [e.name, e.leads, e.qualified, e.visitsCompleted, e.sales, e.revenuePaise / 100, e.averageRating]),
  ];
  if (format === "xlsx") res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").attachment("performance.xlsx").send(writeXlsx(rows, "Performance"));
  else res.type("text/csv").attachment("performance.csv").send(writeCsv(rows));
}));
