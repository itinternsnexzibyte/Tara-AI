import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Upload } from "lucide-react";
import { getLeadTemperature, LEAD_STAGES, LEAD_STAGE_LABELS } from "@tara/shared";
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
  Textarea,
} from "@tara/ui";
import { apiFetch } from "../../lib/api.js";

interface LeadRow {
  id: string;
  name: string;
  phone: string;
  source: string;
  stage: string;
  score: number;
  preferredLocation: string | null;
  configuration: string | null;
  budgetText: string | null;
  owner: { id: string; name: string } | null;
  project: { id: string; name: string } | null;
}

export function LeadsPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const stage = searchParams.get("stage") || "ALL";
  const source = searchParams.get("source") || "ALL";
  const projectId = searchParams.get("projectId") || "ALL";
  const ownerId = searchParams.get("ownerId") || "ALL";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const temperature = searchParams.get("temperature") || "";

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "name,phone,preferredLocation,configuration,budgetText\nHarish Reddy,9848099111,Narapally,3 BHK,₹82 lakh\nDeepa Iyer,9848099222,Ghatkesar,Open plot,₹28 lakh"
  );
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const setStage = (nextStage: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextStage === "ALL") next.delete("stage");
    else next.set("stage", nextStage);
    setSearchParams(next, { replace: true });
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-leads", search, stage, source, projectId, ownerId, from, to, temperature],
    queryFn: () => {
      const p = new URLSearchParams({ limit: "50" });
      if (search.trim()) p.set("search", search.trim());
      if (stage !== "ALL") p.set("stage", stage);
      if (source !== "ALL") p.set("source", source);
      if (projectId !== "ALL") p.set("projectId", projectId);
      if (ownerId !== "ALL") p.set("ownerId", ownerId);
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      if (temperature) p.set("temperature", temperature);
      return apiFetch<{ items: LeadRow[]; pagination: { total: number } }>(`/api/leads?${p}`);
    },
  });

  const importMutation = useMutation({
    mutationFn: (mode: "preview" | "commit") => {
      const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
      const rows = lines.slice(1).map((line) => {
        const [name = "", phone = "", preferredLocation = "", configuration = "", budgetText = ""] =
          line.split(",").map((s) => s.trim());
        return { name, phone, preferredLocation, configuration, budgetText, source: "IMPORT" };
      });
      return apiFetch<{ mode: string; created: number; merged: number; invalid: number; results: unknown[] }>(
        "/api/leads/import",
        {
          method: "POST",
          body: JSON.stringify({ mode, rows }),
        }
      );
    },
    onSuccess: (res) => {
      setImportSummary(
        res.mode === "preview"
          ? `Preview ready: ${res.results.length} rows parsed (${res.invalid} invalid). Click Commit import to save.`
          : `Import complete: ${res.created} created, ${res.merged} merged duplicates, ${res.invalid} invalid.`
      );
      if (res.mode === "commit") {
        qc.invalidateQueries({ queryKey: ["crm-leads"] });
        qc.invalidateQueries({ queryKey: ["crm-overview"] });
      }
    },
    onError: (err) => {
      setImportSummary(err instanceof Error ? err.message : "Import failed.");
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Leads
          </h1>
          <p className="text-[14px] text-[#52635F]">
            {data ? `${data.pagination.total} leads visible for your role` : "Loading leads..."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => {
              setImportSummary(null);
              setImportOpen(true);
            }}
          >
            Import leads
          </Button>
          <Link to="/crm">
            <Button leftIcon={<Plus className="h-4 w-4" />}>Add lead</Button>
          </Link>
        </div>
      </div>

      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            placeholder="Search by name, phone, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search leads"
          />
          <Select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            aria-label="Filter by stage"
          >
            <option value="ALL">All stages</option>
            {LEAD_STAGES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STAGE_LABELS[s]}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            onClick={() => {
              setSearch("");
              setStage("ALL");
            }}
          >
            Clear filters
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <ErrorState message="Could not load leads." onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState
          title="No leads match your filters"
          description="Try clearing your search or adding a new lead."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("");
            setStage("ALL");
          }}
        />
      ) : (
        <Table>
          <thead className="bg-[#F6F7F4] text-[13px] font-semibold text-[#52635F]">
            <tr>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Requirements</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5DDD9]">
            {data.items.map((lead) => {
              const temp = getLeadTemperature(lead.score);
              return (
                <tr key={lead.id} className="hover:bg-[#F6F7F4]/60">
                  <td className="px-4 py-3">
                    <Link
                      to={`/crm/leads/${lead.id}`}
                      className="font-bold text-[#0A302C] hover:text-[#0F4C45] hover:underline"
                    >
                      {lead.name}
                    </Link>
                    <p className="text-[12px] text-[#52635F]">{lead.phone}</p>
                  </td>
                  <td className="px-4 py-3 text-[#17211F]">
                    {lead.configuration || "—"} • {lead.budgetText || "Budget TBD"}
                    <p className="text-[12px] text-[#52635F]">
                      {lead.preferredLocation || lead.project?.name || "Hyderabad"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="teal">
                      {LEAD_STAGE_LABELS[lead.stage as keyof typeof LEAD_STAGE_LABELS] ?? lead.stage}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={temp === "Hot" ? "hot" : temp === "Warm" ? "warm" : "cold"}>
                      {temp} ({lead.score})
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-[#52635F]">{lead.source}</td>
                  <td className="px-4 py-3 text-[13px] text-[#17211F]">
                    {lead.owner?.name || "Unassigned"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import leads (CSV)"
        description="Preview validates phone numbers and detects duplicate merges before committing."
      >
        <div className="space-y-4">
          <Textarea
            label="CSV rows (name,phone,preferredLocation,configuration,budgetText)"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="font-mono text-[13px]"
          />
          {importSummary && (
            <div className="rounded-[8px] bg-[#DDE8E2]/70 px-3.5 py-2.5 text-[14px] text-[#0A302C]">
              {importSummary}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              loading={importMutation.isPending}
              onClick={() => importMutation.mutate("preview")}
            >
              Preview
            </Button>
            <Button
              loading={importMutation.isPending}
              onClick={() => importMutation.mutate("commit")}
            >
              Commit import
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
