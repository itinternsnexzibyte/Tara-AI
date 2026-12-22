import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getLeadTemperature, LEAD_STAGE_LABELS, LEAD_STAGES, type LeadStage } from "@tara/shared";
import { Badge, Button, ErrorState, Skeleton } from "@tara/ui";
import { Notice, useAction } from "../../components/CrmKit.js";
import { apiFetch } from "../../lib/api.js";
import { LostDialog } from "./LeadDialogs.js";

const PIPELINE_COLUMNS = LEAD_STAGES.map((stage) => ({ stage, label: LEAD_STAGE_LABELS[stage] }));

interface PipelineLead {
  id: string;
  name: string;
  stage: LeadStage;
  score: number;
  configuration: string | null;
  budgetText: string | null;
  preferredLocation: string | null;
  ownerId: string | null;
  projectId: string | null;
  email: string | null;
}

export function PipelinePage() {
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm-pipeline"],
    queryFn: () => apiFetch<{ items: PipelineLead[]; pagination: { total: number } }>("/api/leads?limit=100"),
  });

  const { run, notice, setNotice } = useAction();
  const [losing, setLosing] = useState<PipelineLead | null>(null);
  function move(id: string, stage: LeadStage) {
    const lead = data?.items.find((l) => l.id === id);
    if (!lead || lead.stage === stage) return;
    if (stage === "LOST") setLosing(lead);
    else run({ method: "PATCH", path: `/api/leads/${id}`, body: { stage }, done: `${lead.name} moved to ${LEAD_STAGE_LABELS[stage]}.` });
  }

  if (isLoading) return <Skeleton className="h-[460px]" />;
  if (error || !data) return <ErrorState message="Could not load pipeline." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Pipeline
          </h1>
          <p className="text-[14px] text-[#52635F]">
            Drag and drop leads between stages, or use the keyboard-accessible &ldquo;Move to&rdquo;
            menu on any card.
          </p>
        </div>
        <Link to="/crm/leads">
          <Button variant="secondary">All leads</Button>
        </Link>
      </div>

      <Notice value={notice} />
      {data.pagination.total > data.items.length && (
        <p className="text-[13px] text-[#52635F]">
          Showing the {data.items.length} highest-scoring of {data.pagination.total} leads. Use the Leads page to find the others.
        </p>
      )}

      <div className="grid auto-cols-[minmax(250px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-3" role="region" aria-label="Pipeline columns" tabIndex={0}>
        {PIPELINE_COLUMNS.map((col) => {
          const cards = data.items.filter((l) => l.stage === col.stage);
          return (
            <div
              key={col.stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingId) {
                  move(draggingId, col.stage);
                  setDraggingId(null);
                }
              }}
              className="flex min-h-[420px] flex-col rounded-[14px] bg-[#E6E6E6] border border-[#D0D1DB] p-3"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-[14px] font-bold text-[#0A302C]">
                  {col.label} ({cards.length})
                </h2>
              </div>

              <div className="space-y-3 flex-1">
                {cards.map((lead) => {
                  const temp = getLeadTemperature(lead.score);
                  return (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggingId(lead.id)}
                      onDragEnd={() => setDraggingId(null)}
                      className="cursor-grab rounded-[12px] border border-[#D5DDD9] bg-white p-3.5 active:cursor-grabbing"
                    >
                      <Link
                        to={`/crm/leads/${lead.id}`}
                        className="text-[15px] font-bold text-[#0A302C] hover:text-[#0F4C45] hover:underline"
                      >
                        {lead.name}
                      </Link>
                      <p className="mt-0.5 text-[13px] text-[#52635F]">
                        {lead.configuration || "Property"}, {lead.budgetText || "TBD"}
                      </p>
                      <div className="mt-2.5 space-y-2">
                        <Badge tone={temp === "Hot" ? "hot" : temp === "Warm" ? "warm" : "cold"}>
                          {temp}
                        </Badge>
                        <select
                          aria-label={`Move ${lead.name} to stage`}
                          value={lead.stage}
                          onChange={(e) => move(lead.id, e.target.value as LeadStage)}
                          className="h-9 w-full rounded-[6px] border border-[#D5DDD9] bg-[#F6F7F4] px-2.5 text-[12px] font-medium text-[#17211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8863B]"
                        >
                          {PIPELINE_COLUMNS.map((opt) => (
                            <option key={opt.stage} value={opt.stage}>
                              Move to: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {losing && (
        <LostDialog
          lead={losing}
          onClose={(text) => {
            setLosing(null);
            if (text) setNotice({ ok: true, text });
          }}
        />
      )}
    </div>
  );
}
