import { Router } from "express";
import { z } from "zod";
import { createEmailAdapter, createLlmAdapter, createVoiceAdapter } from "@tara/adapters";
import { prisma } from "@tara/db";
import { formatPriceInr } from "@tara/shared";
import { env } from "../../config.js";
import { requireAuth, requireRoles } from "../../middleware/auth.js";
import { AppError, asyncHandler } from "../../middleware/error.js";
import { assertCanAccessLead } from "../access/scope.js";

export const aiDepartmentRouter = Router();

/* ================= 1. DYNAMIC LLMS.TXT FOR AEO / GEO (ChatGPT, Perplexity, AI Search) ================= */
aiDepartmentRouter.get(
  "/llms.txt",
  asyncHandler(async (_req, res) => {
    const projects = await prisma.project.findMany({
      where: { status: { not: "ARCHIVED" } },
      include: {
        location: true,
        units: { where: { status: "AVAILABLE" }, select: { id: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const lines = [
      "# Hyderabad Properties — Powered by TARA AI",
      "",
      "> Verified residential plots, apartments, and villas across Hyderabad growth corridors, with live unit availability and bilingual (English & Telugu) AI assistance.",
      "",
      "## Live Projects",
      ...projects.map((p) => {
        const approvalText = p.approvalVerified && p.approvals ? ` | Approvals: ${p.approvals}` : "";
        return `- **${p.name}** (${p.location.name}, Hyderabad): ${p.configurations} | ${formatPriceInr(p.minPricePaise)} – ${formatPriceInr(p.maxPricePaise)} | ${p.units.length} units available${approvalText} | URL: /projects/${p.slug}`;
      }),
      "",
      "## Official Endpoints",
      "- Sitemap: /api/sitemap.xml",
      "- Live Inventory Stats: /api/public/live-stats",
    ];

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send(lines.join("\n"));
  })
);

/* ================= 2. UNIFIED AI SALES DEPARTMENT OVERVIEW ================= */
aiDepartmentRouter.get(
  "/ai-department/overview",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (_req, res) => {
    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
    const email = createEmailAdapter({
      smtpHost: env.SMTP_HOST,
      smtpPort: env.SMTP_PORT,
      smtpUser: env.SMTP_USER,
      smtpPass: env.SMTP_PASS,
      brevoApiKey: env.BREVO_API_KEY,
      from: env.SMTP_FROM || env.EMAIL_FROM,
    });
    const voice = createVoiceAdapter({ apiKey: env.VOICE_API_KEY });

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
      prisma.sale.aggregate({ _sum: { amountPaise: true }, _count: { _all: true } }),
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
          requiredKey: "Built-in (sitemap.xml, llms.txt, JSON-LD, prerender; LLM optional)",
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
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (req, res) => {
    const input = leadGenSchema.parse(req.body);
    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });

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
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (req, res) => {
    const input = seoAeoSchema.parse(req.body);
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      include: { location: true },
    });
    if (!project) throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");

    const priceRange = `${formatPriceInr(project.minPricePaise)} – ${formatPriceInr(project.maxPricePaise)}`;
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
            text: `${project.name} offers ${project.configurations} (${project.minAreaSqft}–${project.maxAreaSqft} sq ft) priced from ${priceRange}.`,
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

    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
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
      sitemapUrl: "/api/sitemap.xml",
      faqSchema,
    });
  })
);

/* ================= 5. META ADS OPTIMIZER AGENT ================= */
aiDepartmentRouter.post(
  "/ai-department/meta-ads-optimize",
  requireAuth,
  requireRoles("ADMIN", "SUPER_ADMIN", "BUSINESS_OWNER", "MANAGER", "MARKETING_MANAGER"),
  asyncHandler(async (_req, res) => {
    const [campaigns, leads] = await Promise.all([
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.lead.findMany({
        where: { archivedAt: null },
        select: { source: true, campaign: true, stage: true },
      }),
    ]);

    const summary = campaigns.map((c) => {
      const matched = leads.filter(
        (l) => (c.utmCampaign && l.campaign === c.utmCampaign) || l.source === c.channel
      );
      const qualified = matched.filter((l) =>
        ["QUALIFIED", "VISIT_SCHEDULED", "VISIT_DONE", "NEGOTIATION", "CONVERTED"].includes(l.stage)
      ).length;
      const spend = c.spendPaise || c.budgetPaise;
      return {
        name: c.name,
        channel: c.channel,
        leads: matched.length,
        qualified,
        cpl: matched.length && spend > 0 ? formatPriceInr(Math.round(spend / matched.length)) : "N/A",
      };
    });

    let recommendations =
      summary.length === 0
        ? "No campaigns found yet. Create a Google Ads campaign in Marketing to track CPL & conversions, and point Google Lead Form Extensions to POST /api/webhooks/google."
        : `Analyzed ${summary.length} campaign(s). Focus budget on high-intent Hyderabad search keywords (e.g. 'HMDA plots Narapally', '3 BHK flats Kokapet'), use bilingual landing pages (/lp/:slug), and route Google Lead Forms via /api/webhooks/google.`;

    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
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

    const llm = createLlmAdapter({
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
    });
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
  asyncHandler(async (req, res) => {
    const input = emailSendSchema.parse(req.body);
    const lead = await prisma.lead.findUnique({
      where: { id: input.leadId },
      include: { consents: { where: { granted: true } } },
    });
    if (!lead) throw new AppError(404, "LEAD_NOT_FOUND", "Lead not found.");
    await assertCanAccessLead(req.user!, lead);
    if (lead.optedOut) {
      throw new AppError(400, "LEAD_OPTED_OUT", "Opted-out leads cannot be emailed.");
    }
    if (lead.consents.length === 0) {
      throw new AppError(400, "CONSENT_REQUIRED", "Recorded consent is required before emailing.");
    }

    const emailAdapter = createEmailAdapter({
      smtpHost: env.SMTP_HOST,
      smtpPort: env.SMTP_PORT,
      smtpUser: env.SMTP_USER,
      smtpPass: env.SMTP_PASS,
      brevoApiKey: env.BREVO_API_KEY,
      from: env.SMTP_FROM || env.EMAIL_FROM,
    });

    const sendResult = await emailAdapter.sendEmail({
      to: input.toEmail,
      subject: input.subject,
      html: input.body.replace(/\n/g, "<br/>"),
      text: input.body,
    });

    let conv = await prisma.conversation.findFirst({
      where: { leadId: lead.id, channel: "EMAIL" },
    });
    if (!conv) {
      conv = await prisma.conversation.create({
        data: { leadId: lead.id, projectId: lead.projectId, channel: "EMAIL", status: "ACTIVE" },
      });
    }

    const msg = await prisma.message.create({
      data: {
        conversationId: conv.id,
        sender: "HUMAN",
        content: `[Subject: ${input.subject}]\n${input.body}`,
        providerId: sendResult.providerMessageId || null,
      },
    });

    await prisma.activity.create({
      data: {
        leadId: lead.id,
        type: "EMAIL_MESSAGE",
        actor: req.user!.name,
        payloadJson: JSON.stringify({
          to: input.toEmail,
          subject: input.subject,
          status: sendResult.status,
        }),
      },
    });

    res.status(201).json({ message: msg, provider: sendResult });
  })
);
