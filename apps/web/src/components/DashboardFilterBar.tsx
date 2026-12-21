import React from "react";
import { useSearchParams } from "react-router-dom";
import { LEAD_SOURCES } from "@tara/shared";
import { Button, Card, Input, Select } from "@tara/ui";

export interface DashboardFilterBarProps {
  projects: Array<{ id: string; name: string }>;
  executives?: Array<{ id: string; name: string }>;
  showExecutiveFilter?: boolean;
  showGranularity?: boolean;
}

export function DashboardFilterBar({
  projects,
  executives = [],
  showExecutiveFilter = false,
  showGranularity = false,
}: DashboardFilterBarProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const projectId = searchParams.get("projectId") || "ALL";
  const source = searchParams.get("source") || "ALL";
  const ownerId = searchParams.get("ownerId") || "ALL";
  const granularity = searchParams.get("granularity") || "weekly";

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "ALL") next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  }

  function clearAll() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  return (
    <Card padding="sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
        <Input
          label="From date"
          type="date"
          value={from}
          onChange={(e) => updateParam("from", e.target.value)}
        />
        <Input
          label="To date"
          type="date"
          value={to}
          onChange={(e) => updateParam("to", e.target.value)}
        />
        <Select
          label="Project"
          value={projectId}
          onChange={(e) => updateParam("projectId", e.target.value)}
        >
          <option value="ALL">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select
          label="Lead source"
          value={source}
          onChange={(e) => updateParam("source", e.target.value)}
        >
          <option value="ALL">All sources</option>
          {LEAD_SOURCES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </Select>

        {showExecutiveFilter && (
          <Select
            label="Executive"
            value={ownerId}
            onChange={(e) => updateParam("ownerId", e.target.value)}
          >
            <option value="ALL">All executives</option>
            <option value="UNASSIGNED">Unassigned</option>
            {executives.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </Select>
        )}

        {showGranularity && (
          <Select
            label="Trend"
            value={granularity}
            onChange={(e) => updateParam("granularity", e.target.value)}
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
        )}

        <Button variant="secondary" onClick={clearAll} className="w-full">
          Reset filters
        </Button>
      </div>
    </Card>
  );
}
