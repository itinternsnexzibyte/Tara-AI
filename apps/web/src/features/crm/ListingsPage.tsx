import React, { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { AREA_UNITS, FACINGS, formatListingPrice, FURNISHINGS, LISTING_STATUSES, POSSESSIONS, PRICE_UNITS, PROPERTY_TYPES } from "@tara/shared";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { CheckField, DataTable, errorText, FormButtons, formValues, Notice, PageHeader, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { ProjectSelect } from "../../components/pickers.js";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch, fileToBase64, mediaUrl } from "../../lib/api.js";
import { areaText, label, type Listing } from "../../lib/listings.js";
import { photoSet, shrinkPhoto } from "../../lib/photos.js";

interface StaffListing extends Listing {
  status: string;
  source: string;
  needsReview: boolean;
  reviewNotes: string[];
  projectId: string | null;
  submissionId?: string | null;
}
const STATUS_TONE: Record<string, "teal" | "warm" | "neutral"> = { PUBLISHED: "teal", DRAFT: "warm" };
const SOURCE: Record<string, string> = { STAFF: "Added by staff", WORDPRESS: "From the old website", SUBMISSION: "Sent in by the owner" };
const UNIT: Record<string, string> = { TOTAL: "Whole price", PER_SQYD: "Per sq yd", PER_SQFT: "Per sq ft", PER_MONTH: "Per month (rent)", SQFT: "sq ft", SQYD: "sq yd", ACRE: "acres" };

export function ListingsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const back = () => {
    const next = new URLSearchParams(params);
    next.delete("id");
    setParams(next);
  };
  const open = (listing: string) => setParams({ ...Object.fromEntries(params), id: listing });
  return id ? <Editor key={id} id={id} onBack={back} /> : <List params={params} setParams={setParams} onOpen={open} />;
}

function List({ params, setParams, onOpen }: { params: URLSearchParams; setParams: (p: URLSearchParams) => void; onOpen: (id: string) => void }) {
  const { can } = useAuth();
  const [adding, setAdding] = useState(false);
  const query = useApi<{ items: StaffListing[]; total: number; page: number; totalPages: number }>(`/api/manage/listings?limit=20&${params}`);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Listings" description="Individual properties. Only published ones appear on the website.">
        {can("listings.manage") && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>
            Add listing
          </Button>
        )}
      </PageHeader>
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_180px_220px_auto]"
        onSubmit={(e) => set("q", formValues(e).q ?? "")}
      >
        <Input label="Search" name="q" key={params.get("q")} defaultValue={params.get("q") ?? ""} placeholder="Title, area or reference" />
        <Select label="Status" value={params.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
          <option value="">All</option>
          {LISTING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </Select>
        <Select label="Checked by staff" value={params.get("needsReview") ?? ""} onChange={(e) => set("needsReview", e.target.value)}>
          <option value="">All</option>
          <option value="true">Still to check</option>
          <option value="false">Checked</option>
        </Select>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <QueryView query={query}>
        {({ items, total, page, totalPages }) =>
          items.length === 0 ? (
            <EmptyState title="No listings found" description={params.size ? "Try another search or status." : "Add the first property to show it on the website."} />
          ) : (
            <>
              <p role="status" className="text-[14px] text-muted">
                {total} {total === 1 ? "listing" : "listings"}
              </p>
              <DataTable head={["Property", "Type", "Price", "Status", "Action"]}>
                {items.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <p className="font-bold text-ink">{l.title}</p>
                      <p className="text-[13px] text-muted">{[l.referenceId, l.location?.name].filter(Boolean).join(", ")}</p>
                    </td>
                    <td>
                      {label(l.propertyType)}
                      <p className="text-[13px] text-muted">{l.purpose === "RENT" ? "For rent" : "For sale"}</p>
                    </td>
                    <td className="whitespace-nowrap">{formatListingPrice(l)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={STATUS_TONE[l.status] ?? "neutral"}>{label(l.status)}</Badge>
                        {l.needsReview && <Badge tone="warm">Still to check</Badge>}
                        {l.featured && <Badge tone="neutral">Featured</Badge>}
                      </div>
                    </td>
                    <td>
                      <Button size="sm" variant="secondary" aria-label={`Open ${l.title}`} onClick={() => onOpen(l.id)}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </DataTable>
              <Pager page={page} total={totalPages} onPage={(p) => set("page", String(p))} />
            </>
          )
        }
      </QueryView>
      {adding && <AddDialog onClose={() => setAdding(false)} onAdded={onOpen} />}
    </div>
  );
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  if (total < 2) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3 text-[14px]">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      Page {page} of {total}
      <Button size="sm" variant="secondary" disabled={page >= total} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

const Types = () => (
  <>
    {PROPERTY_TYPES.map((t) => (
      <option key={t} value={t}>
        {label(t)}
      </option>
    ))}
  </>
);

function AddDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const { run, pending, notice, fields } = useAction();
  return (
    <Dialog open onClose={onClose} title="Add listing" description="It starts as a draft. Add the details and photos on the next screen.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          run({
            method: "POST",
            path: "/api/manage/listings",
            body: { ...v, priceUnit: v.purpose === "RENT" ? "PER_MONTH" : "TOTAL" },
            then: (r: { listing: { id: string } }) => onAdded(r.listing.id),
          });
        }}
      >
        <Notice value={notice} />
        <Input label="Title" name="title" required minLength={5} maxLength={160} error={fields.title} />
        <Select label="Type" name="propertyType">
          <Types />
        </Select>
        <Select label="For" name="purpose">
          <option value="SALE">Sale</option>
          <option value="RENT">Rent</option>
        </Select>
        <Input label="Area" name="locationName" minLength={2} maxLength={120} error={fields.locationName} />
        <FormButtons onCancel={onClose} pending={pending} submit="Add draft" />
      </form>
    </Dialog>
  );
}

function Editor({ id, onBack }: { id: string; onBack: () => void }) {
  const { can } = useAuth();
  const manage = can("listings.manage");
  const query = useApi<{ listing: StaffListing }>(`/api/manage/listings/${id}`);
  const { run, pending, notice, fields } = useAction();
  const [unsaved, setUnsaved] = useState(false);
  const patch = (body: object, done: string) => run({ method: "PATCH", path: `/api/manage/listings/${id}`, body, done });
  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-burgundy hover:underline">
        <ArrowLeft className="h-4 w-4" /> All listings
      </button>
      <QueryView query={query}>
        {({ listing: l }) => (
          <>
            <PageHeader title={l.title} description={`${l.referenceId}. ${SOURCE[l.source] ?? ""}`}>
              {l.status === "PUBLISHED" && (
                <a href={`/properties/${l.slug}`} target="_blank" rel="noreferrer" className="self-center px-2 text-[14px] font-bold text-burgundy hover:underline">
                  View on website
                </a>
              )}
              {l.submissionId && can("submissions.review") && (
                <Link to={`/crm/submissions?id=${l.submissionId}`} className="self-center px-2 text-[14px] font-bold text-burgundy hover:underline">
                  Owner's details
                </Link>
              )}
            </PageHeader>
            <Notice value={notice} />
            {Object.keys(fields).length > 0 && (
              <ul className="list-disc space-y-1 pl-6 text-[14px] text-danger">
                {Object.values(fields).map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )}
            {l.needsReview && (
              <Card className="space-y-3 text-[14px]">
                <h2 className="text-[16px] font-bold">Check before publishing</h2>
                <ul className="list-disc space-y-1 pl-5">
                  {l.reviewNotes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                  {l.reviewNotes.length === 0 && <li>Confirm the price, availability and details.</li>}
                </ul>
                {manage && (
                  <Button size="sm" variant="secondary" loading={pending} onClick={() => patch({ reviewed: true }, "Marked as checked. You can publish it now.")}>
                    I have checked these
                  </Button>
                )}
              </Card>
            )}
            <Card className="flex flex-wrap items-center gap-3 text-[14px]">
              <Badge tone={STATUS_TONE[l.status] ?? "neutral"}>{label(l.status)}</Badge>
              <span className="mr-auto">{l.status === "PUBLISHED" ? "Visitors can see this property." : unsaved ? "Save your changes below before publishing." : "Visitors cannot see this property."}</span>
              {manage && (
                <>
                  {l.status !== "PUBLISHED" && (
                    <Button size="sm" loading={pending} disabled={unsaved} onClick={() => patch({ status: "PUBLISHED" }, "Published. It is on the website now.")}>
                      Publish
                    </Button>
                  )}
                  {l.status === "PUBLISHED" && (
                    <>
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => patch({ status: l.purpose === "RENT" ? "RENTED" : "SOLD" }, "Taken off the website.")}>
                        {l.purpose === "RENT" ? "Mark as rented" : "Mark as sold"}
                      </Button>
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => patch({ status: "DRAFT" }, "Taken off the website and kept as a draft.")}>
                        Unpublish
                      </Button>
                    </>
                  )}
                  {l.status !== "ARCHIVED" && (
                    <Button size="sm" variant="secondary" disabled={pending} onClick={() => window.confirm("Archive this listing? You can publish it again later.") && patch({ status: "ARCHIVED" }, "Archived.")}>
                      Archive
                    </Button>
                  )}
                </>
              )}
            </Card>
            <Media listing={l} manage={manage} />
            {manage ? (
              <Details listing={l} onUnsaved={setUnsaved} />
            ) : (
              <Card className="space-y-2 text-[14px]">
                <p className="font-bold">{formatListingPrice(l)}</p>
                <p>{[label(l.propertyType), areaText(l), l.address, l.location?.name].filter(Boolean).join(", ")}</p>
                <p className="whitespace-pre-line">{l.description}</p>
              </Card>
            )}
          </>
        )}
      </QueryView>
    </div>
  );
}

function Media({ listing: l, manage }: { listing: StaffListing; manage: boolean }) {
  const { run, pending, notice, setNotice } = useAction();
  const qc = useQueryClient();
  const [sending, setSending] = useState<string | null>(null);
  const input = { images: useRef<HTMLInputElement>(null), floorPlans: useRef<HTMLInputElement>(null) };
  const save = (kind: "images" | "floorPlans", urls: string[], done: string) => run({ method: "PATCH", path: `/api/manage/listings/${l.id}`, body: { [kind]: urls }, done });

  async function upload(kind: "images" | "floorPlans", files: File[]) {
    let sent = 0;
    try {
      for (const file of files) {
        setSending(`Uploading ${sent + 1} of ${files.length}`);
        const body = file.type === "application/pdf" ? { mimeType: file.type, base64Data: await fileToBase64(file) } : await shrinkPhoto(file);
        await apiFetch(`/api/manage/listings/${l.id}/media`, { method: "POST", body: JSON.stringify({ kind, ...body }) });
        sent++;
      }
      setNotice({ ok: true, text: `${sent} ${sent === 1 ? "file" : "files"} added.` });
    } catch (err) {
      setNotice({ ok: false, text: `${sent ? `${sent} added, then: ` : ""}${errorText(err)}` });
    }
    await qc.invalidateQueries();
    setSending(null);
    if (input[kind].current) input[kind].current.value = "";
  }

  return (
    <Card className="space-y-5">
      <h2 className="text-[18px] font-bold text-ink">Photos and floor plans</h2>
      <Notice value={notice} />
      {(["images", "floorPlans"] as const).map((kind) => {
        const urls = l[kind];
        const noun = kind === "images" ? "photo" : "floor plan";
        return (
          <section key={kind}>
            <h3 className="mb-2 text-[14px] font-bold">{kind === "images" ? "Photos (the first one is the cover)" : "Floor plans"}</h3>
            {urls.length === 0 && <p className="text-[14px] text-muted">None yet.</p>}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {urls.map((url, i) => (
                <li key={url} className="overflow-hidden rounded-card border border-line">
                  {/\.pdf$/i.test(url) ? (
                    <a href={mediaUrl(url)} target="_blank" rel="noreferrer" className="flex h-28 items-center justify-center text-[14px] underline">
                      Open PDF
                    </a>
                  ) : (
                    <img src={mediaUrl(url)} srcSet={photoSet(url)?.main} sizes="200px" alt={`${l.title}, ${noun} ${i + 1}`} loading="lazy" className="h-28 w-full object-cover" />
                  )}
                  {manage && (
                    <div className="flex items-center justify-between px-1 text-[13px]">
                      {kind === "images" && i > 0 ? (
                        <button type="button" disabled={pending} aria-label={`Make photo ${i + 1} the cover`} onClick={() => save(kind, [url, ...urls.filter((u) => u !== url)], "Cover changed.")} className="min-h-11 px-2 font-semibold text-burgundy">
                          Make cover
                        </button>
                      ) : (
                        <span className="px-2 text-muted">{kind === "images" ? "Cover" : ""}</span>
                      )}
                      <button
                        type="button"
                        disabled={pending}
                        aria-label={`Remove ${noun} ${i + 1}`}
                        onClick={() => window.confirm(`Remove this ${noun} from the listing?`) && save(kind, urls.filter((u) => u !== url), "Removed.")}
                        className="flex h-11 w-11 items-center justify-center text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {manage && (
              <div className="mt-3 max-w-md">
                <Input
                  ref={input[kind]}
                  label={kind === "images" ? "Add photos" : "Add a floor plan (photo or PDF)"}
                  type="file"
                  multiple
                  className="py-2"
                  disabled={sending !== null}
                  accept={`image/jpeg,image/png,image/webp${kind === "images" ? "" : ",application/pdf"}`}
                  onChange={(e) => void upload(kind, [...(e.target.files ?? [])])}
                />
              </div>
            )}
          </section>
        );
      })}
      {sending && <p role="status" className="text-[14px] font-semibold">{sending}</p>}
    </Card>
  );
}

const number = (v?: string) => (v === undefined ? null : Number(v));

function Details({ listing: l, onUnsaved }: { listing: StaffListing; onUnsaved: (unsaved: boolean) => void }) {
  const { run, pending, notice, fields } = useAction();
  const [rupees, setRupees] = useState(l.pricePaise ? String(l.pricePaise / 100) : "");
  const [unit, setUnit] = useState<StaffListing["priceUnit"]>(l.priceUnit);
  const [onRequest, setOnRequest] = useState(l.priceOnRequest);
  const [featured, setFeatured] = useState(l.featured);
  const [verified, setVerified] = useState(l.verified);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    run({
      method: "PATCH",
      path: `/api/manage/listings/${l.id}`,
      body: {
        title: v.title,
        description: v.description ?? "",
        purpose: v.purpose,
        propertyType: v.propertyType,
        locationName: v.locationName ?? null,
        address: v.address ?? null,
        latitude: number(v.latitude),
        longitude: number(v.longitude),
        pricePaise: rupees ? Math.round(Number(rupees) * 100) : null,
        priceUnit: unit,
        priceOnRequest: onRequest,
        areaValue: number(v.areaValue),
        areaUnit: v.areaUnit,
        bedrooms: number(v.bedrooms),
        bathrooms: number(v.bathrooms),
        furnishing: v.furnishing ?? null,
        facing: v.facing ?? null,
        possession: v.possession ?? null,
        amenities: [...new Set((v.amenities ?? "").split("\n").map((a) => a.trim()).filter(Boolean))],
        videoUrl: v.videoUrl ?? null,
        projectId: v.projectId ?? null,
        featured,
        verified,
      },
      done: "Listing saved.",
      then: () => onUnsaved(false),
    });
  }
  const choice = (title: string, name: keyof StaffListing, values: readonly string[]) => (
    <Select label={title} name={name} defaultValue={String(l[name] ?? "")}>
      <option value="">Not given</option>
      {values.map((v) => (
        <option key={v} value={v}>
          {label(v)}
        </option>
      ))}
    </Select>
  );
  return (
    <Card>
      <form className="space-y-4" onSubmit={submit} onChange={() => onUnsaved(true)}>
        <h2 className="text-[18px] font-bold text-ink">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Title" name="title" required minLength={5} maxLength={160} defaultValue={l.title} error={fields.title} />
          <Input label="Area" name="locationName" minLength={2} maxLength={120} defaultValue={l.location?.name} error={fields.locationName} />
          <Select label="Type" name="propertyType" defaultValue={l.propertyType}>
            <Types />
          </Select>
          <Select label="For" name="purpose" defaultValue={l.purpose} onChange={(e) => setUnit(e.target.value === "RENT" ? "PER_MONTH" : unit === "PER_MONTH" ? "TOTAL" : unit)}>
            <option value="SALE">Sale</option>
            <option value="RENT">Rent</option>
          </Select>
          <Input
            label="Price in rupees"
            type="number"
            min={1}
            step="any"
            value={rupees}
            onChange={(e) => setRupees(e.target.value)}
            error={fields.pricePaise}
            hint={rupees ? `Shown as ${formatListingPrice({ pricePaise: Number(rupees) * 100, priceUnit: unit, priceOnRequest: onRequest })}` : "For example 8500000 for ₹85 lakh"}
          />
          <Select label="Price is" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} error={fields.priceUnit}>
            {PRICE_UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT[u]}
              </option>
            ))}
          </Select>
          <Input label="Size" name="areaValue" type="number" min={0.01} step="any" defaultValue={l.areaValue ?? ""} error={fields.areaValue} />
          <Select label="Size is in" name="areaUnit" defaultValue={l.areaUnit}>
            {AREA_UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT[u]}
              </option>
            ))}
          </Select>
          <Input label="Bedrooms" name="bedrooms" type="number" min={0} max={50} defaultValue={l.bedrooms ?? ""} />
          <Input label="Bathrooms" name="bathrooms" type="number" min={0} max={50} defaultValue={l.bathrooms ?? ""} />
          {choice("Status of the building", "possession", POSSESSIONS)}
          {choice("Furnishing", "furnishing", FURNISHINGS)}
          {choice("Facing", "facing", FACINGS)}
          <ProjectSelect name="projectId" label="Part of a project" defaultValue={l.projectId ?? ""} key={l.projectId ?? "none"} />
        </div>
        <Textarea label="Description" name="description" rows={7} maxLength={8000} defaultValue={l.description} error={fields.description} />
        <Textarea label="Amenities, one per line" name="amenities" rows={5} defaultValue={l.amenities.join("\n")} error={Object.entries(fields).find(([k]) => k.startsWith("amenities"))?.[1]} />
        <Input label="Address (shown on the website)" name="address" maxLength={300} defaultValue={l.address ?? ""} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Latitude, for the map" name="latitude" type="number" step="any" min={-90} max={90} defaultValue={l.latitude ?? ""} />
          <Input label="Longitude, for the map" name="longitude" type="number" step="any" min={-180} max={180} defaultValue={l.longitude ?? ""} />
        </div>
        <Input label="Video link" name="videoUrl" type="url" defaultValue={l.videoUrl ?? ""} error={fields.videoUrl} />
        <CheckField text="Hide the price and show “Price on request”" checked={onRequest} onChange={setOnRequest} />
        <CheckField text="Feature it on the homepage" checked={featured} onChange={setFeatured} />
        <CheckField text="Show the “Verified” mark. Tick this only after checking the documents yourself." checked={verified} onChange={setVerified} />
        <Notice value={notice} />
        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            Save details
          </Button>
        </div>
      </form>
    </Card>
  );
}
