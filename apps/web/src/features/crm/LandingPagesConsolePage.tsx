import React, { useState } from "react";
import { Download, Plus } from "lucide-react";
import { Badge, Button, Dialog, EmptyState, Input, Select } from "@tara/ui";
import { CheckField, DataTable, errorText, FormButtons, formValues, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { ProjectSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { downloadFile } from "../../lib/api.js";

interface LandingPage {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  projectId: string;
  campaignId: string | null;
  projectName: string | null;
  campaignName: string | null;
  videoUrl: string | null;
  images: string[];
  whatsappEnabled: boolean;
  active: boolean;
  viewsCount: number;
  enquiriesCount: number;
}

export function LandingPagesConsolePage() {
  const { can } = useAuth();
  const manage = can("campaigns.manage");
  const query = useApi<{ items: LandingPage[] }>("/api/landing-pages");
  const [dialog, setDialog] = useState<"new" | LandingPage | null>(null);
  const { run, pending, notice, setNotice } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Landing pages" description="One page per ad or hoarding. Every enquiry is linked to the page and its campaign.">
        {manage && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>
            New page
          </Button>
        )}
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No landing pages yet" description="Create one for a project and share its link or QR code." />
          ) : (
            <DataTable head={["Page", "Project", "Views", "Enquiries", "Enquiry rate", "Status", "Action"]}>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <a href={`/lp/${p.slug}`} target="_blank" rel="noreferrer" className="font-bold text-[#0F4C45] hover:underline">
                      {p.title}
                    </a>
                    <p className="text-[12px] text-[#52635F]">/lp/{p.slug}</p>
                  </td>
                  <td>
                    {p.projectName ?? "—"}
                    {p.campaignName && <p className="text-[12px] text-[#52635F]">{p.campaignName}</p>}
                  </td>
                  <td>{p.viewsCount}</td>
                  <td>{p.enquiriesCount}</td>
                  <td>{p.viewsCount > 0 ? `${Math.round((p.enquiriesCount / p.viewsCount) * 100)}%` : "—"}</td>
                  <td>
                    <Badge tone={p.active ? "teal" : "neutral"}>{p.active ? "Live" : "Off"}</Badge>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() => downloadFile(`/api/landing-pages/${p.id}/qr.svg`, `${p.slug}-qr.svg`).catch((err) => setNotice({ ok: false, text: errorText(err) }))}
                      >
                        QR code
                      </Button>
                      {manage && (
                        <>
                          <Button size="sm" variant="secondary" onClick={() => setDialog(p)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={pending}
                            onClick={() => run({ method: "PATCH", path: `/api/landing-pages/${p.id}`, body: { active: !p.active }, done: p.active ? "Page switched off." : "Page is live." })}
                          >
                            {p.active ? "Switch off" : "Switch on"}
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </DataTable>
          )
        }
      </QueryView>
      {dialog && <PageDialog page={dialog === "new" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function PageDialog({ page: p, onClose }: { page?: LandingPage; onClose: () => void }) {
  const { run, pending, notice, fields } = useAction();
  const [whatsapp, setWhatsapp] = useState(p?.whatsappEnabled ?? true);
  const [title, setTitle] = useState(p?.title ?? "");
  const campaigns = useApi<{ items: Array<{ id: string; name: string }> }>("/api/campaigns").data?.items ?? [];
  const suggested = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <Dialog open onClose={onClose} title={p ? "Edit landing page" : "New landing page"} maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: p ? "PATCH" : "POST",
            path: p ? `/api/landing-pages/${p.id}` : "/api/landing-pages",
            body: {
              title: v.title,
              subtitle: v.subtitle ?? "",
              slug: v.slug ?? suggested,
              projectId: v.projectId,
              campaignId: v.campaignId ?? null,
              videoUrl: v.videoUrl ?? "",
              images: (v.images ?? "").split(/\s+/).filter(Boolean),
              whatsappEnabled: whatsapp,
            },
            then: onClose,
          });
        }}
      >
        <Notice value={notice} />
        <Input label="Headline" name="title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} error={fields.title} />
        <Input label="Second line" name="subtitle" defaultValue={p?.subtitle ?? ""} />
        <Input label="Web address, after /lp/" name="slug" pattern="[a-z0-9\-]+" placeholder={suggested} defaultValue={p?.slug} error={fields.slug} hint={p ? "Changing this breaks links and QR codes you already shared." : "Small letters, numbers and dashes."} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ProjectSelect name="projectId" required blank="Choose a project" key={p?.projectId ?? "new"} defaultValue={p?.projectId ?? ""} />
          <Select label="Campaign" name="campaignId" key={campaigns.length} defaultValue={p?.campaignId ?? ""}>
            <option value="">No campaign</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <Input label="Video link (YouTube)" name="videoUrl" type="url" defaultValue={p?.videoUrl ?? ""} />
        <Input label="Image links, separated by spaces" name="images" defaultValue={p?.images.join(" ")} hint="Leave empty to use the project's photos." />
        <CheckField text="Show the WhatsApp button" checked={whatsapp} onChange={setWhatsapp} />
        <FormButtons onCancel={onClose} pending={pending} />
      </form>
    </Dialog>
  );
}
