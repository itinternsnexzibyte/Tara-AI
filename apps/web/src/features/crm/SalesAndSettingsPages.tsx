import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { formatPriceInr, lakhsToPaise, LEAD_SOURCES } from "@tara/shared";
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Table,
} from "@tara/ui";
import { apiFetch, getAccessToken } from "../../lib/api.js";

/* ================= SALES & BOOKINGS ================= */
export function SalesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    leadId: "",
    projectId: "",
    amountLakhs: "80",
    status: "BOOKED",
    notes: "",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-sales"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          amountPaise: number;
          status: string;
          closedAt: string;
          notes: string | null;
          lead: { id: string; name: string } | null;
          project: { id: string; name: string } | null;
          unit: { number: string; config: string } | null;
          executive: { name: string } | null;
        }>;
        totalRevenuePaise: number;
      }>("/api/sales"),
  });

  const { data: leads } = useQuery({
    queryKey: ["crm-leads-sales"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/leads?limit=50"),
  });

  const { data: projects } = useQuery({
    queryKey: ["crm-projects-sales"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string }> }>("/api/projects"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          leadId: form.leadId || leads?.items[0]?.id,
          projectId: form.projectId || projects?.items[0]?.id,
          amountPaise: lakhsToPaise(Number(form.amountLakhs) || 50),
          status: form.status,
          notes: form.notes || undefined,
        }),
      }),
    onSuccess: () => {
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["crm-sales"] });
      qc.invalidateQueries({ queryKey: ["crm-overview"] });
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
    },
  });

  if (isLoading) return <Skeleton className="h-64" />;
  if (error || !data) return <ErrorState message="Could not load sales." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Sales & Conversions
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Total recorded booking value:{" "}
            <strong className="text-[#0A302C]">{formatPriceInr(data.totalRevenuePaise)}</strong>
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
          Record booking
        </Button>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="No bookings recorded yet"
          description="Record a booking to automatically mark the lead as Converted and update unit inventory."
          actionLabel="Record booking"
          onAction={() => setOpen(true)}
        />
      ) : (
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Executive</th>
              <th className="px-4 py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.items.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-bold text-[#0A302C]">{s.lead?.name || "—"}</td>
                <td className="px-4 py-3">{s.project?.name || "—"}</td>
                <td className="px-4 py-3 font-bold text-[#0F4C45]">
                  {formatPriceInr(s.amountPaise)}
                </td>
                <td className="px-4 py-3">
                  <Badge tone="teal">{s.status}</Badge>
                </td>
                <td className="px-4 py-3 text-[#52635F]">{s.executive?.name || "—"}</td>
                <td className="px-4 py-3 text-[13px] text-[#52635F]">
                  {new Date(s.closedAt).toLocaleDateString("en-IN")}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Record booking / sale">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <Select
            label="Lead"
            value={form.leadId || leads?.items[0]?.id || ""}
            onChange={(e) => setForm({ ...form, leadId: e.target.value })}
          >
            {leads?.items.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
          <Select
            label="Project"
            value={form.projectId || projects?.items[0]?.id || ""}
            onChange={(e) => setForm({ ...form, projectId: e.target.value })}
          >
            {projects?.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Sale value (in Lakhs ₹)"
              type="number"
              required
              value={form.amountLakhs}
              onChange={(e) => setForm({ ...form, amountLakhs: e.target.value })}
            />
            <Select
              label="Booking status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="BOOKED">Booked</option>
              <option value="SOLD">Sold</option>
            </Select>
          </div>
          <Input
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Save booking
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

/* ================= SETTINGS, CAMPAIGNS & INTEGRATIONS ================= */
export function SettingsPage() {
  const qc = useQueryClient();
  const [campOpen, setCampOpen] = useState(false);
  const [campForm, setCampForm] = useState({
    name: "",
    channel: "META_ADS",
    budgetLakhs: "2",
    utmCampaign: "",
  });
  const [llmTestResult, setLlmTestResult] = useState<string | null>(null);
  const [testingLlm, setTestingLlm] = useState(false);

  const { data: integrations, isLoading } = useQuery({
    queryKey: ["crm-integrations"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          name: string;
          category: string;
          configured: boolean;
          status: string;
          note?: string;
        }>;
      }>("/api/integrations"),
  });

  const { data: campaigns } = useQuery({
    queryKey: ["crm-campaigns"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          name: string;
          channel: string;
          budgetPaise: number;
          status: string;
          utmCampaign: string | null;
        }>;
      }>("/api/campaigns"),
  });

  const createCampaign = useMutation({
    mutationFn: () =>
      apiFetch("/api/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: campForm.name,
          channel: campForm.channel,
          budgetPaise: lakhsToPaise(Number(campForm.budgetLakhs) || 0),
          utmCampaign: campForm.utmCampaign || undefined,
        }),
      }),
    onSuccess: () => {
      setCampOpen(false);
      setCampForm({ name: "", channel: "META_ADS", budgetLakhs: "2", utmCampaign: "" });
      qc.invalidateQueries({ queryKey: ["crm-campaigns"] });
    },
  });

  async function downloadCsvReport() {
    const token = getAccessToken();
    const res = await fetch("/api/reports/export", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tara-leads-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Integrations & Campaigns
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Live provider connection status (read from environment) and marketing campaign tracking.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            loading={testingLlm}
            onClick={async () => {
              setTestingLlm(true);
              try {
                const res = await apiFetch<{
                  ok: boolean;
                  status: string;
                  model?: string;
                  sample?: string;
                  message?: string;
                }>("/api/integrations/test-llm", { method: "POST" });
                setLlmTestResult(
                  res.ok
                    ? `Connected (${res.model}): ${res.sample}`
                    : `${res.status}: ${res.message}`
                );
              } catch (err) {
                setLlmTestResult(err instanceof Error ? err.message : "Could not test LLM.");
              } finally {
                setTestingLlm(false);
              }
            }}
          >
            Test LLM Key
          </Button>
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={downloadCsvReport}
          >
            Export leads CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCampOpen(true)}>
            New campaign
          </Button>
        </div>
      </div>

      {llmTestResult && (
        <div className="rounded-[10px] border border-[#4169E1]/30 bg-[#EEF2FF] px-4 py-3 text-[13px] font-medium text-[#101014]">
          {llmTestResult}
        </div>
      )}

      {/* Provider integrations status */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {integrations?.items.map((item) => (
          <Card key={item.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-[#52635F]">
                  {item.category}
                </p>
                <h2 className="mt-1 text-[16px] font-bold text-[#0A302C]">{item.name}</h2>
              </div>
              <Badge tone={item.configured ? "teal" : "warm"}>{item.status}</Badge>
            </div>
            {item.note && <p className="mt-2.5 text-[13px] text-[#52635F]">{item.note}</p>}
          </Card>
        ))}
      </div>

      {/* Marketing campaigns */}
      <Card>
        <h2 className="text-[18px] font-bold text-[#0A302C] mb-4">Marketing Campaigns</h2>
        {!campaigns?.items.length ? (
          <EmptyState
            title="No campaigns created yet"
            description="Create a Meta Ads, Google Ads, or WhatsApp campaign to track UTM attribution and spend."
            actionLabel="New campaign"
            onAction={() => setCampOpen(true)}
          />
        ) : (
          <Table>
            <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Budget</th>
                <th className="px-4 py-3">UTM</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5DDD9]">
              {campaigns.items.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold text-[#0A302C]">{c.name}</td>
                  <td className="px-4 py-3">{c.channel}</td>
                  <td className="px-4 py-3 font-semibold">{formatPriceInr(c.budgetPaise)}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-[#52635F]">
                    {c.utmCampaign || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="teal">{c.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Dialog open={campOpen} onClose={() => setCampOpen(false)} title="Create marketing campaign">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createCampaign.mutate();
          }}
        >
          <Input
            label="Campaign name"
            required
            value={campForm.name}
            onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
            placeholder="Narapally 3 BHK Weekend Launch"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Channel"
              value={campForm.channel}
              onChange={(e) => setCampForm({ ...campForm, channel: e.target.value })}
            >
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Input
              label="Budget (Lakhs ₹)"
              type="number"
              value={campForm.budgetLakhs}
              onChange={(e) => setCampForm({ ...campForm, budgetLakhs: e.target.value })}
            />
          </div>
          <Input
            label="UTM campaign tag"
            value={campForm.utmCampaign}
            onChange={(e) => setCampForm({ ...campForm, utmCampaign: e.target.value })}
            placeholder="narapally_3bhk_dec2026"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCampOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createCampaign.isPending}>
              Create campaign
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
