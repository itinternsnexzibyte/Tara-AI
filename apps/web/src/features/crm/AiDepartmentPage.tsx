import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Globe, Mail, Megaphone, PhoneCall, Send, Sparkles, Users } from "lucide-react";
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton, Textarea } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

export function AiDepartmentPage() {
  const qc = useQueryClient();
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
          ? "Email sent via Resend and logged to lead timeline."
          : `Email logged (${res.provider.status}): ${res.provider.error || "Configure RESEND_API_KEY & EMAIL_FROM."}`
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
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
            AI Sales Department
          </h1>
          <p className="text-[14px] text-[#3D3D47]">
            5 specialized AI agents — Lead Gen, SEO/AEO/GEO, Meta Ads, Email Outreach, and AI
            Calling — with human approval before outreach.
          </p>
        </div>
        <Badge tone={overview.llmConfigured ? "teal" : "warm"}>
          LLM Brain: {overview.llmConfigured ? "LIVE" : "GROUNDED FALLBACK"}
        </Badge>
      </div>

      {/* 5 Agent Status Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {overview.agents.map((a) => {
          const Icon = icons[a.id] ?? Bot;
          return (
            <Card key={a.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Icon className="h-5 w-5 text-[#4169E1]" />
                <Badge tone={a.configured ? "teal" : "warm"}>{a.status}</Badge>
              </div>
              <h2 className="text-[15px] font-bold text-[#101014]">{a.name}</h2>
              <p className="font-display text-[22px] font-semibold text-[#101014]">
                {a.metricValue}
              </p>
              <p className="text-[11px] text-[#52635F]">{a.metricLabel}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Lead Generation Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
            <Users className="h-5 w-5 text-[#4169E1]" /> 1. Lead Generation Agent (Apollo / ICP)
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
            <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5 text-[13px] space-y-2">
              <Badge tone={leadGenResult.apolloStatus === "CONNECTED" ? "teal" : "warm"}>
                Apollo API: {leadGenResult.apolloStatus}
              </Badge>
              <p className="whitespace-pre-line text-[#101014]">{leadGenResult.strategy}</p>
            </div>
          )}
        </Card>

        {/* 2. SEO, AEO & GEO Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
            <Globe className="h-5 w-5 text-[#4169E1]" /> 2. SEO, AEO &amp; GEO Agent (Google + ChatGPT)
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
            <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5 text-[13px] whitespace-pre-line text-[#101014]">
              {seoResult.brief}
            </div>
          )}
        </Card>

        {/* 3. Meta Ads Optimizer Agent */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
            <Megaphone className="h-5 w-5 text-[#4169E1]" /> 3. Meta Ads Optimizer Agent
          </h2>
          <p className="text-[13px] text-[#3D3D47]">
            Audits live CRM campaign CPL, qualified rates, and recommends budget shifts for human
            approval.
          </p>
          <Button
            leftIcon={<Sparkles className="h-4 w-4" />}
            loading={runMetaOptimize.isPending}
            onClick={() => runMetaOptimize.mutate()}
          >
            Analyze &amp; Optimize Campaigns
          </Button>
          {metaResult && (
            <div className="rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-3.5 text-[13px] space-y-2">
              <Badge tone={metaResult.metaApiConnected ? "teal" : "warm"}>
                Meta Marketing API: {metaResult.metaApiConnected ? "CONNECTED" : "ADVISOR_ONLY"}
              </Badge>
              <p className="whitespace-pre-line text-[#101014]">{metaResult.recommendations}</p>
            </div>
          )}
        </Card>

        {/* 4. Email Outreach Agent (Human-Approved) */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-[#101014]">
            <Mail className="h-5 w-5 text-[#4169E1]" /> 4. Email Outreach Agent (Human-Approved)
          </h2>
          {emailNotice && (
            <div className="rounded-[8px] border border-[#4169E1]/30 bg-[#EEF2FF] px-3 py-2 text-[12px] text-[#101014]">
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
