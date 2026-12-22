import React, { useState } from "react";
import { Plus } from "lucide-react";
import { TEMPLATE_VARIABLES } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { FormButtons, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";

interface Template {
  id: string;
  name: string;
  channel: string;
  language: string;
  purpose: string;
  subject: string | null;
  body: string;
  status: string;
  providerTemplateId: string | null;
}
const PURPOSE: Record<string, string> = { GENERAL: "Sent by staff", FOLLOW_UP: "Automatic follow-ups", VISIT_REMINDER: "Visit reminders" };

export function TemplatesPage() {
  const query = useApi<{ items: Template[] }>("/api/message-templates");
  const [dialog, setDialog] = useState<"new" | Template | null>(null);
  const { run, pending, notice } = useAction();
  const setStatus = (t: Template, status: string, done: string) => run({ method: "PATCH", path: `/api/message-templates/${t.id}`, body: { status }, done });
  return (
    <div className="space-y-6">
      <PageHeader title="Message templates" description="Only approved templates can be sent. Editing one puts it back to draft.">
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog("new")}>
          New template
        </Button>
      </PageHeader>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No templates yet" description="Create templates for follow-ups and visit reminders so Tara can send them." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {items.map((t) => (
                <Card key={t.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-bold">{t.name}</h2>
                      <p className="text-[13px] text-[#52635F]">
                        {label(t.channel)} • {t.language === "te" ? "Telugu" : "English"} • {PURPOSE[t.purpose]}
                      </p>
                    </div>
                    <Badge tone={t.status === "APPROVED" ? "teal" : "warm"}>{label(t.status)}</Badge>
                  </div>
                  <p className="whitespace-pre-wrap rounded-[8px] bg-[#F6F7F4] p-3 text-[14px]">{t.body}</p>
                  <div className="flex flex-wrap gap-2">
                    {t.status !== "APPROVED" && (
                      <Button size="sm" disabled={pending} onClick={() => setStatus(t, "APPROVED", "Template approved.")}>
                        Approve
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setDialog(t)}>
                      Edit
                    </Button>
                    {t.status !== "ARCHIVED" && (
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => setStatus(t, "ARCHIVED", "Template archived.")}>
                        Archive
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </QueryView>
      {dialog && <TemplateDialog template={dialog === "new" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function TemplateDialog({ template: t, onClose }: { template?: Template; onClose: () => void }) {
  const { run, pending, notice, fields } = useAction();
  const [channel, setChannel] = useState(t?.channel ?? "WHATSAPP");
  return (
    <Dialog open onClose={onClose} title={t ? `Edit ${t.name}` : "New template"} maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => run({ method: t ? "PATCH" : "POST", path: `/api/message-templates${t ? `/${t.id}` : ""}`, body: formValues(e), then: onClose })}
      >
        <Notice value={notice} />
        <Input label="Name" name="name" required minLength={2} defaultValue={t?.name} error={fields.name} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Channel" name="channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
            <option value="EMAIL">Email</option>
          </Select>
          <Select label="Language" name="language" defaultValue={t?.language}>
            <option value="en">English</option>
            <option value="te">Telugu</option>
          </Select>
          <Select label="Used for" name="purpose" defaultValue={t?.purpose}>
            {Object.entries(PURPOSE).map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </Select>
        </div>
        {channel === "EMAIL" && <Input label="Subject" name="subject" required defaultValue={t?.subject ?? ""} />}
        <Textarea label="Message" name="body" required minLength={5} maxLength={1600} className="min-h-[140px]" defaultValue={t?.body} error={fields.body} />
        <p className="text-[13px] text-[#52635F]">You can use: {TEMPLATE_VARIABLES.map((v) => `{{${v}}}`).join("  ")}</p>
        {channel === "WHATSAPP" && (
          <Input
            label="Approved name at Meta or Twilio"
            name="providerTemplateId"
            defaultValue={t?.providerTemplateId ?? ""}
            hint="WhatsApp needs its own approval before a template can start a conversation. The placeholders must be in the same order there."
          />
        )}
        <FormButtons onCancel={onClose} pending={pending} />
      </form>
    </Dialog>
  );
}
