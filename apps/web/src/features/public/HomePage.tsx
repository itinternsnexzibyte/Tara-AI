import React, { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pause, Play, SlidersHorizontal } from "lucide-react";
import { organisationLd, PAGE_SEO } from "@tara/shared";
import { Button, cn, photoSources } from "@tara/ui";
import { Ready } from "../../components/Ready.js";
import { SeoHead, siteOrigin } from "../../components/SeoHead.js";
import { useBrowse } from "../../lib/catalogue.js";
import { page } from "../../lib/page.js";
import { TYPE_NAMES, useFacets } from "../../lib/listings.js";

export const HomeSections = page(() => import("./HomeSections.js").then((m) => m.default));

const SLIDES = ["lakeview", "courtyard", "orchard"].map((n) => `/images/projects/${n}.jpg`);
const SLIDE_MS = 8000;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)");
const onCalmChange = (tell: () => void) => {
  const query = calm();
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

/** Three photographs that slowly change. Only the first loads with the page. */
function HeroPhotos() {
  const [current, setCurrent] = useState(0);
  const [started, setStarted] = useState(1);
  const wantsCalm = useSyncExternalStore(onCalmChange, () => calm().matches, () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const playing = chosen ?? !wantsCalm;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setCurrent((c) => (c + 1) % SLIDES.length), SLIDE_MS);
    // Fetch the other photographs shortly before the first change
    const warm = setTimeout(() => setStarted(SLIDES.length), SLIDE_MS / 2);
    return () => {
      clearInterval(timer);
      clearTimeout(warm);
    };
  }, [playing]);

  return (
    <>
      {SLIDES.slice(0, started).map((src, i) => {
        const set = photoSources(src)!;
        return (
          <picture key={src} className="contents">
            <source type="image/avif" srcSet={set.avif} sizes="100vw" />
            <img
              src={src}
              srcSet={set.main}
              sizes="100vw"
              width={1344}
              height={756}
              alt=""
              fetchPriority={i === 0 ? "high" : "low"}
              className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-[1800ms]", i === 0 && "hero-reveal", i === current ? "opacity-100" : "opacity-0")}
            />
          </picture>
        );
      })}
      {/* Darkens only where the header and text sit */}
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(42,13,21,0.7)_0%,rgba(42,13,21,0.3)_18%,rgba(42,13,21,0.62)_42%,rgba(42,13,21,0.92)_100%)] lg:bg-[linear-gradient(180deg,rgba(42,13,21,0.6)_0%,rgba(42,13,21,0)_28%,rgba(42,13,21,0)_60%,rgba(42,13,21,0.8)_100%),linear-gradient(90deg,rgba(42,13,21,0.78)_0%,rgba(42,13,21,0.45)_36%,rgba(42,13,21,0)_62%)]" />
      <button
        type="button"
        onClick={() => setChosen(!playing)}
        aria-label={playing ? "Pause the changing photographs" : "Play the changing photographs"}
        className="absolute bottom-[76px] right-4 z-10 flex h-11 w-11 items-center justify-center text-white/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:right-8 lg:bottom-auto lg:top-[92px]"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </>
  );
}

const field = "h-12 w-full rounded-control border border-line bg-white px-3 text-[15px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

const BUDGETS = [["500000000", "Up to ₹50 lakh"], ["1000000000", "Up to ₹1 crore"], ["2000000000", "Up to ₹2 crore"], ["5000000000", "Up to ₹5 crore"], ["10000000000", "Up to ₹10 crore"]] as const;
const RENTS = [["2000000", "Up to ₹20,000 a month"], ["5000000", "Up to ₹50,000 a month"], ["10000000", "Up to ₹1 lakh a month"]] as const;

function SearchPanel() {
  const navigate = useNavigate();
  const browse = useBrowse();
  const facets = useFacets().data;
  const [purpose, setPurpose] = useState("SALE");
  const rent = purpose === "RENT";
  const [more, setMore] = useState(false);

  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(e.currentTarget)) if (String(value).trim()) params.set(name, String(value).trim());
    // Until individual properties are listed, search the projects, which know fewer filters
    if (!browse.hasListings) {
      const old = { propertyType: "propertyType", location: "location", maxPricePaise: "maxBudgetPaise", q: "search" };
      const renamed = new URLSearchParams();
      for (const [from, to] of Object.entries(old)) if (params.get(from)) renamed.set(to, params.get(from)!);
      if (params.get("possession")) renamed.set("status", params.get("possession") === "READY" ? "READY" : "ONGOING");
      return navigate(`/projects${renamed.size ? `?${renamed}` : ""}`);
    }
    navigate(`/properties${params.size ? `?${params}` : ""}`);
  }

  return (
    <section aria-label="Property search" className="relative z-10 mx-auto -mt-14 max-w-[1440px] px-4 sm:px-8">
      <form onSubmit={search} className="border-t-2 border-gold bg-white p-5 text-ink sm:p-7" style={{ boxShadow: "var(--tara-shadow-popover)" }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
          <Field id="hero-location" label="Location">
            <select id="hero-location" name="location" className={field}>
              <option value="">All Hyderabad areas</option>
              {browse.areas.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="hero-type" label="Property type">
            <select id="hero-type" name="propertyType" className={field}>
              <option value="">All types</option>
              {browse.types.map((t) => (
                <option key={t} value={t}>
                  {TYPE_NAMES[t] ?? t}
                </option>
              ))}
            </select>
          </Field>
          <Field id="hero-budget" label="Budget">
            <select key={purpose} id="hero-budget" name="maxPricePaise" className={field}>
              <option value="">Any budget</option>
              {(rent ? RENTS : BUDGETS).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" size="lg" className="h-12 w-full self-end lg:w-[220px]">
            Search Properties
          </Button>
        </div>
        <button
          type="button"
          aria-expanded={more}
          aria-controls="more-options"
          onClick={() => setMore((m) => !m)}
          className="mt-3 inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold text-burgundy hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {more ? "Fewer options" : "More options"}
        </button>
        {more && (
          <div id="more-options" className="site-menu-in mt-2 grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
            {browse.hasRentals && (
              <Field id="hero-purpose" label="Buy or rent">
                <select id="hero-purpose" name="purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={field}>
                  <option value="SALE">Buy</option>
                  <option value="RENT">Rent</option>
                </select>
              </Field>
            )}
            {facets && facets.bedrooms.length > 0 && (
              <Field id="hero-bedrooms" label="Bedrooms">
                <select id="hero-bedrooms" name="bedrooms" className={field}>
                  <option value="">Any number</option>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} or more
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field id="hero-status" label="Status">
              <select id="hero-status" name="possession" className={field}>
                <option value="">Any status</option>
                <option value="READY">Ready to move</option>
                <option value="UNDER_CONSTRUCTION">Under construction</option>
              </select>
            </Field>
            <Field id="hero-keyword" label="Name or reference">
              <input id="hero-keyword" name="q" type="text" maxLength={100} placeholder="For example, garden" className={cn(field, "placeholder:font-normal placeholder:text-muted")} />
            </Field>
          </div>
        )}
      </form>
    </section>
  );
}

export function HomePage() {
  const browse = useBrowse();
  return (
    <div>
      <SeoHead {...PAGE_SEO["/"]} path="/" jsonLd={[organisationLd(siteOrigin())]} />
      <section className="relative flex h-[calc(100svh-150px)] max-h-[900px] min-h-[680px] items-end overflow-hidden bg-night text-white lg:min-h-[600px]">
        <HeroPhotos />
        <div className="relative mx-auto w-full max-w-[1440px] px-4 pb-28 sm:px-8">
          <p className="tara-fade-up text-[11px] font-semibold tracking-[0.06em] text-white sm:text-[13px] sm:tracking-[0.12em]">DISCOVER EXCEPTIONAL REAL ESTATE IN HYDERABAD</p>
          <h1 className="tara-fade-up tara-delay-1 mt-4 max-w-[13ch] text-balance font-display text-[50px] font-medium leading-[50px] tracking-[-0.02em] sm:text-[76px] sm:leading-[74px] lg:text-[92px] lg:leading-[86px]">
            Find a Place That Defines Your Lifestyle.
          </h1>
          <div className="tara-fade-up tara-delay-2 mt-6 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-xl text-[16px] leading-7 text-white/90 sm:text-[17px]">
              Discover exceptional homes, premium residences, commercial spaces and investment opportunities across Hyderabad&apos;s most sought-after locations.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to={browse.hasListings ? "/properties" : "/projects"} className="inline-flex h-[52px] items-center bg-gold px-6 text-[15px] font-semibold text-ink transition-colors hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Explore Properties
              </Link>
              <Link
                to="/submit-your-property"
                className="inline-flex h-[52px] items-center border border-white/70 px-6 text-[15px] font-semibold transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                List Your Property
              </Link>
              <span aria-hidden="true" className="ml-4 hidden h-14 w-px overflow-hidden bg-white/25 lg:block">
                <span className="scroll-cue block h-full w-px bg-gold" />
              </span>
            </div>
          </div>
        </div>
      </section>
      <SearchPanel />
      {/* Holds the space, so the footer does not jump when the rest arrives */}
      <Suspense fallback={<div className="min-h-[3000px]" />}>
        <HomeSections />
        <Ready />
      </Suspense>
    </div>
  );
}
