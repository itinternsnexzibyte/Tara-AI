import React, { useState } from "react";
import { Button, Card, Input } from "@tara/ui";
import { errorText, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { LeadPicker, type LeadOption } from "../../components/pickers.js";
import { downloadFile } from "../../lib/api.js";

export function PrivacyPage() {
  const [lead, setLead] = useState<LeadOption | null>(null);
  const [confirm, setConfirm] = useState("");
  const [bulkConfirm, setBulkConfirm] = useState("");
  const due = useApi<{ lostLeadMonths: number; due: number }>("/api/privacy/retention");
  const { run, pending, notice, setNotice } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Customer data" description="Answer a customer who asks for their data or wants it erased." />
      <Notice value={notice} />
      <Card className="space-y-4">
        <h2 className="text-[18px] font-bold">One customer</h2>
        <LeadPicker value={lead} onPick={setLead} />
        <Button
          variant="secondary"
          disabled={!lead}
          onClick={() => downloadFile(`/api/privacy/leads/${lead!.id}/export`, "customer-data.json").catch((err) => setNotice({ ok: false, text: errorText(err) }))}
        >
          Download their data
        </Button>
        <form
          className="space-y-3 border-t border-[#D5DDD9] pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            run({
              method: "POST",
              path: `/api/privacy/leads/${lead!.id}/erase`,
              body: { confirm },
              done: "Personal details, messages and recordings were erased.",
              then: () => {
                setLead(null);
                setConfirm("");
              },
            });
          }}
        >
          <p className="text-[14px]">
            Erasing removes the name, phone, email, messages, transcripts and notes{lead ? ` of ${lead.name}` : ""}. Sales totals stay. It cannot be undone.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <Input label="Type ERASE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <Button type="submit" variant="destructive" loading={pending} disabled={!lead || confirm !== "ERASE"}>
              Erase
            </Button>
          </div>
        </form>
      </Card>
      <Card className="space-y-4">
        <h2 className="text-[18px] font-bold">Old lost leads</h2>
        <QueryView query={due}>
          {(d) =>
            d.due === 0 ? (
              <p className="text-[14px]">No lost lead is older than {d.lostLeadMonths} months.</p>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  run({
                    method: "POST",
                    path: "/api/privacy/retention/run",
                    body: { confirm: bulkConfirm },
                    done: (r: { erased: number; remaining: number }) => `${r.erased} leads erased, ${r.remaining} left.`,
                    then: () => setBulkConfirm(""),
                  });
                }}
              >
                <p className="text-[14px]">
                  {d.due} lost leads have not changed for more than {d.lostLeadMonths} months. Erasing their details cannot be undone.
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <Input label="Type ERASE to confirm" value={bulkConfirm} onChange={(e) => setBulkConfirm(e.target.value)} />
                  <Button type="submit" variant="destructive" loading={pending} disabled={bulkConfirm !== "ERASE"}>
                    Erase {d.due} leads
                  </Button>
                </div>
              </form>
            )
          }
        </QueryView>
      </Card>
    </div>
  );
}
