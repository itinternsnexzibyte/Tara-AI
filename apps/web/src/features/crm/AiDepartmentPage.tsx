import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Globe, Mail, Megaphone, PhoneCall, Send, Sparkles, Users } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton, Textarea } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

type DeptTab = "overview" | "leads" | "seo" | "meta" | "email" | "calls" | "revenue";

export function AiDepartmentPage() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<DeptTab>("overview");
  const [segment, setSegment] = useState("IT & Pharma HR Relocation Leads");
  const [corridor, setCorridor] = useState("Kokapet & Narapally");
  const [leadGenResult, setLeadGenResult] = useState<{
    apolloStatus: string;
    prospects: Array<{ name: string; title: string; organization: string }>;
    strategy: string;
  } | null>(null);

  const [seoProjectId, setSeoProjectId] = useState("");
  const [seoResult, setSeoResult] = useState<{
    brief: string;
    llmsTxtUrl: string;
    sitemapUrl: string;
  } | null>(null);

  const [metaResult, setMetaResult] = useState<{
    googleOauthConfigured?: boolean;
    googleDeveloperTokenConfigured?: boolean;
    metaApiConnected: boolean;
    campaignsAnalyzed: number;
    recommendations: string;
  } | null>(null);

  const [emailLeadId, setEmailLeadId] = useState("");
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailNotice, setEmailNotice] = useState<string | null>(null);

  const { data: overview, isLoading, error, refetch } = useQuery({
    queryKey: ["ai-department-overview"],
    queryFn: () =>
      apiFetch<{
        orchestrator: {
          llmCore: string;
          promptVersion: number;
          hotThreshold: number;
          autoHandoffOnHot: boolean;
          pipelineValuePaise: number;
          dealsClosed: number;
        };
        funnel: Array<{ step: string; count: number }>;
        leadsBySource: Array<{ source: string; count: number }>;
        agents: Array<{
          id: string;
          name: string;
          status: string;
          configured: boolean;
          metricLabel: string;
          metricValue: string | number;
          requiredKey: string;
        }>;
        llmConfigured: boolean;
      }>("/api/ai-department/overview"),
  });

  const { data: projects } = useQuery({
    queryKey: ["ai-dept-projects"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/projects"),
  });

  const { data: leads } = useQuery({
    queryKey: ["ai-dept-leads"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; name: string; email: string | null; optedOut: boolean }> }>(
        "/api/leads?limit=40"
      ),
  });

  const runLeadGen = useMutation({
    mutationFn: () =>
      apiFetch<NonNullable<typeof leadGenResult>>("/api/ai-department/lead-gen", {
        method: "POST",
        body: JSON.stringify({ targetSegment: segment, corridor }),
      }),
    onSuccess: (res) => setLeadGenResult(res),
  });

  const runSeoAeo = useMutation({
    mutationFn: () =>
      apiFetch<NonNullable<typeof seoResult>>("/api/ai-department/seo-aeo", {
        method: "POST",
        body: JSON.stringify({ projectId: seoProjectId || projects?.items[0]?.id }),
      }),
    onSuccess: (res) => setSeoResult(res),
  });

  const runMetaOptimize = useMutation({
    mutationFn: () =>
      apiFetch<NonNullable<typeof metaResult>>("/api/ai-department/meta-ads-optimize", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: (res) => setMetaResult(res),
  });

  const draftEmail = useMutation({
    mutationFn: () =>
      apiFetch<{ subject: string; body: string; toEmail: string }>("/api/ai-department/email/draft", {
        method: "POST",
        body: JSON.stringify({
          leadId: emailLeadId || leads?.items[0]?.id,
          purpose: "FOLLOW_UP",
        }),
      }),
    onSuccess: (res) => {
      setEmailSubject(res.subject);
      setEmailBody(res.body);
      if (res.toEmail) setEmailTo(res.toEmail);
      setEmailNotice("Draft prepared. Review & edit below before clicking Approve & Send.");
    },
  });

  const sendEmail = useMutation({
    mutationFn: () =>
      apiFetch<{ provider: { status: string; error?: string } }>("/api/ai-department/email/send", {
        method: "POST",
        body: JSON.stringify({
          leadId: emailLeadId || leads?.items[0]?.id,
          toEmail: emailTo,
          subject: emailSubject,
          body: emailBody,
        }),
      }),
    onSuccess: (res) => {
      setEmailNotice(
        res.provider.status === "SENT"
          ? "Email sent via SMTP and logged to lead timeline."
          : `Email logged (${res.provider.status}): ${res.provider.error || "Configure SMTP_HOST, SMTP_USER, SMTP_PASS & SMTP_FROM."}`
      );
      qc.invalidateQueries({ queryKey: ["ai-department-overview"] });
    },
    onError: (err) => setEmailNotice(err instanceof Error ? err.message : "Failed to send email."),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !overview) {
    return <ErrorState message="Could not load AI Sales Department." onRetry={() => refetch()} />;
  }

  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    "lead-gen": Users,
    "seo-aeo-geo": Globe,
    "meta-ads": Megaphone,
    "email-agent": Mail,
    "calling-agent": PhoneCall,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-ink">
            AI Sales Department
          </h1>
          <p className="text-[14px] text-muted">
            5 specialized AI agents — Lead Gen, SEO/AEO/GEO, Meta Ads, Email Outreach, and AI
            Calling — with human approval before outreach.
          </p>
        </div>
        <Badge tone={overview.llmConfigured ? "teal" : "warm"}>
          LLM Brain: {overview.llmConfigured ? "LIVE" : "GROUNDED FALLBACK"}
        </Badge>
      </div>

      {/* Orchestrator Brain & Phase A/B/C Live Sync Bar */}
      <Card className="bg-night text-white border-night-line space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gold">
              AI Orchestrator • Main Brain (v{overview.orchestrator.promptVersion})
            </p>
            <h2 className="text-[18px] font-bold">
              LLM Core: {overview.orchestrator.llmCore}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-[12px]">
            <Badge tone="teal">
              Handoff Rule: Score ≥ {overview.orchestrator.hotThreshold} →{" "}
              {overview.orchestrator.autoHandoffOnHot ? "Human Closer" : "Manual"}
            </Badge>
            <Badge tone="neutral">
              Closed Pipeline: {formatPriceInr(overview.orchestrator.pipelineValuePaise)}
            </Badge>
          </div>
        </div>

        {/* Live Conversion Funnel */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          {overview.funnel.map((f) => (
            <div key={f.step} className="rounded-card border border-night-line bg-night-raised p-3">
              <p className="text-[11px] text-beige">{f.step}</p>
              <p className="mt-1 font-display text-[20px] font-semibold text-white">{f.count}</p>
            </div>
          ))}
        </div>

        {/* Phase C Dashboard Tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {(
            [
              ["overview", "Overview"],
              ["leads", "Leads & Finder"],
              ["seo", "SEO / AEO / GEO"],
              ["meta", "Google Ads"],
              ["email", "Email"],
              ["calls", "Calls"],
              ["revenue", "Revenue & Sources"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                activeTab === id
                  ? "bg-burgundy text-white"
                  : "border border-night-line bg-night-raised text-beige hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* 5 Agent Status Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {overview.agents.map((a) => {
          const Icon = icons[a.id] ?? Bot;
          return (
            <Card key={a.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Icon className="h-5 w-5 text-burgundy" />
                <Badge tone={a.configured ? "teal" : "warm"}>{a.status}</Badge>
              </div>
              <h2 className="text-[15px] font-bold text-ink">{a.name}</h2>
              <p className="font-display text-[22px] font-semibold text-ink">
                {a.metricValue}
              </p>
              <p className="text-[11px] text-muted">{a.metricLabel}</p>
            </Card>
          );
        })}
      </div>

      {activeTab === "revenue" && (
        <Card className="space-y-4">
          <h2 className="text-[18px] font-bold text-ink">Leads by Source &amp; Revenue</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {overview.leadsBySource.map((s) => (
              <div key={s.source} className="rounded-card border border-line bg-ivory p-4">
                <p className="text-[12px] font-semibold text-muted">{s.source}</p>
                <p className="mt-1 font-display text-[22px] font-semibold text-ink">
                  {s.count}
                </p>
              </div>
            ))}
            <div className="rounded-card border border-burgundy/30 bg-rose p-4">
              <p className="text-[12px] font-semibold text-muted">
                Deals Closed ({overview.orchestrator.dealsClosed})
              </p>
              <p className="mt-1 font-display text-[22px] font-semibold text-ink">
                {formatPriceInr(overview.orchestrator.pipelineValuePaise)}
              </p>
            </div>
          </div>
        </Card>
      )}

      {activeTab === "calls" && (
        <Card className="space-y-3">
          <h2 className="text-[18px] font-bold text-ink">5. AI Calling &amp; Calendar Agent</h2>
          <p className="text-[14px] text-muted">
            Consent-checked &amp; DND-enforced outbound qualification (09:30–19:30 IST) with automatic
            Site Visit calendar booking. Open <strong>Tara Voice AI</strong> or{" "}
            <strong>Site Visits</strong> in the sidebar to queue calls and inspect outcomes.
          </p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Lead Generation Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-ink">
            <Users className="h-5 w-5 text-burgundy" /> 1. Lead Generation Agent (Apollo / ICP)
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Target Segment / Decision Makers"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
            />
            <Input
              label="Corridor"
              value={corridor}
              onChange={(e) => setCorridor(e.target.value)}
            />
          </div>
          <Button
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={runLeadGen.isPending}
            onClick={() => runLeadGen.mutate()}
          >
            Find Decision-Maker Strategy
          </Button>
          {leadGenResult && (
            <div className="rounded-card border border-line bg-ivory p-3.5 text-[13px] space-y-2">
              <Badge tone={leadGenResult.apolloStatus === "CONNECTED" ? "teal" : "warm"}>
                Apollo API: {leadGenResult.apolloStatus}
              </Badge>
              <p className="whitespace-pre-line text-ink">{leadGenResult.strategy}</p>
            </div>
          )}
        </Card>

        {/* 2. SEO, AEO & GEO Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-ink">
            <Globe className="h-5 w-5 text-burgundy" /> 2. SEO, AEO &amp; GEO Agent (Google + ChatGPT)
          </h2>
          <Select
            label="Project to optimize"
            value={seoProjectId || projects?.items[0]?.id || ""}
            onChange={(e) => setSeoProjectId(e.target.value)}
          >
            {projects?.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <div className="flex flex-wrap gap-2">
            <Button
              leftIcon={<Sparkles className="h-4 w-4" />}
              loading={runSeoAeo.isPending}
              onClick={() => runSeoAeo.mutate()}
            >
              Generate AEO / GEO Brief
            </Button>
            <a href="/api/llms.txt" target="_blank" rel="noreferrer">
              <Button variant="secondary">Open /api/llms.txt</Button>
            </a>
          </div>
          {seoResult && (
            <div className="rounded-card border border-line bg-ivory p-3.5 text-[13px] whitespace-pre-line text-ink">
              {seoResult.brief}
            </div>
          )}
        </Card>

        {/* 3. Google Ads & Paid Campaigns Optimizer Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-ink">
            <Megaphone className="h-5 w-5 text-burgundy" /> 3. Google Ads &amp; Paid Agent
          </h2>
          <p className="text-[13px] text-muted">
            Audits Google Ads CPL &amp; qualified rates, and receives Google Lead Form Extensions at{" "}
            <code className="text-[12px]">POST /api/webhooks/google</code>.
          </p>
          <Button
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={runMetaOptimize.isPending}
            onClick={() => runMetaOptimize.mutate()}
          >
            Analyze &amp; Optimize Google Ads
          </Button>
          {metaResult && (
            <div className="rounded-card border border-line bg-ivory p-3.5 text-[13px] space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge tone={metaResult.googleOauthConfigured ? "teal" : "warm"}>
                  Google OAuth: {metaResult.googleOauthConfigured ? "CONFIGURED" : "NOT_SET"}
                </Badge>
                <Badge tone={metaResult.googleDeveloperTokenConfigured ? "teal" : "neutral"}>
                  Ads Dev Token: {metaResult.googleDeveloperTokenConfigured ? "CONNECTED" : "ADVISOR_ONLY"}
                </Badge>
              </div>
              <p className="whitespace-pre-line text-ink">{metaResult.recommendations}</p>
            </div>
          )}
        </Card>

        {/* 4. Email Outreach Agent (Human-Approved) */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-ink">
            <Mail className="h-5 w-5 text-burgundy" /> 4. Email Outreach Agent (Human-Approved)
          </h2>
          {emailNotice && (
            <div className="rounded-control border border-burgundy/30 bg-rose px-3 py-2 text-[12px] text-ink">
              {emailNotice}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Lead (consent-checked)"
              value={emailLeadId || leads?.items[0]?.id || ""}
              onChange={(e) => {
                setEmailLeadId(e.target.value);
                const found = leads?.items.find((l) => l.id === e.target.value);
                if (found?.email) setEmailTo(found.email);
              }}
            >
              {leads?.items.map((l) => (
                <option key={l.id} value={l.id} disabled={l.optedOut}>
                  {l.name} {l.optedOut ? "(OPTED OUT)" : ""}
                </option>
              ))}
            </Select>
            <Input
              label="Recipient Email"
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="buyer@example.com"
            />
          </div>
          <Button variant="secondary" loading={draftEmail.isPending} onClick={() => draftEmail.mutate()}>
            Draft Personalized Email
          </Button>
          <Input
            label="Subject"
            value={emailSubject}
            onChange={(e) => setEmailSubject(e.target.value)}
          />
          <Textarea
            label="Body (review before sending)"
            value={emailBody}
            onChange={(e) => setEmailBody(e.target.value)}
          />
          <Button
            rightIcon={<Send className="h-4 w-4" />}
            loading={sendEmail.isPending}
            disabled={!emailTo || !emailSubject || !emailBody}
            onClick={() => sendEmail.mutate()}
          >
            Approve &amp; Send Email
          </Button>
        </Card>
      </div>
    </div>
  );
}
