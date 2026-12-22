import React, { useState } from "react";
import { FileUp, Plus } from "lucide-react";
import { KNOWLEDGE_CATEGORIES } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { dateTime, errorText, FormButtons, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { ProjectSelect, useProjects } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { fileToBase64, mediaUrl } from "../../lib/api.js";

interface Entry {
  id: string;
  projectId: string | null;
  title: string;
  category: string;
  text: string;
  sourceRef: string | null;
  language: string;
  approved: boolean;
  version: number;
  lastVerifiedAt: string | null;
  project: { name: string } | null;
}
type Open = { kind: "edit"; entry?: Entry } | { kind: "history"; entry: Entry } | { kind: "upload" };

export function KnowledgePage() {
  const { can } = useAuth();
  const projects = useProjects();
  const [filter, setFilter] = useState("ALL");
  const [open, setOpen] = useState<Open | null>(null);
  const query = useApi<{ items: Entry[] }>(`/api/knowledge?projectId=${filter}`);
  const { run, pending, notice, setNotice } = useAction();
  const manage = can("knowledge.manage");
  const approve = can("knowledge.approve");
  const close = (text?: string) => {
    setOpen(null);
    if (text) setNotice({ ok: true, text });
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Tara's knowledge" description="Tara answers only from approved entries. New and edited entries wait for approval.">
        {manage && (
          <>
            <Button variant="secondary" leftIcon={<FileUp className="h-4 w-4" />} onClick={() => setOpen({ kind: "upload" })}>
              Upload document
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ kind: "edit" })}>
              Add entry
            </Button>
          </>
        )}
      </PageHeader>
      <div className="max-w-sm">
        <Select label="Show" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">Everything</option>
          <option value="COMPANY">Company-wide</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No entries" description="Add facts, answers and policies that Tara may use." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {items.map((k) => (
                <Card key={k.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-bold">{k.title}</h2>
                      <p className="text-[13px] text-[#52635F]">
                        {k.project?.name ?? "Company-wide"} • {label(k.category)} • {k.language === "te" ? "Telugu" : "English"} • version {k.version}
                      </p>
                    </div>
                    <Badge tone={k.approved ? "teal" : "warm"}>{k.approved ? "Approved" : "Waiting"}</Badge>
                  </div>
                  <p className="line-clamp-6 whitespace-pre-wrap text-[14px]">{k.text}</p>
                  <p className="text-[12px] text-[#52635F]">
                    {k.sourceRef && `Source: ${k.sourceRef}. `}
                    {k.lastVerifiedAt && `Checked ${dateTime(k.lastVerifiedAt)}.`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {approve && (
                      <Button
                        size="sm"
                        variant={k.approved ? "secondary" : "primary"}
                        disabled={pending}
                        onClick={() => run({ method: "PATCH", path: `/api/knowledge/${k.id}/approve`, body: { approved: !k.approved }, done: k.approved ? "Tara no longer uses this entry." : "Approved. Tara can use it now." })}
                      >
                        {k.approved ? "Withdraw" : "Approve"}
                      </Button>
                    )}
                    {manage && (
                      <Button size="sm" variant="secondary" onClick={() => setOpen({ kind: "edit", entry: k })}>
                        Edit
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setOpen({ kind: "history", entry: k })}>
                      History
                    </Button>
                    {approve && !k.approved && (
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => window.confirm(`Delete "${k.title}"?`) && run({ method: "DELETE", path: `/api/knowledge/${k.id}`, done: "Entry deleted." })}>
                        Delete
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </QueryView>
      <Documents />
      {open?.kind === "edit" && <EntryDialog entry={open.entry} onClose={close} />}
      {open?.kind === "history" && <HistoryDialog entry={open.entry} manage={manage} onClose={close} />}
      {open?.kind === "upload" && <UploadDialog onClose={close} />}
    </div>
  );
}

type Close = (text?: string) => void;

function CategorySelect({ value }: { value?: string }) {
  return (
    <Select label="Category" name="category" defaultValue={value ?? "FAQ"}>
      {KNOWLEDGE_CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {c === "FAQ" ? "FAQ" : label(c)}
        </option>
      ))}
    </Select>
  );
}
function LanguageSelect({ value }: { value?: string }) {
  return (
    <Select label="Language" name="language" defaultValue={value ?? "en"}>
      <option value="en">English</option>
      <option value="te">Telugu</option>
    </Select>
  );
}

function EntryDialog({ entry: k, onClose }: { entry?: Entry; onClose: Close }) {
  const { run, pending, notice, fields } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title={k ? "Edit entry" : "Add entry"} maxWidthClass="max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: k ? "PATCH" : "POST",
            path: `/api/knowledge${k ? `/${k.id}` : ""}`,
            body: { ...v, projectId: v.projectId ?? null },
            then: () => onClose("Saved. It needs approval before Tara uses it."),
          });
        }}
      >
        <Notice value={notice} />
        <Input label="Title" name="title" required minLength={2} defaultValue={k?.title} error={fields.title} />
        <div className="grid gap-4 sm:grid-cols-3">
          <ProjectSelect name="projectId" blank="Company-wide" key={k?.id ?? "new"} defaultValue={k?.projectId ?? ""} />
          <CategorySelect value={k?.category} />
          <LanguageSelect value={k?.language} />
        </div>
        <Textarea label="What Tara may say" name="text" required minLength={10} maxLength={4000} className="min-h-[180px]" defaultValue={k?.text} error={fields.text} />
        <Input label="Source" name="sourceRef" placeholder="Price sheet, January 2027" defaultValue={k?.sourceRef ?? ""} />
        <FormButtons onCancel={() => onClose()} pending={pending} />
      </form>
    </Dialog>
  );
}

function HistoryDialog({ entry, manage, onClose }: { entry: Entry; manage: boolean; onClose: Close }) {
  const query = useApi<{ items: Array<{ id: string; version: number; action: string; title: string; text: string; actor: string | null; createdAt: string }> }>(`/api/knowledge/${entry.id}/versions`);
  const { run, pending, notice } = useAction();
  return (
    <Dialog open onClose={() => onClose()} title={`History of ${entry.title}`} maxWidthClass="max-w-2xl">
      <Notice value={notice} />
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <p className="text-[14px]">No earlier versions.</p>
          ) : (
            <ol className="space-y-3">
              {items.map((v) => (
                <li key={v.id} className="rounded-[10px] border border-[#D5DDD9] p-3 text-[14px]">
                  <p className="font-bold">
                    Version {v.version}: {label(v.action)}
                  </p>
                  <p className="text-[12px] text-[#52635F]">
                    {v.actor ?? "System"}, {dateTime(v.createdAt)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap">{v.text}</p>
                  {manage && v.text !== entry.text && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2"
                      disabled={pending}
                      onClick={() => run({ method: "POST", path: `/api/knowledge/${entry.id}/restore`, body: { versionId: v.id }, then: () => onClose("Version restored. It needs approval.") })}
                    >
                      Restore
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          )
        }
      </QueryView>
    </Dialog>
  );
}

function UploadDialog({ onClose }: { onClose: Close }) {
  const [file, setFile] = useState<File | null>(null);
  const { run, pending, notice, setNotice } = useAction();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    const { file: _file, ...v } = formValues(e);
    if (!file) return;
    try {
      run({
        method: "POST",
        path: "/api/knowledge-documents",
        body: { ...v, filename: file.name, mimeType: file.type, base64Data: await fileToBase64(file) },
        then: (r: { document: { entriesCount: number; note: string | null } }) => onClose(r.document.note ?? `${r.document.entriesCount} entries were made from the document. Check and approve them.`),
      });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    }
  }
  return (
    <Dialog open onClose={() => onClose()} title="Upload document" description="Word and text files are split into entries for you to approve. PDFs are stored, but their text is not read.">
      <form className="space-y-4" onSubmit={(e) => void submit(e)}>
        <Notice value={notice} />
        <Input label="File" type="file" required accept=".docx,.txt,.md,.pdf" className="py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Input label="Title" name="title" required minLength={2} maxLength={140} />
        <ProjectSelect name="projectId" blank="Company-wide" />
        <div className="grid gap-4 sm:grid-cols-2">
          <CategorySelect />
          <LanguageSelect />
        </div>
        <FormButtons onCancel={() => onClose()} pending={pending} submit="Upload" />
      </form>
    </Dialog>
  );
}

function Documents() {
  const items = useApi<{ items: Array<{ id: string; title: string; filename: string; url: string; entriesCount: number; note: string | null; createdAt: string }> }>("/api/knowledge-documents").data?.items;
  if (!items?.length) return null;
  return (
    <Card>
      <h2 className="mb-3 text-[18px] font-bold">Uploaded documents</h2>
      <ul className="divide-y divide-[#D5DDD9] text-[14px]">
        {items.map((d) => (
          <li key={d.id} className="py-2.5">
            <a href={mediaUrl(d.url)} target="_blank" rel="noreferrer" className="font-bold text-[#0F4C45] hover:underline">
              {d.title}
            </a>
            <p className="text-[13px] text-[#52635F]">
              {d.filename}, {dateTime(d.createdAt)}. {d.note ?? `${d.entriesCount} entries.`}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
