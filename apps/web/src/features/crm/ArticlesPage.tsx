import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { ARTICLE_CATEGORIES } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { DataTable, dateTime, errorText, FormButtons, formValues, label, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { mediaUrl } from "../../lib/api.js";
import { shrinkPhoto } from "../../lib/photos.js";
import { Pager } from "./ListingsPage.js";

interface Article {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  coverImageUrl: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishedAt: string | null;
  updatedAt: string;
  author: { name: string } | null;
}
const tone = (s: string) => (s === "PUBLISHED" ? "teal" : s === "DRAFT" ? "warm" : "neutral");
const Categories = () => (
  <>
    {ARTICLE_CATEGORIES.map((c) => (
      <option key={c} value={c}>
        {label(c)}
      </option>
    ))}
  </>
);

export function ArticlesPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  return id ? <Editor key={id} id={id} onBack={() => setParams({})} /> : <List page={Number(params.get("page")) || 1} onPage={(p) => setParams({ page: String(p) })} onOpen={(a) => setParams({ id: a })} />;
}

function List({ page, onPage, onOpen }: { page: number; onPage: (p: number) => void; onOpen: (id: string) => void }) {
  const query = useApi<{ items: Article[]; page: number; totalPages: number }>(`/api/manage/articles?page=${page}`);
  const [adding, setAdding] = useState(false);
  const { run, pending, notice, fields } = useAction();
  return (
    <div className="space-y-6">
      <PageHeader title="Articles" description="News, market insights and guides for the website.">
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
          Write article
        </Button>
      </PageHeader>
      <QueryView query={query}>
        {({ items, page: at, totalPages }) =>
          items.length === 0 ? (
            <EmptyState title="No articles yet" description="Articles start as drafts. Publish them when they are ready." />
          ) : (
            <>
              <DataTable head={["Article", "Kind", "Status", "Last change", "Action"]}>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <p className="font-bold text-ink">{a.title}</p>
                      <p className="text-[13px] text-muted">{a.author?.name}</p>
                    </td>
                    <td>{label(a.category)}</td>
                    <td>
                      <Badge tone={tone(a.status)}>{label(a.status)}</Badge>
                    </td>
                    <td className="whitespace-nowrap text-[13px]">{dateTime(a.updatedAt)}</td>
                    <td>
                      <Button size="sm" variant="secondary" aria-label={`Open ${a.title}`} onClick={() => onOpen(a.id)}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </DataTable>
              <Pager page={at} total={totalPages} onPage={onPage} />
            </>
          )
        }
      </QueryView>
      {adding && (
        <Dialog open onClose={() => setAdding(false)} title="Write article">
          <form className="space-y-4" onSubmit={(e) => run({ method: "POST", path: "/api/manage/articles", body: formValues(e), then: (r: { article: { id: string } }) => onOpen(r.article.id) })}>
            <Notice value={notice} />
            <Input label="Title" name="title" required minLength={5} maxLength={160} error={fields.title} />
            <Select label="Kind" name="category">
              <Categories />
            </Select>
            <FormButtons onCancel={() => setAdding(false)} pending={pending} submit="Start draft" />
          </form>
        </Dialog>
      )}
    </div>
  );
}

function Editor({ id, onBack }: { id: string; onBack: () => void }) {
  const query = useApi<{ article: Article }>(`/api/manage/articles/${id}`);
  const { run, pending, notice, setNotice, fields } = useAction();
  const path = `/api/manage/articles/${id}`;
  async function cover(file?: File) {
    if (!file) return;
    try {
      run({ method: "POST", path: `${path}/media`, body: await shrinkPhoto(file), done: "Cover photo added." });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    // Publishing saves what is on screen, so nobody publishes an older version by mistake
    const status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    const v = formValues(e);
    run({
      method: "PATCH",
      path,
      body: { title: v.title, excerpt: v.excerpt ?? "", body: v.body ?? "", category: v.category, ...(status ? { status } : {}) },
      done: status === "PUBLISHED" ? "Published." : status ? "Saved and taken off the website." : "Article saved.",
    });
  }
  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-burgundy hover:underline">
        <ArrowLeft className="h-4 w-4" /> All articles
      </button>
      <QueryView query={query}>
        {({ article: a }) => (
          <>
            <PageHeader title={a.title} description={a.publishedAt ? `First published ${dateTime(a.publishedAt)}` : "Not published yet"}>
              <Badge tone={tone(a.status)}>{label(a.status)}</Badge>
            </PageHeader>
            <Card>
              <form className="space-y-4" onSubmit={submit}>
                <Input label="Title" name="title" required minLength={5} maxLength={160} defaultValue={a.title} error={fields.title} />
                <Select label="Kind" name="category" defaultValue={a.category}>
                  <Categories />
                </Select>
                <Textarea label="Summary, one or two sentences" name="excerpt" rows={2} maxLength={300} defaultValue={a.excerpt} error={fields.excerpt} />
                <Textarea label="Article" name="body" rows={16} maxLength={40000} defaultValue={a.body} error={fields.body} />
                <p className="text-[13px] text-muted">Leave an empty line between paragraphs, and start a line with ## for a heading. Name the source for every figure you quote.</p>
                <div className="grid items-end gap-4 sm:grid-cols-[1fr_200px]">
                  <Input label="Cover photo" type="file" accept="image/jpeg,image/png,image/webp" className="py-2" disabled={pending} onChange={(e) => void cover(e.target.files?.[0])} />
                  {a.coverImageUrl && <img src={mediaUrl(a.coverImageUrl)} alt="Current cover" className="h-28 w-full object-cover" />}
                </div>
                <Notice value={notice} />
                <div className="flex flex-wrap justify-end gap-2">
                  {a.status !== "ARCHIVED" && a.status !== "PUBLISHED" && (
                    <Button type="submit" variant="text" name="status" value="ARCHIVED" disabled={pending}>
                      Archive
                    </Button>
                  )}
                  {a.status === "PUBLISHED" && (
                    <Button type="submit" variant="secondary" name="status" value="DRAFT" disabled={pending}>
                      Unpublish
                    </Button>
                  )}
                  <Button type="submit" variant={a.status === "PUBLISHED" ? "primary" : "secondary"} disabled={pending}>
                    Save
                  </Button>
                  {a.status !== "PUBLISHED" && (
                    <Button type="submit" name="status" value="PUBLISHED" loading={pending}>
                      Publish
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          </>
        )}
      </QueryView>
    </div>
  );
}
