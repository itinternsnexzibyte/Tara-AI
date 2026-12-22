import React, { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Badge, Button, Card, EmptyState, Select } from "@tara/ui";
import { dateTime, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";
import { MessageFields, sendResult } from "./LeadDialogs.js";

interface Message {
  id: string;
  sender: string;
  content: string;
  status: string;
  error: string | null;
  createdAt: string;
}
interface Conversation {
  id: string;
  channel: string;
  status: string;
  updatedAt: string;
  assignedToId: string | null;
  handoffReason: string | null;
  lead: { id: string; name: string; phone: string; optedOut: boolean } | null;
  messages: Message[];
}
const STATUS: Record<string, string> = { ACTIVE: "Tara is answering", HANDED_OFF: "Needs a person", CLOSED: "Closed" };

export function ConversationsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const status = params.get("status") ?? "";
  const channel = params.get("channel") ?? "";
  const query = useApi<{ items: Conversation[] }>(`/api/conversations?status=${status || "ALL"}&channel=${channel || "ALL"}`);
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Conversations" description="Everything customers and Tara said. Take over to answer yourself; Tara stays quiet until you hand back." />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`space-y-3 lg:col-span-4 lg:block ${id ? "hidden" : ""}`}>
          <div className="grid grid-cols-2 gap-2">
            <Select label="Status" value={status} onChange={(e) => set("status", e.target.value)}>
              <option value="">All</option>
              {Object.entries(STATUS).map(([k, text]) => (
                <option key={k} value={k}>
                  {text}
                </option>
              ))}
            </Select>
            <Select label="Channel" value={channel} onChange={(e) => set("channel", e.target.value)}>
              <option value="">All</option>
              {["WEB_CHAT", "WHATSAPP", "SMS", "EMAIL", "VOICE"].map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </Select>
          </div>
          <QueryView query={query}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState title="No conversations" description="Website chats, WhatsApp, SMS and email appear here." />
              ) : (
                <ul className="max-h-[70vh] space-y-2 overflow-y-auto">
                  {items.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-current={c.id === id}
                        onClick={() => set("id", c.id)}
                        className={`w-full rounded-[10px] border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] ${
                          c.id === id ? "border-[#4169E1] bg-[#EBF0FF]" : "border-[#D5DDD9] bg-white hover:bg-[#F6F7F4]"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <strong className="truncate text-[14px]">{c.lead?.name ?? "Website visitor"}</strong>
                          <Badge tone={c.status === "HANDED_OFF" ? "hot" : "neutral"}>{label(c.channel)}</Badge>
                        </span>
                        <span className="mt-1 block truncate text-[13px] text-[#52635F]">{c.messages[0]?.content}</span>
                        <span className="text-[12px] text-[#52635F]">{dateTime(c.updatedAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryView>
        </div>
        <div className={`lg:col-span-8 lg:block ${id ? "" : "hidden"}`}>
          {id ? (
            <Thread key={id} id={id} onBack={() => set("id", null)} />
          ) : (
            <EmptyState title="Choose a conversation" description="Its messages open here." />
          )}
        </div>
      </div>
    </div>
  );
}

type Detail = Conversation & { assignee: { id: string; name: string } | null; freeTextOpen: boolean };

function Thread({ id, onBack }: { id: string; onBack: () => void }) {
  const { user, can } = useAuth();
  const query = useQuery({
    queryKey: ["api", "conversation", id],
    queryFn: () => apiFetch<{ conversation: Detail }>(`/api/conversations/${id}`),
    refetchInterval: 5000,
  });
  const { run, pending, notice, setNotice } = useAction();
  const list = useRef<HTMLDivElement>(null);
  const count = query.data?.conversation.messages.length;
  useEffect(() => list.current?.scrollTo({ top: list.current.scrollHeight }), [count]);

  return (
    <QueryView query={query}>
      {({ conversation: c }) => {
        const mine = c.assignedToId === user?.id;
        const canReply = mine && ["WEB_CHAT", "WHATSAPP", "SMS", "EMAIL"].includes(c.channel) && !c.lead?.optedOut;
        return (
          <Card className="space-y-4">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 py-2 text-[14px] font-medium text-[#0F4C45] lg:hidden">
              <ArrowLeft className="h-4 w-4" /> All conversations
            </button>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold">
                  {c.lead ? (
                    <Link to={`/crm/leads/${c.lead.id}`} className="hover:underline">
                      {c.lead.name}
                    </Link>
                  ) : (
                    "Website visitor"
                  )}
                </h2>
                <p className="text-[13px] text-[#52635F]">
                  {label(c.channel)} • {c.assignee ? `${c.assignee.name} is answering` : STATUS[c.status]}
                  {c.handoffReason && !c.assignee ? ` • ${c.handoffReason}` : ""}
                </p>
              </div>
              {can("conversations.reply") && (
                <div className="flex flex-wrap gap-2">
                  {!mine && (
                    <Button size="sm" loading={pending} onClick={() => run({ method: "POST", path: `/api/conversations/${id}/take-over`, done: "You are answering now. Tara is quiet." })}>
                      Take over
                    </Button>
                  )}
                  {c.status !== "ACTIVE" && (
                    <Button size="sm" variant="secondary" loading={pending} onClick={() => run({ method: "POST", path: `/api/conversations/${id}/release`, body: {}, done: "Tara is answering again." })}>
                      Hand back to Tara
                    </Button>
                  )}
                  {c.status !== "CLOSED" && (
                    <Button size="sm" variant="secondary" loading={pending} onClick={() => run({ method: "POST", path: `/api/conversations/${id}/release`, body: { close: true }, done: "Conversation closed." })}>
                      Close
                    </Button>
                  )}
                </div>
              )}
            </div>
            <Notice value={notice} />
            <div ref={list} tabIndex={0} aria-label="Messages" className="max-h-[50vh] space-y-3 overflow-y-auto rounded-[10px] bg-[#F6F7F4] p-4">
              {c.messages.map((m) => {
                const customer = ["CUSTOMER", "USER"].includes(m.sender);
                return (
                  <div key={m.id} className={`flex ${customer ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[85%] rounded-[12px] px-3.5 py-2.5 text-[14px] ${customer ? "border border-[#D5DDD9] bg-white" : "bg-[#EBF0FF]"}`}>
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      <p className="mt-1 text-[12px] text-[#52635F]">
                        {customer ? "Customer" : m.sender === "HUMAN" ? "Staff" : "Tara"}, {dateTime(m.createdAt)}
                        {!customer && c.channel !== "WEB_CHAT" && c.channel !== "VOICE" && ` • ${label(m.status)}`}
                      </p>
                      {m.error && <p className="text-[12px] text-[#B23A32]">{m.error}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
            {canReply && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  const form = e.currentTarget;
                  run({
                    method: "POST",
                    path: `/api/conversations/${id}/reply`,
                    body: formValues(e),
                    then: (r: { provider?: { status: string; error?: string } }) => {
                      form.reset();
                      if (r.provider) setNotice(sendResult({ provider: r.provider }));
                    },
                  });
                }}
              >
                {c.channel === "WEB_CHAT" ? (
                  <textarea name="message" required maxLength={2000} aria-label="Your reply" placeholder="Write a reply" className="min-h-[88px] w-full rounded-[8px] border border-[#D5DDD9] p-3 text-[15px]" />
                ) : (
                  <>
                    {!c.freeTextOpen && <p className="text-[13px] font-medium text-[#B23A32]">The 24-hour WhatsApp window is closed. Choose an approved template.</p>}
                    <MessageFields channel={c.channel} withoutChannel />
                  </>
                )}
                <Button type="submit" loading={pending}>
                  Send reply
                </Button>
              </form>
            )}
          </Card>
        );
      }}
    </QueryView>
  );
}
