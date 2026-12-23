import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Button, cn, Dialog, ErrorState, Skeleton } from "@tara/ui";
import { Breadcrumb } from "../../components/Breadcrumb.js";
import { ListingCard } from "../../components/ListingCard.js";
import { SeoHead } from "../../components/SeoHead.js";
import { ApiClientError } from "../../lib/api.js";
import { useCatalogue } from "../../lib/catalogue.js";
import { label, TYPE_NAMES, useFacets, useListings, type Facets } from "../../lib/listings.js";

const LISTS = ["propertyType", "location", "furnishing", "facing", "amenities"] as const;
const SINGLES = ["possession", "bedrooms", "bathrooms", "minPricePaise", "maxPricePaise", "minAreaSqft", "maxAreaSqft"] as const;
const LAKH = 100_000 * 100;
const PRICES = {
  SALE: [25, 50, 75, 100, 150, 200, 300, 500, 1000, 2000].map((l) => l * LAKH),
  RENT: [10_000, 20_000, 30_000, 50_000, 75_000, 100_000, 200_000].map((r) => r * 100),
};
const AREAS = [500, 1000, 1500, 2000, 3000, 5000, 10_000, 20_000];
const SORTS = { relevance: "Best match", newest: "Newest first", price_asc: "Price, low to high", price_desc: "Price, high to low", area_desc: "Largest first" };
const control = "h-11 w-full rounded-control border border-line bg-white px-3 text-[15px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

type Purpose = "SALE" | "RENT";
const money = (paise: number, purpose: Purpose) => (purpose === "RENT" ? `₹${(paise / 100).toLocaleString("en-IN")}` : formatPriceInr(paise));
const area = (sqft: number) => `${sqft.toLocaleString("en-IN")} sq ft`;

/** All filters live in the address, so results can be shared and the back button works. */
function useFilters() {
  const [address, setAddress] = useSearchParams();
  // The router updates the address at low priority. Choices show at once here, so a quick second one builds on the first.
  const [params, setLocal] = useState(address);
  const [seen, setSeen] = useState(address.toString());
  if (seen !== address.toString()) {
    setSeen(address.toString());
    setLocal(address);
  }
  const go = (next: URLSearchParams) => {
    setLocal(next);
    setAddress(next, { preventScrollReset: true });
  };
  const list = (key: string) => params.getAll(key).flatMap((v) => v.split(",")).filter(Boolean);
  const change = (edit: (next: URLSearchParams) => void, keepPage = false) => {
    const next = new URLSearchParams(params);
    edit(next);
    if (!keepPage) next.delete("page");
    go(next);
  };
  return {
    params,
    purpose: (params.get("purpose") === "RENT" ? "RENT" : "SALE") as Purpose,
    list,
    change,
    set: (key: string, value: string) => change((n) => (value ? n.set(key, value) : n.delete(key))),
    toggle: (key: string, value: string) =>
      change((n) => {
        const now = list(key);
        const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
        if (next.length) n.set(key, next.join(","));
        else n.delete(key);
      }),
    reset: () => go(new URLSearchParams(params.get("purpose") ? { purpose: params.get("purpose")! } : {})),
  };
}
type Filters = ReturnType<typeof useFilters>;

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line py-5">
      <legend className="float-left mb-3 w-full text-[15px] font-semibold">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function Checks({ title, name, options, filters, names = label }: { title: string; name: string; options: string[]; filters: Filters; names?: (v: string) => string }) {
  const chosen = filters.list(name);
  const [all, setAll] = useState(false);
  // A choice from the address stays visible even when nothing published has it any more
  const known = [...new Set([...chosen, ...options])];
  if (!known.length) return null;
  const shown = all ? known : known.slice(0, 8);
  return (
    <Group title={title}>
      <ul>
        {shown.map((value) => (
          <li key={value}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[15px] hover:text-burgundy">
              <input type="checkbox" checked={chosen.includes(value)} onChange={() => filters.toggle(name, value)} className="h-[18px] w-[18px] accent-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2" />
              {names(value)}
            </label>
          </li>
        ))}
      </ul>
      {known.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-10 text-[14px] font-semibold text-burgundy hover:text-ink">
          Show {known.length - shown.length} more
        </button>
      )}
    </Group>
  );
}

function AtLeast({ title, name, values, filters }: { title: string; name: string; values: number[]; filters: Filters }) {
  if (!values.length) return null;
  const current = filters.params.get(name) ?? "";
  const max = Math.min(5, Math.max(...values));
  return (
    <Group title={title}>
      <div className="flex">
        {["", ...Array.from({ length: max }, (_, i) => String(i + 1))].map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={current === v}
            aria-label={v ? `${v} or more ${title.toLowerCase()}` : `Any number of ${title.toLowerCase()}`}
            onClick={() => filters.set(name, v)}
            className={cn("-ml-px h-11 flex-1 border text-[14px] first:ml-0 focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus", current === v ? "relative border-burgundy bg-burgundy text-white" : "border-line bg-white hover:bg-beige")}
          >
            {v ? `${v}+` : "Any"}
          </button>
        ))}
      </div>
    </Group>
  );
}

function Range({ title, min, max, steps, text, filters }: { title: string; min: string; max: string; steps: number[]; text: (n: number) => string; filters: Filters }) {
  const [from, to] = [filters.params.get(min) ?? "", filters.params.get(max) ?? ""];
  const options = (current: string) => [...new Set([...steps, ...(Number(current) ? [Number(current)] : [])])].sort((a, b) => a - b);
  return (
    <Group title={title}>
      <div className="grid grid-cols-2 gap-3">
        <select aria-label={`Lowest ${title.toLowerCase()}`} value={from} onChange={(e) => filters.set(min, e.target.value)} className={control}>
          <option value="">No minimum</option>
          {options(from).map((n) => (
            <option key={n} value={n} disabled={Boolean(to) && n > Number(to)}>
              {text(n)}
            </option>
          ))}
        </select>
        <select aria-label={`Highest ${title.toLowerCase()}`} value={to} onChange={(e) => filters.set(max, e.target.value)} className={control}>
          <option value="">No maximum</option>
          {options(to).map((n) => (
            <option key={n} value={n} disabled={Boolean(from) && n < Number(from)}>
              {text(n)}
            </option>
          ))}
        </select>
      </div>
    </Group>
  );
}

/** A filter appears only when a published property has that detail. */
function FilterFields({ filters, facets }: { filters: Filters; facets: Facets }) {
  const values = (counts: Array<{ value: string }>) => counts.map((c) => c.value);
  return (
    <div>
      <Checks title="Property type" name="propertyType" options={values(facets.propertyTypes)} filters={filters} names={(v) => TYPE_NAMES[v] ?? v} />
      <Checks title="Location" name="location" options={values(facets.locations)} filters={filters} names={(v) => v} />
      {facets.pricePaise && (
        <Range title={filters.purpose === "RENT" ? "Monthly rent" : "Price"} min="minPricePaise" max="maxPricePaise" steps={PRICES[filters.purpose]} text={(n) => money(n, filters.purpose)} filters={filters} />
      )}
      <AtLeast title="Bedrooms" name="bedrooms" values={facets.bedrooms.map((b) => b.value)} filters={filters} />
      <AtLeast title="Bathrooms" name="bathrooms" values={facets.bathrooms.map((b) => b.value)} filters={filters} />
      {facets.areaSqft && <Range title="Area" min="minAreaSqft" max="maxAreaSqft" steps={AREAS} text={area} filters={filters} />}
      {facets.possessions.length > 0 && (
        <Group title="Status">
          <select aria-label="Status" value={filters.params.get("possession") ?? ""} onChange={(e) => filters.set("possession", e.target.value)} className={control}>
            <option value="">Any status</option>
            {facets.possessions.map((p) => (
              <option key={p.value} value={p.value}>
                {label(p.value)}
              </option>
            ))}
          </select>
        </Group>
      )}
      <Checks title="Furnishing" name="furnishing" options={values(facets.furnishings)} filters={filters} />
      <Checks title="Facing" name="facing" options={values(facets.facings)} filters={filters} />
      <Checks title="Amenities" name="amenities" options={values(facets.amenities)} filters={filters} names={(v) => v} />
    </div>
  );
}

function chips(f: Filters) {
  const names: Record<(typeof SINGLES)[number], (v: string) => string> = {
    possession: label,
    bedrooms: (v) => `${v}+ bedrooms`,
    bathrooms: (v) => `${v}+ bathrooms`,
    minPricePaise: (v) => `From ${money(Number(v), f.purpose)}`,
    maxPricePaise: (v) => `Up to ${money(Number(v), f.purpose)}`,
    minAreaSqft: (v) => `From ${area(Number(v))}`,
    maxAreaSqft: (v) => `Up to ${area(Number(v))}`,
  };
  const q = f.params.get("q");
  return [
    ...(q ? [{ key: "q", text: `“${q}”`, remove: () => f.set("q", "") }] : []),
    ...LISTS.flatMap((key) =>
      f.list(key).map((value) => ({ key: `${key}-${value}`, text: key === "propertyType" ? (TYPE_NAMES[value] ?? value) : key === "facing" ? `${label(value)} facing` : key === "furnishing" ? label(value) : value, remove: () => f.toggle(key, value) }))
    ),
    ...SINGLES.flatMap((key) => {
      const value = f.params.get(key);
      return value ? [{ key, text: names[key](value), remove: () => f.set(key, "") }] : [];
    }),
  ];
}

function Pages({ page, total, filters }: { page: number; total: number; filters: Filters }) {
  if (total < 2) return null;
  const to = (n: number) => {
    const next = new URLSearchParams(filters.params);
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    return `?${next}`;
  };
  const near = Array.from({ length: total }, (_, i) => i + 1).filter((n) => n === 1 || n === total || Math.abs(n - page) <= 1);
  const link = "inline-flex h-11 min-w-11 items-center justify-center px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
  return (
    <nav aria-label="Pages" className="mt-12 flex flex-wrap items-center gap-1">
      {page > 1 && <Link to={to(page - 1)} className={cn(link, "font-semibold text-burgundy")}>Previous</Link>}
      {near.map((n, i) => (
        <React.Fragment key={n}>
          {i > 0 && n - near[i - 1]! > 1 && <span aria-hidden="true">…</span>}
          <Link to={to(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} className={cn(link, n === page ? "bg-burgundy text-white" : "hover:bg-beige")}>
            {n}
          </Link>
        </React.Fragment>
      ))}
      {page < total && <Link to={to(page + 1)} className={cn(link, "font-semibold text-burgundy")}>Next</Link>}
    </nav>
  );
}

/** Builder projects are a separate list, so point to the ones the same search would find. */
function AlsoProjects({ filters }: { filters: Filters }) {
  const { data } = useCatalogue();
  const [types, areas] = [filters.list("propertyType"), filters.list("location")];
  if (filters.purpose === "RENT") return null;
  const n = data?.items.filter((p) => (!types.length || types.includes(p.propertyType)) && (!areas.length || areas.includes(p.location.name))).length ?? 0;
  if (!n) return null;
  // The projects page takes one of each
  const one = new URLSearchParams();
  if (types.length === 1) one.set("propertyType", types[0]!);
  if (areas.length === 1) one.set("location", areas[0]!);
  return (
    <p className="mt-12 border-t border-line pt-6 text-[16px] text-muted">
      Looking at new developments too?{" "}
      <Link to={`/projects${one.size ? `?${one}` : ""}`} className="font-semibold text-burgundy underline underline-offset-4 hover:text-ink">
        See {n === 1 ? "1 matching project" : `${n} matching projects`}
      </Link>
    </p>
  );
}

export function PropertiesPage() {
  const filters = useFilters();
  const { params, purpose } = filters;
  const [drawer, setDrawer] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const facets = useFacets(purpose).data;

  const query = new URLSearchParams(params);
  query.delete("view");
  query.set("purpose", purpose);
  const sort = params.get("sort") ?? (params.get("q") ? "relevance" : "newest");
  query.set("sort", sort);
  const { data, isLoading, isPlaceholderData, error, refetch } = useListings(query.toString());
  const listView = params.get("view") === "list";
  const active = chips(filters);
  const types = filters.list("propertyType");
  const areas = filters.list("location");

  const page = params.get("page");
  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    results.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [page]);

  const what = types.length === 1 ? (TYPE_NAMES[types[0]!] ?? "Properties") : "Properties";
  const heading = `${what} for ${purpose === "RENT" ? "rent" : "sale"} in ${areas.length === 1 ? areas[0] : "Hyderabad"}`;
  const count = data ? `${data.total.toLocaleString("en-IN")} ${data.total === 1 ? "property" : "properties"}` : "";
  // A shared link can carry a value that no longer exists
  const badLink = error instanceof ApiClientError && error.status === 400;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-8 lg:pt-12">
      <SeoHead title={heading} description={`${heading}. Compare prices, areas and details, and book a visit with The Hyderabad Properties.`} />
      <Breadcrumb trail={[{ to: "/", label: "Home" }, { label: "Properties" }]} />
      <h1 className="mt-4 text-balance font-display text-[42px] font-medium leading-[46px] tracking-[-0.015em] sm:text-[56px] sm:leading-[60px]">{heading}</h1>

      <form
        role="search"
        className="mt-8 flex max-w-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          filters.set("q", String(new FormData(e.currentTarget).get("q") ?? "").trim());
        }}
      >
        <label htmlFor="property-search" className="sr-only">
          Search by area, title or reference
        </label>
        <input id="property-search" key={params.get("q")} name="q" type="search" maxLength={100} defaultValue={params.get("q") ?? ""} placeholder="Area, title or reference" className="h-[52px] min-w-0 flex-1 rounded-control border border-r-0 border-line bg-white px-4 text-[16px] placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus" />
        <Button type="submit" size="lg" leftIcon={<Search className="h-4 w-4" />}>
          Search
        </Button>
      </form>

      <div ref={results} className="mt-10 scroll-mt-24 gap-12 lg:grid lg:grid-cols-[280px_1fr] xl:gap-16">
        <aside aria-label="Filters" className="hidden lg:block">
          {facets ? <FilterFields filters={filters} facets={facets} /> : <Skeleton className="h-[600px] w-full" />}
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-line py-2 text-[15px]">
            <p role="status" className="mr-auto font-semibold">
              {count}
            </p>
            {facets && facets.purposes.length > 1 && (
              <div role="group" aria-label="Buy or rent" className="flex">
                {(["SALE", "RENT"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={purpose === p}
                    // A sale budget makes no sense as a monthly rent
                    onClick={() => filters.change((n) => { n.set("purpose", p); n.delete("minPricePaise"); n.delete("maxPricePaise"); })}
                    className={cn("h-11 border-b-2 px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus", purpose === p ? "border-gold font-semibold" : "border-transparent text-muted hover:text-ink")}
                  >
                    {p === "SALE" ? "Buy" : "Rent"}
                  </button>
                ))}
              </div>
            )}
            <button type="button" onClick={() => setDrawer(true)} className="inline-flex h-11 items-center gap-2 border border-line bg-white px-4 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus lg:hidden">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Filters{active.length > 0 && ` (${active.length})`}
            </button>
            <label className="flex items-center gap-2">
              <span className="sr-only">Sort by</span>
              <select value={sort} onChange={(e) => filters.set("sort", e.target.value)} className="h-11 rounded-control border border-line bg-white px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                {Object.entries(SORTS).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <div role="group" aria-label="Layout" className="hidden sm:flex">
              {([["", "Grid", LayoutGrid], ["list", "List", List]] as const).map(([view, name, Icon]) => (
                <button key={name} type="button" aria-label={name} aria-pressed={listView === (view === "list")} onClick={() => filters.change((n) => (view ? n.set("view", view) : n.delete("view")), true)} className={cn("flex h-11 w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus", listView === (view === "list") ? "text-burgundy" : "text-muted hover:text-ink")}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          {active.length > 0 && (
            <ul aria-label="Chosen filters" className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
              {active.map((chip) => (
                <li key={chip.key}>
                  <button type="button" onClick={chip.remove} aria-label={`Remove ${chip.text}`} className="inline-flex min-h-9 items-center gap-2 bg-beige px-3 hover:bg-rose focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                    {chip.text} <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={filters.reset} className="min-h-9 px-2 font-semibold text-burgundy hover:text-ink">
                  Clear all
                </button>
              </li>
            </ul>
          )}

          {isLoading ? (
            <div aria-label="Loading properties" className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i}>
                  <Skeleton className="aspect-[4/3] w-full" />
                  <Skeleton className="mt-4 h-5 w-1/3" />
                  <Skeleton className="mt-3 h-7 w-3/4" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="mt-8">
              {badLink ? (
                <ErrorState title="This link has a filter we do not recognise" message="Start again to see every property." onRetry={filters.reset} />
              ) : (
                <ErrorState message="Could not load the properties." onRetry={() => refetch()} />
              )}
            </div>
          ) : data?.items.length ? (
            <div className={cn("mt-8 transition-opacity", isPlaceholderData && "opacity-50", listView ? "grid gap-8" : "grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3")}>
              {data.items.map((l) => (
                <ListingCard key={l.id} listing={l} row={listView} />
              ))}
            </div>
          ) : (
            <div className="py-16">
              <h2 className="font-display text-[32px] font-medium leading-9">{active.length ? "Nothing matches all of these filters" : "No properties are listed right now"}</h2>
              <p className="mt-3 max-w-md text-[16px] leading-7 text-muted">
                {active.length ? "Remove one or two, or tell us what you need and we will look for it." : "Tell us what you need and we will look for it."}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {active.length > 0 && <Button size="lg" variant="secondary" onClick={filters.reset}>Clear all filters</Button>}
                <Link to={`/post-your-requirement${areas.length ? `?area=${encodeURIComponent(areas.join(", "))}` : ""}`} className="inline-flex h-[52px] items-center bg-burgundy px-6 text-[15px] font-semibold text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
                  Post your requirement
                </Link>
              </div>
            </div>
          )}
          {data && <Pages page={data.page} total={data.totalPages} filters={filters} />}
          <AlsoProjects filters={filters} />
        </div>
      </div>

      <Dialog open={drawer} onClose={() => setDrawer(false)} title="Filters">
        <div className="-mt-5 [&_fieldset:first-child]:border-t-0">{facets && <FilterFields filters={filters} facets={facets} />}</div>
        <div className="sticky -bottom-4 -mx-4 flex gap-3 border-t border-line bg-white p-4 sm:-bottom-6 sm:-mx-6 sm:px-6">
          <Button variant="secondary" size="lg" onClick={filters.reset}>
            Clear
          </Button>
          <Button size="lg" className="flex-1" onClick={() => setDrawer(false)}>
            {count ? `Show ${count}` : "Show properties"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
