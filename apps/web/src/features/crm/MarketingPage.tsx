import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, ExternalLink, Megaphone } from "lucide-react";
import { Badge, Button, Card, Input, Select, Skeleton, Table } from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

export function MarketingPage() {
  const [selectedSlug, setSelectedSlug] = useState("lakeview-residency");
  const [utmSource, setUtmSource] = useState("meta_ads");
  const [utmCampaign, setUtmCampaign] = useState("hyderabad_weekend_launch");
  const [copied, setCopied] = useState(false);
  const [adLang, setAdLang] = useState<"en" | "te">("en");
  const [adChannel, setAdChannel] = useState<"META_ADS" | "GOOGLE_ADS" | "WHATSAPP" | "INSTAGRAM">("META_ADS");
  const [generatedCopy, setGeneratedCopy] = useState<string | null>(null);
  const [adMode, setAdMode] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["crm-marketing-analytics"],
    queryFn: () =>
      apiFetch<{
        projectVolume: Array<{
          projectId: string;
          name: string;
          slug: string;
          leads: number;
          qualified: number;
          qualifiedRate: number;
        }>;
      }>("/api/marketing/analytics"),
  });

  if (isLoading) return <Skeleton className="h-72" />;

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
  const trackedUrl = `${origin}/projects/${selectedSlug}?utm_source=${encodeURIComponent(utmSource)}&utm_campaign=${encodeURIComponent(utmCampaign)}`;
  const activeProject = data?.projectVolume.find((p) => p.slug === selectedSlug);

  function copyLink() {
    navigator.clipboard?.writeText(trackedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
          Digital Marketing & Landing Page Builder
        </h1>
        <p className="text-[14px] text-[#52635F]">
          Build tracked project landing page URLs with UTM attribution and inspect project-wise lead
          performance.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tracked Landing Page Builder */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[#0F4C45]" />
            <h2 className="text-[18px] font-bold text-[#0A302C]">Tracked Landing Page Link</h2>
          </div>

          <Select
            label="Project"
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
          >
            {data?.projectVolume.map((p) => (
              <option key={p.projectId} value={p.slug}>
                {p.name}
              </option>
            ))}
          </Select>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Channel (utm_source)"
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
            >
              <option value="meta_ads">Meta Ads (FB / IG)</option>
              <option value="google_ads">Google Search Ads</option>
              <option value="whatsapp">WhatsApp Campaign</option>
              <option value="qr_hoarding">Site QR Code</option>
            </Select>
            <Input
              label="Campaign tag (utm_campaign)"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
            />
          </div>

          <div className="rounded-[10px] border border-[#D5DDD9] bg-[#F6F7F4] p-3 font-mono text-[12px] text-[#0A302C] break-all">
            {trackedUrl}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button leftIcon={<Copy className="h-4 w-4" />} onClick={copyLink}>
              {copied ? "Copied!" : "Copy tracked URL"}
            </Button>
            <a href={trackedUrl} target="_blank" rel="noreferrer">
              <Button variant="secondary" rightIcon={<ExternalLink className="h-4 w-4" />}>
                Preview landing page
              </Button>
            </a>
          </div>
        </Card>

        {/* Live AI Ad Copy Generator (Grounded in Verified DB Facts) */}
        <Card className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold text-[#0A302C]">AI Ad Copy Generator</h2>
            {adMode && <Badge tone="neutral">{adMode}</Badge>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Language"
              value={adLang}
              onChange={(e) => setAdLang(e.target.value as "en" | "te")}
            >
              <option value="en">English</option>
              <option value="te">Telugu (తెలుగు)</option>
            </Select>
            <Select
              label="Channel"
              value={adChannel}
              onChange={(e) =>
                setAdChannel(e.target.value as "META_ADS" | "GOOGLE_ADS" | "WHATSAPP" | "INSTAGRAM")
              }
            >
              <option value="META_ADS">Meta Ads</option>
              <option value="GOOGLE_ADS">Google Ads</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="INSTAGRAM">Instagram</option>
            </Select>
          </div>
          <Button
            loading={generating}
            onClick={async () => {
              if (!activeProject) return;
              setGenerating(true);
              try {
                const res = await apiFetch<{ copy: string; mode: string }>("/api/marketing/ad-copy", {
                  method: "POST",
                  body: JSON.stringify({
                    projectId: activeProject.projectId,
                    language: adLang,
                    channel: adChannel,
                  }),
                });
                setGeneratedCopy(res.copy);
                setAdMode(res.mode);
              } finally {
                setGenerating(false);
              }
            }}
          >
            Generate Verified Ad Copy
          </Button>
          <div className="rounded-[10px] bg-[#F4F5F7] border border-[#D0D1DB] p-4 text-[14px] leading-6 text-[#101014]">
            {generatedCopy ?? (
              <p className="text-[#52635F]">
                Select a project, language, and channel to generate ad copy strictly from
                admin-verified project facts and live pricing.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Project-wise Lead Volume */}
      <Card>
        <h2 className="text-[18px] font-bold text-[#0A302C] mb-4">Project-wise Lead Volume</h2>
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Total Leads</th>
              <th className="px-4 py-3">Qualified</th>
              <th className="px-4 py-3">Qualified Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data?.projectVolume.map((p) => (
              <tr key={p.projectId}>
                <td className="px-4 py-3 font-bold text-[#0A302C]">{p.name}</td>
                <td className="px-4 py-3 font-semibold">{p.leads}</td>
                <td className="px-4 py-3">{p.qualified}</td>
                <td className="px-4 py-3">
                  <Badge tone="teal">{p.qualifiedRate}%</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
