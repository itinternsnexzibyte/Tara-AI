import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Badge, Button, Card, EmptyState } from "@tara/ui";
import { DataTable, dateTime, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";
import { ProjectDialog, UnitDialog, type Project, type Unit } from "./PropertyDialogs.js";
import { ProjectMedia } from "./ProjectMedia.js";

export function PropertiesAdminPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  return id ? <ProjectAdmin id={id} onBack={() => setParams({})} /> : <ProjectList onOpen={(p) => setParams({ id: p })} />;
}

function ProjectList({ onOpen }: { onOpen: (id: string) => void }) {
  const { can } = useAuth();
  const query = useApi<{ items: Project[] }>("/api/projects");
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader title="Properties" description="Projects, units, prices and media. The website and Tara read the same records.">
        {can("projects.manage") && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
            Add project
          </Button>
        )}
      </PageHeader>
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No projects yet" description="Add your first project to show it on the website." />
          ) : (
            <DataTable head={["Project", "Type", "Price range", "Status", "Approvals", "Action"]}>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <p className="font-bold text-[#0A302C]">{p.name}</p>
                    <p className="text-[12px] text-[#52635F]">{p.location.name}</p>
                  </td>
                  <td>{label(p.propertyType)}</td>
                  <td className="whitespace-nowrap">
                    {formatPriceInr(p.minPricePaise)} – {formatPriceInr(p.maxPricePaise)}
                  </td>
                  <td>
                    <Badge tone={p.status === "ARCHIVED" ? "neutral" : "teal"}>{label(p.status)}</Badge>
                  </td>
                  <td>
                    <Badge tone={p.approvalVerified ? "teal" : "warm"}>{p.approvalVerified ? "Verified" : "Not verified"}</Badge>
                  </td>
                  <td>
                    <Button size="sm" variant="secondary" onClick={() => onOpen(p.id)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
      {adding && <ProjectDialog onClose={(created) => (created ? onOpen(created) : setAdding(false))} />}
    </div>
  );
}

function ProjectAdmin({ id, onBack }: { id: string; onBack: () => void }) {
  const { can } = useAuth();
  const query = useApi<{ project: Project & { units: Unit[] } }>(`/api/projects/${id}`);
  const [dialog, setDialog] = useState<"project" | "new-unit" | Unit | null>(null);
  const [historyOf, setHistoryOf] = useState<Unit | null>(null);
  const { run, pending, notice } = useAction();
  const manage = can("projects.manage");
  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F4C45] hover:underline">
        <ArrowLeft className="h-4 w-4" /> All projects
      </button>
      <QueryView query={query}>
        {({ project }) => (
          <>
            <PageHeader title={project.name} description={`${project.address} • ${label(project.status)}`}>
              <a href={`/projects/${project.slug}`} target="_blank" rel="noreferrer" className="self-center text-[14px] font-bold text-[#0F4C45] hover:underline">
                View on website
              </a>
              {manage && <Button onClick={() => setDialog("project")}>Edit project</Button>}
            </PageHeader>
            <Notice value={notice} />
            <Card className="space-y-3 text-[14px]">
              <h2 className="text-[16px] font-bold">Approvals</h2>
              <p>{project.rawApprovals || "No approval details entered."}</p>
              <p className="text-[#52635F]">
                {project.approvalVerified
                  ? `Verified ${dateTime(project.approvalVerifiedAt)}. Shown on the website and quoted by Tara.`
                  : "Not verified, so the website and Tara do not claim any approval for this project."}
              </p>
              {manage && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={pending}
                  disabled={!project.approvalVerified && !project.rawApprovals}
                  onClick={() => {
                    if (!project.approvalVerified && !window.confirm(`Have you checked the original approval documents for: ${project.rawApprovals}?`)) return;
                    run({ method: "PATCH", path: `/api/projects/${project.id}`, body: { approvalVerified: !project.approvalVerified }, done: "Approval status updated." });
                  }}
                >
                  {project.approvalVerified ? "Withdraw verification" : "Mark as verified"}
                </Button>
              )}
            </Card>

            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#0A302C]">Units ({project.units.length})</h2>
              {manage && (
                <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new-unit")}>
                  Add unit
                </Button>
              )}
            </div>
            {project.units.length === 0 ? (
              <EmptyState title="No units yet" description="Units appear on the project page as soon as you add them." />
            ) : (
              <DataTable head={["Unit", "Type", "Area", "Price", "Facing", "Status", "Action"]}>
                {project.units.map((u) => (
                  <tr key={u.id}>
                    <td className="font-bold">
                      {u.number}
                      {u.floor !== null && <p className="text-[12px] font-normal text-[#52635F]">Floor {u.floor}</p>}
                    </td>
                    <td>{u.config}</td>
                    <td className="whitespace-nowrap">{u.areaSqft} sq ft</td>
                    <td className="whitespace-nowrap">{formatPriceInr(u.pricePaise)}</td>
                    <td>{u.facing ?? "—"}</td>
                    <td>
                      <Badge tone={u.status === "AVAILABLE" ? "teal" : "warm"}>{label(u.status)}</Badge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {manage && (
                          <Button size="sm" variant="secondary" onClick={() => setDialog(u)}>
                            Edit
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" aria-expanded={historyOf?.id === u.id} onClick={() => setHistoryOf(historyOf?.id === u.id ? null : u)}>
                          History
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </DataTable>
            )}
            {historyOf && <UnitHistory unit={historyOf} />}
            <ProjectMedia project={project} manage={manage} />
            {dialog === "project" && <ProjectDialog project={project} onClose={() => setDialog(null)} />}
            {dialog && dialog !== "project" && <UnitDialog projectId={project.id} unit={dialog === "new-unit" ? undefined : dialog} onClose={() => setDialog(null)} />}
          </>
        )}
      </QueryView>
    </div>
  );
}

interface HistoryItem {
  id: string;
  createdAt: string;
  [key: string]: unknown;
}
function UnitHistory({ unit }: { unit: Unit }) {
  const query = useApi<{ items: HistoryItem[] }>(`/api/units/${unit.id}/history`);
  return (
    <Card>
      <h3 className="mb-3 text-[16px] font-bold">History of {unit.number}</h3>
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="text-[14px] text-[#52635F]">No changes recorded.</p>
          ) : (
            <ul className="space-y-2 text-[14px]">
              {items.map((h) => (
                <li key={h.id}>
                  <strong>{dateTime(h.createdAt)}</strong> {historyText(h)}
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </Card>
  );
}
function historyText(h: HistoryItem): string {
  const parts: string[] = [];
  if (h.fromStatus !== h.toStatus) parts.push(`${label(String(h.fromStatus ?? "NEW"))} → ${label(String(h.toStatus))}`);
  if (typeof h.toPricePaise === "number" && h.fromPricePaise !== h.toPricePaise) {
    parts.push(`${typeof h.fromPricePaise === "number" ? formatPriceInr(h.fromPricePaise) : "New price"} → ${formatPriceInr(h.toPricePaise)}`);
  }
  if (h.note) parts.push(String(h.note));
  return parts.join(" • ") || "Updated";
}
