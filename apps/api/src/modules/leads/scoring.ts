import { prisma } from "@tara/db";
import { calculateLeadScore, isBuyingWithin3Months, parseBudgetRange, type ScoreBreakdown } from "@tara/shared";
import { getSetting } from "../settings/service.js";

export interface ScoreInput {
  projectId?: string | null;
  budgetText?: string | null;
  budgetMinPaise?: number | null;
  budgetMaxPaise?: number | null;
  preferredLocation?: string | null;
  propertyType?: string | null;
  configuration?: string | null;
  timeline?: string | null;
  visitRequested?: boolean;
  engaged?: boolean;
}

/** Scores a lead against real inventory: a budget only counts when a live project falls within it. */
export async function scoreLead(input: ScoreInput): Promise<ScoreBreakdown> {
  const parsed = parseBudgetRange(input.budgetText);
  const min = input.budgetMinPaise ?? parsed.min ?? 0;
  const max = input.budgetMaxPaise ?? parsed.max ?? 0;
  const projects = await prisma.project.findMany({
    where: input.projectId ? { id: input.projectId } : { status: { notIn: ["ARCHIVED", "SOLD_OUT"] } },
    select: { minPricePaise: true, maxPricePaise: true, propertyType: true, configurations: true, location: { select: { name: true } } },
  });
  const cfg = (input.configuration ?? "").toLowerCase();
  const place = (input.preferredLocation ?? "").toLowerCase();

  const typeOk = (p: (typeof projects)[number]) =>
    input.propertyType
      ? p.propertyType === input.propertyType
      : cfg.includes("plot")
        ? p.propertyType === "PLOT"
        : cfg.includes("villa")
          ? p.propertyType === "VILLA"
          : cfg.includes("bhk")
            ? p.configurations.includes(/\d/.exec(cfg)?.[0] ?? "")
            : true;
  const placeOk = (p: (typeof projects)[number]) => !place || place.includes(p.location.name.toLowerCase());
  const saidWhatTheyWant = Boolean(place || cfg || input.propertyType || input.projectId);
  const matching = projects.filter((p) => typeOk(p) && placeOk(p));

  return calculateLeadScore(
    {
      // 10% stretch above the stated budget is normal in negotiation
      budgetFit: max > 0 && (matching.length > 0 ? matching : projects).some((p) => p.minPricePaise > 0 && p.minPricePaise <= max * 1.1 && p.maxPricePaise >= min * 0.9),
      locationAndTypeMatch: saidWhatTheyWant && matching.length > 0,
      buyingWithin3Months: isBuyingWithin3Months(input.timeline),
      visitRequested: input.visitRequested,
      engaged: input.engaged,
    },
    await getSetting("scoring")
  );
}
