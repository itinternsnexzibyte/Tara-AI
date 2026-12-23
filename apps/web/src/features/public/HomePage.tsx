import React, { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pause, Play, SlidersHorizontal } from "lucide-react";
import { whatsappUrl } from "@tara/shared";
import { Button, cn, sampleSources } from "@tara/ui";
import { SeoHead } from "../../components/SeoHead.js";
import { PROPERTY_TYPES, useCatalogue } from "../../lib/catalogue.js";

const HomeSections = lazy(() => import("./HomeSections.js"));

const SLIDES = ["lakeview", "courtyard", "orchard"].map((n) => `/images/projects/${n}.jpg`);
const SLIDE_MS = 8000;

/** Three photographs that slowly change. Only the first loads with the page. */
function HeroPhotos() {
  const [current, setCurrent] = useState(0);
  const [started, setStarted] = useState(1);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);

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
        const set = sampleSources(src)!;
        return (
          <picture key={src} className="contents">
            <source type="image/avif" srcSet={set("avif")} sizes="100vw" />
            <img
              src={src}
              srcSet={set("webp")}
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
        onClick={() => setPlaying((p) => !p)}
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

function SearchPanel() {
  const navigate = useNavigate();
  const { data } = useCatalogue();
  const [more, setMore] = useState(false);

  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(e.currentTarget)) if (String(value).trim()) params.set(name, String(value).trim());
    navigate(`/projects${params.size ? `?${params}` : ""}`);
  }

  return (
    <section aria-label="Property search" className="relative z-10 mx-auto -mt-14 max-w-[1440px] px-4 sm:px-8">
      <form onSubmit={search} className="border-t-2 border-gold bg-white p-5 text-ink sm:p-7" style={{ boxShadow: "var(--tara-shadow-popover)" }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
          <Field id="hero-location" label="Location">
            <select id="hero-location" name="location" className={field}>
              <option value="">All Hyderabad areas</option>
              {data?.locations.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="hero-type" label="Property type">
            <select id="hero-type" name="propertyType" className={field}>
              <option value="">All types</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="hero-budget" label="Budget">
            <select id="hero-budget" name="maxBudgetPaise" className={field}>
              <option value="">Any budget</option>
              <option value="400000000">Up to ₹40 lakh</option>
              <option value="800000000">Up to ₹80 lakh</option>
              <option value="1500000000">Up to ₹1.5 crore</option>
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
          <div id="more-options" className="site-menu-in mt-2 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <Field id="hero-status" label="Status">
              <select id="hero-status" name="status" className={field}>
                <option value="">Ready and ongoing</option>
                <option value="READY">Ready to move</option>
                <option value="ONGOING">Ongoing</option>
              </select>
            </Field>
            <Field id="hero-keyword" label="Project name or configuration">
              <input id="hero-keyword" name="search" type="text" placeholder="For example, 3 BHK" className={cn(field, "placeholder:font-normal placeholder:text-muted")} />
            </Field>
          </div>
        )}
      </form>
    </section>
  );
}

export function HomePage() {
  return (
    <div>
      <SeoHead
        title="Luxury Homes, Villas & Plots in Hyderabad"
        description="Discover premium apartments, villas, open plots and commercial property across Hyderabad, with personal guidance from first visit to registration."
      />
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
              <Link to="/projects" className="inline-flex h-[52px] items-center bg-gold px-6 text-[15px] font-semibold text-ink transition-colors hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Explore Properties
              </Link>
              <a
                href={whatsappUrl("Hello, I would like to list my property with The Hyderabad Properties.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[52px] items-center border border-white/70 px-6 text-[15px] font-semibold transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                List Your Property
              </a>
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
      </Suspense>
    </div>
  );
}
