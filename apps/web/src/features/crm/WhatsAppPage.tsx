import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { Badge, Button, Card } from "@tara/ui";
import { formValues, Notice, PageHeader, useAction, useApi } from "../../components/CrmKit.js";
import { LeadPicker, type LeadOption } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { MessageFields, sendResult } from "./LeadDialogs.js";

export function WhatsAppPage() {
  const { can } = useAuth();
  const [lead, setLead] = useState<LeadOption | null>(null);
  const { run, pending, notice, setNotice } = useAction();
  const status = useApi<{ items: Array<{ id: string; name: string; configured: boolean }> }>("/api/integrations", can("integrations.view")).data?.items.filter((i) =>
    ["whatsapp", "sms", "email"].includes(i.id)
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Send a message" description="WhatsApp, SMS or email to one customer. Consent, opt-out and do-not-disturb are checked before anything is sent.">
        {can("templates.manage") && (
          <Link to="/crm/templates" className="self-center text-[14px] font-bold text-[#0F4C45] hover:underline">
            Manage templates
          </Link>
        )}
        <Link to="/crm/conversations" className="self-center text-[14px] font-bold text-[#0F4C45] hover:underline">
          Open conversations
        </Link>
      </PageHeader>
      {status && (
        <div className="flex flex-wrap gap-2">
          {status.map((s) => (
            <Badge key={s.id} tone={s.configured ? "teal" : "warm"}>
              {s.name}: {s.configured ? "connected" : "not connected"}
            </Badge>
          ))}
        </div>
      )}
      <Card className="max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(e) =>
            run({ method: "POST", path: "/api/whatsapp/send", body: { ...formValues(e), leadId: lead?.id }, then: (r: Parameters<typeof sendResult>[0]) => setNotice(sendResult(r)) })
          }
        >
          <Notice value={notice} />
          <LeadPicker value={lead} onPick={setLead} />
          {lead?.optedOut && <p className="text-[14px] font-medium text-[#B23A32]">This customer opted out and cannot be messaged.</p>}
          <MessageFields />
          <Button type="submit" loading={pending} disabled={!lead || lead.optedOut} rightIcon={<Send className="h-4 w-4" />}>
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}
