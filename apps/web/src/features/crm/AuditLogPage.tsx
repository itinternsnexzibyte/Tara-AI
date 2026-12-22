import React, { useState } from "react";
import { EmptyState, Input } from "@tara/ui";
import { DataTable, dateTime, label, PageHeader, QueryView, useApi } from "../../components/CrmKit.js";
import { Pager } from "./LeadsPage.js";

interface Item {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  detailJson: string | null;
  createdAt: string;
  user: { name: string } | null;
}

export function AuditLogPage() {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const query = useApi<{ items: Item[]; pagination: { pages: number } }>(`/api/audit-logs?page=${page}&action=${encodeURIComponent(action.trim().replace(/\s+/g, "_"))}`);
  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Who changed what, and when. Entries cannot be edited." />
      <div className="max-w-sm">
        <Input
          label="Find an action"
          placeholder="login, exported, unit…"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <QueryView query={query}>
        {({ items, pagination }) =>
          items.length === 0 ? (
            <EmptyState title="No entries found" description="Try a shorter word." />
          ) : (
            <>
              <DataTable head={["Time", "Person", "Action", "Record", "Details"]}>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="whitespace-nowrap text-[13px]">{dateTime(i.createdAt)}</td>
                    <td>{i.user?.name ?? "System"}</td>
                    <td className="font-medium">{label(i.action)}</td>
                    <td className="text-[13px]">{label(i.entityType)}</td>
                    <td className="max-w-[360px] break-words text-[12px] text-[#52635F]">{i.detailJson && i.detailJson !== "{}" ? i.detailJson : "—"}</td>
                  </tr>
                ))}
              </DataTable>
              {pagination.pages > 1 && <Pager page={page} pages={pagination.pages} onPage={setPage} />}
            </>
          )
        }
      </QueryView>
    </div>
  );
}
