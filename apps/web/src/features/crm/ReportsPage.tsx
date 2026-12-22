import React, { useState } from "react";
import { Download } from "lucide-react";
import { Button, Card, Input } from "@tara/ui";
import { DataTable, errorText, label, money, Notice, PageHeader, QueryView, useApi, type NoticeValue } from "../../components/CrmKit.js";
import { downloadFile } from "../../lib/api.js";

interface Summary {
  leads: number;
  qualified: number;
  qualifiedRate: number | null;
  sales: number;
  conversionRate: number | null;
  revenuePaise: number;
}
interface Report {
  totals: Summary & { visitsCompleted: number; visitsNoShow: number; callsAnswered: number; callsTotal: number };
  executives: Array<{ id: string; name: string; leads: number; qualified: number; visitsCompleted: number; sales: number; revenuePaise: number; averageRating: number | null; monthlyVisitTarget: number | null; monthlySalesTarget: number | null }>;
  projects: Array<Summary & { id: string; name: string }>;
  sources: Array<Summary & { source: string }>;
  lostReasons: Array<{ reason: string; label: string; count: number }>;
}
const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const target = (done: number, goal: number | null) => (goal ? `${done} of ${goal}` : String(done));

export function ReportsPage() {
  const now = new Date();
  const [from, setFrom] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
  const [to, setTo] = useState("");
  const [notice, setNotice] = useState<NoticeValue | null>(null);
  const params = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const query = useApi<Report>(`/api/reports/performance?${params}`);
  const download = (format: string) =>
    downloadFile(`/api/reports/performance?${params}&format=${format}`, `performance.${format}`).catch((err) => setNotice({ ok: false, text: errorText(err) }));
  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Counted from the CRM records for the dates you choose. Targets are per month.">
        <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={() => void download("xlsx")}>
          Excel
        </Button>
        <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={() => void download("csv")}>
          CSV
        </Button>
      </PageHeader>
      <Notice value={notice} />
      <div className="grid max-w-md grid-cols-2 gap-3">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <QueryView query={query}>
        {({ totals, executives, projects, sources, lostReasons }) => (
          <>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                ["New leads", totals.leads],
                ["Qualified", `${totals.qualified} (${pct(totals.qualifiedRate)})`],
                ["Visits done", totals.visitsCompleted],
                ["No-shows", totals.visitsNoShow],
                ["Calls answered", `${totals.callsAnswered} of ${totals.callsTotal}`],
                ["Sales", totals.sales],
                ["Revenue", money(totals.revenuePaise)],
                ["Leads that bought", pct(totals.conversionRate)],
              ].map(([k, v]) => (
                <Card key={k} padding="sm">
                  <dt className="text-[13px] text-[#52635F]">{k}</dt>
                  <dd className="mt-1 text-[22px] font-bold tabular-nums">{v}</dd>
                </Card>
              ))}
            </dl>
            <Section title="By executive" empty={executives.length === 0}>
              <DataTable head={["Executive", "Leads", "Qualified", "Visits done", "Sales", "Revenue", "Customer rating"]}>
                {executives.map((e) => (
                  <tr key={e.id}>
                    <td className="font-bold">{e.name}</td>
                    <td>{e.leads}</td>
                    <td>{e.qualified}</td>
                    <td>{target(e.visitsCompleted, e.monthlyVisitTarget)}</td>
                    <td>{target(e.sales, e.monthlySalesTarget)}</td>
                    <td>{money(e.revenuePaise)}</td>
                    <td>{e.averageRating ? `${e.averageRating} of 5` : "—"}</td>
                  </tr>
                ))}
              </DataTable>
            </Section>
            <Section title="By project" empty={projects.length === 0}>
              <SummaryTable first="Project" rows={projects.map((p) => ({ ...p, title: p.name }))} />
            </Section>
            <Section title="By source" empty={sources.length === 0}>
              <SummaryTable first="Source" rows={sources.map((s) => ({ ...s, title: label(s.source) }))} />
            </Section>
            <Section title="Why leads were lost" empty={lostReasons.length === 0}>
              <DataTable head={["Reason", "Leads"]}>
                {lostReasons.map((r) => (
                  <tr key={r.reason}>
                    <td>{r.label}</td>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </DataTable>
            </Section>
          </>
        )}
      </QueryView>
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[18px] font-bold text-[#0A302C]">{title}</h2>
      {empty ? <p className="text-[14px] text-[#52635F]">Nothing in these dates.</p> : children}
    </section>
  );
}

function SummaryTable({ first, rows }: { first: string; rows: Array<Summary & { title: string }> }) {
  return (
    <DataTable head={[first, "Leads", "Qualified", "Qualified rate", "Sales", "Bought", "Revenue"]}>
      {rows.map((r) => (
        <tr key={r.title}>
          <td className="font-bold">{r.title}</td>
          <td>{r.leads}</td>
          <td>{r.qualified}</td>
          <td>{pct(r.qualifiedRate)}</td>
          <td>{r.sales}</td>
          <td>{pct(r.conversionRate)}</td>
          <td>{money(r.revenuePaise)}</td>
        </tr>
      ))}
    </DataTable>
  );
}
