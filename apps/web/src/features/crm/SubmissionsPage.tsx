import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { formatListingPrice, type AreaUnit, type PriceUnit } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Select, Textarea } from "@tara/ui";
import { DataTable, dateTime, FormButtons, formValues, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { useAuth } from "../../context/AuthContext.js";
import { privateImage } from "../../lib/api.js";
import { areaText, label } from "../../lib/listings.js";
import { Pager } from "./ListingsPage.js";

interface Submission {
  id: string;
  reference: string;
  ownerName: string;
  phone: string;
  email: string | null;
  title: string;
  purpose: string;
  propertyType: string;
  locationName: string;
  address: string | null;
  pricePaise: number | null;
  priceUnit: PriceUnit;
  areaValue: number | null;
  areaUnit: AreaUnit;
  bedrooms: number | null;
  bathrooms: number | null;
  description: string;
  specifications: string;
  amenities: string[];
  photoCount: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  consentAt: string;
  createdAt: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedBy: { name: string } | null;
  listing: { id: string; referenceId: string; status: string } | null;
}
const STATUS = { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Declined" };
const TONE = { PENDING: "warm", APPROVED: "teal", REJECTED: "neutral" } as const;
const price = (s: Submission) => (s.pricePaise ? formatListingPrice(s) : "Not given");

export function SubmissionsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const status = params.get("status") ?? "PENDING";
  const page = Number(params.get("page")) || 1;
  if (id) return <Review id={id} onBack={() => setParams({ status })} />;
  return <Queue status={status} page={page} onChange={(next) => setParams({ status, ...next })} />;
}

function Queue({ status, page, onChange }: { status: string; page: number; onChange: (next: Record<string, string>) => void }) {
  const query = useApi<{ items: Submission[]; pending: number; page: number; totalPages: number }>(`/api/manage/submissions?page=${page}${status === "ALL" ? "" : `&status=${status}`}`);
  return (
    <div className="space-y-6">
      <PageHeader title="Owner submissions" description="Properties that owners sent in through the website. Nothing here is public. Approving one makes a draft listing.">
        <Select aria-label="Show" value={status} onChange={(e) => onChange({ status: e.target.value })}>
          <option value="PENDING">Waiting for review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Declined</option>
          <option value="ALL">All</option>
        </Select>
      </PageHeader>
      <QueryView query={query}>
        {({ items, page: at, totalPages }) =>
          items.length === 0 ? (
            <EmptyState title={status === "PENDING" ? "Nothing is waiting for review" : "No submissions here"} description="New properties from owners appear here, and reviewers get a notification." />
          ) : (
            <>
              <DataTable head={["Property", "Owner", "Price", "Received", "Status", "Action"]}>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <p className="font-bold text-ink">{s.title || label(s.propertyType)}</p>
                      <p className="text-[13px] text-muted">
                        {label(s.propertyType)}, {s.locationName}
                      </p>
                    </td>
                    <td>
                      {s.ownerName}
                      <p className="text-[13px] text-muted">{s.phone}</p>
                    </td>
                    <td className="whitespace-nowrap">{price(s)}</td>
                    <td className="whitespace-nowrap text-[13px]">{dateTime(s.createdAt)}</td>
                    <td>
                      <Badge tone={TONE[s.status]}>{STATUS[s.status]}</Badge>
                    </td>
                    <td>
                      <Button size="sm" variant="secondary" aria-label={`Open ${s.title}`} onClick={() => onChange({ id: s.id })}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </DataTable>
              <Pager page={at} total={totalPages} onPage={(p) => onChange({ page: String(p) })} />
            </>
          )
        }
      </QueryView>
    </div>
  );
}

/** The photo needs the staff session to load, so a plain <img> address would not work. */
function PrivatePhoto({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url: string | null = null;
    let gone = false;
    privateImage(path).then(
      (u) => {
        if (gone) URL.revokeObjectURL(u);
        else setSrc((url = u));
      },
      () => !gone && setFailed(true)
    );
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  if (failed) return <p className="flex h-40 items-center justify-center border border-line p-3 text-center text-[13px] text-muted">This photo could not be loaded</p>;
  if (!src) return <div className="h-40 animate-pulse bg-beige" />;
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <img src={src} alt={alt} className="h-40 w-full object-cover" />
    </a>
  );
}

function Review({ id, onBack }: { id: string; onBack: () => void }) {
  const { can } = useAuth();
  const query = useApi<{ submission: Submission }>(`/api/manage/submissions/${id}`);
  const [declining, setDeclining] = useState(false);
  const { run, pending, notice, fields } = useAction();
  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-burgundy hover:underline">
        <ArrowLeft className="h-4 w-4" /> All submissions
      </button>
      <QueryView query={query}>
        {({ submission: s }) => {
          const facts: Array<[string, React.ReactNode]> = [
            ["Type", label(s.propertyType)],
            ["For", s.purpose === "RENT" ? "Rent" : "Sale"],
            ["Area", s.locationName],
            ["Address", s.address],
            ["Price", price(s)],
            ["Size", areaText(s)],
            ["Bedrooms", s.bedrooms],
            ["Bathrooms", s.bathrooms],
            ["Amenities", s.amenities.join(", ")],
          ];
          return (
            <>
              <PageHeader title={s.title || label(s.propertyType)} description={`${s.reference}. Received ${dateTime(s.createdAt)}.`}>
                <Badge tone={TONE[s.status]}>{STATUS[s.status]}</Badge>
              </PageHeader>
              <Notice value={notice} />
              {s.status === "PENDING" ? (
                <Card className="flex flex-wrap items-center gap-3 text-[14px]">
                  <p className="mr-auto max-w-xl">Approving copies the details and photos into a draft listing. You still check and publish it yourself. The owner is not told automatically, so call them.</p>
                  <Button loading={pending} onClick={() => run({ method: "POST", path: `/api/manage/submissions/${id}/approve`, body: {}, done: "Approved. A draft listing was made." })}>
                    Approve
                  </Button>
                  <Button variant="secondary" disabled={pending} onClick={() => setDeclining(true)}>
                    Decline
                  </Button>
                </Card>
              ) : (
                <Card className="space-y-2 text-[14px]">
                  <p>
                    {STATUS[s.status]} by {s.reviewedBy?.name ?? "a colleague"}, {dateTime(s.reviewedAt)}.
                  </p>
                  {s.reviewNote && <p>Reason: {s.reviewNote}</p>}
                  {s.listing && (
                    <Link to={`/crm/listings?id=${s.listing.id}`} className="inline-flex min-h-11 items-center font-bold text-burgundy underline">
                      Open listing {s.listing.referenceId}
                    </Link>
                  )}
                </Card>
              )}
              <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <Card className="space-y-5 text-[14px]">
                  <dl className="grid gap-x-8 sm:grid-cols-2">
                    {facts
                      .filter(([, v]) => v !== null && v !== "")
                      .map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 border-b border-line py-2">
                          <dt className="text-muted">{k}</dt>
                          <dd className="text-right font-semibold">{v}</dd>
                        </div>
                      ))}
                  </dl>
                  <p className="whitespace-pre-line leading-6">{s.description}</p>
                  {s.specifications && <p className="whitespace-pre-line leading-6">{s.specifications}</p>}
                  <section>
                    <h2 className="mb-2 text-[16px] font-bold">Photos ({s.photoCount})</h2>
                    {s.photoCount === 0 && <p className="text-muted">The owner did not send photos.</p>}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {Array.from({ length: s.photoCount }, (_, i) => (
                        <PrivatePhoto key={i} path={`/api/manage/submissions/${id}/photos/${i}`} alt={`Photo ${i + 1} from the owner`} />
                      ))}
                    </div>
                  </section>
                </Card>
                <Card className="space-y-3 self-start text-[14px]">
                  <h2 className="text-[16px] font-bold">Owner</h2>
                  <p className="font-semibold">{s.ownerName}</p>
                  <p>
                    <a href={`tel:${s.phone}`} className="inline-flex min-h-11 items-center font-semibold text-burgundy underline">{s.phone}</a>
                  </p>
                  {s.email && <p className="break-all"><a href={`mailto:${s.email}`} className="text-burgundy underline">{s.email}</a></p>}
                  <p className="text-muted">Agreed to be contacted on {dateTime(s.consentAt)}.</p>
                  {can("privacy.manage") && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={pending}
                      onClick={() =>
                        window.confirm("Delete this submission, the owner's details and their photos? This cannot be undone. A listing already made from it stays.") &&
                        run({ method: "DELETE", path: `/api/manage/submissions/${id}`, then: onBack })
                      }
                    >
                      Delete submission
                    </Button>
                  )}
                </Card>
              </div>
            </>
          );
        }}
      </QueryView>
      {declining && (
        <Dialog open onClose={() => setDeclining(false)} title="Decline this property" description="The reason is for colleagues. The owner does not see it.">
          <form
            className="space-y-4"
            onSubmit={(e) => run({ method: "POST", path: `/api/manage/submissions/${id}/reject`, body: { note: formValues(e).note ?? "" }, done: "Submission declined.", then: () => setDeclining(false) })}
          >
            <Notice value={notice?.ok === false ? notice : null} />
            <Textarea label="Reason" name="note" required minLength={3} maxLength={1000} error={fields.note} />
            <FormButtons onCancel={() => setDeclining(false)} pending={pending} submit="Decline" />
          </form>
        </Dialog>
      )}
    </div>
  );
}
