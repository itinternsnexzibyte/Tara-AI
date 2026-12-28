import { Router } from "express";
import { z } from "zod";
import { prisma } from "@tara/db";
import { formatAreaRange, formatPriceInr, formatPriceRange, listingSeo } from "@tara/shared";
import { env } from "../../config.js";
import { getEmail, getLlm, getVoice, publicWebUrl } from "../../lib/providers.js";
import { requireAuth } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { requirePermission } from "../access/permissions.js";
import { assertCanAccessLead } from "../access/scope.js";
import { campaignMetrics } from "../marketing/routes.js";
import { sendToLead } from "../messaging/service.js";

export const aiDepartmentRouter = Router();

/* ================= 1. DYNAMIC LLMS.TXT FOR AEO / GEO (ChatGPT, Perplexity, AI Search) ================= */
/** A short guide to the website for AI assistants: what is published, with links. */
export async function llmsText(): Promise<string> {
  const origin = publicWebUrl();
  const [projects, listings] = await Promise.all([
    prisma.project.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: { location: true, units: { where: { status: "AVAILABLE" }, select: { id: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.listing.findMany({ where: { status: "PUBLISHED" }, include: { location: true }, orderBy: { publishedAt: "desc" }, take: 200 }),
  ]);
  // A title could otherwise end its link early
  const text = (t: string) => t.replace(/[[\]\r\n]+/g, " ");
  return [
    "# The Hyderabad Properties",
    "",
    "> Homes, plots and commercial property across Hyderabad, with an AI assistant that answers in English and Telugu.",
    "",
    "## Projects",
    ...projects.map((p) => {
      const approvals = p.approvalVerified && p.approvals ? `, approvals: ${p.approvals}` : "";
      return `- [${text(p.name)}](${origin}/projects/${p.slug}): ${p.location.name}, ${p.configurations}, ${formatPriceRange(p.minPricePaise, p.maxPricePaise)}${p.units.length ? `, ${p.units.length} units available` : ""}${approvals}`;
    }),
    "",
    "## Properties",
    ...listings.map((l) => {
      const { title, description } = listingSeo({ ...l, pricePaise: l.pricePaise === null ? null : Number(l.pricePaise), images: [] });
      return `- [${text(title)}](${origin}/properties/${l.slug}): ${text(description)}`;
    }),
    "",
    "## More",
    `- [Contact](${origin}/contact)`,
    `- [Common questions](${origin}/faqs)`,
    `- [Every page](${origin}/sitemap.xml)`,
    "",
  ].join("\n");
}

aiDepartmentRouter.get("/llms.txt", asyncHandler(async (_req, res) => {
  res.type("text/plain").send(await llmsText());
}));

/* ================= 2. UNIFIED AI SALES DEPARTMENT OVERVIEW ================= */
aiDepartmentRouter.get(
  "/ai-department/overview",
  requireAuth,
  requirePermission("campaigns.view"),
  asyncHandler(async (_req, res) => {
    const llm = getLlm();
    const email = getEmail();
    const voice = getVoice();

    const [
      allLeads,
      campaignsCount,
      emailMessagesCount,
      callsCount,
      visitsCount,
      projectsCount,
      salesAgg,
      agentConfig,
    ] = await Promise.all([
      prisma.lead.findMany({
        where: { archivedAt: null },
        select: { id: true, stage: true, source: true, score: true },
      }),
      prisma.campaign.count(),
      prisma.message.count({ where: { conversation: { channel: "EMAIL" } } }),
      prisma.call.count(),
      prisma.siteVisit.count(),
      prisma.project.count({ where: { status: { not: "ARCHIVED" } } }),
      prisma.sale.aggregate({ where: { status: { not: "CANCELLED" } }, _sum: { amountPaise: true }, _count: { _all: true } }),
      prisma.aiAgentConfig.findUnique({ where: { id: "default" } }),
    ]);

    const leadsCount = allLeads.length;
    const countStages = (stages: string[]) => allLeads.filter((l) => stages.includes(l.stage)).length;
    const sourceMap = new Map<string, number>();
    for (const l of allLeads) {
      sourceMap.set(l.source, (sourceMap.get(l.source) ?? 0) + 1);
    }

    const funnel = [
      { step: "New Leads", count: leadsCount },
      { step: "Contacted", count: countStages(["AI_ENGAGED", "CONTACTED", "INTERESTED", "QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"]) },
      { step: "Interested", count: countStages(["INTERESTED", "QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"]) },
      { step: "Qualified", count: countStages(["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"]) },
      { step: "Meetings", count: visitsCount },
      { step: "Won", count: countStages(["CONVERTED"]) },
    ];

    res.json({
      orchestrator: {
        llmCore: llm.isConfigured()
          ? env.LLM_API_KEY.startsWith("sk-ant-")
            ? "Claude (Anthropic)"
            : env.LLM_API_KEY.startsWith("AIza")
              ? "Gemini (Google)"
              : `OpenAI (${env.LLM_MODEL})`
          : "Grounded DB RAG (No external key)",
        promptVersion: agentConfig?.promptVersion ?? 1,
        hotThreshold: agentConfig?.hotThreshold ?? 70,
        autoHandoffOnHot: agentConfig?.autoHandoffOnHot ?? true,
        pipelineValuePaise: salesAgg._sum.amountPaise ?? 0,
        dealsClosed: salesAgg._count._all ?? 0,
      },
      funnel,
      leadsBySource: Array.from(sourceMap.entries())
        .map(([source, count]) => ({ source, count }))
        .sort((a, b) => b.count - a.count),
      agents: [
        {
          id: "lead-gen",
          name: "Lead Generation Agent",
          status: env.APOLLO_API_KEY ? "CONNECTED" : "STRATEGY_ONLY",
          configured: Boolean(env.APOLLO_API_KEY),
          metricLabel: "Active CRM Leads",
          metricValue: leadsCount,
          requiredKey: "APOLLO_API_KEY (optional for authorized B2B partner lookup)",
        },
        {
          id: "seo-aeo-geo",
          name: "SEO, AEO & GEO Agent",
          status: "ACTIVE",
          configured: true,
          metricLabel: "Indexed Projects",
          metricValue: projectsCount,
          requiredKey: "Built-in (sitemap.xml, llms.txt, JSON-LD, page previews; LLM optional)",
        },
        {
          id: "meta-ads",
          name: "Google Ads & Paid Agent",
          status:
            env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
              ? env.GOOGLE_ADS_DEVELOPER_TOKEN
                ? "CONNECTED"
                : "OAUTH_READY"
              : "ADVISOR_ONLY",
          configured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          metricLabel: "Tracked Campaigns",
          metricValue: campaignsCount,
          requiredKey: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+ GOOGLE_ADS_DEVELOPER_TOKEN)",
        },
        {
          id: "email-agent",
          name: "Email Outreach Agent (SMTP)",
          status: email.isConfigured() ? "CONNECTED" : "DRAFT_ONLY",
          configured: email.isConfigured(),
          metricLabel: "Emails Logged",
          metricValue: emailMessagesCount,
          requiredKey: "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM",
        },
        {
          id: "calling-agent",
          name: "AI Calling & Calendar Agent",
          status: voice.isConfigured() ? "CONNECTED" : "NOT_CONFIGURED",
          configured: voice.isConfigured(),
          metricLabel: "Calls / Visits",
          metricValue: `${callsCount} / ${visitsCount}`,
          requiredKey: "VOICE_API_KEY & VOICE_WEBHOOK_SECRET",
        },
      ],
      llmConfigured: llm.isConfigured(),
    });
  })
);

/* ================= 3. LEAD GENERATION AGENT (Authorized ICP + Apollo.io) ================= */
const leadGenSchema = z.object({
  targetSegment: z.string().trim().min(2).max(160),
  corridor: z.string().trim().max(120).default("Hyderabad"),
});

aiDepartmentRouter.post(
  "/ai-department/lead-gen",
  requireAuth,
  requirePermission("campaigns.view"),
  asyncHandler(async (req, res) => {
    const input = leadGenSchema.parse(req.body);
    const llm = getLlm();

    let apolloStatus: "CONNECTED" | "PROVIDER_NOT_CONFIGURED" | "ERROR" = "PROVIDER_NOT_CONFIGURED";
    let prospects: Array<{ name: string; title: string; organization: string }> = [];

    if (env.APOLLO_API_KEY) {
      try {
        const apolloRes = await fetch("https://api.apollo.io/v1/mixed_people/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Api-Key": env.APOLLO_API_KEY,
          },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            q_keywords: `${input.targetSegment} ${input.corridor}`,
            page: 1,
            per_page: 5,
          }),
        });
        if (apolloRes.ok) {
          apolloStatus = "CONNECTED";
          const data = (await apolloRes.json()) as {
            people?: Array<{ name?: string; title?: string; organization?: { name?: string } }>;
          };
          prospects = (data.people ?? []).map((p) => ({
            name: p.name || "Unknown",
            title: p.title || "Decision Maker",
            organization: p.organization?.name || input.corridor,
          }));
        } else {
          apolloStatus = "ERROR";
        }
      } catch {
        apolloStatus = "ERROR";
      }
    }

    let strategy = `Target segment: ${input.targetSegment} in ${input.corridor}. Focus on consent-first Meta Lead Ads, corporate HR relocation tie-ups, and NRI referral campaigns. Never scrape personal numbers from portals.`;
    if (llm.isConfigured()) {
      try {
        const out = await llm.complete([
          {
            role: "system",
            content:
              "You are a compliant real estate B2B & channel-partner lead generation strategist for Hyderabad Properties. Provide 3 concise, consent-first channels and decision-maker titles. Never suggest scraping.",
          },
          {
            role: "user",
            content: `Segment: ${input.targetSegment}, Location: ${input.corridor}`,
          },
        ]);
        strategy = out.content;
      } catch {
        // use deterministic strategy
      }
    }

    res.json({ apolloStatus, prospects, strategy });
  })
);

/* ================= 4. SEO, AEO & GEO AGENT ================= */
const seoAeoSchema = z.object({
  projectId: z.string().min(1),
});

aiDepartmentRouter.post(
  "/ai-department/seo-aeo",
  requireAuth,
  requirePermission("campaigns.view"),
  asyncHandler(async (req, res) => {
    const input = seoAeoSchema.parse(req.body);
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      include: { location: true },
    });
    if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");

    const priceRange = formatPriceRange(project.minPricePaise, project.maxPricePaise, " – ");
    const verifiedApprovals = project.approvalVerified ? project.approvals : "Pending admin verification";

    const faqSchema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `What is the price range of ${project.name} in ${project.location.name}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `${project.name} offers ${[project.configurations, formatAreaRange(project.minAreaSqft, project.maxAreaSqft)].filter(Boolean).join(", ")}. Price: ${priceRange}.`,
          },
        },
        {
          "@type": "Question",
          name: `What approvals does ${project.name} hold?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `Approval status: ${verifiedApprovals}.`,
          },
        },
      ],
    };

    let brief = `Primary SEO Keywords: ${project.name}, ${project.configurations} in ${project.location.name} Hyderabad, ${project.propertyType.toLowerCase()} near ${project.location.name}.\nAEO/GEO Citation Summary: ${project.name} by Hyderabad Properties in ${project.location.name} offers ${project.configurations} from ${priceRange} (Approvals: ${verifiedApprovals}).`;

    const llm = getLlm();
    if (llm.isConfigured()) {
      try {
        const out = await llm.complete([
          {
            role: "system",
            content:
              "You are an SEO, AEO (Answer Engine Optimization) & GEO (Generative Engine Optimization for ChatGPT/Perplexity) specialist. Produce 5 high-intent search queries and a crisp factual citation block using ONLY the verified project facts provided.",
          },
          {
            role: "user",
            content: JSON.stringify({
              name: project.name,
              location: project.location.name,
              configurations: project.configurations,
              priceRange,
              approvals: verifiedApprovals,
            }),
          },
        ]);
        brief = out.content;
      } catch {
        // deterministic fallback
      }
    }

    res.json({
      brief,
      llmsTxtUrl: "/api/llms.txt",
      sitemapUrl: "/sitemap.xml",
      faqSchema,
    });
  })
);

/* ================= 5. META ADS OPTIMIZER AGENT ================= */
aiDepartmentRouter.post(
  "/ai-department/meta-ads-optimize",
  requireAuth,
  requirePermission("campaigns.view"),
  asyncHandler(async (_req, res) => {
    const summary = (await campaignMetrics()).map((c) => ({
      name: c.name,
      channel: c.channel,
      leads: c.leadsCount,
      qualified: c.qualifiedCount,
      cpl: c.costPerLeadPaise === null ? "N/A" : formatPriceInr(c.costPerLeadPaise),
    }));

    let recommendations =
      summary.length === 0
        ? "No campaigns found yet. Create a Google Ads campaign in Marketing to track CPL & conversions, and point Google Lead Form Extensions to POST /api/webhooks/google."
        : `Analyzed ${summary.length} campaign(s). Focus budget on high-intent Hyderabad search keywords (e.g. 'HMDA plots Narapally', '3 BHK flats Kokapet'), use bilingual landing pages (/lp/:slug), and route Google Lead Forms via /api/webhooks/google.`;

    const llm = getLlm();
    if (llm.isConfigured() && summary.length > 0) {
      try {
        const out = await llm.complete([
          {
            role: "system",
            content:
              "You are a Google Ads & Paid Campaigns optimization agent for Hyderabad Properties. Analyze the real campaign metrics below and give 3 concrete Search / PMax optimization actions (requiring human approval before budget changes).",
          },
          { role: "user", content: JSON.stringify(summary) },
        ]);
        recommendations = out.content;
      } catch {
        // fallback
      }
    }

    res.json({
      googleOauthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      googleDeveloperTokenConfigured: Boolean(env.GOOGLE_ADS_DEVELOPER_TOKEN),
      metaApiConnected: Boolean(env.META_ADS_ACCESS_TOKEN && env.META_AD_ACCOUNT_ID),
      campaignsAnalyzed: summary.length,
      summary,
      recommendations,
    });
  })
);

/* ================= 6. EMAIL OUTREACH AGENT (Human-Approved + Consent Checked) ================= */
const emailDraftSchema = z.object({
  leadId: z.string().min(1),
  purpose: z.enum(["FOLLOW_UP", "BROCHURE", "SITE_VISIT", "COLD_PARTNER"]).default("FOLLOW_UP"),
});

aiDepartmentRouter.post(
  "/ai-department/email/draft",
  requireAuth,
  requirePermission("conversations.reply"),
  asyncHandler(async (req, res) => {
    const input = emailDraftSchema.parse(req.body);
    const lead = await prisma.lead.findUnique({
      where: { id: input.leadId },
      include: { project: { include: { location: true } } },
    });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(req.user!, lead);

    const projectName = lead.project?.name || "Hyderabad Properties";
    const loc = lead.preferredLocation || lead.project?.location.name || "Hyderabad";
    let subject = `${projectName} (${loc}) — Floor Plans & Weekend Site Visit`;
    let body = `Hi ${lead.name},\n\nThank you for your interest in ${projectName} in ${loc}. Based on your preference (${lead.configuration || "residential property"}, ${lead.budgetText || "flexible budget"}), we would be happy to share verified floor plans and arrange a guided weekend walkthrough.\n\nReply to this email with a convenient time, or let us know if you prefer not to receive updates.\n\nWarm regards,\n${req.user!.name}\nHyderabad Properties`;

    const llm = getLlm();
    if (llm.isConfigured()) {
      try {
        const out = await llm.complete([
          {
            role: "system",
            content:
              "Draft a polite, concise real estate follow-up email. Include an opt-out line. Never invent prices or approvals. Output plain text body only.",
          },
          {
            role: "user",
            content: JSON.stringify({
              purpose: input.purpose,
              leadName: lead.name,
              projectName,
              location: loc,
              configuration: lead.configuration,
              budget: lead.budgetText,
              senderName: req.user!.name,
            }),
          },
        ]);
        body = out.content;
      } catch {
        // fallback
      }
    }

    res.json({ subject, body, toEmail: lead.email || "" });
  })
);

const emailSendSchema = z.object({
  leadId: z.string().min(1),
  toEmail: z.string().email("Lead must have a valid email address"),
  subject: z.string().trim().min(2).max(200),
  body: z.string().trim().min(5).max(5000),
});

aiDepartmentRouter.post(
  "/ai-department/email/send",
  requireAuth,
  requirePermission("conversations.reply"),
  asyncHandler(async (req, res) => {
    const input = emailSendSchema.parse(req.body);
    const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(req.user!, lead);
    if (lead.email && lead.email.toLowerCase() !== input.toEmail.toLowerCase()) {
      throw new AppError(400, "EMAIL_MISMATCH", "Emails go only to the address saved on the lead. Update the lead first.");
    }
    if (!lead.email) await prisma.lead.update({ where: { id: lead.id }, data: { email: input.toEmail } });
    const result = await sendToLead({
      lead: { ...lead, email: input.toEmail },
      channel: "EMAIL",
      subject: input.subject,
      body: input.body,
      actor: req.user!.name,
      sender: "HUMAN",
    });

    res.status(201).json(result);
  })
);
